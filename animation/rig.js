/* =========================================================================
   Character rig: spherical head model (true 3/4, profile, back and overhead
   views), IK limbs, walk cycle, expressions, blinking, secondary motion.
   Units: s = head radius in px.
   ========================================================================= */
'use strict';
const CHARS = {
  priya: {
    kind: 'priya', seed: 3,
    skin: '#f9efe2', skinSh: 'rgba(170,96,80,0.22)',
    hair: '#5a321d', hairDk: '#3a1e10', hairHi: 'rgba(196,128,82,0.55)',
    shirt: '#2e958f', shirtDk: '#1f6d69', apron: '#3b4a55', apronDk: '#28343c',
    pants: '#36435e', pantsDk: '#252f45', shoe: '#efe9df', shoeDk: '#a54a3a',
    blush: 'rgba(236,120,110,0.20)', lid: .80,
  },
  old: {
    kind: 'old', seed: 11,
    skin: '#f6ece0', skinSh: 'rgba(160,96,80,0.24)',
    hair: '#d8d3cc', hairDk: '#9d968d', hairHi: 'rgba(255,255,255,0.5)',
    cap: '#5b616b', capDk: '#41464e', shirt: '#ece2c8', card: '#33466d', cardDk: '#223150',
    pants: '#6b655a', pantsDk: '#4b463e', shoe: '#5a3826', shoeDk: '#3a2216',
    blush: 'rgba(230,120,110,0.16)', lid: .74,
  },
};

/* ---------- head sphere projection ---------- */
function headProj(H, phi, e, R = 1) {
  const a = phi + H.yaw;
  const x3 = R * Math.cos(e) * Math.sin(a), y3 = R * Math.sin(e), z3 = R * Math.cos(e) * Math.cos(a);
  const yy = y3 * H.cc - z3 * H.sc, zz = y3 * H.sc + z3 * H.cc;
  return { x: H.x + H.r * x3, y: H.y - H.r * yy, z: zz, f: Math.cos(a) };
}
// visible-cap polygon above a hairline e(phi) on the head sphere
function capPoly(H, eFn, Rl = 1.03, Rarc = 1.08, N = 96) {
  const S = [];
  for (let i = 0; i < N; i++) { const phi = -Math.PI + i / N * Math.PI * 2; S.push({ phi, ...headProj(H, phi, eFn(phi), Rl) }); }
  const vis = S.map(p => p.z >= 0);
  if (vis.every(v => v)) return S;                          // whole hairline visible (overhead)
  if (vis.every(v => !v)) return ellPts(H.x, H.y, H.r * Rarc, H.r * Rarc, { n: 40, irr: 0 }); // fully covered
  let st = 0; for (let i = 0; i < N; i++) if (!vis[i] && vis[(i + 1) % N]) { st = (i + 1) % N; break; }
  const out = [];
  const cross = (a, b) => { const k = a.z / (a.z - b.z); return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }; };
  out.push(cross(S[(st - 1 + N) % N], S[st]));
  let i = st, guard = 0;
  while (vis[i % N] && guard++ < N) { out.push(S[i % N]); i++; }
  out.push(cross(S[(i - 1) % N], S[i % N]));
  // close along the silhouette, over the crown
  const a0 = Math.atan2(out[out.length - 1].y - H.y, out[out.length - 1].x - H.x), a1 = Math.atan2(out[0].y - H.y, out[0].x - H.x);
  const top = -Math.PI / 2;
  const norm = a => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  let dCW = norm(a1 - a0);                 // increasing angle
  const passesTopCW = norm(top - a0) <= dCW;
  const sweep = passesTopCW ? dCW : dCW - 2 * Math.PI;
  const steps = 20;
  for (let k = 1; k < steps; k++) { const a = a0 + sweep * k / steps; out.push({ x: H.x + Math.cos(a) * H.r * Rarc, y: H.y + Math.sin(a) * H.r * Rarc }); }
  return out;
}
function knots(ks) { // piecewise smooth function of |phi|
  return phi => { const a = Math.abs(phi); for (let i = 1; i < ks.length; i++) if (a <= ks[i][0]) { const u = smooth((a - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])); return lerp(ks[i - 1][1], ks[i][1], u); } return ks[ks.length - 1][1]; };
}
const PRIYA_HAIRLINE = (() => { const base = knots([[0, .46], [.7, .36], [1.2, .16], [1.62, .14], [2.3, -.3], [Math.PI, -.56]]); return phi => base(phi) + (Math.abs(phi) < 1.1 ? .07 * Math.sin(phi * 2.6 + .9) * (1 - Math.abs(phi) / 1.1) : 0); })();
const OLD_HAIRLINE = knots([[0, .34], [1.0, .30], [1.3, .14], [1.75, .1], [2.4, -.26], [Math.PI, -.34]]);
const OLD_CAPLINE = knots([[0, .30], [1.0, .25], [1.6, .16], [2.4, .06], [Math.PI, .02]]);

/* ---------- blinking ---------- */
function blinkAt(t, seed) {
  // irregular blinks ~ every 2.2–4.5 s, 0.16 s long
  let acc = .6 + hash2(seed, 0, 1) * 1.5, k = 0;
  while (acc < t - .3 && k < 60) { acc += 2.2 + hash2(seed, ++k, 1) * 2.3; }
  const d = t - acc; if (d < 0 || d > .17) return 0;
  return Math.sin(d / .17 * Math.PI);
}

/* ---------- 2-bone IK ---------- */
function ik2(a, tgt, l1, l2, bend, lat = 1) {
  let dx = tgt.x - a.x, dy = tgt.y - a.y, d = len(dx, dy);
  const maxd = (l1 + l2) * .999; if (d > maxd) { dx *= maxd / d; dy *= maxd / d; d = maxd; }
  const c = { x: a.x + dx, y: a.y + dy };
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d || 1), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const ux = dx / (d || 1), uy = dy / (d || 1);
  let px = -uy, py = ux; if (px * bend.x + py * bend.y < 0) { px = -px; py = -py; }
  const hh = h * lat;
  return { m: { x: a.x + ux * x + px * hh, y: a.y + uy * x + py * hh }, e: c };
}
const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k });

