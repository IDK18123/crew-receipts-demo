'use strict';
/* ============================== CITY (day) ==============================
   A reusable daytime city block. The street runs along x.
     near building facade  z = 0      (faces -z; the narrator's apartment, #842)
     near sidewalk         z 0 … -320 (y 0)
     road                  z -320 … -1060 (y -14): parking | lane +x | lane -x | parking
     far sidewalk          z -1060 … -1380
     far facades           z = -1380  (face +z; café, shops, apartments)
   Interior: apartment room behind the narrator's window, floor y 340.     */
const CITY = { curbN: -320, curbF: -1060, far: -1380, roadY: -14, laneA: -580, laneB: -800, parkN: -395, parkF: -985,
  floor: 340, FH: 320, win: { x0: -60, x1: 60, y0: 430, y1: 590 } };

// camera proxy that sees the world rotated 180° about the vertical axis through (cx, cz): lets one +z-facing
// facade routine build -z-facing facades (rotation, not reflection, so signs still read correctly)
function turnCam(cam, cx = 0, cz = 0) {
  const T = (x, z) => [2 * cx - x, 2 * cz - z];
  const M = q => { const [X, Z] = T(q[0], q[2]); return [X, q[1], Z]; };
  return {
    pos: { x: 2 * cx - cam.pos.x, y: cam.pos.y, z: 2 * cz - cam.pos.z }, f: cam.f,
    view: (x, y, z) => cam.view(...M([x, y, z])), p: (x, y, z) => cam.p(...M([x, y, z])), proj: v => cam.proj(v),
    quad: (pts, n) => cam.quad(pts.map(M), n), line: (a, b, w, c, n) => cam.line(M(a), M(b), w, c, n),
    circ: (c, u, v, r, n) => cam.circ(M(c), [-u[0], u[1], -u[2]], [-v[0], v[1], -v[2]], r, n),
  };
}

// readable text on a z-facing plane at depth z: origin x for a label of width w centred on xc, and its reading direction
function readOn(cam, xc, w, z, off) { const front = cam.pos.z > z; return { o: front ? [xc + w / 2, 0, z + off] : [xc - w / 2, 0, z - off], u: front ? [-1, 0, 0] : [1, 0, 0] }; }
function zText(cam, xc, w, y, z, off, txt, size, col, opt) { const r = readOn(cam, xc, w, z, off); r.o[1] = y; planeText(cam, r.o, r.u, txt, size, col, opt); }
/* ------------------------------ sky + distance ------------------------------ */
function skyDay(cam, t) {
  const top = cam.p(0, 4000, -20000), hz = cam.p(0, 0, -60000);
  g.fillStyle = lingrad(0, Math.min(top.y, hz.y - 1600), 0, hz.y, ['#8fb3cf', '#b9d0df', '#e9dcc6', '#f2d7b8']);
  g.fillRect(-W, -2 * H, 3 * W, 5 * H);
  // thin high clouds, drifting very slowly
  const R = rng(5);
  for (let i = 0; i < 9; i++) { const p = cam.p(-6000 + R() * 12000 + t * 20, 2600 + R() * 1400, -9000); if (p.z < 10) continue; g.save(); g.translate(p.x, p.y); g.scale(1, .22); glow(0, 0, p.s * (900 + R() * 900), '255,250,244', .28); g.restore(); }
  const R2 = rng(5);
  for (let i = 0; i < 9; i++) { const p = cam.p(6000 - R2() * 12000 + t * 20, 2600 + R2() * 1400, 9000); if (p.z < 10) continue; g.save(); g.translate(p.x, p.y); g.scale(1, .22); glow(0, 0, p.s * (900 + R2() * 900), '255,250,244', .28); g.restore(); }
}
// hazy skyline blocks at distance zz (both sides for reverse angles)
function hazeTowers(cam, zz, seed, col) {
  const R = rng(seed);
  for (let i = 0; i < 16; i++) {
    const x = -5200 + i * 650 + R() * 200, w = 380 + R() * 260, h = 1500 + R() * 2600;
    const q = wall3(cam, [[x, 0, zz], [x + w, 0, zz], [x + w, h, zz], [x, h, zz]], col, { lw: 0 });
    for (let r = 0; r < h / 320 - 1; r++) cam.line([x + 20, 300 + r * 320, zz + 1], [x + w - 20, 300 + r * 320, zz + 1], 1, 'rgba(255,255,255,.12)');
    if (R() < .4) box3(cam, [x + w * .3, h, zz - 40], [x + w * .5, h + 260, zz + 40], col, { lw: 0 });
  }
}

