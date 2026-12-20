/* =========================================================================
   Character rig: spherical head model (true 3/4, profile, back and overhead
   views), IK limbs, walk cycle, expressions, blinking, secondary motion.
   Units: s = head radius in px.
   ========================================================================= */
'use strict';
/* ============================== MASTER MODEL ==============================
   Every human in the series is built from this one spec. Characters differ
   only by kits (hair, top, facial hair, age details), palette and acting.
   All lengths are in head radii (s). Do not edit per character.            */
const MASTER = Object.freeze({
  head: { rx: 1, ry: 1.04, irr: .015 },
  neck: { len: .1, r: [.27, .25] },
  torso: { len: 1.95, shoulderW: .7, hipW: .46, chestHW: .74, waistHW: .62, hipHW: .66 },
  arm: { upper: 1.05, fore: .98, skinR: [.13, .125, .1], sleeve: .09 },   // sleeve = cloth added over skin radius
  leg: { thigh: 1.17, shin: 1.13, r: [.34, .28, .24] },
  ankleH: .2,                                    // sole → ankle joint
  hand: 1.05,
  line: { body: .055, limb: .05, detail: .03 },
  face: { eyeAz: .36, eyeEl: .03, eyeRx: .1, eyeRy: .145, browAz: .37, browEl: .29, browW: .085,
          noseR: 1.12, mouthEl: -.45, earAz: 1.5, earEl: -.06 },
  breath: .018, blink: { min: 2.2, range: 2.3, dur: .17 },
});
const LEG_LEN = MASTER.leg.thigh + MASTER.leg.shin;
const HIP_H = LEG_LEN * .985 + MASTER.ankleH;      // standing hip height above ground (in s)
// standard camera-relative body views (body yaw, radians)
// face style for the whole series: 'iconic' (simple white face, see STYLE_GUIDE.md) or 'detailed' (legacy)
const FACE_STYLE = 'iconic';
const FACE_WHITE = '#fbfaf7';
const ICONIC = Object.freeze({ eye: '#2a2422', ink: '#1d1512', eyeRx: .105, eyeRy: .16, browEl: .3, browHalf: .14, browW: .1 });
const VIEW = Object.freeze({ front: 0, threeQuarter: .62, side: Math.PI / 2, backThreeQuarter: Math.PI - .62, rear: Math.PI });

/* ============================== KITS ============================== */
const HAIR_STYLES = {};      // id → { hairline(phi), shadowLine(phi), draw(C,H,s,t,layer) }
const TOPS = {};             // id → { torso(C,R), arm(C,R,A,far) }
const FACIAL = {};           // id → draw(C,H,s,E)
const AGE = {
  adult:  { belly: .04, wrinkles: false, bags: false },
  senior: { belly: .1, wrinkles: true, bags: true },
};
const CHARS = {};
// resolve a character definition into a flat, frozen record (legacy palette keys kept for older shots)
function defineCharacter(id, d) {
  const C = Object.assign({
    id, kind: id, seed: 1, skin: '#f8eee2', lid: .78, blush: .2, age: 'adult', brows: 'fine', facial: null,
  }, d.palette, d);
  C.top = d.top;
  C.ageK = AGE[C.age];
  if (!HAIR_STYLES[C.hairStyle]) throw new Error('unknown hair style ' + C.hairStyle);
  if (!TOPS[C.top]) throw new Error('unknown top ' + C.top);
  CHARS[id] = Object.freeze(C);
  return C;
}
// rim light (back/edge light) for the current scene; set by the lighting rig
let RIM = null;   // { x, y, color, w }
function rimPass(path, k = 1) {
  if (!RIM) return;
  const w = RIM.w * k;
  g.save(); g.clip(path);
  const both = new Path2D(); both.addPath(path); both.addPath(path, new DOMMatrix().translate(-RIM.x * w, -RIM.y * w));
  g.fillStyle = RIM.color; g.fill(both, 'evenodd');
  g.restore();
}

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
const PRIYA_HAIRLINE = (() => { const base = knots([[0, .46], [.7, .36], [1.2, .16], [1.62, .12], [2.3, -.42], [Math.PI, -.78]]); return phi => base(phi) + (Math.abs(phi) < 1.1 ? .07 * Math.sin(phi * 2.6 + .9) * (1 - Math.abs(phi) / 1.1) : 0); })();
const OLD_HAIRLINE = knots([[0, .42], [1.0, .36], [1.3, .14], [1.75, .06], [2.4, -.36], [Math.PI, -.52]]);
const OLD_CAPLINE = knots([[0, .40], [1.0, .33], [1.6, .19], [2.4, .06], [Math.PI, .02]]);

