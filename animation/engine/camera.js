'use strict';
/* ============================== CAMERA SYSTEM ==============================
   A camera "spec" is { pos:[x,y,z], target:[x,y,z], f, frame:[fx,fy], roll }.
   frame = where the target sits on screen (0..1). Presets build specs from
   the story geometry; move() interpolates specs over time; shotCam() turns a
   spec into a Cam3. Rules enforced here:
     - focal-length change inside one move is limited to ±6% (no crash zooms)
     - moves are eased in and out; nothing jerks
     - subjects are placed on thirds, with lead room in the look direction  */
/* ---- world scale + projection helpers ---- */
const HR = 26;                 // master head radius in cm: the world scale of every character
const charAt = (cam, X, Z, Y = 0) => { const p = cam.p(X, Y, Z); return { x: p.x, y: p.y, s: HR * p.s }; };
// affine mapping of a local 2D plane (x along u, y downward) in world units onto the screen
function onPlane(cam, o, u, fn) {
  // skip planes that reach behind the camera (an affine map of them would explode across the frame)
  if (cam.view(o[0], o[1], o[2]).Z < 15 || cam.view(o[0] + u[0] * 100, o[1] + u[1] * 100, o[2] + u[2] * 100).Z < 15 || cam.view(o[0], o[1] - 100, o[2]).Z < 15) return;
  const p0 = cam.p(o[0], o[1], o[2]), p1 = cam.p(o[0] + u[0] * 100, o[1] + u[1] * 100, o[2] + u[2] * 100), p2 = cam.p(o[0], o[1] - 100, o[2]);
  g.save(); g.transform((p1.x - p0.x) / 100, (p1.y - p0.y) / 100, (p2.x - p0.x) / 100, (p2.y - p0.y) / 100, p0.x, p0.y); fn(); g.restore();
}
function setLight(o) { LIGHT = Object.assign({ x: -.55, y: -.83, key: 'rgba(255,236,205,0.30)', shadow: 'rgba(38,22,58,0.34)' }, o); }
function dust(t, n, seed, o = {}) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = (R() * W + Math.sin(t * .3 + i) * 30 + t * 8) % W, y = (R() * H - t * (6 + R() * 10) + H) % H, r = .8 + R() * 2.2;
    g.fillStyle = `rgba(${o.col || '255,236,200'},${(.15 + R() * .35) * (o.a || 1)})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
}


const V3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], lerp: (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
const EYE_H = 144;           // head-centre height of the master model in cm (HR = 26)
function lookAt(pos, target, f, frame = [.5, .5], roll = 0) {
  const d = V3.sub(target, pos), hz = Math.hypot(d[0], d[2]);
  const yaw = Math.atan2(d[0], d[2]) / D2R, pitch = Math.atan2(-d[1], hz) / D2R;
  return new Cam3({ pos: { x: pos[0], y: pos[1], z: pos[2] }, yaw, pitch, f, cx: W * frame[0], cy: H * frame[1], roll });
}
function shotCam(spec) { return lookAt(spec.pos, spec.target, spec.f, spec.frame || [.5, .5], spec.roll || 0); }
// point on a circle around target: azimuth deg (0 = camera on -z side looking +z), elevation deg
function orbit(target, dist, az, el) {
  const a = az * D2R, e = el * D2R;
  return [target[0] - Math.sin(a) * Math.cos(e) * dist, target[1] + Math.sin(e) * dist, target[2] - Math.cos(a) * Math.cos(e) * dist];
}
const CAM = {
  // wide establishing: whole set, subject small, high-ish vantage
  establishing(target, o = {}) { return { pos: orbit(target, o.dist || 900, o.az || 0, o.el || 12), target, f: o.f || 1000, frame: o.frame || [.5, .55] }; },
  // three-quarter: ~35° off the subject's facing, slightly above eye line
  threeQuarter(subject, facingDeg, o = {}) {
    const tgt = [subject[0], o.h || 110, subject[2]];
    return { pos: orbit(tgt, o.dist || 520, facingDeg + 180 + (o.side || 1) * (o.off || 35), o.el || 6), target: tgt, f: o.f || 1050, frame: o.frame || [.5, .5] };
  },
  // over-the-shoulder: camera behind `over` (offset to one side), looking at `subject`'s face
  ots(over, subject, o = {}) {
    const side = o.side || 1, back = o.back || 120, sh = o.lateral || 38;
    const d = V3.norm([subject[0] - over[0], 0, subject[2] - over[2]]), r = [d[2], 0, -d[0]];
    const pos = V3.add(V3.add([over[0], o.h || EYE_H + 8, over[2]], V3.mul(d, -back)), V3.mul(r, sh * side));
    return { pos, target: [subject[0], o.th || EYE_H - 18, subject[2]], f: o.f || 1150, frame: o.frame || [side > 0 ? .4 : .6, .42] };
  },
  // close-up on a face: head and shoulders, eyes on the upper third
  closeUp(subject, facingDeg, o = {}) {
    const tgt = [subject[0], o.th || EYE_H - 10, subject[2]];
    return { pos: orbit(tgt, o.dist || 200, facingDeg + 180 + (o.off == null ? 25 : o.off), o.el || 2), target: tgt, f: o.f || 1100, frame: o.frame || [.5, .42] };
  },
  // overhead: looking almost straight down
  overhead(target, o = {}) { const p = [target[0] + (o.dx || 0), target[1] + (o.h || 260), target[2] - (o.back || 40)]; return { pos: p, target, f: o.f || 1000, frame: o.frame || [.5, .5] }; },
  // tracking: keeps a fixed offset from a moving subject, smoothed by averaging recent target samples
  track(subjectAt, offset, o = {}) {
    return t => {
      let acc = [0, 0, 0]; const n = 7, win = o.lag || .35;
      for (let i = 0; i < n; i++) acc = V3.add(acc, subjectAt(t - win * i / (n - 1)));
      const s = V3.mul(acc, 1 / n);
      return { pos: V3.add(s, offset), target: V3.add(s, [0, o.th || 110, 0]), f: o.f || 1050, frame: o.frame || [.5, .5] };
    };
  },
};
// interpolate two specs; enforce zoom limit and ease
function move(A, B, k, o = {}) {
  const fB = clamp(B.f, A.f / (o.maxZoom || 1.06), A.f * (o.maxZoom || 1.06));
  const e = (o.ease || ease)(clamp(k));
  return { pos: V3.lerp(A.pos, B.pos, e), target: V3.lerp(A.target, B.target, e), f: lerp(A.f, fB, e),
    frame: [lerp((A.frame || [.5, .5])[0], (B.frame || [.5, .5])[0], e), lerp((A.frame || [.5, .5])[1], (B.frame || [.5, .5])[1], e)], roll: lerp(A.roll || 0, B.roll || 0, e) };
}
// very small organic drift (camera operator breathing), never more than a few cm
function drift(spec, t, amt = 1) {
  return Object.assign({}, spec, { pos: V3.add(spec.pos, [n1(t * .21, 31) * 3 * amt, n1(t * .17, 37) * 2 * amt, 0]) });
}
