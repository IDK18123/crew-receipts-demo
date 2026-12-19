/* =========================================================================
   ONE SOCK — 2.5D render engine
   noise · procedural textures · organic ink · 3D camera · parallax layers ·
   depth of field · lighting helpers · grading
   ========================================================================= */
'use strict';
const W = 1080, H = 1920;
let g = null;                      // current 2D context (swapped while baking)
const INK = '#2a1a14';

/* ---------------- math ---------------- */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mix2 = (p, q, t) => ({ x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) });
const prog = (t, a, b) => clamp((t - a) / (b - a));
const smooth = t => t * t * (3 - 2 * t);
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeIn = t => t * t * t;
const easeOutBack = (t, c = 1.7) => 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
// damped spring response to a step at t=0 (follow-through / overshoot)
const spring = (t, f = 2.2, d = 4.5) => t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(f * Math.PI * 2 * t);
// keyframe track: [[t, v, easeFn?], ...]
function track(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e] = keys[i];
    if (t <= t1) {
      const [t0, v0] = keys[i - 1];
      const u = (e || ease)((t - t0) / (t1 - t0));
      return typeof v0 === 'number' ? lerp(v0, v1, u) : { x: lerp(v0.x, v1.x, u), y: lerp(v0.y, v1.y, u) };
    }
  }
  return keys[keys.length - 1][1];
}
const D2R = Math.PI / 180;
const len = (x, y) => Math.hypot(x, y);

/* ---------------- noise ---------------- */
function hash2(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s = 0, px = 0, py = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = (a, p) => p ? ((a % p) + p) % p : a;
  const x0 = w(xi, px), x1 = w(xi + 1, px), y0 = w(yi, py), y1 = w(yi + 1, py);
  const a = hash2(x0, y0, s), b = hash2(x1, y0, s), c = hash2(x0, y1, s), d = hash2(x1, y1, s);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function fbm(x, y, oct = 4, s = 0, px = 0, py = 0) {
  let a = .5, f = 1, sum = 0, n = 0;
  for (let i = 0; i < oct; i++) { sum += a * vnoise(x * f, y * f, s + i * 17, px * f, py * f); n += a; a *= .5; f *= 2; }
  return sum / n;
}
const n1 = (t, s = 0) => vnoise(t, 0.5, s) * 2 - 1;             // smooth 1D noise -1..1
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 | 0; s ^= s >>> 13; return (s >>> 0) / 4294967296; }; }

/* ---------------- canvases ---------------- */
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
function withCtx(c, fn) { const prev = g; g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; try { fn(); } finally { g = prev; } return c; }