/* ------------------------------ building facade (day) ------------------------------ */
// facade on plane z = zf facing +z, spanning x0 < x1. o: col, brick, floors, bays[] (x centres), name, signCol, signInk,
// awning, blade, door {x, num}, hole {fl, bay, draw(quad)}, escape, seed
function dayFacade(cam, x0, x1, zf, o = {}) {
  const R = rng(o.seed || 1), col = o.col || '#b0846a', FH = CITY.FH, G = 340, nf = o.floors || 3, h = G + nf * FH + 40;
  const front = zf + .5;
  // wall body + texture
  wall3(cam, [[x1, 0, zf], [x0, 0, zf], [x0, h, zf], [x1, h, zf]], col, { lw: 2.5, tex: o.brick ? TEX.concrete : TEX.plaster, texA: .45, grime: .14, grimeS: 2.2 });
  if (o.brick) { const q = cam.quad([[x1, G, zf], [x0, G, zf], [x0, h, zf], [x1, h, zf]]); g.save(); g.clip(q); for (let y = G + 9; y < h; y += 9) cam.line([x0, y, front], [x1, y, front], .8, 'rgba(70,30,20,.16)'); g.restore(); }
  // corner pilasters, string courses, cornice
  for (const x of [x0, x1 - 26]) box3(cam, [x, 0, zf], [x + 26, h, zf + 8], shade(col, .92), { lw: 1.8 });
  for (let f = 0; f <= nf; f++) box3(cam, [x0, G + f * FH - 10, zf], [x1, G + f * FH, zf + 7], shade(col, 1.08), { lw: 1.4 });
  box3(cam, [x0 - 10, h - 30, zf], [x1 + 10, h, zf + 24], shade(col, .8), { lw: 2 });
  for (let x = x0; x < x1; x += 40) box3(cam, [x + 8, h - 44, zf], [x + 24, h - 30, zf + 14], shade(col, .74), { lw: 1 });
  // upper windows
  const bays = o.bays || (() => { const n = Math.max(1, Math.floor((x1 - x0) / 170)), out = []; for (let i = 0; i < n; i++) out.push(x0 + (i + .5) * (x1 - x0) / n); return out; })();
  for (let f = 0; f < nf; f++) bays.forEach((cx, bi) => {
    const y0 = G + f * FH + 90, y1 = y0 + 160, hw = o.winHW || 55;
    // reveal (inset), glass, frame, sill, lintel
    wall3(cam, [[cx - hw - 6, y0 - 6, front], [cx + hw + 6, y0 - 6, front], [cx + hw + 6, y1 + 6, front], [cx - hw - 6, y1 + 6, front]], shade(col, .62), { lw: 1.6 });
    const gq = [[cx - hw, y0, front + .2], [cx + hw, y0, front + .2], [cx + hw, y1, front + .2], [cx - hw, y1, front + .2]];
    const hole = o.hole && o.hole.fl === f && o.hole.bay === bi;
    const glass = cam.quad(gq);
    if (hole) o.hole.draw(glass);
    else {
      const a = cam.p(cx, y1, front), b = cam.p(cx, y0, front);
      const state = R();
      g.fillStyle = lingrad(0, a.y, 0, b.y, state < .5 ? ['#cfe0ec', '#8fa9bd', '#5f788d'] : ['#a9bfcf', '#6e889c', '#46596a']); g.fill(glass);
      g.save(); g.clip(glass);
      if (state < .35) { for (const d of [-1, 1]) wall3(cam, [[cx + d * hw, y0, front + .3], [cx + d * hw * .45, y0, front + .3], [cx + d * hw * .55, y1, front + .3], [cx + d * hw, y1, front + .3]], ['#e9dfc9', '#c9d6cf', '#e3c7b8'][bi % 3], { lw: 0 }); }
      else if (state < .55) { for (let y = y1 - 8; y > y0 + 40; y -= 9) cam.line([cx - hw, y, front + .3], [cx + hw, y, front + .3], 1.2, 'rgba(240,236,226,.7)'); }
      const p0 = cam.p(cx - hw, y1, front), p1 = cam.p(cx + hw, y0, front);   // diagonal sky reflection
      g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(p0.x + (p1.x - p0.x) * .1, p0.y); g.lineTo(p0.x + (p1.x - p0.x) * .35, p0.y); g.lineTo(p0.x + (p1.x - p0.x) * .05, p1.y); g.lineTo(p0.x - (p1.x - p0.x) * .2, p1.y); g.fill();
      g.restore();
    }
    g.lineWidth = 2; g.strokeStyle = INK; g.stroke(glass);
    cam.line([cx, y0, front + .4], [cx, y1, front + .4], 2.4, '#efe9dc'); cam.line([cx - hw, y0 + 100, front + .4], [cx + hw, y0 + 100, front + .4], 2.4, '#efe9dc');
    box3(cam, [cx - hw - 10, y0 - 14, zf], [cx + hw + 10, y0 - 6, zf + 12], shade(col, 1.15), { lw: 1.4 });
    box3(cam, [cx - hw - 8, y1 + 6, zf], [cx + hw + 8, y1 + 18, zf + 5], shade(col, .85), { lw: 1.2 });
    if (!hole && R() < .28) { box3(cam, [cx - 30, y0 - 50, zf], [cx + 30, y0 - 14, zf + 40], { front: '#d9dbd8', side: '#b9bcb9', top: '#eceeeb' }, { lw: 1.5 }); for (let k = 0; k < 5; k++) cam.line([cx - 24 + k * 12, y0 - 46, zf + 40.3], [cx - 24 + k * 12, y0 - 18, zf + 40.3], 1, 'rgba(60,60,60,.5)'); }
    else if (!hole && R() < .22) { const pp = cam.p(cx + hw * .5, y0 - 6, zf + 8); if (pp.z > 30) pottedPlant(pp.x, pp.y, pp.s * .35, bi + f); }
  });
  // fire escape over the outer bays
  if (o.escape) for (let f = 0; f < nf; f++) {
    const y = G + f * FH + 82, ex0 = o.escape[0], ex1 = o.escape[1];
    box3(cam, [ex0, y - 4, zf], [ex1, y, zf + 70], '#2d3138', { lw: 1.2 });
    for (let x = ex0; x <= ex1; x += 14) cam.line([x, y, zf + 70], [x, y + 90, zf + 70], 1.3, '#2d3138');
    cam.line([ex0, y + 90, zf + 70], [ex1, y + 90, zf + 70], 2.4, '#2d3138'); cam.line([ex0, y + 45, zf + 70], [ex1, y + 45, zf + 70], 1.4, '#2d3138');
    if (f) { cam.line([ex0 + 20, y - FH + 90, zf + 50], [ex1 - 30, y, zf + 50], 2.6, '#2d3138'); cam.line([ex0 + 34, y - FH + 90, zf + 50], [ex1 - 16, y, zf + 50], 2.6, '#2d3138'); }
  }
  // ground floor: storefront glass, door, awning, sign
  const sx0 = x0 + 40, sx1 = (o.door ? o.door.x - 70 : x1 - 40);
  const shop = wall3(cam, [[sx0, 26, front], [sx1, 26, front], [sx1, 250, front], [sx0, 250, front]], '#4a5a66', { lw: 2.5 });
  g.save(); g.clip(shop);
  const sa = cam.p(sx0, 250, front), sb = cam.p(sx0, 26, front);
  g.fillStyle = lingrad(0, sa.y, 0, sb.y, ['#a7bccb', '#6c8496', '#3f4f5c']); g.fill(shop);
  if (o.interior) o.interior(sx0, sx1, front);
  { const p0 = cam.p(sx0, 250, front), p1 = cam.p(sx1, 26, front); g.fillStyle = 'rgba(255,255,255,.16)'; for (const u of [.15, .55]) { g.beginPath(); g.moveTo(lerp(p0.x, p1.x, u), p0.y); g.lineTo(lerp(p0.x, p1.x, u + .12), p0.y); g.lineTo(lerp(p0.x, p1.x, u + .02), p1.y); g.lineTo(lerp(p0.x, p1.x, u - .1), p1.y); g.fill(); } }
  g.restore();
  for (let x = sx0 + 120; x < sx1 - 30; x += 120) cam.line([x, 26, front + .3], [x, 250, front + .3], 3, '#2b2a2e');
  box3(cam, [sx0 - 6, 0, zf], [sx1 + 6, 26, zf + 8], shade(col, .7), { lw: 1.8 });
  if (o.door) {
    const dx = o.door.x;
    wall3(cam, [[dx - 50, 0, front], [dx + 50, 0, front], [dx + 50, 240, front], [dx - 50, 240, front]], shade(col, .55), { lw: 2 });
    const dq = wall3(cam, [[dx - 42, 0, front + .2], [dx + 42, 0, front + .2], [dx + 42, 222, front + .2], [dx - 42, 222, front + .2]], o.door.col || '#3c4a42', { lw: 2.2 });
    wall3(cam, [[dx - 30, 110, front + .4], [dx + 30, 110, front + .4], [dx + 30, 205, front + .4], [dx - 30, 205, front + .4]], '#8aa3b3', { lw: 1.6 });
    { const k = cam.p(dx + 32, 100, front + 1); if (k.z > 0) { g.fillStyle = '#c9a45c'; g.beginPath(); g.arc(k.x, k.y, Math.max(1.5, k.s * 3), 0, 7); g.fill(); } }
    box3(cam, [dx - 64, 0, zf], [dx + 64, 12, zf + 40], '#a9a49a', { lw: 1.6 });
    if (o.door.num) { wall3(cam, [[dx - 26, 252, front + .4], [dx + 26, 252, front + .4], [dx + 26, 280, front + .4], [dx - 26, 280, front + .4]], '#1f2a2a', { lw: 1.4 }); planeText(cam, [dx + 21, 277, front + .8], [-1, 0, 0], o.door.num, 22, '#e9dcb8'); }
    const lp = cam.p(dx + 70, 210, front + 6); if (lp.z > 0) { paint(ellPath(lp.x, lp.y, lp.s * 7, lp.s * 11, { seed: 3 }), '#f3e6c4', { lw: 1.6 }); }
  }
  if (o.awning) {
    const ax0 = sx0 - 10, ax1 = sx1 + 10;
    wall3(cam, [[ax0, 300, zf], [ax1, 300, zf], [ax1, 262, zf + 110], [ax0, 262, zf + 110]], o.awning, { lw: 2.2, tex: TEX.fabric, texA: .3 });
    for (let x = ax0; x < ax1; x += 60) wall3(cam, [[x, 300, zf + .3], [Math.min(ax1, x + 30), 300, zf + .3], [Math.min(ax1, x + 30), 262, zf + 110.3], [x, 262, zf + 110.3]], 'rgba(255,250,238,.7)', { lw: 0 });
    for (let x = ax0; x < ax1; x += 30) { const a = cam.p(x, 262, zf + 110), b = cam.p(Math.min(ax1, x + 30), 262, zf + 110), c = cam.p(x + 15, 248, zf + 110); if (a.z > 0) { g.fillStyle = shade(o.awning, .85); g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(c.x, c.y + (c.y - a.y) * .3, b.x, b.y); g.closePath(); g.fill(); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke(); } }
  }
  if (o.name) {
    const nx1 = sx1, nx0 = sx0, mid = (nx0 + nx1) / 2, w = Math.min(nx1 - nx0 - 40, o.name.length * 34 + 60);
    box3(cam, [mid - w / 2, 306, zf], [mid + w / 2, 334, zf + 6], o.signCol || '#1f3a34', { lw: 1.8 });
    planeText(cam, [mid + w / 2 - 20, 331, zf + 6.4], [-1, 0, 0], o.name, 22, o.signInk || '#f3e6c4');
  }
  if (o.blade) {
    const bx = o.bladeX ?? (x1 - 60);
    box3(cam, [bx - 4, 360, zf], [bx + 4, 560, zf + 70], o.bladeCol || '#c8452f', { lw: 1.8 });
    onPlane(cam, [bx + 4.5, 545, zf + 62], [0, 0, -1], () => { g.font = '900 22px Inter'; g.textAlign = 'center'; g.fillStyle = '#fff6e6'; [...o.blade].forEach((ch, i) => g.fillText(ch, 27, 24 + i * 26)); });
  }
  return { h };
}

