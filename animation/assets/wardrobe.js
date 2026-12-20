'use strict';
/* ============================== WARDROBE EXTENSIONS ==============================
   Extra kits for the master model, registered into the engine's kit tables.
   Same rules as every kit: the head, face and body proportions never change;
   hair is a solid static shape; the face stays iconic.                        */

/* ---------- hair: short crop (static solid cap) ---------- */
const SHORT_HAIRLINE = knots([[0, .5], [.7, .44], [1.15, .3], [1.5, .16], [2.2, -.1], [Math.PI, -.4]]);
function drawShortHair(C, H, s, t, layer) {
  if (layer === 'behind') return;
  const cap = capPoly(H, SHORT_HAIRLINE, 1.035, 1.1);
  paint(spline(wobble(cap, s * .015, C.seed + 4, .04)), C.hair, { b: { x: H.x, y: H.y - s * .4, r: s * 1.1 }, lw: s * .055, after() {
    for (let i = 0; i < 6; i++) {            // a few static comb lines
      const phi = -1.2 + i * .48, e1 = SHORT_HAIRLINE(phi);
      const pts = [0, .5, 1].map(u => headProj(H, phi + u * .15, lerp(1.35, e1 + .1, u), 1.06));
      if (pts[2].z < 0 || pts[1].z < 0) continue;
      brush(pts, s * .026, C.hairDk, { min: .1 });
    }
  } });
}
HAIR_STYLES['short'] = { hairline: SHORT_HAIRLINE, shadowLine: SHORT_HAIRLINE, draw: drawShortHair };

/* ---------- hair: chin-length bob with a straight fringe (static) ---------- */
const BOB_LINE = knots([[0, .34], [.75, .3], [1.05, .12], [1.3, -.45], [2.2, -.62], [Math.PI, -.66]]);
function drawBobHair(C, H, s, t, layer) {
  if (layer === 'behind') {
    // the hanging volume behind the head: frames the jaw and the neck
    const off = -Math.sin(H.yaw) * s * .12;
    const p = spline(wobble(ellPts(H.x + off, H.y + s * .32, s * 1.13, s * .7, { n: 30, irr: .02, seed: 6 }), s * .01, 3, .04));
    paint(p, shade(C.hair, .9), { lw: s * .055 });
    return;
  }
  const cap = capPoly(H, BOB_LINE, 1.04, 1.11);
  paint(spline(wobble(cap, s * .012, C.seed + 2, .03)), C.hair, { b: { x: H.x, y: H.y - s * .35, r: s * 1.15 }, lw: s * .055, after() {
    for (const phi of [-.9, -.3, .3, .9]) {
      const pts = [0, .5, 1].map(u => headProj(H, phi * (1 + u * .25), lerp(1.3, BOB_LINE(phi) + .06, u), 1.06));
      if (pts[2].z < 0 || pts[1].z < 0) continue;
      brush(pts, s * .026, C.hairDk, { min: .1 });
    }
  } });
}
HAIR_STYLES['bob'] = { hairline: BOB_LINE, shadowLine: BOB_LINE, draw: drawBobHair };

/* ---------- facial: round glasses ---------- */
FACIAL['glasses'] = (C, H, s, E) => {
  const MF = MASTER.face, eyes = [];
  for (const d of [-1, 1]) {
    const e = headProj(H, d * MF.eyeAz, MF.eyeEl, 1.04);
    if (e.z < .12) continue;
    const fx = clamp(e.f, .2, 1), r = s * .2;
    const p = ellPath(e.x, e.y, r * fx, r * .9, { n: 22, irr: 0 });
    g.save(); g.fillStyle = 'rgba(200,225,240,.12)'; g.fill(p); g.restore();
    g.lineWidth = s * .045; g.strokeStyle = C.frameCol || INK; g.stroke(p);
    eyes.push({ x: e.x, y: e.y, r: r * fx, d });
  }
  if (eyes.length === 2) { const [a, b] = eyes; brush([{ x: a.x + a.r, y: a.y - s * .03 }, { x: (a.x + b.x) / 2, y: a.y - s * .07 }, { x: b.x - b.r, y: b.y - s * .03 }], s * .04, C.frameCol || INK); }
  for (const d of [-1, 1]) { const a = headProj(H, d * (MF.eyeAz + .32), MF.eyeEl + .02, 1.03), b = headProj(H, d * 1.35, MF.eyeEl + .06, 1.0); if (a.z > .05 && b.z > -.1) brush([a, b], s * .04, C.frameCol || INK); }
};

