// All feature extraction and fitting run in the caller's OpenCV.js instance.
const MIN_INLIERS = 9;
const LEVELS = 9;
const clamp = n => Math.max(0, Math.min(1, n));
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const cross = (a, b, p) =>
  (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const area = polygon => polygon.reduce((sum, a, i) => {
  const b = polygon[(i + 1) % polygon.length];
  return sum + a[0] * b[1] - a[1] * b[0];
}, 0) / 2;

// A busy print can consume the whole page budget before softer prints get
// a vote. At each scale, take the best point in every occupied cell first,
// then the next best, and so on. Empty areas cost no descriptor slots.
function pageKeypoints(cv, orb, gray, mask, points, limit) {
  const candidates = new cv.KeyPointVector();
  try {
    orb.detect(gray, candidates, mask);
    const count = candidates.size();
    if (!count) return;
    const levels = Array.from({ length: LEVELS }, () => []);
    for (let i = 0; i < count; i++) {
      const point = candidates.get(i);
      levels[point.octave].push(point);
    }
    const grid = 6, ratio = Math.min(1, limit / count);
    const width = gray.cols, height = gray.rows;
    for (const layer of levels) {
      const counts = new Uint16Array(grid * grid);
      layer.sort((a, b) => b.response - a.response);
      for (const point of layer) {
        const col = Math.floor(point.pt.x * grid / width);
        const row = Math.floor(point.pt.y * grid / height);
        point.rank = counts[row * grid + col]++;
      }
      layer.sort((a, b) => a.rank - b.rank);
      const keep = Math.round(layer.length * ratio);
      for (let i = 0; i < keep; i++) points.push_back(layer[i]);
    }
  } finally {
    candidates.delete();
  }
}

function extract(cv, image, isPage) {
  const { width, height, data } = image;
  const limit = isPage ? Math.min(5000, Math.max(2000, Math.round(width * height / 440))) : 1150;
  const descriptors = new cv.Mat();
  let rgba, gray, mask, points, orb;
  try {
    // Nothing remains between the ORB edge margins in a very small image.
    if (Math.min(width, height) < 40) return { image, positions: [], descriptors };
    rgba = new cv.Mat(height, width, cv.CV_8UC4);
    gray = new cv.Mat();
    mask = new cv.Mat();
    points = new cv.KeyPointVector();
    orb = new cv.ORB(isPage ? limit * 3 : limit);
    rgba.data.set(data);
    cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);
    orb.setFastThreshold(11);
    orb.setEdgeThreshold(19);
    orb.setNLevels(LEVELS);
    if (isPage) {
      pageKeypoints(cv, orb, gray, mask, points, limit);
      if (points.size()) orb.compute(gray, points, descriptors);
    } else {
      orb.detectAndCompute(gray, mask, points, descriptors);
    }
    const positions = Array.from({ length: points.size() }, (_, i) => {
      const { x, y } = points.get(i).pt;
      return [x, y];
    });
    return { image, positions, descriptors };
  } catch (error) {
    descriptors.delete();
    throw error;
  } finally {
    for (const obj of [orb, points, mask, gray, rgba]) obj?.delete();
  }
}

function correspondences(cv, matcher, scan, page) {
  if (scan.positions.length < MIN_INLIERS || page.positions.length < MIN_INLIERS) return [];
  const neighbors = new cv.DMatchVectorVector();
  const best = new Map();
  try {
    matcher.knnMatch(scan.descriptors, page.descriptors, neighbors, 2);
    const count = neighbors.size();
    for (let i = 0; i < count; i++) {
      const pair = neighbors.get(i);
      try {
        if (pair.size() < 2) continue;
        const a = pair.get(0), b = pair.get(1);
        if (a.distance > 65 || a.distance >= 0.79 * b.distance) continue;
        // Several scan keypoints may vote for the same page detail.
        if (!best.has(a.trainIdx) || a.distance < best.get(a.trainIdx).distance) {
          best.set(a.trainIdx, a);
        }
      } finally {
        pair.delete();
      }
    }
    return Array.from(best.values(), m => [scan.positions[m.queryIdx], page.positions[m.trainIdx]]);
  } finally {
    neighbors.delete();
  }
}

function fit(cv, pairs, threshold) {
  const coords = side => cv.matFromArray(pairs.length, 1, cv.CV_32FC2, pairs.flatMap(p => p[side]));
  let src, dst, mask, matrix;
  try {
    src = coords(0);
    dst = coords(1);
    mask = new cv.Mat();
    matrix = cv.findHomography(src, dst, cv.RANSAC, threshold, mask, 1800, 0.995);
    if (matrix.empty()) return;
    const flags = mask.data;
    return { h: matrix.data64F.slice(), inliers: pairs.filter((_, i) => flags[i]) };
  } finally {
    for (const obj of [matrix, mask, dst, src]) obj?.delete();
  }
}

function project(h, x, y) {
  const z = h[6] * x + h[7] * y + h[8];
  return [(h[0] * x + h[1] * y + h[2]) / z, (h[3] * x + h[4] * y + h[5]) / z];
}

