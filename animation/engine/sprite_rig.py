"""Sprite character system: a 2D cartoon character from a sprite sheet, performed in a 3D-rendered set.

The character's look comes only from the artwork (assets/sprites/<name>/hd): nothing is redrawn.
  views      view_front, view_3q_right, view_side_right, view_back, view_side_left, view_3q_left
  walk       walk_1..8 (side view, facing right; mirrored for walking left)
  faces      expr_*, mouth_*, eyes_*  (front-facing heads; features are transplanted onto any view's head)

What it does per frame
  * body: stands, walks (sheet cycle for side walks; a cut-out leg/arm rig built from the front/back view
    for walks toward/away from camera), turns by stepping through the turnaround views (limited animation)
  * head: can turn on its own (glances) by swapping in another view's head at the neck
  * face: expression (upper + lower face), automatic + manual blinks, lip-sync visemes from text
  * placement: feet pinned to a world position seen through a Blender-matched pinhole camera, scaled from
    a world height, warm key/shadow-side shading so the flat art sits in the plate's light

Usage (see lookdev/street-walk/sprite_shot.py):
    cam = Camera(pos, look, f_px, (W, H))
    ch = SpriteCharacter('assets/sprites/worker/hd', height_m=1.75)
    p = Performance(ch, start=(x, y), heading=deg)
    p.walk(0.3, (x2, y2), speed=1.1); p.face(6.1, 'confused'); p.glance(6.2, 'right', 1.2); p.talk(7, 8.5, 'hello there')
    rgba, info = p.render(t, cam)          # rgba: (H, W, 4) float32 premultiplied-free, info: foot px, lifts...
"""
import math, os, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

# ----------------------------------------------------------------------------- camera
class Camera:
    """Blender camera (Z up, metres) with square pixels; f in pixels for the output size."""
    def __init__(self, pos, look, f, size):
        self.pos = np.array(pos, float); self.W, self.H = size; self.f = f
        fw = np.array(look, float) - self.pos; self.fw = fw / np.linalg.norm(fw)
        rt = np.cross(self.fw, [0, 0, 1.0]); self.rt = rt / np.linalg.norm(rt); self.up = np.cross(self.rt, self.fw)
    def proj(self, P):
        d = np.asarray(P, float) - self.pos; z = d @ self.fw
        return np.array([self.W / 2 + self.f * (d @ self.rt) / z, self.H / 2 - self.f * (d @ self.up) / z]), z
    def view_angle(self, P, heading):
        """Angle of the character's facing relative to 'facing the camera' (deg, + = turned to screen-right)."""
        to_cam = self.pos[:2] - np.asarray(P[:2], float); to_cam /= np.linalg.norm(to_cam)
        f = np.array([math.cos(math.radians(heading)), math.sin(math.radians(heading))])
        rt = self.rt[:2] / np.linalg.norm(self.rt[:2])
        return math.degrees(math.atan2(f @ rt, f @ to_cam))

# ----------------------------------------------------------------------------- image helpers
def load(path):
    return np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255
def over(dst, src, x, y):
    """alpha-composite src (h,w,4) onto dst at integer offset (x,y), clipped."""
    H, W = dst.shape[:2]; h, w = src.shape[:2]
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0: return dst
    s = src[y0 - y:y1 - y, x0 - x:x1 - x]; d = dst[y0:y1, x0:x1]
    a = s[..., 3:4]; out_a = a + d[..., 3:4] * (1 - a)
    rgb = (s[..., :3] * a + d[..., :3] * d[..., 3:4] * (1 - a)) / np.maximum(out_a, 1e-6)
    dst[y0:y1, x0:x1] = np.concatenate([rgb, out_a], -1); return dst
def affine(img, M, size):
    """warp RGBA img with 2x3 matrix M mapping OUTPUT (x,y) -> INPUT (x,y)."""
    im = Image.fromarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8))
    out = im.transform(size, Image.AFFINE, tuple(np.asarray(M).flatten()), Image.BICUBIC)
    return np.asarray(out).astype(np.float32) / 255
def premul_resize(img, size):
    """resize RGBA without dark fringes (premultiplied)."""
    pm = img.copy(); pm[..., :3] *= pm[..., 3:4]
    im = Image.fromarray((np.clip(pm, 0, 1) * 255 + .5).astype(np.uint8)).resize(size, Image.LANCZOS)
    o = np.asarray(im).astype(np.float32) / 255; o[..., :3] /= np.maximum(o[..., 3:4], 1e-4); return np.clip(o, 0, 1)
