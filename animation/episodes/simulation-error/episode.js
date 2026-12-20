'use strict';
/* ============================================================================
   THE SIMULATION ERROR — part 1 (0–15 s): setup & hook
   "I discovered reality wasn't real, because of a cup of coffee.
    Every morning at exactly 8:42, the same woman dropped her coffee outside my
    apartment. Same scream. Same apology. Same man helping her."
   Built on the series engine: master-model actors, city + apartment sets,
   camera presets, lighting rigs. Street events run on an EVENT clock so a shot
   can replay the exact same moment (the repetition the story is about).
   ============================================================================ */
const EP = { id: 'simulation-error', title: 'THE SIMULATION ERROR', duration: 15, shots: [] };
(() => {
  const FL = CITY.floor;
  // ---- narration schedule (film time, seconds) — measured from the synthesized phrases ----
  EP.lines = [
    { a: 0.45, d: 1.995, text: "I discovered reality wasn't real,", spoken: "I discovered reality wasn't real" },
    { a: 2.75, d: 1.683, text: 'because of a cup of coffee.' },
    { a: 5.00, d: 0.765, text: 'Every morning,' },
    { a: 6.00, d: 1.630, text: 'at exactly 8:42,', spoken: 'at exactly eight forty-two' },
    { a: 7.85, d: 1.781, text: 'the same woman dropped her coffee' },
    { a: 9.75, d: 1.252, text: 'outside my apartment.' },
    { a: 11.35, d: 0.876, text: 'Same scream.' },
    { a: 12.40, d: 1.021, text: 'Same apology.' },
    { a: 13.55, d: 1.179, text: 'Same man helping her.' },
  ];
  const CLOCK_FLIP = 6.8;                          // "eight…" — the wall clock turns 8:42
  const clockText = t => (t < CLOCK_FLIP ? '8:41' : '8:42');

  // body-relative point (forward, right, up) of an actor, as a function of time (hand targets that follow turns)
  const rel = (actor, fwd, side, up) => t => { const b = actor.body(t), h = b.heading; return [b.pos[0] + Math.sin(h) * fwd + Math.cos(h) * side, actor.floor + up, b.pos[1] + Math.cos(h) * fwd - Math.sin(h) * side]; };

  /* ---------------- cast ---------------- */
  const NAR_AT = [-8, 95];
  const nar = new Actor('narrator', { pos: NAR_AT, heading: Math.PI, floor: FL });
  const SPOT = [40, -1225];                       // where the coffee hits the pavement (in front of the café)
  const woman = new Actor('coffee', { pos: [-560, SPOT[1]], heading: Math.PI / 2 });
  const helper = new Actor('helper', { pos: [-110, -1140], heading: 0.15 });
  EP.cast = { nar, woman, helper };

  // narrator: at the window with his mug; one sip on "cup of coffee"; lowers it at the end
  const STREET_PT = [30, 110, -1220];
  nar.look(-10, STREET_PT, { head: .85 });
  nar.hand('A', [
    { t: -10, to: rel(nar, 30, 13, 100), pose: 'grip', elbow: { x: -.2, y: 1 } },
    { t: 3.3, to: rel(nar, 27, 5, 127), pose: 'grip', elbow: { x: -.2, y: 1 }, dur: .55 },      // sip
    { t: 4.3, to: rel(nar, 30, 13, 100), pose: 'grip', elbow: { x: -.2, y: 1 }, dur: .6 },
    { t: 13.85, to: rel(nar, 28, 15, 86), pose: 'grip', elbow: { x: -.2, y: 1 }, dur: 1.1, ease: x => ease(x) },   // slowly lowers the mug
  ]);
  nar.look(3.32, rel(nar, 40, 4, 120), { head: .3 });                // eyes down into the mug while sipping
  nar.look(4.25, STREET_PT, { head: .85 });
  nar.face(-10, { lid: .78, mouth: 'neutral' });
  nar.face(3.4, { lid: .62 }, .3); nar.face(4.35, { lid: .78 }, .3);
  nar.face(13.7, { lid: .68, b: -.12, mouth: 'flat' }, .6);           // narrowing: something is wrong
  nar.look(14.45, [150, FL + 180, 0], { head: .25, slow: true });     // eyes slide to the clock (8:42) — not the street

  // woman: walks along the far sidewalk, STOPS on her mark, raises the cup… and lets go
  const STOP_T = 8.85, RELEASE = 9.10, SPEED = 100;
  const D0 = Math.hypot(SPOT[0] - (-560), 0);
  woman.walk(STOP_T - (D0 / SPEED + GAIT.accel), SPOT, { speed: SPEED, step: 46 });
  const CUP_REL = [30, 12, 100], CARRY = [26, 14, 90];
  woman.hand('A', [
    { t: -10, to: rel(woman, ...CARRY), pose: 'grip', elbow: { x: -.2, y: 1 } },
    { t: STOP_T - .1, to: rel(woman, ...CUP_REL), pose: 'grip', elbow: { x: -.2, y: 1 }, dur: .3 },
    { t: RELEASE, to: rel(woman, ...CUP_REL), pose: 'open', elbow: { x: -.2, y: 1 }, dur: .06, poseAt: 0 },                   // fingers open
    { t: 9.62, to: rel(woman, 28, 14, 112), pose: 'open', elbow: { x: -.2, y: 1 }, dur: .16, ease: easeOut },                  // startle: hands up
    { t: 10.35, to: rel(woman, 28, 11, 106), pose: 'open', elbow: { x: -.2, y: 1 }, dur: .45 },
    { t: 11.05, to: rel(woman, 28, 4, 106), pose: 'open', elbow: { x: -.2, y: 1 }, dur: .4 },                                 // apology: hands together
  ]);
  woman.hand('B', [
    { t: -10, to: null, pose: 'rest' },
    { t: 9.64, to: rel(woman, 28, -14, 112), pose: 'open', elbow: { x: .2, y: 1 }, dur: .16, ease: easeOut },
    { t: 10.35, to: rel(woman, 28, -11, 106), pose: 'open', elbow: { x: .2, y: 1 }, dur: .45 },
    { t: 11.05, to: rel(woman, 28, -4, 106), pose: 'open', elbow: { x: .2, y: 1 }, dur: .4 },
  ]);
  woman.look(-10, null);
  woman.look(STOP_T - .15, rel(woman, 30, 12, 100), { head: .55 });   // she looks at the cup before she lets go
  woman.look(9.6, rel(woman, 40, 0, 20), { head: .6 });                // the spill
  woman.look(10.9, helper, { head: .9, slow: true });                   // turns to the man
  woman.turn(10.95, -Math.PI * .72, .6);
  woman.face(-10, { lid: .8, mouth: 'neutral' });
  woman.face(STOP_T, { lid: .74 }, .3);
  woman.face(9.62, { lid: 1, b: .85, mouth: 'o', mo: 1 }, .08);        // scream
  woman.face(10.4, { lid: .9, b: .5, mouth: 'flat' }, .3);
  woman.face(11.05, { lid: .84, bA: .55, bB: .55, mouth: 'talk', mo: .35 }, .3);   // "I'm so sorry"

  // helper: waiting at the bus stop on his phone; looks up, comes over, offers a hand — exactly the same way every time
  helper.hand('A', [{ t: -10, to: rel(helper, 22, 8, 112), pose: 'grip' }, { t: 10.2, to: null, pose: 'rest', dur: .45 }]);
  helper.look(-10, rel(helper, 26, 8, 108), { head: .7 });
  helper.look(9.95, woman, { head: .9 });
  const HELP_AT = [-12, -1196];
  helper.walk(10.25, HELP_AT, { speed: 95, step: 44, endHeading: headingOf(SPOT[0] - HELP_AT[0], SPOT[1] - HELP_AT[1]) });
  helper.hand('B', [{ t: 11.7, to: rel(helper, 34, -4, 108), pose: 'open', dur: .45 }]);
  helper.face(-10, { lid: .78, mouth: 'neutral' });
  helper.face(9.95, { lid: .92, b: .3 }, .2);
  helper.face(11.75, { lid: .82, b: .2, mouth: 'talk', mo: .25 }, .3);

  /* ---------------- props ---------------- */
  const mug = new Prop({ name: 'mug', keys: [{ t: -10, hold: { actor: nar, side: 'A', grip: 'grip' } }], paint(o) { paintMug(o); } });
  const phone = new Prop({ name: 'phone', keys: [{ t: -10, hold: { actor: helper, side: 'A', grip: 'grip' } }], paint(o) { paintPhone(o); } });
  const cup = new Prop({ name: 'cup', keys: [{ t: -10, hold: { actor: woman, side: 'A', grip: 'grip' } }, { t: RELEASE + .02, at: [SPOT[0] + 26, 0, SPOT[1] - 10] }], paint(o) { paintCup(o); } });
  const PROPS = [mug, phone, cup];
  EP.props = PROPS;

  function paintMug(o) {
    const k = o.k, x = o.x, y = o.y + 1 * k;
    const body = shape([P(x - 4.6 * k, y - 5 * k), P(x + 4.6 * k, y - 5 * k), P(x + 4.4 * k, y + 5 * k), P(x - 4.4 * k, y + 5 * k)], { wob: .1 * k, step: 3 * k });
    brush([P(x + 4.4 * k, y - 3 * k), P(x + 7.5 * k, y - 1 * k), P(x + 7 * k, y + 2.5 * k), P(x + 4.4 * k, y + 3 * k)], 1.5 * k, '#c4553f');
    paint(body, '#c4553f', { lw: Math.max(1.4, .5 * k), b: { x, y, r: 6 * k } });
    g.fillStyle = '#f1ece0'; g.fillRect(x - 4.5 * k, y - 1 * k, 9 * k, 2 * k);
    paint(ellPath(x, y - 5 * k, 4.4 * k, 1.3 * k, { seed: 1, irr: 0 }), '#5a3a26', { lw: Math.max(1, .3 * k) });
    for (let i = 0; i < 2; i++) { const yy = y - 7 * k, dx = (i - .5) * 3 * k; brush([P(x + dx, yy), P(x + dx + Math.sin(o.t * 1.3 + i) * 1.2 * k, yy - 5 * k), P(x + dx - .6 * k, yy - 10 * k)], .6 * k, 'rgba(255,255,255,.3)'); }
  }
  function paintPhone(o) {
    const k = o.k, x = o.x, y = o.y;
    g.save(); g.translate(x, y); g.rotate(-.15);
    paint(shape([P(-3.6 * k, -7 * k), P(3.6 * k, -7 * k), P(3.6 * k, 7 * k), P(-3.6 * k, 7 * k)], { wob: 0, step: 4 * k }), '#1e2126', { lw: Math.max(1, .4 * k) });
    g.fillStyle = 'rgba(170,210,255,.55)'; g.fillRect(-3 * k, -6.2 * k, 6 * k, 12 * k);
    g.restore();
  }
  // takeaway cup drawn upright at (x, y) = cup centre, scale k (px/cm), tilt ang
  function cupShape(x, y, k, ang, lid = true) {
    g.save(); g.translate(x, y); g.rotate(ang);
    const body = shape([P(-4.6 * k, -7 * k), P(4.6 * k, -7 * k), P(3.3 * k, 7 * k), P(-3.3 * k, 7 * k)], { wob: .05 * k, step: 3 * k });
    paint(body, '#f4f1ea', { lw: Math.max(1.2, .45 * k), b: { x: 0, y: 0, r: 7 * k } });
    paint(shape([P(-4.2 * k, -2.5 * k), P(4.2 * k, -2.5 * k), P(3.8 * k, 3 * k), P(-3.8 * k, 3 * k)], { wob: 0, step: 3 * k }), '#b98a5a', { lw: Math.max(1, .35 * k) });
    g.fillStyle = '#5a3a26'; g.beginPath(); g.arc(0, .3 * k, 1.1 * k, 0, 7); g.fill();
    if (lid) paint(shape([P(-5.1 * k, -8.6 * k), P(5.1 * k, -8.6 * k), P(4.9 * k, -6.8 * k), P(-4.9 * k, -6.8 * k)], { wob: 0, step: 3 * k }), '#ffffff', { lw: Math.max(1.2, .45 * k) });
    g.restore();
  }
  function paintCup(o) {
    if (o.held) { cupShape(o.x, o.y + 1.5 * o.k, o.k, 0); return; }
    const cam = o.cam, tau = o.since;
    const rp = rel(woman, ...CUP_REL)(RELEASE), y0 = rp[1] - 1.5;
    const tImp = Math.sqrt(2 * (y0 - 7) / 980);
    const imp = cup.keys[1].at;
    if (tau < tImp) {                                  // falling, tumbling slightly
      const yc = y0 - .5 * 980 * tau * tau, u = tau / tImp;
      const p = cam.p(lerp(rp[0], imp[0], u), yc, lerp(rp[2], imp[2], u)); if (p.z < 5) return;
      groundShadow(cam, imp[0], imp[2], 6 * (1 - u * .5), 4, .25 + u * .2, {});
      cupShape(p.x, p.y, p.s, u * u * 1.4);
      return;
    }
    const ti = tau - tImp;
    // puddle spreading (irregular), droplets, the cup on its side, the lid rolled away
    const r = 34 * (1 - Math.exp(-ti * 5.5)) + 4;
    const pts = []; for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, rr = r * (1 + .28 * Math.sin(a * 3 + 1.3) + .14 * Math.sin(a * 7)); pts.push(cam.p(imp[0] - 6 + Math.cos(a) * rr * 1.25, .3, imp[2] + Math.sin(a) * rr * .8)); }
    if (pts.every(q => q.z > 4)) { const pp = spline(pts); g.fillStyle = 'rgba(92,56,30,.88)'; g.fill(pp); g.lineWidth = 1.2; g.strokeStyle = 'rgba(50,28,14,.6)'; g.stroke(pp); g.save(); g.clip(pp); const c = cam.p(imp[0] - 12, .3, imp[2] - 6); glow(c.x, c.y, c.s * r * .6, '255,230,200', .18); g.restore(); }
    if (ti < .28) { const R = rng(4); for (let i = 0; i < 12; i++) { const a = R() * 6.283, v = 120 + R() * 160, vy = 90 + R() * 140; const yy = vy * ti - .5 * 980 * ti * ti; if (yy < 0) continue; const q = cam.p(imp[0] + Math.cos(a) * v * ti, yy, imp[2] + Math.sin(a) * v * ti * .7); g.fillStyle = '#5c381e'; g.beginPath(); g.arc(q.x, q.y, Math.max(1.2, q.s * 1.3), 0, 7); g.fill(); } }
    const lidK = clamp(ti / .35), lid = cam.p(imp[0] - 20 * lidK - 6, 1.2, imp[2] + 16 * lidK);
    if (lid.z > 4) { g.save(); g.translate(lid.x, lid.y); g.scale(1, .45); paint(ellPath(0, 0, 5.2 * lid.s, 5.2 * lid.s, { irr: 0 }), '#ffffff', { lw: Math.max(1, .4 * lid.s) }); g.restore(); }
    const bounce = Math.exp(-ti * 9) * Math.abs(Math.sin(ti * 22)) * 4;
    const cp = cam.p(imp[0] + 6, 4.6 + bounce, imp[2] + 2); if (cp.z > 4) { groundShadow(cam, imp[0] + 6, imp[2] + 2, 9, 5, .35, {}); cupShape(cp.x, cp.y, cp.s, Math.PI / 2 + .25 - Math.exp(-ti * 8) * .5, false); }
  }

  /* ---------------- set drawing ---------------- */
  // the room seen through the narrator's window from the street (the actor inside, behind glass)
  function windowHole(cam, t, ev) {
    return glass => {
      g.save(); g.clip(glass);
      g.fillStyle = '#5d625f'; g.fill(glass);
      applyRig('apartment-morning', cam, nar.headWorld(t));
      apartmentShell(cam, t);
      const items = apartmentItems(cam, t, { clockText });
      items.push(nar.drawable(cam, t, { props: PROPS, noShadow: true }));
      renderScene(cam, items);
      // glass: sky reflection + sheen
      const w = CITY.win, a = cam.p(0, w.y1, 0), b = cam.p(0, w.y0, 0);
      g.fillStyle = lingrad(0, a.y, 0, b.y, ['rgba(200,220,235,.42)', 'rgba(150,175,195,.22)', 'rgba(120,140,160,.3)']); g.fill(glass);
      g.restore();
    };
  }
  // full exterior: street + furniture + cars + the street cast (event clock ev)
  function streetStage(cam, t, ev, o = {}) {
    const rig = applyRig('city-morning', cam, [SPOT[0], 120, SPOT[1]]);
    const { items } = cityStreet(cam, t, { hole: windowHole(cam, t, ev) });
    for (const a of [woman, helper]) {
      const d = a.drawable(cam, ev, { props: PROPS });
      items.push({ at: d.at, draw: () => { applyRig(rig, cam, d.at); if (o.blur && o.blur.includes(a)) blurDraw(dof(o.blurPx || 2), d.draw); else d.draw(); } });
    }
    const cd = cup.drawable(cam, ev); if (cd) items.push({ at: cd.at, draw: cd.draw });
    renderScene(cam, items);
    return rig;
  }
  // interior: the street through the window, then the room and the narrator
  function roomStage(cam, t, ev, o = {}) {
    applyRig('city-morning', cam, [SPOT[0], 120, SPOT[1]]);
    const w = CITY.win, win = cam.quad([[w.x0, w.y0, 0], [w.x1, w.y0, 0], [w.x1, w.y1, 0], [w.x0, w.y1, 0]]);
    g.save(); g.clip(win);
    const outside = () => {
      const { items } = cityStreet(cam, t, {});
      for (const a of [woman, helper]) { const d = a.drawable(cam, ev, { props: PROPS }); items.push(d); }
      const cd = cup.drawable(cam, ev); if (cd) items.push(cd);
      renderScene(cam, items);
      // bright morning exposure outside
      g.fillStyle = 'rgba(255,248,235,.1)'; g.fill(win);
    };
    if (o.outBlur) blurDraw(dof(o.outBlur), outside); else outside();
    g.restore();
    const rig = applyRig('apartment-morning', cam, nar.headWorld(t));
    const room = () => { apartmentShell(cam, t); wallClock(cam, t); };
    if (o.roomBlur) blurDraw(dof(o.roomBlur), room); else room();
    // glass sheen on the window
    g.save(); g.clip(win); g.fillStyle = 'rgba(220,235,245,.08)'; g.fill(win); g.restore();
    const items = apartmentItems(cam, t, { clockText }).map(it => o.roomBlur ? { at: it.at, draw: () => blurDraw(dof(o.roomBlur), it.draw) } : it);
    const nd = nar.drawable(cam, t, { props: PROPS });
    items.push({ at: nd.at, draw: () => { applyRig(rig, cam, nd.at); if (o.narBlur) blurDraw(dof(o.narBlur), nd.draw); else nd.draw(); } });
    renderScene(cam, items);
    return rig;
  }
  // digital wall clock beside the window (faces into the room)
  function wallClock(cam, t) {
    const x0 = 122, x1 = 198, y0 = FL + 196, y1 = FL + 236, z = .6;
    box3(cam, [x0, y0, 0], [x1, y1, 5], { front: '#24272c', side: '#1b1d21', top: '#33363c' }, { lw: 1.8 });
    wall3(cam, [[x0 + 5, y0 + 5, 5.2], [x1 - 5, y0 + 5, 5.2], [x1 - 5, y1 - 5, 5.2], [x0 + 5, y1 - 5, 5.2]], '#0d0f12', { lw: 1 });
    planeText(cam, [x1 - 12, y1 - 7, 5.5], [-1, 0, 0], clockText(t), 27, '#ff5a4a', { weight: 700, glow: 'rgba(255,70,50,.9)' });
    const c = cam.p((x0 + x1) / 2, (y0 + y1) / 2, 6); if (c.z > 0) glow(c.x, c.y, c.s * 40, '255,80,60', .12);
  }

  /* ---------------- shots ---------------- */
  const shot = (a, b, name, draw) => EP.shots.push({ a, b, name, setup: () => ({}), draw });
  const fin = (t, rig, extra = {}) => finish(t, Object.assign({ grade: rig.grade, vig: rig.vig }, extra));

  // 1 · establishing: the street at 8:41, the narrator's window across the road (#842), slow push-in
  shot(0, 2.75, '1-establish', (lt, t) => {
    const A = { pos: [300, 760, -1300], target: [0, 470, 0], f: 1180, frame: [.5, .47] };
    const B = { pos: [286, 748, -1262], target: [0, 478, 0], f: 1235, frame: [.5, .47] };
    const cam = shotCam(drift(move(A, B, lt / 2.75, { ease: x => x }), t, .5));
    const rig = streetStage(cam, t, t);
    fin(t, rig);
  });
  // 2 · interior medium, three-quarter: the narrator at his window with his coffee; one sip
  shot(2.75, 5.0, '2-mug', (lt, t) => {
    const base = CAM.closeUp([NAR_AT[0], FL, NAR_AT[1]], 180, { off: 36, dist: 190, th: FL + 118, f: 1400, frame: [.52, .42], el: 3 });
    const end = Object.assign({}, base, { pos: V3.add(base.pos, [4, 0, 5]), f: base.f * 1.035 });
    const cam = shotCam(drift(move(base, end, lt / 2.25), t, .35));
    const rig = roomStage(cam, t, t, { roomBlur: 2.5, outBlur: 3 });
    fin(t, rig);
  });
  // 3 · wide from inside: him against the bright window, the wall clock turns 8:42 on the word
  shot(5.0, 7.35, '3-clock', (lt, t) => {
    const A = { pos: [150, FL + 150, 430], target: [56, FL + 166, 0], f: 1240, frame: [.5, .45] };
    const B = { pos: [146, FL + 152, 392], target: [54, FL + 168, 0], f: 1290, frame: [.5, .45] };
    const cam = shotCam(drift(move(A, B, lt / 2.35), t, .35));
    const rig = roomStage(cam, t, t, { outBlur: 2 });
    fin(t, rig);
  });
  // 4 · street level: she walks up, stops on her mark, raises the cup — and lets go
  shot(7.35, 11.35, '4-drop', (lt, t) => {
    const A = { pos: [380, 128, -1118], target: [-60, 112, -1262], f: 1450, frame: [.5, .46] };
    const B = { pos: [362, 126, -1122], target: [10, 88, -1245], f: 1520, frame: [.5, .41] };
    const cam = shotCam(drift(move(A, B, lt / 1.9), t, .4));
    const rig = streetStage(cam, t, t);
    fin(t, rig);
  });
  // 5 · "Same scream." — the same moment again, closer: identical drop, identical scream (event clock rewinds)
  const REPLAY = t => t - 11.35 + 9.02;
  shot(11.35, 12.4, '5-replay', (lt, t) => {
    const A = { pos: [168, 128, -1186], target: [38, 118, -1226], f: 1650, frame: [.46, .4] };
    const B = { pos: [162, 127, -1188], target: [38, 116, -1226], f: 1720, frame: [.46, .4] };
    const cam = shotCam(drift(move(A, B, lt / 1.05), t, .3));
    const rig = streetStage(cam, t, REPLAY(t), { blur: [helper], blurPx: 3 });
    fin(t, rig);
  });
  // 6 · over his shoulder, through the window: the apology, the man arrives — exactly on cue
  const EV6 = t => t - 1.35;
  shot(12.4, 13.55, '6-ots-window', (lt, t) => {
    const A = { pos: [32, FL + 225, 420], target: [24, 125, -1215], f: 3500, frame: [.55, .5] };
    const B = { pos: [30, FL + 222, 400], target: [22, 122, -1215], f: 3650, frame: [.55, .5] };
    const cam = shotCam(drift(move(A, B, lt / 1.15), t, .25));
    const rig = roomStage(cam, t, EV6(t), { narBlur: 3, roomBlur: 2 });
    fin(t, rig);
  });
  // 7 · close-up: he lowers the mug; his eyes narrow and slide to the clock
  shot(13.55, 15.0, '7-closeup', (lt, t) => {
    const base = CAM.closeUp([NAR_AT[0], FL, NAR_AT[1]], 180, { off: -45, dist: 150, th: FL + 132, f: 1650, frame: [.5, .4], el: 2 });
    const end = Object.assign({}, base, { pos: V3.add(base.pos, [-3, 0, 5]), f: base.f * 1.045 });
    const cam = shotCam(drift(move(base, end, lt / 1.45), t, .3));
    const rig = roomStage(cam, t, EV6(t), { roomBlur: 3, outBlur: 3 });
    fin(t, rig);
  });
})();
