'use strict';
/* ============================== ACTORS ==============================
   An Actor is a character placed in WORLD space (cm) with a timeline of
   performance: walks with planted feet, turns, gaze, hand gestures,
   expressions and held props. Everything is a pure function of time t, so
   any frame can be rendered in any order (parallel rendering).
   Coordinates: x right, y up, z into the set. Heading θ (rad): facing
   direction (sin θ, cos θ) in x/z, i.e. θ = 0 faces +z.                    */
const GAIT = { step: 50, speed: 105, footW: 10.5, lift: 9, accel: .42 };
const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const headingOf = (dx, dz) => Math.atan2(dx, dz);
const smoothK = x => { x = clamp(x); return x * x * (3 - 2 * x); };
// distance along a walk for a trapezoid speed profile with cosine ramps (no velocity jumps)
function walkProfile(T, ta) {
  const vm = 1 / (T - ta);
  return tau => {
    tau = clamp(tau, 0, T);
    const ramp = x => x / 2 - ta / (2 * Math.PI) * Math.sin(Math.PI * x / ta);
    if (tau < ta) return vm * ramp(tau);
    if (tau > T - ta) return 1 - vm * ramp(T - tau);
    return vm * (ta / 2 + (tau - ta));
  };
}
// critically damped response kernel samples (stateless spring by convolution over the input history)
function kernel(omega, n = 28) {
  const out = [], span = 7 / omega; let sum = 0;
  for (let i = 0; i < n; i++) { const tau = (i + .5) / n * span, w = omega * omega * tau * Math.exp(-omega * tau); out.push([tau, w]); sum += w; }
  return out.map(([tau, w]) => [tau, w / sum]);
}
const K_EYE = kernel(24), K_HEAD = kernel(6.5), K_HEAD_SLOW = kernel(4.2);

class Actor {
  constructor(id, o = {}) {
    this.id = id; this.C = CHARS[id];
    this.start = { pos: o.pos || [0, 0], heading: o.heading || 0 };
    this.moves = []; this.gazes = []; this.hands = { A: [], B: [] }; this.faces = []; this.extra = o.extra || {};
    this.floor = o.floor || 0;          // world height of the surface the actor stands on (upper floors)
  }
  /* ---------- performance authoring ---------- */
  _end() { const m = this.moves[this.moves.length - 1]; if (!m) return { pos: this.start.pos, heading: this.start.heading, t: -1e9 }; return { pos: m.to, heading: m.headingEnd, t: m.t1 }; }
  place(t0, pos, heading) { this.moves.push({ type: 'place', t0, t1: t0, from: pos, to: pos, headingEnd: heading == null ? this._end().heading : heading }); return this; }
  walk(t0, to, o = {}) {
    const e = this._end(), from = e.pos, dx = to[0] - from[0], dz = to[1] - from[1], D = Math.hypot(dx, dz);
    const speed = o.speed || GAIT.speed, ta = Math.min(o.accel || GAIT.accel, D / speed);
    const T = D / speed + ta, n = Math.max(1, Math.round(D / (o.step || GAIT.step))), L = D / n;
    const hd = headingOf(dx, dz);
    this.moves.push({ type: 'walk', t0, t1: t0 + T, T, from, to, D, n, L, dir: [dx / D, dz / D], h0: e.heading, headingEnd: o.endHeading == null ? hd : o.endHeading, hd, prof: walkProfile(T, ta), lead: o.lead || 'A' });
    return this;
  }
  turn(t0, heading, dur = .5) { const e = this._end(); this.moves.push({ type: 'turn', t0, t1: t0 + dur, from: e.pos, to: e.pos, h0: e.heading, headingEnd: heading }); return this; }
  // target: [x,y,z] | Actor | function(t)->[x,y,z] | null (straight ahead). o.head: share of the turn done by the head (0..1)
  look(t0, target, o = {}) { this.gazes.push({ t0, target, head: o.head == null ? 1 : o.head, slow: !!o.slow }); this.gazes.sort((a, b) => a.t0 - b.t0); return this; }
  // hand keys: { t, to: [x,y,z] | fn(t) | null(rest), pose, dur, ease, elbow }
  hand(side, keys) { this.hands[side].push(...keys); this.hands[side].sort((a, b) => a.t - b.t); return this; }
  face(t0, E, dur = .25) { this.faces.push({ t0, E, dur }); this.faces.sort((a, b) => a.t0 - b.t0); return this; }

