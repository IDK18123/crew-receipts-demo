/* =========================================================================
   ONE SOCK — shot list. Each shot bakes its static layers once (setup) and
   draws dynamic layers per frame. World units are cm. HR = head radius.
   ========================================================================= */
'use strict';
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
          const ws = P(pp.x - 20 + (1 - reach) * -500 - away * 1500, pp.y + 40 * k + sy + away * 1300);
          sock(pp.x, pp.y + 1.2 * k + sy, k * .5, sw + Math.sin(t * 1.8) * .04, SOCKS[0], { fx: 1, lw: 4 });
          if (away < 1) drawArm(Co, R, { sh: P(ws.x - 1100, ws.y + 1500), el: P(ws.x - 420, ws.y + 700), wr: ws, z: 0, d: -1, pose: 'grip' });   // retracts fully out of frame
          const open = rel > 0 ? 0 : 1 - down * .4;
          clothespin(pp.x, pp.y + .4 * k + sy * .9, k * .42 * (1 + open * .12), -.1 + open * .25);
          // pin hand (above-left), fingers on the clothespin
          const wp = P(pp.x - 150 + (1 - reach) * -600 - away * 1500, pp.y - 10 + sy * .9 - away * 700);
          if (away < 1) drawArm(Co, R, { sh: P(wp.x - 1200, wp.y + 700), el: P(wp.x - 560, wp.y + 330), wr: wp, z: 0, d: 1, pose: 'pinch' });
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