/* ------------------------------ street furniture ------------------------------ */
function utilityPole(cam, x, z) {
  const b = cam.p(x, 0, z); if (b.z < 30) return;
  const pole = cam.quad([[x - 9, 0, z], [x + 9, 0, z], [x + 7, 980, z], [x - 7, 980, z]]);
  paint(pole, '#6a5440', { lw: 2, tex: TEX.wood, texA: .5 });
  box3(cam, [x - 110, 900, z - 6], [x + 110, 912, z + 6], '#5a4634', { lw: 1.6 });
  box3(cam, [x - 80, 830, z - 5], [x + 80, 840, z + 5], '#5a4634', { lw: 1.4 });
  for (const dx of [-95, -40, 40, 95]) { const p = cam.p(x + dx, 918, z); if (p.z > 0) { g.fillStyle = '#d8d4cc'; g.fillRect(p.x - p.s * 3, p.y - p.s * 10, p.s * 6, p.s * 10); } }
  box3(cam, [x + 9, 700, z - 22], [x + 40, 760, z + 22], '#7d8288', { lw: 1.4 });    // transformer
  box3(cam, [x - 9, 260, z + 9], [x + 9, 300, z + 10], '#e8e2c8', { lw: 1 });       // pole tag
}
// sagging wires between consecutive poles (heights in cm)
function poleWires(cam, poles, z) {
  for (let i = 0; i < poles.length - 1; i++) for (const [dx, h, sag] of [[-95, 912, 70], [-40, 912, 76], [40, 912, 72], [95, 912, 66], [0, 836, 90]]) {
    const a = poles[i] + dx, b = poles[i + 1] + dx, pts = [];
    for (let k = 0; k <= 16; k++) { const u = k / 16, p = cam.p(lerp(a, b, u), h - sag * 4 * u * (1 - u), z); if (p.z < 10) { pts.length = 0; break; } pts.push(p); }
    if (pts.length) { g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.lineWidth = Math.max(1, pts[8].s * 1.6); g.strokeStyle = 'rgba(30,30,34,.85)'; g.stroke(); }
  }
}
// traffic signal on the corner: pole + mast arm along -z (over the road) with heads facing ±x traffic
function trafficLight(cam, x, z, armDir, state = 'green') {
  const b = cam.p(x, 0, z); if (b.z < 30) return;
  const pole = cam.quad([[x - 6, 0, z], [x + 6, 0, z], [x + 5, 560, z], [x - 5, 560, z]]); paint(pole, '#3a4048', { lw: 2 });
  box3(cam, [x - 4, 540, Math.min(z, z + armDir * 420)], [x + 4, 552, Math.max(z, z + armDir * 420)], '#3a4048', { lw: 1.6 });
  for (const [zz, face] of [[z + armDir * 300, 1], [z + armDir * 330, -1]]) {
    box3(cam, [x - 14, 440, zz - 16], [x + 14, 540, zz + 16], '#2b3036', { lw: 1.8 });
    [['#d8352b', 520, 'red'], ['#e8a62c', 490, 'amber'], ['#3cc46c', 460, 'green']].forEach(([c, y, n]) => {
      const on = n === state, cc = [x + face * 14.6, y, zz];
      const p = disc(cam, cc, [0, 0, 1], [0, 1, 0], 8, on ? c : '#3d3f44', 1.2);
      if (on && p) { const q = cam.p(...cc); glow(q.x, q.y, q.s * 30, c === '#3cc46c' ? '90,255,140' : '255,90,60', .5); }
    });
  }
  // pedestrian signal + push button on the pole
  box3(cam, [x - 12, 230, z - 12], [x + 12, 262, z + 12], '#2b3036', { lw: 1.4 });
  { const p = cam.p(x, 246, z + (cam.pos.z > z ? 12.5 : -12.5)); if (p.z > 0) { g.fillStyle = '#f2f2f2'; g.beginPath(); g.arc(p.x, p.y, Math.max(1.2, p.s * 4), 0, 7); g.fill(); } }
  // street name sign
  box3(cam, [x - 50, 600, z - 2], [x + 50, 622, z + 2], '#2e6b46', { lw: 1.4 });
  cam.line([x, 560, z], [x, 600, z], 3, '#3a4048');
  zText(cam, x, 80, 618, z, 2.4, 'ELM ST', 14, '#f2f2f2');
}
function busStop(cam, x, z) {
  const b = cam.p(x, 0, z); if (b.z < 30) return;
  cam.line([x, 0, z], [x, 280, z], Math.max(2, b.s * 6), '#7d838c');
  box3(cam, [x - 30, 230, z - 2], [x + 30, 290, z + 2], '#2f62a8', { lw: 1.6 });
  zText(cam, x, 44, 285, z, 2.4, 'BUS', 18, '#ffffff');
  zText(cam, x, 48, 262, z, 2.4, 'ROUTE 9', 9, '#e9f0ff', { weight: 700 });
  box3(cam, [x - 16, 140, z - 3], [x + 16, 200, z + 3], '#e9e6dc', { lw: 1.2 });   // timetable
}
// bench along x; face = +1 sitter faces +z, -1 faces -z
function bench3(cam, x, z, face = 1, col = '#7a5236') {
  const c = cam.p(x, 0, z); if (c.z < 30) return; contactShadow(c.x, c.y, c.s * 90, c.s * 20, .35);
  for (const dx of [-55, 55]) { box3(cam, [x + dx - 3, 0, z - 20], [x + dx + 3, 44, z + 20], '#2e3136', { lw: 1.2 }); }
  for (let k = 0; k < 3; k++) box3(cam, [x - 70, 42, z - 20 + k * 14], [x + 70, 46, z - 10 + k * 14], col, { lw: 1.2, tex: TEX.wood, texA: .4 });
  const zb = z - face * 22;
  for (let k = 0; k < 2; k++) box3(cam, [x - 70, 58 + k * 16, zb - 2], [x + 70, 70 + k * 16, zb + 2], col, { lw: 1.2, tex: TEX.wood, texA: .4 });
  for (const dx of [-55, 55]) cam.line([x + dx, 44, zb], [x + dx, 88, zb], 2.4, '#2e3136');
}
function aFrame(cam, x, z, text = 'COFFEE') {
  const p = cam.p(x, 0, z); if (p.z < 30) return; contactShadow(p.x, p.y, p.s * 30, p.s * 8, .35);
  const q = wall3(cam, [[x - 28, 0, z + 18], [x + 28, 0, z + 18], [x + 24, 95, z + 2], [x - 24, 95, z + 2]], '#3b2f27', { lw: 2 });
  wall3(cam, [[x - 22, 10, z + 15.8], [x + 22, 10, z + 15.8], [x + 19, 86, z + 3.4], [x - 19, 86, z + 3.4]], '#2b3330', { lw: 1.2 });
  const rr = readOn(cam, x, 36, z + 4.5, 0); rr.o[1] = 82;
  onPlane(cam, rr.o, rr.u, () => { g.font = '800 9px Inter'; g.fillStyle = '#f1ede2'; g.textAlign = 'left'; g.fillText(text, 2, 10); g.font = '600 6px Inter'; ['LATTE  3.5', 'FLAT W  4', 'MOCHA  4.5'].forEach((l, i) => g.fillText(l, 2, 24 + i * 9)); });
}
function streetBin(cam, x, z) {
  const b = cam.p(x, 0, z); if (b.z < 30) return; contactShadow(b.x, b.y, b.s * 26, b.s * 8, .4);
  const R = 24, pts = [];
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; pts.push([x + Math.cos(a) * R, z + Math.sin(a) * R]); }
  const ring = y => pts.map(([px, pz]) => cam.p(px, y, pz));
  const top = ring(92), bot = ring(0);
  const xs = bot.map(p => p.x), il = xs.indexOf(Math.min(...xs)), ir = xs.indexOf(Math.max(...xs));
  const body = poly([top[il], top[ir], bot[ir], bot[il]]);
  paint(body, '#2f4d3f', { lw: 2, tex: TEX.metal, texA: .4, after() { for (let k = 1; k < 8; k++) { const a = cam.p(x - R + k * R / 4, 90, z + (cam.pos.z > z ? R : -R)), c = cam.p(x - R + k * R / 4, 4, z + (cam.pos.z > z ? R : -R)); brush([a, c], 1.6, 'rgba(0,0,0,.3)', { raw: true, min: 1 }); } } });
  paint(poly(top), '#24382f', { lw: 2 });
  const l = poly(ring(94)); g.fillStyle = 'rgba(20,24,22,.9)'; g.fill(l);
}
function crosswalk(cam, x0, x1, z0, z1, y) {
  for (let z = z0 + 30; z < z1 - 30; z += 70) wall3(cam, [[x0, y + .3, z], [x1, y + .3, z], [x1, y + .3, z + 40], [x0, y + .3, z + 40]], 'rgba(236,236,230,.88)', { lw: 0 });
}
function signPost(cam, x, z, kind) {
  const b = cam.p(x, 0, z); if (b.z < 30) return;
  cam.line([x, 0, z], [x, 250, z], Math.max(1.6, b.s * 4), '#8d939b');
  if (kind === 'noparking') { box3(cam, [x - 22, 190, z - 1], [x + 22, 246, z + 1], '#f4f2ea', { lw: 1.4 }); zText(cam, x, 36, 240, z, 1.4, 'NO', 12, '#c8372d'); zText(cam, x, 36, 226, z, 1.4, 'PARKING', 7, '#c8372d'); zText(cam, x, 36, 214, z, 1.4, '7-9 AM', 8, '#222'); }
  else { const p = cam.p(x, 220, z); paint(ellPath(p.x, p.y, p.s * 22, p.s * 22, { seed: 2, irr: 0 }), '#f4f2ea', { lw: 1.6 }); paint(ellPath(p.x, p.y, p.s * 18, p.s * 18, { seed: 2, irr: 0 }), '#c8372d', { lw: 0 }); zText(cam, x, 24, 227, z, 1, '25', 14, '#fff'); }
}

