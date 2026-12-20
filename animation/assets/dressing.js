'use strict';
/* ============================== SET DRESSING ==============================
   Reusable detail kit for every location: a 3D box / extruded-profile
   primitive with face culling and light-aware shading, plus street furniture,
   vehicles, buildings and interior clutter built on it. Environments may be
   as detailed as we like; characters stay simple (see STYLE_GUIDE.md).     */

// camera position in world space (Cam3 stores it directly)
function camPos(cam) { return [cam.pos.x, cam.pos.y, cam.pos.z]; }
// face shading from the scene key: faces turned toward LIGHT get brighter
function faceShade(n) { const k = -(n[0] * LIGHT.x * .6) + n[1] * .9 - (n[2] * LIGHT.y * .15); return clamp(.84 + k * .16, .72, 1.08); }
const _faceVis = (cam, n, p) => { const c = camPos(cam); return n[0] * (c[0] - p[0]) + n[1] * (c[1] - p[1]) + n[2] * (c[2] - p[2]) > 0; };

// axis-aligned box [x0,y0,z0]–[x1,y1,z1]; col = fill or {top, side, front}; returns visible face paths keyed by name
function box3(cam, a, b, col, o = {}) {
  const [x0, y0, z0] = a, [x1, y1, z1] = b, out = {};
  const F = {
    top: [[0, 1, 0], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]],
    bottom: [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]],
    zp: [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]],
    zn: [[0, 0, -1], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]],
    xp: [[1, 0, 0], [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]]],
    xn: [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]],
  };
  for (const k in F) {
    const [n, q] = F[k], c = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2, (q[0][2] + q[2][2]) / 2];
    if (!_faceVis(cam, n, c)) continue;
    if (q.some(p => cam.view(...p).Z < 4) && q.every(p => cam.view(...p).Z < 4)) continue;
    const base = typeof col === 'string' ? col : (k === 'top' ? col.top : k[0] === 'x' ? col.side : col.front) || col.front || col.side;
    out[k] = wall3(cam, q, shade(base, faceShade(n)), { lw: o.lw == null ? 2 : o.lw, ink: o.ink, tex: o.tex, texA: o.texA, texO: o.texO });
  }
  return out;
}
// prism: 2D profile [[u,v]…] in the plane spanned by axes U (length dir) and V (up), extruded along N from -d to +d
function prism(cam, origin, U, V, N, prof, d, col, o = {}) {
  const P3 = (u, v, w) => [origin[0] + U[0] * u + V[0] * v + N[0] * w, origin[1] + U[1] * u + V[1] * v + N[1] * w, origin[2] + U[2] * u + V[2] * v + N[2] * w];
  const faces = [];
  // strips around the profile
  for (let i = 0; i < prof.length; i++) {
    const a = prof[i], b = prof[(i + 1) % prof.length];
    const du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1;
    const nu = -dv / l, nv = du / l;              // outward for a clockwise (in u-v, v up) profile
    const n = [U[0] * nu + V[0] * nv, U[1] * nu + V[1] * nv, U[2] * nu + V[2] * nv];
    const q = [P3(a[0], a[1], -d), P3(b[0], b[1], -d), P3(b[0], b[1], d), P3(a[0], a[1], d)];
    const c = P3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
    if (_faceVis(cam, n, c)) faces.push({ q, n, z: cam.view(...c).Z });
  }
  faces.sort((p, q) => q.z - p.z);
  for (const f of faces) wall3(cam, f.q, shade(o.stripCol || col, faceShade(f.n)), { lw: o.lw == null ? 2 : o.lw, tex: o.tex, texA: o.texA });
  // cap facing the camera
  let cap = null;
  for (const w of [d, -d]) {
    const n = w > 0 ? N : N.map(v => -v), c = P3(0, 0, w);
    if (_faceVis(cam, n, c)) { cap = { w, path: wall3(cam, prof.map(p => P3(p[0], p[1], w)), shade(col, faceShade(n)), { lw: o.lw == null ? 2.5 : o.lw, tex: o.tex, texA: o.texA }) }; }
  }
  return { P3, cap };
}
// flat polygon on a face at offset w (decals: windows, panels)
function decal(cam, P3, pts, w, col, o = {}) { return wall3(cam, pts.map(p => P3(p[0], p[1], w)), col, { lw: o.lw == null ? 1.6 : o.lw, ink: o.ink, tex: o.tex, texA: o.texA }); }
// world-space wheel / disc
function disc(cam, c, u, v, r, col, lw = 2) { const pts = cam.circ(c, u, v, r, 28); if (pts.some(p => p.z < 4)) return; const pth = poly(pts); g.fillStyle = col; g.fill(pth); if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(pth); } return pth; }
// text painted on a vertical world plane (origin = top-left, u = reading direction); px = cm
function planeText(cam, o, u, txt, size, col, opt = {}) {
  onPlane(cam, o, u, () => { g.font = `${opt.weight || 900} ${size}px Inter`; g.textAlign = opt.align || 'left'; g.textBaseline = 'top'; if (opt.glow) { g.shadowColor = opt.glow; g.shadowBlur = size * .6; } g.fillStyle = col; g.fillText(txt, 0, 0); g.shadowBlur = 0; if (opt.stroke) { g.lineWidth = opt.stroke; g.strokeStyle = INK; g.strokeText(txt, 0, 0); } });
}