/* ---------------- procedural textures (soft-light overlays, 128 = neutral) ---------------- */
function makeTex(w, h, fn) {
  const c = mkCanvas(w, h), x = c.getContext('2d'), id = x.createImageData(w, h), d = id.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const v = fn(i, j), k = (j * w + i) * 4;
    const r = Array.isArray(v) ? v : [v, v, v, 255];
    d[k] = r[0]; d[k + 1] = r[1]; d[k + 2] = r[2]; d[k + 3] = r[3] == null ? 255 : r[3];
  }
  x.putImageData(id, 0, 0); return c;
}
const TEX = {};
function buildTextures() {
  const S = 256;
  // fine film/material grain
  TEX.grain = makeTex(S, S, (x, y) => 128 + (hash2(x, y, 3) - .5) * 70);
  // woven fabric
  TEX.fabric = makeTex(S, S, (x, y) => {
    const wv = ((x >> 1) + (y >> 1)) % 2 ? 1 : -1;
    const th = Math.sin(x * 1.6) * .5 + Math.sin(y * 1.6) * .5;
    return 128 + wv * 10 + th * 8 + (hash2(x, y, 9) - .5) * 26 + (fbm(x / 32, y / 32, 3, 4, 8, 8) - .5) * 30;
  });
  // knit (cardigan / cap)
  TEX.knit = makeTex(S, S, (x, y) => {
    const v = Math.abs(((x % 8) - 4)) * 6 + Math.sin(y * .8 + (x % 8 < 4 ? 0 : 1.6)) * 10;
    return 128 + v - 12 + (hash2(x, y, 2) - .5) * 24;
  });
  // wood grain — grain runs along X; tileable
  TEX.wood = makeTex(512, 256, (x, y) => {
    const warp = fbm(x / 64, y / 32, 4, 11, 8, 8) * 26;
    const ring = Math.sin((y + warp) * .55 + fbm(x / 128, y / 16, 2, 5, 4, 16) * 6);
    const fleck = hash2(x >> 1, y, 6) > .985 ? -30 : 0;
    const pore = (hash2(x, y, 12) - .5) * 20;
    return 128 + ring * 22 + pore + fleck + (fbm(x / 128, y / 64, 3, 2, 4, 4) - .5) * 40;
  });
  // plaster / painted wall
  TEX.plaster = makeTex(S, S, (x, y) => 128 + (fbm(x / 40, y / 40, 5, 21, 6.4, 6.4) - .5) * 46 + (hash2(x, y, 8) - .5) * 14 + (hash2(x >> 2, y >> 2, 1) > .97 ? -18 : 0));
  // concrete / asphalt
  TEX.concrete = makeTex(S, S, (x, y) => 128 + (fbm(x / 24, y / 24, 5, 31, 10.67, 10.67) - .5) * 60 + (hash2(x, y, 4) - .5) * 40 + (hash2(x, y, 5) > .993 ? 50 : 0));
  // large-scale grime / staining (alpha mask, dark)
  TEX.grime = makeTex(S, S, (x, y) => { const v = fbm(x / 48, y / 48, 5, 41, 5.33, 5.33); const a = clamp((v - .45) * 3) * 120; return [40, 28, 24, a]; });
  // brushed metal
  TEX.metal = makeTex(S, S, (x, y) => 128 + (fbm(x / 128, y / 1.5, 3, 51, 2, 170.67) - .5) * 60 + (hash2(x, y, 7) - .5) * 10);
  // paper / poster
  TEX.paper = makeTex(S, S, (x, y) => 128 + (fbm(x / 20, y / 20, 4, 61, 12.8, 12.8) - .5) * 26 + (hash2(x, y, 3) - .5) * 12);
  // film grain frames
  TEX.film = [0, 1, 2, 3].map(k => makeTex(384, 384, (x, y) => 128 + (hash2(x, y, 100 + k) + hash2(x + 1, y, 100 + k) - 1) * 60));
}
const _patCache = new WeakMap();
function pat(tex, mat) {
  let m = _patCache.get(g); if (!m) { m = new Map(); _patCache.set(g, m); }
  let p = m.get(tex); if (!p) { p = g.createPattern(tex, 'repeat'); m.set(tex, p); }
  p.setTransform(mat || new DOMMatrix());
  return p;
}
// overlay a texture onto a path
function texFill(path, tex, alpha = .5, o = {}) {
  g.save();
  g.globalCompositeOperation = o.mode || 'soft-light';
  g.globalAlpha = alpha;
  let m = new DOMMatrix();
  if (o.x || o.y) m = m.translate(o.x || 0, o.y || 0);
  if (o.rot) m = m.rotate(o.rot);
  if (o.scale) m = m.scale(o.scale, o.sy || o.scale);
  g.fillStyle = pat(tex, m);
  g.fill(path);
  g.restore();
}