def lum(rgb): return rgb @ np.array([.299, .587, .114], np.float32)

# ----------------------------------------------------------------------------- face analysis
def face_disc(img, top_frac=1.0):
    """white face region of a head: filled disc mask, centre, radius-equivalent, raw white mask."""
    a = img[: int(img.shape[0] * top_frac)]
    L = lum(a[..., :3]); ch = a[..., :3].max(2) - a[..., :3].min(2)
    white = (a[..., 3] > .5) & (L > .72) & (ch < .12)
    lab, n = ndi.label(white)
    if n == 0: return None
    k = np.argmax(ndi.sum(white, lab, range(1, n + 1))) + 1
    d = ndi.binary_fill_holes(lab == k)
    full = np.zeros(img.shape[:2], bool); full[:d.shape[0]] = d
    wfull = np.zeros(img.shape[:2], bool); wfull[:d.shape[0]] = white & d
    ys, xs = np.nonzero(full)
    return dict(mask=full, white=wfull, c=np.array([xs.mean(), ys.mean()]), r=math.sqrt(full.sum() / math.pi))
def feature_keys(img, D):
    """eye band and moustache band of a head (used to map feature layers between heads)."""
    feat = D['mask'] & ~D['white']
    cy, r = D['c'][1], D['r']
    ys, xs = np.nonzero(feat); ny = (ys - cy) / r
    eye = (ny > -.56) & (ny < -.02); low = (ny > .05) & (ny < .45)
    if eye.sum() < 10: return None
    k = dict(ex0=xs[eye].min(), ex1=xs[eye].max(), ey=ys[eye].mean())
    k['my'] = ys[low].mean() if low.sum() > 10 else k['ey'] + .55 * r
    return k

# ----------------------------------------------------------------------------- character
VIEW_ORDER = ['front', '3q_right', 'side_right', 'back', 'side_left', '3q_left']      # every 60 deg, clockwise
VIEW_ANG = {'front': 0, '3q_right': 45, 'side_right': 90, 'back': 180, 'side_left': -90, '3q_left': -45}
VISEMES = {'m': 'closed', 'b': 'closed', 'p': 'closed', 'e': 'slight', 'i': 'slight', 'a': 'wide', 'h': 'open',
           'o': 'round', 'u': 'round', 'w': 'round', 'f': 'frown', 'v': 'frown', 't': 'teeth', 's': 'teeth', 'z': 'teeth',
           'y': 'smile', 'l': 'open', 'r': 'slight', 'n': 'slight', 'd': 'slight', 'k': 'open', 'g': 'open', 'c': 'teeth', 'j': 'teeth'}