/* ---------- tops ---------- */
function sleeveCuff(C, R, A, far, col, w = .2) {
  const s = R.s, d = norm2({ x: A.wr.x - A.el.x, y: A.wr.y - A.el.y }), n = { x: -d.y, y: d.x }, c0 = add(A.wr, d, -.16 * s);
  paint(poly([add(c0, n, w * s), add(c0, n, -w * s), add(add(A.wr, n, -w * .95 * s), d, -.02 * s), add(add(A.wr, n, w * .95 * s), d, -.02 * s)]), far ? shade(col, .88) : col, { lw: s * .035 });
}
// crew-neck t-shirt
TOPS['tee'] = {
  arm(C, R, A, far) { skinArm(C, R, A, far); clothArm(C, R, A, far, C.shirt, TEX.fabric, .27); },
  torso(C, R, F) {
    const { s, wF, hw, hipw, T, tl, back, body, cx, cy, ctr } = F;
    paint(body, C.shirt, { b: { x: cx, y: cy, r: 1.3 * s }, tex: TEX.fabric, texA: .45, texO: { scale: s / 80 }, lw: s * MASTER.line.body, after() {
      if (!back) brush([T(ctr - hw * .3, -tl * .15), T(ctr - hw * .22, .1 * s)], s * .03, 'rgba(0,0,0,.18)');
      brush([T(-hw * .8, -tl + .45 * s), T(-hw * .55, -tl + .62 * s)], s * .03, 'rgba(0,0,0,.22)');
      brush([T(hw * .8, -tl + .45 * s), T(hw * .55, -tl + .62 * s)], s * .03, 'rgba(0,0,0,.22)');
      brush([T(-hipw * 1.05, .1 * s), T(hipw * 1.05, .1 * s)], s * .04, 'rgba(0,0,0,.14)', { raw: true, min: 1 });
    } });
    if (!back) { const n0 = T(ctr * .6, -tl - .04 * s); brush([add(n0, { x: -.3 * s * wF, y: -.02 * s }), add(n0, { x: 0, y: .16 * s }), add(n0, { x: .3 * s * wF, y: -.02 * s })], s * .07, shade(C.shirt, .8), { min: .5 }); }
  },
};
// long belted coat (skirt of the coat hangs over the thighs)
TOPS['coat'] = {
  arm(C, R, A, far) { clothArm(C, R, A, far, C.coat, TEX.fabric, 1, .1); sleeveCuff(C, R, A, far, C.coatDk, .21); },
  torso(C, R, F) {
    const { s, wF, hw, hipw, T, tl, back, body, cx, cy, ctr } = F;
    const skirt = shape([T(-hipw * 1.04, -.08 * s), T(hipw * 1.04, -.08 * s), T(hipw * 1.16, 1.05 * s), T(-hipw * 1.16, 1.05 * s)], { wob: s * .01, step: s * .25, seed: 31 });
    paint(skirt, shade(C.coat, .94), { tex: TEX.fabric, texA: .45, texO: { scale: s / 80 }, lw: s * MASTER.line.body, after() {
      if (!back) brush([T(ctr, -.05 * s), T(ctr * 1.1, 1.05 * s)], s * .035, 'rgba(40,20,10,.4)', { raw: true, min: 1 });
      brush([T(-hipw * .5, .2 * s), T(-hipw * .6, 1 * s)], s * .03, 'rgba(40,20,10,.2)');
    } });
    paint(body, C.coat, { b: { x: cx, y: cy, r: 1.3 * s }, tex: TEX.fabric, texA: .45, texO: { scale: s / 80 }, lw: s * MASTER.line.body, after() {
      if (!back) {
        const n0 = T(ctr, -tl - .05 * s);
        paint(shape([add(n0, { x: -.26 * s * wF, y: -.02 * s }), add(n0, { x: .26 * s * wF, y: -.02 * s }), add(n0, { x: .02 * s, y: .5 * s })], { wob: s * .004, step: s * .1 }), C.shirt, { lw: s * .03 });
        for (const d of [-1, 1]) paint(shape([add(n0, { x: d * .04 * s, y: .02 * s }), add(n0, { x: d * .4 * s * wF, y: .02 * s }), add(n0, { x: d * .3 * s * wF, y: .4 * s }), add(n0, { x: d * .06 * s, y: .66 * s })], { wob: s * .004, step: s * .08, seed: d + 40 }), shade(C.coat, 1.08), { lw: s * .03 });
        for (let k = 0; k < 2; k++) for (const d of [-1, 1]) { const b = T(ctr + d * .17 * s * wF, -tl * .52 + k * .32 * s); paint(ellPath(b.x, b.y, .045 * s, .045 * s, { seed: k + d, irr: .05, n: 10 }), C.coatDk, { lw: s * .02 }); }
      }
      const by = -tl * .22;
      brush([T(-hw * 1.1, by), T(hw * 1.1, by)], s * .13, C.coatDk, { raw: true, min: 1 });
      if (!back) { const bk = T(ctr, by); paint(poly([add(bk, { x: -.09 * s, y: -.08 * s }), add(bk, { x: .09 * s, y: -.08 * s }), add(bk, { x: .09 * s, y: .08 * s }), add(bk, { x: -.09 * s, y: .08 * s })]), '#c9a45c', { lw: s * .02 }); }
      brush([T(-hw * .8, -tl + .45 * s), T(-hw * .55, -tl + .62 * s)], s * .03, 'rgba(40,20,10,.3)');
      brush([T(hw * .8, -tl + .45 * s), T(hw * .55, -tl + .62 * s)], s * .03, 'rgba(40,20,10,.3)');
    } });
  },
};
// two-button suit jacket, shirt and tie
TOPS['suit'] = {
  arm(C, R, A, far) { clothArm(C, R, A, far, C.jacket, TEX.fabric, 1, .085); sleeveCuff(C, R, A, far, C.shirt, .17); },
  torso(C, R, F) {
    const { s, wF, hw, hipw, T, tl, back, body, cx, cy, ctr } = F;
    paint(body, C.jacket, { b: { x: cx, y: cy, r: 1.3 * s }, tex: TEX.fabric, texA: .4, texO: { scale: s / 90 }, lw: s * MASTER.line.body, after() {
      if (!back) {
        const n0 = T(ctr, -tl - .05 * s);
        paint(shape([add(n0, { x: -.25 * s * wF, y: -.02 * s }), add(n0, { x: .25 * s * wF, y: -.02 * s }), add(n0, { x: .02 * s, y: .9 * s })], { wob: s * .003, step: s * .1 }), C.shirt, { lw: s * .03 });
        paint(shape([add(n0, { x: -.06 * s, y: .06 * s }), add(n0, { x: .07 * s, y: .06 * s }), add(n0, { x: .09 * s, y: .72 * s }), add(n0, { x: .01 * s, y: .84 * s }), add(n0, { x: -.07 * s, y: .72 * s })], { wob: s * .002, step: s * .06 }), C.tie, { lw: s * .025 });
        for (const d of [-1, 1]) paint(shape([add(n0, { x: d * .05 * s, y: .02 * s }), add(n0, { x: d * .36 * s * wF, y: .02 * s }), add(n0, { x: d * .28 * s * wF, y: .5 * s }), add(n0, { x: d * .04 * s, y: .95 * s })], { wob: s * .003, step: s * .08, seed: d + 50 }), shade(C.jacket, 1.1), { lw: s * .03 });
        for (let k = 0; k < 2; k++) { const b = T(ctr + .05 * s, -tl * .38 + k * .3 * s); paint(ellPath(b.x, b.y, .04 * s, .04 * s, { seed: k, irr: .05, n: 10 }), shade(C.jacket, .7), { lw: s * .018 }); }
        brush([T(ctr - hw * .7, -tl * .18), T(ctr - hw * .3, -tl * .18)], s * .03, 'rgba(0,0,0,.3)', { raw: true, min: 1 });
        brush([T(ctr + hw * .3, -tl * .18), T(ctr + hw * .7, -tl * .18)], s * .03, 'rgba(0,0,0,.3)', { raw: true, min: 1 });
      }
      brush([T(-hw * .8, -tl + .45 * s), T(-hw * .55, -tl + .62 * s)], s * .03, 'rgba(0,0,0,.3)');
      brush([T(hw * .8, -tl + .45 * s), T(hw * .55, -tl + .62 * s)], s * .03, 'rgba(0,0,0,.3)');
    } });
  },
};