/* ---------------- organic geometry ---------------- */
// Catmull-Rom spline through points → Path2D
function spline(pts, closed = true, path = new Path2D(), move = true) {
  const n = pts.length; if (n < 2) return path;
  const P = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  if (move) path.moveTo(pts[0].x, pts[0].y);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    path.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
  }
  if (closed) path.closePath();
  return path;
}
// irregular ellipse points
function ellPts(cx, cy, rx, ry, o = {}) {
  const n = o.n || 28, seed = o.seed || 1, irr = o.irr == null ? .025 : o.irr, rot = o.rot || 0, out = [];
  const a0 = o.a0 || 0, a1 = o.a1 == null ? Math.PI * 2 : o.a1, closed = o.a1 == null;
  for (let i = 0; i < n + (closed ? 0 : 1); i++) {
    const a = a0 + (a1 - a0) * i / n;
    const k = 1 + (vnoise(Math.cos(a) * 1.3 + 9, Math.sin(a) * 1.3 + seed * 3.1, seed) - .5) * 2 * irr;
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
    out.push({ x: cx + x * Math.cos(rot) - y * Math.sin(rot), y: cy + x * Math.sin(rot) + y * Math.cos(rot) });
  }
  return out;
}
const ellPath = (cx, cy, rx, ry, o) => spline(ellPts(cx, cy, rx, ry, o), true);
// wobble a polyline/polygon along its normals with low-frequency noise (hand-drawn feel)
function wobble(pts, amp = 2, seed = 1, freq = .02) {
  return pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length], o = pts[(i - 1 + pts.length) % pts.length];
    let nx = -(q.y - o.y), ny = q.x - o.x; const L = len(nx, ny) || 1; nx /= L; ny /= L;
    const d = (vnoise(p.x * freq, p.y * freq, seed) - .5) * 2 * amp;
    return { x: p.x + nx * d, y: p.y + ny * d };
  });
}
// subdivide a polygon so wobble has something to act on
function densify(pts, step = 18, closed = true) {
  const out = [];
  const m = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], L = len(b.x - a.x, b.y - a.y), k = Math.max(1, Math.round(L / step));
    for (let j = 0; j < k; j++) out.push(mix2(a, b, j / k));
  }
  if (!closed) out.push(pts[pts.length - 1]);
  return out;
}
// organic polygon (hand-cut shape) from straight corners
function shape(pts, o = {}) {
  let p = densify(pts, o.step || 22, true);
  p = wobble(p, o.wob == null ? 1.6 : o.wob, o.seed || 7, o.freq || .03);
  if (o.sharp) { const path = new Path2D(); p.forEach((q, i) => i ? path.lineTo(q.x, q.y) : path.moveTo(q.x, q.y)); path.closePath(); return path; }
  return spline(p, true);
}
// tapered brush stroke through points (variable-width ink line)
function brush(pts, w = 4, color = INK, o = {}) {
  if (pts.length < 2) return;
  const sm = o.raw ? pts : resampleSpline(pts, o.res || 10);
  const L = [], R = [], n = sm.length, t0 = o.taper == null ? 1 : o.taper;
  for (let i = 0; i < n; i++) {
    const a = sm[Math.max(0, i - 1)], b = sm[Math.min(n - 1, i + 1)];
    let dx = b.x - a.x, dy = b.y - a.y; const l = len(dx, dy) || 1; dx /= l; dy /= l;
    const u = i / (n - 1);
    const prof = o.profile ? o.profile(u) : Math.pow(Math.sin(Math.PI * clamp(u * .92 + .04)), .55 * t0) ;
    const ww = w * (o.min || .15) + w * (1 - (o.min || .15)) * prof;
    L.push({ x: sm[i].x - dy * ww / 2, y: sm[i].y + dx * ww / 2 }); R.push({ x: sm[i].x + dy * ww / 2, y: sm[i].y - dx * ww / 2 });
  }
  const p = new Path2D(); const all = L.concat(R.reverse());
  all.forEach((q, i) => i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y)); p.closePath();
  g.fillStyle = color; g.fill(p);
}
function resampleSpline(pts, perSeg = 10) {
  if (pts.length < 3) { const o = []; for (let i = 0; i <= perSeg; i++) o.push(mix2(pts[0], pts[1], i / perSeg)); return o; }
  const out = [], n = pts.length, P = i => pts[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let j = 0; j < perSeg; j++) {
      const t = j / perSeg, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  out.push(pts[n - 1]); return out;
}
// tube outline (limbs, sleeves) through spine points with per-point radii
function tube(sp, rad, o = {}) {
  const pts = resampleSpline(sp, 8), n = pts.length;
  const rAt = u => { const k = u * (rad.length - 1), i = Math.min(rad.length - 2, Math.floor(k)); return lerp(rad[i], rad[i + 1], k - i); };
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b.x - a.x, dy = b.y - a.y; const l = len(dx, dy) || 1; dx /= l; dy /= l;
    const r = rAt(i / (n - 1)) * (1 + (vnoise(i * .4, 3, o.seed || 1) - .5) * .06);
    L.push({ x: pts[i].x - dy * r, y: pts[i].y + dx * r }); R.push({ x: pts[i].x + dy * r, y: pts[i].y - dx * r });
  }
  const capA = [], capB = [];
  const e0 = pts[0], e1 = pts[n - 1];
  if (o.capStart !== false) for (let k = 1; k < 6; k++) { const a = Math.atan2(L[0].y - e0.y, L[0].x - e0.x) + Math.PI * k / 6; const r = rAt(0); capA.push({ x: e0.x + Math.cos(a) * r, y: e0.y + Math.sin(a) * r }); }
  if (o.capEnd !== false) for (let k = 1; k < 6; k++) { const a = Math.atan2(R[n - 1].y - e1.y, R[n - 1].x - e1.x) + Math.PI * k / 6; const r = rAt(1); capB.push({ x: e1.x + Math.cos(a) * r, y: e1.y + Math.sin(a) * r }); }
  // assemble: start cap → R side → end cap → L side back
  const ring = [];
  capA.forEach(p => ring.push(p)); R.forEach(p => ring.push(p)); capB.forEach(p => ring.push(p)); L.slice().reverse().forEach(p => ring.push(p));
  return spline(ring, true);
}