/* ---------- build skeleton ---------- */
function buildRig(C, Pz, t) {
  const p = Object.assign({ by: 0, hy: null, lean: 0, crouch: 0, tilt: 0, ce: .12, walk: null, stride: .55, breath: 1 }, Pz);
  const s = p.s, seed = C.seed;
  const sb = Math.sin(p.by), cb = Math.cos(p.by), lat = Math.abs(sb);
  const fwd = { x: sb, y: cb * .2 };                      // screen direction of "forward"
  const legL = 2.3 * s, torso = 1.95 * s;
  // walk cycle
  let bob = 0, sway = 0, ph = p.walk;
  if (ph != null) { bob = -(1 - Math.abs(Math.sin(ph))) * .1 * s + .05 * s; sway = Math.sin(ph) * .04 * s * (1 - lat); }
  const breath = Math.sin(t * 1.7 + seed) * .018 * s * p.breath;
  const hip = { x: p.x + sway, y: p.y - legL * (1 - p.crouch * .22) + bob + p.crouch * .1 * s };
  const lean = p.lean + (ph != null ? .05 * sb : 0) + n1(t * .35, seed) * .012;
  const up = rot({ x: 0, y: -1 }, lean);
  const chest = add(hip, up, torso - breath * .5);
  const neck = add(chest, up, .1 * s);
  const hyaw = p.hy == null ? p.by : p.hy;
  const tilt = p.tilt + n1(t * .5, seed + 4) * .03 + (ph != null ? Math.sin(ph * 2 - .7) * .02 : 0);
  const headC = add(add(neck, rot({ x: 0, y: -1 }, lean + tilt), 1.02 * s), p.headOff || { x: 0, y: 0 });
  // shoulders / hips on a rotating body cylinder
  const hw = .7 * s, hipW = .46 * s;
  const sh = [-1, 1].map(d => { const a = d * Math.PI / 2 + p.by; return { d, x: Math.sin(a), z: Math.cos(a) }; });
  // sh[0] = anatomical right (screen-left at by=0)
  const shoulders = sh.map(o => ({ ...add(chest, rot({ x: o.x * hw * (1 - .18 * lat), y: .2 * s + o.z * -.04 * s }, lean)), z: o.z, d: o.d }));
  const hips = sh.map(o => ({ ...add(hip, rot({ x: o.x * hipW, y: 0 }, lean * .4)), z: o.z, d: o.d }));
  // legs
  const legs = hips.map((hp, i) => {
    let foot;
    const key = i === 0 ? 'fA' : 'fB';
    if (p[key]) foot = p[key];
    else if (ph != null) {
      const q = ph + (i === 0 ? 0 : Math.PI);
      const st = Math.sin(q) * p.stride * s, lift = Math.max(0, Math.cos(q)) * .32 * s;
      foot = { x: hp.x * .55 + p.x * .45 + fwd.x * st + (hp.x - hip.x) * .2, y: p.y + fwd.y * st * 1.6 - lift };
    } else foot = { x: p.x + (hp.x - hip.x) * 1.05 + (p.stance || 0) * (i ? 1 : -1) * s, y: p.y + (i === 0 ? 1 : -1) * cb * .03 * s };
    const r = ik2(hp, foot, 1.17 * s, 1.13 * s, fwd.x || fwd.y ? fwd : { x: 0, y: 1 }, Math.max(.22, lat));
    return { hip: hp, knee: r.m, ankle: r.e, z: hp.z, d: hp.d };
  });
  // arms
  const arms = shoulders.map((so, i) => {
    const key = i === 0 ? 'hA' : 'hB';
    let hand = p[key];
    const out = { x: (so.x - chest.x) >= 0 ? 1 : -1, y: 0 };
    if (!hand) {
      const sw = ph != null ? -Math.sin(ph + (i === 0 ? 0 : Math.PI)) * .45 * s : n1(t * .4, seed + i) * .04 * s;
      hand = { x: so.x + out.x * .2 * s * (1 - lat) + fwd.x * (sw + .22 * s), y: so.y + 1.78 * s + fwd.y * sw - Math.abs(sw) * .12 };
    }
    const back = { x: -fwd.x, y: .3 };
    const bend = p[i === 0 ? 'eA' : 'eB'] || { x: out.x * (1 - lat) + back.x * lat * 1.2, y: (1 - lat) * .3 + .2 };
    const r = ik2(so, hand, 1.05 * s, .98 * s, bend, Math.max(.4, lat * .9 + .3));
    return { sh: so, el: r.m, wr: r.e, z: so.z, d: so.d, pose: p[i === 0 ? 'gA' : 'gB'] || 'rest', prop: p[i === 0 ? 'propA' : 'propB'] };
  });
  const head = { x: headC.x, y: headC.y, r: s, yaw: hyaw, cc: Math.cos(p.ce), sc: Math.sin(p.ce), tilt: lean + tilt };
  return { p, s, hip, chest, neck, head, shoulders, hips, legs, arms, lean, lat, sb, cb, fwd, t };
}

/* ---------- body parts ---------- */
function drawLeg(C, R, L) {
  const s = R.s, far = L.z < -.05 && R.lat > .25;
  const pc = far ? C.pantsDk : C.pants;
  const path = tube([L.hip, L.knee, L.ankle], [.34 * s, .28 * s, .24 * s], { seed: L.d + 5 });
  paint(path, pc, { b: { x: L.knee.x, y: L.knee.y, r: 1.2 * s }, shadeK: .6, tex: TEX.fabric, texA: .55, texO: { scale: s / 70 }, lw: s * .05 });
  // knee fold & crease
  const kd = { x: L.knee.x - L.hip.x, y: L.knee.y - L.hip.y };
  const bendAmt = 1 - clamp((len(L.ankle.x - L.hip.x, L.ankle.y - L.hip.y)) / (2.3 * s));
  if (bendAmt > .02) brush([add(L.knee, { x: -.12 * s, y: -.05 * s }), add(L.knee, { x: .02 * s, y: .06 * s }), add(L.knee, { x: .14 * s, y: .02 * s })], s * .045, 'rgba(20,14,30,.45)');
  brush([add(L.hip, { x: R.fwd.x * .05 * s, y: .3 * s }), add(L.knee, { x: R.fwd.x * .06 * s, y: -.2 * s })], s * .03, 'rgba(255,255,255,.12)');
  // hem
  const dir = norm2({ x: L.ankle.x - L.knee.x, y: L.ankle.y - L.knee.y });
  brush([add(L.ankle, { x: -dir.y * .25 * s, y: dir.x * .25 * s - .02 * s }), add(L.ankle, { x: dir.y * .25 * s, y: -dir.x * .25 * s - .02 * s })], s * .05, 'rgba(15,10,25,.4)');
  // shoe
  const fx = R.sb, lat = R.lat;
  const sl = lerp(.42, .66, lat) * s, shh = .26 * s;
  const cx = L.ankle.x + fx * sl * .38, cy = L.ankle.y + .12 * s;
  const shoePts = [];
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2; let x = Math.cos(a), y = Math.sin(a);
    if (y < 0) y *= 1.0; else y *= .55;
    const toe = fx >= 0 ? clamp(x) : clamp(-x);
    shoePts.push({ x: cx + x * sl * .55, y: cy + y * shh * .7 - toe * .05 * s * lat });
  }
  const sp = spline(wobble(shoePts, s * .012, L.d + 3, .05));
  paint(sp, far ? shade(C.shoe, .82) : C.shoe, { b: { x: cx, y: cy, r: sl }, lw: s * .05 });
  brush([{ x: cx - sl * .52, y: cy + shh * .22 }, { x: cx, y: cy + shh * .3 }, { x: cx + sl * .52, y: cy + shh * .22 }], s * .07, C.shoeDk, { min: .5 });
  if (C.kind === 'old') { glow(cx - fx * sl * .1, cy - shh * .2, sl * .3, '255,240,220', .18); brush([{ x: cx - .08 * s, y: cy - .1 * s }, { x: cx + .08 * s, y: cy - .08 * s }], s * .025, 'rgba(255,230,200,.4)'); }
  else { brush([{ x: cx - fx * .1 * s, y: cy - .1 * s }, { x: cx + fx * .08 * s, y: cy - .12 * s }], s * .03, '#c9c0b4'); }
}
function norm2(v) { const l = len(v.x, v.y) || 1; return { x: v.x / l, y: v.y / l }; }
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = n >> 8 & 255, b = n & 255;
  if (k < 1) { r *= k; gg *= k; b *= k * 1.04; } else { r += (255 - r) * (k - 1); gg += (255 - gg) * (k - 1); b += (255 - b) * (k - 1); }
  return `rgb(${r | 0},${gg | 0},${Math.min(255, b) | 0})`;
}

