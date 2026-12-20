# Post: aerial haze (mist pass), highlight bloom, and the engine-drawn protagonist composited at his 3D position.
# usage: composite.py beauty.png out.png
import sys, json, os, numpy as np, OpenEXR
from PIL import Image, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__))
src, out = sys.argv[1], sys.argv[2]
img = np.asarray(Image.open(src)).astype(np.float32)
img = img / (65535.0 if img.max() > 255 else 255.0)
img = img[..., :3]
H, W = img.shape[:2]
ex = OpenEXR.File(src.replace('.png', '_passes.exr'))
ch = {}
for p in ex.parts:
    for k, v in p.channels.items(): ch[k] = v.pixels
mist = ch['ViewLayer.Mist.Z'].astype(np.float32)
depth = ch['ViewLayer.Depth.Z'].astype(np.float32)
sky = depth > 5000
# aerial perspective: cool, slightly lifted haze that grows with distance; the sky keeps its own colour
haze_col = np.array([.80, .82, .85], np.float32)
amt = np.clip(mist, 0, 1) ** 1.1 * .5
amt[sky] = .18
img = img * (1 - amt[..., None]) + haze_col * amt[..., None]
# warm morning sun glow from the upper left, very soft
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
glow = np.exp(-(((xx - W * .05) / (W * .9)) ** 2 + ((yy - H * .02) / (H * .55)) ** 2))
img = img + glow[..., None] * np.array([.06, .04, .015], np.float32)
# bloom
lum = img @ np.array([.2126, .7152, .0722], np.float32)
hi = np.clip((lum - .82) / .18, 0, 1)[..., None] * img
b8 = Image.fromarray((np.clip(hi, 0, 1) * 255).astype(np.uint8))
bl = np.asarray(b8.filter(ImageFilter.GaussianBlur(W * .012))).astype(np.float32) / 255
bl2 = np.asarray(b8.filter(ImageFilter.GaussianBlur(W * .04))).astype(np.float32) / 255
img = img + bl * .22 + bl2 * .14
# protagonist
pl = json.load(open(os.path.join(HERE, 'char_place.json'))); cj = json.load(open(os.path.join(HERE, 'char.json')))
sc_ = W / 1080.0
fx, fy = pl['foot'][0] * sc_, pl['foot'][1] * sc_; hy = pl['head'][1] * sc_
ch_img = Image.open(os.path.join(HERE, 'char.png')).convert('RGBA')
k = (fy - hy) / (cj['foot'][1] - cj['top'][1])
ch_img = ch_img.resize((round(ch_img.width * k), round(ch_img.height * k)), Image.LANCZOS)
ox, oy = round(fx - cj['foot'][0] * k), round(fy - cj['foot'][1] * k)
ca = np.asarray(ch_img).astype(np.float32) / 255
layer = np.zeros((H, W, 4), np.float32)
x0, y0 = max(ox, 0), max(oy, 0); x1, y1 = min(ox + ca.shape[1], W), min(oy + ca.shape[0], H)
layer[y0:y1, x0:x1] = ca[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
# soft contact occlusion under the feet (multiply)
occ = np.exp(-(((xx - fx) / (k * 120)) ** 2 + ((yy - fy) / (k * 22)) ** 2)) * .45
img = img * (1 - occ[..., None])
# sit him in the light: a touch of the warm key and the scene's haze at his distance
c = layer[..., :3] * np.array([1.0, .975, .94], np.float32)
a = layer[..., 3:4]
img = img * (1 - a) + c * a
# final grade: gentle S-curve + slight teal shadows / warm highlights (the series' uneasy morning)
img = np.clip(img, 0, 1)
l = img @ np.array([.2126, .7152, .0722], np.float32)
img = img + (np.clip(.5 - l, 0, .5) * 2)[..., None] * np.array([-.012, .004, .016], np.float32)
img = img + (np.clip(l - .5, 0, .5) * 2)[..., None] * np.array([.014, .006, -.01], np.float32)
img = np.clip(img, 0, 1)
img = img + .04 * np.sin((img - .5) * np.pi) * 0  # (kept neutral; AgX already provides contrast)
# vignette
v = 1 - .22 * (((xx - W / 2) / (W * .7)) ** 2 + ((yy - H * .48) / (H * .7)) ** 2)
img = np.clip(img * v[..., None], 0, 1)
Image.fromarray((img * 255 + .5).astype(np.uint8)).save(out)
print('wrote', out, img.shape)