/* ------------------------------ traffic ------------------------------ */
// deterministic loop: the same cars come round on a fixed period (a quiet hint that the world repeats)
const TRAFFIC = [
  { lane: 'A', dir: 1, v: 820, period: 7.0, phase: 0.4, col: '#e8c13a', taxi: true },
  { lane: 'B', dir: -1, v: 760, period: 9.0, phase: 2.1, col: '#e7e5df' },
  { lane: 'A', dir: 1, v: 900, period: 8.0, phase: 4.6, col: '#3b5d8c' },
  { lane: 'B', dir: -1, v: 840, period: 7.0, phase: 6.3, col: '#8e2f36' },
];
function trafficAt(t) {
  return TRAFFIC.map(c => { const u = ((t + c.phase) % c.period) / c.period; const span = c.v * c.period; return { ...c, x: c.dir * (-span / 2 + u * span), z: c.lane === 'A' ? CITY.laneA : CITY.laneB }; });
}

/* ------------------------------ the street (draw + depth items) ------------------------------ */
// draws the static background; returns depth-sortable items for furniture, parked and moving cars
function cityStreet(cam, t, o = {}) {
  const C = CITY, ry = C.roadY;
  skyDay(cam, t);
  hazeTowers(cam, C.far - 2600, 3, '#9fb0c0');
  hazeTowers(cam, 2600, 7, '#a3b2c0');
  // far side buildings (face +z)
  const farB = [
    [-1500, -760, { col: '#9a6b55', brick: true, floors: 4, name: 'HARDWARE', awning: '#2f6e5b', signCol: '#24423a', seed: 4, escape: [-1360, -1180] }],
    [-740, -200, { col: '#c7b79a', floors: 3, name: 'DRY CLEAN', awning: '#3b5d8c', signCol: '#1d2a40', seed: 6 }],
    [-180, 260, { col: '#a65a45', brick: true, floors: 4, name: 'MORNING BREW', awning: '#7a3b2a', signCol: '#2a1c16', signInk: '#f6dfb4', seed: 9, blade: 'CAFE', bladeX: 236, interior: cafeInterior(cam) }],
    [280, 900, { col: '#d4c8b0', floors: 3, name: 'FLOWERS', awning: '#c96a7c', signCol: '#3a2630', seed: 12, escape: [700, 860] }],
    [1240, 1900, { col: '#8f9aa4', floors: 5, name: 'PHARMACY', awning: '#2f8a57', signCol: '#e8f3ea', signInk: '#2f8a57', seed: 15 }],
  ];
  const farFacades = () => farB.forEach(([a, b, oo]) => dayFacade(cam, a, b, C.far, oo));
  // near side buildings (face -z): built through a rotated camera so one facade routine serves both sides
  const tc = turnCam(cam, 0, 0);
  const nearFacades = () => {
    dayFacade(tc, -1500, -760, 0, { col: '#b9a78e', floors: 3, name: 'BAKERY', awning: '#c99a3a', signCol: '#3a2a16', seed: 21 });
    // the narrator's building: #842 (real x -760…760; in turned coordinates the same span)
    dayFacade(tc, -760, 760, 0, { col: '#b06e52', brick: true, floors: 3, name: 'DELI & GROCERY', awning: '#2f5d43', signCol: '#1d3427', seed: 25,
      bays: [-480, -240, 0, 240, 480], door: { x: 560, num: '842' }, escape: [-560, -400], hole: o.hole ? { fl: 0, bay: 2, draw: o.hole } : null });
    dayFacade(tc, 760, 1500, 0, { col: '#7f8c80', floors: 4, name: 'BOOKS', awning: '#5a4a7a', signCol: '#26203a', seed: 27 });
  };
  const viewFromStreet = cam.pos.z < 0;
  // ground: far sidewalk, curbs, road, near sidewalk, markings
  const ground = () => {
    wall3(cam, [[-3000, 0, C.far], [3000, 0, C.far], [3000, 0, C.curbF], [-3000, 0, C.curbF]], '#b9b6ad', { tex: TEX.concrete, texA: .5, lw: 0 });
    for (let x = -3000; x < 3000; x += 150) cam.line([x, 0, C.far], [x, 0, C.curbF], 1, 'rgba(60,55,50,.25)');
    cam.line([-3000, 0, C.curbF - 160], [3000, 0, C.curbF - 160], 1, 'rgba(60,55,50,.2)');
    wall3(cam, [[-3000, ry, C.curbF], [3000, ry, C.curbF], [3000, 0, C.curbF], [-3000, 0, C.curbF]], '#d3d0c6', { lw: 1.4 });
    const road = wall3(cam, [[-3000, ry, C.curbF], [3000, ry, C.curbF], [3000, ry, C.curbN], [-3000, ry, C.curbN]], '#4d5057', { tex: TEX.concrete, texA: .55, lw: 0 });
    g.save(); g.clip(road); g.globalAlpha = .25; g.fillStyle = pat(TEX.grime, new DOMMatrix().scale(3)); g.fill(road); g.restore();
    const zc = (C.laneA + C.laneB) / 2;
    for (let x = -3000; x < 3000; x += 120) wall3(cam, [[x, ry + .3, zc - 2], [x + 60, ry + .3, zc - 2], [x + 60, ry + .3, zc + 6], [x, ry + .3, zc + 6]], '#e3c55a', { lw: 0 });
    for (const zz of [C.curbN - 150, C.curbF + 150]) wall3(cam, [[-3000, ry + .3, zz - 3], [3000, ry + .3, zz - 3], [3000, ry + .3, zz + 3], [-3000, ry + .3, zz + 3]], 'rgba(240,240,235,.8)', { lw: 0 });
    for (let x = -2900; x < 2900; x += 560) for (const zz of [C.curbN - 75, C.curbF + 75]) wall3(cam, [[x - 2, ry + .3, zz - 75], [x + 2, ry + .3, zz - 75], [x + 2, ry + .3, zz + 75], [x - 2, ry + .3, zz + 75]], 'rgba(240,240,235,.7)', { lw: 0 });
    crosswalk(cam, 800, 960, C.curbF, C.curbN, ry);
    wall3(cam, [[792, ry + .3, C.curbF + 10], [798, ry + .3, C.curbF + 10], [798, ry + .3, C.curbN - 10], [792, ry + .3, C.curbN - 10]], 'rgba(240,240,235,.8)', { lw: 0 });
    // manholes, patches
    for (const [mx, mz] of [[-300, -700], [420, -880]]) { const pts = cam.circ([mx, ry + .4, mz], [1, 0, 0], [0, 0, 1], 34, 24); if (pts.every(p => p.z > 4)) paint(poly(pts), '#3c3e43', { lw: 1.6 }); }
    wall3(cam, [[-3000, ry, C.curbN], [3000, ry, C.curbN], [3000, 0, C.curbN], [-3000, 0, C.curbN]], '#d3d0c6', { lw: 1.4 });
    wall3(cam, [[-3000, 0, C.curbN], [3000, 0, C.curbN], [3000, 0, 0], [-3000, 0, 0]], '#bdbab1', { tex: TEX.concrete, texA: .5, lw: 0 });
    for (let x = -3000; x < 3000; x += 150) cam.line([x, 0, C.curbN], [x, 0, 0], 1, 'rgba(60,55,50,.25)');
    // morning shadow of the far buildings across the far sidewalk and the first lane
    const sh = cam.quad([[-3000, .2, C.far], [3000, .2, C.far], [3000, .2, C.curbF + 30], [-3000, .2, C.curbF + 30]]);
    g.fillStyle = 'rgba(40,60,90,.16)'; g.fill(sh);
    const sh2 = cam.quad([[-3000, ry + .2, C.curbF], [3000, ry + .2, C.curbF], [3000, ry + .2, C.curbF + 120], [-3000, ry + .2, C.curbF + 120]]);
    g.fillStyle = 'rgba(40,60,90,.12)'; g.fill(sh2);
  };
  // painter's order: ground, then the facade farther from the camera, then the nearer one (skipped from inside the near building)
  ground();
  if (!viewFromStreet) farFacades();
  else if (Math.abs(cam.pos.z - C.far) > Math.abs(cam.pos.z)) { farFacades(); nearFacades(); }
  else { nearFacades(); farFacades(); }
  // street furniture & cars as depth items
  const items = [];
  const add = (x, y, z, d) => items.push({ at: [x, y, z], draw: d });
  [[-560, C.curbF - 25], [660, C.curbF - 25]].forEach(([x, z]) => add(x, 300, z, () => utilityPole(cam, x, z)));
  add(50, 700, C.curbF - 25, () => poleWires(cam, [-1780, -560, 660, 1880], C.curbF - 25));
  add(780, 200, C.curbF - 30, () => trafficLight(cam, 780, C.curbF - 30, 1, 'green'));
  add(780, 200, C.curbN + 30, () => trafficLight(cam, 780, C.curbN + 30, -1, 'green'));
  add(-150, 100, C.curbF - 30, () => busStop(cam, -150, C.curbF - 30));
  add(-20, 40, C.far + 40, () => bench3(cam, -20, C.far + 40, 1));
  add(130, 40, C.far + 70, () => aFrame(cam, 130, C.far + 70));
  add(250, 40, C.curbF - 30, () => streetBin(cam, 250, C.curbF - 30));
  add(-380, 200, C.curbF - 45, () => streetTree(cam, -380, C.curbF - 45, 0, 3));
  add(420, 200, C.curbF - 45, () => streetTree(cam, 420, C.curbF - 45, 0, 6));
  add(330, 40, C.curbF - 25, () => hydrant(cam, 330, C.curbF - 25));
  add(-760, 40, C.curbF - 25, () => signPost(cam, -760, C.curbF - 25, 'noparking'));
  add(-470, 200, C.curbN + 45, () => streetTree(cam, -470, C.curbN + 45, 0, 8));
  add(470, 200, C.curbN + 45, () => streetTree(cam, 470, C.curbN + 45, 0, 11));
  add(260, 40, C.curbN + 30, () => streetBin(cam, 260, C.curbN + 30));
  add(-100, 40, C.curbN + 30, () => parkingMeter(cam, -100, C.curbN + 30));
  add(120, 40, C.curbN + 30, () => parkingMeter(cam, 120, C.curbN + 30));
  add(-260, 40, C.curbN + 40, () => newsBox(cam, -260, C.curbN + 40, '#c8372d'));
  add(-900, 40, C.curbN + 30, () => signPost(cam, -900, C.curbN + 30, 'speed'));
  // parked cars (gap in front of the café / bus stop)
  [[-640, C.parkN, '#8e2f36', 1], [-60, C.parkN, '#d9d6cc', 1], [560, C.parkN, '#35577f', 1], [-1180, C.parkN, '#5a6a58', 1],
   [-560, C.parkF, '#4d6b5a', -1], [520, C.parkF, '#9aa0a8', -1], [1150, C.parkF, '#2d3340', -1]].forEach(([x, z, col, dir]) => add(x, 60, z, () => sedan(cam, x, z, col, { dir, y: ry })));
  for (const c of trafficAt(t)) add(c.x, 60, c.z, () => { sedan(cam, c.x, c.z, c.col, { dir: c.dir, y: ry }); if (c.taxi) { box3(cam, [c.x - 20, 126 + ry, c.z - 12], [c.x + 20, 140 + ry, c.z + 12], '#f3efe1', { lw: 1.2 }); } });
  return { items, nearFacades, farFacades };
}
function cafeInterior(cam) {
  return (sx0, sx1, front) => {
    // counter, menu board, pendant lights behind the glass
    const zf = front - 300;
    wall3(cam, [[sx0, 0, zf], [sx1, 0, zf], [sx1, 260, zf], [sx0, 260, zf]], '#6a4a38', { lw: 0 });
    box3(cam, [sx0 + 60, 0, zf + 60], [sx1 - 60, 100, zf + 120], { front: '#3a2a22', side: '#2a1e18', top: '#c9b79a' }, { lw: 1.2 });
    wall3(cam, [[sx0 + 100, 160, zf + 1], [sx1 - 100, 160, zf + 1], [sx1 - 100, 240, zf + 1], [sx0 + 100, 240, zf + 1]], '#20262a', { lw: 1.2 });
    for (let x = sx0 + 80; x < sx1 - 60; x += 110) { const p = cam.p(x, 220, zf + 150); if (p.z > 0) { glow(p.x, p.y, p.s * 40, '255,220,160', .45); g.fillStyle = '#f7e2b0'; g.beginPath(); g.arc(p.x, p.y, Math.max(1.5, p.s * 6), 0, 7); g.fill(); } }
  };
}

