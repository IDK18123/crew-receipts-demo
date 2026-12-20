# Darken the facial hair (moustache, goatee/stubble) on every sprite, leaving boots/belt/mouths untouched.
# usage: recolor_facial_hair.py <sprite folder> [r g b target, default 78 52 32]
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..', 'engine'))
from sprite_rig import load, face_disc
folder = sys.argv[1]
target = np.array([float(v) for v in sys.argv[2:5]] if len(sys.argv) > 4 else [78, 52, 32]) / 255
SRC = np.array([140, 107, 71]) / 255                          # the sheet's facial-hair brown
factor = target / SRC
n_px = 0
for fn in sorted(os.listdir(folder)):
    if not fn.endswith('.png'): continue
    nm = fn[:-4]
    if nm == 'view_back' or nm == 'hero' and False: continue
    im = load(os.path.join(folder, fn))
    D = face_disc(im, .45 if nm.startswith(('view', 'walk', 'hero')) else 1.0)
    if D is None: continue
    zone = ndi.binary_dilation(D['mask'], iterations=max(2, int(D['r'] * .04)))
    rgb = im[..., :3]; r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    chroma = rgb.max(2) - rgb.min(2)
    brown = zone & (r > b + .04) & (g > .55 * r) & (b < .8 * r) & (r < .85)
    w = np.clip((chroma - .04) / .12, 0, 1) * brown              # soft weight: anti-aliased edges blend
    w = ndi.gaussian_filter(w, .6) * brown
    out = im.copy(); out[..., :3] = rgb * (1 + (factor - 1) * w[..., None])
    n_px += int((w > .5).sum())
    Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(folder, fn))
print(folder, 'recoloured px', n_px)
