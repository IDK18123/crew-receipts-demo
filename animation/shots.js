/* =========================================================================
   ONE SOCK — shot list. Each shot bakes its static layers once (setup) and
   draws dynamic layers per frame. World units are cm. HR = head radius.
   ========================================================================= */
'use strict';
const HR = 26;
const charAt = (cam, X, Z, Y = 0) => { const p = cam.p(X, Y, Z); return { x: p.x, y: p.y, s: HR * p.s }; };
// affine mapping of a local 2D plane (x along u, y downward) in world units onto the screen
function onPlane(cam, o, u, fn) {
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

/* =================== the laundromat (one 3D set, many cameras) =================== */
// entrance wall at z=0 (door x 60..150, windows), back wall z=900, washers on left wall x=-300
const ROOM = { x0: -300, x1: 300, z0: 0, z1: 900, h: 300 };
function room(cam, t, o = {}) {
  const { x0, x1, z0, z1, h } = ROOM;
  // ceiling grid
  wall3(cam, [[x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1]], '#e9e2cf', { tex: TEX.plaster, texA: .25, texO: { scale: .5 } });
  for (let x = x0; x <= x1; x += 60) cam.line([x, h, z0], [x, h, z1], 1.5, 'rgba(90,80,60,.35)');
  for (let z = z0; z <= z1; z += 60) cam.line([x0, h, z], [x1, h, z], 1.5, 'rgba(90,80,60,.35)');
  // back wall: cream plaster over teal wainscot
  wall3(cam, [[x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1]], '#efe2c4', { tex: TEX.plaster, texA: .35, texO: { scale: .5 }, grime: .18, grimeS: .6 });
  wall3(cam, [[x0, 0, z1 - .5], [x1, 0, z1 - .5], [x1, 110, z1 - .5], [x0, 110, z1 - .5]], '#3f8f86', { tex: TEX.plaster, texA: .4, grime: .4 });
  for (let x = x0; x < x1; x += 14) cam.line([x, 0, z1 - 1], [x, 110, z1 - 1], 1, 'rgba(0,0,0,.18)');
  cam.line([x0, 110, z1 - 1], [x1, 110, z1 - 1], 4, '#2c6b63');
  // left wall
  wall3(cam, [[x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0]], '#cfe3d4', { tex: TEX.plaster, texA: .35, texO: { scale: .5 }, grime: .15, grimeS: .6 });
  for (let y = 0; y < 120; y += 12) cam.line([x0 + .5, y, z0], [x0 + .5, y, z1], 1, 'rgba(40,70,60,.25)');
  // right wall
  wall3(cam, [[x1, 0, z0], [x1, 0, z1], [x1, h, z1], [x1, h, z0]], '#d6e6d8', { tex: TEX.plaster, texA: .35, texO: { scale: .5 }, grime: .15, grimeS: .6 });
  // entrance wall (seen from inside, for reverse angles)
  if (o.entrance) {
    const ew = wall3(cam, [[x0, 0, z0], [x1, 0, z0], [x1, h, z0], [x0, h, z0]], '#d9e6d6', { tex: TEX.plaster, texA: .35, texO: { scale: .5 }, grime: .15, grimeS: .6 });
    // big window left of door, rainy street beyond
    const win = cam.quad([[-250, 60, z0], [20, 60, z0], [20, 250, z0], [-250, 250, z0]]);
    g.save(); g.clip(win);
    const a = cam.p(-250, 250, 0), b = cam.p(-250, 60, 0);
    g.fillStyle = lingrad(0, a.y, 0, b.y, ['#1b2350', '#3a3d6e', '#5a4f74']); g.fill(win);
    onPlane(cam, [-250, 250, -400], [1, 0, 0], () => { g.globalAlpha = .9; skyline(-200, 700, 230, { seed: 12, col: '#141838', minH: 40, varH: 170, minW: 50, varW: 80, winS: 12 }); });
    rain(t, 70, 4, { len: 30, col: 'rgba(200,210,255,.3)', speed: 1400 });
    g.restore();
    paint(win, 'rgba(0,0,0,0)', { lw: 6, ink: '#2a2a35' });
    for (const x of [-160, -70]) cam.line([x, 60, -.5], [x, 250, -.5], 5, '#33384a');
    onPlane(cam, [-235, 235, -1], [1, 0, 0], () => { g.font = '900 22px Inter'; g.fillStyle = 'rgba(255,230,170,.85)'; g.save(); g.scale(-1, 1); g.textAlign = 'right'; g.fillText('ELCYC NIPS', 0, 0); g.restore(); });
  }
  // decor on back wall
  onPlane(cam, [x0 + 40, 250, z1 - 1], [1, 0, 0], () => {
    // LOST SOCKS board with pinned odd socks (story foreshadowing)
    const b = shape([P(0, 0), P(150, 0), P(150, 105), P(0, 105)], { wob: .8, step: 20 });
    paint(b, '#b88a5a', { lw: 3, tex: TEX.concrete, texA: .6 });
    g.font = '900 15px Inter'; g.fillStyle = '#fff6df'; g.fillText('LOST SOCKS', 30, 20);
    [[22, 50, .2, 0], [62, 46, -.3, 2], [102, 52, .1, 4], [40, 82, -.1, 6], [88, 84, .3, 7]].forEach(([x, y, a, k]) => sock(x, y - 14, .28, a, SOCKS[k], { lw: 2.2 }));
    poster(210, 52, 70, 90, .04, (w, h) => { g.fillStyle = '#d9473a'; g.font = '900 13px Inter'; g.textAlign = 'center'; g.fillText('WASH', 0, -h / 2 + 24); g.fillText('$3.50', 0, -h / 2 + 42); g.fillStyle = '#4aa7bd'; g.fillRect(-20, 0, 40, 26); g.fillStyle = '#2a1a14'; g.fillRect(-15, 34, 30, 3); g.fillRect(-15, 40, 22, 3); });
    // clock
    paint(ellPath(330, 30, 26, 26, { irr: .004 }), '#f6f1e6', { lw: 3.5 });
    for (let k = 0; k < 12; k++) brush([P(330 + Math.cos(k / 12 * 6.283) * 20, 30 + Math.sin(k / 12 * 6.283) * 20), P(330 + Math.cos(k / 12 * 6.283) * 23, 30 + Math.sin(k / 12 * 6.283) * 23)], 2, INK, { raw: true, min: 1 });
    brush([P(330, 30), P(330 - 2, 30 - 17)], 3, INK, { raw: true, min: 1 }); brush([P(330, 30), P(330 + 11, 30 - 6)], 3.5, INK, { raw: true, min: 1 });
    poster(450, 50, 80, 60, -.05, (w, h) => { g.fillStyle = '#2a1a14'; g.font = '800 11px Inter'; g.textAlign = 'center'; g.fillText('NO DYEING', 0, -8); g.fillText('IN MACHINES', 0, 8); g.fillText('PLEASE :)', 0, 24); }, '#f9f3a7');
  });
  // ceiling light panels + pools
  for (const [lx, lz] of [[-150, 250], [100, 250], [-150, 600], [100, 600]]) {
    const q = wall3(cam, [[lx - 45, h - 1, lz - 25], [lx + 45, h - 1, lz - 25], [lx + 45, h - 1, lz + 25], [lx - 45, h - 1, lz + 25]], '#fffbe9', { lw: 2, ink: '#9a937f' });
    const c = cam.p(lx, h, lz); if (c.z > 0) glow(c.x, c.y, c.s * 120, '255,245,215', .22);
  }
  // floor
  const fl = tileFloor(cam, x0, x1, z0, z1, 40, ['#efe8d8', '#6aa79c'], { grout: '#8d8a7d', seed: 3 });
  // floor sheen under lights
  for (const [lx, lz] of [[-150, 250], [100, 250], [-150, 600], [100, 600]]) { const c = cam.p(lx, 0, lz); if (c.z > 0) { g.save(); g.clip(fl); g.translate(c.x, c.y); g.scale(1, .35); glow(0, 0, c.s * 120, '255,250,230', .2); g.restore(); } }
  // furniture, sorted far → near
  const items = [];
  for (let i = 0; i < 10; i++) { const z = 110 + i * 70; items.push({ x: x0 + 34, z, d: () => washer(cam, x0 + 34, z, -90, { drum: i % 3 !== 1 ? drumClothes(t, i) : null, led: i % 3 === 1 ? '#e2513f' : '#5fe39a' }) }); }
  for (let i = 0; i < 5; i++) { const z = 380 + i * 70; items.push({ x: x1 - 34, z, d: () => { washer(cam, x1 - 34, z, 90, { col: '#e6e9ec', drum: i % 2 ? drumClothes(t + 3, i + 5) : null }); } }); }
  items.push({ x: 30, z: 250, d: () => cart(cam, 30, 250, t) });
  items.push({ x: 230, z: 70, d: () => caution(cam, 230, 70) });
  items.push({ x: -60, z: 880, d: () => vending(cam, 210, 870) });
  items.push({ x: 250, z: 880, d: () => { const p = cam.p(260, 0, 860); if (p.z > 0) pottedPlant(p.x, p.y, p.s * .9, 4); } });
  if (o.cat) items.push({ x: x0 + 34, z: 390, d: () => cat(cam, x0 + 30, 77, 390, t) });
  items.sort((a, b) => cam.view(b.x, 0, b.z).Z - cam.view(a.x, 0, a.z).Z);
  for (const it of items) { if (cam.view(it.x, 50, it.z).Z > 20) it.d(); }
}
function counter(cam, o = {}) {
  // service counter: x -80..220, z 640..700, height 100; wood front, laminate top
  const x0 = 10, x1 = 290, z0 = 520, z1 = 580, h = 74;
  const c = cam.p((x0 + x1) / 2, 0, z0); contactShadow(c.x, c.y, c.s * 190, c.s * 25, .4);
  const front = cam.view(0, 50, z0).Z > 0;
  wall3(cam, [[x1, 0, z0], [x1, 0, z1], [x1, h, z1], [x1, h, z0]], '#6b4428', { tex: TEX.wood, texA: .5, lw: 3 });
  wall3(cam, [[x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0]], '#6b4428', { tex: TEX.wood, texA: .5, lw: 3 });
  const fq = wall3(cam, [[x0, 0, z0], [x1, 0, z0], [x1, h, z0], [x0, h, z0]], '#8a5a36', { lw: 3 });
  g.save(); g.clip(fq);
  for (let x = x0; x < x1; x += 20) { cam.line([x, 4, z0 - .3], [x, h - 6, z0 - .3], 2, 'rgba(40,20,10,.4)'); cam.line([x + 2, 4, z0 - .3], [x + 2, h - 6, z0 - .3], 1, 'rgba(255,220,170,.15)'); }
  texFill(fq, TEX.wood, .55, { scale: .6, rot: 90 });
  const a = cam.p(0, h, z0), b = cam.p(0, 0, z0);
  g.fillStyle = lingrad(0, a.y, 0, b.y, ['rgba(0,0,0,.25)', 'rgba(0,0,0,0)', 'rgba(0,0,0,.3)']); g.fill(fq);
  g.restore();
  const top = wall3(cam, [[x0 - 6, h, z0 - 8], [x1 + 6, h, z0 - 8], [x1 + 6, h, z1 + 4], [x0 - 6, h, z1 + 4]], '#cfc6b4', { tex: TEX.concrete, texA: .35, lw: 3 });
  wall3(cam, [[x0 - 6, h - 5, z0 - 8], [x1 + 6, h - 5, z0 - 8], [x1 + 6, h, z0 - 8], [x0 - 6, h, z0 - 8]], '#9e9481', { lw: 2.5 });
  if (o.props !== false) {
    const bp = cam.p(250, h, z0 + 22); if (bp.z > 0) bell(bp.x, bp.y, bp.s * .55, o.ring == null ? 2 : o.ring);
    const tj = cam.p(50, h, z0 + 28); if (tj.z > 0) tipJar(tj.x, tj.y, tj.s);
  }
}
function tipJar(x, y, s) {
  contactShadow(x, y, 26 * s, 7 * s, .35);
  const j = shape([P(x - 14 * s, y - 40 * s), P(x + 14 * s, y - 40 * s), P(x + 15 * s, y), P(x - 15 * s, y)], { wob: .4, step: 10 });
  g.fillStyle = 'rgba(200,230,240,.35)'; g.fill(j);
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#c8b27a' : '#9fb38a'; g.fillRect(x - 11 * s + i * 3 * s, y - (8 + i * 2) * s, 7 * s, 4 * s); }
  g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(j);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x - 10 * s, y - 36 * s, 2.5 * s, 30 * s);
  g.fillStyle = '#f9f3a7'; g.fillRect(x - 10 * s, y - 26 * s, 20 * s, 10 * s); g.fillStyle = INK; g.font = `800 ${6 * s}px Inter`; g.textAlign = 'center'; g.fillText('TIPS', x, y - 19 * s);
}
function cart(cam, x, z, t) {
  const p = cam.p(x, 0, z); if (p.z < 20) return;
  const s = p.s;
  contactShadow(p.x, p.y, 60 * s, 16 * s, .45);
  for (const dx of [-28, 28]) { const w = cam.p(x + dx, 6, z); g.fillStyle = '#333'; g.beginPath(); g.arc(w.x, w.y, 5 * s, 0, 7); g.fill(); }
  const b = cam.p(x, 30, z), top = cam.p(x, 90, z);
  for (const dx of [-30, 30]) cam.line([x + dx, 8, z], [x + dx, 90, z], 3.5 * s, '#9aa0a8');
  const bag = shape([P(b.x - 34 * s, top.y), P(b.x + 34 * s, top.y), P(b.x + 30 * s, b.y), P(b.x - 30 * s, b.y)], { wob: 2 * s, step: 10 * s, seed: 4 });
  paint(bag, '#4a6fa5', { lw: 3, tex: TEX.fabric, texA: .6, texO: { scale: s * .6 }, b: { x: b.x, y: (b.y + top.y) / 2, r: 40 * s } });
  const R = rng(8);
  for (let i = 0; i < 6; i++) { const cx = top.x + (R() - .5) * 50 * s, cy = top.y - 4 * s + R() * 6 * s; paint(ellPath(cx, cy, 14 * s, 8 * s, { seed: i, irr: .2 }), ['#efe9df', '#f2c14e', '#d9473a', '#8f6cc9'][i % 4], { lw: 2, tex: TEX.fabric, texA: .5 }); }
  cam.line([x - 30, 90, z], [x + 30, 90, z], 4 * s, '#9aa0a8');
}
function caution(cam, x, z) {
  const p = cam.p(x, 0, z); if (p.z < 20) return; const s = p.s;
  contactShadow(p.x, p.y, 40 * s, 10 * s, .4);
  const sg = shape([P(p.x - 22 * s, p.y), P(p.x - 4 * s, p.y - 80 * s), P(p.x + 4 * s, p.y - 80 * s), P(p.x + 22 * s, p.y)], { wob: .6 * s, step: 12 * s });
  paint(sg, '#f2c230', { lw: 3, b: { x: p.x, y: p.y - 40 * s, r: 30 * s } });
  g.fillStyle = INK; g.font = `900 ${7 * s}px Inter`; g.textAlign = 'center'; g.fillText('CAUTION', p.x, p.y - 44 * s); g.fillText('WET', p.x, p.y - 34 * s);
  g.beginPath(); g.moveTo(p.x, p.y - 66 * s); g.lineTo(p.x - 7 * s, p.y - 54 * s); g.lineTo(p.x + 7 * s, p.y - 54 * s); g.closePath(); g.fill();
}
function vending(cam, x, z) {
  const w = 70, d = 60, h = 180;
  wall3(cam, [[x - w / 2, 0, z - d / 2], [x + w / 2, 0, z - d / 2], [x + w / 2, h, z - d / 2], [x - w / 2, h, z - d / 2]], '#c8463c', { lw: 3, tex: TEX.metal, texA: .3 });
  wall3(cam, [[x - w / 2, 0, z - d / 2], [x - w / 2, 0, z + d / 2], [x - w / 2, h, z + d / 2], [x - w / 2, h, z - d / 2]], '#9a332c', { lw: 3 });
  const gl = wall3(cam, [[x - 28, 60, z - d / 2 - .5], [x + 14, 60, z - d / 2 - .5], [x + 14, 170, z - d / 2 - .5], [x - 28, 170, z - d / 2 - .5]], '#2b3240', { lw: 2.5 });
  g.save(); g.clip(gl);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) { const p = cam.p(x - 24 + c * 10, 160 - r * 21, z - d / 2 - .6); g.fillStyle = ['#f2c14e', '#4aa7bd', '#efe9df', '#5cb383'][(r + c) % 4]; g.fillRect(p.x - p.s * 3, p.y - p.s * 7, p.s * 6, p.s * 8); }
  const a = cam.p(x - 28, 170, z - d / 2); glow(a.x + 30, a.y + 60, 120, '200,230,255', .15);
  g.restore();
  const t = cam.p(x, 175, z - d / 2 - 1); g.fillStyle = '#fff'; g.font = `900 ${t.s * 9}px Inter`; g.textAlign = 'center'; g.fillText('SODA', t.x, t.y + t.s * 2);
}
function cat(cam, x, y, z, t) {
  const p = cam.p(x, y, z); if (p.z < 20) return; const s = p.s;
  const br = 1 + Math.sin(t * 2.2) * .03;
  contactShadow(p.x, p.y + 2 * s, 30 * s, 6 * s, .35);
  const body = ellPath(p.x, p.y - 10 * s * br, 26 * s, 12 * s * br, { seed: 5, irr: .08 });
  paint(body, '#e08a3c', { lw: 2.5, b: { x: p.x, y: p.y - 10 * s, r: 26 * s }, after() { for (let k = -2; k <= 2; k++) brush([P(p.x + k * 8 * s, p.y - 22 * s), P(p.x + k * 9 * s, p.y - 12 * s)], 3 * s, 'rgba(150,70,20,.6)'); } });
  const hd = ellPath(p.x + 22 * s, p.y - 12 * s, 11 * s, 9 * s, { seed: 6, irr: .05 });
  paint(hd, '#e08a3c', { lw: 2.5 });
  for (const d of [-1, 1]) { paint(poly([P(p.x + (22 + d * 7) * s, p.y - 18 * s), P(p.x + (22 + d * 10) * s, p.y - 27 * s), P(p.x + (22 + d * 2) * s, p.y - 20 * s)]), '#e08a3c', { lw: 2 }); brush([P(p.x + (22 + d * 4) * s, p.y - 12 * s), P(p.x + (22 + d * 6) * s, p.y - 11 * s)], 1.6 * s, INK, { raw: true, min: 1 }); }
  const tail = [P(p.x - 24 * s, p.y - 6 * s), P(p.x - 34 * s, p.y - 2 * s + Math.sin(t * 1.5) * 3 * s), P(p.x - 28 * s, p.y + 4 * s)];
  brush(tail, 6 * s, '#c9762f', { min: .5 });
}

