import assert from 'node:assert/strict';
import test from 'node:test';
import cvReady from '@techstark/opencv-js';
import { matchAlbum } from '../src/match.js';

const cv = await cvReady;

function raster(id, width, height, gray = 235) {
  const data = new Uint8ClampedArray(width * height * 4).fill(gray);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  return { id, width, height, data };
}

// Draw a non-repeating mix of large and small shapes without a browser canvas.
function print(id, seed) {
  const image = raster(id, 640, 440, 184);
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32;
  for (let i = 0; i < 430; i++) {
    const cx = Math.floor(random() * image.width);
    const cy = Math.floor(random() * image.height);
    const radius = Math.floor((i < 25 ? 42 : 3) + random() * (i < 25 ? 100 : 20));
    const color = [random() * 255, random() * 255, random() * 255];
    for (let y = Math.max(0, cy - radius); y < Math.min(cy + radius, image.height); y++) {
      for (let x = Math.max(0, cx - radius); x < Math.min(cx + radius, image.width); x++) {
        if (i % 3 && (x - cx) ** 2 + (y - cy) ** 2 > radius ** 2) continue;
        image.data.set(color, (y * image.width + x) * 4);
      }
    }
  }
  return image;
}

// Simulate viewing a print obliquely with different exposure, resolution and roll.
function mount(page, photo, cx, cy, scale, angle, perspective) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const { width, height, data } = photo;
  for (let y = 0; y < page.height; y++) {
    for (let x = 0; x < page.width; x++) {
      const u = ((x - cx) * c + (y - cy) * s) / scale;
      const v = ((y - cy) * c - (x - cx) * s) / scale;
      const depth = 1 - perspective * u / width;
      const px = u / depth + width / 2, py = v / depth + height / 2;
      if (px < 0 || px >= width - 1 || py < 0 || py >= height - 1) continue;
      const origin = (Math.floor(py) * width + Math.floor(px)) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const k = origin + ch, j = k + width * 4;
        const average = (data[k] + data[k + 4] + data[j] + data[j + 4]) / 4;
        page.data[(y * page.width + x) * 4 + ch] = 29 + average * 0.77;
      }
    }
  }
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
    const a = i * width / 2, b = j * height / 2;
    const zoom = scale / (1 + perspective * a / width);
    return [(cx + (a * c - b * s) * zoom) / page.width,
      (cy + (a * s + b * c) * zoom) / page.height];
  });
}

function checkCorners(hit, expected) {
  assert.equal(hit.polygon.length, 4);
  for (const [x, y] of hit.polygon) {
    assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1);
    assert.ok(expected.some(([u, v]) => Math.hypot(x - u, y - v) < 0.032),
      `Unexpected corner ${x}, ${y} in ${JSON.stringify(hit)}`);
  }
  const [[ax, ay], [bx, by], [cx, cy]] = hit.polygon;
  assert.ok((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) > 0);
}

test('recovers two tilted prints and keeps competing scans together across pages', async () => {
  const first = print('scan-a', 1), second = print('scan-b', 32);
  const page = raster('p1', 1050, 720), other = raster('p2', 680, 550);
  const left = mount(page, first, 273, 265, 0.65, -0.17, 0.15);
  const right = mount(page, second, 777, 395, 0.61, Math.PI / 2 + 0.08, -0.12);
  const repeated = mount(other, first, 337, 262, 0.78, Math.PI + 0.09, 0.09);
  const duplicate = { ...first, id: 'other-name', data: first.data.slice() };
  const scans = [first, second, duplicate, print('missing', 72), raster('blank', 640, 440)];
  const progress = [];
  const result = await matchAlbum(cv, [page, other], scans, {
    onProgress: value => progress.push(value),
  });
  assert.deepEqual(progress, Array.from({ length: 10 }, (_, i) => ({ done: i + 1, total: 10 })));
  assert.equal(result.length, 3, JSON.stringify(result));
  const unique = result.find(hit => hit.status === 'suggested');
  assert.equal(unique.pageId, 'p1');
  assert.deepEqual(unique.candidates.map(c => c.photoId), ['scan-b']);
  checkCorners(unique, right);
  for (const [pageId, corners] of [['p1', left], ['p2', repeated]]) {
    const hit = result.find(hit => hit.pageId === pageId && hit.status === 'ambiguous');
    assert.deepEqual(hit.candidates.map(c => c.photoId).sort(), ['other-name', 'scan-a']);
    checkCorners(hit, corners);
  }
  for (const { candidates } of result) {
    for (const [i, { inliers, score }] of candidates.entries()) {
      assert.ok(Number.isInteger(inliers) && inliers >= 8);
      assert.ok(Number.isInteger(score) && score >= 0 && score <= 100);
      if (i) assert.ok(score <= candidates[i - 1].score);
    }
  }
});

test('blank images, unrelated scans, repeating grids and empty sets produce no guesses', async () => {
  const grid = raster('checker', 640, 440);
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      if ((Math.floor(x / 20) + Math.floor(y / 20)) % 2) {
        const i = (y * grid.width + x) * 4;
        grid.data.fill(35, i, i + 3);
      }
    }
  }
  const page = raster('grid-page', 720, 600);
  mount(page, grid, 360, 300, 0.75, 0.1, 0.04);
  const scans = [grid, print('unrelated', 5), raster('empty', 400, 400), raster('tiny', 1, 1)];
  assert.deepEqual(await matchAlbum(cv, [page, raster('blank', 700, 500)], scans), []);
  assert.deepEqual(await matchAlbum(cv, [], scans), []);
  assert.deepEqual(await matchAlbum(cv, [page], []), []);
});

test('locates a small print even when competitors share one detailed patch', async () => {
  const original = print('original', 51), unrelated = print('competitor', 99);
  const page = raster('page', 880, 620);
  const expected = mount(page, original, 422, 355, 0.3, 0.34, 0.15);
  for (let y = 110; y < 295; y++) {
    const offset = (y * original.width + 140) * 4;
    unrelated.data.set(original.data.subarray(offset, offset + 260 * 4), offset);
  }
  const result = await matchAlbum(cv, [page], [original, unrelated]);
  assert.equal(result.length, 1);
  assert.deepEqual(result[0].candidates.map(c => c.photoId), ['original']);
  checkCorners(result[0], expected);
});

test('a faded print remains visible beside two high-contrast prints', async () => {
  const original = print('soft', 31), page = raster('page', 1180, 800);
  mount(page, print('busy', 55), 320, 280, 0.9, 0.03, 0.01);
  mount(page, print('other', 44), 740, 634, 0.65, 0.02, 0.05);
  const faded = {
    ...original,
    data: original.data.map((v, i) => i % 4 === 3 ? v : 125 + (v - 125) * 0.4),
  };
  const expected = mount(page, faded, 880, 240, 0.54, 0.055, 0.04);
  const hits = await matchAlbum(cv, [page], [original]);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].status, 'suggested');
  checkCorners(hits[0], expected);
});