/* ---------------- painting ---------------- */
let LIGHT = { x: -.55, y: -.83, key: 'rgba(255,236,205,0.30)', shadow: 'rgba(38,22,58,0.34)', rim: null };
// fill a path with base colour + directional shading + optional texture + ink outline
function paint(path, fill, o = {}) {
  g.fillStyle = fill; g.fill(path);
  if (o.tex) texFill(path, o.tex, o.texA == null ? .45 : o.texA, o.texO || {});
  if (o.b) { // bounds {x,y,r}: directional light gradient across the shape
    const { x, y, r } = o.b, k = o.shadeK == null ? 1 : o.shadeK;
    const gr = g.createLinearGradient(x + LIGHT.x * r, y + LIGHT.y * r, x - LIGHT.x * r, y - LIGHT.y * r);
    gr.addColorStop(0, LIGHT.key.replace(/[\d.]+\)$/, (parseFloat(LIGHT.key.match(/[\d.]+\)$/)) * k) + ')'));
    gr.addColorStop(.45, 'rgba(0,0,0,0)');
    gr.addColorStop(1, LIGHT.shadow.replace(/[\d.]+\)$/, (parseFloat(LIGHT.shadow.match(/[\d.]+\)$/)) * k) + ')'));
    g.fillStyle = gr; g.fill(path);
  }
  if (o.after) { g.save(); g.clip(path); o.after(); g.restore(); }
  if (o.lw !== 0) {
    g.lineWidth = o.lw || 4; g.strokeStyle = o.ink || INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(path);
  }
}
// inner rim light: offset shape subtract trick (lit edge on light side)
function rimLight(path, amt, color, alpha = 1) {
  if (!color) return;
  g.save(); g.clip(path);
  g.globalAlpha = alpha;
  g.lineWidth = amt * 2.2; g.strokeStyle = color;
  g.translate(LIGHT.x * amt * .1, LIGHT.y * amt * .1);
  g.filter = 'none';
  g.stroke(path);
  g.restore();
}
// soft ambient-occlusion / contact shadow
function contactShadow(x, y, rx, ry, a = .45, col = '20,12,24') {
  const gr = g.createRadialGradient(x, y, 0, x, y, rx);
  gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(.55, `rgba(${col},${a * .55})`); gr.addColorStop(1, `rgba(${col},0)`);
  g.save(); g.translate(x, y); g.scale(1, ry / rx); g.translate(-x, -y);
  g.fillStyle = gr; g.fillRect(x - rx, y - rx, rx * 2, rx * 2); g.restore();
}
function glow(x, y, r, col, a = .5) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(.4, `rgba(${col},${a * .35})`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
function lingrad(x0, y0, x1, y1, stops) { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => Array.isArray(c) ? gr.addColorStop(c[0], c[1]) : gr.addColorStop(i / (stops.length - 1), c)); return gr; }
function rect(x, y, w, h) { const p = new Path2D(); p.rect(x, y, w, h); return p; }
function poly(pts) { const p = new Path2D(); if (!pts.length) return p; pts.forEach((q, i) => i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y)); p.closePath(); return p; }
const P = (x, y) => ({ x, y });