/* =================== exterior street =================== */
function storefront(cam, t, o = {}) {
  // facade plane z=0, x -500..700 (laundromat x -280..300)
  brickWall(cam, [-900, 0, 0], [1, 0, 0], 2100, 640, { base: [128, 64, 52], seed: 7 });
  // neighbours: shutter shop left, apartment door right
  wall3(cam, [[-760, 0, -1], [-420, 0, -1], [-420, 260, -1], [-760, 260, -1]], '#59606b', { tex: TEX.metal, texA: .6, grime: .8, lw: 3 });
  for (let y = 10; y < 260; y += 14) cam.line([-760, y, -1.5], [-420, y, -1.5], 1.5, 'rgba(20,20,30,.4)');
  onPlane(cam, [-730, 300, -1], [1, 0, 0], () => { g.fillStyle = '#d9cfb8'; g.font = '900 34px Inter'; g.fillText("ROSA'S BAKERY", 0, 0); });
  // upper-floor windows
  for (const [wx, lit] of [[-700, false], [-480, true], [-160, false], [80, true], [420, false], [620, false]]) {
    const q = cam.quad([[wx, 380, -1], [wx + 120, 380, -1], [wx + 120, 560, -1], [wx, 560, -1]]);
    g.fillStyle = lit ? '#e9b765' : '#232a4a'; g.fill(q);
    if (lit) { g.save(); g.clip(q); const c = cam.p(wx + 60, 470, 0); glow(c.x, c.y, c.s * 160, '255,220,150', .5); g.fillStyle = 'rgba(120,60,40,.6)'; const cu = cam.quad([[wx, 380, -1.2], [wx + 35, 380, -1.2], [wx + 25, 560, -1.2], [wx, 560, -1.2]]); g.fill(cu); g.restore(); }
    else { g.save(); g.clip(q); g.fillStyle = 'rgba(120,140,200,.2)'; const r = cam.quad([[wx, 460, -1.2], [wx + 120, 520, -1.2], [wx + 120, 540, -1.2], [wx, 480, -1.2]]); g.fill(r); g.restore(); }
    paint(q, 'rgba(0,0,0,0)', { lw: 5, ink: '#2b2228' });
    wall3(cam, [[wx - 8, 372, -1], [wx + 128, 372, -1], [wx + 128, 380, -8], [wx - 8, 380, -8]], '#a79c8c', { lw: 2 });
    cam.line([wx + 60, 380, -1.2], [wx + 60, 560, -1.2], 4, '#2b2228');
  }
  // laundromat window hole frame + door
  const win = cam.quad([[-250, 60, 0], [20, 60, 0], [20, 250, 0], [-250, 250, 0]]);
  const door = cam.quad([[60, 0, 0], [150, 0, 0], [150, 230, 0], [60, 230, 0]]);
  if (o.cut) { g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(win); g.fill(door); g.restore(); }
  for (const q of [win, door]) paint(q, 'rgba(0,0,0,0)', { lw: 10, ink: '#2c3b38' });
  for (const x of [-160, -70]) cam.line([x, 60, -.5], [x, 250, -.5], 7, '#2c3b38');
  wall3(cam, [[-262, 48, -2], [32, 48, -2], [32, 60, -12], [-262, 60, -12]], '#8e8578', { lw: 2.5, tex: TEX.concrete, texA: .5 });
  // OPEN sign hanging in door
  onPlane(cam, [80, 175, -1], [1, 0, 0], () => {
    brush([P(10, -26), P(25, -42), P(40, -26)], 2, '#ccc', { raw: true, min: 1 });
    const s = shape([P(0, -26), P(50, -26), P(50, 0), P(0, 0)], { wob: .5, step: 10 }); paint(s, '#fbf3df', { lw: 2.5 });
    g.fillStyle = '#d9473a'; g.font = '900 14px Inter'; g.textAlign = 'center'; g.fillText('OPEN', 25, -8);
  });
  // awning (striped fabric, scalloped)
  const aw = (x, y, z) => cam.p(x, y, z);
  const A = [aw(-280, 300, 0), aw(190, 300, 0), aw(190, 255, -95), aw(-280, 255, -95)];
  const awP = shape([A[0], A[1], A[2], A[3]], { wob: 1, step: 30 });
  paint(awP, '#efe4cc', { lw: 3, b: { x: (A[0].x + A[2].x) / 2, y: (A[0].y + A[2].y) / 2, r: 300 }, after() {
    for (let k = 0; k < 10; k += 2) { const x0 = -280 + k * 47, x1 = x0 + 47; g.fillStyle = '#2e8a7e'; g.fill(cam.quad([[x0, 300, 0], [x1, 300, 0], [x1, 255, -95], [x0, 255, -95]])); }
    texFill(awP, TEX.fabric, .6, { scale: .8 });
  } });
  const sc = [];
  for (let i = 0; i <= 20; i++) { const x = -280 + i * 23.5; sc.push(cam.p(x, 255 - (i % 2 ? 14 : 0), -95)); }
  const valance = spline(sc.concat([cam.p(190, 255, -95), cam.p(-280, 255, -95)]));
  paint(valance, '#2e8a7e', { lw: 3, tex: TEX.fabric, texA: .6 });
  // sign
  onPlane(cam, [-240, 420, -3], [1, 0, 0], () => signBoard(0, 0, 400, 92, t, { chase: true }));
  // sidewalk
  const sw = wall3(cam, [[-900, 0, -320], [1200, 0, -320], [1200, 0, 0], [-900, 0, 0]], '#76767e', { tex: TEX.concrete, texA: .8, grime: .6, grimeS: 2 });
  for (let x = -900; x < 1200; x += 120) cam.line([x, 0, -320], [x, 0, 0], 2, 'rgba(20,20,30,.35)');
  cam.line([-900, 0, -160], [1200, 0, -160], 2, 'rgba(20,20,30,.35)');
  // curb + street
  wall3(cam, [[-900, -14, -320], [1200, -14, -320], [1200, 0, -320], [-900, 0, -320]], '#9a9aa2', { lw: 2.5 });
  wall3(cam, [[-900, -14, -2200], [1200, -14, -2200], [1200, -14, -320], [-900, -14, -320]], '#2b2d3a', { tex: TEX.concrete, texA: .7 });
  // wet reflections of the shop light on pavement
  g.save(); g.clip(sw);
  for (const [x0, x1] of [[-250, 20], [60, 150]]) { const a = cam.p((x0 + x1) / 2, 0, -60); g.save(); g.translate(a.x, a.y); g.scale(1, .4); glow(0, 0, a.s * 260, '255,200,120', .35); g.restore(); }
  for (let i = 0; i < 9; i++) { const a = cam.p(-230 + i * 30, 0, -10), b = cam.p(-230 + i * 30, 0, -200); g.strokeStyle = 'rgba(255,214,150,.16)'; g.lineWidth = a.s * 8; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
  g.restore();
  // street reflections of the window + sign (wet asphalt)
  for (const [x0, x1, y, col, a] of [[-250, 20, 150, '255,200,120', .22], [60, 150, 120, '255,200,120', .18], [-240, 160, 460, '255,215,150', .14]]) {
    for (let i = 0; i < 7; i++) { const x = lerp(x0, x1, (i + .5) / 7), A = cam.p(x, -14, -330), B = cam.p(x + 10, -14, -330 - y * 2.6); g.strokeStyle = `rgba(${col},${a * (.6 + .4 * Math.sin(i * 2.1))})`; g.lineWidth = A.s * 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke(); }
  }
  // puddles
  for (const [px, pz, r] of [[-400, -120, 70], [330, -210, 90], [700, -90, 60]]) { const pts = []; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; const k = 1 + (vnoise(i * .5, px, 3) - .5) * .5; pts.push(cam.p(px + Math.cos(a) * r * k, .3, pz + Math.sin(a) * r * .6 * k)); } const pp = spline(pts); g.fillStyle = 'rgba(40,45,80,.65)'; g.fill(pp); g.save(); g.clip(pp); g.fillStyle = 'rgba(255,200,130,.25)'; g.fill(pp); g.restore(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(200,210,255,.35)'; g.stroke(pp); }
  // bench + plant + bin
  const bn = cam.p(260, 0, -60);
  benchAt(cam, 230, -70);
  const pl = cam.p(190, 0, -30); pottedPlant(pl.x, pl.y, pl.s * .9, 2);
  binAt(cam, -340, -60);
}
function benchAt(cam, x, z) {
  const c = cam.p(x + 60, 0, z); contactShadow(c.x, c.y, c.s * 90, c.s * 14, .5);
  for (const dx of [8, 112]) cam.line([x + dx, 0, z], [x + dx, 42, z], 4 * c.s, '#2a2a30');
  for (let k = 0; k < 3; k++) wall3(cam, [[x, 42, z - 18 + k * 12], [x + 120, 42, z - 18 + k * 12], [x + 120, 42, z - 8 + k * 12], [x, 42, z - 8 + k * 12]], '#7a5236', { lw: 2, tex: TEX.wood, texA: .5 });
  for (let k = 0; k < 2; k++) wall3(cam, [[x, 60 + k * 18, z + 18], [x + 120, 60 + k * 18, z + 18], [x + 120, 72 + k * 18, z + 18], [x, 72 + k * 18, z + 18]], '#86593a', { lw: 2, tex: TEX.wood, texA: .5 });
}
function binAt(cam, x, z) {
  const p = cam.p(x, 0, z), s = p.s; contactShadow(p.x, p.y, 40 * s, 10 * s, .5);
  const b = shape([P(p.x - 26 * s, p.y - 90 * s), P(p.x + 26 * s, p.y - 90 * s), P(p.x + 22 * s, p.y), P(p.x - 22 * s, p.y)], { wob: .8 * s, step: 14 * s });
  paint(b, '#3d5a4a', { lw: 3, b: { x: p.x, y: p.y - 45 * s, r: 30 * s }, tex: TEX.metal, texA: .5, after() { for (let k = -2; k <= 2; k++) brush([P(p.x + k * 9 * s, p.y - 84 * s), P(p.x + k * 8 * s, p.y - 6 * s)], 2 * s, 'rgba(0,0,0,.3)', { raw: true, min: 1 }); } });
  paint(ellPath(p.x, p.y - 92 * s, 29 * s, 7 * s), '#2c4236', { lw: 3 });
}

/* =================== pier =================== */
const PIER = { w: 220, len: 2800, post: 280 };
function sockAtLine(i, side) { return SOCKS[Math.floor(hash2(i, side + 5, 77) * SOCKS.length)]; }
function pierSky(cam, o = {}) {
  const top = -700, bot = H + 600;
  g.fillStyle = lingrad(0, top, 0, bot, o.stops || [[0, '#0d1137'], [.32, '#262a66'], [.52, '#5b4787'], [.62, '#b06d8f'], [.68, '#e7a389'], [1, '#e7a389']]);
  g.fillRect(-900, top, W + 1800, bot - top);
  const R = rng(21);
  for (let i = 0; i < 300; i++) { const x = -900 + R() * (W + 1800), y = top + Math.pow(R(), 1.8) * (bot - top) * .45; g.fillStyle = `rgba(255,245,230,${.25 + R() * .7})`; g.beginPath(); g.arc(x, y, R() < .06 ? 2.4 : .7 + R() * 1.2, 0, 7); g.fill(); }
  clouds(-800, o.cloudY || 700, W + 1600, 9, 'rgba(255,200,210,.5)', 4, .35);
}
function water(cam, t, o = {}) {
  const hz = cam.p(0, -120, 40000);
  const y0 = hz.y, y1 = H + 600;
  g.fillStyle = lingrad(0, y0, 0, y1, o.stops || ['#a56a8c', '#4b3f7e', '#232657', '#141634']);
  g.fillRect(-900, y0, W + 1800, y1 - y0);
  // distant shore lights
  if (o.shore !== false) { g.save(); g.globalAlpha = .9; skyline(-900, W + 900, y0 + 2, { seed: 33, col: '#2a2550', minH: 10, varH: 45, minW: 30, varW: 50, winS: 7, lit: .35 }); g.restore(); }
  return y0;
}
function waterAnim(cam, t, mx, o = {}) {
  const hz = cam.p(0, -120, 40000).y;
  // moon column
  const R = rng(13);
  for (let i = 0; i < 70; i++) {
    const u = i / 70, y = hz + Math.pow(u, 1.7) * (H + 400 - hz), wdt = (20 + u * 240) * (.5 + R() * .8);
    const x = mx + Math.sin(t * 1.3 + i * 1.7) * (6 + u * 30);
    g.fillStyle = `rgba(255,236,220,${(.5 - u * .35) * (.5 + .5 * Math.sin(t * 2 + i))})`;
    g.fillRect(x - wdt / 2, y, wdt, 1.5 + u * 5);
  }
  // ripple lines
  g.strokeStyle = 'rgba(255,210,230,.12)';
  for (let i = 0; i < 60; i++) {
    const u = R(), y = hz + Math.pow(u, 1.6) * (H + 400 - hz), x = R() * (W + 600) - 300 + Math.sin(t + i) * 20, wl = 30 + u * 220;
    g.lineWidth = .8 + u * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + wl, y); g.stroke();
  }
}
// pier deck + posts + clothesline sockets (static parts)
function pierDeck(cam, o = {}) {
  const { w, len, post } = PIER;
  // support piles under the deck (visible at edges)
  for (let z = 0; z < len; z += post) for (const x of [-w, w]) { wall3(cam, [[x - 8, -140, z - 8], [x + 8, -140, z - 8], [x + 8, 0, z - 8], [x - 8, 0, z - 8]], '#3a2a24', { lw: 2 }); }
  // deck side beams
  for (const x of [-w, w]) wall3(cam, [[x, -18, 0], [x, -18, len], [x, 0, len], [x, 0, 0]], '#4a3324', { lw: 2.5, tex: TEX.wood, texA: .5 });
  wall3(cam, [[-w, -18, o.z0 || 0], [w, -18, o.z0 || 0], [w, 0, o.z0 || 0], [-w, 0, o.z0 || 0]], '#4a3324', { lw: 2.5 });
  planks(cam, -w, w, o.z0 || 0, len, 22, { seed: 4 });
  // moonlight sheen on wet planks
  const c = cam.p(-60, 0, 700); g.save(); g.clip(cam.quad([[-w, 0, 0], [w, 0, 0], [w, 0, len], [-w, 0, len]])); g.translate(c.x, c.y); g.scale(1, .3); glow(0, 0, c.s * 500, '255,230,240', .18); g.restore();
}
function pierPost(cam, x, z, o = {}) {
  const h = 200;
  const b = cam.p(x, 0, z); if (b.z < 10) return;
  contactShadow(b.x, b.y, b.s * 24, b.s * 8, .45);
  const q = wall3(cam, [[x - 7, 0, z], [x + 7, 0, z], [x + 7, h, z], [x - 7, h, z]], '#5a3d2a', { lw: 2.5, tex: TEX.wood, texA: .55, texO: { scale: .4, rot: 90 } });
  g.save(); g.clip(q); g.fillStyle = 'rgba(255,220,200,.15)'; const l = cam.p(x - 7, 0, z), r = cam.p(x - 2, 0, z); g.fillRect(l.x, 0, Math.max(1, r.x - l.x), H * 2); g.restore();
  wall3(cam, [[x - 9, h, z - 9], [x + 9, h, z - 9], [x + 9, h, z + 9], [x - 9, h, z + 9]], '#6e4c35', { lw: 2 });
  if (o.lamp) { const lp = cam.p(x, h + 18, z); paint(ellPath(lp.x, lp.y, lp.s * 8, lp.s * 10), '#ffe1a0', { lw: 2 }); glow(lp.x, lp.y, lp.s * 90, '255,200,130', .28); }
}
// one clothesline span with hanging socks; returns nothing (dynamic: sway)
function lineSpan(cam, t, x, za, zb, h, side, o = {}) {
  const sag = o.sag || 16, n = o.n || 6;
  const pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12, z = lerp(za, zb, u); pts.push(cam.p(x, h - sag * 4 * u * (1 - u), z)); }
  if (pts[0].z < 5 && pts[12].z < 5) return;
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.lineWidth = Math.max(1, pts[6].s * 1.2); g.strokeStyle = 'rgba(40,28,24,.9)'; g.stroke();
  for (let k = 0; k < n; k++) {
    const u = (k + .5) / n, z = lerp(za, zb, u); const p = cam.p(x, h - sag * 4 * u * (1 - u), z);
    if (p.z < 10) continue;
    const id = Math.round(z / 37) + side * 11;
    const sw = Math.sin(t * 1.8 + id * .9) * .09 + n1(t * .7, id) * .05;
    const sc = p.s * .5;
    sock(p.x, p.y + sc * 4, sc, sw, sockAtLine(id, side), { fx: (id % 2 ? 1 : -1) * (side < 0 ? 1 : -1) * (o.fxk || 1), lw: Math.max(1, 3.2 * Math.min(1, sc * 1.4)), seed: id });
    if (sc > .12) clothespin(p.x, p.y + sc * 2, sc * .9, sw * .5);
  }
}
function crates(x, y, s) {
  contactShadow(x + 20 * s, y + 4 * s, 170 * s, 24 * s, .5);
  const box = (bx, by, w, h, seed) => {
    const q = shape([P(bx, by - h), P(bx + w, by - h), P(bx + w, by), P(bx, by)], { wob: 1.2, step: 30, seed });
    paint(q, '#9a6b42', { lw: 4, b: { x: bx + w / 2, y: by - h / 2, r: w / 2 }, tex: TEX.wood, texA: .6, texO: { scale: .7 }, after() {
      for (let k = 1; k < 4; k++) brush([P(bx, by - h * k / 4), P(bx + w, by - h * k / 4)], 4, 'rgba(50,25,10,.5)', { raw: true, min: 1 });
      brush([P(bx + 8, by - 8), P(bx + w - 8, by - h + 8)], 12, 'rgba(70,40,20,.5)', { raw: true, min: 1 });
      g.fillStyle = 'rgba(30,15,5,.55)'; g.font = `900 ${h * .16}px Inter`; g.fillText('FRESH CATCH', bx + 14, by - h * .45);
    } });
  };
  box(x - 140 * s, y, 200 * s, 150 * s, 3); box(x + 40 * s, y, 170 * s, 130 * s, 5); box(x - 90 * s, y - 150 * s, 180 * s, 120 * s, 7);
}