/* ------------------------------ vehicles ------------------------------ */
// sedan, length along x (front toward +x when dir = 1), sitting on y = baseY
function sedan(cam, x, z, col, o = {}) {
  const dir = o.dir || 1, y0 = o.y || 0, L = 1;
  const prof = [[-215, 16], [-218, 58], [-200, 78], [-140, 84], [-100, 124], [70, 126], [112, 86], [200, 78], [216, 60], [214, 16]].map(([u, v]) => [u * dir * L, v]);
  if (dir < 0) prof.reverse();
  const org = [x, y0, z];
  const b = cam.p(x, y0, z); if (b.z < 30) return;
  contactShadow(b.x, b.y, b.s * 230, b.s * 46, .5);
  const { P3, cap } = prism(cam, org, [1, 0, 0], [0, 1, 0], [0, 0, 1], prof, 82, col, { tex: TEX.metal, texA: .25 });
  if (!cap) return;
  const w = cap.w + Math.sign(cap.w) * .6;
  // windows on the visible side + B-pillar
  const win = [[-92 * dir, 120], [64 * dir, 121], [102 * dir, 88], [-132 * dir, 88]];
  decal(cam, P3, win, w, '#273049', { lw: 2 });
  const sky = decal(cam, P3, [[-60 * dir, 118], [-20 * dir, 118], [-60 * dir, 90], [-100 * dir, 90]], w + Math.sign(w) * .2, 'rgba(255,255,255,.12)', { lw: 0 });
  wall3(cam, [P3(-14 * dir, 88, w), P3(-6 * dir, 88, w), P3(-6 * dir, 121, w), P3(-14 * dir, 121, w)], shade(col, .7), { lw: 1.2 });
  // door seams, handle, trim
  for (const u of [-130, -10, 108]) cam.line(P3(u * dir, 22, w), P3(u * dir, 82, w), 1.6, 'rgba(10,10,20,.55)');
  for (const u of [-90, 30]) wall3(cam, [P3(u * dir, 66, w), P3((u + 20) * dir, 66, w), P3((u + 20) * dir, 70, w), P3(u * dir, 70, w)], '#c9ccd3', { lw: 1 });
  cam.line(P3(-212 * dir, 40, w), P3(212 * dir, 40, w), 2.2, 'rgba(230,235,245,.35)');
  // wheels
  for (const u of [-140, 140]) {
    const c = P3(u * dir, 30, w + Math.sign(w) * .4);
    disc(cam, c, [1, 0, 0], [0, 1, 0], 30, '#17171d', 2.5);
    disc(cam, c, [1, 0, 0], [0, 1, 0], 15, '#9aa0aa', 1.8);
    disc(cam, c, [1, 0, 0], [0, 1, 0], 5, '#5c6068', 0);
  }
  // lights
  const head = cam.p(...P3(212 * dir, 62, w * .7)), tail = cam.p(...P3(-214 * dir, 62, w * .7));
  if (o.lit) { glow(head.x, head.y, head.s * 60, '255,236,190', .55); glow(tail.x, tail.y, tail.s * 40, '255,70,60', .5); }
  else { glow(tail.x, tail.y, tail.s * 16, '255,70,60', .35); }
  g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(head.x, head.y, Math.max(1.5, head.s * 7), 0, 7); g.fill();
  g.fillStyle = '#d23a32'; g.beginPath(); g.arc(tail.x, tail.y, Math.max(1.5, tail.s * 6), 0, 7); g.fill();
}