/* ---------------- 3D camera for set perspective ---------------- */
class Cam3 {
  // pos {x,y,z}, yaw (deg, + turns right), pitch (deg, + looks down), f focal px, c screen centre
  constructor(o) { Object.assign(this, { pos: { x: 0, y: 160, z: 0 }, yaw: 0, pitch: 0, f: 1400, cx: W / 2, cy: H / 2, roll: 0 }, o); this._u(); }
  _u() { this.cy_ = Math.cos(this.yaw * D2R); this.sy_ = Math.sin(this.yaw * D2R); this.cp_ = Math.cos(this.pitch * D2R); this.sp_ = Math.sin(this.pitch * D2R); }
  view(x, y, z) {
    let dx = x - this.pos.x, dy = y - this.pos.y, dz = z - this.pos.z;
    let X = dx * this.cy_ - dz * this.sy_, Z = dx * this.sy_ + dz * this.cy_;
    let Y = dy * this.cp_ + Z * this.sp_; Z = -dy * this.sp_ + Z * this.cp_;
    return { X, Y, Z };
  }
  p(x, y, z) { const v = this.view(x, y, z); const k = this.f / Math.max(1, v.Z); return { x: this.cx + v.X * k, y: this.cy - v.Y * k, s: k, z: v.Z }; }
  proj(v) { const k = this.f / v.Z; return { x: this.cx + v.X * k, y: this.cy - v.Y * k, s: k, z: v.Z }; }
  // polygon with near-plane clipping (Sutherland–Hodgman in view space)
  quad(pts, near = 4) {
    const V = pts.map(q => this.view(q[0], q[1], q[2])), out = [];
    for (let i = 0; i < V.length; i++) {
      const a = V[i], b = V[(i + 1) % V.length], ia = a.Z >= near, ib = b.Z >= near;
      if (ia) out.push(a);
      if (ia !== ib) { const k = (near - a.Z) / (b.Z - a.Z); out.push({ X: a.X + (b.X - a.X) * k, Y: a.Y + (b.Y - a.Y) * k, Z: near }); }
    }
    return poly(out.map(v => this.proj(v)));
  }
  line(a, b, w = 2, col = INK, near = 4) {
    let A = this.view(...a), B = this.view(...b);
    if (A.Z < near && B.Z < near) return;
    if (A.Z < near || B.Z < near) { const k = (near - A.Z) / (B.Z - A.Z), C = { X: A.X + (B.X - A.X) * k, Y: A.Y + (B.Y - A.Y) * k, Z: near }; if (A.Z < near) A = C; else B = C; }
    const P0 = this.proj(A), P1 = this.proj(B);
    g.beginPath(); g.moveTo(P0.x, P0.y); g.lineTo(P1.x, P1.y); g.lineWidth = w; g.strokeStyle = col; g.stroke();
  }
  // circle lying in a plane: centre c, axes u,v (3D vectors)
  circ(c, u, v, r, n = 40) { const o = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; o.push(this.p(c[0] + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * r, c[1] + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * r, c[2] + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * r)); } return o; }
}