/* =================== shots =================== */
const SHOTS = [];

/* ---- 1. EXT. laundromat, night, establishing ---- */
SHOTS.push({ a: 0, b: 2.3, name: 'exterior',
  setup() {
    const cam = new Cam3({ pos: { x: 380, y: 150, z: -720 }, yaw: -22, pitch: -9, f: 1420 });
    const S = { cam };
    S.sky = bake(() => { nightSky(-400, -400, W + 800, H, { stars: 220 }); moon(260, 140, 64); skyline(-400, W + 400, 760, { seed: 5, col: '#181c3d', minH: 160, varH: 420 }); });
    S.facade = bake(() => { storefront(cam, 0, { cut: true }); const lp = cam.p(520, 0, -335); lampPost(lp.x, lp.y, lp.s * 1.0); });
    S.fg = bake(() => {
      // hydrant + parking meter, very near → defocused
      const c2 = new Cam3({ pos: cam.pos, yaw: cam.yaw, pitch: cam.pitch, f: cam.f });
      const h = c2.p(190, 0, -560), k = h.s;
      contactShadow(h.x, h.y, 60 * k, 14 * k, .5);
      const hy = shape([P(h.x - 16 * k, h.y), P(h.x + 16 * k, h.y), P(h.x + 13 * k, h.y - 60 * k), P(h.x - 13 * k, h.y - 60 * k)], { wob: 2, step: 20 });
      paint(hy, '#b7372c', { lw: 6, b: { x: h.x, y: h.y - 30 * k, r: 25 * k } });
      paint(ellPath(h.x, h.y - 66 * k, 15 * k, 12 * k), '#b7372c', { lw: 6 });
      paint(ellPath(h.x - 19 * k, h.y - 42 * k, 6 * k, 7 * k), '#b7372c', { lw: 5 }); paint(ellPath(h.x + 19 * k, h.y - 42 * k, 6 * k, 7 * k), '#b7372c', { lw: 5 });
    }, { blur: 9 });
    return S;
  },
  draw(lt, t, S) {
    setLight({ x: .4, y: -.6, key: 'rgba(255,214,160,0.32)', shadow: 'rgba(20,14,50,0.4)' });
    const k = ease(prog(lt, 0, 2.3));
    const cam = { x: lerp(-70, 50, k), y: lerp(20, 0, k), z: lerp(1.0, 1.06, k) };
    drawLayers([
      { p: .15, img: S.sky },
      { p: 1, draw: () => { // interior seen through the window (real depth)
        const c = S.cam;
        g.save(); g.fillStyle = '#20253f'; g.fillRect(-200, -200, W + 400, H + 400);
        room(c, t);
        // Priya at the counter, folding towels
        const pa = charAt(c, 150, 640);
        const fold = (Math.sin(t * 3.2) + 1) / 2;
        drawChar('priya', { x: pa.x, y: pa.y, s: pa.s, by: -.15, hy: -.1 + Math.sin(t * .8) * .1, hA: P(pa.x - pa.s * (1.2 + fold * .4), pa.y - pa.s * 3.1), hB: P(pa.x + pa.s * (1.2 + fold * .4), pa.y - pa.s * 3.15), gA: 'grip', gB: 'grip' }, { look: { x: 0, y: -.8 } }, t);
        counter(c, { ring: 3 });
        const tw = c.p(150, 77, 560); paint(ellPath(tw.x, tw.y, tw.s * (26 + fold * 10), tw.s * 4), '#f2ede3', { lw: 2 });
        // warm interior light spill on the glass
        g.restore();
      } },
      { p: 1, img: S.facade },
      { p: 1, draw: () => { // glass reflections + raindrops on window
        const c = S.cam, win = c.quad([[-250, 60, 0], [20, 60, 0], [20, 250, 0], [-250, 250, 0]]);
        g.save(); g.clip(win); g.globalAlpha = .22;
        for (let i = 0; i < 5; i++) { const a = c.p(-260 + i * 70 + lt * 10, 260, 0), b = c.p(-200 + i * 70 + lt * 10, 50, 0); g.strokeStyle = '#e8eeff'; g.lineWidth = 16 + i * 4; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
        g.restore();
      } },
      { p: 1.05, draw: () => { rain(t, 160, 1, { len: 46, w: 1.6, col: 'rgba(205,215,255,.32)' }); splashes(t, 26, 5, 1180, 1700, { k: 1 }); } },
      { p: 1.6, img: S.fg },
      { p: 1.8, draw: () => rain(t, 50, 2, { len: 120, w: 3.4, col: 'rgba(220,225,255,.22)', speed: 2600 }) },
    ], cam, t);
    finish(t, { grade: 'rgba(60,70,160,.25)', vig: .55 });
  } });

/* ---- 2. INT. laundromat, three-quarter wide ---- */
SHOTS.push({ a: 2.3, b: 4.1, name: 'interior',
  setup() {
    const cam = new Cam3({ pos: { x: 215, y: 150, z: 70 }, yaw: -22, pitch: 3, f: 1050 });
    return { cam,
      room: bake(() => room(cam, 0, { cat: true })),
      ctr: bake(() => counter(cam, { ring: 3 })),
      fg: bake(() => { // laundry basket defocused in foreground
        basket(900, 2000, 2.6, { contents() { for (let i = 0; i < 5; i++) paint(ellPath(860 + (i - 2) * 60, 1800 - (i % 2) * 20, 70, 36, { seed: i, irr: .2 }), ['#efe9df', '#4aa7bd', '#f2c14e', '#d9473a', '#efe9df'][i], { lw: 4, tex: TEX.fabric, texA: .6 }); } });
      }, { blur: 12 }) };
  },
  draw(lt, t, S) {
    setLight({ x: -.3, y: -.95, key: 'rgba(255,248,225,0.34)', shadow: 'rgba(40,50,60,0.32)' });
    const k = ease(prog(lt, 0, 1.8));
    const cam = { x: lerp(40, -30, k), y: 0, z: lerp(1.02, 1.07, k) };
    const c = S.cam;
    drawLayers([
      { p: 1, img: S.room },
      { p: 1, draw: () => { // live drums in the washers
        for (let i = 0; i < 10; i++) if (i % 3 !== 1) { const z = 110 + i * 70; const dc = [ROOM.x0 + 34 + 31, 76 * .44, z]; const ring = c.circ(dc, [0, 0, 1], 16.5, 28); g.save(); g.clip(spline(ring)); g.fillStyle = '#5a7f96'; g.fill(spline(ring)); drumClothes(t, i)(c, dc, [0, 0, 1]); g.restore(); }
      } },
      { p: 1, draw: () => {
        const pa = charAt(c, 150, 640);
        // folding a towel: anticipation → snap → fold
        const cyc = (lt * .9) % 1, snap = Math.sin(clamp(cyc * 2) * Math.PI);
        const spread = lerp(1.0, 1.75, snap);
        const R = drawChar('priya', { x: pa.x, y: pa.y, s: pa.s, by: -.45, hy: -.55 + Math.sin(lt * 1.3) * .08, lean: .04, tilt: -.05,
          hA: P(pa.x - pa.s * spread, pa.y - pa.s * (3.4 - snap * .4)), hB: P(pa.x + pa.s * spread * .8, pa.y - pa.s * (3.3 - snap * .35)), gA: 'grip', gB: 'grip' },
          { look: { x: -.2, y: -.6 }, mouth: 'smile', lid: .72 }, t);
        // towel between hands with cloth sag
        const a = R.arms[0].wr, b = R.arms[1].wr;
        const sag = pa.s * (1.4 - snap * .9);
        const tw = spline([a, P(lerp(a.x, b.x, .3), lerp(a.y, b.y, .3) + sag * .4), P(lerp(a.x, b.x, .5), Math.max(a.y, b.y) + sag), P(lerp(a.x, b.x, .7), lerp(a.y, b.y, .7) + sag * .4), b, P(lerp(a.x, b.x, .5), Math.max(a.y, b.y) + sag * .35)]);
        paint(tw, '#f4efe6', { lw: 2.5, tex: TEX.fabric, texA: .7, texO: { scale: .6 }, after() { g.fillStyle = 'rgba(74,167,189,.6)'; g.fillRect(Math.min(a.x, b.x), Math.max(a.y, b.y) + sag * .5, Math.abs(b.x - a.x), pa.s * .18); } });
      } },
      { p: 1, img: S.ctr },
      { p: 1, draw: () => dust(t, 40, 3) },
      { p: 1.5, img: S.fg },
    ], cam, t);
    finish(t, { grade: 'rgba(255,220,170,.18)', vig: .45 });
  } });

/* ---- 3. OTS: behind Priya, the old man enters ---- */
SHOTS.push({ a: 4.1, b: 6.1, name: 'ots-door',
  setup() {
    const cam = new Cam3({ pos: { x: 235, y: 165, z: 790 }, yaw: 190, pitch: 5, f: 1150 });
    return { cam, room: bake(() => room(cam, 0, { entrance: true })), ctr: bake(() => counter(cam, { props: false })) };
  },
  draw(lt, t, S) {
    setLight({ x: .2, y: -.95, key: 'rgba(255,248,225,0.32)', shadow: 'rgba(30,40,60,0.34)' });
    const c = S.cam;
    const cam = { x: lerp(-20, 20, ease(prog(lt, 0, 2))), y: 0, z: lerp(1.0, 1.05, ease(prog(lt, 0, 2))) };
    const open = easeOut(prog(lt, .1, .7)) - ease(prog(lt, 1.3, 1.9)) * .9;
    const walkP = prog(lt, .35, 2.0);
    const oz = lerp(20, 430, easeOut(walkP)), ox = lerp(105, 150, walkP);
    drawLayers([
      { p: 1, img: S.room },
      { p: 1, draw: () => {
        // door opening (rotates about hinge at x=150), rain beyond
        const hingeX = 150, wD = 90, ang = open * 1.25;
        const dq = c.quad([[60, 0, -.5], [150, 0, -.5], [150, 230, -.5], [60, 230, -.5]]);
        g.save(); g.clip(dq); g.fillStyle = '#20264a'; g.fill(dq);
        const sl = c.p(60, 230, -200); glow(sl.x + 30, sl.y + 30, 260, '255,190,110', .4);
        rain(t, 60, 8, { len: 34, col: 'rgba(210,220,255,.4)' });
        g.restore();
        const dx = -Math.cos(ang) * wD, dz = Math.sin(ang) * wD;
        const leaf = c.quad([[hingeX, 0, 0], [hingeX + dx, 0, dz], [hingeX + dx, 230, dz], [hingeX, 230, 0]]);
        g.fillStyle = 'rgba(150,190,210,.35)'; g.fill(leaf); g.lineWidth = 7; g.strokeStyle = '#2c3b38'; g.stroke(leaf);
        // door bell on a spring (secondary motion)
        const bs = c.p(110, 250, 2), sw = Math.sin(lt * 18) * .5 * Math.exp(-lt * 1.5) * (lt > .1 ? 1 : 0);
        g.save(); g.translate(bs.x, bs.y - 10); g.rotate(sw); brush([P(0, -16), P(0, 0)], 2, '#8a7a5a', { raw: true, min: 1 }); paint(ellPath(0, 6, 9, 10), '#e3b54a', { lw: 2 }); g.restore();
        // wet mat
        wall3(c, [[40, .5, 10], [170, .5, 10], [170, .5, 90], [40, .5, 90]], '#3c3f4a', { tex: TEX.fabric, texA: .6, lw: 2 });
        // old man walking toward camera, holding one sock
        const p = charAt(c, ox, oz);
        const walking = walkP < 1;
        drawChar('old', { x: p.x, y: p.y, s: p.s, by: .12 - walkP * .2, hy: walkP > .7 ? -.25 : .08, walk: walking ? lt * 7.2 : null, stride: .42, lean: .06,
          propB: (A, R) => sock(A.wr.x + R.s * .05, A.wr.y + R.s * .1, R.s * .011, .1 + Math.sin(lt * 7.2) * .12, SOCKS[0], { lw: 2 }), gB: 'pinch' },
          { look: { x: .2, y: -.2 }, lid: .7 }, t);
      } },
      { p: 1, img: S.ctr },
      { p: 1.35, blur: 9, draw: () => { // Priya, foreground, from behind (defocused)
        const p = charAt(c, 160, 660);
        const turn = ease(prog(lt, .3, 1.0));
        drawChar('priya', { x: p.x + 40, y: p.y, s: p.s, by: Math.PI - .35, hy: Math.PI - .35 - turn * .3, noShadow: true, tilt: .05 }, {}, t);
      } },
      { p: 1, draw: () => dust(t, 30, 7) },
    ], cam, t);
    finish(t, { grade: 'rgba(255,220,170,.15)', vig: .5 });
  } });

/* ---- 4. Overhead insert: one sock, a tap of the bell ---- */
function overheadPerson(Cn, x, y, s, yaw, E, t, arms) {
  // fake rig viewed from above: shoulders mass + head with steep camera elevation
  const C = CHARS[Cn];
  const R = { s, lat: 0, cb: 1, sb: 0, t, fwd: { x: 0, y: 1 }, p: {} };
  const body = shape(ellPts(x, y + s * .25, s * 1.25, s * .7, { n: 24, irr: .05, seed: 3 }), { wob: s * .02, step: s * .3 });
  paint(body, Cn === 'old' ? C.card : C.shirt, { lw: s * .05, b: { x, y, r: s * 1.2 }, tex: Cn === 'old' ? TEX.knit : TEX.fabric, texA: .5, texO: { scale: s / 90 } });
  (arms || []).forEach(A => drawArm(C, R, A));
  const Hd = { x, y: y - s * .2, r: s, yaw, cc: Math.cos(1.25), sc: Math.sin(1.25), tilt: 0 };
  R.head = Hd; R.neck = { x, y: y - s * .2 };
  drawHead(C, R, E);
}
SHOTS.push({ a: 6.1, b: 8.7, name: 'overhead',
  setup() {
    return {
      top: bake(() => {
        // floor far below beyond the counter's far edge
        g.fillStyle = '#4c7f77'; g.fillRect(-300, -300, W + 600, 700);
        for (let x = -300; x < W + 300; x += 90) for (let y = -300; y < 400; y += 90) if (((x + y) / 90) % 2 === 0) { g.fillStyle = '#c9c2b0'; g.fillRect(x, y, 90, 90); }
        g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(-300, -300, W + 600, 700);
        // counter top: wood planks
        const top = rect(-300, 360, W + 600, H);
        g.fillStyle = '#9a6a40'; g.fill(top);
        for (let k = 0; k < 14; k++) {
          const y = 360 + k * 120, pl = rect(-300, y, W + 600, 118);
          g.fillStyle = ['#a16f43', '#93613a', '#a87a4c', '#8d5c37'][k % 4]; g.fill(pl);
          texFill(pl, TEX.wood, .75, { scale: 1.6, y: k * 57, x: k * 300 });
          g.fillStyle = 'rgba(40,20,10,.55)'; g.fillRect(-300, y + 117, W + 600, 3);
        }
        g.save(); g.globalAlpha = .55; g.fillStyle = pat(TEX.grime, new DOMMatrix().scale(4)); g.fill(top); g.restore();
        // worn edge + shadow line at the customer side
        g.fillStyle = lingrad(0, 350, 0, 420, ['rgba(20,10,5,.7)', 'rgba(20,10,5,0)']); g.fillRect(-300, 350, W + 600, 70);
        brush([P(-300, 362), P(W + 300, 366)], 8, '#c99a68', { min: 1, raw: true });
        // scratches & rings
        const R = rng(4);
        for (let i = 0; i < 40; i++) { const x = R() * W, y = 420 + R() * 1400, L = 20 + R() * 80, a = R() * .4 - .2; brush([P(x, y), P(x + Math.cos(a) * L, y + Math.sin(a) * L)], 1.6, 'rgba(255,230,190,.22)'); }
        for (const [x, y] of [[300, 1500], [820, 760]]) { g.strokeStyle = 'rgba(60,30,10,.25)'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 52, 0, 5.6); g.stroke(); }
        // ledger with tally marks
        g.save(); g.translate(250, 1180); g.rotate(-.12);
        contactShadow(10, 20, 330, 60, .4);
        const book = shape([P(-280, -200), P(280, -200), P(280, 200), P(-280, 200)], { wob: 2, step: 40 });
        paint(book, '#f6f0e1', { lw: 4, tex: TEX.paper, texA: .7 });
        brush([P(0, -200), P(0, 200)], 6, 'rgba(0,0,0,.25)', { min: 1, raw: true });
        for (let y = -150; y < 190; y += 30) { brush([P(-260, y), P(-20, y)], 1.5, 'rgba(80,120,190,.4)', { raw: true, min: 1 }); brush([P(20, y), P(260, y)], 1.5, 'rgba(80,120,190,.4)', { raw: true, min: 1 }); }
        g.fillStyle = '#2a1a14'; g.font = '700 34px Inter'; g.fillText('one sock guy', 40, -158);
        for (let k = 0; k < 6; k++) { for (let j = 0; j < 4; j++) brush([P(50 + k * 38 + j * 7, -120), P(48 + k * 38 + j * 7, -80)], 3.4, '#2a1a14'); brush([P(44 + k * 38, -86), P(80 + k * 38, -116)], 3.4, '#2a1a14'); }
        for (let j = 0; j < 3; j++) brush([P(50 + j * 7, -60), P(48 + j * 7, -20)], 3.4, '#2a1a14');
        g.font = '600 26px Inter'; g.fillStyle = 'rgba(42,26,20,.75)'; g.fillText('always 11:58', 40, 30); g.fillText('always ONE.', 40, 64); g.fillText('why??', 40, 98);
        g.fillText('Tues — towels', -250, -120); g.fillText('Mrs. K — 2 bags', -250, -90); g.fillText('dryer 4 stuck', -250, -60);
        g.restore();
        // pen
        g.save(); g.translate(560, 1300); g.rotate(.5); contactShadow(0, 10, 160, 14, .4);
        paint(shape([P(-150, -9), P(130, -9), P(160, 0), P(130, 9), P(-150, 9)], { wob: .4, step: 20 }), '#2f5f9a', { lw: 3 }); g.fillStyle = '#d9d9d9'; g.fillRect(-150, -9, 30, 18); g.restore();
        // coin dish
        contactShadow(880, 1520, 110, 40, .45);
        paint(ellPath(880, 1500, 100, 100), '#d7d2c6', { lw: 4, b: { x: 880, y: 1500, r: 100 } });
        paint(ellPath(880, 1500, 76, 76), '#c4beb0', { lw: 2 });
        for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 20 + (i * 13) % 45; paint(ellPath(880 + Math.cos(a) * r, 1500 + Math.sin(a) * r, 18, 18), i % 3 ? '#c9a24a' : '#b8bcc4', { lw: 2 }); }
        // sticky note
        g.save(); g.translate(700, 560); g.rotate(.18); contactShadow(4, 8, 90, 30, .3);
        paint(shape([P(-70, -70), P(70, -70), P(70, 70), P(-70, 70)], { wob: 1.5, step: 30 }), '#f9e77a', { lw: 3, tex: TEX.paper, texA: .6 });
        g.fillStyle = '#2a1a14'; g.font = '700 22px Inter'; g.textAlign = 'center'; g.fillText('dryer 4', 0, -16); g.fillText('OUT OF', 0, 12); g.fillText('ORDER', 0, 38); g.restore();
      }),
      fold: 0,
    };
  },
  draw(lt, t, S) {
    setLight({ x: -.5, y: -.7, key: 'rgba(255,246,225,0.32)', shadow: 'rgba(40,24,30,0.36)' });
    const cam = { x: 0, y: lerp(-30, 10, ease(prog(lt, 0, 2.6))), z: lerp(1.0, 1.08, ease(prog(lt, 0, 2.6))), roll: lerp(-4, -1.5, ease(prog(lt, 0, 2.6))) };
    // timeline: reach (0–.35), anticipation lift (.15–.35), place (.35–.65), let go, move to bell (.7–.88), tap at .9 (t=7.0)
    const sockDown = 6.75 - 6.1;
    const handPos = (u) => track([[0, P(520, 120)], [.15, P(560, 520)], [.3, P(570, 470), easeOut], [.62, P(600, 860), ease], [.7, P(610, 830)], [.86, P(860, 760), ease], [.9, P(870, 790), easeIn], [1.05, P(860, 700), easeOut], [1.6, P(760, 260), ease], [2.6, P(700, 100)]], u);
    const hp = handPos(lt);
    const placed = lt >= sockDown - .03;
    const ring = lt >= .9 ? (lt - .9) : -1;
    drawLayers([
      { p: 1, img: S.top },
      { p: 1, draw: () => {
        // sock on the counter (settles with a little squash & follow-through)
        const st = SOCKS[0];
        if (placed) {
          const u = lt - sockDown, sq = 1 + Math.exp(-u * 9) * Math.sin(u * 30) * .06;
          contactShadow(600, 900, 120, 46, .45);
          g.save(); g.translate(600, 880); g.scale(1 / sq, sq); sock(-40, -60, 2.1, -.55 - Math.exp(-u * 6) * .1, st, { lw: 4 }); g.restore();
        }
        // bell (top-down)
        const b = ring >= 0 && ring < .12 ? .9 : 1;
        contactShadow(890, 760, 100, 70, .45);
        paint(ellPath(880, 740, 92, 92), '#6e4a2a', { lw: 4, tex: TEX.wood, texA: .4 });
        paint(ellPath(880, 740, 70 * b, 70 * b), '#e3b54a', { lw: 4, b: { x: 880, y: 740, r: 70 } });
        g.fillStyle = 'rgba(255,255,235,.75)'; g.beginPath(); g.ellipse(856, 712, 22, 12, -.6, 0, 7); g.fill();
        paint(ellPath(880, 740, 16, 16), '#c9993a', { lw: 3 });
        if (ring >= 0 && ring < 1.2) { for (let k = 0; k < 3; k++) { const r = 100 + (ring * 260 + k * 60) % 220; g.strokeStyle = `rgba(255,245,210,${.5 * (1 - ring / 1.2) * (1 - (r - 100) / 220)})`; g.lineWidth = 4; g.beginPath(); g.arc(880, 740, r, 0, 7); g.stroke(); } }
        // Priya's hands folding a towel at the bottom; they pause when the sock lands
        const pause = clamp((lt - sockDown) * 3);
        const f = (Math.sin(t * 3) + 1) / 2 * (1 - pause);
        const Cp = CHARS.priya, Rp = { s: 170, lat: 0, cb: 1, sb: 0, t, fwd: { x: 0, y: 1 }, p: {} };
        const tw = shape([P(330 - f * 60, 1500), P(760 + f * 60, 1500), P(740 + f * 40, 1760), P(350 - f * 40, 1760)], { wob: 3, step: 40, seed: 2 });
        contactShadow(545, 1640, 260, 90, .4);
        paint(tw, '#f4efe6', { lw: 4, tex: TEX.fabric, texA: .8, texO: { scale: 2 }, after() { g.fillStyle = 'rgba(74,167,189,.7)'; g.fillRect(0, 1700, W, 26); brush([P(400, 1560), P(700, 1580)], 4, 'rgba(0,0,0,.12)'); } });
        blurDraw(5, () => overheadPerson('priya', 545, 2080, 250, Math.PI, {}, t, [
          { sh: P(260, 2150), el: P(250, 1880), wr: P(360 - f * 60, 1600), z: 0, d: -1, pose: 'grip' },
          { sh: P(830, 2150), el: P(850, 1880), wr: P(730 + f * 60, 1610), z: 0, d: 1, pose: 'grip' }]));
        // the old man from above: cap, shoulders, reaching arm
        const Co = CHARS.old;
        const arm = { sh: P(470, 60), el: mix2(P(470, 60), hp, .5), wr: hp, z: 0, d: 1, pose: placed ? (lt > .84 && lt < 1.0 ? 'point' : 'open') : 'pinch' };
        arm.el = add(arm.el, { x: -60, y: 0 });
        if (!placed) arm.prop = (A, R) => sock(A.wr.x + 6, A.wr.y + 10, 2.1, -.5 + Math.sin(lt * 9) * .1 * (1 - lt / sockDown), SOCKS[0], { lw: 4 });
        overheadPerson('old', 420, -40, 230, .25, {}, t, [arm]);
      } },
    ], cam, t);
    finish(t, { grade: 'rgba(255,214,160,.16)', vig: .55 });
  } });

