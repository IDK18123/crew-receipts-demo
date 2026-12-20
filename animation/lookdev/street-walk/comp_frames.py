# Street walk shot: composite the engine-drawn actor over the Cycles plate, frame by frame.
#   plate.png + plate_passes.exr  (rendered once by build_street.py at RSCALE=1.2, no character card)
#   aframes/f%05d.png + info.json (actor layer from tools/plate-actor.html at the same scale)
# Per frame: graded plate -> sun shadow of the actor (silhouette projected onto the pavement with the
# scene's sun direction) -> contact occlusion -> actor -> slow push-in crop -> vignette + grain.
# usage: comp_frames.py workdir outdir
import sys, os, json, math, numpy as np, OpenEXR
from PIL import Image, ImageFilter

WD, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
S = 1.2                                   # plate scale relative to 1080x1920
PW, PH = round(1080 * S), round(1920 * S)
F = 1800 * S                              # focal length in plate pixels (30 mm lens, 32 mm vertical sensor)
CAM = np.array([-1.6, -3.05, 1.42]); LOOK = np.array([9.0, -2.2, 2.35])
fw = (LOOK - CAM) / np.linalg.norm(LOOK - CAM)
rt = np.cross(fw, [0, 0, 1.0]); rt /= np.linalg.norm(rt)
up = np.cross(rt, fw)
el, az = math.radians(27), math.radians(29)
SUN = np.array([math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), -math.sin(el)])   # direction light travels
SW = 0.15

def proj(P):
    d = np.asarray(P) - CAM
    z = d @ fw
    return np.array([PW / 2 + F * (d @ rt) / z, PH / 2 - F * (d @ up) / z])

def homography(src, dst):
    A = []
    for (x, y), (u, v) in zip(src, dst):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y, -u]); A.append([0, 0, 0, x, y, 1, -v * x, -v * y, -v])
    _, _, Vt = np.linalg.svd(np.array(A)); h = Vt[-1]; return (h / h[-1]).reshape(3, 3)

# ---------------- graded plate (once) ----------------
def load_plate():
    img = np.asarray(Image.open(os.path.join(WD, 'plate.png'))).astype(np.float32)
    img = img[..., :3] / (65535.0 if img.max() > 255 else 255.0)
    ex = OpenEXR.File(os.path.join(WD, 'plate_passes.exr')); ch = {}
    for p in ex.parts:
        for k, v in p.channels.items(): ch[k] = v.pixels
    mist = ch['ViewLayer.Mist.Z'].astype(np.float32); depth = ch['ViewLayer.Depth.Z'].astype(np.float32)
    amt = np.clip(mist, 0, 1) ** 1.1 * .5; amt[depth > 5000] = .18
    img = img * (1 - amt[..., None]) + np.array([.80, .82, .85], np.float32) * amt[..., None]
    yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
    glow = np.exp(-(((xx - PW * .05) / (PW * .9)) ** 2 + ((yy - PH * .02) / (PH * .55)) ** 2))
    img = img + glow[..., None] * np.array([.06, .04, .015], np.float32)
    lum = img @ np.array([.2126, .7152, .0722], np.float32)
    hi = np.clip((lum - .82) / .18, 0, 1)[..., None] * img
    b8 = Image.fromarray((np.clip(hi, 0, 1) * 255).astype(np.uint8))
    img = img + np.asarray(b8.filter(ImageFilter.GaussianBlur(PW * .012))).astype(np.float32) / 255 * .22 \
              + np.asarray(b8.filter(ImageFilter.GaussianBlur(PW * .04))).astype(np.float32) / 255 * .14
    img = np.clip(img, 0, 1)
    l = img @ np.array([.2126, .7152, .0722], np.float32)
    img = img + (np.clip(.5 - l, 0, .5) * 2)[..., None] * np.array([-.012, .004, .016], np.float32)
    img = img + (np.clip(l - .5, 0, .5) * 2)[..., None] * np.array([.014, .006, -.01], np.float32)
    return np.clip(img, 0, 1), xx, yy

plate, XX, YY = load_plate()
SHADOW_RGB = np.array(json.load(open(os.path.join(WD, 'shadow_ratio.json'))) if os.path.exists(os.path.join(WD, 'shadow_ratio.json')) else [.42, .47, .6], np.float32)
AFR = os.environ.get('AFR', 'aframes')
info = json.load(open(os.path.join(WD, AFR, 'info.json')))
names = sorted(info)
N = len(names); DUR = N / 30.0
rng = np.random.default_rng(7)
MOTES = [(rng.uniform(0, PW * .7), rng.uniform(0, PH * .6), rng.uniform(1.0, 2.6), rng.uniform(.3, 1.0), rng.uniform(0, 6.28)) for _ in range(46)]
grain_bank = [rng.normal(0, 1, (1920, 1080)).astype(np.float32) for _ in range(6)]
yo, xo = np.mgrid[0:1920, 0:1080].astype(np.float32)
VIG = 1 - .22 * (((xo - 540) / (1080 * .7)) ** 2 + ((yo - 1920 * .48) / (1920 * .7)) ** 2)
ease = lambda u: u * u * (3 - 2 * u)