/* ---------- blinking ---------- */
function blinkAt(t, seed) {
  // irregular blinks ~ every 2.2–4.5 s, 0.16 s long
  const B = MASTER.blink; let acc = .6 + hash2(seed, 0, 1) * 1.5, k = 0;
  while (acc < t - .3 && k < 60) { acc += B.min + hash2(seed, ++k, 1) * B.range; }
  const d = t - acc; if (d < 0 || d > B.dur) return 0;
  return Math.sin(d / B.dur * Math.PI);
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
  const p = Object.assign({ by: 0, hy: null, hp: 0, lean: 0, crouch: 0, tilt: 0, ce: .12, walk: null, stride: .55, breath: 1, idle: 1 }, Pz);
  const M = MASTER, s = p.s, seed = C.seed;
  const sb = Math.sin(p.by), cb = Math.cos(p.by), lat = Math.abs(sb);
  const fwd = { x: sb, y: cb * .2 };                      // screen direction of "forward"
  const torso = (C.torsoLen ?? M.torso.len) * s, ankle = M.ankleH * s;
  // legacy procedural walk (actors supply planted feet instead)
  let bob = 0, sway = 0, ph = p.walk;
  if (ph != null && !p.fA) { bob = -(1 - Math.abs(Math.sin(ph))) * .1 * s + .05 * s; sway = Math.sin(ph) * .04 * s * (1 - lat); }
  if (p.bob) bob += p.bob * s;
  // idle: breathing + slow weight shift between feet
  const breath = Math.sin(t * 1.7 + seed) * M.breath * s * p.breath;
  const shift = p.idle * n1(t * .23, seed + 9) * .05 * s * (ph == null && !p.moving ? 1 : 0);
  const hip = { x: p.x + sway + shift * (1 - lat * .6) + (p.hipOff || 0) * s, y: p.y - (C.build === 'stick' ? (LEG_LEN * .996 + MASTER.ankleH) : HIP_H) * s * (1 - p.crouch * .22) + bob + p.crouch * .1 * s };
  // ground-contact targets → ankle joints; lower the hips if a foot would be out of reach
  const gA = p.fA, gB = p.fB;
  const ankA = gA ? { x: gA.x, y: gA.y - ankle } : null, ankB = gB ? { x: gB.x, y: gB.y - ankle } : null;
  const hipW = (C.hipW ?? M.torso.hipW) * s;
  if (ankA || ankB) {
    const reach = LEG_LEN * s * .992;
    for (const [an, d] of [[ankA, -1], [ankB, 1]]) if (an) {
      const hx = hip.x + d * Math.cos(p.by) * hipW * .5;
      const dx = an.x - hx, maxDy = Math.sqrt(Math.max(0, reach * reach - dx * dx));
      if (an.y - hip.y > maxDy) hip.y = an.y - maxDy;
    }
  }
  const lean = p.lean + (ph != null ? .05 * sb : 0) + n1(t * .35, seed) * .012 + shift / s * -.08;
  const up = rot({ x: 0, y: -1 }, lean);
  const chest = add(hip, up, torso - breath * .5);
  const neck = add(chest, up, (C.neckLen ?? M.neck.len) * s);
  const hyaw = p.hy == null ? p.by : p.hy;
  const tilt = p.tilt + n1(t * .5, seed + 4) * .03 * p.idle + (ph != null ? Math.sin(ph * 2 - .7) * .02 : 0) + shift / s * .25;
  const headC = add(add(neck, rot({ x: 0, y: -1 }, lean + tilt), ((C.headUp ?? 1.02) - p.hp * .06) * s), p.headOff || { x: 0, y: 0 });
  // shoulders / hips on a rotating body cylinder
  const hw = (C.shoulderW ?? M.torso.shoulderW) * s;
  const sh = [-1, 1].map(d => { const a = d * Math.PI / 2 + p.by; return { d, x: Math.sin(a), z: Math.cos(a) }; });
  // sh[0] = anatomical right (screen-left at by=0); shoulders rise/fall slightly with breathing & weight
  const shoulders = sh.map(o => ({ ...add(chest, rot({ x: o.x * hw * (1 - .18 * lat), y: .2 * s + o.z * -.04 * s + o.d * shift * .25 }, lean)), z: o.z, d: o.d }));
  const hips = sh.map(o => ({ ...add(hip, rot({ x: o.x * hipW, y: 0 }, lean * .4)), z: o.z, d: o.d }));
  // legs
  const legs = hips.map((hp, i) => {
    let foot = i === 0 ? ankA : ankB;
    if (!foot && ph != null) {
      const q = ph + (i === 0 ? 0 : Math.PI);
      const st = Math.sin(q) * p.stride * s, lift = Math.max(0, Math.cos(q)) * .32 * s;
      foot = { x: hp.x * .55 + p.x * .45 + fwd.x * st + (hp.x - hip.x) * .2, y: p.y - ankle + fwd.y * st * 1.6 - lift };
    } else if (!foot) foot = { x: p.x + (hp.x - hip.x) * 1.05 + (p.stance || 0) * (i ? 1 : -1) * s + shift * .3, y: p.y - ankle + (i === 0 ? 1 : -1) * cb * .03 * s };
    const r = ik2(hp, foot, M.leg.thigh * s, M.leg.shin * s, fwd.x || fwd.y ? fwd : { x: 0, y: 1 }, C.build === 'stick' ? Math.max(.12, lat * .7) : Math.max(.22, lat));
    return { hip: hp, knee: r.m, ankle: r.e, z: hp.z, d: hp.d, lift: i === 0 ? (p.liftA || 0) : (p.liftB || 0) };
  });
  // arms
  const arms = shoulders.map((so, i) => {
    const key = i === 0 ? 'hA' : 'hB';
    let hand = p[key];
    const out = { x: (so.x - chest.x) >= 0 ? 1 : -1, y: 0 };
    const sw = p.armSwing != null ? p.armSwing * (i === 0 ? 1 : -1) * s : ph != null ? -Math.sin(ph + (i === 0 ? 0 : Math.PI)) * .45 * s : n1(t * .4, seed + i) * .04 * s;
    const rest = { x: so.x + out.x * .2 * s * (1 - lat) + fwd.x * (sw + .22 * s), y: so.y + 1.78 * s + fwd.y * sw - Math.abs(sw) * .12 };
    const w = p[key + 'w'];
    if (!hand) hand = rest; else if (w != null) hand = mix2(rest, hand, w);
    const back = { x: -fwd.x, y: .3 };
    const bend = p[i === 0 ? 'eA' : 'eB'] || { x: out.x * (1 - lat) + back.x * lat * 1.2, y: (1 - lat) * .3 + .2 };
    const r = ik2(so, hand, M.arm.upper * s, M.arm.fore * s, bend, Math.max(.4, lat * .9 + .3));
    return { sh: so, el: r.m, wr: r.e, z: so.z, d: so.d, pose: p[i === 0 ? 'gA' : 'gB'] || 'rest', prop: p[i === 0 ? 'propA' : 'propB'], ang: p[i === 0 ? 'angA' : 'angB'] };
  });
  const ce = p.ce + p.hp;
  const head = { x: headC.x, y: headC.y, r: s, yaw: hyaw, cc: Math.cos(ce), sc: Math.sin(ce), tilt: lean + tilt };
  return { p, s, hip, chest, neck, head, shoulders, hips, legs, arms, lean, lat, sb, cb, fwd, t };
}