class SpriteCharacter:
    def __init__(self, folder, height_m=1.75, seed=3):
        self.dir = folder; self.height_m = height_m; self.seed = seed
        self.img = {}
        for fn in os.listdir(folder):
            if fn.endswith('.png'): self.img[fn[:-4]] = load(os.path.join(folder, fn))
        self.meta = {}
        for n, im in self.img.items():
            a = im[..., 3] > .5; ys, xs = np.nonzero(a)
            m = dict(top=ys.min(), bot=ys.max(), x0=xs.min(), x1=xs.max())
            bot_rows = a[m['bot'] - max(2, int(.03 * im.shape[0])):m['bot'] + 1]
            bx = np.nonzero(bot_rows.any(0))[0]; m['foot'] = np.array([(bx.min() + bx.max()) / 2, m['bot']])
            if n.startswith(('view', 'walk')):
                up = a[:int(m['top'] + (m['bot'] - m['top']) * .55)]
                m['cx_torso'] = np.nonzero(a[int(m['top'] + (m['bot'] - m['top']) * .42)])[0].mean()
            self.meta[n] = m
        # head analysis: discs, feature keys, neck line
        self.heads = {}
        for n, im in self.img.items():
            if n.startswith(('expr', 'mouth', 'eyes')): D = face_disc(im)
            elif n.startswith('view') and n != 'view_back': D = face_disc(im, .45)
            elif n.startswith('walk'): D = face_disc(im, .45)
            else: D = None
            if D is None: continue
            D['keys'] = feature_keys(im, D)
            self.heads[n] = D
        for n in [k for k in self.img if k.startswith('view')]:
            self.meta[n]['neck'] = self._neck(n)
        # canonical (front-facing head) reference: neutral expression
        self.ref = self.heads['expr_neutral']
        # blank (feature-less) bodies for face-capable views
        self.blank = {}
        for n in ['view_front', 'view_3q_right', 'view_3q_left']:
            self.blank[n] = self._erase_features(self.img[n], self.heads[n])
        self.front_rig = {v: self._build_walk_rig('view_' + v) for v in ('front', 'back')}

    # ---------------- analysis helpers
    def _neck(self, n):
        im = self.img[n]; a = im[..., 3] > .5; m = self.meta[n]
        H = m['bot'] - m['top']
        if n in self.heads: y0 = int(self.heads[n]['c'][1] + .7 * self.heads[n]['r'])
        else: y0 = int(m['top'] + .2 * H)
        best, by = 1e9, y0
        for y in range(y0, int(m['top'] + .4 * H)):
            xs = np.nonzero(a[y])[0]
            if len(xs) == 0: continue
            # width of the run through the body centre
            c = int(m['cx_torso']); run = self._run(a[y], c)
            if run and run[1] - run[0] < best: best, by = run[1] - run[0], y
        run = self._run(a[by], int(m['cx_torso'])) or (m['x0'], m['x1'])
        return np.array([(run[0] + run[1]) / 2, by])
    @staticmethod
    def _run(row, c):
        if c < 0 or c >= len(row) or not row[c]:
            xs = np.nonzero(row)[0]
            if len(xs) == 0: return None
            c = xs[np.argmin(abs(xs - c))]
        l = c
        while l > 0 and row[l - 1]: l -= 1
        r = c
        while r < len(row) - 1 and row[r + 1]: r += 1
        return (l, r)
    def _erase_features(self, im, D):
        out = im.copy()
        feat = ndi.binary_dilation(D['mask'] & ~D['white'], iterations=5) & ndi.binary_erosion(D['mask'], iterations=4)
        face_col = np.median(im[D['white']][:, :3], 0)
        # smooth fill: blend the face shading (blurred white region) into the holes
        wf = D['white'].astype(np.float32)
        blur = np.stack([ndi.gaussian_filter(im[..., c] * wf, 6) for c in range(3)], -1) / np.maximum(ndi.gaussian_filter(wf, 6), 1e-3)[..., None]
        fill = np.where(np.isfinite(blur), blur, face_col)
        out[feat, :3] = fill[feat]
        return out
    def _build_walk_rig(self, n):
        """cut the front/back view into hips+torso+head, two legs and two arms for a procedural walk."""
        im = self.blank.get(n, self.img[n]); a = im[..., 3] > .5; m = self.meta[n]; H = m['bot'] - m['top']
        L = lum(im[..., :3]); yellow = (im[..., 0] > .55) & (im[..., 1] > .55) & (im[..., 2] < .45) & a
        vy = np.nonzero(yellow.any(1))[0]
        hip_y = int(vy.max()) if len(vy) else int(m['top'] + .6 * H)
        crotch_y = int(hip_y + .08 * H)
        cx = int(m['cx_torso'])
        # arms: components of the alpha below the sleeve hem that don't contain the body centre column
        sleeve_y = int(vy.min() + .12 * H) if len(vy) else int(m['top'] + .38 * H)
        region = a.copy(); region[:sleeve_y] = False; region[crotch_y + int(.1 * H):] = False
        lab, k = ndi.label(region)
        arms = []
        for i in range(1, k + 1):
            ys, xs = np.nonzero(lab == i)
            if xs.min() <= cx <= xs.max() or len(xs) < 50: continue
            arms.append(dict(mask=lab == i, side=-1 if xs.mean() < cx else 1, pivot=np.array([xs[ys == ys.min()].mean(), ys.min()])))
        arm_mask = np.zeros_like(a)
        for A in arms: arm_mask |= A['mask']
        legs = []
        for side in (-1, 1):
            msk = a & ~arm_mask; msk[:crotch_y] = False
            xx = np.arange(a.shape[1])[None, :]
            msk &= (xx < cx) if side < 0 else (xx >= cx)
            legs.append(dict(mask=msk, side=side))
        body = a & ~arm_mask; body[crotch_y:] = False
        # keep the crotch/hip overlap on the body so the legs tuck under it
        part = lambda mk: np.where(mk[..., None], im, 0) * np.array([1, 1, 1, 1], np.float32)
        return dict(body=part(body), legs=[dict(img=part(l['mask']), side=l['side']) for l in legs],
                    arms=[dict(img=part(A['mask']), side=A['side'], pivot=A['pivot']) for A in arms],
                    hip_y=hip_y, crotch_y=crotch_y, H=H, size=im.shape[:2][::-1])

    # ---------------- face composition
    def features(self, name, part):
        """RGBA feature layer of head `name`, restricted to upper (eyes/brows) or lower (mouth) part, in its own pixels."""
        im = self.img[name]; D = self.heads[name]
        feat = D['mask'] & ~D['white']
        cy, r = D['c'][1], D['r']
        yy = (np.arange(im.shape[0])[:, None] - cy) / r
        sel = feat & ((yy < .02) if part == 'upper' else (yy >= .02))
        sel = ndi.binary_dilation(sel, iterations=1) & D['mask']
        Lw = float(np.median(lum(im[D['white']][:, :3])))
        dark = np.clip((Lw - lum(im[..., :3])) / .3, 0, 1)        # near-white edge pixels fade out: no halos
        out = im.copy(); out[..., 3] = np.where(sel, im[..., 3] * dark, 0)
        return out, D
    def map_matrix(self, src, dst):
        """2x3 matrix taking dst pixel -> src pixel, matching eye span and eye->moustache distance."""
        ks, kd = self.heads[src]['keys'], self.heads[dst]['keys']
        if src != 'expr_neutral' or ks is None:   # other front heads: map through the reference head's geometry
            ks = self._keys_via_ref(src)
        sx = (ks['ex1'] - ks['ex0']) / max(kd['ex1'] - kd['ex0'], 1)
        sy = (ks['my'] - ks['ey']) / max(kd['my'] - kd['ey'], 1)
        cxs, cxd = (ks['ex0'] + ks['ex1']) / 2, (kd['ex0'] + kd['ex1']) / 2
        return np.array([[sx, 0, cxs - sx * cxd], [0, sy, ks['ey'] - sy * kd['ey']]])
    def _keys_via_ref(self, src):
        """feature keys for heads whose sheet omits the moustache: scale the reference keys by disc geometry."""
        R, D = self.ref, self.heads[src]; k = R['keys']; s = D['r'] / R['r']
        tx = lambda x: D['c'][0] + (x - R['c'][0]) * s; ty = lambda y: D['c'][1] + (y - R['c'][1]) * s
        return dict(ex0=tx(k['ex0']), ex1=tx(k['ex1']), ey=ty(k['ey']), my=ty(k['my']))
    def compose_face(self, base, view, upper, lower, moustache=True):
        """paste features onto a blank view sprite. upper/lower: head sprite names."""
        out = base.copy(); D = self.heads['view_' + view]; size = (out.shape[1], out.shape[0])
        layers = []
        if lower:
            if moustache and lower.startswith('mouth'):
                # the talking sheet has no moustache: lay the mouth lower and keep his moustache above it
                L, _ = self.features(lower, 'lower')
                M = self.map_matrix(lower, 'view_' + view); M = M.copy(); M[1, 2] -= .1 * self.heads[lower]['r']
                layers.append(affine(L, M, size))
                Ls, _ = self.features('expr_neutral', 'lower')
                ms = Ls.copy(); Dn = self.heads['expr_neutral']
                yy = (np.arange(ms.shape[0])[:, None] - Dn['c'][1]) / Dn['r']
                ms[..., 3] *= ((yy > .1) & (yy < .42))
                Mm = self.map_matrix('expr_neutral', 'view_' + view).copy(); Mm[1, 2] += .05 * Dn['r']
                layers.append(affine(ms, Mm, size))
            else:
                L, _ = self.features(lower, 'lower'); layers.append(affine(L, self.map_matrix(lower, 'view_' + view), size))
        if upper:
            U, _ = self.features(upper, 'upper'); layers.append(affine(U, self.map_matrix(upper, 'view_' + view), size))
        clip = ndi.binary_erosion(D['mask'], iterations=2).astype(np.float32)
        clip = ndi.gaussian_filter(clip, 1.0)
        for Lr in layers:
            Lr[..., 3] *= clip; over(out, Lr, 0, 0)
        return out
    def blink_side(self, im, D, amount):
        """close the eye on a profile head: paint the eye white and draw a lid line."""
        if amount <= 0 or D is None or D.get('keys') is None: return im
        out = im.copy(); k = D['keys']
        feat = D['mask'] & ~D['white']
        yy = (np.arange(im.shape[0])[:, None] - D['c'][1]) / D['r']
        eye = feat & (yy > -.56) & (yy < -.02)
        if amount > .6:
            col = np.median(im[D['white']][:, :3], 0); out[ndi.binary_dilation(eye, iterations=1) & D['mask'], :3] = col
            ys, xs = np.nonzero(eye)
            if len(xs):
                y = int(ys.mean() + (ys.max() - ys.mean()) * .4); w = max(2, int(D['r'] * .045))
                out[y - w // 2:y + w // 2 + 1, xs.min():xs.max() + 1, :3] = .07
        return out

# ----------------------------------------------------------------------------- performance
def ease(x): x = min(max(x, 0.0), 1.0); return x * x * (3 - 2 * x)

class Performance:
    """A character's timeline: moves (walk / turn), head glances, expressions, talking, blinks."""
    def __init__(self, ch, start, heading):
        self.ch = ch; self.start = (np.array(start, float), heading)
        self.moves = []; self.faces = [(-1e9, 'neutral')]; self.talks = []; self.blinks = []; self.glances = []
        rng = np.random.default_rng(ch.seed); t = rng.uniform(.8, 1.6)
        while t < 600: self.blinks.append(t); t += rng.uniform(2.4, 4.6)
    # ---- authoring
    def _end(self):
        if not self.moves: return self.start[0], self.start[1], -1e9
        m = self.moves[-1]; return m['to'], m['h1'], m['t1']
    def walk(self, t0, to, speed=1.1, end_heading=None, accel=.35):
        p0, h0, _ = self._end(); to = np.array(to, float); d = to - p0; D = float(np.linalg.norm(d))
        hd = math.degrees(math.atan2(d[1], d[0])); T = D / speed + accel
        self.moves.append(dict(kind='walk', t0=t0, t1=t0 + T, T=T, ta=accel, frm=p0, to=to, D=D, h0=h0, hd=hd,
                               h1=hd if end_heading is None else end_heading)); return self
    def turn(self, t0, heading, dur=.5):
        p0, h0, _ = self._end(); self.moves.append(dict(kind='turn', t0=t0, t1=t0 + dur, frm=p0, to=p0, h0=h0, h1=heading)); return self
    def face(self, t0, expr): self.faces.append((t0, expr)); self.faces.sort(); return self
    def blink(self, t0): self.blinks.append(t0); self.blinks.sort(); return self
    def glance(self, t0, view, dur, out=.18):
        """turn only the head to another turnaround view ('3q_right', 'side_left', ...) for dur seconds."""
        self.glances.append((t0, view, dur, out)); return self
    def talk(self, t0, t1, text):
        letters = [c for c in text.lower() if c.isalpha() or c == ' ']
        n = max(1, len(letters)); keys = []
        for i, c in enumerate(letters):
            keys.append((t0 + (t1 - t0) * i / n, 'closed' if c == ' ' else VISEMES.get(c, 'open' if c in 'aeiou' else 'slight')))
        keys.append((t1, None)); self.talks.append(keys); return self
    # ---- evaluation
    def body(self, t):
        p, h = self.start; m = None
        for mv in self.moves:
            if mv['t0'] <= t: m = mv
        if m is None: return p, h, False, 0.0, 0.0
        if t >= m['t1']: return m['to'], m['h1'], False, 0.0, m.get('D', 0.0)
        if m['kind'] == 'turn':
            k = ease((t - m['t0']) / (m['t1'] - m['t0'])); dh = (m['h1'] - m['h0'] + 180) % 360 - 180
            return m['frm'], m['h0'] + dh * k, False, 0.0, 0.0
        tau = t - m['t0']; T, ta = m['T'], m['ta']; vm = 1 / (T - ta)
        ramp = lambda x: x / 2 - ta / (2 * math.pi) * math.sin(math.pi * x / ta)
        if tau < ta: u = vm * ramp(tau)
        elif tau > T - ta: u = 1 - vm * ramp(T - tau)
        else: u = vm * (ta / 2 + tau - ta)
        pos = m['frm'] + (m['to'] - m['frm']) * u
        h = m['hd'] if tau < T - .3 else m['hd'] + ((m['h1'] - m['hd'] + 180) % 360 - 180) * ease((tau - (T - .3)) / .3)
        speed = abs(vm * (1 if ta < tau < T - ta else .5)) * m['D'] / 1.0
        return pos, h, True, speed, u * m['D']
    def expr_at(self, t): return [e for t0, e in self.faces if t0 <= t][-1]
    def viseme_at(self, t):
        for keys in self.talks:
            if keys[0][0] <= t < keys[-1][0]:
                return [v for t0, v in keys if t0 <= t][-1]
        return None
    def blink_at(self, t):
        for b in self.blinks:
            d = t - b
            if 0 <= d < .16: return 'eyes_closed' if .04 < d < .11 else 'eyes_half'
        return None
    def head_view_at(self, t, body_view):
        for t0, view, dur, out in self.glances:
            if t0 <= t < t0 + dur:
                d = t - t0
                if d < out * .5 or d > dur - out * .5: return self._between(body_view, view)
                return view
        return None
    @staticmethod
    def _between(a, b):
        ia, ib = VIEW_ORDER.index(a), VIEW_ORDER.index(b)
        if abs(ia - ib) <= 1 or abs(ia - ib) == 5: return a if abs(VIEW_ANG[a]) > abs(VIEW_ANG[b]) else b
        return VIEW_ORDER[(ia + (1 if (ib - ia) % 6 < 3 else -1)) % 6]

    def render(self, t, cam, step_m=.62):
        ch = self.ch
        pos, heading, moving, speed, dist = self.body(t)
        P0 = np.array([pos[0], pos[1], cam_floor(cam)])
        ang = cam.view_angle(P0, heading)
        view = min(VIEW_ANG, key=lambda v: abs(((VIEW_ANG[v] - ang) + 180) % 360 - 180))
        # face state
        expr = self.expr_at(t); vis = self.viseme_at(t); blink = self.blink_at(t)
        upper = blink or ('expr_' + expr); lower = ('mouth_' + vis) if vis else ('expr_' + expr)
        lifts = [0.0, 0.0]
        if moving and view in ('side_right', 'side_left', '3q_right', '3q_left'):
            # side walk from the sheet's 8-frame cycle (2 steps per cycle)
            ph = (dist / (2 * step_m)) % 1.0; fi = int(ph * 8) % 8
            im = ch.img[f'walk_{fi + 1}']; Dh = ch.heads.get(f'walk_{fi + 1}')
            if blink == 'eyes_closed': im = ch.blink_side(im, Dh, 1)
            flip = view in ('side_left', '3q_left'); anchor_x = ch.meta[f'walk_{fi + 1}']['cx_torso']; foot_y = ch.meta[f'walk_{fi + 1}']['bot']
            lifts = [max(0, math.sin(2 * math.pi * ph)), max(0, -math.sin(2 * math.pi * ph))]
            ref_h = max(ch.meta[f'walk_{i}']['bot'] - ch.meta[f'walk_{i}']['top'] for i in range(1, 9))
        else:
            flip = False
            if view in ('front', '3q_right', '3q_left'):
                base = ch.blank['view_' + view]
                im = ch.compose_face(base, view, upper, lower)
            else:
                im = ch.img['view_' + view]
                if blink == 'eyes_closed' and view != 'back': im = ch.blink_side(im, ch.heads.get('view_' + view), 1)
            hv = self.head_view_at(t, view)
            if hv and hv != view: im = self._swap_head(im, view, hv, upper, lower, blink)
            if moving and view in ('front', 'back'):
                ph = (dist / (2 * step_m)) % 1.0
                im, lifts = self._front_walk(im, view, ph)
            m = ch.meta['view_' + view]; anchor_x = m['foot'][0]; foot_y = m['bot']
            ref_h = ch.meta['view_front']['bot'] - ch.meta['view_front']['top']
        if flip: im = im[:, ::-1]; anchor_x = im.shape[1] - 1 - anchor_x
        # placement: scale from world height
        foot_px, z = cam.proj(P0); top_px, _ = cam.proj(P0 + [0, 0, ch.height_m])
        px_h = foot_px[1] - top_px[1]; k = px_h / ref_h
        w, h = max(1, int(im.shape[1] * k)), max(1, int(im.shape[0] * k))
        spr = premul_resize(im, (w, h))
        spr = self._light(spr, cam)
        canvas = np.zeros((cam.H, cam.W, 4), np.float32)
        over(canvas, spr, int(round(foot_px[0] - anchor_x * k)), int(round(foot_px[1] - foot_y * k)))
        info = dict(t=t, pos=[float(pos[0]), float(pos[1])], heading=heading, view=view, foot=[float(foot_px[0]), float(foot_px[1])],
                    px_h=float(px_h), feet=lifts, expr=expr, viseme=vis, blink=blink)
        return canvas, info

    def _swap_head(self, im, body_view, head_view, upper, lower, blink):
        ch = self.ch
        if head_view in ('front', '3q_right', '3q_left'): src = ch.compose_face(ch.blank['view_' + head_view], head_view, upper, lower)
        else:
            src = ch.img['view_' + head_view]
            if blink == 'eyes_closed' and head_view != 'back': src = ch.blink_side(src, ch.heads.get('view_' + head_view), 1)
        nb, ns = ch.meta['view_' + body_view]['neck'], ch.meta['view_' + head_view]['neck']
        out = im.copy(); cut = int(nb[1]) + 2
        out[:cut, ..., 3] = 0
        head = src.copy(); head[int(ns[1]) + 2:, ..., 3] = 0
        over(out, head, int(round(nb[0] - ns[0])), int(round(nb[1] - ns[1])))
        return out

    def _front_walk(self, im, view, ph):
        """cut-out walk toward/away from camera: alternating leg lifts, body bob and sway, swinging arms."""
        R = self.ch.front_rig[view]; H = R['H']; W, Hh = R['size']
        # parts are cut from the blank sprite; re-cut the face-composed upper body from `im`
        out = np.zeros_like(im)
        step = int(ph * 2) % 2; p = (ph * 2) % 1.0
        bob = -.012 * H * math.sin(math.pi * p)
        lifts = [0.0, 0.0]
        for i, L in enumerate(R['legs']):
            swing = (i == step); lift = .04 * H * math.sin(math.pi * p) if swing else 0.0
            lifts[i] = lift / (.04 * H)
            leg = L['img']
            if swing:   # lifted leg: raised and very slightly shortened (foot coming toward the camera)
                sc = 1 - .03 * math.sin(math.pi * p); cy = R['crotch_y']
                M = np.array([[1, 0, 0], [0, 1 / sc, cy - cy / sc + lift]])
                leg = affine(leg, M, (W, Hh))
            over(out, leg, 0, int(round(bob * .3)))
        body = im.copy(); body[R['crotch_y'] + int(.035 * H):, ..., 3] = 0
        arm_mask = np.zeros(im.shape[:2], bool)
        for A in R['arms']: arm_mask |= A['img'][..., 3] > 0
        body[arm_mask, 3] = 0
        sway = math.radians(1.0) * math.sin(math.pi * ph * 2 - math.pi / 2) * (1 if step == 0 else -1) * 0
        for A in R['arms']:
            # arm swing: rotate about the shoulder pivot (front view: small, mostly reads as a hand bob)
            a = math.radians(5.0) * math.sin(2 * math.pi * ph) * A['side'] * (1 if view == 'front' else -1)
            c, s = math.cos(a), math.sin(a); px, py = A['pivot']
            M = np.array([[c, s, px - c * px - s * py], [-s, c, py + s * px - c * py - 0]])
            arm = affine(A['img'], M, (W, Hh))
            over(out, arm, 0, int(round(bob)))
        over(out, body, 0, int(round(bob)))
        return out, lifts

    def _light(self, spr, cam):
        """sit the flat art in the plate's morning light: warm key, cooler shadow side, slight contrast match."""
        h, w = spr.shape[:2]; xs = np.linspace(-1, 1, w)[None, :, None]
        side = np.clip(.5 + .5 * xs * KEY_SIDE, 0, 1)                    # 1 on the lit side
        key = np.array([1.03, .99, .93], np.float32); shd = np.array([.84, .87, .95], np.float32)
        tint = shd + (key - shd) * (.35 + .65 * side)
        out = spr.copy(); out[..., :3] = np.clip(spr[..., :3] * tint, 0, 1)
        return out

KEY_SIDE = 1.0           # +1: key light falls on the screen-right side of the character
FLOOR_Z = 0.15
def cam_floor(cam): return FLOOR_Z
