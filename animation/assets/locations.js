'use strict';
/* ============================== LOCATIONS ==============================
   Reusable 3D sets for the series. Each takes a Cam3 and paints the set in
   true perspective, so any camera preset can shoot it.                   */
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
  wall3(cam, [[x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1]], '#efe2c4', { tex: TEX.plaster, texA: .35, texO: { scale: .5 }, grime: .08, grimeS: 1.3 });
  wall3(cam, [[x0, 0, z1 - .5], [x1, 0, z1 - .5], [x1, 110, z1 - .5], [x0, 110, z1 - .5]], '#3f8f86', { tex: TEX.plaster, texA: .4, grime: .2 });
  for (let x = x0; x < x1; x += 14) cam.line([x, 0, z1 - 1], [x, 110, z1 - 1], 1, 'rgba(0,0,0,.18)');
  cam.line([x0, 110, z1 - 1], [x1, 110, z1 - 1], 4, '#2c6b63');
  // left wall
  wall3(cam, [[x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0]], '#cfe3d4', { tex: TEX.plaster, texA: .35, texO: { scale: .5 }, grime: .07, grimeS: 1.3 });
  for (let y = 0; y < 120; y += 12) cam.line([x0 + .5, y, z0], [x0 + .5, y, z1], 1, 'rgba(40,70,60,.25)');
  // right wall
  wall3(cam, [[x1, 0, z0], [x1, 0, z1], [x1, h, z1], [x1, h, z0]], '#d6e6d8', { tex: TEX.plaster, texA: .35, texO: { scale: .5 }, grime: .07, grimeS: 1.3 });
  // entrance wall (seen from inside, for reverse angles)
  if (o.entrance) {
    const ew = wall3(cam, [[x0, 0, z0], [x1, 0, z0], [x1, h, z0], [x0, h, z0]], '#d9e6d6', { tex: TEX.plaster, texA: .35, texO: { scale: .5 }, grime: .07, grimeS: 1.3 });
    // big window left of door, rainy street beyond
    const win = cam.quad([[-250, 60, z0], [20, 60, z0], [20, 250, z0], [-250, 250, z0]]);
    g.save(); g.clip(win);
    const a = cam.p(-250, 250, 0), b = cam.p(-250, 60, 0);
    streetBeyond(cam, t);                                             // detailed street: facades, road, cars, lamps
    // glass: faint reflections of the room
    const r0 = cam.p(-250, 250, 0), r1 = cam.p(20, 60, 0);
    g.fillStyle = 'rgba(230,240,235,.07)'; g.fill(win);
    for (const [u, w] of [[.18, .05], [.27, .015], [.62, .04], [.7, .012]]) { const xa = lerp(r0.x, r1.x, u); g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(xa, r0.y); g.lineTo(xa + (r1.x - r0.x) * w, r0.y); g.lineTo(xa + (r1.x - r0.x) * w - (r1.y - r0.y) * .35, r1.y); g.lineTo(xa - (r1.y - r0.y) * .35, r1.y); g.fill(); }
    g.restore();
    paint(win, 'rgba(0,0,0,0)', { lw: 6, ink: '#2a2a35' });
    for (const x of [-160, -70]) cam.line([x, 60, -.5], [x, 250, -.5], 5, '#33384a');
    onPlane(cam, [-235, 235, -1], [1, 0, 0], () => { g.font = '900 22px Inter'; g.fillStyle = 'rgba(255,230,170,.85)'; g.save(); g.scale(-1, 1); g.textAlign = 'right'; g.fillText('ELCYC NIPS', 0, 0); g.restore(); });
    // window sill
    box3(cam, [-256, 52, 0], [26, 60, 10], { front: '#e9e2cf', side: '#d4ccb6', top: '#f2ecdc' }, { lw: 2 });
  }
  laundromatWalls(cam, t, { entrance: o.entrance });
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
  laundromatFloorDecals(cam);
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
  for (const it of laundromatFloor(cam, t)) items.push(it);
  if (o.cat) items.push({ x: x0 + 34, z: 390, d: () => cat(cam, x0 + 30, 77, 390, t) });
  if (o.collect) { for (const it of items) if (cam.view(it.x, 50, it.z).Z > 20) o.collect.push({ at: [it.x, 50, it.z], draw: it.d }); return; }   // let the scene depth-sort furniture with actors
  items.sort((a, b) => cam.view(b.x, 0, b.z).Z - cam.view(a.x, 0, a.z).Z);
  for (const it of items) { if (cam.view(it.x, 50, it.z).Z > 20) it.d(); }
}
// the entrance door leaf + street beyond + spring bell over the door; open 0..1, ring = seconds since the door hit the bell
function entranceDoor(cam, t, open, ring, layer = 'all') {
  if (layer === 'back' || layer === 'all') doorwayBack(cam, t);
  if (layer === 'front' || layer === 'all') doorLeaf(cam, t, open, ring);
}
function doorQuad(cam) { return cam.quad([[60, 0, -.5], [150, 0, -.5], [150, 230, -.5], [60, 230, -.5]]); }
// the open doorway: night street, rain and wet step beyond the frame
function doorwayBack(cam, t) {
  const dq = doorQuad(cam);
  g.save(); g.clip(dq);
  streetBeyond(cam, t, { rain: 40 });
  g.restore();
}
// glass door leaf swinging inward on its hinge, frame, and the spring bell
function doorLeaf(cam, t, open, ring) {
  const dq = doorQuad(cam);
  paint(dq, 'rgba(0,0,0,0)', { lw: 6, ink: '#2c3b38' });
  const hingeX = 150, wD = 90, ang = open * 1.25;
  const dx = -Math.cos(ang) * wD, dz = Math.sin(ang) * wD;
  const leaf = cam.quad([[hingeX, 0, 0], [hingeX + dx, 0, dz], [hingeX + dx, 230, dz], [hingeX, 230, 0]]);
  g.fillStyle = 'rgba(150,190,210,.28)'; g.fill(leaf); g.lineWidth = 7; g.strokeStyle = '#2c3b38'; g.stroke(leaf);
  const hb = cam.quad([[hingeX + dx * .1, 100, dz * .1], [hingeX + dx * .9, 100, dz * .9], [hingeX + dx * .9, 106, dz * .9], [hingeX + dx * .1, 106, dz * .1]]);
  g.fillStyle = '#9aa0a8'; g.fill(hb);
  // spring bell over the door (secondary motion after the door strikes it)
  const bs = cam.p(110, 246, 3); if (bs.z < 5) return;
  const k = bs.s, sw = ring >= 0 ? Math.sin(ring * 18) * .55 * Math.exp(-ring * 1.6) : 0;
  g.save(); g.translate(bs.x, bs.y); g.rotate(sw);
  brush([P(0, -14 * k), P(0, 0)], 1.6 * k, '#8a7a5a', { raw: true, min: 1 });
  paint(spline([P(-7 * k, 9 * k), P(-6 * k, 2 * k), P(0, -1 * k), P(6 * k, 2 * k), P(7 * k, 9 * k)], false), '#e3b54a', { lw: 2, b: { x: 0, y: 4 * k, r: 8 * k } });
  g.restore();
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
  if (o.dressing !== false) counterDressing(cam);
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


/* =================== street dressing =================== */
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