/* ---- 5. Close-up: Priya inspects the single sock ---- */
SHOTS.push({ a: 8.7, b: 11.3, name: 'cu-priya',
  setup() {
    const cam = new Cam3({ pos: { x: 40, y: 150, z: 400 }, yaw: 16, pitch: -3, f: 1100 });
    return { cam, bg: bake(() => room(cam, 0), { blur: 16 }) };
  },
  draw(lt, t, S) {
    setLight({ x: -.6, y: -.75, key: 'rgba(255,240,215,0.36)', shadow: 'rgba(40,30,60,0.38)' });
    const cam = { x: lerp(-14, 10, ease(prog(lt, 0, 2.6))), y: 0, z: lerp(1.0, 1.04, ease(prog(lt, 0, 2.6))) };
    const lift = ease(prog(lt, .7, 1.35));
    const raise = easeOutBack(prog(lt, 1.55, 1.95), 2.2);
    const s = 240, x = 600, y = 2350;
    drawLayers([
      { p: .4, img: S.bg },
      { p: 1, draw: () => {
        const hx = lerp(x - 40, x - 420, lift), hy = lerp(y - 330, y - 1250, lift);
        const swing = spring(lt - 1.35, 1.4, 2.2) - 1;
        drawChar('priya', { x, y, s, by: -.32, hy: lerp(-.25, -.45, lift) + Math.sin(lt * .9) * .03, tilt: lerp(.1, -.1, raise) + .04, lean: lerp(.06, -.04, raise), noShadow: true, ce: lerp(.32, .05, lift),
          hA: P(hx, hy), gA: 'pinch', eA: { x: 1, y: .4 },
          propA: (A, R) => sock(A.wr.x - R.s * .1, A.wr.y + R.s * .05, R.s * .016, .25 + (lift < 1 ? 0 : swing * .5) + Math.sin(lt * 3) * .03, SOCKS[0], { lw: 3.5 }) },
          { look: { x: lerp(-.1, -.7, lift), y: lerp(-1, .1, lift) }, lid: lerp(.66, .9, raise), bB: raise * 1.5, bA: raise * -.2, aA: raise * -.4, mouth: raise > .5 ? 'smirk' : 'neutral', blush: .25 }, t);
      } },
      { p: 1.5, blur: 10, draw: () => { // counter edge in foreground
        const q = shape([P(-200, 1720), P(W + 200, 1700), P(W + 200, H + 200), P(-200, H + 200)], { wob: 2 });
        paint(q, '#cfc6b4', { lw: 0, tex: TEX.concrete, texA: .4 }); g.fillStyle = '#8a5a36'; g.fillRect(-200, 1780, W + 400, 300);
      } },
    ], cam, t);
    finish(t, { grade: 'rgba(255,220,170,.18)', vig: .5 });
  } });