/* ============================== STICK BUILD ==============================
   A second body type (C.build = 'stick'): the same head, face and rig, drawn
   with thin ink limbs, solid mitten hands, a rounded bean torso and no neck.
   Proportions come from the character record (torsoLen, hipW, shoulderW ...). */
const STICK_INK = '#1b1513';
function drawStickLeg(C, R, L) {
  const s = R.s, far = L.z < -.05 && R.lat > .25, col = far ? '#2a2321' : STICK_INK;
  const knee = R.p.moving ? L.knee : mix2(mix2(L.hip, L.ankle, .5), L.knee, .25);
  brush([L.hip, knee, L.ankle], s * (C.limbW || .1), col, { raw: true, min: 1 });
  // flat little foot pointing where the body faces (slight outward splay when seen from the front)
  const fx = R.sb, lat = R.lat, splay = (1 - lat) * L.d * -.55 * (R.cb >= 0 ? 1 : -1);
  const dirx = Math.abs(fx) > .15 ? Math.sign(fx) : (splay >= 0 ? 1 : -1);
  const fl = lerp(.2, .42, Math.max(lat, Math.abs(splay))) * s, fh = .1 * s;
  const gy = L.ankle.y + MASTER.ankleH * s;
  brush([L.ankle, { x: L.ankle.x, y: gy - fh * .6 }], s * (C.limbW || .1), col, { raw: true, min: 1 });
  const cx = L.ankle.x + dirx * fl * .55, cy = gy - fh * .5;
  const fp = ellPath(cx, cy, fl * .78, fh * .62, { n: 16, irr: .04, seed: L.d + 40 });
  g.fillStyle = col; g.fill(fp);
}
function drawStickArm(C, R, A, far) {
  const s = R.s;
  brush([A.sh, A.el, A.wr], s * (C.armW || .085), far ? '#2a2321' : STICK_INK, { raw: true, min: 1 });
}
TOPS['vest-bean'] = {
  arm() {},
  torso(C, R, F) {
    const { s, wF, T, tl, back, cx, cy } = F;
    const ctr = R.sb * .2 * s;
    const X = x => x * s * wF * (C.bodyW || 1);
    const pts = [
      T(X(-.28), -tl - .12 * s), T(X(-.5), -tl + .04 * s), T(X(-.6), -tl + .34 * s), T(X(-.66), -tl * .42),
      T(X(-.66), -.02 * s), T(X(-.55), .2 * s), T(X(-.3), .32 * s), T(0, .35 * s),
      T(X(.3), .32 * s), T(X(.55), .2 * s), T(X(.66), -.02 * s), T(X(.66), -tl * .42),
      T(X(.6), -tl + .34 * s), T(X(.5), -tl + .04 * s), T(X(.28), -tl - .12 * s), T(0, -tl - .16 * s),
    ];
    const body = shape(pts, { wob: s * .01, step: s * .22, seed: C.seed });
    F.body = body;
    paint(body, C.shirt, { b: { x: cx, y: cy, r: 1.2 * s }, tex: TEX.fabric, texA: .35, texO: { scale: s / 80 }, lw: s * MASTER.line.body, after() {
      g.save(); g.clip(body);
      const vest = side => {   // side: -1 left panel, +1 right panel; back: one full panel
        const inner = back ? -1.2 * s : .36 * s;
        const q = back ? [T(X(-1.2), -tl - .3 * s), T(X(1.2), -tl - .3 * s), T(X(1.2), .02 * s), T(X(-1.2), .02 * s)]
          : [T(ctr + side * (inner + .02 * s), -tl - .3 * s), T(ctr + side * (inner + .04 * s) * wF, -tl * .5), T(ctr + side * inner * wF * 1.1, .0 * s), T(side * 1.3 * s, .0 * s), T(side * 1.3 * s, -tl - .3 * s)];
        const vp = shape(q, { wob: s * .006, step: s * .2, seed: side + 12 });
        g.fillStyle = C.vest; g.fill(vp);
        g.save(); g.clip(vp); g.globalAlpha = .55;       // soft shading toward the far edge
        const gr = g.createLinearGradient(cx - s, 0, cx + s, 0); gr.addColorStop(0, LIGHT.x < 0 ? 'rgba(255,250,220,.25)' : C.vestDk); gr.addColorStop(1, LIGHT.x < 0 ? C.vestDk : 'rgba(255,250,220,.25)');
        g.fillStyle = gr; g.fillRect(cx - 2 * s, cy - 2 * s, 4 * s, 4 * s); g.restore();
        g.lineWidth = s * .035; g.strokeStyle = STICK_INK; g.stroke(vp);
      };
      if (back) vest(0); else { vest(-1); vest(1); }
      g.restore();
      if (!back) {
        // placket + buttons + collar points
        brush([T(ctr, -tl - .05 * s), T(ctr, -.02 * s)], s * .025, 'rgba(0,0,0,.55)', { raw: true, min: 1 });
        for (let k = 0; k < 4; k++) { const b = T(ctr + .05 * s, -tl * .72 + k * tl * .22); g.fillStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(b.x, b.y, s * .03, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(b.x - s * .008, b.y - s * .008, s * .014, 0, 7); g.fill(); }
        for (const d of [-1, 1]) {
          const n0 = T(ctr, -tl - .1 * s);
          const c = shape([add(n0, { x: d * .02 * s, y: 0 }), add(n0, { x: d * .26 * s * wF, y: -.04 * s }), add(n0, { x: d * .1 * s * wF, y: .2 * s })], { wob: s * .004, step: s * .06, seed: d + 21 });
          paint(c, shade(C.shirt, 1.25), { lw: s * .028 });
        }
        brush([T(ctr - .3 * s * wF, -tl * .2), T(ctr - .18 * s * wF, -.05 * s)], s * .025, 'rgba(0,0,0,.35)');
      }
    } });
  },
};
/* ---------- hair: messy short spikes (static) ---------- */
const MESSY_HAIRLINE = (() => { const base = knots([[0, .6], [.6, .56], [1.0, .45], [1.3, .26], [1.5, .1], [1.75, .06], [2.4, -.25], [Math.PI, -.5]]);
  return phi => base(phi) + (Math.abs(phi) < 1.25 ? .06 * Math.pow(Math.abs(((phi * 7 + 10.3) % 2) - 1), 2.5) - .02 : 0); })();
function drawMessyHair(C, H, s, t, layer) {
  if (layer === 'behind') return;
  const cap = capPoly(H, MESSY_HAIRLINE, 1.03, 1.05, 160);
  // densify, then push the crown silhouette out into irregular spikes
  const dense = [];
  for (let i = 0; i < cap.length; i++) { const a = cap[i], b = cap[(i + 1) % cap.length]; dense.push(a, mix2(a, b, .5)); }
  const spk = dense.map(q => {
    const dx = q.x - H.x, dy = q.y - H.y, r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    if (r < s * .985) return q;
    const tri = Math.abs(((ang * 9 + C.seed) % 1 + 1) % 1 - .5) * 2;      // 0..1 sawtooth → spikes
    const upw = clamp(-Math.sin(ang) * 1.1 + .25);                           // spikes stand up on the crown, lie flat at the sides
    const k = s * (.01 + .2 * Math.pow(1 - tri, 2.6) * upw * (.4 + .6 * hash2(Math.floor(ang * 9), C.seed, 3)));
    const lean = .35 * upw;                                                // tips lean back a little
    return { x: q.x + (dx / r * Math.cos(lean) + dy / r * Math.sin(lean)) * k, y: q.y + dy / r * k };
  });
  paint(poly(spk), C.hair, { b: { x: H.x, y: H.y - s * .5, r: s * 1.1 }, lw: s * .05, after() {
    for (let i = 0; i < 7; i++) {            // a few static strand strokes
      const phi = -1.25 + i * .42, e1 = MESSY_HAIRLINE(phi);
      const pts = [0, .5, 1].map(u => headProj(H, phi - u * .12, lerp(1.3, e1 + .12, u), 1.07));
      if (pts[2].z < 0 || pts[1].z < 0) continue;
      brush(pts, s * .028, C.hairDk, { min: .1 });
    }
  } });
}
HAIR_STYLES['messy'] = { hairline: MESSY_HAIRLINE, shadowLine: MESSY_HAIRLINE, draw: drawMessyHair };
/* ---------- facial: curled handlebar mustache + chin goatee ---------- */
FACIAL['handlebar-goatee'] = (C, H, s, E) => {
  const col = C.facialCol || C.hair;
  const smile = E.mouth === 'smile' || E.mouth === 'grin' ? .03 : 0;
  for (const d of [-1, 1]) {
    const q = [[.02, -.3], [.1, -.29], [.2, -.31], [.27, -.29], [.31, -.23], [.35, -.2], [.355, -.25], [.32, -.33], [.25, -.38], [.15, -.39], [.06, -.375], [.02, -.36]]
      .map(([u, e]) => headProj(H, d * u, e + smile * u * 1.5, 1.04));
    if (q.filter(p => p.z > 0).length < 6) continue;
    paint(spline(wobble(q, s * .006, d + 50, .05)), col, { lw: s * .03 });
  }
  const gq = [[0, -.62], [.06, -.64], [.065, -.72], [.03, -.8], [0, -.84], [-.03, -.8], [-.065, -.72], [-.06, -.64]].map(([u, e]) => headProj(H, u, e, 1.02));
  if (gq.filter(p => p.z > 0).length > 5) paint(spline(gq), col, { lw: s * .03 });
};
