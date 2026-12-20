# Cartoon-aware upscale: Lanczos colour + re-thresholded (vector-like) ink lines and silhouette edge.
import numpy as np, sys, os, json
from PIL import Image, ImageFilter
import cv2
def smoothstep(e0, e1, x): t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)
def up(im, K):
    a = np.asarray(im).astype(np.float32) / 255
    h, w = a.shape[:2]; H, W = int(h * K), int(w * K)
    rgb = cv2.resize(a[..., :3], (W, H), interpolation=cv2.INTER_LANCZOS4)
    # gentle edge-preserving clean-up of the colour fills (kills JPEG-ish noise, keeps shading)
    rgb = cv2.bilateralFilter(np.clip(rgb, 0, 1).astype(np.float32), int(K * 2) | 1, .03, K * 1.2)
    lum = a[..., :3] @ np.array([.299, .587, .114], np.float32)
    ink = smoothstep(.12, .045, lum) * a[..., 3]                                    # soft ink coverage at native res
    inkU = cv2.resize(cv2.GaussianBlur(ink, (0, 0), .55), (W, H), interpolation=cv2.INTER_CUBIC)
    inkA = smoothstep(.36, .56, inkU)[..., None]
    ink_col = np.array([.07, .065, .065], np.float32)
    rgb = rgb * (1 - inkA) + ink_col * inkA
    al = cv2.resize(cv2.GaussianBlur(a[..., 3], (0, 0), .6), (W, H), interpolation=cv2.INTER_CUBIC)
    al = smoothstep(.38, .62, al)
    out = np.dstack([np.clip(rgb, 0, 1), al])
    return Image.fromarray((out * 255 + .5).astype(np.uint8))
if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]; os.makedirs(dst, exist_ok=True)
    man = json.load(open(os.path.join(src, 'manifest_native.json')))
    K = {'hero': 2.5}
    for n in man:
        k = K.get(n, 4 if n.startswith(('view', 'walk')) else 3)
        up(Image.open(os.path.join(src, n + '.png')).convert('RGBA'), k).save(os.path.join(dst, n + '.png'))
        man[n]['scale'] = k
    json.dump(man, open(os.path.join(dst, 'manifest_hd.json'), 'w'), indent=1)