function drawHand(C, R, A, far) {
  const s = R.s, w = A.wr, dir = norm2({ x: A.wr.x - A.el.x, y: A.wr.y - A.el.y });
  const ang = Math.atan2(dir.y, dir.x);
  // thumb side: towards body front
  const flip = (A.d * (R.cb >= 0 ? 1 : -1) * (dir.y >= 0 ? 1 : -1)) > 0 ? 1 : -1;
  g.save(); g.translate(w.x, w.y); g.rotate(ang); g.scale(s * 1.05, s * 1.05 * flip);
  const sk = far ? shade(C.skin, .88) : C.skin;
  const pose = A.pose;
  let palm;
  if (pose === 'fist' || pose === 'grip') palm = ellPath(.2, 0, .22, .19, { seed: 4, irr: .06, n: 16 });
  else if (pose === 'pinch') palm = shape([P(-.02, -.12), P(.26, -.16), P(.42, -.06), P(.44, .05), P(.3, .15), P(0, .13)], { wob: .01, step: .08, seed: 5 });
  else if (pose === 'rest') palm = shape([P(-.02, -.13), P(.26, -.16), P(.44, -.1), P(.5, .02), P(.42, .14), P(.24, .16), P(.04, .13)], { wob: .012, step: .08, seed: 7 });
  else palm = shape([P(-.02, -.13), P(.28, -.17), P(.52, -.12), P(.6, -.02), P(.58, .1), P(.42, .17), P(.1, .15), P(-.02, .12)], { wob: .012, step: .08, seed: 6 });
  g.fillStyle = sk; g.fill(palm);
  g.fillStyle = 'rgba(190,110,90,.16)'; g.save(); g.clip(palm); g.fillRect(-.2, .03, 1, .4); g.restore();
  g.lineWidth = .05; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke(palm);
  // thumb
  const th = pose === 'fist' || pose === 'grip' ? shape([P(.12, -.12), P(.3, -.2), P(.38, -.12), P(.26, -.05)], { wob: .01, step: .06 })
    : pose === 'pinch' ? shape([P(.1, -.12), P(.36, -.26), P(.5, -.2), P(.42, -.12), P(.24, -.06)], { wob: .01, step: .06 })
    : shape([P(.08, -.12), P(.26, -.3), P(.36, -.3), P(.34, -.2), P(.22, -.06)], { wob: .01, step: .06 });
  g.fillStyle = sk; g.fill(th); g.lineWidth = .045; g.stroke(th);
  g.lineCap = 'round'; g.lineWidth = .03; g.strokeStyle = 'rgba(42,26,20,.75)';
  if (pose === 'rest') { for (const y of [-.04, .05]) { g.beginPath(); g.arc(.42, y, .045, -.9, 1.4); g.stroke(); } }
  if (pose === 'open' || pose === 'wave') { for (const y of [-.05, .04]) { g.beginPath(); g.moveTo(.42, y); g.quadraticCurveTo(.52, y + .01, .58, y + .005); g.stroke(); } }
  if (pose === 'fist' || pose === 'grip') { for (const y of [-.06, .02, .1]) { g.beginPath(); g.arc(.34, y, .05, -1.2, 1.2); g.stroke(); } }
  if (pose === 'pinch') { g.beginPath(); g.moveTo(.3, .02); g.quadraticCurveTo(.4, .0, .43, -.04); g.stroke(); }
  g.restore();
}

