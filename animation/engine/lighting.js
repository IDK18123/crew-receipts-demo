'use strict';
/* ============================== LIGHTING RIG ==============================
   One rig per set. A rig is described in WORLD space; applyRig(rig, cam)
   converts it to the screen-space values the painters use (LIGHT for the
   directional key/shadow gradient, RIM for the edge light), so character
   shading always agrees with the set's light sources.                       */
const RIGS = {};
// key.from: world position (or direction if dir:true) of the key light; rim.from: same for the edge light
function defineRig(id, o) {
  RIGS[id] = Object.assign({
    key: { from: [0, 400, 0], color: '255,236,205', k: .30 },
    shadow: { color: '38,22,58', k: .34 },
    rim: null,                    // { from, color:'r,g,b', a, w }
    cast: { k: .42, len: .9 },    // floor shadow strength and length (relative to height of light)
    grade: 'rgba(255,220,170,.15)', vig: .48, maxBlur: 4,
  }, o);
  return RIGS[id];
}
// screen-space direction from a world point toward a light
function _toLight(cam, at, L) {
  const a = cam.p(...at);
  const tgt = L.dir ? [at[0] + L.from[0] * 100, at[1] + L.from[1] * 100, at[2] + L.from[2] * 100] : L.from;
  const v = cam.view(...tgt);
  let b;
  if (v.Z > 5) b = cam.proj(v);
  else { const va = cam.view(...at); b = { x: a.x + (v.X - va.X), y: a.y - (v.Y - va.Y) }; }   // light behind camera
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  return { x: dx / l, y: dy / l };
}
// apply the rig for a subject position (world) in camera cam
function applyRig(rig, cam, at = [0, 120, 0]) {
  if (typeof rig === 'string') rig = RIGS[rig];
  const d = _toLight(cam, at, rig.key);
  LIGHT = { x: d.x, y: Math.min(d.y, -.25), key: `rgba(${rig.key.color},${rig.key.k})`, shadow: `rgba(${rig.shadow.color},${rig.shadow.k})` };
  { const l = Math.hypot(LIGHT.x, LIGHT.y); LIGHT.x /= l; LIGHT.y /= l; }
  RIM = null;
  if (rig.rim) {
    // an edge light only reads when the source is behind (or beside) the subject as seen from this camera
    const src = rig.rim.dir ? [at[0] + rig.rim.from[0] * 1000, at[1] + rig.rim.from[1] * 1000, at[2] + rig.rim.from[2] * 1000] : rig.rim.from;
    const behind = clamp((cam.view(...src).Z - cam.view(...at).Z) / 300 + .3);
    if (behind > .05) { const r = _toLight(cam, at, rig.rim); RIM = { x: r.x, y: r.y, color: `rgba(${rig.rim.color},${(rig.rim.a * behind).toFixed(3)})`, w: rig.rim.w || 5 }; }
  }
  CUR_RIG = rig;
  return rig;
}
let CUR_RIG = null;
// floor shadow cast away from the key light: soft ellipse on the ground plane, projected through the camera
function groundShadow(cam, X, Z, rx, rz, a = .4, o = {}) {
  const rig = CUR_RIG, L = rig && rig.key;
  let ox = 0, oz = 0;
  if (L && !L.dir && o.h) {   // offset away from a point light, proportional to object height
    const dx = X - L.from[0], dz = Z - L.from[2], hl = Math.max(40, L.from[1] - o.h), dl = Math.hypot(dx, dz) || 1;
    const k = Math.min(.8, o.h / hl) * (rig.cast.len || 1);
    ox = dx / dl * Math.min(dl, 200) * k * .5; oz = dz / dl * Math.min(dl, 200) * k * .5;
  }
  const c = cam.p(X + ox, o.y || 0, Z + oz); if (c.z < 10) return;
  const u = cam.p(X + ox + rx, o.y || 0, Z + oz), v = cam.p(X + ox, o.y || 0, Z + oz + rz);
  const col = o.col || (rig ? rig.shadow.color : '20,12,24');
  g.save(); g.transform(u.x - c.x, u.y - c.y, v.x - c.x, v.y - c.y, c.x, c.y);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(.5, `rgba(${col},${a * .6})`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
}
// clamp depth-of-field so backgrounds stay readable (series rule: max ~4px)
function dof(px) { return Math.min(px, CUR_RIG ? CUR_RIG.maxBlur : 4); }

/* ---- series rigs ---- */
defineRig('laundromat', {
  key: { from: [80, 300, 560], color: '255,240,212', k: .32 },       // fluorescent panel over the counter
  shadow: { color: '34,34,62', k: .34 },
  rim: { from: [105, 140, -400], color: '150,190,255', a: .32, w: 5 },  // cold street light through the door
  grade: 'rgba(255,220,170,.14)', vig: .46, maxBlur: 4,
});
defineRig('street-night', {
  key: { from: [-20, 420, 600], color: '255,214,160', k: .32 }, shadow: { color: '24,22,58', k: .4 },
  rim: { from: [0, 300, 4000], color: '150,170,255', a: .3, w: 5 }, grade: 'rgba(120,150,255,.12)', vig: .55,
});
defineRig('pier-moon', {
  key: { from: [-.4, .7, 1], dir: true, color: '220,230,255', k: .28 }, shadow: { color: '18,22,60', k: .42 },
  rim: { from: [-.6, .5, 1], dir: true, color: '200,220,255', a: .38, w: 6 }, grade: 'rgba(110,140,255,.14)', vig: .55,
});