/* ------------------------------ the apartment (behind window #842 / floor 1) ------------------------------ */
const APT = { x0: -260, x1: 260, z0: 0, z1: 480, y0: 340, y1: 620 };
function apartmentShell(cam, t, o = {}) {
  const { x0, x1, z0, z1, y0, y1 } = APT, w = CITY.win;
  const pale = '#e6e1d4', side = '#ddd6c6';
  wall3(cam, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], '#efebe2', { tex: TEX.plaster, texA: .25 });
  wall3(cam, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], pale, { tex: TEX.plaster, texA: .3, grime: .06 });
  wall3(cam, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], side, { tex: TEX.plaster, texA: .3, grime: .06 });
  wall3(cam, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], side, { tex: TEX.plaster, texA: .3, grime: .06 });
  // window wall with the opening (evenodd hole)
  const outer = cam.quad([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]), hole = cam.quad([[w.x0, w.y0, z0], [w.x1, w.y0, z0], [w.x1, w.y1, z0], [w.x0, w.y1, z0]]);
  const both = new Path2D(); both.addPath(outer); both.addPath(hole);
  g.fillStyle = '#e9e4d8'; g.fill(both, 'evenodd');
  // floor: warm planks
  planksFloor(cam, x0, x1, z0, z1, y0);
  // baseboards
  for (const [a, b] of [[[x0, y0 + 8, z1 - .5], [x1, y0 + 8, z1 - .5]], [[x0 + .5, y0 + 8, z0], [x0 + .5, y0 + 8, z1]], [[x1 - .5, y0 + 8, z0], [x1 - .5, y0 + 8, z1]], [[x0, y0 + 8, z0 + .5], [x1, y0 + 8, z0 + .5]]]) cam.line(a, b, 2.4, 'rgba(90,80,60,.4)');
  // window frame, sill, mullion
  box3(cam, [w.x0 - 10, w.y0 - 12, 0], [w.x1 + 10, w.y0, 22], { front: '#f3efe6', side: '#ded8ca', top: '#faf7f0' }, { lw: 1.8 });
  for (const [a, b] of [[[w.x0, w.y0, 2], [w.x0, w.y1, 2]], [[w.x1, w.y0, 2], [w.x1, w.y1, 2]], [[w.x0, w.y1, 2], [w.x1, w.y1, 2]], [[0, w.y0, 1], [0, w.y1, 1]], [[w.x0, w.y0 + 100, 1], [w.x1, w.y0 + 100, 1]]]) cam.line(a, b, 5, '#efe9dc');
  // sunlight patch from the window onto the floor and the side wall
  const sun = cam.quad([[w.x0 + 30, y0 + .5, 90], [w.x1 + 60, y0 + .5, 90], [w.x1 + 160, y0 + .5, 330], [w.x0 + 110, y0 + .5, 330]]);
  g.fillStyle = 'rgba(255,226,170,.22)'; g.fill(sun);
  // curtains (static), either side of the window
  for (const d of [-1, 1]) { const xa = d < 0 ? w.x0 - 46 : w.x1 + 8, xb = d < 0 ? w.x0 - 8 : w.x1 + 46; const q = wall3(cam, [[xa, y0 + 60, 6], [xb, y0 + 60, 6], [xb, y1 - 6, 6], [xa, y1 - 6, 6]], '#a9b8b0', { lw: 1.8, tex: TEX.fabric, texA: .5 }); for (let k = 1; k < 4; k++) cam.line([lerp(xa, xb, k / 4), y0 + 62, 6.3], [lerp(xa, xb, k / 4), y1 - 8, 6.3], 1.4, 'rgba(40,60,50,.3)'); }
  cam.line([w.x0 - 60, y1 - 8, 8], [w.x1 + 60, y1 - 8, 8], 3, '#6b5a48');
  // wall calendar on the left wall: every day crossed out, the same time circled
  onPlane(cam, [x0 + .6, y0 + 230, 200], [0, 0, 1], () => {
    const b = shape([P(0, 0), P(60, 0), P(60, 72), P(0, 72)], { wob: .3, step: 20 }); paint(b, '#f7f3e8', { lw: 2 });
    g.fillStyle = '#b8453a'; g.fillRect(0, 0, 60, 14); g.fillStyle = '#fff'; g.font = '900 8px Inter'; g.textAlign = 'center'; g.fillText('MARCH', 30, 10);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) { const cx = 5 + c * 8, cy = 20 + r * 10; g.strokeStyle = 'rgba(60,50,40,.35)'; g.lineWidth = .4; g.strokeRect(cx - 3.5, cy - 3.5, 7.5, 9); if (r * 7 + c < 26) { g.strokeStyle = 'rgba(30,30,30,.75)'; g.lineWidth = .8; g.beginPath(); g.moveTo(cx - 2, cy - 2); g.lineTo(cx + 2, cy + 3); g.moveTo(cx + 2, cy - 2); g.lineTo(cx - 2, cy + 3); g.stroke(); } }
  });
  // framed print + light switch on the back wall
  onPlane(cam, [x0 + 70, y0 + 230, z1 - .6], [1, 0, 0], () => { const b = shape([P(0, 0), P(70, 0), P(70, 50), P(0, 50)], { wob: .3, step: 20 }); paint(b, '#2d2a26', { lw: 2 }); g.fillStyle = '#c9d6d2'; g.fillRect(5, 5, 60, 40); g.fillStyle = '#8fa9a0'; g.beginPath(); g.moveTo(5, 45); g.lineTo(28, 22); g.lineTo(42, 34); g.lineTo(52, 26); g.lineTo(65, 45); g.fill(); });
  wall3(cam, [[x1 - 70, y0 + 130, z1 - .6], [x1 - 60, y0 + 130, z1 - .6], [x1 - 60, y0 + 146, z1 - .6], [x1 - 70, y0 + 146, z1 - .6]], '#f6f3ec', { lw: 1.2 });
  // ceiling light fixture
  { const p = cam.p(0, y1 - 2, 260); if (p.z > 20) paint(ellPath(p.x, p.y, p.s * 22, p.s * 7, { seed: 4 }), '#f6f1e2', { lw: 1.6 }); }
}
function planksFloor(cam, x0, x1, z0, z1, y) {
  const fq = wall3(cam, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], '#a27a55', { tex: TEX.wood, texA: .5, texO: { scale: .7 } });
  g.save(); g.clip(fq);
  for (let x = x0; x < x1; x += 18) { cam.line([x, y + .2, z0], [x, y + .2, z1], 1, 'rgba(60,35,20,.35)'); const off = ((x - x0) / 18 * 97) % 160; for (let z = z0 + off; z < z1; z += 160) cam.line([x, y + .2, z], [x + 18, y + .2, z], 1, 'rgba(60,35,20,.3)'); }
  g.restore();
}
// furniture as depth items; clockText(t) gives the microwave display
function apartmentItems(cam, t, o = {}) {
  const { x0, x1, z1, y0 } = APT, items = [];
  const add = (x, y, z, d) => items.push({ at: [x, y, z], draw: d });
  // kitchenette along the right wall: base cabinets, counter, wall cabinets, microwave with the clock, kettle, mugs
  add(x1 - 40, y0 + 50, 330, () => {
    box3(cam, [x1 - 70, y0, 200], [x1, y0 + 88, 470], { front: '#e9e4d8', side: '#d6d0c2', top: '#f2eee6' }, { lw: 2 });
    for (const z of [265, 335, 405]) cam.line([x1 - 70.5, y0 + 6, z], [x1 - 70.5, y0 + 82, z], 1.6, 'rgba(80,70,60,.45)');
    for (const z of [232, 300, 370, 440]) { const p = cam.p(x1 - 71, y0 + 70, z); if (p.z > 0) { g.fillStyle = '#9aa0a8'; g.fillRect(p.x - p.s * 1, p.y - p.s * 4, p.s * 2, p.s * 8); } }
    box3(cam, [x1 - 74, y0 + 88, 196], [x1, y0 + 92, 474], { front: '#3d3f44', side: '#34363a', top: '#55585e' }, { lw: 1.6 });
    box3(cam, [x1 - 40, y0 + 160, 200], [x1, y0 + 240, 470], { front: '#e9e4d8', side: '#d6d0c2', top: '#f2eee6' }, { lw: 1.8 });
    for (const z of [290, 380]) cam.line([x1 - 40.5, y0 + 164, z], [x1 - 40.5, y0 + 236, z], 1.4, 'rgba(80,70,60,.45)');
  });
  add(x1 - 35, y0 + 110, 300, () => {
    // microwave: display faces -x (into the room)
    box3(cam, [x1 - 60, y0 + 92, 250], [x1 - 10, y0 + 122, 320], { front: '#2c2f34', side: '#3a3d43', top: '#4a4d53' }, { lw: 1.8 });
    const fx = x1 - 60.4;
    wall3(cam, [[fx, y0 + 96, 256], [fx, y0 + 96, 300], [fx, y0 + 118, 300], [fx, y0 + 118, 256]], '#15181c', { lw: 1.2 });
    const dq = wall3(cam, [[fx - .1, y0 + 106, 302], [fx - .1, y0 + 106, 316], [fx - .1, y0 + 116, 316], [fx - .1, y0 + 116, 302]], '#0d1a12', { lw: 1 });
    const txt = o.clockText ? o.clockText(t) : '8:41';
    onPlane(cam, [fx - .3, y0 + 115, 316], [0, 0, -1], () => { g.font = '700 7.5px "Courier New", monospace'; g.textAlign = 'left'; g.fillStyle = '#7dffa0'; g.shadowColor = '#5dff8a'; g.shadowBlur = 4; g.fillText(txt, 1, 7); g.shadowBlur = 0; });
    const c = cam.p(fx, y0 + 111, 309); if (c.z > 0) glow(c.x, c.y, c.s * 14, '110,255,150', .25);
  });
  add(x1 - 40, y0 + 100, 400, () => {   // kettle + mug tree
    const p = cam.p(x1 - 40, y0 + 92, 420); if (p.z < 20) return; const s = p.s;
    paint(shape([P(p.x - 9 * s, p.y), P(p.x + 9 * s, p.y), P(p.x + 7 * s, p.y - 22 * s), P(p.x - 7 * s, p.y - 22 * s)], { wob: .2 * s, step: 6 * s }), '#c9ccd1', { lw: 1.6, b: { x: p.x, y: p.y - 11 * s, r: 12 * s } });
    brush([P(p.x - 6 * s, p.y - 22 * s), P(p.x, p.y - 28 * s), P(p.x + 6 * s, p.y - 22 * s)], 1.6 * s, '#2b2d31');
    const q = cam.p(x1 - 40, y0 + 92, 370); if (q.z > 20) { brush([P(q.x, q.y), P(q.x, q.y - 30 * q.s)], 1.4 * q.s, '#6b5a48', { raw: true, min: 1 }); for (const [dx, dy, c] of [[-6, -22, '#b8453a'], [6, -16, '#3b5d8c']]) paint(ellPath(q.x + dx * q.s, q.y + dy * q.s, 3.5 * q.s, 4 * q.s, { seed: dx }), c, { lw: 1.2 }); }
  });
  // small dining table + chair near the back-left
  add(-150, y0 + 60, 340, () => {
    for (const [lx, lz] of [[-200, 300], [-100, 300], [-200, 390], [-100, 390]]) cam.line([lx, y0, lz], [lx, y0 + 72, lz], 3, '#5a4030');
    box3(cam, [-212, y0 + 72, 290], [-88, y0 + 76, 400], { front: '#7a573c', side: '#6a4a33', top: '#8d6747' }, { lw: 1.8, tex: TEX.wood, texA: .4 });
    const p = cam.p(-130, y0 + 76, 330); if (p.z > 20) { paint(ellPath(p.x, p.y, 10 * p.s, 4 * p.s, { seed: 2 }), '#f3efe6', { lw: 1.2 }); }
    const b = cam.p(-170, y0 + 76, 360); if (b.z > 20) { paint(shape([P(b.x - 12 * b.s, b.y), P(b.x + 12 * b.s, b.y), P(b.x + 12 * b.s, b.y - 3 * b.s), P(b.x - 12 * b.s, b.y - 3 * b.s)], { wob: .1, step: 6 }), '#2f62a8', { lw: 1 }); }
    for (const [lx, lz] of [[-180, 420], [-130, 420], [-180, 460], [-130, 460]]) cam.line([lx, y0, lz], [lx, y0 + 44, lz], 2.4, '#5a4030');
    box3(cam, [-186, y0 + 44, 414], [-124, y0 + 48, 466], '#7a573c', { lw: 1.4 });
    box3(cam, [-186, y0 + 48, 462], [-124, y0 + 96, 466], '#7a573c', { lw: 1.4 });
  });
  // floor lamp + plant on the left
  add(-220, y0 + 80, 120, () => { const p = cam.p(-220, y0, 120); if (p.z < 20) return; cam.line([-220, y0, 120], [-220, y0 + 160, 120], 2.4, '#2b2d31'); const h = cam.p(-220, y0 + 168, 120); paint(shape([P(h.x - 14 * h.s, h.y + 10 * h.s), P(h.x + 14 * h.s, h.y + 10 * h.s), P(h.x + 9 * h.s, h.y - 14 * h.s), P(h.x - 9 * h.s, h.y - 14 * h.s)], { wob: .2, step: 6 }), '#efe4c8', { lw: 1.6 }); contactShadow(p.x, p.y, 14 * p.s, 4 * p.s, .3); });
  add(-200, y0 + 40, 30, () => { const p = cam.p(-200, y0, 40); if (p.z > 20) pottedPlant(p.x, p.y, p.s * .45, 7); });
  return items;
}

/* ------------------------------ lighting rigs ------------------------------ */
// low morning sun from behind the far side of the street: the narrator's building is sunlit, the far sidewalk is in shade
defineRig('city-morning', {
  key: { from: [.45, .62, -.65], dir: true, color: '255,232,196', k: .3 }, shadow: { color: '40,62,92', k: .3 },
  rim: { from: [.5, .5, -.7], dir: true, color: '255,238,206', a: .32, w: 5 },
  grade: 'rgba(140,175,185,.10)', vig: .4, maxBlur: 4,
});
defineRig('apartment-morning', {
  key: { from: [0, 560, -260], color: '255,230,190', k: .32 }, shadow: { color: '52,58,80', k: .32 },
  rim: { from: [0, 520, -400], color: '255,236,205', a: .34, w: 5 },
  grade: 'rgba(150,175,185,.10)', vig: .42, maxBlur: 4,
});
