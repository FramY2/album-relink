# How print matching works

Album Relink looks for the same picture in two images. It compares pixels locally using OpenCV.js. It does not recognize faces, identify people, read captions or rely on filenames. Two different scans of the same view can both be valid candidates.

## What a suggestion means

Each outline estimates where the **four corners of the scan** fall on the page. A scan with a border or a different crop can produce an outline that misses the physical edge of the print. Compare the picture inside the outline with the proposed scan before accepting it.

The score ranks visual evidence from 0 to 100. A score of 85 does not imply an 85% chance of a correct match. An **inlier** is a pair of local details that agrees with the estimated transformation. A print with lots of distinctive detail can yield more inliers than a smooth portrait.

When two qualifying scans cover the same region, the matcher flags the region as **ambiguous** and lists the strongest candidate first. This includes duplicate files under different names. The same scan can appear on multiple pages. The matcher fits at most one placement for a given scan on each page, so two copies of a print on one page may need manual review.

## How the evidence is checked

1. Extract grayscale ORB features at nine scales. At each scale, divide the page into a six-by-six grid and select the best feature in each occupied cell before taking another from the same cell. This leaves room for faded prints alongside high-contrast ones. Cache page descriptors and process one scan at a time. Every scan is checked against every page.
2. Compare each scan descriptor to its two nearest page descriptors by Hamming distance. Keep the best when its distance is at most 65 and below 79% of the second distance. Allow only one vote per page keypoint.
3. Use RANSAC to fit a homography, a perspective transformation for a flat print. A correspondence can deviate by up to 0.3% of the page's longer side, with a three-pixel minimum. Require at least nine inliers, at least 20% agreement and an inlier convex hull covering at least 4.5% of the scan.
4. Reject implausible outlines, including mirrored, severely distorted or mostly off-page projections. Compare brightness at a grid of interior locations on the scan and page. Require a correlation of at least 0.45 to reduce false matches from a shared detail.
5. Award up to 30 points for the inlier count on a logarithmic scale, 25 for the inlier fraction, 20 for spatial coverage and 25 for brightness correlation. Round the sum to an integer. Group competing outlines when their intersection covers more than 55% of the larger outline.

These are heuristic thresholds. The [automated tests](../test/match.test.js) create synthetic prints, project them onto pages and check both the candidate IDs and the recovered corners. They do not measure accuracy on personal albums.

## When a print is missing

Glare, repeated patterns, low contrast, very small prints, bending near the binding and substantially different crops can defeat matching. Try a flatter page photograph in even light or photograph part of a crowded page at higher resolution. A missing suggestion says only that the matcher found too little consistent evidence. It cannot tell whether an unmatched print has ever been scanned.