// Convex hull area measures how much of the scan constrains the fit.
function coverage(inliers, scan) {
  const points = inliers.map(p => p[0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  function half(list) {
    const hull = [];
    for (const p of list) {
      while (hull.length > 1 && cross(hull.at(-2), hull.at(-1), p) <= 0) hull.pop();
      hull.push(p);
    }
    hull.pop();
    return hull;
  }
  return area([...half(points), ...half(points.reverse())]) / (scan.width * scan.height);
}

function footprint(h, scan, page) {
  const { width: w, height: t } = scan;
  const corners = [[0, 0], [w, 0], [w, t], [0, t]].map(([x, y]) => project(h, x, y));
  const edges = corners.map((a, i) => distance(a, corners[(i + 1) % 4]));
  const ratio = (edges[0] + edges[2]) / (edges[1] + edges[3]) * t / w;
  if (!(ratio > 0.55 && ratio < 1.82) || Math.min(...edges) < 35) return;
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4, opposite = (i + 2) % 4;
    if (edges[i] > 2.2 * edges[opposite]) return;
    if (cross(corners[i], corners[next], corners[opposite]) < 0.48 * edges[i] * edges[next]) return;
  }
  const polygon = corners.map(([x, y]) => [x / page.width, y / page.height]);
  if (polygon.flat().some(v => !Number.isFinite(v) || v < -0.12 || v > 1.12)) return;
  const bounded = polygon.map(p => p.map(clamp));
  if (area(bounded) < 0.002 || area(bounded) < area(polygon) * 0.78) return;
  if (bounded.some((p, i) => cross(p, bounded[(i + 1) % 4], bounded[(i + 2) % 4]) <= 0)) return;
  return bounded;
}

// Check independent interior samples so a matching logo or a line of text
// cannot justify an entire print. Correlation tolerates a change in exposure.
function similarity(h, scan, page) {
  function light(image, x, y) {
    const i = (Math.floor(y) * image.width + Math.floor(x)) * 4;
    return image.data[i] * 0.299 + image.data[i + 1] * 0.587 + image.data[i + 2] * 0.114;
  }
  let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0;
  for (let row = 1; row < 20; row++) {
    for (let col = 1; col < 24; col++) {
      const x = col * scan.width / 24, y = row * scan.height / 20;
      const [u, v] = project(h, x, y);
      if (u < 0 || v < 0 || u >= page.width || v >= page.height) continue;
      const p = light(scan, x, y), q = light(page, u, v);
      n++;
      a += p;
      b += q;
      aa += p * p;
      bb += q * q;
      ab += p * q;
    }
  }
  return (n * ab - a * b) / Math.sqrt((n * aa - a * a) * (n * bb - b * b));
}

function locate(cv, matcher, scanFeatures, pageFeatures) {
  const pairs = correspondences(cv, matcher, scanFeatures, pageFeatures);
  if (pairs.length < MIN_INLIERS) return;
  const scan = scanFeatures.image, page = pageFeatures.image;
  const result = fit(cv, pairs, Math.max(3, Math.max(page.width, page.height) * 0.003));
  if (!result) return;
  const { h, inliers } = result;
  const fraction = inliers.length / pairs.length;
  if (inliers.length < MIN_INLIERS || fraction < 0.2) return;
  const spread = coverage(inliers, scan);
  if (spread < 0.045) return;
  const polygon = footprint(h, scan, page);
  if (!polygon) return;
  const correlation = similarity(h, scan, page);
  if (!Number.isFinite(correlation) || correlation < 0.45) return;
  const score = Math.round(30 * clamp(Math.log2(inliers.length) / 7) + 25 * fraction
    + 20 * clamp(spread / 0.5) + 25 * correlation);
  return { polygon, candidate: { photoId: scan.id, score, inliers: inliers.length } };
}

// Clip two convex print outlines against each other, even when rotated.
function overlaps(a, b) {
  let clipped = a;
  for (let i = 0; i < b.length; i++) {
    const side = p => cross(b[i], b[(i + 1) % b.length], p);
    const input = clipped;
    clipped = [];
    for (let j = 0; j < input.length; j++) {
      const p = input[j], q = input[(j + 1) % input.length];
      const u = side(p), v = side(q);
      if (u >= 0) clipped.push(p);
      if ((u >= 0) !== (v >= 0)) {
        clipped.push(p.map((value, k) => value + (q[k] - value) * u / (u - v)));
      }
    }
  }
  return area(clipped) > 0.55 * Math.max(area(a), area(b));
}

function group(pageId, matches) {
  const regions = [];
  matches.sort((a, b) => b.candidate.score - a.candidate.score || b.candidate.inliers - a.candidate.inliers);
  for (const { polygon, candidate } of matches) {
    const region = regions.find(r => overlaps(r.polygon, polygon));
    if (region) {
      region.candidates.push(candidate);
      region.status = 'ambiguous';
    } else {
      regions.push({ pageId, polygon, candidates: [candidate], status: 'suggested' });
    }
  }
  return regions;
}

export async function matchAlbum(cv, pages, photos, { onProgress = () => {} } = {}) {
  const total = pages.length * photos.length;
  if (!total) return [];
  const matcher = new cv.BFMatcher(cv.NORM_HAMMING, false);
  const indexed = [], matches = pages.map(() => []);
  let done = 0;
  try {
    for (const page of pages) indexed.push(extract(cv, page, true));
    for (const photo of photos) {
      const scan = extract(cv, photo, false);
      try {
        for (const [i, page] of indexed.entries()) {
          const hit = locate(cv, matcher, scan, page);
          if (hit) matches[i].push(hit);
          onProgress({ done: ++done, total });
        }
      } finally {
        scan.descriptors.delete();
      }
    }
    return pages.flatMap((page, i) => group(page.id, matches[i]));
  } finally {
    for (const page of indexed) page.descriptors.delete();
    matcher.delete();
  }
}
