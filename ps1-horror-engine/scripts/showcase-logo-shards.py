"""
Cut the ORIGINAL LostPolygon logo (public/brand/lostpolygon-logo.png) into shards along its own
facets, for the showcase's assembly animation. Nothing is redrawn: each shard is a polygon of the
original image, so the assembled logo is the original, pixel for pixel.

Vertices are the logo's facet corners (corner detection on a de-dithered copy) plus the vertices of
its low-poly silhouette; the face is Delaunay-triangulated over them; the loose chips by the crack
stay separate shards. Deterministic. Writes src/productions/showcase-001-008/logo-shards.json.

  python3 scripts/showcase-logo-shards.py [--preview out.png]
"""
import json, sys
import cv2, numpy as np
from scipy.spatial import Delaunay

SRC = 'public/brand/lostpolygon-logo.png'
OUT = 'src/productions/showcase-001-008/logo-shards.json'
img = cv2.imread(SRC)
H, W = img.shape[:2]
g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
smooth = cv2.medianBlur(g, 9)
mask = (cv2.GaussianBlur(g, (0, 0), 3) > 24).astype(np.uint8)
mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
n, lab, stats, _ = cv2.connectedComponentsWithStats(mask)
comps = sorted([i for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] > 150], key=lambda i: -stats[i, cv2.CC_STAT_AREA])
face = (lab == comps[0]).astype(np.uint8)
shards = []

# Face: facet corners + silhouette vertices, Delaunay.
cs, _ = cv2.findContours(face, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
outline = cv2.approxPolyDP(max(cs, key=cv2.contourArea), 6, True)[:, 0, :].astype(float)
inner = cv2.erode(face, np.ones((25, 25), np.uint8))
corners = cv2.goodFeaturesToTrack(smooth, maxCorners=70, qualityLevel=0.03, minDistance=55, mask=inner)[:, 0, :]
pts = np.vstack([outline, corners])
tri = Delaunay(pts)
covered = np.zeros_like(face)
for s in tri.simplices:
    poly = pts[s].astype(np.int32)
    m = np.zeros_like(face); cv2.fillConvexPoly(m, poly, 1)
    inside = (m & face).sum()
    if inside == 0 or inside / max(1, m.sum()) < 0.35: continue
    covered |= m
    shards.append(pts[s].tolist())
# Chips by the crack: one shard each.
for i in comps[1:]:
    c, _ = cv2.findContours((lab == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    p = cv2.approxPolyDP(max(c, key=cv2.contourArea), 2, True)[:, 0, :].astype(float)
    if len(p) >= 3: shards.append(p.tolist())
    covered |= (lab == i).astype(np.uint8)
cov = (covered & mask).sum() / mask.sum()
print(f'{len(shards)} shards, coverage {cov:.4f}')
out = {'size': [W, H], 'shards': [{'pts': [[round(x, 1), round(y, 1)] for x, y in p], 'c': [round(float(np.mean([q[0] for q in p])), 1), round(float(np.mean([q[1] for q in p])), 1)]} for p in shards]}
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
if '--preview' in sys.argv:
    v = img.copy()
    for p in shards: cv2.polylines(v, [np.array(p, np.int32)], True, (255, 180, 60), 2)
    cv2.imwrite(sys.argv[sys.argv.index('--preview') + 1], v)

# Alpha copy of the logo (RGB untouched, alpha = soft face mask) for rim glow and shard edges.
filled = np.zeros_like(mask)
ext, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
cv2.drawContours(filled, ext, -1, 1, cv2.FILLED)  # eye sockets and mouth stay opaque
soft = cv2.GaussianBlur((filled * 255).astype(np.uint8), (0, 0), 1.2)
rgba = cv2.cvtColor(img, cv2.COLOR_BGR2BGRA); rgba[:, :, 3] = soft
cv2.imwrite('public/showcase/logo-alpha.png', rgba)