/* ---- 6. EXT. street, high angle: she steps out, he walks away ---- */
function streetSet(cam, t) {
  // facade along z (plane x=320, facing -x), sidewalk x 0..320, street x<0
  g.fillStyle = '#20264d'; g.fillRect(-500, -500, W + 1000, H + 1000);
  const hz = cam.p(0, 0, 30000).y;
  nightSky(-500, -500, W + 1000, hz + 520, { stars: 140, seed: 9 });
  skyline(-500, W + 500, hz + 10, { seed: 14, col: '#171b3a', minH: 60, varH: 260 });
  // far-side buildings
  brickWall(cam, [-900, 0, 6000], [0, 0, -1], 6000, 700, { base: [90, 60, 70], seed: 11 });
  for (let z = 400; z < 6000; z += 380) { const q = cam.quad([[-899, 120, z], [-899, 120, z + 160], [-899, 300, z + 160], [-899, 300, z]]); g.fillStyle = (z / 380 | 0) % 3 ? '#262c50' : '#d9a85c'; g.fill(q); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(q); }
  wall3(cam, [[-900, -14, 0], [-900, -14, 6000], [0, -14, 6000], [0, -14, 0]], '#262836', { tex: TEX.concrete, texA: .75 });
  for (let z = 0; z < 6000; z += 260) wall3(cam, [[-380, -13.5, z], [-370, -13.5, z], [-370, -13.5, z + 140], [-380, -13.5, z + 140]], '#d8c27a', {});
  // near-side facade
  brickWall(cam, [320, 0, -200], [0, 0, 1], 6200, 700, { base: [132, 66, 54], seed: 15 });
  for (let z = 300; z < 6000; z += 420) { const q = cam.quad([[319, 110, z], [319, 110, z + 220], [319, 260, z + 220], [319, 260, z]]); g.fillStyle = z % 840 < 420 ? '#2c3350' : '#3d3a5a'; g.fill(q); g.lineWidth = 3; g.strokeStyle = '#2b2228'; g.stroke(q); }
  const sw = wall3(cam, [[0, 0, -200], [320, 0, -200], [320, 0, 6000], [0, 0, 6000]], '#6c6c76', { tex: TEX.concrete, texA: .8, grime: .6 });
  for (let z = -200; z < 6000; z += 120) cam.line([0, 0, z], [320, 0, z], 2, 'rgba(20,20,30,.3)');
  wall3(cam, [[0, -14, -200], [0, -14, 6000], [0, 0, 6000], [0, 0, -200]], '#8d8d96', { lw: 2 });
  // laundromat doorway (near, z 0..90) with warm light spilling out
  const dq = cam.quad([[319, 0, 0], [319, 0, 90], [319, 230, 90], [319, 230, 0]]);
  g.fillStyle = '#f5c27a'; g.fill(dq); paint(dq, 'rgba(0,0,0,0)', { lw: 8, ink: '#2c3b38' });
  const sp = cam.p(250, 0, 45); g.save(); g.translate(sp.x, sp.y); g.scale(1, .45); glow(0, 0, sp.s * 260, '255,190,110', .45); g.restore();
  // lamps along the curb with reflections on wet asphalt
  for (let z = 300; z < 6000; z += 700) {
    const b = cam.p(-20, 0, z); if (b.z < 50) continue;
    const L = lampPost(b.x, b.y, b.s * .95, {});
    g.save(); const r = cam.p(-60, -14, z - 40); g.globalAlpha = .5; g.fillStyle = lingrad(0, r.y, 0, r.y + 300 * b.s, ['rgba(255,200,120,.6)', 'rgba(255,200,120,0)']); g.fillRect(r.x - 10 * b.s, r.y, 20 * b.s, 300 * b.s); g.restore();
  }
  // parked car
  binAt(cam, 260, 700); benchAt(cam, 200, 1100);
}
function carAt(cam, x, z) {
  const P3 = (a, b, c) => cam.p(x + a, b, z + c);
  const b = P3(0, 0, 0); contactShadow(b.x, b.y, b.s * 170, b.s * 50, .55);
  const side = shape([P3(80, 8, -200), P3(80, 8, 220), P3(80, 70, 230), P3(80, 80, 120), P3(80, 130, 60), P3(80, 132, -110), P3(80, 82, -160), P3(80, 70, -210)].map(p => ({ x: p.x, y: p.y })), { wob: 1, step: 20 });
  paint(side, '#7f2f3b', { lw: 3.5, b: { x: b.x, y: b.y - 60 * b.s, r: 200 * b.s } });
  const win = poly([P3(80, 84, 110), P3(80, 124, 56), P3(80, 125, -100), P3(80, 86, -150)]);
  g.fillStyle = '#2b3150'; g.fill(win); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke(win);
  g.save(); g.clip(win); g.fillStyle = 'rgba(255,220,180,.18)'; const w0 = P3(80, 120, 20); g.fillRect(w0.x - 40 * b.s, w0.y - 100, 18 * b.s, 300); g.restore();
  for (const zz of [-130, 150]) { const w = P3(82, 28, zz); paint(ellPath(w.x, w.y, w.s * 28, w.s * 30), '#1c1c22', { lw: 2.5 }); paint(ellPath(w.x, w.y, w.s * 13, w.s * 14), '#8d9096', { lw: 2 }); }
  const hl = P3(80, 60, 225); glow(hl.x, hl.y, 30 * b.s, '255,140,120', .5);
}
SHOTS.push({ a: 6.1 + 5.2, b: 13.3, name: 'street',
  setup() {
    const cam = new Cam3({ pos: { x: 120, y: 330, z: -480 }, yaw: -2, pitch: 13, f: 1250 });
    return { cam, set: bake(() => streetSet(cam, 0)) };
  },
  draw(lt, t, S) {
    setLight({ x: .5, y: -.6, key: 'rgba(255,200,140,0.3)', shadow: 'rgba(18,14,48,0.42)' });
    const c = S.cam;
    const k = ease(prog(lt, 0, 2));
    const cam = { x: lerp(10, -10, k), y: lerp(-50, 0, k), z: lerp(1.06, 1.0, k) };
    drawLayers([
      { p: 1, img: S.set },
      { p: 1, draw: () => {
        // old man far away along the sidewalk
        const oz = lerp(1500, 1800, lt / 2), om = charAt(c, 160, oz);
        drawChar('old', { x: om.x, y: om.y, s: om.s, by: Math.PI - .05, walk: t * 7, stride: .4 }, {}, t);
        // Priya steps out of the doorway, looks after him
        const st = ease(prog(lt, .1, 1.3));
        const pz = lerp(60, 260, st), px = lerp(290, 200, st), pp = charAt(c, px, pz);
        drawChar('priya', { x: pp.x, y: pp.y, s: pp.s, by: lerp(Math.PI - 1.3, Math.PI - .2, st), hy: lerp(Math.PI - 1.0, Math.PI - .1, st), walk: st < 1 ? lt * 8 : null, stride: .45, lean: .05 + (1 - st) * .05 }, {}, t);
      } },
      { p: 1, draw: () => { rain(t, 150, 21, { len: 36, col: 'rgba(205,215,255,.3)' }); splashes(t, 30, 3, 900, 1900); } },
      { p: 1.6, draw: () => rain(t, 40, 22, { len: 110, w: 3, col: 'rgba(220,225,255,.2)', speed: 2600 }) },
    ], cam, t);
    finish(t, { grade: 'rgba(60,70,160,.28)', vig: .55 });
  } });