/* ------------------------------ street furniture ------------------------------ */
function hydrant(cam, x, z, y = 0) {
  const b = cam.p(x, y, z); if (b.z < 20) return; const s = b.s;
  contactShadow(b.x, b.y, 18 * s, 5 * s, .45);
  const body = shape([P(b.x - 9 * s, b.y), P(b.x + 9 * s, b.y), P(b.x + 8 * s, b.y - 52 * s), P(b.x - 8 * s, b.y - 52 * s)], { wob: .3 * s, step: 8 * s });
  paint(body, '#c8372d', { lw: 2.2, b: { x: b.x, y: b.y - 26 * s, r: 14 * s } });
  paint(ellPath(b.x, b.y - 56 * s, 9 * s, 8 * s, { seed: 2 }), '#c8372d', { lw: 2 });
  for (const d of [-1, 1]) paint(ellPath(b.x + d * 11 * s, b.y - 36 * s, 4 * s, 4 * s, { seed: 4 }), '#a52a22', { lw: 1.8 });
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(b.x - 6 * s, b.y - 50 * s, 2 * s, 44 * s);
}
function parkingMeter(cam, x, z, y = 0) {
  const b = cam.p(x, y, z); if (b.z < 20) return; const s = b.s;
  brush([P(b.x, b.y), P(b.x, b.y - 100 * s)], 4 * s, '#3b3f4a', { raw: true, min: 1.5 });
  const hd = shape([P(b.x - 9 * s, b.y - 100 * s), P(b.x + 9 * s, b.y - 100 * s), P(b.x + 9 * s, b.y - 128 * s), P(b.x - 9 * s, b.y - 128 * s)], { wob: .3 * s, step: 6 * s });
  paint(hd, '#59606e', { lw: 2 }); g.fillStyle = '#cfe8d0'; g.fillRect(b.x - 5 * s, b.y - 124 * s, 10 * s, 7 * s);
}
function newsBox(cam, x, z, col = '#2f62a8') {
  box3(cam, [x - 22, 0, z - 20], [x + 22, 98, z + 20], { front: col, side: col, top: col }, { lw: 2 });
  const w = z + 20.5;
  wall3(cam, [[x - 16, 50, w], [x + 16, 50, w], [x + 16, 84, w], [x - 16, 84, w]], '#e9e4d6', { lw: 1.5 });
  for (let k = 0; k < 4; k++) cam.line([x - 12, 76 - k * 6, w + .2], [x + 10, 76 - k * 6, w + .2], 1.2, 'rgba(40,40,50,.5)');
}
function streetTree(cam, x, z, y = 0, seed = 3) {
  const b = cam.p(x, y, z); if (b.z < 30) return; const s = b.s, R = rng(seed);
  wall3(cam, [[x - 40, y + .3, z - 40], [x + 40, y + .3, z - 40], [x + 40, y + .3, z + 40], [x - 40, y + .3, z + 40]], '#3a3428', { lw: 1.5 });
  for (let k = -3; k <= 3; k++) cam.line([x + k * 10, y + .5, z - 38], [x + k * 10, y + .5, z + 38], 1.2, 'rgba(160,150,130,.45)');
  const trunk = shape([P(b.x - 6 * s, b.y), P(b.x + 6 * s, b.y), P(b.x + 4 * s, b.y - 230 * s), P(b.x - 4 * s, b.y - 230 * s)], { wob: .8 * s, step: 20 * s });
  paint(trunk, '#4a3426', { lw: 2.2 });
  for (const [dx, dy, l] of [[-50, -200, 1], [46, -215, -1]]) brush([P(b.x, b.y + dy * s * .9), P(b.x + dx * s, b.y + (dy - 40) * s)], 4 * s, '#4a3426', { min: 1 });
  for (let i = 0; i < 14; i++) {
    const a = R() * 6.283, r = R() * 70 * s, cx = b.x + Math.cos(a) * r * 1.2, cy = b.y - 280 * s + Math.sin(a) * r * .8;
    paint(ellPath(cx, cy, (38 + R() * 22) * s, (30 + R() * 16) * s, { seed: seed * 10 + i, irr: .18, n: 14 }), ['#2f5d43', '#3b6f4f', '#28503a'][i % 3], { lw: 2 });
  }
}
// storefront building facade on plane z = zf facing +z (viewer looks toward -z), spanning x from xa (left on screen = larger x) to xb
function facade(cam, xa, xb, zf, h, o = {}) {
  const R = rng(o.seed || 1), col = o.col || '#7d3f36';
  wall3(cam, [[xa, 0, zf], [xb, 0, zf], [xb, h, zf], [xa, h, zf]], col, { lw: 2.5, tex: o.brick ? TEX.concrete : TEX.plaster, texA: .5, grime: .35, grimeS: 2 });
  if (o.brick) for (let y = 12; y < h; y += 12) cam.line([xa, y, zf + .3], [xb, y, zf + .3], 1, 'rgba(30,10,10,.22)');
  // cornice
  box3(cam, [Math.min(xa, xb) - 6, h - 16, zf], [Math.max(xa, xb) + 6, h, zf + 12], shade(col, .75), { lw: 2 });
  // upper windows
  const wBay = 70, n = Math.max(1, Math.floor(Math.abs(xa - xb) / wBay));
  for (let fl = 0; fl < Math.floor((h - 300) / 120); fl++) for (let i = 0; i < n; i++) {
    const cx = Math.max(xa, xb) - (i + .5) * Math.abs(xa - xb) / n, y0 = 320 + fl * 120;
    const lit = R() < (o.lit || .35);
    const q = wall3(cam, [[cx - 20, y0, zf + .4], [cx + 20, y0, zf + .4], [cx + 20, y0 + 70, zf + .4], [cx - 20, y0 + 70, zf + .4]], lit ? (R() < .5 ? '#f0c06e' : '#e8a95a') : '#232a48', { lw: 2 });
    if (lit) { const c = cam.p(cx, y0 + 35, zf); glow(c.x, c.y, c.s * 40, '255,200,120', .18); if (R() < .5) wall3(cam, [[cx - 20, y0 + 40, zf + .5], [cx + 20, y0 + 40, zf + .5], [cx + 20, y0 + 70, zf + .5], [cx - 20, y0 + 70, zf + .5]], 'rgba(150,60,50,.55)', { lw: 0 }); }
    cam.line([cx, y0, zf + .6], [cx, y0 + 70, zf + .6], 1.6, '#2b2228');
    box3(cam, [cx - 23, y0 - 5, zf], [cx + 23, y0, zf + 5], '#cfc3a8', { lw: 1.2 });
  }
  // ground-floor shop: lit window, door, awning, sign
  const sx0 = Math.max(xa, xb) - 20, sx1 = Math.min(xa, xb) + 20;
  const shop = wall3(cam, [[sx0, 18, zf + .5], [sx1 + 60, 18, zf + .5], [sx1 + 60, 200, zf + .5], [sx0, 200, zf + .5]], o.shopLit === false ? '#2a2f4a' : '#f3d08f', { lw: 2.5 });
  if (o.shopLit !== false) {
    g.save(); g.clip(shop);
    for (let k = 0; k < 6; k++) { const xx = sx0 - (k + .5) * (sx0 - sx1 - 60) / 6; const p0 = cam.p(xx, 60 + (k % 3) * 30, zf); g.fillStyle = ['#c7553f', '#3f7d6a', '#e2b04a', '#5a6fb0'][k % 4]; g.fillRect(p0.x - p0.s * 8, p0.y - p0.s * 12, p0.s * 16, p0.s * 24); }
    const c = cam.p((sx0 + sx1 + 60) / 2, 110, zf); glow(c.x, c.y, c.s * 140, '255,215,150', .35);
    g.restore();
    const fl = cam.p((sx0 + sx1 + 60) / 2, 0, zf + 60); g.save(); g.translate(fl.x, fl.y); g.scale(1, .3); glow(0, 0, fl.s * 160, '255,200,130', .3); g.restore();
  }
  for (let k = 1; k < 3; k++) { const xx = sx0 - k * (sx0 - sx1 - 60) / 3; cam.line([xx, 18, zf + .7], [xx, 200, zf + .7], 2.5, '#2b2228'); }
  wall3(cam, [[sx1 + 52, 0, zf + .5], [sx1, 0, zf + .5], [sx1, 205, zf + .5], [sx1 + 52, 205, zf + .5]], '#3a2a26', { lw: 2.5 });
  // awning (sloped prism) with stripes
  const aw = o.awning || '#2f6e5b';
  const ax0 = Math.max(xa, xb) - 10, ax1 = Math.min(xa, xb) + 10;
  wall3(cam, [[ax0, 232, zf], [ax1, 232, zf], [ax1, 206, zf + 70], [ax0, 206, zf + 70]], aw, { lw: 2.2 });
  for (let k = 0; k < Math.abs(ax0 - ax1) / 30; k += 2) { const u0 = ax0 - k * 30, u1 = Math.max(ax1, u0 - 30); wall3(cam, [[u0, 232, zf + .2], [u1, 232, zf + .2], [u1, 206, zf + 70.2], [u0, 206, zf + 70.2]], 'rgba(255,248,230,.75)', { lw: 0 }); }
  wall3(cam, [[ax0, 206, zf + 70], [ax1, 206, zf + 70], [ax1, 194, zf + 70], [ax0, 194, zf + 70]], shade(aw, .8), { lw: 2 });
  // sign band
  if (o.sign) {
    const sw = Math.abs(ax0 - ax1) - 40;
    wall3(cam, [[ax0 - 20, 246, zf + 1], [ax0 - 20 - sw, 246, zf + 1], [ax0 - 20 - sw, 290, zf + 1], [ax0 - 20, 290, zf + 1]], o.signCol || '#efe2c4', { lw: 2.2 });
    onPlane(cam, [ax0 - 20, 290, zf + 1.4], [-1, 0, 0], () => { g.font = '900 32px Inter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = o.signInk || col; g.fillText(o.sign, sw / 2, 22); });
  }
  // blade sign (neon, perpendicular)
  if (o.blade) {
    const bx = Math.min(xa, xb) + 30;
    box3(cam, [bx - 3, 300, zf], [bx + 3, 420, zf + 50], '#2b2238', { lw: 2 });
    const c = cam.p(bx, 360, zf + 25); glow(c.x, c.y, c.s * 70, o.bladeGlow || '255,90,120', .35);
    onPlane(cam, [bx + 3.2, 415, zf + 45], [0, 0, -1], () => { g.font = '900 16px Inter'; g.textAlign = 'center'; g.fillStyle = o.bladeCol || '#ff7aa0'; g.shadowColor = o.bladeCol || '#ff7aa0'; g.shadowBlur = 10; [...o.blade].forEach((ch, i) => g.fillText(ch, 20, 18 + i * 19)); g.shadowBlur = 0; });
  }
  // fire escape
  if (o.escape) {
    const ex0 = Math.max(xa, xb) - 40, ex1 = ex0 - 120;
    for (let fl = 0; fl < Math.floor((h - 300) / 120); fl++) {
      const y = 310 + fl * 120;
      box3(cam, [ex1, y, zf], [ex0, y + 3, zf + 36], '#262a33', { lw: 1.2 });
      for (let k = 0; k <= 8; k++) cam.line([ex0 - k * 15, y, zf + 36], [ex0 - k * 15, y + 30, zf + 36], 1.4, '#262a33');
      cam.line([ex0, y + 30, zf + 36], [ex1, y + 30, zf + 36], 2, '#262a33');
      if (fl) cam.line([ex1 + 10, y - 117, zf + 30], [ex0 - 20, y, zf + 30], 2.2, '#262a33');
    }
  }
}

/* ------------------------------ the street outside the laundromat ------------------------------ */
// world: entrance wall z = 0, outside z < 0. Near sidewalk 0..-240, road (y -14) -240..-620, far sidewalk -620..-760, facades at z -760.
const STREET = { curb: -240, road1: -620, facade: -760 };
function streetBeyond(cam, t, o = {}) {
  const { curb, road1, facade: fz } = STREET;
  // night sky
  const top = cam.p(0, 1600, fz - 2000), hz = cam.p(0, 0, -40000);
  g.fillStyle = lingrad(0, top.y, 0, hz.y, ['#141a3e', '#28305e', '#4b456f']); g.fillRect(-W, -H, 3 * W, 3 * H);
  const R = rng(91); for (let i = 0; i < 40; i++) { const sp = cam.p(-1500 + R() * 3000, 900 + R() * 900, fz - 1500); g.fillStyle = `rgba(255,255,240,${.3 + R() * .5})`; g.fillRect(sp.x, sp.y, 1.6, 1.6); }
  // distant towers above the facades
  for (let i = 0; i < 9; i++) { const x = -1400 + i * 340 + (i % 2) * 90, hh = 900 + (i * 37 % 5) * 160; wall3(cam, [[x, 0, fz - 900], [x - 260, 0, fz - 900], [x - 260, hh, fz - 900], [x, hh, fz - 900]], '#1e2446', { lw: 1.5 }); for (let r = 0; r < 12; r++) for (let c = 0; c < 4; c++) if ((r * 7 + c * 3 + i) % 5 === 0) { const wx = x - 40 - c * 55, wy = 300 + r * 50; const q = cam.p(wx, wy, fz - 900); g.fillStyle = 'rgba(255,214,140,.8)'; g.fillRect(q.x, q.y, Math.max(1.5, q.s * 18), Math.max(1.5, q.s * 22)); } }
  // facades across the street
  facade(cam, 760, 380, fz, 720, { col: '#6c4a7a', sign: 'PHARMACY', signCol: '#e8f3ea', signInk: '#2f8a57', awning: '#2f8a57', seed: 3, lit: .4 });
  facade(cam, 370, 20, fz, 620, { col: '#8a4a38', brick: true, sign: 'PIZZA 24H', signCol: '#f7e3b0', signInk: '#c0392b', awning: '#c0392b', seed: 5, escape: true, blade: 'HOTEL', lit: .45 });
  facade(cam, 10, -360, fz, 780, { col: '#3f5a6a', sign: 'NOODLE BAR', signCol: '#1e2433', signInk: '#ffcf6e', awning: '#d9a03a', seed: 8, lit: .3 });
  facade(cam, -370, -760, fz, 680, { col: '#7a5a3a', brick: true, sign: 'BOOKS', signCol: '#efe2c4', signInk: '#5a3a22', awning: '#4b6c9e', seed: 11, shopLit: false, escape: true, lit: .3 });
  // far sidewalk + curb
  wall3(cam, [[-1400, 0, fz], [1400, 0, fz], [1400, 0, road1], [-1400, 0, road1]], '#5f6170', { tex: TEX.concrete, texA: .6, lw: 0 });
  for (let x = -1400; x < 1400; x += 110) cam.line([x, 0, fz], [x, 0, road1], 1.2, 'rgba(20,20,30,.28)');
  wall3(cam, [[-1400, -14, road1], [1400, -14, road1], [1400, 0, road1], [-1400, 0, road1]], '#8b8c96', { lw: 1.5 });
  // road
  const road = wall3(cam, [[-1400, -14, road1], [1400, -14, road1], [1400, -14, curb], [-1400, -14, curb]], '#262835', { tex: TEX.concrete, texA: .7, lw: 0 });
  const zc = (road1 + curb) / 2;
  for (let x = -1400; x < 1400; x += 130) wall3(cam, [[x, -13.6, zc - 3], [x + 70, -13.6, zc - 3], [x + 70, -13.6, zc + 3], [x, -13.6, zc + 3]], '#d9c06a', { lw: 0 });
  wall3(cam, [[-1400, -13.6, curb - 12], [1400, -13.6, curb - 12], [1400, -13.6, curb - 8], [-1400, -13.6, curb - 8]], 'rgba(230,230,230,.55)', { lw: 0 });
  // wet reflections of the shop lights
  g.save(); g.clip(road);
  for (const [x, c] of [[570, '120,230,160'], [195, '255,190,120'], [-175, '255,210,110'], [100, '255,120,150']]) { const p = cam.p(x, -14, road1 + 10), q = cam.p(x, -14, curb); g.fillStyle = lingrad(0, p.y, 0, q.y, [`rgba(${c},.35)`, `rgba(${c},0)`]); g.fillRect(p.x - p.s * 60, p.y, p.s * 120, q.y - p.y); }
  g.restore();
  // traffic: one car passing slowly in the far lane, two parked at the near curb
  const px = 1500 - ((t * 260) % 3000);
  sedan(cam, px, (road1 + zc) / 2, '#d9d4c5', { dir: -1, y: -14, lit: true });
  sedan(cam, -470, curb - 95, '#7f2f3b', { dir: 1, y: -14 });
  sedan(cam, 470, curb - 95, '#35577f', { dir: -1, y: -14 });
  // near curb + sidewalk
  wall3(cam, [[-1400, -14, curb], [1400, -14, curb], [1400, 0, curb], [-1400, 0, curb]], '#9a9ba5', { lw: 1.5 });
  const sw = wall3(cam, [[-1400, 0, curb], [1400, 0, curb], [1400, 0, -.5], [-1400, 0, -.5]], '#6e707c', { tex: TEX.concrete, texA: .6, lw: 0 });
  for (let x = -1400; x < 1400; x += 120) cam.line([x, 0, curb], [x, 0, -.5], 1.3, 'rgba(20,20,30,.3)');
  cam.line([-1400, 0, -120], [1400, 0, -120], 1.3, 'rgba(20,20,30,.3)');
  // warm spill from the laundromat windows onto the wet pavement
  g.save(); g.clip(sw); const sp = cam.p(-100, 0, -60); g.translate(sp.x, sp.y); g.scale(1, .3); glow(0, 0, sp.s * 320, '255,220,160', .28); g.restore();
  // street furniture (far → near)
  const items = [
    [-330, -200, () => { const b = cam.p(-330, 0, -200); if (b.z > 30) lampPost(b.x, b.y, b.s * .95, {}); }],
    [330, -200, () => { const b = cam.p(330, 0, -200); if (b.z > 30) lampPost(b.x, b.y, b.s * .95, {}); }],
    [-180, -190, () => streetTree(cam, -180, -175, 0, 4)],
    [230, -170, () => newsBox(cam, 230, -170)],
    [-60, -205, () => parkingMeter(cam, -60, -205)],
    [175, -205, () => parkingMeter(cam, 175, -205)],
    [20, -200, () => hydrant(cam, 20, -200)],
  ];
  items.sort((a, b) => cam.view(b[0], 0, b[1]).Z - cam.view(a[0], 0, a[1]).Z).forEach(i => i[2]());
  rain(t, o.rain == null ? 70 : o.rain, 4, { len: 30, col: 'rgba(200,210,255,.28)', speed: 1400 });
}

/* ------------------------------ laundromat interior dressing ------------------------------ */
// wall-mounted / ceiling details drawn with the shell (before furniture)
function laundromatWalls(cam, t, o = {}) {
  const { x0, x1, z0, z1, h } = ROOM;
  // ceiling: return-air grilles, sprinkler heads, smoke detector
  for (const [cx, cz] of [[-30, 140], [200, 430], [-200, 720]]) {
    const q = wall3(cam, [[cx - 30, h - .6, cz - 30], [cx + 30, h - .6, cz - 30], [cx + 30, h - .6, cz + 30], [cx - 30, h - .6, cz + 30]], '#dcd6c4', { lw: 1.6, ink: '#8a836e' });
    for (let k = -24; k <= 24; k += 6) cam.line([cx - 26, h - .8, cz + k], [cx + 26, h - .8, cz + k], 1, 'rgba(90,80,60,.45)');
  }
  for (let x = -240; x <= 240; x += 160) for (let z = 120; z < 900; z += 240) { const p = cam.p(x, h - 2, z); if (p.z > 20) { g.fillStyle = '#b9b29c'; g.beginPath(); g.arc(p.x, p.y, Math.max(1.2, p.s * 3), 0, 7); g.fill(); } }
  { const p = cam.p(0, h - 2, 480); if (p.z > 20) paint(ellPath(p.x, p.y, p.s * 5.5, p.s * 2.2, { seed: 2 }), '#f4f1e8', { lw: 1.2 }); }
  // baseboards
  for (const [a, b] of [[[x1 - .5, 8, z0], [x1 - .5, 8, z1]], [[x0, 8, z0 + .5], [x1, 8, z0 + .5]], [[x0, 8, z1 - 1], [x1, 8, z1 - 1]]]) cam.line(a, b, 2.5, 'rgba(60,70,60,.45)');
  // right wall (x = 300) by the entrance: notice board with flyers, rules sign, fire extinguisher, light switches
  const RW = x1 - .6;
  onPlane(cam, [RW, 205, 225], [0, 0, -1], () => {
    const b = shape([P(0, 0), P(150, 0), P(150, 85), P(0, 85)], { wob: .6, step: 20 }); paint(b, '#a87a4c', { lw: 3, tex: TEX.concrete, texA: .5 });
    const R = rng(17);
    for (let i = 0; i < 7; i++) { const fx = 10 + (i % 4) * 34 + R() * 6, fy = 8 + Math.floor(i / 4) * 38 + R() * 6, fw = 26, fh = 30;
      g.save(); g.translate(fx + fw / 2, fy + fh / 2); g.rotate((R() - .5) * .12);
      g.fillStyle = ['#f6f0dc', '#f9f3a7', '#cfe6f2', '#f6c9c0'][i % 4]; g.fillRect(-fw / 2, -fh / 2, fw, fh); g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(-fw / 2, -fh / 2, fw, fh);
      g.fillStyle = 'rgba(40,30,30,.6)'; for (let k = 0; k < 3; k++) g.fillRect(-fw / 2 + 4, -fh / 2 + 5 + k * 5, fw - 8 - (k % 2) * 6, 1.6);
      if (i % 2) for (let k = 0; k < 5; k++) g.fillRect(-fw / 2 + 2 + k * 5, fh / 2 - 7, 1, 7);
      g.fillStyle = '#d9473a'; g.beginPath(); g.arc(0, -fh / 2 + 2, 1.6, 0, 7); g.fill(); g.restore(); }
  });
  onPlane(cam, [RW, 200, 330], [0, 0, -1], () => {
    const b = shape([P(0, 0), P(70, 0), P(70, 50), P(0, 50)], { wob: .4, step: 20 }); paint(b, '#f4efe3', { lw: 2.5 });
    g.fillStyle = '#2f6e5b'; g.fillRect(0, 0, 70, 12); g.fillStyle = '#fff'; g.font = '900 9px Inter'; g.textAlign = 'center'; g.fillText('HOUSE RULES', 35, 9);
    g.fillStyle = 'rgba(40,30,30,.6)'; for (let k = 0; k < 5; k++) g.fillRect(8, 18 + k * 6, 54 - (k % 3) * 8, 1.8);
  });
  { const b = cam.p(RW - 6, 40, 345); if (b.z > 20) { const s = b.s; contactShadow(b.x, b.y + 2 * s, 10 * s, 3 * s, .3);
    paint(shape([P(b.x - 6 * s, b.y), P(b.x + 6 * s, b.y), P(b.x + 6 * s, b.y - 46 * s), P(b.x - 6 * s, b.y - 46 * s)], { wob: .2 * s, step: 6 * s }), '#c8372d', { lw: 2, b: { x: b.x, y: b.y - 23 * s, r: 10 * s } });
    brush([P(b.x, b.y - 46 * s), P(b.x + 2 * s, b.y - 54 * s), P(b.x + 9 * s, b.y - 52 * s)], 2.5 * s, '#222', { min: 1 }); g.fillStyle = '#f1efe6'; g.fillRect(b.x - 4 * s, b.y - 32 * s, 8 * s, 10 * s); } }
  wall3(cam, [[RW, 120, 30], [RW, 120, 42], [RW, 138, 42], [RW, 138, 30]], '#f1efe6', { lw: 1.5 });
  // entrance wall (z = 0), seen from inside: EXIT sign over the door, change machine, OPEN 24 HRS
  if (o.entrance) {
    box3(cam, [84, 262, .5], [126, 280, 7], '#f1efe6', { lw: 1.8 });
    planeText(cam, [119, 277.5, 7.4], [-1, 0, 0], 'EXIT', 13, '#d8352b', { glow: 'rgba(255,60,40,.9)' });
    box3(cam, [195, 70, .5], [255, 175, 26], { front: '#9aa3ad', side: '#7d858f', top: '#b8c0c8' }, { lw: 2.2, tex: TEX.metal, texA: .35 });
    const cf = 26.6;
    wall3(cam, [[248, 160, cf], [202, 160, cf], [202, 145, cf], [248, 145, cf]], '#20262f', { lw: 1.4 });
    planeText(cam, [244, 159, cf + .2], [-1, 0, 0], 'CHANGE', 9, '#7cf0a0', { glow: 'rgba(100,255,150,.8)' });
    wall3(cam, [[244, 132, cf], [206, 132, cf], [206, 124, cf], [244, 124, cf]], '#2b2f36', { lw: 1.2 });
    { const p = cam.p(225, 128, cf + .5); if (p.z > 0) glow(p.x, p.y, p.s * 14, '100,255,150', .45); }
    for (const yy of [104, 90]) wall3(cam, [[234, yy, cf], [216, yy, cf], [216, yy - 6, cf], [234, yy - 6, cf]], '#3a3f48', { lw: 1 });
    wall3(cam, [[242, 80, cf], [208, 80, cf], [208, 72, cf], [242, 72, cf]], '#1d2026', { lw: 1.2 });
    onPlane(cam, [290, 215, .7], [-1, 0, 0], () => { const b = shape([P(0, 0), P(56, 0), P(56, 40), P(0, 40)], { wob: .4, step: 20 }); paint(b, '#1d2433', { lw: 2.5 }); g.textAlign = 'center'; g.font = '900 12px Inter'; g.fillStyle = '#ffd36e'; g.shadowColor = '#ffb347'; g.shadowBlur = 8; g.fillText('OPEN', 28, 17); g.font = '800 8px Inter'; g.fillText('24 HOURS', 28, 31); g.shadowBlur = 0; });
  }
}
// floor-standing dressing: returned as depth-sortable items {x, z, d}
function laundromatFloor(cam, t) {
  const { x0, x1 } = ROOM, items = [];
  // waiting chairs along the right wall, alternating red / teal (moulded plastic)
  [[100, '#d8573f'], [150, '#2f8f86'], [200, '#d8573f'], [250, '#2f8f86']].forEach(([z, col]) => items.push({ x: x1 - 30, z, d: () => chair(cam, x1 - 30, z, col) }));
  // side table with magazines between chairs and the washers
  items.push({ x: x1 - 30, z: 318, d: () => { box3(cam, [x1 - 50, 0, 300], [x1 - 10, 52, 336], { front: '#8a5a36', side: '#6b4428', top: '#a8754c' }, { lw: 2, tex: TEX.wood, texA: .4 });
    box3(cam, [x1 - 44, 52, 306], [x1 - 20, 54, 326], '#d9473a', { lw: 1 }); box3(cam, [x1 - 42, 54, 309], [x1 - 22, 56, 329], '#f2c14e', { lw: 1 }); } });
  // folding table with a stack of folded clothes and a basket
  items.push({ x: -170, z: 560, d: () => {
    for (const [lx, lz] of [[-222, 462], [-118, 462], [-222, 658], [-118, 658]]) cam.line([lx, 0, lz], [lx, 74, lz], 3, '#7d838c');
    const c = cam.p(-170, 0, 560); if (c.z > 20) contactShadow(c.x, c.y, c.s * 70, c.s * 40, .3);
    box3(cam, [-230, 72, 455], [-110, 76, 665], { front: '#e9e6dc', side: '#d8d4c8', top: '#f4f1e8' }, { lw: 2 });
    [['#4a6fa5', 0], ['#efe9df', 3.2], ['#d9473a', 6.4], ['#5cb383', 9.6]].forEach(([col, dy]) => box3(cam, [-205, 76 + dy, 480], [-165, 79 + dy, 520], col, { lw: 1.2, tex: TEX.fabric, texA: .5 }));
    const b = cam.p(-150, 76, 600); if (b.z > 20) basket(b.x, b.y, b.s * .34, { contents() { for (let i = 0; i < 4; i++) paint(ellPath(b.x + (i - 1.5) * 14 * b.s, b.y - 26 * b.s, 14 * b.s, 7 * b.s, { seed: i, irr: .2 }), ['#efe9df', '#f2c14e', '#8f6cc9', '#4aa7bd'][i], { lw: 1.6 }); } });
  } });
  // laundry basket on the floor by the washers + a dropped sock
  items.push({ x: x0 + 90, z: 190, d: () => { const b = cam.p(x0 + 90, 0, 190); if (b.z > 20) basket(b.x, b.y, b.s * .4, { contents() { for (let i = 0; i < 4; i++) paint(ellPath(b.x + (i - 1.5) * 16 * b.s, b.y - 30 * b.s, 16 * b.s, 8 * b.s, { seed: i + 4, irr: .2 }), ['#f2c14e', '#efe9df', '#d9473a', '#5a6fb0'][i], { lw: 1.6 }); } }); } });
  // bin by the vending machine
  items.push({ x: 140, z: 875, d: () => { box3(cam, [125, 0, 862], [155, 62, 888], { front: '#5b6470', side: '#48505a', top: '#2c3036' }, { lw: 2 }); } });
  return items;
}
// flat floor details (drawn right after the tile floor)
function laundromatFloorDecals(cam) {
  // entrance mat
  const m = wall3(cam, [[48, .4, 6], [168, .4, 6], [168, .4, 86], [48, .4, 86]], '#3a3e48', { lw: 2 });
  g.save(); g.clip(m); for (let x = 54; x < 168; x += 6) cam.line([x, .5, 6], [x, .5, 86], 1.2, 'rgba(0,0,0,.35)'); g.restore();
  wall3(cam, [[56, .5, 14], [160, .5, 14], [160, .5, 78], [56, .5, 78]], 'rgba(0,0,0,0)', { lw: 1.5, ink: '#5c6270' });
  // floor drain
  const d = wall3(cam, [[-72, .4, 392], [-48, .4, 392], [-48, .4, 416], [-72, .4, 416]], '#6d6f74', { lw: 1.5 });
  for (let k = 0; k < 5; k++) cam.line([-70 + k * 5, .5, 394], [-70 + k * 5, .5, 414], 1.2, '#2a2b30');
  // a stray dryer sheet
  wall3(cam, [[-150, .5, 300], [-136, .5, 296], [-132, .5, 310], [-146, .5, 314]], '#f7f4ec', { lw: 1.2 });
}
function chair(cam, x, z, col) {
  // moulded seat facing -x (into the room), chrome legs
  for (const [dx, dz] of [[-16, -16], [16, -16], [-16, 16], [16, 16]]) cam.line([x + dx, 0, z + dz], [x + dx * .9, 42, z + dz * .9], 2.2, '#9aa0a8');
  const c = cam.p(x, 0, z); if (c.z > 20) contactShadow(c.x, c.y, c.s * 24, c.s * 14, .3);
  box3(cam, [x - 20, 42, z - 21], [x + 20, 48, z + 21], col, { lw: 2 });
  box3(cam, [x + 16, 48, z - 21], [x + 22, 92, z + 21], col, { lw: 2 });
}
// counter-top clutter (register, pen cup, ticket spike, notepad)
function counterDressing(cam) {
  const y = 74.6;
  // cash register
  box3(cam, [258, y, 546], [288, y + 12, 576], { front: '#3a3f48', side: '#2c3036', top: '#4a505a' }, { lw: 2 });
  box3(cam, [262, y + 12, 556], [284, y + 30, 566], { front: '#2c3036', side: '#23272d', top: '#3a3f48' }, { lw: 1.8 });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const p = cam.p(262 + c * 6.5, y + 12.3, 549 + r * 2.6); if (p.z > 0) { g.fillStyle = '#c9ccd3'; g.fillRect(p.x - p.s * 1.6, p.y - p.s * 1, p.s * 3.2, p.s * 1.8); } }
  { const q = wall3(cam, [[264, y + 20, 555.6], [282, y + 20, 555.6], [282, y + 28, 555.6], [264, y + 28, 555.6]], '#7cc4a0', { lw: 1 }); const p = cam.p(273, y + 24, 555); if (p.z > 0) glow(p.x, p.y, p.s * 12, '140,230,180', .25); }
  // pen cup with pens
  { const b = cam.p(26, y, 566); if (b.z > 20) { const s = b.s; for (const [dx, a, col] of [[-2, -.25, '#2f62a8'], [1, .1, '#d9473a'], [3, .3, '#222']]) brush([P(b.x + dx * s, b.y - 8 * s), P(b.x + (dx + a * 14) * s, b.y - 20 * s)], 1.6 * s, col, { min: 1 });
    paint(shape([P(b.x - 4 * s, b.y - 10 * s), P(b.x + 4 * s, b.y - 10 * s), P(b.x + 3.6 * s, b.y), P(b.x - 3.6 * s, b.y)], { wob: .1 * s, step: 4 * s }), '#e9e4d6', { lw: 1.6 }); } }
  // ticket spike with claim tickets
  { const b = cam.p(44, y, 572); if (b.z > 20) { const s = b.s; brush([P(b.x, b.y), P(b.x, b.y - 16 * s)], 1.2 * s, '#8d9096', { min: 1, raw: true });
    for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#f9f3a7' : '#f6f0dc'; g.save(); g.translate(b.x, b.y - (3 + k * 1.6) * s); g.rotate((k - 1.5) * .25); g.fillRect(-4 * s, -1.2 * s, 8 * s, 2.4 * s); g.restore(); }
    paint(ellPath(b.x, b.y, 4 * s, 1.5 * s, { seed: 1 }), '#3a3f48', { lw: 1 }); } }
  // notepad
  box3(cam, [84, y, 556], [104, y + 1.2, 572], { front: '#f6f0dc', side: '#e9e4d6', top: '#fbf7ea' }, { lw: 1.2 });
  for (let k = 0; k < 4; k++) cam.line([87, y + 1.3, 559 + k * 3.5], [101, y + 1.3, 559 + k * 3.5], .9, 'rgba(70,90,140,.5)');
}