/* ---------- body parts ---------- */
function drawLeg(C, R, L) {
  if (C.build === 'stick') return drawStickLeg(C, R, L);
  const s = R.s, far = L.z < -.05 && R.lat > .25;
  const pc = far ? C.pantsDk : C.pants;
  const path = tube([L.hip, L.knee, L.ankle], MASTER.leg.r.map(r => r * s), { seed: L.d + 5 });
  paint(path, pc, { b: { x: L.knee.x, y: L.knee.y, r: 1.2 * s }, shadeK: .6, tex: TEX.fabric, texA: .55, texO: { scale: s / 70 }, lw: s * MASTER.line.limb });
  rimPass(path, s / 120);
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
  const cx = L.ankle.x + fx * sl * .38, cy = L.ankle.y + MASTER.ankleH * s - shh * .4;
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
  if (C.shoeStyle === 'leather') { glow(cx - fx * sl * .1, cy - shh * .2, sl * .3, '255,240,220', .18); brush([{ x: cx - .08 * s, y: cy - .1 * s }, { x: cx + .08 * s, y: cy - .08 * s }], s * .025, 'rgba(255,230,200,.4)'); }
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
  const ang = A.ang != null ? A.ang : Math.atan2(dir.y, dir.x);
  // thumb side: towards body front
  const flip = (A.d * (R.cb >= 0 ? 1 : -1) * (dir.y >= 0 ? 1 : -1)) > 0 ? 1 : -1;
  g.save(); g.translate(w.x, w.y); g.rotate(ang); g.scale(s * MASTER.hand * (C.handK || 1), s * MASTER.hand * (C.handK || 1) * flip);
  const sk = C.handCol ? (far ? shade(C.handCol, .9) : C.handCol) : far ? shade(C.skin, .88) : C.skin;
  const HINK = C.handLine || INK;
  const pose = A.pose;
  let palm;
  if (C.build === 'stick') {   // solid mitten: round palm + thumb, no detail lines
    const up = pose === 'open' || pose === 'wave';
    const pm = ellPath(.2, .01, .2, .17, { seed: 4, irr: .04, n: 18 });
    const th = ellPath(up ? .16 : .2, up ? -.2 : -.15, .07, .1, { seed: 6, irr: .04, n: 12 });
    g.fillStyle = sk; g.fill(pm); g.fill(th);
    g.lineWidth = .025; g.strokeStyle = HINK; g.save(); g.clip(pm); g.stroke(th); g.restore();
    g.restore(); return;
  }
  if (pose === 'fist' || pose === 'grip' || pose === 'point') palm = ellPath(.2, 0, .22, .19, { seed: 4, irr: .06, n: 16 });
  else if (pose === 'pinch') palm = shape([P(-.02, -.12), P(.26, -.16), P(.42, -.06), P(.44, .05), P(.3, .15), P(0, .13)], { wob: .01, step: .08, seed: 5 });
  else if (pose === 'rest') palm = shape([P(-.02, -.13), P(.26, -.16), P(.44, -.1), P(.5, .02), P(.42, .14), P(.24, .16), P(.04, .13)], { wob: .012, step: .08, seed: 7 });
  else palm = shape([P(-.02, -.13), P(.28, -.17), P(.52, -.12), P(.6, -.02), P(.58, .1), P(.42, .17), P(.1, .15), P(-.02, .12)], { wob: .012, step: .08, seed: 6 });
  g.fillStyle = sk; g.fill(palm);
  g.fillStyle = 'rgba(190,110,90,.16)'; g.save(); g.clip(palm); g.fillRect(-.2, .03, 1, .4); g.restore();
  g.lineWidth = .05; g.strokeStyle = HINK; g.lineJoin = 'round'; g.stroke(palm);
  // thumb
  const th = pose === 'fist' || pose === 'grip' || pose === 'point' ? shape([P(.12, -.12), P(.3, -.2), P(.38, -.12), P(.26, -.05)], { wob: .01, step: .06 })
    : pose === 'pinch' ? shape([P(.1, -.12), P(.36, -.26), P(.5, -.2), P(.42, -.12), P(.24, -.06)], { wob: .01, step: .06 })
    : shape([P(.08, -.12), P(.26, -.3), P(.36, -.3), P(.34, -.2), P(.22, -.06)], { wob: .01, step: .06 });
  g.fillStyle = sk; g.fill(th); g.lineWidth = .045; g.stroke(th);
  g.lineCap = 'round'; g.lineWidth = .03; g.strokeStyle = 'rgba(42,26,20,.75)';
  if (pose === 'rest') { for (const y of [-.04, .05]) { g.beginPath(); g.arc(.42, y, .045, -.9, 1.4); g.stroke(); } }
  if (pose === 'open' || pose === 'wave') { for (const y of [-.05, .04]) { g.beginPath(); g.moveTo(.42, y); g.quadraticCurveTo(.52, y + .01, .58, y + .005); g.stroke(); } }
  if (pose === 'fist' || pose === 'grip') { for (const y of [-.06, .02, .1]) { g.beginPath(); g.arc(.34, y, .05, -1.2, 1.2); g.stroke(); } }
  if (pose === 'pinch') { g.beginPath(); g.moveTo(.3, .02); g.quadraticCurveTo(.4, .0, .43, -.04); g.stroke(); }
  if (pose === 'point') { const f = shape([P(.3, -.11), P(.66, -.1), P(.7, -.04), P(.66, .0), P(.3, .0)], { wob: .006, step: .06, seed: 8 }); g.fillStyle = sk; g.fill(f); g.lineWidth = .045; g.strokeStyle = HINK; g.stroke(f); }
  g.restore();
}

