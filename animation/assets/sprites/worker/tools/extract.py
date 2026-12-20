# Cut every sprite out of the sheet into a transparent PNG (native resolution) + a manifest.
import numpy as np, json, os, sys
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
im = np.asarray(Image.open('sheet.png').convert('RGB')).astype(np.float32)
lum = im @ np.array([.299, .587, .114]); mx, mn = im.max(2), im.min(2); sat = (mx - mn) / (mx + 1)
chroma = mx - mn
bglike = (lum > 21) & (lum < 120) & ((chroma < 16) | ((chroma < .45 * lum) & (lum < 80)))
lab, n = ndi.label(bglike)
bg = np.zeros_like(bglike)
for i, s in enumerate(ndi.find_objects(lab)):
    if s[1].stop - s[1].start > 300 or s[0].stop - s[0].start > 700: bg |= lab == i + 1
fl, fn = ndi.label(~bg)
def comp_at(box):
    x0, y0, x1, y1 = box; sub = fl[y0:y1, x0:x1]
    ids, cnt = np.unique(sub[sub > 0], return_counts=True); return ids[np.argmax(cnt)]
names = {
 'hero': (43, 10, 255, 672),
 'view_front': (316, 71, 425, 376), 'view_3q_left': (457, 72, 571, 377), 'view_side_left': (599, 72, 705, 374),
 'view_back': (724, 70, 825, 374), 'view_side_right': (845, 70, 952, 374), 'view_3q_right': (974, 72, 1079, 374),
 'expr_neutral': (1115, 75, 1242, 212), 'expr_happy': (1254, 72, 1381, 211), 'expr_smirk': (1396, 73, 1523, 211),
 'expr_angry': (1116, 257, 1242, 395), 'expr_surprised': (1254, 254, 1381, 394), 'expr_scared': (1394, 253, 1521, 392),
 'expr_sad': (1116, 448, 1245, 588), 'expr_thinking': (1257, 447, 1383, 595), 'expr_confused': (1394, 439, 1528, 588),
 **{f'walk_{i+1}': b for i, b in enumerate([(304, 504, 393, 677), (408, 504, 480, 678), (513, 503, 583, 677), (608, 504, 691, 677),
                                             (707, 502, 779, 677), (806, 504, 875, 679), (900, 505, 975, 679), (995, 505, 1077, 678)])},
 **{f'mouth_{k}': b for k, b in zip(['closed', 'slight', 'open', 'wide', 'round', 'frown', 'teeth', 'smile'],
     [(24, 801, 147, 933), (158, 801, 282, 933), (291, 801, 411, 931), (419, 801, 539, 931), (547, 802, 668, 932), (673, 802, 794, 932), (801, 801, 921, 932), (930, 801, 1050, 932)])},
 'eyes_open': (1088, 806, 1219, 949), 'eyes_half': (1235, 806, 1367, 949), 'eyes_closed': (1384, 806, 1516, 949),
}
rgba = np.asarray(Image.open('sheet.png').convert('RGBA')).copy()
man = {}
P = 3
for nm, box in names.items():
    cid = comp_at(box)
    x0, y0, x1, y1 = box[0] - P, box[1] - P, box[2] + P, box[3] + P
    m = (fl[y0:y1, x0:x1] == cid)
    if nm == 'expr_confused':                       # keep the floating '?' with the confused face
        sub = fl[y0:y1, x0:x1]; m |= (sub > 0) & (sub != cid) & (np.arange(x1 - x0)[None, :] > (x1 - x0) * .7) & (np.arange(y1 - y0)[:, None] < (y1 - y0) * .35)
    m = ndi.binary_fill_holes(m)
    a = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6))).astype(np.float32)
    a = np.clip((a - 40) / 175, 0, 1) * 255
    out = rgba[y0:y1, x0:x1].copy(); out[..., 3] = a.astype(np.uint8)
    Image.fromarray(out).save(os.path.join(OUT, nm + '.png'))
    man[nm] = {'sheet_box': [x0, y0, x1, y1], 'size': [x1 - x0, y1 - y0]}
json.dump(man, open(os.path.join(OUT, 'manifest_native.json'), 'w'), indent=1)
print(len(man), 'sprites')
