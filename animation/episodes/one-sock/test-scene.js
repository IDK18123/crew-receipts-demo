'use strict';
/* ============================================================================
   ONE SOCK — 5-second test scene (film time 4.1 → 9.1 s)
   "Every night, the same old man drops off one sock."
   Built entirely on the series engine: master-model actors with planted
   walks, gaze springs and grips; persistent props; camera presets; the
   laundromat lighting rig; depth-sorted scene with occluder reveal passes.
   ============================================================================ */
const TEST_SCENE = { from: 4.1, to: 9.1, shots: [], film: [] };   // film: continuation shots used only in the full film (9.1 → 11.3 s)
(() => {
  const T0 = TEST_SCENE.from, L = tau => T0 + tau;          // local beat time → film time
  // ---- world anchors (cm) ----
  const CTR = { x0: 10, x1: 290, z0: 520, z1: 580, h: 74, top: 74.6 };
  const PRIYA_AT = [150, 603], OLD_STOP = [166, 492];
  const SOCK_REST = [172, 74.6, 514], BELL_AT = [198, 74.6, 523], TOWEL_REST = [151, 74.6, 573];
  const RING = L(3.62), DOOR_RING = L(.56), DOOR_RING2 = L(6.62);
  const EXIT_FROM = [106, 112];

  /* ---------------- cast performance ---------------- */
  const old = new Actor('old', { pos: [86, -80], heading: .06 });
  const pri = new Actor('priya', { pos: PRIYA_AT, heading: Math.PI });
  // walk in through the door; ellipsis at the cut to the OTS; final steps to the counter
  old.walk(L(0), [104, 300], { speed: 108 });
  old.place(L(1.9), [156, 418], headingOf(OLD_STOP[0] - 156, OLD_STOP[1] - 418));
  old.walk(L(1.9), OLD_STOP, { speed: 92, step: 44, endHeading: 0 });
  old.face(L(0), { lid: .72, b: .12, mouth: 'flat' });
  old.look(L(0), null).look(L(.95), pri, { head: .45 }).look(L(1.55), null);
  old.look(L(1.9), pri, { head: .7 }).look(L(2.5), SOCK_REST, { head: .85 }).look(L(3.33), BELL_AT, { head: .45 }).look(L(3.78), pri, { head: .9, slow: true });
  old.face(L(3.8), { lid: .78, b: .3, mouth: 'flat' });
  // job done: he turns for the door and leaves (ellipsis at the cut to the wide, then out through the door)
  old.turn(L(4.5), headingOf(EXIT_FROM[0] - OLD_STOP[0], EXIT_FROM[1] - OLD_STOP[1]), .5);
  old.walk(L(5.0), [128, 300], { speed: 100 });
  old.place(L(6.1), EXIT_FROM, headingOf(-10, -100));
  old.walk(L(6.1), [96, -95], { speed: 118 });
  old.look(L(4.45), null);
  old.face(L(4.6), { lid: .74, b: .15, mouth: 'flat' });
  // right hand (A) carries the sock: anticipation lift → lay it down → release → tap the bell → rest
  old.hand('A', [
    { t: L(2.42), to: [180, 106, 498], pose: 'pinch', dur: .36, ease: x => easeOutBack(x, 1.6) },
    { t: L(2.86), to: [173, 80, 509], pose: 'pinch', dur: .4, ease },
    { t: L(3.3), to: [182, 86, 505], pose: 'open', dur: .14, poseAt: 0 },
    { t: L(3.4), to: [198, 110, 519], pose: 'point', dur: .18, ang: Math.PI / 2, elbow: { x: .6, y: .3 } },   // hover over the bell…
    { t: L(3.58), to: [198, 98, 522], pose: 'point', dur: .045, ease: easeIn, ang: Math.PI / 2 },              // …tap (fingertip on the dome)
    { t: L(3.67), to: [197, 111, 518], pose: 'point', dur: .2, ease: easeOut, ang: Math.PI / 2 },
    { t: L(3.98), to: null, pose: 'rest', dur: .55 },
  ]);
  // Priya: finishing a towel fold, the door chime pulls her attention, she lays the towel down while watching him
  pri.hand('A', [
    { t: -10, to: [136, 104, 591], pose: 'grip' },
    { t: L(.05), to: [159, 106, 590], pose: 'grip', dur: .42 },                          // brings her corner across: fold
    { t: L(.95), to: [146, 79, 576], pose: 'grip', dur: .42, elbow: { x: -.25, y: 1 } },                           // lowers it onto the counter
    { t: L(1.39), to: [145, 78.5, 574], pose: 'open', dur: .1, poseAt: 0 },             // lets go, hand rests on it
    { t: L(1.5), to: null, pose: 'rest', dur: .38 },
  ]);
  pri.hand('B', [
    { t: -10, to: [164, 104, 591], pose: 'grip' },
    { t: L(.05), to: [163, 106, 590], pose: 'grip', dur: .42 },
    { t: L(.95), to: [157, 79, 576], pose: 'grip', dur: .42, elbow: { x: .25, y: 1 } },
    { t: L(1.39), to: [158, 78.5, 574], pose: 'open', dur: .1, poseAt: 0 },
    { t: L(1.53), to: null, pose: 'rest', dur: .38 },
  ]);
  pri.look(-10, [150, 92, 588], { head: .8 });
  pri.look(L(.66), [104, 150, 0], { head: .3 });                     // eyes flick to the chime first…
  pri.look(L(.86), old, { head: 1, slow: true });                    // …then the head follows and tracks him
  pri.look(L(3.0), SOCK_REST, { head: .75 });
  pri.look(L(4.32), old, { head: .8, slow: true });
  pri.face(-10, { lid: .74, mouth: 'neutral' });
  pri.face(L(.68), { lid: .86, b: .35 }, .2);
  pri.face(L(1.5), { lid: .8, b: .1 }, .4);
  pri.face(L(3.05), { lid: .66, b: -.05, mouth: 'flat' }, .3);
  pri.face(L(4.34), { lid: .9, bB: 1.35, bA: -.15, aA: -.35, mouth: 'smirk', blush: .28 }, .22);
  pri.look(L(5.0), SOCK_REST, { head: .9 });                          // overhead insert: she looks down at the lone sock
  pri.look(L(5.75), old, { head: .9, slow: true });                   // …then after him as he goes
  pri.face(L(5.05), { lid: .72, b: .2, mouth: 'flat' }, .3);
  pri.face(L(6.3), { lid: .92, b: .55, mouth: 'neutral' }, .25);     // curiosity: she's going to follow
  pri.turn(L(6.55), Math.PI * .62, .45);
  pri.walk(L(6.8), [196, 598], { speed: 80, step: 42 });

  /* ---------------- props (always somewhere) ---------------- */
  const sockProp = new Prop({ name: 'sock', keys: [{ t: -10, hold: { actor: old, side: 'A', grip: 'pinch' } }, { t: L(3.27), at: SOCK_REST, lie: [.25, 0, 1] }],
    paint(o) { paintSock(o, this); } });
  const towel = new Prop({ name: 'towel', keys: [{ t: -10, hold: { actor: pri, side: 'B', grip: 'grip' } }, { t: L(1.37), at: TOWEL_REST }],
    paint(o) { paintTowel(o, this); } });
  const bellProp = new Prop({ name: 'bell', keys: [{ t: -10, at: BELL_AT }], paint(o) { const p = o; bell(p.x, p.y, p.k * .18, o.t >= RING ? o.t - RING : 2); } });
  const tipProp = new Prop({ name: 'tips', keys: [{ t: -10, at: [52, 74.6, 548] }], paint(o) { tipJar(o.x, o.y, o.k * .55); } });
  const PROPS = [sockProp, towel, bellProp, tipProp];
  TEST_SCENE.cast = { old, pri }; TEST_SCENE.props = PROPS;   // exposed for QC tooling
  const ON_COUNTER = new Set([sockProp, towel, bellProp, tipProp]);

  // affine basis for a flat object lying on a horizontal world plane at point P, long axis along dir (unit x/z)
  function planeBasis(cam, P, dir, unit) {
    const c = cam.p(...P), a = cam.p(P[0] + dir[0] * unit, P[1], P[2] + dir[2] * unit), b = cam.p(P[0] - dir[2] * unit, P[1], P[2] + dir[0] * unit);
    return { o: c, by: { x: a.x - c.x, y: a.y - c.y }, bx: { x: b.x - c.x, y: b.y - c.y } };
  }
  const SOCK_UNIT = .29;  // cm per sock-drawing unit (sock is 96 units ≈ 28 cm)
  function paintSock(o, pr) {
    const st = SOCKS[0];
    let basis;
    const restB = planeBasis(o.cam, SOCK_REST, norm3(pr.keys[1].lie), SOCK_UNIT);
    if (!o.held) basis = restB;
    else {
      // hanging from the pinch with pendulum follow-through; lowers onto the counter and lies down as the hand descends
      const actor = o.actor, h = actor.handAt('A', o.t), acc = actor.accel(o.t);
      const swing = clamp(-acc[1] * .0009 - acc[0] * .0009, -.5, .5) + Math.sin(o.t * 7.6) * .07 * (actor.body(o.t).moving ? 1 : .25);
      const k = o.k * SOCK_UNIT, cs = Math.cos(swing), sn = Math.sin(swing);
      const hang = { o: { x: o.x, y: o.y }, bx: { x: k * cs, y: k * sn }, by: { x: -k * sn, y: k * cs } };
      const hy = h ? h.to[1] : 200, touch = smoothK((CTR.top + 30 - hy) / 26) * (h ? h.w : 0);
      const lie = planeBasis(o.cam, SOCK_REST, norm3(pr.keys[1].lie), SOCK_UNIT);
      // anchor glides onto the rest point in the last instant before release (no pop)
      const toRel = clamp(1 - (pr.keys[1].t - o.t) / .22);
      basis = { o: mix2(hang.o, lie.o, smoothK(toRel)), bx: mix2(hang.bx, lie.bx, touch), by: mix2(hang.by, lie.by, touch) };
    }
    if (!o.held) groundShadow(o.cam, SOCK_REST[0] + 8, SOCK_REST[2] - 2, 16, 7, .38, { y: SOCK_REST[1] + .1 });
    const settle = !o.held && o.since < .6 ? Math.exp(-o.since * 8) * Math.sin(o.since * 34) * .04 : 0;
    g.save(); g.transform(basis.bx.x, basis.bx.y, basis.by.x * (1 + settle), basis.by.y * (1 + settle), basis.o.x, basis.o.y);
    sock(-2, -4, 1, 0, st, { lw: 3.2 / Math.max(.4, Math.hypot(basis.bx.x, basis.bx.y)) });
    g.restore();
  }
  function norm3(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function paintTowel(o, pr) {
    const cam = o.cam;
    const col = '#f4efe6', stripe = 'rgba(74,167,189,.75)';
    if (!o.held) {
      // folded towel lying on the counter (two layers), slight settle
      const P = TOWEL_REST, c = (dx, dz, dy = 0) => cam.p(P[0] + dx, P[1] + dy, P[2] + dz);
      const sq = o.since < .5 ? 1 + Math.exp(-o.since * 9) * Math.sin(o.since * 30) * .05 : 1;
      groundShadow(cam, P[0], P[2], 14, 18, .35, { y: P[1] + .1 });
      // two terry layers with soft rounded edges; the fold is the rolled edge nearest Priya
      for (const [dy, sh, inset] of [[0, .82, 0], [2.4 * sq, 1, .8]]) {
        const pts = [c(-11 + inset, -14 + inset, dy), c(11 - inset, -14 + inset, dy), c(11.6 - inset, 0, dy), c(11 - inset, 14, dy), c(-11 + inset, 14, dy), c(-11.6 + inset, 0, dy)];
        const q = shape(pts, { wob: c(0, 0).s * .35, step: c(0, 0).s * 4, seed: 7 + dy });
        paint(q, shade(col, sh), { lw: 2.4, tex: TEX.knit, texA: .55, texO: { scale: .45 }, b: { x: c(0, 0, dy).x, y: c(0, 0, dy).y, r: c(0, 0).s * 18 } });
      }
      const s0 = c(-10.2, -9, 2.5), s1 = c(10.2, -9, 2.5); brush([s0, s1], Math.max(2, c(0, -9, 2.5).s * 2.6), stripe, { raw: true, min: 1 });
      const e0 = c(-11, 14, 1.2), e1 = c(11, 14, 1.2); brush([e0, e1], Math.max(2, c(0, 14, 1).s * 2.4), 'rgba(80,70,60,.28)', { raw: true, min: 1 });
      return;
    }
    // held between both hands: top edge from grip to grip, hangs down, drapes onto the counter as the hands descend
    const R = o.R, gA = gripPoint(R.arms[0], R, 'grip'), gB = gripPoint(R.arms[1], R, 'grip');
    const actor = o.actor, hA = actor.handAt('A', o.t), hB = actor.handAt('B', o.t);
    const hy = (hA.to[1] + hB.to[1]) / 2, folded = smoothK((o.t - L(.05)) / .42);
    const hangCm = lerp(34, 30, folded), avail = Math.max(0, hy - 2 - CTR.top), hangV = Math.min(hangCm, avail), lieCm = hangCm - hangV;
    const down = { x: 0, y: hangV * o.k * .95 };
    const sway = Math.sin(o.t * 2.3) * o.k * 1.2 * (1 - folded * .5);
    const midTop = mix2(gA, gB, .5);
    const bl = { x: gA.x + down.x + sway, y: gA.y + down.y }, br = { x: gB.x + down.x + sway, y: gB.y + down.y };
    // lying part runs away from Priya (-z) on the counter top, foreshortened by the camera
    const pz = cam.p(TOWEL_REST[0], CTR.top, TOWEL_REST[2]), pz2 = cam.p(TOWEL_REST[0], CTR.top, TOWEL_REST[2] - 10);
    const lieV = { x: (pz2.x - pz.x) / 10 * lieCm, y: (pz2.y - pz.y) / 10 * lieCm };
    const w = Math.hypot(gB.x - gA.x, gB.y - gA.y);
    const pts = [gA, mix2(gA, gB, .5), gB, br, { x: br.x + lieV.x, y: br.y + lieV.y }, { x: bl.x + lieV.x, y: bl.y + lieV.y }, bl];
    const path = shape(pts, { wob: o.k * .4, step: o.k * 6, seed: 5 });
    paint(path, col, { lw: 2.6, tex: TEX.fabric, texA: .7, texO: { scale: .7 }, b: { x: midTop.x, y: midTop.y + down.y / 2, r: w + down.y }, after() {
      const sy = lerp(.18, .3, folded);
      brush([{ x: gA.x + sway * .7, y: gA.y + down.y * (1 - sy) }, { x: gB.x + sway * .7, y: gB.y + down.y * (1 - sy) }], Math.max(3, o.k * 2.4), stripe, { raw: true, min: 1 });
      for (let i = 1; i < 4; i++) { const u = i / 4; brush([mix2(gA, gB, u), { x: lerp(bl.x, br.x, u + Math.sin(o.t + i) * .04), y: bl.y }], 1.6, 'rgba(60,50,40,.18)'); }
      if (folded > .5) brush([{ x: gA.x, y: gA.y + down.y * .5 }, { x: gB.x, y: gB.y + down.y * .55 }], 2, 'rgba(60,50,40,.22)');
    } });
  }

  /* ---------------- shared set drawing ---------------- */
  function doorState(t) {
    const open = easeOut(prog(t, L(.18), L(.62))) - ease(prog(t, L(2.0), L(2.7))) + easeOut(prog(t, L(6.22), L(6.66)));
    return { open: clamp(open), ring: t >= DOOR_RING2 ? t - DOOR_RING2 : t >= DOOR_RING ? t - DOOR_RING : -1 };
  }
  // the counter body; actors behind it are redrawn above the counter-top plane afterwards (reveal pass)
  function counterItem(cam) { return { z: cam.view(150, 40, 550).Z, isCounter: true, draw: () => counter(cam, { props: false }) }; }
  function revealAbove(cam, y, z, fn) {
    // screen half-plane above the projected line (y, z) across the set
    const a = cam.p(-600, y, z), b = cam.p(900, y, z);
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy), big = 5000;
    let nx = dy / l, ny = -dx / l; if (ny > 0) { nx = -nx; ny = -ny; }          // normal pointing up the screen
    const ext = (p, k) => ({ x: p.x + dx / l * k, y: p.y + dy / l * k });
    const A = ext(a, -big), B = ext(b, big);
    const clip = poly([A, B, { x: B.x + nx * big, y: B.y + ny * big }, { x: A.x + nx * big, y: A.y + ny * big }]);
    g.save(); g.clip(clip); fn(); g.restore();
  }
  // full set + cast for a camera at time t
  function stage(cam, t, o = {}) {
    const rig = applyRig('laundromat', cam, [150, 120, 500]);
    const ds = doorState(t);
    const outside = [old, pri].filter(a => a.body(t).pos[1] < 4);       // actors still on the street: seen only through the doorway
    const bg = () => {
      room(cam, t, { entrance: true, collect: o.collect = [] });
      entranceDoor(cam, t, ds.open, ds.ring, 'back');
      for (const a of outside) { g.save(); g.clip(doorQuad(cam)); applyRig(rig, cam, a.headWorld(t)); a.draw(cam, t, { props: PROPS, noShadow: true }); g.restore(); }
    };
    if (o.bgBlur) blurDraw(dof(o.bgBlur), bg); else bg();
    const furn = o.collect.map(it => ({ at: it.at, draw: () => o.bgBlur ? blurDraw(dof(o.bgBlur), it.draw) : it.draw() }));
    const ctr = counterItem(cam), cz = ctr.z;
    const actors = [[old, OLD_STOP[1] + 22], [pri, TOWEL_REST[2] - 3]];
    const leafAng = ds.open * 1.25, leafAt = [150 - Math.cos(leafAng) * 45, 115, Math.sin(leafAng) * 45 + 1];
    const items = [...furn, ctr, { at: leafAt, draw: () => entranceDoor(cam, t, ds.open, ds.ring, 'front') }];
    const behind = [];
    for (const [a, zLine] of actors) {
      const d = a.drawable(cam, t, { props: PROPS });
      const az = cam.view(...d.at).Z;
      if ((o.skip && o.skip.includes(a)) || outside.includes(a)) continue;
      const draw = () => { applyRig(rig, cam, d.at); if (o.blurActor === a) blurDraw(dof(o.actorBlur), d.draw); else d.draw(); };
      items.push({ at: d.at, draw });
      if (az > cz) behind.push(() => revealAbove(cam, CTR.top, zLine, () => { applyRig(rig, cam, d.at); a.draw(cam, t, { props: PROPS, noShadow: true }); }));
    }
    for (const pr of PROPS) {
      const d = pr.drawable(cam, t); if (!d) continue;
      const draw = () => { applyRig(rig, cam, d.at); d.draw(); };
      items.push(ON_COUNTER.has(pr) ? { z: cz - 1 - (cam.view(...d.at).Z) * 1e-4, draw } : { at: d.at, draw });
    }
    renderScene(cam, items);
    behind.forEach(f => f());
    return rig;
  }

  /* ---------------- shots ---------------- */
  // A · 3/4 wide from the back corner: deep staging, door chime, Priya foreground right
  TEST_SCENE.shots.push({ a: L(0), b: L(1.9), name: 'A-wide-34',
    setup() { return {}; },
    draw(lt, t) {
      // high three-quarter from the back corner: Priya foreground, the door deep in frame (vertical stacking for 9:16)
      const S0 = { pos: [64, 228, 884], target: [118, 96, 300], f: 1300, frame: [.48, .5] };
      const S1 = { pos: [78, 224, 878], target: [120, 98, 306], f: 1330, frame: [.48, .5] };
      const cam = shotCam(drift(move(S0, S1, lt / 1.9, { ease: x => x }), t, .6));
      const rig = stage(cam, t);
      dust(t, 26, 7, { a: .7 });
      finish(t, { grade: rig.grade, vig: rig.vig });
    } });
  // B · over Priya's shoulder: he arrives, lays the sock down, taps the bell
  TEST_SCENE.shots.push({ a: L(1.9), b: L(3.85), name: 'B-ots',
    setup() { return {}; },
    draw(lt, t) {
      const base = CAM.ots([PRIYA_AT[0], 0, PRIYA_AT[1]], [OLD_STOP[0], 0, OLD_STOP[1]], { side: -1, back: 118, lateral: 96, h: 222, th: 100, f: 1750, frame: [.34, .3] });
      const end = Object.assign({}, base, { pos: V3.add(base.pos, [-6, -3, -10]), target: V3.add(base.target, [4, -10, 0]), f: base.f * 1.04 });
      const cam = shotCam(drift(move(base, end, lt / 1.95), t, .5));
      const rig = stage(cam, t, { blurActor: pri, actorBlur: 3.5 });
      dust(t, 18, 9, { a: .5 });
      finish(t, { grade: rig.grade, vig: rig.vig });
    } });
  // C · close-up on Priya, three-quarter from the customer side: one sock. again.
  TEST_SCENE.shots.push({ a: L(3.85), b: L(5.0), name: 'C-closeup',
    setup() { return {}; },
    draw(lt, t) {
      const base = CAM.closeUp([PRIYA_AT[0], 0, PRIYA_AT[1]], 180, { off: 30, dist: 118, th: 132, f: 1500, frame: [.44, .36], el: 3 });
      const end = Object.assign({}, base, { pos: V3.add(base.pos, [3, 0, 6]), f: base.f * 1.035 });
      const cam = shotCam(drift(move(base, end, lt / 1.15), t, .4));
      const rig = stage(cam, t, { bgBlur: 3 });
      finish(t, { grade: rig.grade, vig: rig.vig });
    } });

  /* ---------------- film continuation: "Just one. Never a pair." ---------------- */
  // D · high three-quarter insert across the counter: the lone sock by the bell, Priya looking down at it
  TEST_SCENE.film.push({ a: L(5.0), b: L(6.1), name: 'D-insert',
    setup() { return {}; },
    draw(lt, t) {
      const base = { pos: [292, 182, 428], target: [166, 104, 556], f: 1500, frame: [.5, .5] };
      const end = Object.assign({}, base, { pos: V3.add(base.pos, [-4, -4, 4]), f: base.f * 1.04 });
      const cam = shotCam(drift(move(base, end, lt / 1.1), t, .3));
      const rig = stage(cam, t, { bgBlur: 2.5 });
      dust(t, 14, 11, { a: .45 });
      finish(t, { grade: rig.grade, vig: rig.vig });
    } });
  // E · back to the wide: he leaves through the door, she comes round the counter after him
  TEST_SCENE.film.push({ a: L(6.1), b: L(7.2), name: 'E-wide-exit',
    setup() { return {}; },
    draw(lt, t) {
      const S0 = { pos: [84, 224, 876], target: [124, 98, 300], f: 1330, frame: [.48, .5] };
      const S1 = { pos: [96, 222, 870], target: [130, 100, 290], f: 1350, frame: [.48, .5] };
      const cam = shotCam(drift(move(S0, S1, lt / 1.1, { ease: x => x }), t, .6));
      const rig = stage(cam, t);
      dust(t, 26, 13, { a: .7 });
      finish(t, { grade: rig.grade, vig: rig.vig });
    } });
})();
