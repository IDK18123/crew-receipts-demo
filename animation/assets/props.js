/* =========================================================================
   Environment builders & props (all drawn with the current context `g`)
   ========================================================================= */
'use strict';

/* ---------- skies ---------- */
function nightSky(x0, y0, w, h, o = {}) {
  g.fillStyle = lingrad(0, y0, 0, y0 + h, o.stops || ['#0c1030', '#1c2150', '#3b3772', '#6a4f86']);
  g.fillRect(x0, y0, w, h);
  const R = rng(o.seed || 5);
  for (let i = 0; i < (o.stars || 260); i++) {
    const x = x0 + R() * w, y = y0 + Math.pow(R(), 1.6) * h * (o.starH || .6), r = R() < .08 ? 2.4 : .8 + R() * 1.3;
    g.fillStyle = `rgba(255,${235 + R() * 20 | 0},${215 + R() * 40 | 0},${.35 + R() * .6})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // faint milky haze
  g.save(); g.globalAlpha = .12; texFill(rect(x0, y0, w, h * .7), TEX.plaster, .5, { scale: 3, mode: 'screen' }); g.restore();
}
function moon(x, y, r, o = {}) {
  glow(x, y, r * 3.2, o.glowCol || '200,210,255', o.glowA == null ? .16 : o.glowA);
  const p = ellPath(x, y, r, r, { irr: .004, n: 40 });
  g.fillStyle = lingrad(x - r, y - r, x + r, y + r, ['#fbf8ee', '#e6e4dc']); g.fill(p);
  g.save(); g.clip(p);
  const R = rng(9);
  for (let i = 0; i < 14; i++) { const cx = x + (R() - .5) * r * 1.6, cy = y + (R() - .5) * r * 1.6, cr = r * (.06 + R() * .16); g.fillStyle = `rgba(170,170,185,${.18 + R() * .2})`; g.beginPath(); g.ellipse(cx, cy, cr, cr * .9, 0, 0, 7); g.fill(); }
  texFill(p, TEX.plaster, .5, { scale: r / 90 });
  g.fillStyle = 'rgba(120,120,160,.25)'; g.beginPath(); g.arc(x + r * .25, y + r * .2, r, 0, 7); g.arc(x, y, r * 1.2, 0, 7, true); g.fill('evenodd');
  g.restore();
}
function clouds(x0, y0, w, n, col, seed, a = .5) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const cx = x0 + R() * w, cy = y0 + R() * 120, cw = 180 + R() * 320;
    g.save(); g.globalAlpha = a * (.5 + R() * .5);
    for (let k = 0; k < 7; k++) { const p = ellPath(cx + (k - 3) * cw * .16, cy + Math.sin(k * 1.7) * 10, cw * (.16 + R() * .1), cw * (.06 + R() * .04), { seed: i * 9 + k, irr: .1 }); g.fillStyle = col; g.fill(p); }
    g.restore();
  }
}
// layered city silhouettes with lit windows
function skyline(x0, x1, baseY, o = {}) {
  const R = rng(o.seed || 3), col = o.col || '#1a1d3c', win = o.win || '255,206,120';
  let x = x0;
  while (x < x1) {
    const w = (o.minW || 60) + R() * (o.varW || 110), h = (o.minH || 120) + R() * (o.varH || 300);
    const top = baseY - h;
    const pts = [P(x, baseY), P(x, top + 10), P(x + w * .1, top), P(x + w * .9, top), P(x + w, top + 8), P(x + w, baseY)];
    const sh = shape(pts, { wob: 1, step: 30, seed: x | 0 });
    g.fillStyle = col; g.fill(sh);
    if (R() < .3) { g.fillRect(x + w * .3, top - 30, 4, 30); if (R() < .5) { g.fillStyle = 'rgba(255,90,80,.8)'; g.fillRect(x + w * .3 - 2, top - 34, 8, 5); g.fillStyle = col; } }
    if (R() < .25) { const tw = w * .35; g.fillRect(x + w * .5, top - 24, tw, 24); }
    const wy = o.winS || 18;
    for (let yy = top + 16; yy < baseY - 10; yy += wy) for (let xx = x + 8; xx < x + w - 10; xx += wy * .8) {
      if (R() < (o.lit || .22)) { g.fillStyle = `rgba(${win},${.35 + R() * .55})`; g.fillRect(xx, yy, wy * .38, wy * .5); }
    }
    x += w + (R() < .2 ? 8 + R() * 30 : 0);
  }
}

/* ---------- perspective surfaces ---------- */
// brick wall in plane: origin o, along unit u (horizontal), up = +y
function brickWall(cam, o, u, wlen, hgt, opt = {}) {
  const bw = opt.bw || 24, bh = opt.bh || 8, R = rng(opt.seed || 4);
  const P3 = (a, b) => cam.p(o[0] + u[0] * a, o[1] + b, o[2] + u[2] * a);
  const quad = (a0, b0, a1, b1) => poly([P3(a0, b0), P3(a1, b0), P3(a1, b1), P3(a0, b1)]);
  g.fillStyle = opt.mortar || '#5a4a44'; g.fill(quad(0, 0, wlen, hgt));
  const base = opt.base || [150, 72, 56];
  for (let r = 0; r * bh < hgt; r++) {
    const off = (r % 2) * bw / 2;
    for (let c = -1; c * bw < wlen; c++) {
      const a0 = clamp(c * bw + off + 1, 0, wlen), a1 = clamp(c * bw + off + bw - 1, 0, wlen);
      if (a1 - a0 < 1) continue;
      const v = .78 + R() * .34, dk = R() < .06 ? .7 : 1;
      g.fillStyle = `rgb(${base[0] * v * dk | 0},${base[1] * v * dk | 0},${base[2] * v * dk | 0})`;
      g.fill(quad(a0, r * bh + 1, a1, Math.min(hgt, r * bh + bh - 1)));
    }
  }
  const all = quad(0, 0, wlen, hgt);
  texFill(all, TEX.concrete, .55, { scale: .8 });
  g.save(); g.globalAlpha = .7; g.fillStyle = pat(TEX.grime); g.fill(all); g.restore();
}
// generic textured quad in 3D (flat colour + texture overlay + optional grime)
function wall3(cam, pts, col, o = {}) {
  const q = cam.quad(pts);
  g.fillStyle = col; g.fill(q);
  if (o.tex) texFill(q, o.tex, o.texA == null ? .5 : o.texA, o.texO || {});
  if (o.grime) { g.save(); g.globalAlpha = o.grime; g.fillStyle = pat(TEX.grime, new DOMMatrix().scale(o.grimeS || 1.5)); g.fill(q); g.restore(); }
  if (o.grad) { g.fillStyle = o.grad; g.fill(q); }
  if (o.lw) { g.lineWidth = o.lw; g.strokeStyle = o.ink || INK; g.stroke(q); }
  return q;
}
// checker tile floor on y=0
function tileFloor(cam, x0, x1, z0, z1, ts, cols, o = {}) {
  const R = rng(o.seed || 2);
  const all = cam.quad([[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]]);
  g.fillStyle = o.grout || '#6d6a60'; g.fill(all);                 // grout first (works on opaque and transparent canvases)
  for (let z = z0; z < z1; z += ts) for (let x = x0; x < x1; x += ts) {
    const i = Math.round((x - x0) / ts) + Math.round((z - z0) / ts);
    const base = cols[i % 2], v = .94 + R() * .1;
    const q = cam.quad([[x + 1, 0, z + 1], [x + ts - 1, 0, z + 1], [x + ts - 1, 0, z + ts - 1], [x + 1, 0, z + ts - 1]]);
    g.fillStyle = base; g.fill(q);
    g.fillStyle = `rgba(${v > 1 ? '255,255,255' : '0,0,0'},${Math.abs(v - 1) * 1.2})`; g.fill(q);
  }
  texFill(all, TEX.concrete, .35, { scale: .7 });
  g.save(); g.globalAlpha = o.grime == null ? .28 : o.grime; g.fillStyle = pat(TEX.grime, new DOMMatrix().scale(2.2)); g.fill(all); g.restore();
  return all;
}
// wooden planks on y=planeY running along z
function planks(cam, x0, x1, z0, z1, pw, o = {}) {
  const R = rng(o.seed || 8);
  const cols = o.cols || ['#8a5f3e', '#7a5236', '#946748', '#6f4a31'];
  for (let x = x0; x < x1; x += pw) {
    let z = z0;
    while (z < z1) {
      const L = 180 + R() * 260, ze = Math.min(z1, z + L);
      const q = cam.quad([[x + 1.2, o.y || 0, z], [x + pw - 1.2, o.y || 0, z], [x + pw - 1.2, o.y || 0, ze - 1.5], [x + 1.2, o.y || 0, ze - 1.5]]);
      g.fillStyle = cols[(R() * cols.length) | 0]; g.fill(q);
      // grain lines in 3D along the plank
      g.save(); g.clip(q);
      for (let k = 0; k < 5; k++) {
        const gx = x + 3 + R() * (pw - 6), pts = [];
        for (let zz = z; zz <= ze; zz += 30) pts.push(cam.p(gx + Math.sin(zz * .02 + k) * 1.6 + n1(zz * .01, k + x) * 2, o.y || 0, zz));
        g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
        g.lineWidth = Math.max(.5, pts[0].s * .9); g.strokeStyle = `rgba(40,20,10,${.18 + R() * .2})`; g.stroke();
      }
      if (R() < .5) { const kn = cam.p(x + pw * .5, o.y || 0, z + L * .4); g.fillStyle = 'rgba(50,25,12,.4)'; g.beginPath(); g.ellipse(kn.x, kn.y, kn.s * 4, kn.s * 1.6, 0, 0, 7); g.fill(); }
      // nails
      for (const zz of [z + 8, ze - 10]) for (const xx of [x + 4, x + pw - 4]) { const n = cam.p(xx, o.y || 0, zz); if (n.z > 0) { g.fillStyle = 'rgba(30,26,30,.7)'; g.beginPath(); g.arc(n.x, n.y, Math.max(.8, n.s * 1.1), 0, 7); g.fill(); } }
      g.restore();
      z = ze;
    }
  }
  const all = cam.quad([[x0, o.y || 0, z0], [x1, o.y || 0, z0], [x1, o.y || 0, z1], [x0, o.y || 0, z1]]);
  texFill(all, TEX.wood, .35, { scale: .5, rot: 90 });
  g.save(); g.globalAlpha = .5; g.fillStyle = pat(TEX.grime, new DOMMatrix().scale(2)); g.fill(all); g.restore();
}

/* ---------- props ---------- */
const SOCKS = [
  { base: '#d9473a', stripe: '#f6efe3', toe: '#f6efe3', pat: 'stripes' },
  { base: '#f2c14e', stripe: '#d9473a', toe: '#d9473a', pat: 'dots' },
  { base: '#4aa7bd', stripe: '#f6efe3', toe: '#2f4f7a', pat: 'stripes' },
  { base: '#8f6cc9', stripe: '#f2c14e', toe: '#f2c14e', pat: 'argyle' },
  { base: '#5cb383', stripe: '#24395e', toe: '#24395e', pat: 'stripes' },
  { base: '#f08a55', stripe: '#fff3e0', toe: '#b54a2e', pat: 'plain' },
  { base: '#efe9df', stripe: '#4aa7bd', toe: '#4aa7bd', pat: 'stripes' },
  { base: '#3d4f86', stripe: '#f2c14e', toe: '#f2c14e', pat: 'dots' },
  { base: '#c9577f', stripe: '#f6efe3', toe: '#f6efe3', pat: 'argyle' },
];
// sock hanging from (x,y) top-of-cuff pivot; s = scale (1 ≈ 100px tall); foot points +x (flip with s<0 via fx)
function sock(x, y, s, ang, st, o = {}) {
  st = st || SOCKS[0];
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s * (o.fx || 1), s);
  const lw = o.lw == null ? 3.2 : o.lw;
  const body = shape([P(-15, 0), P(15, 0), P(16, 58), P(22, 66), P(44, 72), P(52, 82), P(46, 94), P(20, 96), P(-4, 94), P(-16, 84), P(-17, 60)], { wob: 1.2, step: 10, seed: o.seed || 3 });
  g.fillStyle = st.base; g.fill(body);
  g.save(); g.clip(body);
  g.fillStyle = st.stripe;
  if (st.pat === 'stripes') for (let k = 0; k < 4; k++) g.fillRect(-30, 18 + k * 12, 100, 5.5);
  else if (st.pat === 'dots') { for (let yy = 16; yy < 96; yy += 13) for (let xx = -14; xx < 54; xx += 13) { g.beginPath(); g.arc(xx + (yy % 26 ? 6 : 0), yy, 3, 0, 7); g.fill(); } }
  else if (st.pat === 'argyle') { for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(0, 14 + k * 20); g.lineTo(12, 24 + k * 20); g.lineTo(0, 34 + k * 20); g.lineTo(-12, 24 + k * 20); g.closePath(); g.fill(); } }
  g.fillStyle = st.toe;
  g.beginPath(); g.ellipse(46, 84, 13, 16, .2, 0, 7); g.fill();         // toe
  g.beginPath(); g.ellipse(-12, 82, 12, 15, 0, 0, 7); g.fill();         // heel
  texFill(body, TEX.knit, .55, { scale: .35 });
  const gr = g.createLinearGradient(-20, 0, 50, 0); gr.addColorStop(0, 'rgba(255,240,220,.22)'); gr.addColorStop(.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(30,15,40,.3)');
  g.fillStyle = gr; g.fillRect(-30, -10, 100, 120);
  g.restore();
  g.lineWidth = lw; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(body);
  // ribbed cuff
  const cuff = shape([P(-17, -4), P(17, -4), P(16, 13), P(-16, 13)], { wob: .6, step: 8, seed: 5 });
  g.fillStyle = st.stripe === '#f6efe3' || st.pat === 'plain' ? shade(st.base, .85) : st.stripe; g.fill(cuff);
  g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1.2; for (let k = -12; k <= 12; k += 4) { g.beginPath(); g.moveTo(k, -2); g.lineTo(k, 11); g.stroke(); }
  g.lineWidth = lw; g.strokeStyle = INK; g.stroke(cuff);
  g.restore();
}
function clothespin(x, y, s, ang = 0) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s);
  for (const d of [-1, 1]) { const p = shape([P(d * 1, -16), P(d * 6.5, -16), P(d * 5.5, 18), P(d * 1.5, 18)], { wob: .3, step: 6, seed: d + 4 }); paint(p, d < 0 ? '#d8b483' : '#c9a170', { lw: 1.8, tex: TEX.wood, texA: .4, texO: { scale: .2, rot: 90 } }); }
  g.fillStyle = '#9aa0a8'; g.fillRect(-7.5, -3, 15, 4); g.strokeStyle = INK; g.lineWidth = 1.2; g.strokeRect(-7.5, -3, 15, 4);
  g.restore();
}
// washing machine front-loader as 3D box (front face toward -z by default, rotated by yawDeg)
function washer(cam, cx, cz, yawDeg, o = {}) {
  const w = 58, h = 76, d = 60, a = yawDeg * D2R;
  const T = (x, y, z) => { const X = x * Math.cos(a) + z * Math.sin(a), Z = -x * Math.sin(a) + z * Math.cos(a); return [cx + X, y, cz + Z]; };
  const f = [T(-w / 2, 0, -d / 2), T(w / 2, 0, -d / 2), T(w / 2, h, -d / 2), T(-w / 2, h, -d / 2)];
  const top = [T(-w / 2, h, -d / 2), T(w / 2, h, -d / 2), T(w / 2, h, d / 2), T(-w / 2, h, d / 2)];
  const sideR = [T(w / 2, 0, -d / 2), T(w / 2, 0, d / 2), T(w / 2, h, d / 2), T(w / 2, h, -d / 2)];
  const sideL = [T(-w / 2, 0, -d / 2), T(-w / 2, 0, d / 2), T(-w / 2, h, d / 2), T(-w / 2, h, -d / 2)];
  const body = o.col || '#eef0ec';
  // contact shadow on floor
  const fc = cam.p(...T(0, 0, 0)); contactShadow(fc.x, fc.y, fc.s * 60, fc.s * 22, .45);
  const vis = q => { const P0 = cam.p(...q[0]), P1 = cam.p(...q[1]), P2 = cam.p(...q[2]); return (P1.x - P0.x) * (P2.y - P0.y) - (P1.y - P0.y) * (P2.x - P0.x) < 0; };
  for (const [q, k] of [[sideR, .8], [sideL, .8]]) if (!vis(q)) wall3(cam, q, shade(body, k), { tex: TEX.metal, texA: .3, lw: 2.5 });
  wall3(cam, top, shade(body, 1.04), { tex: TEX.metal, texA: .3, lw: 2.5 });
  const fq = wall3(cam, f, body, { tex: TEX.metal, texA: .35, lw: 3 });
  g.save(); g.clip(fq); const c0 = cam.p(...T(0, h * .9, -d / 2)), c1 = cam.p(...T(0, 0, -d / 2));
  g.fillStyle = lingrad(0, c0.y, 0, c1.y, ['rgba(255,255,255,.18)', 'rgba(0,0,0,0)', 'rgba(20,30,40,.25)']); g.fill(fq); g.restore();
  // control panel strip
  wall3(cam, [T(-w / 2 + 4, h - 16, -d / 2 - .5), T(w / 2 - 4, h - 16, -d / 2 - .5), T(w / 2 - 4, h - 4, -d / 2 - .5), T(-w / 2 + 4, h - 4, -d / 2 - .5)], '#c9cfd3', { lw: 1.6 });
  const led = cam.p(...T(w / 2 - 12, h - 10, -d / 2 - 1)); g.fillStyle = o.led || '#5fe39a'; g.beginPath(); g.arc(led.x, led.y, Math.max(1.5, led.s * 2.2), 0, 7); g.fill();
  const coin = cam.p(...T(-w / 2 + 14, h - 10, -d / 2 - 1)); g.fillStyle = '#7c838a'; g.fillRect(coin.x - coin.s * 3, coin.y - coin.s * 3, coin.s * 6, coin.s * 6);
  // porthole door
  const dc = T(0, h * .44, -d / 2 - 1.5), ux = [Math.cos(a), 0, -Math.sin(a)];
  const ring = cam.circ(dc, ux, [0, 1, 0], 23, 36), glass = cam.circ(dc, ux, [0, 1, 0], 17, 36);
  paint(spline(ring), '#d3d8dc', { lw: 3 });
  const gp = spline(glass);
  g.fillStyle = o.glass || '#5a7f96'; g.fill(gp);
  g.save(); g.clip(gp);
  if (o.drum) o.drum(cam, dc, ux);
  const gc = cam.p(...dc);
  g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(gc.x - gc.s * 6, gc.y - gc.s * 7, gc.s * 7, gc.s * 3.5, -.6, 0, 7); g.fill();
  g.restore();
  g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke(gp);
  const hd = cam.p(...T(19, h * .44, -d / 2 - 3)); g.fillStyle = '#9aa2a8'; g.fillRect(hd.x - hd.s * 2, hd.y - hd.s * 6, hd.s * 4, hd.s * 12);
  return { door: dc, ux };
}
// clothes tumbling inside a drum (draw in porthole clip)
function drumClothes(t, k) {
  return (cam, dc, ux) => {
    const c = cam.p(...dc), r = c.s * 17, sp = t * (k % 2 ? 2.6 : -2.1) + k;
    const cols = ['#d9473a', '#f2c14e', '#4aa7bd', '#efe9df', '#8f6cc9'];
    for (let i = 0; i < 6; i++) { const aa = sp + i * 1.05; g.fillStyle = cols[(i + k) % 5]; g.beginPath(); g.ellipse(c.x + Math.cos(aa) * r * .45, c.y + Math.sin(aa) * r * .4 + r * .25, r * .42, r * .22, aa, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(80,140,180,.35)'; g.fillRect(c.x - r, c.y + r * .2 + Math.sin(sp * 2) * r * .05, r * 2, r);
    for (let i = 0; i < 5; i++) { const by = c.y + r * .6 - ((t * 30 + i * 20) % (r * 1.5)); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.2; g.beginPath(); g.arc(c.x + Math.sin(i * 2.3 + t) * r * .5, by, 1.6 + i % 2, 0, 7); g.stroke(); }
  };
}
function lampPost(x, baseY, s, o = {}) {
  const hgt = 520 * s;
  const pole = shape([P(x - 7 * s, baseY), P(x + 7 * s, baseY), P(x + 5 * s, baseY - hgt), P(x - 5 * s, baseY - hgt)], { wob: .8, step: 40 });
  paint(pole, o.col || '#242638', { lw: 3, b: { x, y: baseY - hgt / 2, r: 20 * s }, tex: TEX.metal, texA: .3 });
  paint(shape([P(x - 16 * s, baseY), P(x + 16 * s, baseY), P(x + 12 * s, baseY - 40 * s), P(x - 12 * s, baseY - 40 * s)], { wob: .6, step: 12 }), o.col || '#242638', { lw: 3 });
  const hx = x, hy = baseY - hgt;
  paint(shape([P(hx - 6 * s, hy), P(hx + 6 * s, hy), P(hx + 4 * s, hy - 26 * s), P(hx - 4 * s, hy - 26 * s)], { wob: .3, step: 10 }), o.col || '#242638', { lw: 2.5 });
  const lamp = shape([P(hx - 22 * s, hy - 26 * s), P(hx + 22 * s, hy - 26 * s), P(hx + 16 * s, hy - 70 * s), P(hx - 16 * s, hy - 70 * s)], { wob: .4, step: 12 });
  paint(lamp, '#ffe2a6', { lw: 3 });
  g.save(); g.clip(lamp); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(hx - 10 * s, hy - 70 * s, 6 * s, 44 * s); g.restore();
  paint(shape([P(hx - 30 * s, hy - 70 * s), P(hx + 30 * s, hy - 70 * s), P(hx, hy - 92 * s)], { wob: .3, step: 10 }), o.col || '#242638', { lw: 3 });
  if (o.glow !== false) { glow(hx, hy - 48 * s, 150 * s, '255,200,120', .35); glow(hx, hy - 48 * s, 40 * s, '255,236,190', .6); }
  return { x: hx, y: hy - 48 * s };
}
// rain streaks at a given depth band
function rain(t, n, seed, o = {}) {
  const R = rng(seed), sp = o.speed || 1900, L = o.len || 60, wdt = o.w || 1.6, ang = o.ang || .12;
  g.save(); g.strokeStyle = o.col || 'rgba(200,215,255,.35)'; g.lineWidth = wdt; g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const x0 = (o.x0 || -200) + R() * ((o.w0 || W + 400)), ph = R() * 4000;
    const y = ((ph + t * sp) % (H + 400)) - 200, x = x0 - y * ang;
    g.moveTo(x, y); g.lineTo(x - L * ang, y + L);
  }
  g.stroke(); g.restore();
}
function splashes(t, n, seed, y0, y1, o = {}) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = R() * W, y = lerp(y0, y1, R()), per = .5 + R() * .7, ph = ((t + R() * 5) % per) / per;
    if (ph > .35) continue;
    const k = ph / .35, r = (2 + 10 * k) * (.5 + (y - y0) / (y1 - y0) * (o.k || 1));
    g.strokeStyle = `rgba(210,220,255,${.45 * (1 - k)})`; g.lineWidth = 1.4; g.beginPath(); g.ellipse(x, y, r, r * .3, 0, 0, 7); g.stroke();
  }
}
// "SPIN CYCLE" marquee sign with bulbs (restrained glow)
function signBoard(x, y, w, h, t, o = {}) {
  const board = shape([P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)], { wob: 1.2, step: 30, seed: 3 });
  paint(board, '#2f6e5b', { lw: 4, tex: TEX.wood, texA: .35, texO: { scale: .6 }, b: { x: x + w / 2, y: y + h / 2, r: w / 2 } });
  const inner = shape([P(x + 14, y + 14), P(x + w - 14, y + 14), P(x + w - 14, y + h - 14), P(x + 14, y + h - 14)], { wob: .8, step: 30 });
  g.lineWidth = 3; g.strokeStyle = '#e9c46a'; g.stroke(inner);
  g.save(); g.font = `900 ${h * .44}px Inter`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(o.text || 'SPIN CYCLE', x + w / 2 + 3, y + h / 2 + 4);
  g.fillStyle = '#ffe7b0'; g.fillText(o.text || 'SPIN CYCLE', x + w / 2, y + h / 2 + 1);
  g.lineWidth = 2; g.strokeStyle = '#9a6b2c'; g.strokeText(o.text || 'SPIN CYCLE', x + w / 2, y + h / 2 + 1);
  g.restore();
  const nb = Math.round(w / 34);
  for (let i = 0; i <= nb; i++) for (const yy of [y - 2, y + h + 2]) {
    const bx = x + i * w / nb, on = o.chase ? ((i + Math.floor(t * 6)) % 3 !== 0) : true;
    glow(bx, yy, 16, '255,210,130', on ? .35 : .08);
    g.fillStyle = on ? '#fff2cf' : '#9b8a6a'; g.beginPath(); g.arc(bx, yy, 4.5, 0, 7); g.fill();
  }
}
function pottedPlant(x, y, s, seed = 1) {
  const R = rng(seed);
  contactShadow(x, y + 4 * s, 46 * s, 12 * s, .5);
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (R() - .5) * 2.2, L = (60 + R() * 60) * s;
    const tip = { x: x + Math.cos(a) * L, y: y - 60 * s + Math.sin(a) * L * .9 };
    const mid = { x: lerp(x, tip.x, .5) + (R() - .5) * 20 * s, y: lerp(y - 60 * s, tip.y, .5) };
    const leaf = spline([{ x, y: y - 56 * s }, { x: mid.x - 10 * s, y: mid.y }, tip, { x: mid.x + 10 * s, y: mid.y + 4 * s }]);
    paint(leaf, R() < .5 ? '#3f7d4e' : '#4f9460', { lw: 2.4 });
    brush([{ x, y: y - 56 * s }, mid, tip], 1.6 * s, 'rgba(20,50,25,.6)');
  }
  const pot = shape([P(x - 34 * s, y - 64 * s), P(x + 34 * s, y - 64 * s), P(x + 26 * s, y), P(x - 26 * s, y)], { wob: 1, step: 14 });
  paint(pot, '#b8613e', { lw: 3, b: { x, y: y - 30 * s, r: 40 * s }, tex: TEX.concrete, texA: .5 });
  brush([P(x - 34 * s, y - 54 * s), P(x + 34 * s, y - 54 * s)], 3 * s, 'rgba(0,0,0,.25)', { min: 1, raw: true });
}
function poster(x, y, w, h, ang, draw, col = '#f3ead6') {
  g.save(); g.translate(x, y); g.rotate(ang);
  contactShadow(4, h / 2 + 6, w * .6, 10, .25);
  const p = shape([P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2)], { wob: 1, step: 20 });
  paint(p, col, { lw: 2.5, tex: TEX.paper, texA: .6 });
  draw && draw(w, h);
  for (const [px, py] of [[-w / 2 + 8, -h / 2 + 8], [w / 2 - 8, -h / 2 + 8]]) { g.fillStyle = '#d9473a'; g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill(); }
  g.restore();
}
function basket(x, y, s, o = {}) {
  contactShadow(x, y + 3 * s, 80 * s, 16 * s, .45);
  const b = shape([P(x - 70 * s, y - 70 * s), P(x + 70 * s, y - 70 * s), P(x + 58 * s, y), P(x - 58 * s, y)], { wob: 1, step: 16, seed: 3 });
  if (o.contents) o.contents();
  paint(b, '#c99a5b', { lw: 3, b: { x, y: y - 35 * s, r: 70 * s }, after() {
    for (let k = 0; k < 7; k++) brush([P(x - 72 * s, y - 62 * s + k * 10 * s), P(x + 72 * s, y - 62 * s + k * 10 * s)], 3 * s, 'rgba(90,55,20,.45)', { min: 1, raw: true });
    for (let k = -6; k <= 6; k++) brush([P(x + k * 11 * s, y - 72 * s), P(x + k * 9.5 * s, y)], 2 * s, 'rgba(255,230,180,.25)', { min: 1, raw: true });
  } });
  const rim = shape([P(x - 74 * s, y - 78 * s), P(x + 74 * s, y - 78 * s), P(x + 72 * s, y - 66 * s), P(x - 72 * s, y - 66 * s)], { wob: .6, step: 14 });
  paint(rim, '#b48448', { lw: 3 });
}
function bell(x, y, s, ring) {
  const sw = Math.sin(ring * 34) * .2 * Math.max(0, 1 - ring) ;
  contactShadow(x, y + 4 * s, 44 * s, 14 * s, .45);
  paint(ellPath(x, y, 40 * s, 12 * s, { irr: .01 }), '#6e4a2a', { lw: 3, tex: TEX.wood, texA: .4 });
  g.save(); g.translate(x, y - 6 * s); g.rotate(sw);
  const dome = spline([P(-34 * s, 0), P(-30 * s, -22 * s), P(-14 * s, -36 * s), P(0, -39 * s), P(14 * s, -36 * s), P(30 * s, -22 * s), P(34 * s, 0)], false); dome.closePath();
  paint(dome, '#e3b54a', { lw: 3, b: { x: 0, y: -20 * s, r: 36 * s } });
  g.fillStyle = 'rgba(255,255,240,.7)'; g.beginPath(); g.ellipse(-12 * s, -24 * s, 7 * s, 4 * s, -.6, 0, 7); g.fill();
  paint(ellPath(0, -42 * s, 7 * s, 6 * s, { n: 10 }), '#c9993a', { lw: 2.5 });
  g.restore();
}