/* ---------------- layers, parallax and depth of field ---------------- */
// bake a static layer once (with optional blur for depth of field)
function bake(fn, o = {}) {
  const pad = o.pad == null ? 260 : o.pad, w = W + pad * 2, h = H + pad * 2;
  const c = mkCanvas(w, h);
  withCtx(c, () => { g.translate(pad, pad); fn(); });
  let img = c;
  if (o.blur) {
    const b = mkCanvas(w, h); withCtx(b, () => { g.filter = `blur(${o.blur}px)`; g.drawImage(c, 0, 0); });
    img = b;
  }
  return { img, ox: -pad, oy: -pad };
}
// camera: {x, y, z (zoom), roll}; layer parallax p (0 = infinitely far, 1 = subject plane, >1 foreground)
function applyCam(cam, p) {
  const z = 1 + (cam.z - 1) * p;
  g.translate(W / 2 + (cam.sx || 0), H / 2 + (cam.sy || 0));
  if (cam.roll) g.rotate(cam.roll * D2R);
  g.scale(z, z);
  g.translate(-W / 2 - cam.x * p, -H / 2 - cam.y * p);
}
function drawLayers(layers, cam, t) {
  for (const L of layers) {
    if (L.when && !L.when(t)) continue;
    g.save(); applyCam(cam, L.p);
    if (L.alpha != null) g.globalAlpha = typeof L.alpha === 'function' ? L.alpha(t) : L.alpha;
    if (L.img) g.drawImage(L.img.img, L.img.ox, L.img.oy);
    if (L.draw) { if (L.blur) blurDraw(typeof L.blur === 'function' ? L.blur(t) : L.blur, () => L.draw(t)); else L.draw(t); }
    g.restore();
  }
}
// cheap per-frame depth-of-field: render into a downscaled buffer, blur there, composite back
const _bl = {};
function blurDraw(px, fn) {
  if (px < .6) { fn(); return; }
  const k = px > 14 ? 4 : px > 5 ? 3 : 2, w = Math.ceil(W / k), h = Math.ceil(H / k);
  const key = k;
  if (!_bl[key]) _bl[key] = [mkCanvas(w, h), mkCanvas(w, h)];
  const [a, b] = _bl[key];
  const T = g.getTransform(), outer = g;
  const ax = a.getContext('2d'); ax.setTransform(1, 0, 0, 1, 0, 0); ax.clearRect(0, 0, w, h);
  ax.setTransform(new DOMMatrix().scale(1 / k).multiply(T));
  g = ax; try { fn(); } finally { g = outer; }
  const bx = b.getContext('2d'); bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, w, h);
  bx.filter = `blur(${px / k}px)`; bx.drawImage(a, 0, 0); bx.filter = 'none';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, W, H); g.restore();
}

/* ---------------- finishing: grade, vignette, grain ---------------- */
function finish(t, o = {}) {
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  if (o.grade) { g.globalCompositeOperation = 'soft-light'; g.fillStyle = o.grade; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  if (o.tint) { g.globalCompositeOperation = 'multiply'; g.fillStyle = o.tint; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  // vignette
  const v = g.createRadialGradient(W / 2, H * .46, H * .28, W / 2, H * .5, H * .78);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(12,6,18,${o.vig == null ? .5 : o.vig})`);
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  // film grain
  const f = TEX.film[Math.floor(t * 24) % 4];
  g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .32;
  g.fillStyle = pat(f, new DOMMatrix().translate((t * 977) % 384, (t * 613) % 384));
  g.fillRect(0, 0, W, H);
  g.restore();
}