ONLY = {int(v) for v in os.environ.get('ONLY', '').split(',') if v}
for i, nm in enumerate(names):
    if ONLY and i not in ONLY: continue
    t = info[nm]['t']
    lay = Image.open(os.path.join(WD, AFR, nm + '.png')).convert('RGBA')
    la = np.asarray(lay).astype(np.float32) / 255
    # --- sun shadow: actor silhouette on a camera-facing vertical card through the feet, projected onto the pavement
    ex_, ez_ = info[nm]['pos']; X, Y = ez_ / 100.0, -ex_ / 100.0
    P0 = np.array([X, Y, SW])
    n = CAM[:2] - P0[:2]; n /= np.linalg.norm(n); r = np.array([-n[1], n[0], 0.0])
    corners = [(-.9, -.05), (.9, -.05), (.9, 2.2), (-.9, 2.2)]
    img_c = [proj(P0 + u * r + np.array([0, 0, h])) for u, h in corners]
    shd_c = [proj(P0 + u * r + np.array([0, 0, h]) + SUN * (h / -SUN[2])) for u, h in corners]
    Hm = homography(shd_c, img_c)              # output (shadow) pixel -> input (actor) pixel
    alpha = Image.fromarray((la[..., 3] * 255).astype(np.uint8))
    sh = alpha.transform((PW, PH), Image.PERSPECTIVE, tuple(Hm.flatten()[:8]), Image.BILINEAR)
    sh = np.asarray(sh.filter(ImageFilter.GaussianBlur(1.6 * S))).astype(np.float32) / 255
    frame = plate * (1 - sh[..., None] * (1 - SHADOW_RGB))
    # contact occlusion under the feet
    fx, fy = info[nm]['foot'][0] * S, info[nm]['foot'][1] * S
    k = (fy - proj(P0 + np.array([0, 0, 1.75]))[1]) / 650.0
    occ = np.exp(-(((XX - fx) / (k * 150)) ** 2 + ((YY - fy) / (k * 26)) ** 2)) * .42
    frame = frame * (1 - occ[..., None])
    # sunlit dust motes drifting in the upper-left light (subtle)
    for (mx, my, mr, ma, ph) in MOTES:
        px = (mx + 9 * t + 14 * math.sin(t * .4 + ph)) % (PW * .75); py = (my - 5 * t + 10 * math.cos(t * .3 + ph)) % (PH * .62)
        x0, x1, y0, y1 = int(px - 6), int(px + 7), int(py - 6), int(py + 7)
        blob = np.exp(-(((XX[y0:y1, x0:x1] - px) ** 2 + (YY[y0:y1, x0:x1] - py) ** 2) / (mr * mr)))
        frame[y0:y1, x0:x1] += blob[..., None] * np.array([1, .9, .7], np.float32) * .1 * ma * (.6 + .4 * math.sin(t * 1.7 + ph))
    # actor (engine colours, a touch of the warm key)
    c = la[..., :3] * np.array([1.0, .975, .94], np.float32); a = la[..., 3:4]
    frame = np.clip(frame * (1 - a) + c * a, 0, 1)
    # slow push-in toward the mark (digital, ≤ 6 %, always downsampling from the 1.2x plate)
    z = 1 + .06 * ease(min(t / DUR, 1))
    cw, chh = PW / z, PH / z
    cx = PW / 2 + (330 * S - PW / 2) * .18 * ease(min(t / DUR, 1)); cy = PH / 2 + (1300 * S - PH / 2) * .18 * ease(min(t / DUR, 1))
    cx = min(max(cx, cw / 2), PW - cw / 2); cy = min(max(cy, chh / 2), PH - chh / 2)
    box = (cx - cw / 2, cy - chh / 2, cx + cw / 2, cy + chh / 2)
    im = Image.fromarray((frame * 255 + .5).astype(np.uint8)).resize((1080, 1920), Image.LANCZOS, box=box)
    o = np.asarray(im).astype(np.float32) / 255 * VIG[..., None]
    o = o + grain_bank[i % 6][..., None] * .012
    o = np.clip(o, 0, 1)
    # fade in from black over the first 0.4 s, out over the last 0.5 s
    fade = min(1.0, t / .4, (DUR - t) / .5)
    Image.fromarray((o * max(fade, 0) * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, f'f{i:05d}.jpg'), quality=95)
    if i % 30 == 0: print('frame', i, flush=True)
print('done', N)