function drawArm(C, R, A) {
  const s = R.s, far = A.z < -.15 && R.lat > .2;
  if (C.build === 'stick') { drawStickArm(C, R, A, far); if (A.prop) A.prop(A, R); drawHand(C, R, A, far); if (A.propFront) A.propFront(A, R); return; }
  TOPS[C.top].arm(C, R, A, far);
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
  if (A.propFront) A.propFront(A, R);
}

function torsoFrame(C, R) {
  const s = R.s, lat = R.lat, sb = R.sb, T0 = MASTER.torso;
  const wF = 1 - .32 * lat;
  const hw = T0.chestHW * s * wF, waist = T0.waistHW * s * wF, hipw = T0.hipHW * s * wF;
  const T = (x, y) => add(R.hip, rot({ x, y }, R.lean));
  const tl = (C.torsoLen ?? T0.len) * s, belly = C.ageK.belly * s;
  const pts = [
    T(-hw * .45, -tl - .04 * s), T(-hw * .86, -tl + .12 * s), T(-hw * 1.0, -tl + .4 * s),
    T(-waist - (sb < 0 ? belly : 0) * lat, -tl * .5), T(-hipw, -.05 * s), T(-hipw * .9, .16 * s),
    T(hipw * .9, .16 * s), T(hipw, -.05 * s), T(waist + (sb > 0 ? belly : 0) * lat, -tl * .5),
    T(hw * 1.0, -tl + .4 * s), T(hw * .86, -tl + .12 * s), T(hw * .45, -tl - .04 * s), T(0, -tl - .08 * s),
  ];
  return { s, lat, sb, wF, hw, waist, hipw, T, tl, back: R.cb < -.2, body: shape(pts, { wob: s * .012, step: s * .25, seed: C.seed }),
    cx: R.hip.x, cy: R.hip.y - tl * .5, ctr: sb * hw * .55 };
}
function drawTorso(C, R) { const F = torsoFrame(C, R); TOPS[C.top].torso(C, R, F); rimPass(F.body, F.s / 110); }