/* ---- 7. Side tracking shot: she follows him ---- */
function shopRow(x0, x1, baseY, seed) {
  const R = rng(seed);
  let x = x0; const names = ['PAWN', 'NOODLES', 'BOOKS', 'TAILOR', 'DELI', 'FLOWERS', 'REPAIR'];
  let i = 0;
  while (x < x1) {
    const w = 380 + R() * 160, h = 700 + R() * 260, top = baseY - h;
    const wall = shape([P(x, baseY), P(x, top), P(x + w, top), P(x + w, baseY)], { wob: 1.5, step: 40, seed: i });
    const col = ['#7d3f36', '#5d4a6a', '#3f5a6a', '#7a5a3a'][i % 4];
    paint(wall, col, { lw: 4, tex: TEX.plaster, texA: .7 });
    g.save(); g.clip(wall); g.globalAlpha = .6; g.fillStyle = pat(TEX.grime, new DOMMatrix().scale(2.5)); g.fillRect(x, top, w, h); g.restore();
    // upper windows
    for (let k = 0; k < 2; k++) { const wx = x + 40 + k * (w / 2), q = shape([P(wx, top + 80), P(wx + w / 2 - 80, top + 80), P(wx + w / 2 - 80, top + 260), P(wx, top + 260)], { wob: 1, step: 30 }); paint(q, R() < .3 ? '#e2ae62' : '#262c4c', { lw: 4 }); brush([P(wx + (w / 2 - 80) / 2, top + 80), P(wx + (w / 2 - 80) / 2, top + 260)], 5, '#2b2228', { raw: true, min: 1 }); }
    // closed shutter + sign + small awning
    const sh = shape([P(x + 30, baseY), P(x + w - 30, baseY), P(x + w - 30, baseY - 300), P(x + 30, baseY - 300)], { wob: 1, step: 30 });
    paint(sh, '#6d727c', { lw: 4, tex: TEX.metal, texA: .6, after() { for (let y = baseY - 290; y < baseY; y += 16) brush([P(x + 30, y), P(x + w - 30, y)], 2.5, 'rgba(20,20,30,.45)', { raw: true, min: 1 }); g.globalAlpha = .7; g.fillStyle = pat(TEX.grime, new DOMMatrix().scale(2)); g.fillRect(x, baseY - 300, w, 300); } });
    const sg = shape([P(x + 50, baseY - 400), P(x + w - 50, baseY - 400), P(x + w - 50, baseY - 330), P(x + 50, baseY - 330)], { wob: 1, step: 30 });
    paint(sg, '#efe2c4', { lw: 4, tex: TEX.wood, texA: .4 });
    g.fillStyle = col; g.font = '900 46px Inter'; g.textAlign = 'center'; g.fillText(names[i % names.length], x + w / 2, baseY - 348);
    x += w + 14; i++;
  }
}
SHOTS.push({ a: 13.3, b: 15.1, name: 'track',
  setup() {
    return {
      sky: bake(() => { nightSky(-400, -400, W + 2400, 1400, { stars: 200, seed: 31 }); skyline(-400, W + 2400, 900, { seed: 41, col: '#161a38', minH: 200, varH: 400 }); }, { pad: 1200 }),
      shops: bake(() => {
        shopRow(-600, W + 2600, 1340, 5);
        g.fillStyle = '#5e5e68'; g.fillRect(-600, 1340, W + 3400, 360);
        texFill(rect(-600, 1340, W + 3400, 360), TEX.concrete, .8, { scale: 1.5 });
        for (let x = -600; x < W + 2800; x += 200) brush([P(x, 1340), P(x - 60, 1700)], 3, 'rgba(20,20,30,.35)', { raw: true, min: 1 });
        g.fillStyle = '#8d8d96'; g.fillRect(-600, 1700, W + 3400, 30);
        g.fillStyle = '#25272f'; g.fillRect(-600, 1730, W + 3400, 400);
        for (let x = -600; x < W + 2800; x += 300) { g.save(); g.translate(x + 150, 1820); g.scale(1, .25); glow(0, 0, 160, '255,190,120', .25); g.restore(); }
      }, { pad: 1300 }),
      ground: bake(() => {
        const q = rect(-600, 1600, W + 3400, 360); g.fillStyle = '#6a6a74'; g.fill(q); texFill(q, TEX.concrete, .8, { scale: 1.2 });
        g.save(); g.globalAlpha = .5; g.fillStyle = pat(TEX.grime, new DOMMatrix().scale(3)); g.fill(q); g.restore();
        for (let x = -600; x < W + 2800; x += 260) brush([P(x, 1600), P(x - 90, 1960)], 3, 'rgba(20,20,30,.35)', { raw: true, min: 1 });
        g.fillStyle = lingrad(0, 1600, 0, 1680, ['rgba(0,0,0,.45)', 'rgba(0,0,0,0)']); g.fillRect(-600, 1600, W + 3400, 80);
        g.fillStyle = '#9a9aa2'; g.fillRect(-600, 1960, W + 3400, 34); g.fillStyle = '#23252e'; g.fillRect(-600, 1994, W + 3400, 400);
      }, { pad: 1300 }),
      fg: bake(() => {
        // passing foreground: lamppost, mailbox, hydrant (spaced along the track)
        lampPost(500, 2050, 2.6, { glow: false });
        const mb = shape([P(1500, 2050), P(1780, 2050), P(1780, 1560), P(1500, 1560)], { wob: 3, step: 40 });
        paint(mb, '#2f5f9a', { lw: 6, b: { x: 1640, y: 1800, r: 200 } }); paint(ellPath(1640, 1560, 140, 60, { a0: Math.PI, a1: Math.PI * 2 }), '#2f5f9a', { lw: 6 });
        g.fillStyle = '#efe9df'; g.font = '900 54px Inter'; g.textAlign = 'center'; g.fillText('MAIL', 1640, 1700);
        lampPost(2700, 2050, 2.6, { glow: false });
      }, { pad: 1300, blur: 14 }),
    };
  },
  draw(lt, t, S) {
    setLight({ x: .7, y: -.55, key: 'rgba(255,205,150,0.32)', shadow: 'rgba(16,14,44,0.45)' });
    const prog7 = lt / 1.8;
    const trackX = lerp(0, 800, prog7);
    const cam = { x: trackX, y: 0, z: 1.0 };
    // Priya sneaks (crouched walk), stops behind the post at ~1.1s, peeks, continues
    const pause = prog(lt, 1.0, 1.3) - prog(lt, 1.45, 1.6);
    const px = 330 + trackX * 1.0 - pause * 120 + lt * 40;
    drawLayers([
      { p: .12, img: S.sky },
      { p: .6, img: S.shops },
      { p: 1, img: S.ground },
      { p: .85, draw: () => { // old man ahead, mid-depth
        drawChar('old', { x: 800 + trackX * .85 + lt * 30, y: 1640, s: 56, by: Math.PI / 2 - .1, hy: Math.PI / 2, walk: t * 6.6, stride: .5 }, {}, t);
      } },
      { p: 1, draw: () => {
        drawChar('priya', { x: px, y: 1880, s: 96, by: Math.PI / 2 - .05, hy: Math.PI / 2 - .2 * pause, crouch: .4, lean: .22 - pause * .12, walk: pause > .5 ? null : t * 6.0, stride: .5,
          hA: pause > .5 ? P(px + 130, 1880 - 96 * 4.2) : null, gA: 'open' }, { look: { x: .6, y: 0 }, lid: 1, b: .4, mouth: 'flat' }, t);
      } },
      { p: 1, draw: () => rain(t, 120, 31, { len: 40, col: 'rgba(205,215,255,.28)' }) },
      { p: 1.9, img: S.fg },
    ], cam, t);
    finish(t, { grade: 'rgba(60,70,160,.28)', vig: .55 });
  } });

