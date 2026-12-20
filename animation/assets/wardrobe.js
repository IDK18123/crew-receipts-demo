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