/* ---------- head ---------- */
function drawHead(C, R, E) {
  const s = R.s, Hd = R.head, t = R.t, seed = C.seed;
  const H = Hd;
  g.save();
  g.translate(H.x, H.y); g.rotate(H.tilt * .6); g.translate(-H.x, -H.y);
  // neck (stick build: the head sits straight on the body)
  if (C.build !== 'stick') {
  const nk = tube([add(R.neck, { x: 0, y: .12 * s }), { x: H.x, y: H.y + .7 * s }], MASTER.neck.r.map(r => r * s), { seed: 2 });
  paint(nk, C.skin, { lw: s * .045 });
  rimPass(nk, s / 140);
  g.save(); g.clip(nk); g.fillStyle = 'rgba(120,60,60,.28)'; g.fillRect(H.x - s, H.y + .6 * s, 2 * s, .4 * s); g.restore();
  }

  const HS = HAIR_STYLES[C.hairStyle], hairBackFn = HS.draw, MF = MASTER.face, MH = MASTER.head;
  hairBackFn(C, H, s, t, 'behind');
  // iconic face style: no ears (a clean round head silhouette, like the series reference)
  const ears = FACE_STYLE === 'iconic' ? [] : [-1, 1].map(d => ({ d, ...headProj(H, d * MF.earAz, MF.earEl, 1.0) }));
  ears.forEach(e => { if (e.z <= .12 && e.z > -.5) drawEar(C, H, e, s); });
  // head shape
  const headPath = spline(wobble(ellPts(H.x, H.y + .02 * s, s * MH.rx, s * MH.ry, { n: 36, irr: MH.irr, seed: seed + 2 }), s * .01, seed, .02));
  g.fillStyle = FACE_STYLE === 'iconic' ? FACE_WHITE : C.skin; g.fill(headPath);
  g.save(); g.clip(headPath);
  // ambient shading (kept soft in the iconic style so the face reads as a flat white disc that still sits in the light)
  const sg = g.createRadialGradient(H.x + LIGHT.x * s * .45, H.y + LIGHT.y * s * .45, s * .1, H.x, H.y, s * 1.25);
  sg.addColorStop(0, 'rgba(255,255,255,.25)'); sg.addColorStop(.6, 'rgba(0,0,0,0)'); sg.addColorStop(1, LIGHT.shadow);
  g.globalAlpha = FACE_STYLE === 'iconic' ? .5 : 1; g.fillStyle = sg; g.fillRect(H.x - 1.5 * s, H.y - 1.5 * s, 3 * s, 3 * s); g.globalAlpha = 1;
  if (FACE_STYLE !== 'iconic') texFill(headPath, TEX.paper, .25, { scale: s / 120 });
  g.restore();
  ears.forEach(e => { if (e.z > .12) drawEar(C, H, e, s); });
  drawFace(C, H, E, s, t);
  // hair cast shadow on forehead
  const capFn = HS.shadowLine;
  const shadowCap = capPoly(H, phi => capFn(phi) - .09, 1.0, 1.08);
  g.save(); g.clip(headPath); g.fillStyle = FACE_STYLE === 'iconic' ? 'rgba(80,60,70,.08)' : 'rgba(80,40,50,.16)'; g.fill(spline(shadowCap)); g.restore();
  rimPass(headPath, s / 120);
  g.lineWidth = s * MASTER.line.body; g.strokeStyle = INK; g.stroke(headPath);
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
function drawFace(C, H, E, s, t) { if (FACE_STYLE === 'iconic') return drawFaceIconic(C, H, E, s, t); return drawFaceDetailed(C, H, E, s, t); }
/* Iconic face (series default): white disc, dark oval eyes cut flat by the lid,
   short thick brow strokes, a small mouth. No nose, ears, blush, lashes, wrinkles or eye shine. */
function drawFaceIconic(C, H, E, s, t) {
  const MF = MASTER.face, I = ICONIC;
  const bl = E.noBlink ? 0 : blinkAt(t, C.seed + (E.blinkSeed || 0));
  const look = E.look || { x: 0, y: 0 };
  for (const d of [-1, 1]) {
    const eye = headProj(H, d * (C.eyeAz ?? MF.eyeAz) + look.x * .05, (C.eyeEl ?? MF.eyeEl) + look.y * .03);
    if (eye.z < .12) continue;
    const fx = clamp(eye.f, .2, 1), rx = s * (C.eyeRx ?? I.eyeRx) * fx, ry = s * (C.eyeRy ?? I.eyeRy) * (H.cc * .9 + .1);
    const lidOpen = (d < 0 ? (E.lidA ?? E.lid) : (E.lidB ?? E.lid)) ?? C.lid;
    const open = lidOpen * (1 - bl);
    if (E.eyes === 'happy') { brush([{ x: eye.x - rx * 1.2, y: eye.y + ry * .2 }, { x: eye.x, y: eye.y - ry * .5 }, { x: eye.x + rx * 1.2, y: eye.y + ry * .2 }], s * .07, I.ink); continue; }
    if (open < .12) { brush([{ x: eye.x - rx * 1.05, y: eye.y + ry * .1 }, { x: eye.x + rx * 1.05, y: eye.y + ry * .1 }], s * .06, I.ink); continue; }   // blink: a short line
    const ep = ellPath(eye.x, eye.y, rx, ry, { n: 18, irr: .01, seed: d + 30 });
    g.save(); g.clip(ep);
    g.fillStyle = I.eye; g.fill(ep);
    // flat lid: everything above the lid line is face-white (slant follows the brow angle)
    const slant = ((d < 0 ? E.aA : E.aB) ?? E.a ?? 0) * .35 * d;
    const top = eye.y - ry * 1.02, ly = top + (1 - open) * ry * 2.05;
    g.fillStyle = FACE_WHITE;
    g.beginPath(); g.moveTo(eye.x - rx * 1.5, ly - slant * ry); g.lineTo(eye.x + rx * 1.5, ly + slant * ry); g.lineTo(eye.x + rx * 1.5, top - ry); g.lineTo(eye.x - rx * 1.5, top - ry); g.closePath(); g.fill();
    g.restore();
    if (C.lidLine) { const k = 1.25; brush([{ x: eye.x - rx * k, y: ly - slant * ry * k + ry * .08 }, { x: eye.x, y: ly - ry * .1 }, { x: eye.x + rx * k, y: ly + slant * ry * k + ry * .08 }], s * C.lidLine, I.ink, { raw: true, min: 1 }); }
  }
  // brows: one short, thick, rounded stroke each
  for (const d of [-1, 1]) {
    const raise = (d < 0 ? E.bA : E.bB) ?? E.b ?? 0, ang = (d < 0 ? E.aA : E.aB) ?? E.a ?? 0;
    const ks = C.browArch ? [-1, 0, 1] : [-1, 1];
    const pts = ks.map(k => { const inner = k * d < 0; return headProj(H, d * MF.browAz + k * (C.browHalf ?? I.browHalf), (C.browEl ?? I.browEl) + raise * .1 + (k === 0 ? (C.browArch || 0) : inner ? ang * .07 : -ang * .03), 1.01); });
    if (pts[0].z < .1 && pts[pts.length - 1].z < .1) continue;
    brush(pts, s * (C.browW ?? I.browW), C.browCol || C.hairDk || I.ink, { raw: true, min: 1 });
  }
  // a mustache stands in for a resting mouth (like the reference); expressive mouths still show beneath it
  const m = E.mouth || 'neutral';
  if (!(C.facial === 'mustache' && (m === 'neutral' || m === 'flat'))) drawMouth(C, H, E, s);
  if (C.facial) FACIAL[C.facial](C, H, s, E);
}
function drawFaceDetailed(C, H, E, s, t) {
  const AG = C.ageK, MF = MASTER.face;
  const bl = E.noBlink ? 0 : blinkAt(t, C.seed + (E.blinkSeed || 0));
  const look = E.look || { x: 0, y: 0 };
  // blush
  for (const d of [-1, 1]) { const c = headProj(H, d * .56, -.24); if (c.z > .15) { g.save(); g.translate(c.x, c.y); g.scale(Math.max(.3, c.f), .65); glow(0, 0, s * .32, '236,120,110', (E.blush == null ? .22 : E.blush) * c.z); g.restore(); } }
  // eyes
  for (const d of [-1, 1]) {
    const eye = headProj(H, d * MF.eyeAz + look.x * .05, MF.eyeEl + look.y * .03);
    if (eye.z < .12) continue;
    const fx = clamp(eye.f, .2, 1), rx = s * MF.eyeRx * fx, ry = s * MF.eyeRy * (H.cc * .9 + .1) * (1 + .05 * d * Math.sin(H.yaw));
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
    const lw = s * .055;
    brush([{ x: eye.x - rx * 1.35, y: ly - slant * ry + ry * .12 }, { x: eye.x, y: ly - ry * .06 }, { x: eye.x + rx * 1.35, y: ly + slant * ry + ry * .12 }], lw, INK, { min: .35 });
    if (C.lashes && open > .3) brush([{ x: eye.x + d * rx * 1.05, y: ly + ry * .1 }, { x: eye.x + d * rx * 1.6, y: ly - ry * .2 }], s * .03, INK);
    if (AG.bags) { // bags + crow's feet
      brush([{ x: eye.x - rx * 1.1, y: eye.y + ry * 1.3 }, { x: eye.x, y: eye.y + ry * 1.55 }, { x: eye.x + rx * 1.1, y: eye.y + ry * 1.3 }], s * .025, 'rgba(120,70,60,.45)');
    }
  }
  if (AG.wrinkles) for (const d of [-1, 1]) { const c = headProj(H, d * .64, .0); if (c.z > .2) for (let k = -1; k <= 1; k++) brush([{ x: c.x, y: c.y + k * s * .07 }, { x: c.x + d * Math.sign(c.f) * s * .12 * c.f, y: c.y + k * s * .1 }], s * .022, 'rgba(120,70,60,.5)'); }
  // brows
  for (const d of [-1, 1]) {
    const raise = (d < 0 ? E.bA : E.bB) ?? E.b ?? 0, ang = (d < 0 ? E.aA : E.aB) ?? E.a ?? 0;
    const pts = [-1, 0, 1].map(k => { const inner = k * d < 0; const e = MF.browEl + raise * .1 + (inner ? ang * .07 : -ang * .035) + (k === 0 ? .025 : 0); return headProj(H, d * MF.browAz + k * .17, e, 1.01); });
    if (pts[1].z < .1) continue;
    if (C.brows === 'bushy') { brush(pts, s * .15, C.browCol || '#a8a199', { min: .4 }); brush(pts.map(q => ({ x: q.x, y: q.y - s * .02 })), s * .07, C.browHi || '#e7e2da', { min: .3 }); }
    else brush(pts, s * .085, C.browCol || C.hairDk, { min: .3 });
  }
  // nose (protrudes off the sphere)
  const n0 = headProj(H, 0, -.02, 1.0), n1p = headProj(H, 0.02, -.15, MF.noseR), n2 = headProj(H, .09 * Math.sign(Math.sin(H.yaw) || 1), -.21, 1.0);
  if (n1p.z > 0) {
    if (Math.abs(Math.sin(H.yaw)) > .18) brush([n0, n1p, n2], s * .05, INK, { min: .3 });
    else brush([{ x: n1p.x - s * .06, y: n1p.y - s * .02 }, { x: n1p.x, y: n1p.y + s * .04 }, { x: n1p.x + s * .07, y: n1p.y - s * .01 }], s * .045, 'rgba(42,26,20,.8)');
  }
  // mouth
  drawMouth(C, H, E, s);
  if (AG.wrinkles) for (const d of [-1, 1]) { const a = headProj(H, d * .2, -.22), b = headProj(H, d * .32, -.5); if (a.z > .25) brush([a, mix2(a, b, .5), b], s * .025, 'rgba(120,70,60,.4)'); }
  if (C.facial) FACIAL[C.facial](C, H, s, E);
}
function drawMouth(C, H, E, s) {
  const m = E.mouth || C.mouth || 'neutral', mo = E.mo == null ? .5 : E.mo;
  const e0 = C.mouthEl ?? MASTER.face.mouthEl;
  const pt = (u, e, R = 1) => headProj(H, u, e, R);
  const c = pt(0, e0); if (c.z < .1) return;
  const W0 = ({ smile: .3, grin: .3, open: .22, o: .09, frown: .22, smirk: .24, talk: .2, neutral: .16, flat: .2 }[m] || .2) * (FACE_STYLE === 'iconic' ? .72 : 1) * (C.mouthK || 1);
  const line = f => [-1, -.5, 0, .5, 1].map(u => pt(u * W0, e0 + f(u)));
  if (FACE_STYLE === 'iconic' && m === 'o') { const p = ellPath(c.x, c.y + s * .02, s * .055 * clamp(c.f, .4, 1), s * .07 * (.6 + mo * .6), { seed: 5, irr: .03, n: 14 }); g.fillStyle = ICONIC.eye; g.fill(p); return; }
  if (m === 'neutral' || m === 'flat') brush(line(u => .012 * u * u), s * .055, INK);
  else if (m === 'smile' && FACE_STYLE === 'iconic') brush(line(u => -.07 * (1 - u * u)), s * .055, INK);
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
  if (FACE_STYLE === 'iconic') { paint(path, C.facialCol || '#dcd6ce', { lw: s * .05 }); return; }
  paint(path, C.facialCol || '#dcd6ce', { lw: s * .045, after() {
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
      for (let k = 0; k < 2; k++) { const a = .6 + k * 2.6; brush(ellPts(bx, by, r * (.7 - k * .2), r * (.6 - k * .17), { a0: a, a1: a + 2, n: 8, irr: 0, seed: k }), s * .03, C.hairDk); }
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
    // a few static part lines (simple solid hair shape: no strands, no sheen)
    for (let i = 0; i < 8; i++) {
      const phi = -Math.PI + (i + .5) / 8 * Math.PI * 2;
      const e1 = PRIYA_HAIRLINE(phi);
      const pts = [0, .5, 1].map(u => headProj(H, phi, lerp(1.4, e1 + .12, u), 1.05 - u * .02));
      if (pts[2].z < -.05 || pts[1].z < -.05) continue;
      brush(pts, s * .03, 'rgba(30,14,6,.45)', { min: .1 });
    }
  } });
  g.restore();
  // side locks in front of the ears + flyaways
  for (const d of [-1, 1]) {
    const a = headProj(H, d * 1.18, .2, 1.05), b = headProj(H, d * 1.27, -.15, 1.05), c = headProj(H, d * 1.2, -.42, 1.04);
    if (b.z < .05) continue;
  }   // (iconic style: no side locks or flyaways; the hair is one solid static cap)
  if (bun.z >= 0) drawBun();
}
function drawOldBackHair(C, H, s, t, layer) {
  const brimPts = (R0 = 1.02) => {
    const outer = [], inner = [];
    for (let i = 0; i <= 16; i++) { const u = -1.2 + i / 16 * 2.4, R = 1.04 + .46 * Math.pow(Math.cos(u * 1.2), 2); outer.push(headProj(H, u, .32 - .09 * Math.pow(Math.cos(u), 2), R)); }
    for (let i = 16; i >= 0; i--) { const u = -1.2 + i / 16 * 2.4; inner.push(headProj(H, u, .37 - .04 * Math.pow(Math.cos(u), 2), 1.04)); }
    return { outer, inner };
  };
  const front = headProj(H, 0, .3, 1.5);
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
  } });
  const btn = headProj(H, 0, 1.5, 1.14);
  if (btn.z > 0) paint(ellPath(btn.x, btn.y, s * .09, s * .07, { n: 10, seed: 3 }), C.capDk, { lw: s * .03 });
  if (front.z >= 0) drawBrim();
}