  /* ---------- evaluation ---------- */
  // body state: hip position, heading, planted feet (world), lift, speed
  body(t) {
    let pos = this.start.pos, heading = this.start.heading, m = null;
    for (const mv of this.moves) { if (mv.t0 <= t) m = mv; }
    const right = h => [Math.cos(h), -Math.sin(h)];         // the actor's right-hand side in x/z
    const W = GAIT.footW;
    const stand = (p, h) => { const r = right(h); return [{ p: [p[0] + r[0] * W, p[1] + r[1] * W], lift: 0 }, { p: [p[0] - r[0] * W, p[1] - r[1] * W], lift: 0 }]; };
    if (!m) return { pos, heading, feet: stand(pos, heading), speed: 0, moving: false, q: 0 };
    if (m.type === 'place' || t >= m.t1) {
      return { pos: m.to, heading: m.headingEnd, feet: stand(m.to, m.headingEnd), speed: 0, moving: false, settle: t - m.t1, q: 0 };
    }
    if (m.type === 'turn') {
      const k = smoothK((t - m.t0) / (m.t1 - m.t0)), h = m.h0 + wrapA(m.headingEnd - m.h0) * k;
      const f = stand(m.from, h);
      f[0].lift = Math.max(0, Math.sin(Math.PI * clamp(k * 2))) * .5; f[1].lift = Math.max(0, Math.sin(Math.PI * clamp(k * 2 - 1))) * .5;   // little shuffle steps
      return { pos: m.from, heading: h, feet: f, speed: 0, moving: true, q: 0 };
    }
    // walk with planted feet
    const tau = t - m.t0, u = m.prof(tau) * m.D, L = m.L, n = m.n, D = m.D;
    const turnK = smoothK(tau / .32);
    const hW = m.h0 + wrapA(m.hd - m.h0) * turnK;
    const endK = smoothK((tau - (m.T - .3)) / .3);
    const hh = endK > 0 ? m.hd + wrapA(m.headingEnd - m.hd) * endK : hW;
    const plantsU = [[0], [0]];        // foot 0 = A (right), foot 1 = B (left)
    const lead = m.lead === 'A' ? 0 : 1;
    const steps = [];
    for (let k = 1; k <= n + 1; k++) {
      const foot = (k - 1 + lead) % 2, fromU = plantsU[foot][plantsU[foot].length - 1], toU = Math.min(k * L, D);
      let w0 = k === 1 ? 0 : (k - 1) * L - .1 * L, w1 = (k - 1) * L + .55 * L;
      if (k === n + 1) { w0 = D - .42 * L; w1 = D - .01; }
      if (k === n) w1 = Math.min(w1, D - .43 * L);
      steps.push({ foot, fromU, toU, w0, w1 }); plantsU[foot].push(toU);
    }
    const fu = [0, 0], lift = [0, 0]; let q = 0;
    for (const st of steps) {
      if (u >= st.w1) fu[st.foot] = st.toU;
      else if (u > st.w0) { const k = smoothK((u - st.w0) / (st.w1 - st.w0)); fu[st.foot] = lerp(st.fromU, st.toU, k); lift[st.foot] = Math.sin(Math.PI * k); q = Math.sin(Math.PI * k); }
    }
    const path = uu => [m.from[0] + m.dir[0] * uu, m.from[1] + m.dir[1] * uu];
    const r = right(m.hd);
    const feet = [0, 1].map(i => { const c = path(fu[i]), sd = i === 0 ? 1 : -1; return { p: [c[0] + r[0] * W * sd, c[1] + r[1] * W * sd], lift: lift[i], u: fu[i] }; });
    const pc = path(u);
    // lateral weight transfer toward the planted foot
    const stanceSide = lift[0] > lift[1] ? -1 : 1, sway = Math.max(lift[0], lift[1]) * 1.6 * stanceSide;
    const p2 = [pc[0] + r[0] * sway, pc[1] + r[1] * sway];
    const v = (m.prof(tau + .02) - m.prof(tau - .02)) / .04 * D;
    return { pos: p2, heading: hh, feet, speed: v, moving: true, q, fu, u, L };
  }
  headWorld(t) { const b = this.body(t); return [b.pos[0], EYE_H + this.floor, b.pos[1]]; }
  _target(tg, t) { if (!tg) return null; if (tg instanceof Actor) return tg.headWorld(t); if (typeof tg === 'function') return tg(t); return tg; }
  // desired gaze (relative yaw to body, pitch) at time t, before smoothing
  _gazeRaw(t) {
    let gz = null; for (const k of this.gazes) if (k.t0 <= t) gz = k;
    const b = this.body(t);
    if (!gz || !gz.target) return { yaw: 0, pitch: 0, head: 1 };
    const tp = this._target(gz.target, t), hx = b.pos[0], hz = b.pos[1];
    const yawW = headingOf(tp[0] - hx, tp[2] - hz), d = Math.hypot(tp[0] - hx, tp[2] - hz);
    return { yaw: wrapA(yawW - b.heading), pitch: Math.atan2(tp[1] - EYE_H - this.floor, d), head: gz.head, slow: gz.slow };
  }
  gaze(t) {
    const conv = (K, f) => K.reduce((a, [tau, w]) => a + f(t - tau) * w, 0);
    const slow = this._gazeRaw(t).slow;
    const KH = slow ? K_HEAD_SLOW : K_HEAD;
    const eyeYaw = conv(K_EYE, x => clamp(this._gazeRaw(x).yaw, -1.9, 1.9)), eyePitch = conv(K_EYE, x => this._gazeRaw(x).pitch);
    const headYaw = conv(KH, x => { const r = this._gazeRaw(x); return clamp(r.yaw * r.head, -1.25, 1.25); });
    const headPitch = conv(KH, x => { const r = this._gazeRaw(x); return clamp(r.pitch * r.head * .8, -.6, .5); });
    return { headYaw, headPitch, eyeX: clamp((eyeYaw - headYaw) / .22, -1.8, 1.8), eyeY: clamp((eyePitch - headPitch) / .3, -1.4, 1.4) };
  }
  // hand target at time t: { to:[x,y,z]|null, w, pose, elbow }
  handAt(side, t) {
    const ks = this.hands[side]; if (!ks.length) return null;
    let i = -1; for (let j = 0; j < ks.length; j++) if (ks[j].t <= t) i = j;
    if (i < 0) return null;
    const k = ks[i], prev = ks[i - 1], dur = k.dur == null ? .35 : k.dur;
    const e = (k.ease || ease)(clamp((t - k.t) / dur));
    const P0 = prev ? this._target(prev.to, t) : null, P1 = this._target(k.to, t);
    const pose = e > (k.poseAt == null ? .55 : k.poseAt) ? (k.pose || 'rest') : (prev && prev.pose) || 'rest';
    const elbow = k.elbow || (prev && prev.elbow) || null;
    if (!P0 && !P1) return null;
    const ang = e > .3 ? k.ang : prev && prev.ang;                 // optional explicit screen angle of the hand (e.g. finger straight down)
    if (!P0) return { to: P1, w: e, pose, elbow, ang };
    if (!P1) return { to: P0, w: 1 - e, pose, elbow: prev.elbow };
    return { to: V3.lerp(P0, P1, e), w: 1, pose, elbow, ang };
  }
  exprAt(t) {
    const E = {};
    for (const f of this.faces) {
      if (f.t0 > t) break;
      const k = smoothK((t - f.t0) / f.dur);
      for (const key in f.E) {
        const v = f.E[key];
        if (typeof v === 'number') E[key] = lerp(E[key] == null ? (key === 'lid' ? this.C.lid : key === 'mo' ? .5 : 0) : E[key], v, k);
        else if (k > .5 || E[key] == null) E[key] = v;
      }
    }
    return E;
  }
  // screen-space horizontal velocity of the hip (for pendulum props)
  accel(t) { const b0 = this.body(t - .05), b1 = this.body(t), b2 = this.body(t + .05); return [(b2.pos[0] - 2 * b1.pos[0] + b0.pos[0]) / .0025, (b2.pos[1] - 2 * b1.pos[1] + b0.pos[1]) / .0025]; }