/* ---- 8. EXT. pier, wide ---- */
SHOTS.push({ a: 15.1, b: 17.4, name: 'pier-wide',
  setup() {
    const cam = new Cam3({ pos: { x: -80, y: 120, z: -380 }, yaw: 6, pitch: -1.5, f: 1250 });
    const S = { cam };
    S.sky = bake(() => { pierSky(cam, { cloudY: 760 }); moon(280, 520, 120); }, { pad: 500 });
    S.water = bake(() => { water(cam, 0); }, { pad: 400 });
    S.deck = bake(() => {
      // lighthouse far right
      const lh = cam.p(2600, -120, 9000);
      paint(shape([P(lh.x - 10, lh.y), P(lh.x + 10, lh.y), P(lh.x + 6, lh.y - 90), P(lh.x - 6, lh.y - 90)], { wob: .4 }), '#e9e2d3', { lw: 2 });
      pierDeck(cam);
      const { w, len, post } = PIER;
      for (let z = len - post; z >= 0; z -= post) for (const x of [-w, w]) pierPost(cam, x, z, { lamp: (z / post) % 3 === 1 });
    });
    S.fg = bake(() => crates(60, 2010, 1.25), { blur: 3 });
    return S;
  },
  draw(lt, t, S) {
    setLight({ x: -.6, y: -.5, key: 'rgba(255,220,230,0.3)', shadow: 'rgba(16,14,50,0.42)' });
    const c = S.cam, k = ease(prog(lt, 0, 2.3));
    const cam = { x: lerp(-20, 15, k), y: lerp(10, -10, k), z: lerp(1.0, 1.06, k) };
    drawLayers([
      { p: .1, img: S.sky },
      { p: .35, img: S.water },
      { p: .35, draw: () => { const m = c.p(0, 0, 1); waterAnim(c, t, 280); const lh = c.p(2600, -30, 9000); if (Math.sin(t * 2.4) > .3) glow(lh.x, lh.y - 60, 60, '255,240,200', .7); } },
      { p: 1, img: S.deck },
      { p: 1, draw: () => {
        const { w, len, post } = PIER;
        for (let z = len - post; z >= 0; z -= post) for (const x of [-w, w]) lineSpan(c, t, x * .97, z, z + post, 180, x < 0 ? -1 : 1, { n: 7 });
        // old man walking away down the pier
        const oz = lerp(260, 640, lt / 2.3), om = charAt(c, 30, oz);
        drawChar('old', { x: om.x, y: om.y, s: om.s, by: Math.PI + .08, walk: t * 6.4, stride: .42,
          propA: (A, R) => sock(A.wr.x, A.wr.y + R.s * .1, R.s * .011, .1 + Math.sin(t * 6.4) * .15, SOCKS[0], { lw: 1.6 }), gA: 'pinch' }, {}, t);
      } },
      { p: 1.25, draw: () => { // Priya peeking over the crates
        const pk = easeOut(prog(lt, .3, 1.0));
        drawChar('priya', { x: 150, y: 1960 + (1 - pk) * 160, s: 100, by: Math.PI - .7, hy: Math.PI - .35, noShadow: true, hA: P(90, 1720 + (1 - pk) * 100), hB: P(250, 1725 + (1 - pk) * 100), gA: 'grip', gB: 'grip', armsBehind: false }, {}, t);
      } },
      { p: 1.25, img: S.fg },
    ], cam, t);
    finish(t, { grade: 'rgba(120,80,170,.22)', vig: .55 });
  } });