function drawArm(C, R, A) {
  const s = R.s, far = A.z < -.15 && R.lat > .2;
  const sl = C.kind === 'old' ? (far ? C.cardDk : C.card) : (far ? C.shirtDk : C.shirt);
  if (C.kind === 'priya') {
    // skin arm under short sleeve
    const arm = tube([mix2(A.sh, A.el, .3), A.el, A.wr], [.13 * s, .125 * s, .1 * s], { seed: A.d });
    paint(arm, far ? shade(C.skin, .9) : C.skin, { b: { x: A.el.x, y: A.el.y, r: s }, shadeK: .45, lw: s * .045 });
    const sm = mix2(A.sh, A.el, .52);
    const sleeve = tube([add(A.sh, { x: 0, y: -.04 * s }), sm], [.21 * s, .185 * s], { seed: A.d + 2 });
    paint(sleeve, sl, { b: { x: A.sh.x, y: A.sh.y, r: s * .6 }, tex: TEX.fabric, texA: .45, texO: { scale: s / 80 }, lw: s * .05 });
    brush([add(sm, rot({ x: -.2 * s, y: -.02 * s }, Math.atan2(A.el.y - A.sh.y, A.el.x - A.sh.x) - Math.PI / 2)), add(sm, rot({ x: .2 * s, y: -.02 * s }, Math.atan2(A.el.y - A.sh.y, A.el.x - A.sh.x) - Math.PI / 2))], s * .04, 'rgba(10,30,30,.4)');
  } else {
    const arm = tube([A.sh, A.el, A.wr], [.22 * s, .19 * s, .17 * s], { seed: A.d + 9 });
    paint(arm, sl, { b: { x: A.el.x, y: A.el.y, r: 1.1 * s }, shadeK: .6, tex: TEX.knit, texA: .5, texO: { scale: s / 90 }, lw: s * .05 });
    // ribbed cuff
    const d = norm2({ x: A.wr.x - A.el.x, y: A.wr.y - A.el.y }), n = { x: -d.y, y: d.x };
    const c0 = add(A.wr, d, -.2 * s);
    const cuff = poly([add(c0, n, .2 * s), add(c0, n, -.2 * s), add(add(A.wr, n, -.19 * s), d, -.02 * s), add(add(A.wr, n, .19 * s), d, -.02 * s)]);
    paint(cuff, far ? shade(C.cardDk, .9) : C.cardDk, { lw: s * .04 });
    for (let k = -3; k <= 3; k++) brush([add(c0, n, k * .05 * s), add(A.wr, n, k * .05 * s)], s * .018, 'rgba(255,255,255,.12)', { raw: true, min: 1 });
  }
  // elbow crease when bent
  const a1 = Math.atan2(A.el.y - A.sh.y, A.el.x - A.sh.x), a2 = Math.atan2(A.wr.y - A.el.y, A.wr.x - A.el.x);
  const bend = Math.abs(((a2 - a1 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
  if (bend > .45) {
    const inner = norm2(add({ x: Math.cos(a2), y: Math.sin(a2) }, { x: -Math.cos(a1), y: -Math.sin(a1) }));
    const c = add(A.el, inner, .12 * s);
    brush([add(c, { x: -inner.y * .1 * s, y: inner.x * .1 * s }), add(c, inner, .03 * s), add(c, { x: inner.y * .1 * s, y: -inner.x * .1 * s })], s * .04, 'rgba(20,12,30,.45)');
  } else {
    const m = mix2(A.sh, A.el, .6), n = { x: -Math.sin(a1), y: Math.cos(a1) };
    brush([add(m, n, -.1 * s), add(add(m, n, .02 * s), { x: Math.cos(a1), y: Math.sin(a1) }, .1 * s)], s * .03, 'rgba(20,12,30,.28)');
  }
  if (A.prop) A.prop(A, R);
  drawHand(C, R, A, far);
}

function drawTorso(C, R) {
  const s = R.s, p = R.p, lat = R.lat, sb = R.sb, back = R.cb < -.2;
  const wF = 1 - .32 * lat;
  const hw = .74 * s * wF, waist = .62 * s * wF, hipw = .66 * s * wF;
  const T = (x, y) => add(R.hip, rot({ x, y }, R.lean));
  const tl = 1.95 * s;
  const belly = C.kind === 'old' ? .1 * s : .04 * s;
  const pts = [
    T(-hw * .45, -tl - .04 * s), T(-hw * .86, -tl + .12 * s), T(-hw * 1.0, -tl + .4 * s),
    T(-waist - (sb < 0 ? belly : 0) * lat, -tl * .5), T(-hipw, -.05 * s), T(-hipw * .9, .16 * s),
    T(hipw * .9, .16 * s), T(hipw, -.05 * s), T(waist + (sb > 0 ? belly : 0) * lat, -tl * .5),
    T(hw * 1.0, -tl + .4 * s), T(hw * .86, -tl + .12 * s), T(hw * .45, -tl - .04 * s), T(0, -tl - .08 * s),
  ];
  const body = shape(pts, { wob: s * .012, step: s * .25, seed: C.seed });
  const cx = R.hip.x, cy = R.hip.y - tl * .5;
  const ctr = sb * hw * .55;                       // front centre line shift
  if (C.kind === 'priya') {
    paint(body, C.shirt, { b: { x: cx, y: cy, r: 1.3 * s }, tex: TEX.fabric, texA: .5, texO: { scale: s / 80 }, lw: s * .055,
      after() {
        // apron
        if (!back) {
          const ap = shape([T(ctr - hw * .62, -tl * .62), T(ctr + hw * .62, -tl * .62), T(ctr + hipw * 1.02, .2 * s), T(ctr - hipw * 1.02, .2 * s)].map(q => ({ x: q.x, y: q.y })), { wob: s * .01, step: s * .3, seed: 4 });
          paint(ap, C.apron, { b: { x: cx, y: cy, r: 1.2 * s }, tex: TEX.fabric, texA: .6, texO: { scale: s / 60 }, lw: s * .045 });
          // strap to neck
          brush([T(ctr - hw * .5, -tl * .62), T(ctr - hw * .36, -tl + .02 * s)], s * .1, C.apronDk, { min: 1, raw: true });
          brush([T(ctr + hw * .5, -tl * .62), T(ctr + hw * .36, -tl + .02 * s)], s * .1, C.apronDk, { min: 1, raw: true });
          // pocket + name tag
          const pk = shape([T(ctr - hw * .42, -tl * .3), T(ctr + hw * .42, -tl * .3), T(ctr + hw * .4, -tl * .08), T(ctr - hw * .4, -tl * .08)], { wob: s * .008, step: s * .2 });
          paint(pk, C.apronDk, { lw: s * .03 });
          g.setLineDash([s * .05, s * .04]); g.lineWidth = s * .018; g.strokeStyle = 'rgba(255,255,255,.35)'; g.stroke(pk); g.setLineDash([]);
          const tg = T(ctr + hw * .1, -tl * .5);
          g.save(); g.translate(tg.x, tg.y); g.rotate(R.lean - .04); g.scale(wF, 1);
          const tag = shape([P(-.28 * s, -.11 * s), P(.28 * s, -.11 * s), P(.28 * s, .11 * s), P(-.28 * s, .11 * s)], { wob: s * .004, step: s * .1 });
          paint(tag, '#f5f1e8', { lw: s * .025 });
          g.fillStyle = INK; g.font = `800 ${.13 * s}px Inter`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PRIYA', 0, .01 * s);
          g.restore();
          // folds
          brush([T(ctr - hw * .3, -tl * .05), T(ctr - hw * .2, .12 * s)], s * .035, 'rgba(0,0,0,.25)');
          brush([T(ctr + hw * .35, -tl * .12), T(ctr + hw * .42, .14 * s)], s * .03, 'rgba(0,0,0,.22)');
        } else {
          // apron straps crossing on the back + bow
          brush([T(-hw * .7, -tl + .1 * s), T(hw * .5, -tl * .2)], s * .11, C.apronDk, { min: 1, raw: true });
          brush([T(hw * .7, -tl + .1 * s), T(-hw * .5, -tl * .2)], s * .11, C.apronDk, { min: 1, raw: true });
          brush([T(-hipw, -tl * .16), T(hipw, -tl * .16)], s * .14, C.apron, { min: 1, raw: true });
          const b = T(0, -tl * .16);
          paint(ellPath(b.x - .16 * s, b.y, .16 * s, .1 * s, { seed: 2, irr: .1 }), C.apron, { lw: s * .03 });
          paint(ellPath(b.x + .16 * s, b.y, .16 * s, .1 * s, { seed: 3, irr: .1 }), C.apron, { lw: s * .03 });
          brush([b, add(b, { x: -.08 * s, y: .38 * s })], s * .08, C.apronDk); brush([b, add(b, { x: .1 * s, y: .36 * s })], s * .08, C.apronDk);
          brush([T(0, -tl + .1 * s), T(.02 * s, -tl * .3)], s * .04, 'rgba(0,0,0,.18)');
        }
        // armpit folds
        brush([T(-hw * .8, -tl + .45 * s), T(-hw * .55, -tl + .6 * s)], s * .03, 'rgba(0,30,30,.35)');
        brush([T(hw * .8, -tl + .45 * s), T(hw * .55, -tl + .62 * s)], s * .03, 'rgba(0,30,30,.35)');
      }
    });
    if (!back) { // polo collar
      const n0 = T(ctr * .6, -tl - .02 * s);
      for (const d of [-1, 1]) {
        const c = shape([add(n0, { x: d * .04 * s, y: -.06 * s }), add(n0, { x: d * .36 * s * wF, y: -.08 * s }), add(n0, { x: d * .26 * s * wF, y: .2 * s }), add(n0, { x: d * .02 * s, y: .14 * s })], { wob: s * .006, step: s * .08, seed: d + 9 });
        paint(c, shade(C.shirt, 1.12), { lw: s * .035 });
      }
      brush([add(n0, { x: 0, y: .14 * s }), add(n0, { x: 0, y: .5 * s })], s * .03, 'rgba(0,30,30,.4)');
    }
  } else {
    paint(body, C.card, { b: { x: cx, y: cy, r: 1.3 * s }, tex: TEX.knit, texA: .55, texO: { scale: s / 90 }, lw: s * .055,
      after() {
        if (!back) {
          // V-neck with shirt
          const n0 = T(ctr, -tl - .06 * s);
          const v = shape([add(n0, { x: -.32 * s * wF, y: -.04 * s }), add(n0, { x: .32 * s * wF, y: -.04 * s }), add(n0, { x: .02 * s, y: .78 * s })], { wob: s * .006, step: s * .1 });
          paint(v, C.shirt, { tex: TEX.fabric, texA: .4, lw: s * .035 });
          for (const d of [-1, 1]) {
            const c = shape([add(n0, { x: d * .02 * s, y: .05 * s }), add(n0, { x: d * .3 * s * wF, y: -.04 * s }), add(n0, { x: d * .22 * s * wF, y: .26 * s })], { wob: s * .004, step: s * .06, seed: d + 3 });
            paint(c, shade(C.shirt, 1.05), { lw: s * .03 });
          }
          // placket, buttons, pockets
          brush([add(n0, { x: .02 * s, y: .78 * s }), T(ctr + .03 * s, .16 * s)], s * .05, 'rgba(10,15,35,.5)', { min: 1, raw: true });
          for (let k = 0; k < 4; k++) { const b = T(ctr + .1 * s * (sb >= 0 ? 1 : -1) * .4 + .04 * s, -tl * .55 + k * .3 * s); paint(ellPath(b.x, b.y, .055 * s, .055 * s, { seed: k, irr: .05, n: 10 }), '#b48f58', { lw: s * .022 }); g.fillStyle = 'rgba(40,20,10,.6)'; g.fillRect(b.x - .015 * s, b.y - .015 * s, .03 * s, .03 * s); }
          for (const d of [-1, 1]) {
            const pc = T(ctr + d * hw * .5, -tl * .2);
            const pk = shape([add(pc, { x: -.22 * s * wF, y: -.14 * s }), add(pc, { x: .22 * s * wF, y: -.14 * s }), add(pc, { x: .2 * s * wF, y: .16 * s }), add(pc, { x: -.2 * s * wF, y: .16 * s })], { wob: s * .008, step: s * .12, seed: d + 6 });
            paint(pk, C.cardDk, { lw: s * .03, tex: TEX.knit, texA: .4 });
          }
        }
        // ribbed hem
        const hy = .1 * s;
        g.fillStyle = C.cardDk; g.fillRect(cx - 2 * s, R.hip.y - .04 * s, 4 * s, .3 * s);
        for (let k = -16; k <= 16; k++) brush([T(k * .08 * s, -.02 * s), T(k * .08 * s, .18 * s)], s * .02, 'rgba(255,255,255,.1)', { raw: true, min: 1 });
        // folds
        brush([T(-hw * .8, -tl + .5 * s), T(-hw * .5, -tl + .7 * s)], s * .035, 'rgba(5,10,30,.4)');
        brush([T(hw * .8, -tl + .5 * s), T(hw * .5, -tl + .72 * s)], s * .035, 'rgba(5,10,30,.4)');
        brush([T(-hw * .5, -tl * .35), T(-hw * .25, -tl * .25)], s * .03, 'rgba(5,10,30,.3)');
        if (back) brush([T(0, -tl + .1 * s), T(0, -.1 * s)], s * .04, 'rgba(5,10,30,.25)');
      }
    });
  }
}

/* ---------- head ---------- */
function drawHead(C, R, E) {
  const s = R.s, Hd = R.head, t = R.t, seed = C.seed;
  const H = Hd;
  g.save();
  g.translate(H.x, H.y); g.rotate(H.tilt * .6); g.translate(-H.x, -H.y);
  // neck
  const nk = tube([add(R.neck, { x: 0, y: .12 * s }), { x: H.x, y: H.y + .7 * s }], [.27 * s, .25 * s], { seed: 2 });
  paint(nk, C.skin, { lw: s * .045 });
  g.save(); g.clip(nk); g.fillStyle = 'rgba(120,60,60,.28)'; g.fillRect(H.x - s, H.y + .6 * s, 2 * s, .4 * s); g.restore();

  const hairBackFn = C.kind === 'priya' ? drawPriyaBackHair : drawOldBackHair;
  hairBackFn(C, H, s, t, 'behind');
  // ears behind head silhouette when frontal
  const ears = [-1, 1].map(d => ({ d, ...headProj(H, d * 1.5, -.06, 1.0) }));
  ears.forEach(e => { if (e.z <= .12 && e.z > -.5) drawEar(C, H, e, s); });
  // head shape
  const headPath = spline(wobble(ellPts(H.x, H.y + .02 * s, s, s * 1.04, { n: 36, irr: .015, seed: seed + 2 }), s * .01, seed, .02));
  g.fillStyle = C.skin; g.fill(headPath);
  g.save(); g.clip(headPath);
  // ambient shading
  const sg = g.createRadialGradient(H.x + LIGHT.x * s * .45, H.y + LIGHT.y * s * .45, s * .1, H.x, H.y, s * 1.25);
  sg.addColorStop(0, 'rgba(255,246,232,.35)'); sg.addColorStop(.55, 'rgba(0,0,0,0)'); sg.addColorStop(1, LIGHT.shadow);
  g.fillStyle = sg; g.fillRect(H.x - 1.5 * s, H.y - 1.5 * s, 3 * s, 3 * s);
  texFill(headPath, TEX.paper, .25, { scale: s / 120 });
  g.restore();
  ears.forEach(e => { if (e.z > .12) drawEar(C, H, e, s); });
  drawFace(C, H, E, s, t);
  // hair cast shadow on forehead
  const capFn = C.kind === 'priya' ? PRIYA_HAIRLINE : OLD_CAPLINE;
  const shadowCap = capPoly(H, phi => capFn(phi) - .09, 1.0, 1.08);
  g.save(); g.clip(headPath); g.fillStyle = 'rgba(80,40,50,.16)'; g.fill(spline(shadowCap)); g.restore();
  g.lineWidth = s * .055; g.strokeStyle = INK; g.stroke(headPath);
  hairBackFn(C, H, s, t, 'front');
  g.restore();
}
function drawEar(C, H, e, s) {
  const w = s * lerp(.11, .2, clamp(Math.abs(e.f - 0) < 1 ? 1 - Math.abs(e.z) * .2 : 1)) * clamp(1 - e.z * .6 + .3, .55, 1);
  const ex = e.x + (e.x - H.x) * (e.z < .12 ? .02 : -.02);
  const p = ellPath(ex, e.y, w, s * .22, { seed: e.d + 20, irr: .06, n: 14 });
  paint(p, C.skin, { lw: s * .045 });
  brush([{ x: ex - w * .2 * e.d, y: e.y - s * .1 }, { x: ex + w * .25 * Math.sign(H.x - ex), y: e.y }, { x: ex - w * .1 * e.d, y: e.y + s * .1 }], s * .035, 'rgba(150,80,70,.5)');
}
function drawFace(C, H, E, s, t) {
  const old = C.kind === 'old';
  const bl = E.noBlink ? 0 : blinkAt(t, C.seed + (E.blinkSeed || 0));
  const look = E.look || { x: 0, y: 0 };
  // blush
  for (const d of [-1, 1]) { const c = headProj(H, d * .56, -.24); if (c.z > .15) { g.save(); g.translate(c.x, c.y); g.scale(Math.max(.3, c.f), .65); glow(0, 0, s * .32, '236,120,110', (E.blush == null ? .22 : E.blush) * c.z); g.restore(); } }
  // eyes
  for (const d of [-1, 1]) {
    const eye = headProj(H, d * .36 + look.x * .05, .03 + look.y * .03);
    if (eye.z < .12) continue;
    const fx = clamp(eye.f, .2, 1), rx = s * .1 * fx, ry = s * .145 * (H.cc * .9 + .1) * (1 + .05 * d * Math.sin(H.yaw));
    const lidOpen = (d < 0 ? (E.lidA ?? E.lid) : (E.lidB ?? E.lid)) ?? C.lid;
    const open = lidOpen * (1 - bl);
    if (E.eyes === 'happy') {
      brush([{ x: eye.x - rx * 1.3, y: eye.y + ry * .25 }, { x: eye.x, y: eye.y - ry * .55 }, { x: eye.x + rx * 1.3, y: eye.y + ry * .25 }], s * .075, INK);
      continue;
    }
    const ep = ellPath(eye.x, eye.y, rx, ry, { n: 16, irr: .03, seed: d + 30 });
    g.fillStyle = '#1d120e'; g.fill(ep);
    g.save(); g.clip(ep);
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(eye.x - rx * .3 + LIGHT.x * rx * .2, eye.y - ry * .35, rx * .32, ry * .22, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(eye.x + rx * .35, eye.y + ry * .3, rx * .14, 0, 7); g.fill();
    if (E.tear) { g.fillStyle = 'rgba(160,210,255,.35)'; g.fillRect(eye.x - rx, eye.y + ry * .3, rx * 2, ry); }
    // upper lid (skin) slanted by brow angle
    const slant = ((d < 0 ? E.aA : E.aB) ?? E.a ?? 0) * .35 * d;
    const top = eye.y - ry * 1.05, ly = top + (1 - open) * ry * 2.1;
    g.fillStyle = C.skin;
    g.beginPath(); g.moveTo(eye.x - rx * 1.5, ly - slant * ry); g.lineTo(eye.x + rx * 1.5, ly + slant * ry); g.lineTo(eye.x + rx * 1.5, top - ry); g.lineTo(eye.x - rx * 1.5, top - ry); g.closePath(); g.fill();
    g.restore();
    // lash/lid line
    const lw = s * (old ? .05 : .058);
    brush([{ x: eye.x - rx * 1.35, y: ly - slant * ry + ry * .12 }, { x: eye.x, y: ly - ry * .06 }, { x: eye.x + rx * 1.35, y: ly + slant * ry + ry * .12 }], lw, INK, { min: .35 });
    if (!old && open > .3) brush([{ x: eye.x + d * rx * 1.05, y: ly + ry * .1 }, { x: eye.x + d * rx * 1.6, y: ly - ry * .2 }], s * .03, INK);
    if (old) { // bags + crow's feet
      brush([{ x: eye.x - rx * 1.1, y: eye.y + ry * 1.3 }, { x: eye.x, y: eye.y + ry * 1.55 }, { x: eye.x + rx * 1.1, y: eye.y + ry * 1.3 }], s * .025, 'rgba(120,70,60,.45)');
    }
  }
  if (old) for (const d of [-1, 1]) { const c = headProj(H, d * .64, .0); if (c.z > .2) for (let k = -1; k <= 1; k++) brush([{ x: c.x, y: c.y + k * s * .07 }, { x: c.x + d * Math.sign(c.f) * s * .12 * c.f, y: c.y + k * s * .1 }], s * .022, 'rgba(120,70,60,.5)'); }
  // brows
  for (const d of [-1, 1]) {
    const raise = (d < 0 ? E.bA : E.bB) ?? E.b ?? 0, ang = (d < 0 ? E.aA : E.aB) ?? E.a ?? 0;
    const pts = [-1, 0, 1].map(k => { const inner = k * d < 0; const e = .29 + raise * .1 + (inner ? ang * .07 : -ang * .035) + (k === 0 ? .025 : 0); return headProj(H, d * .37 + k * .17, e, 1.01); });
    if (pts[1].z < .1) continue;
    if (old) { brush(pts, s * .15, '#a8a199', { min: .4 }); brush(pts.map(q => ({ x: q.x, y: q.y - s * .02 })), s * .07, '#e7e2da', { min: .3 }); }
    else brush(pts, s * .085, C.hairDk, { min: .3 });
  }
  // nose (protrudes off the sphere)
  const n0 = headProj(H, 0, -.02, 1.0), n1p = headProj(H, 0.02, -.15, old ? 1.17 : 1.12), n2 = headProj(H, .09 * Math.sign(Math.sin(H.yaw) || 1), -.21, 1.0);
  if (n1p.z > 0) {
    if (Math.abs(Math.sin(H.yaw)) > .18) brush([n0, n1p, n2], s * .05, INK, { min: .3 });
    else brush([{ x: n1p.x - s * .06, y: n1p.y - s * .02 }, { x: n1p.x, y: n1p.y + s * .04 }, { x: n1p.x + s * .07, y: n1p.y - s * .01 }], s * .045, 'rgba(42,26,20,.8)');
  }
  // mouth
  drawMouth(C, H, E, s);
  if (old) { // nasolabial
    for (const d of [-1, 1]) { const a = headProj(H, d * .2, -.22), b = headProj(H, d * .32, -.5); if (a.z > .25) brush([a, mix2(a, b, .5), b], s * .025, 'rgba(120,70,60,.4)'); }
    drawMustache(C, H, s, E);
  }
}
function drawMouth(C, H, E, s) {
  const m = E.mouth || 'neutral', mo = E.mo == null ? .5 : E.mo, old = C.kind === 'old';
  const e0 = old ? -.47 : -.44;
  const pt = (u, e, R = 1) => headProj(H, u, e, R);
  const c = pt(0, e0); if (c.z < .1) return;
  const W0 = { smile: .3, grin: .3, open: .22, o: .09, frown: .22, smirk: .24, talk: .2, neutral: .16, flat: .2 }[m] || .2;
  const line = f => [-1, -.5, 0, .5, 1].map(u => pt(u * W0, e0 + f(u)));
  if (m === 'neutral' || m === 'flat') brush(line(u => .012 * u * u), s * .055, INK);
  else if (m === 'smile') { brush(line(u => -.07 * (1 - u * u)), s * .06, INK); for (const d of [-1, 1]) { const q = pt(d * W0 * 1.05, e0 + .01); brush([{ x: q.x - s * .03, y: q.y - s * .03 }, { x: q.x + s * .02 * d, y: q.y + s * .03 }], s * .03, INK); } }
  else if (m === 'frown') brush(line(u => .05 * (1 - u * u) - .02), s * .055, INK);
  else if (m === 'smirk') brush(line(u => -.035 * (1 - u * u) + .03 * u), s * .055, INK);
  else if (m === 'o') { const p = ellPath(c.x, c.y + s * .02, s * .07 * clamp(c.f, .4, 1), s * .1 * (.6 + mo * .6), { seed: 5, irr: .08, n: 14 }); paint(p, '#5c2221', { lw: s * .045 }); }
  else { // open / grin / talk
    const top = line(u => m === 'grin' ? -.04 * (1 - u * u) + .01 : .0 - .01 * (1 - u * u));
    const bot = line(u => -(m === 'grin' ? .16 : .1 + .12 * mo) * (1 - u * u * .9) - .01).reverse();
    const path = spline(top.concat(bot));
    paint(path, '#5c2221', { lw: s * .05, after() {
      g.fillStyle = '#d9746c'; g.beginPath(); g.ellipse(c.x, c.y + s * (m === 'grin' ? .2 : .12 + .14 * mo), s * .14, s * .08, 0, 0, 7); g.fill();
      g.fillStyle = '#fffaf2'; g.fillRect(c.x - s * .4, c.y - s * .1, s * .8, s * .06 + (m === 'grin' ? s * .03 : 0));
    } });
  }
}
function drawMustache(C, H, s, E) {
  const up = E.mouth === 'smile' || E.mouth === 'grin' ? .03 : 0;
  const ptsTop = [-.42, -.3, -.15, 0, .15, .3, .42].map((u, i) => headProj(H, u, -.29 + Math.cos(u * 3.4) * .045 + up * Math.abs(u) * 2 - (Math.abs(u) > .38 ? .1 : 0), 1.05));
  const ptsBot = [.44, .3, .12, 0, -.12, -.3, -.44].map(u => headProj(H, u, -.42 + Math.abs(u) * .06 + up * Math.abs(u) * 2 - (Math.abs(u) > .38 ? .06 : 0) + (Math.abs(u) < .05 ? .03 : 0), 1.06));
  const vis = ptsTop.filter(q => q.z > 0);
  if (vis.length < 3) return;
  const path = spline(wobble(ptsTop.concat(ptsBot), s * .015, 7, .08));
  paint(path, '#dcd6ce', { lw: s * .045, after() {
    for (let k = -6; k <= 6; k++) { const a = headProj(H, k * .06, -.3, 1.05), b = headProj(H, k * .068, -.42, 1.06); brush([a, b], s * .02, 'rgba(120,110,100,.45)'); }
    g.fillStyle = 'rgba(80,60,60,.15)'; g.fillRect(H.x - s, ptsBot[3].y - s * .06, 2 * s, s * .2);
  } });
}

/* ---------- hair ---------- */
function drawPriyaBackHair(C, H, s, t, layer) {
  const bun = headProj(H, Math.PI * .96, .98, 1.08);
  const drawBun = () => {
    const bx = bun.x, by = bun.y - s * .1 * H.cc, r = s * .44;
    const bp = spline(wobble(ellPts(bx, by, r, r * .9, { n: 22, irr: .06, seed: 8 }), s * .02, 3, .05));
    paint(bp, C.hair, { b: { x: bx, y: by, r }, lw: s * .05, after() {
      for (let k = 0; k < 9; k++) { const a = k * .7; brush(ellPts(bx, by, r * (.85 - k * .07), r * (.75 - k * .06), { a0: a, a1: a + 2.2, n: 8, irr: .05, seed: k }), s * .03, k % 2 ? C.hairDk : C.hairHi); }
    } });
    // hair tie
    const ty = headProj(H, Math.PI * .96, .86, 1.04);
    brush([{ x: ty.x - s * .2, y: ty.y + s * .04 }, { x: ty.x, y: ty.y + s * .09 }, { x: ty.x + s * .2, y: ty.y + s * .04 }], s * .1, '#e0573f', { min: .8 });
  };
  if (layer === 'behind') { if (bun.z < 0) drawBun(); return; }
  // front hair cap
  const cap = capPoly(H, PRIYA_HAIRLINE, 1.03, 1.09);
  const path = spline(wobble(cap, s * .022, 5, .04));
  g.save();
  paint(path, C.hair, { b: { x: H.x, y: H.y - s * .3, r: s * 1.1 }, lw: s * .055, after() {
    // strands following the sphere from crown to hairline
    for (let i = 0; i < 46; i++) {
      const phi = -Math.PI + (i + .5) / 46 * Math.PI * 2 + .02 * Math.sin(i * 7);
      const e1 = PRIYA_HAIRLINE(phi);
      const pts = [0, .35, .7, 1].map(u => headProj(H, phi + u * .12 * Math.sin(i), lerp(1.45, e1 + .03, u), 1.05 - u * .02));
      if (pts[3].z < -.1 && pts[0].z < 0) continue;
      brush(pts, s * (i % 3 ? .026 : .04), i % 4 === 0 ? C.hairHi : 'rgba(30,14,6,.55)', { min: .1 });
    }
    // sheen
    const hl = headProj(H, -.35, .9, 1.06);
    g.save(); g.translate(hl.x, hl.y); g.rotate(-.5); glow(0, 0, s * .55, '230,170,120', .25); g.restore();
  } });
  g.restore();
  // side locks in front of the ears + flyaways
  for (const d of [-1, 1]) {
    const a = headProj(H, d * 1.18, .2, 1.05), b = headProj(H, d * 1.27, -.15, 1.05), c = headProj(H, d * 1.2, -.42, 1.04);
    if (b.z < .05) continue;
    const sway = Math.sin(t * 2.2 + d) * s * .015;
    brush([a, b, { x: c.x + sway, y: c.y }], s * .1, C.hair, { min: .2 }); brush([a, b, { x: c.x + sway, y: c.y }], s * .03, C.hairDk, { min: .1 });
  }
  const fa = headProj(H, -.3, 1.1, 1.1);
  if (fa.z > -.3) { brush([fa, { x: fa.x - s * .15, y: fa.y - s * .25 + Math.sin(t * 3) * s * .02 }, { x: fa.x - s * .05, y: fa.y - s * .4 }], s * .025, C.hairDk); }
  if (bun.z >= 0) drawBun();
}
function drawOldBackHair(C, H, s, t, layer) {
  const brimPts = (R0 = 1.02) => {
    const outer = [], inner = [];
    for (let i = 0; i <= 16; i++) { const u = -1.2 + i / 16 * 2.4, R = 1.04 + .46 * Math.pow(Math.cos(u * 1.2), 2); outer.push(headProj(H, u, .22 - .07 * Math.pow(Math.cos(u), 2), R)); }
    for (let i = 16; i >= 0; i--) { const u = -1.2 + i / 16 * 2.4; inner.push(headProj(H, u, .27, 1.04)); }
    return { outer, inner };
  };
  const front = headProj(H, 0, .22, 1.5);
  const drawBrim = () => {
    const { outer, inner } = brimPts();
    const path = spline(outer.concat(inner));
    paint(path, C.capDk, { b: { x: front.x, y: front.y, r: s }, tex: TEX.fabric, texA: .5, texO: { scale: s / 70 }, lw: s * .05 });
    g.save(); g.setLineDash([s * .05, s * .035]); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = s * .018;
    g.stroke(spline(outer.map((q, i) => mix2(q, inner[inner.length - 1 - i], .18)), false)); g.restore();
  };
  if (layer === 'behind') { if (front.z < 0) drawBrim(); return; }
  // grey hair tufts below the cap
  const hp = capPoly(H, OLD_HAIRLINE, 1.04, 1.06);
  paint(spline(wobble(hp, s * .06, 9, .14)), C.hair, { b: { x: H.x, y: H.y, r: s }, lw: s * .05, after() {
    for (let i = 0; i < 40; i++) { const phi = -Math.PI + i / 40 * Math.PI * 2; const e1 = OLD_HAIRLINE(phi); const a = headProj(H, phi, e1 + .25, 1.05), b = headProj(H, phi + .04, e1 + .02, 1.05); if (b.z > -.2) brush([a, b], s * .03, 'rgba(120,112,104,.5)'); }
  } });
  // cap dome
  const cp = capPoly(H, OLD_CAPLINE, 1.08, 1.13);
  paint(spline(wobble(cp, s * .012, 4, .03)), C.cap, { b: { x: H.x, y: H.y - s * .4, r: s * 1.1 }, tex: TEX.knit, texA: .4, texO: { scale: s / 110, rot: 30 }, lw: s * .055, after() {
    // panel seams from the button
    for (let k = 0; k < 6; k++) {
      const phi = -Math.PI + k / 6 * Math.PI * 2 + .3;
      const pts = [0, .5, 1].map(u => headProj(H, phi, lerp(1.45, OLD_CAPLINE(phi) + .02, u), 1.12));
      if (pts[2].z > -.1) { brush(pts, s * .035, 'rgba(20,20,25,.45)'); g.save(); g.setLineDash([s * .03, s * .03]); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = s * .014; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q.x + s * .03, q.y) : g.moveTo(q.x + s * .03, q.y)); g.stroke(); g.restore(); }
    }
    const hl = headProj(H, -.5, .9, 1.1); glow(hl.x, hl.y, s * .5, '255,255,255', .12);
  } });
  const btn = headProj(H, 0, 1.5, 1.14);
  if (btn.z > 0) paint(ellPath(btn.x, btn.y, s * .09, s * .07, { n: 10, seed: 3 }), C.capDk, { lw: s * .03 });
  if (front.z >= 0) drawBrim();
}

/* ---------- full character ---------- */
function drawChar(Cname, Pz, E, t) {
  const C = CHARS[Cname];
  const R = buildRig(C, Pz, t);
  const p = R.p;
  if (!p.noShadow) contactShadow(p.x, p.y + .12 * R.s, 1.2 * R.s, .32 * R.s, p.shadowA || .5);
  const arms = R.arms.slice().sort((a, b) => a.z - b.z);
  const legs = R.legs.slice().sort((a, b) => a.z - b.z);
  const behind = arms.filter(a => a.z < -.15 || p.armsBehind);
  const front = arms.filter(a => !(a.z < -.15 || p.armsBehind));
  behind.forEach(a => drawArm(C, R, a));
  if (!p.noLegs) legs.forEach(l => drawLeg(C, R, l));
  drawTorso(C, R);
  const late = front.filter(a => p.handOverHead && p.handOverHead === (a.d < 0 ? 'A' : 'B'));
  front.filter(a => !late.includes(a)).forEach(a => drawArm(C, R, a));
  drawHead(C, R, E || {});
  late.forEach(a => drawArm(C, R, a));
  return R;
}
// standalone head for close-ups (neck + shoulders implied by caller)
function drawCloseHead(Cname, Pz, E, t) { return drawChar(Cname, Object.assign({ noLegs: true, noShadow: true }, Pz), E, t); }