  /* ---------- drawing ---------- */
  // returns a scene drawable sorted by view depth
  drawable(cam, t, o = {}) {
    const b = this.body(t);
    return { at: [b.pos[0], 80 + this.floor, b.pos[1]], draw: () => this.draw(cam, t, o) };
  }
  draw(cam, t, o = {}) {
    const b = this.body(t), C = this.C;
    const yawC = cam.yaw * D2R;
    const by = wrapA(Math.PI - b.heading + yawC);
    const F = this.floor, hip = cam.p(b.pos[0], F, b.pos[1]);
    const s = HR * hip.s;
    const gz = this.gaze(t);
    const hy = wrapA(by - gz.headYaw);
    const camH = cam.pos.y - EYE_H - F, dist = Math.hypot(cam.pos.x - b.pos[0], cam.pos.z - b.pos[1]);
    const ce = Math.atan2(camH, dist);
    // feet: lifted foot targets and their ground points
    const fp = b.feet.map(f => cam.p(f.p[0], F + f.lift * GAIT.lift, f.p[1]));
    const gp = b.feet.map(f => cam.p(f.p[0], F, f.p[1]));
    // world shadow from the set's key light, then the character
    if (!o.noShadow) groundShadow(cam, b.pos[0], b.pos[1], 34, 26, .3, { h: 150, y: F });
    const Pz = {
      x: hip.x, y: hip.y, s, by, hy, ce, hp: -gz.headPitch * .7, moving: b.moving,
      fA: fp[0], fB: fp[1], gndA: gp[0], gndB: gp[1], liftA: b.feet[0].lift, liftB: b.feet[1].lift,
      lean: (b.speed || 0) / 105 * .05 * Math.sin(by) + (o.lean || 0),
      bob: b.moving && b.q != null ? (-.06 * b.q + .02) : 0,
      armSwing: b.moving && b.fu ? -((b.fu[0] - b.fu[1]) / (b.L || 50)) * .32 : 0,
      shadowA: o.shadowA || .45, noShadow: o.noShadow, idle: 1,
    };
    // hands
    for (const side of ['A', 'B']) {
      const h = this.handAt(side, t);
      if (h) {
        const sp = cam.p(...h.to);
        Pz['h' + side] = { x: sp.x, y: sp.y }; Pz['h' + side + 'w'] = h.w; Pz['g' + side] = h.pose;
        if (h.elbow) Pz['e' + side] = h.elbow;
        if (h.ang != null) Pz['ang' + side] = h.ang;
      }
      // held props
      const held = (o.props || []).filter(pr => pr.heldBy(t) && pr.heldBy(t).actor === this && pr.heldBy(t).side === side);
      if (held.length) {
        Pz['g' + side] = held[0].heldBy(t).grip || Pz['g' + side] || 'grip';
        Pz['prop' + side] = (A, R) => held.forEach(pr => pr.drawHeld(cam, A, R, t, this));
      }
    }
    if (o.armsBehind != null) Pz.armsBehind = o.armsBehind;
    else if (Math.cos(by) < -.55 && (Pz.hA || Pz.hB)) Pz.armsBehind = true;   // back to camera: hands working in front are hidden by the body
    Object.assign(Pz, o.pose || {});
    const E = Object.assign({}, this.exprAt(t));
    E.look = { x: -gz.eyeX * Math.sign(Math.cos(hy) || 1), y: gz.eyeY };
    if (o.face) Object.assign(E, o.face);
    return drawChar(this.id, Pz, E, t);
  }
}
// grip point of a hand in screen space (matches drawHand's local hand frame)
function gripPoint(A, R, kind = 'pinch') {
  const s = R.s * MASTER.hand, dir = norm2({ x: A.wr.x - A.el.x, y: A.wr.y - A.el.y });
  const ang = A.ang != null ? A.ang : Math.atan2(dir.y, dir.x);
  const flip = (A.d * (R.cb >= 0 ? 1 : -1) * (dir.y >= 0 ? 1 : -1)) > 0 ? 1 : -1;
  const lp = kind === 'pinch' ? { x: .44, y: -.1 } : kind === 'point' ? { x: .68, y: -.05 } : { x: .26, y: 0 };
  const v = rot({ x: lp.x * s, y: lp.y * s * flip }, ang);
  return { x: A.wr.x + v.x, y: A.wr.y + v.y, ang, flip };
}