/* ---- 9. Insert: pinning the sock, reveal of hundreds ---- */
SHOTS.push({ a: 17.4, b: 19.9, name: 'pin',
  setup() {
    const camF = t => new Cam3({ pos: { x: -75, y: 158, z: -15 }, yaw: lerp(40, 11, t), pitch: -4, f: 1050 });
    const cam = camF(0);
    return { camF, sky: bake(() => { pierSky(cam, { cloudY: 820 }); moon(900, 420, 90); water(cam, 0); }, { blur: 4, pad: 400 }) };
  },
  draw(lt, t, S) {
    setLight({ x: -.4, y: -.8, key: 'rgba(255,225,230,0.32)', shadow: 'rgba(16,14,50,0.42)' });
    const pan = ease(prog(lt, 1.1, 2.5));
    const c = S.camF(pan);
    const cam = { x: 0, y: 0, z: lerp(1.08, 1.0, ease(prog(lt, 0, 2.5))) };
    // pin timeline
    const reach = easeOut(prog(lt, 0, .45)), down = ease(prog(lt, .45, .75)), rel = prog(lt, .85, 1.1);
    const lineY = 170;
    drawLayers([
      { p: .2, img: S.sky },
      { p: .2, draw: () => waterAnim(c, t, 900) },
      { p: 1, draw: () => {
        // far lines (other side) & the main line receding: rack focus from near to far
        blurDraw(lerp(7, 0, pan), () => { lineSpan(c, t, 140, 500, 3000, 175, 1, { n: 60, sag: 30 }); lineSpan(c, t, -10, 380, 3000, lineY, -1, { n: 70, sag: 26 }); });
        blurDraw(lerp(0, 6, pan), () => {
          lineSpan(c, t, -10, -60, 380, lineY, -1, { n: 0, sag: 8 }); lineSpan(c, t, -10, 95, 380, lineY, -1, { n: 5, sag: 4 });
          // the red sock being pinned at z≈60
          const pp = c.p(-10, lineY - 1, 60), k = pp.s;
          const sw = rel > 0 ? (1 - spring(lt - .85, 1.2, 2.2)) * .5 : 0;
          const sy = lerp(-14, 0, down) * k;
          const R = { s: 250, lat: 0, cb: 1, sb: 0, t, fwd: { x: 0, y: 1 }, p: {} }, Co = CHARS.old;
          const away = easeIn(clamp(rel * 1.4));
          // sock hand (below), holding the toe until release
          const ws = P(pp.x - 20 + (1 - reach) * -500 - away * 700, pp.y + 40 * k + sy + away * 500);
          sock(pp.x, pp.y + 1.2 * k + sy, k * .5, sw + Math.sin(t * 1.8) * .04, SOCKS[0], { fx: 1, lw: 4 });
          drawArm(Co, R, { sh: P(ws.x - 1100, ws.y + 1500), el: P(ws.x - 420, ws.y + 700), wr: ws, z: 0, d: -1, pose: 'grip' });
          const open = rel > 0 ? 0 : 1 - down * .4;
          clothespin(pp.x, pp.y + .4 * k + sy * .9, k * .42 * (1 + open * .12), -.1 + open * .25);
          // pin hand (above-left), fingers on the clothespin
          const wp = P(pp.x - 150 + (1 - reach) * -600 - away * 800, pp.y - 10 + sy * .9 - away * 200);
          drawArm(Co, R, { sh: P(wp.x - 1200, wp.y + 700), el: P(wp.x - 560, wp.y + 330), wr: wp, z: 0, d: 1, pose: 'pinch' });
        });
      } },
    ], cam, t);
    finish(t, { grade: 'rgba(120,80,170,.22)', vig: .5 });
  } });

/* ---- 10. OTS: the old man explains ---- */
SHOTS.push({ a: 19.9, b: 23.7, name: 'ots-old',
  setup() {
    const cam = new Cam3({ pos: { x: 160, y: 150, z: -260 }, yaw: -8, pitch: 0, f: 1100 });
    return { cam, bg: bake(() => {
      pierSky(cam, { cloudY: 700 }); moon(200, 380, 110); water(cam, 0);
      const { w, post } = PIER; pierDeck(cam);
      for (let z = 2200; z >= 0; z -= post) for (const x of [-w, w]) pierPost(cam, x, z, { lamp: (z / post) % 3 === 1 });
      for (let z = 2200; z >= 0; z -= post) for (const x of [-w, w]) lineSpan(cam, 0, x * .97, z, z + post, 180, x < 0 ? -1 : 1, { n: 7 });
    }, { blur: 13, pad: 400 }) };
  },
  draw(lt, t, S) {
    setLight({ x: -.75, y: -.5, key: 'rgba(225,230,255,0.34)', shadow: 'rgba(30,16,50,0.45)' });
    const cam = { x: lerp(-10, 12, ease(prog(lt, 0, 3.8))), y: 0, z: lerp(1.0, 1.05, ease(prog(lt, 0, 3.8))) };
    // words: “One for every sock my wife ever lost.” (20.0 → 23.6)
    const talking = lt > .05 && lt < 3.6;
    const syl = talking ? Math.max(0, Math.sin(t * 15) * .5 + Math.sin(t * 9.3) * .5) : 0;
    const gest = ease(prog(lt, .7, 1.2)) - ease(prog(lt, 1.8, 2.2));
    const heart = ease(prog(lt, 2.0, 2.5));
    const soft = ease(prog(lt, 2.6, 3.0));
    drawLayers([
      { p: .5, img: S.bg },
      { p: .5, draw: () => { for (let i = 0; i < 14; i++) { const R = rng(i + 3); const x = R() * W, y = 600 + R() * 600; glow(x + Math.sin(t * .5 + i) * 8, y, 30 + R() * 40, '255,200,140', .12 + .06 * Math.sin(t + i)); } } },
      { p: 1, draw: () => {
        const x = 400, y = 2280, s = 225;
        const R0 = buildRig(CHARS.old, { x, y, s, by: .5 }, t);
        const shR = R0.shoulders[1], shL = R0.shoulders[0];
        const hB = gest > 0 ? P(lerp(shR.x + 40, shR.x + 300, gest), lerp(shR.y + 420, shR.y + 250, gest)) : null;
        const hA = heart > 0 ? P(lerp(shL.x - 40, R0.chest.x + 30, heart), lerp(shL.y + 330, R0.chest.y + 60, heart)) : null;
        drawChar('old', { x, y, s, by: .5, hy: .55 + gest * .25 - soft * .15, tilt: -.06 + soft * .1, lean: -.02 + heart * .04, noShadow: true,
          hB, eB: { x: -.2, y: 1 }, gB: gest > .3 ? 'open' : 'rest', hA, gA: heart > .3 ? 'open' : 'rest', handOverHead: 'B' },
          { mouth: soft > .5 ? 'smile' : (talking ? 'talk' : 'neutral'), mo: syl, look: { x: gest * .8, y: .1 }, lid: lerp(.74, .55, soft), eyes: soft > .85 && lt > 3.3 ? 'happy' : null, a: soft * .5, b: soft * .3, tear: soft > .3, blush: .2 }, t);
      } },
      { p: 1.6, blur: 11, draw: () => { // Priya's shoulder & head, foreground right
        drawChar('priya', { x: 1040, y: 2750, s: 290, by: Math.PI + .55, hy: Math.PI + .6 - ease(prog(lt, 2.2, 3.0)) * .1, tilt: ease(prog(lt, 2.4, 3.2)) * .08, noShadow: true }, {}, t);
      } },
    ], cam, t);
    finish(t, { grade: 'rgba(130,90,180,.2)', vig: .55 });
  } });

/* ---- 11. Next night: high wide, then crane up to the sky; title ---- */
SHOTS.push({ a: 23.7, b: 29, name: 'finale',
  setup() {
    const cam = new Cam3({ pos: { x: -110, y: 380, z: -40 }, yaw: 24, pitch: 26, f: 1200 });
    const S = { cam };
    S.sky = bake(() => { pierSky(cam, { stops: [[0, '#070a26'], [.3, '#151a4a'], [.55, '#38306a'], [.66, '#7a4f80'], [.72, '#b4708a'], [1, '#b4708a']], cloudY: 400 }); moon(760, 180, 110); }, { pad: 1400 });
    S.water = bake(() => water(cam, 0, { stops: ['#7a4f80', '#3a336e', '#1c1f4d', '#0f1130'] }), { pad: 500 });
    S.deck = bake(() => {
      pierDeck(cam);
      const { w, len, post } = PIER;
      for (let z = len - post; z >= 0; z -= post) for (const x of [-w, w]) pierPost(cam, x, z, { lamp: true });
    });
    return S;
  },
  draw(lt, t, S) {
    setLight({ x: -.5, y: -.7, key: 'rgba(255,225,215,0.3)', shadow: 'rgba(14,12,46,0.44)' });
    const c = S.cam;
    const crane = ease(prog(lt, 2.4, 5.0));
    const cam = { x: lerp(0, -40, crane), y: lerp(0, -1100, crane), z: lerp(1.0, .98, crane) };
    const hang = ease(prog(lt, .7, 1.5)), look = ease(prog(lt, 1.7, 2.2));
    drawLayers([
      { p: .25, img: S.sky },
      { p: .55, img: S.water },
      { p: .55, draw: () => waterAnim(c, t, 760) },
      { p: 1, img: S.deck },
      { p: 1, draw: () => {
        const { w, len, post } = PIER;
        // string lights along the line (they made it theirs)
        for (let z = len - post; z >= 0; z -= post) for (const x of [-w, w]) lineSpan(c, t, x * .97, z, z + post, 180, x < 0 ? -1 : 1, { n: 8 });
        for (let z = 0; z < 1400; z += 45) { const b = c.p(w * .97, 186 - 10 * Math.sin((z % post) / post * Math.PI), z); if (b.z > 0) { glow(b.x, b.y, b.s * 18, '255,214,150', .45); g.fillStyle = '#fff1cc'; g.beginPath(); g.arc(b.x, b.y, Math.max(1.2, b.s * 2.2), 0, 7); g.fill(); } }
        // the two of them at the right-hand line, seen from behind
        const pp = charAt(c, 150, 300), op = charAt(c, 150, 420);
        const hl = c.p(w * .97, 172, 330);
        drawChar('old', { x: op.x, y: op.y, s: op.s, by: Math.PI - .9 + look * .5, hy: Math.PI - .9 - look * .7, gB: 'open',
          hB: P(lerp(op.x + op.s * 1.2, hl.x + op.s * 1.1, .6), lerp(op.y - op.s * 3.3, hl.y + op.s * .3, .5)) }, { eyes: look > .5 ? 'happy' : null, mouth: 'smile' }, t);
        drawChar('priya', { x: pp.x, y: pp.y, s: pp.s, by: Math.PI - .75 - look * .6, hy: Math.PI - .7 - look * 1.2,
          hB: P(lerp(pp.x + pp.s * .8, hl.x, hang), lerp(pp.y - pp.s * 2.6, hl.y + pp.s * .2, hang)), gB: hang < .9 ? 'pinch' : 'open',
          propB: hang < .95 ? (A, R) => sock(A.wr.x, A.wr.y + R.s * .08, R.s * .012, .1, SOCKS[4], { lw: 1.6 }) : null,
          hA: P(pp.x - pp.s * 1.3, pp.y - pp.s * 2.4), gA: 'grip',
          propA: (A, R) => basket(A.wr.x - R.s * .2, A.wr.y + R.s * .9, R.s * .011, { contents() { for (let i = 0; i < 4; i++) sock(A.wr.x - R.s * (.8 - i * .4), A.wr.y - R.s * .2, R.s * .01, -.3 + i * .2, SOCKS[(i * 2 + 1) % 9], { lw: 1.4 }); } }) },
          { eyes: look > .5 ? 'happy' : null, mouth: 'smile' }, t);
        if (hang > .95) { const sp = c.p(w * .97, 172, 330); sock(sp.x, sp.y + sp.s * 6, sp.s * .5, Math.sin(t * 2) * .08, SOCKS[4], { lw: 1.8 }); clothespin(sp.x, sp.y + sp.s * 3, sp.s * .45); }
      } },
    ], cam, t);
    // title
    const tp = ease(prog(lt, 3.9, 4.6));
    if (tp > 0) {
      g.save(); g.globalAlpha = tp; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.translate(W / 2, 760 - (1 - tp) * 30);
      g.font = '900 150px Inter'; g.lineJoin = 'round';
      g.lineWidth = 22; g.strokeStyle = 'rgba(20,12,30,.7)'; g.strokeText('ONE SOCK', 4, 8);
      g.lineWidth = 14; g.strokeStyle = INK; g.strokeText('ONE SOCK', 0, 0);
      g.fillStyle = lingrad(0, -70, 0, 70, ['#ffe9a8', '#f2c14e']); g.fillText('ONE SOCK', 0, 0);
      sock(-40, 110, 1.4, .25 + Math.sin(t * 2) * .06, SOCKS[0], { lw: 4 });
      g.restore();
    }
    finish(t, { grade: 'rgba(110,80,170,.22)', vig: .55 });
  } });