/* ============================== WARDROBE: TOPS ============================== */
// sleeves are always the master skin limb plus a cloth thickness, so arm silhouettes match across the cast
function skinArm(C, R, A, far, from = .3) {
  const s = R.s, r = MASTER.arm.skinR;
  const arm = tube([mix2(A.sh, A.el, from), A.el, A.wr], r.map(v => v * s), { seed: A.d });
  paint(arm, far ? shade(C.skin, .9) : C.skin, { b: { x: A.el.x, y: A.el.y, r: s }, shadeK: .45, lw: s * .045 });
  rimPass(arm, s / 160);
}
function clothArm(C, R, A, far, col, tex, end = 1, extra = MASTER.arm.sleeve) {
  const s = R.s, r = MASTER.arm.skinR, pts = end >= 1 ? [A.sh, A.el, A.wr] : [add(A.sh, { x: 0, y: -.04 * s }), mix2(A.sh, A.el, end * 2)];
  const rad = end >= 1 ? [r[0] + extra, r[1] + extra * .75, r[2] + extra * .75] : [r[0] + extra * .9, r[0] + extra * .6];
  const path = tube(pts, rad.map(v => v * s), { seed: A.d + 2 });
  paint(path, far ? shade(col, .86) : col, { b: { x: A.sh.x, y: A.sh.y, r: s * .9 }, shadeK: .6, tex, texA: .5, texO: { scale: s / 85 }, lw: s * MASTER.line.limb });
  rimPass(path, s / 140);
  return path;
}
TOPS['polo-apron'] = {
  arm(C, R, A, far) {
    const s = R.s;
    skinArm(C, R, A, far);
    clothArm(C, R, A, far, C.shirt, TEX.fabric, .26);
    const sm = mix2(A.sh, A.el, .52), a0 = Math.atan2(A.el.y - A.sh.y, A.el.x - A.sh.x) - Math.PI / 2;
    brush([add(sm, rot({ x: -.2 * s, y: -.02 * s }, a0)), add(sm, rot({ x: .2 * s, y: -.02 * s }, a0))], s * .04, 'rgba(10,30,30,.4)');
  },
  torso(C, R, F) {
    const { s, lat, sb, wF, hw, waist, hipw, T, tl, back, body, cx, cy, ctr } = F;
    paint(body, C.shirt, { b: { x: cx, y: cy, r: 1.3 * s }, tex: TEX.fabric, texA: .5, texO: { scale: s / 80 }, lw: s * MASTER.line.body,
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
          g.fillStyle = INK; g.font = `800 ${.13 * s}px Inter`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(C.tag || '', 0, .01 * s);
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
  },
};
TOPS['cardigan'] = {
  arm(C, R, A, far) {
    const s = R.s;
    clothArm(C, R, A, far, C.card, TEX.knit, 1, .085);
    const d = norm2({ x: A.wr.x - A.el.x, y: A.wr.y - A.el.y }), n = { x: -d.y, y: d.x };
    const c0 = add(A.wr, d, -.2 * s);
    const cuff = poly([add(c0, n, .2 * s), add(c0, n, -.2 * s), add(add(A.wr, n, -.19 * s), d, -.02 * s), add(add(A.wr, n, .19 * s), d, -.02 * s)]);
    paint(cuff, far ? shade(C.cardDk, .9) : C.cardDk, { lw: s * .04 });
    for (let k = -3; k <= 3; k++) brush([add(c0, n, k * .05 * s), add(A.wr, n, k * .05 * s)], s * .018, 'rgba(255,255,255,.12)', { raw: true, min: 1 });
  },
  torso(C, R, F) {
    const { s, lat, sb, wF, hw, waist, hipw, T, tl, back, body, cx, cy, ctr } = F;
    paint(body, C.card, { b: { x: cx, y: cy, r: 1.3 * s }, tex: TEX.knit, texA: .55, texO: { scale: s / 90 }, lw: s * MASTER.line.body,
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
  },
};

/* ============================== WARDROBE: HAIR / HEADWEAR ============================== */
HAIR_STYLES['bun'] = { hairline: PRIYA_HAIRLINE, shadowLine: PRIYA_HAIRLINE, draw: drawPriyaBackHair };
HAIR_STYLES['flatcap-tufts'] = { hairline: OLD_HAIRLINE, shadowLine: OLD_CAPLINE, draw: drawOldBackHair };
FACIAL['mustache'] = drawMustache;

/* ---------- full character ---------- */
function drawChar(Cname, Pz, E, t) {
  const C = CHARS[Cname];
  const R = buildRig(C, Pz, t);
  const p = R.p;
  if (!p.noShadow) {
    const sa = p.shadowA || .5;
    contactShadow(R.hip.x, p.y + .04 * R.s, 1.25 * R.s, .3 * R.s, sa * .55);
    if (!p.noLegs) R.legs.forEach((L, i) => {                     // each foot gets its own occlusion, fading as it lifts
      const gp = (i === 0 ? (p.gndA || p.fA) : (p.gndB || p.fB)) || { x: L.ankle.x, y: p.y };
      const lift = L.lift != null && (p.fA || p.fB) ? clamp(L.lift) : clamp((p.y - MASTER.ankleH * R.s - L.ankle.y) / (.5 * R.s));
      contactShadow(gp.x + R.sb * .2 * R.s, gp.y + .02 * R.s, .5 * R.s * (1 - lift * .4), .12 * R.s, sa * (1 - lift * .85));
    });
  }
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