/* ============================== PROPS ==============================
   A prop is always somewhere: held in an actor's hand or resting at a world
   position. keys: { t, hold: { actor, side, grip } } | { t, at:[x,y,z], ang, flat }
   Transitions are choreographed so the hand is at the rest position at the
   moment of release (no popping); a landing gets a small settle spring.     */
class Prop {
  constructor(o) { Object.assign(this, { keys: [], size: 1 }, o); this.keys.sort((a, b) => a.t - b.t); }
  key(t) { let k = this.keys[0]; for (const q of this.keys) if (q.t <= t) k = q; return k; }
  heldBy(t) { const k = this.key(t); return k && k.hold ? k.hold : null; }
  // drawn from inside the hand callback: between the forearm and the fingers
  drawHeld(cam, A, R, t, actor) {
    const k = this.key(t), gp = gripPoint(A, R, k.hold.grip || 'pinch');
    const pxcm = R.s / HR;
    this.paint({ x: gp.x, y: gp.y, k: pxcm, t, held: true, actor, A, R, grip: gp, since: t - k.t, cam });
  }
  drawable(cam, t) {
    const k = this.key(t); if (!k || k.hold) return null;
    return { at: k.at, draw: () => {
      const p = cam.p(...k.at); if (p.z < 5) return;
      const v = cam.view(...k.at), elev = Math.atan2(-v.Y, Math.hypot(v.X, v.Z));
      this.paint({ x: p.x, y: p.y, k: p.s, t, held: false, ang: k.ang || 0, flat: clamp(Math.sin(Math.abs(elev)) * 1.25, .22, 1), since: t - k.t, cam });
    } };
  }
}

/* ============================== SCENE ==============================
   Collects drawables and paints them far → near by camera depth.          */
function renderScene(cam, items) {
  const list = items.filter(Boolean).map(it => ({ it, z: it.z != null ? it.z : cam.view(...it.at).Z }));
  list.sort((a, b) => b.z - a.z);
  for (const { it } of list) it.draw();
}
