// Procedural low-poly human with a joint hierarchy and procedural poses.
// All materials are opaque MeshStandardMaterial with flat shading.
import * as THREE from 'three';

const matCache = new Map();
export function flatMat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(
      key,
      new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.78, metalness: 0, ...opts })
    );
  }
  return matCache.get(key);
}

function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Tapered limb whose top sits at the joint origin and extends down -Y.
function limbGeo(rTop, rBot, len, seg = 7, sz = 1) {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, seg, 1);
  g.translate(0, -len / 2, 0);
  g.scale(1, 1, sz);
  return g;
}

function joint(parent, x, y, z, name) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

/**
 * opts: { skin, hair, hairStyle: 'short'|'long'|'bald'|'bun', beard, top, topStyle: 'jacket'|'hoodie'|'coat',
 *         shirt, pants, shoes, shoulder (width scale), height (scale) }
 */
export function createHuman(opts) {
  const o = Object.assign(
    {
      skin: '#c68e6a', hair: '#2a1d15', hairStyle: 'short', beard: false,
      top: '#2f4858', topStyle: 'jacket', shirt: '#e9e4da', pants: '#2b3550', shoes: '#4a2f22',
      shoulder: 1, height: 1, belly: 1,
    },
    opts
  );
  const skin = flatMat(o.skin, { roughness: 0.65 });
  const hair = flatMat(o.hair, { roughness: 0.9 });
  const top = flatMat(o.top);
  const shirt = flatMat(o.shirt);
  const pants = flatMat(o.pants, { roughness: 0.85 });
  const shoes = flatMat(o.shoes, { roughness: 0.55 });
  const sole = flatMat('#1d1b1a');
  const dark = flatMat('#1a1412', { roughness: 0.4 });
  const white = flatMat('#f1ede6', { roughness: 0.4 });
  const lip = flatMat('#7a3b30');

  const root = new THREE.Group();
  const body = new THREE.Group(); // scaled container
  body.scale.setScalar(o.height);
  root.add(body);
  const j = {};
  const sw = o.shoulder;

  // ---- hips & legs
  j.hips = joint(body, 0, 1.005, 0, "hips");
  mesh(new THREE.CylinderGeometry(0.16 * sw, 0.15 * sw, 0.2, 8).scale(1, 1, 0.68), pants, j.hips, 0, -0.03, 0);
  mesh(new THREE.CylinderGeometry(0.163 * sw, 0.163 * sw, 0.04, 8).scale(1, 1, 0.7), flatMat('#2a211c', { roughness: 0.5 }), j.hips, 0, 0.065, 0); // belt

  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    const hip = (j['hip' + side] = joint(j.hips, 0.09 * s * sw, -0.06, 0, 'hip' + side));
    mesh(limbGeo(0.085, 0.064, 0.44, 7), pants, hip);
    const knee = (j['knee' + side] = joint(hip, 0, -0.44, 0, 'knee' + side));
    mesh(new THREE.IcosahedronGeometry(0.064, 0), pants, knee);
    mesh(limbGeo(0.062, 0.046, 0.42, 7), pants, knee);
    mesh(limbGeo(0.05, 0.052, 0.07, 7), pants, knee, 0, -0.38, 0); // cuff
    const ankle = (j['ankle' + side] = joint(knee, 0, -0.43, 0, 'ankle' + side));
    const shoe = new THREE.BoxGeometry(0.1, 0.07, 0.25);
    mesh(shoe, shoes, ankle, 0, -0.025, 0.05);
    mesh(new THREE.BoxGeometry(0.104, 0.022, 0.26), sole, ankle, 0, -0.064, 0.05);
    mesh(new THREE.BoxGeometry(0.09, 0.05, 0.08).translate(0, 0, 0), shoes, ankle, 0, -0.012, 0.16).rotation.x = 0.35; // toe cap
  }

  // ---- torso
  j.spine = joint(j.hips, 0, 0.07, 0, 'spine');
  const torsoLen = 0.5;
  const torsoTop = o.topStyle === 'coat' ? 0.2 : 0.19;
  const torso = new THREE.CylinderGeometry(torsoTop * sw, 0.165 * sw * o.belly, torsoLen, 8, 2);
  torso.scale(1, 1, 0.62);
  torso.translate(0, torsoLen / 2, 0);
  mesh(torso, top, j.spine, 0, 0, 0);
  if (o.topStyle === 'coat') {
    // long coat skirt
    const skirt = new THREE.CylinderGeometry(0.17 * sw, 0.2 * sw, 0.36, 8, 1, true);
    skirt.scale(1, 1, 0.66);
    mesh(skirt, top, j.spine, 0, -0.17, 0).material = flatMat(o.top, { side: THREE.DoubleSide });
  }
  if (o.topStyle !== 'hoodie') {
    // shirt panel + lapels (open jacket front)
    mesh(new THREE.BoxGeometry(0.11 * sw, 0.36, 0.02), shirt, j.spine, 0, 0.3, 0.098);
    for (const s of [1, -1]) {
      const lap = mesh(new THREE.BoxGeometry(0.06, 0.26, 0.022), top, j.spine, 0.06 * s * sw, 0.36, 0.106);
      lap.rotation.z = -0.32 * s;
      lap.rotation.y = 0.25 * s;
    }
    mesh(new THREE.BoxGeometry(0.02, 0.18, 0.01), flatMat('#7d2f2b'), j.spine, 0, 0.3, 0.11); // tie/placket accent
  } else {
    // hoodie pocket + strings + hood
    mesh(new THREE.BoxGeometry(0.22 * sw, 0.1, 0.03), top, j.spine, 0, 0.1, 0.1);
    for (const s of [1, -1]) mesh(new THREE.BoxGeometry(0.008, 0.11, 0.008), white, j.spine, 0.03 * s, 0.38, 0.11);
  }

  j.chest = joint(j.spine, 0, 0.4, 0, 'chest');
  // ---- neck & head
  j.neck = joint(j.chest, 0, 0.1, 0, 'neck');
  mesh(limbGeo(0.05, 0.055, 0.1, 7).translate(0, 0.1, 0), skin, j.neck);
  if (o.topStyle === 'hoodie') {
    const hood = new THREE.TorusGeometry(0.09, 0.04, 5, 9);
    hood.rotateX(Math.PI / 2);
    mesh(hood, top, j.neck, 0, 0.01, -0.02);
  } else {
    // collar
    const col = new THREE.CylinderGeometry(0.075, 0.09, 0.06, 8, 1, true);
    mesh(col, flatMat(o.shirt, { side: THREE.DoubleSide }), j.neck, 0, 0.03, 0);
  }
  j.head = joint(j.neck, 0, 0.1, 0, 'head');
  const headG = new THREE.IcosahedronGeometry(0.112, 1);
  headG.scale(0.88, 1.1, 0.98);
  mesh(headG, skin, j.head, 0, 0.1, 0.005);
  // jaw
  const jaw = new THREE.CylinderGeometry(0.085, 0.05, 0.09, 7);
  jaw.scale(1, 1, 0.95);
  mesh(jaw, skin, j.head, 0, 0.03, 0.02);
  // nose
  const nose = new THREE.ConeGeometry(0.019, 0.05, 4);
  nose.rotateX(Math.PI / 2 + 0.35);
  mesh(nose, skin, j.head, 0, 0.085, 0.112);
  // ears
  for (const s of [1, -1]) {
    const ear = new THREE.IcosahedronGeometry(0.026, 0);
    ear.scale(0.5, 1.1, 0.9);
    mesh(ear, skin, j.head, 0.098 * s, 0.095, -0.005);
  }
  // eyes (white + iris) and brows
  for (const s of [1, -1]) {
    mesh(new THREE.BoxGeometry(0.03, 0.016, 0.01), white, j.head, 0.038 * s, 0.112, 0.1);
    const iris = mesh(new THREE.BoxGeometry(0.014, 0.014, 0.012), dark, j.head, 0.038 * s, 0.112, 0.104);
    j['eye' + (s > 0 ? 'L' : 'R')] = iris;
    const brow = mesh(new THREE.BoxGeometry(0.038, 0.009, 0.012), hair, j.head, 0.038 * s, 0.137, 0.101);
    j['brow' + (s > 0 ? 'L' : 'R')] = brow;
  }
  j.mouth = mesh(new THREE.BoxGeometry(0.038, 0.008, 0.01), lip, j.head, 0, 0.042, 0.1);
  // hair
  if (o.hairStyle !== 'bald') {
    const cap = new THREE.SphereGeometry(0.118, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.52);
    cap.scale(0.95, 1.0, 1.06);
    mesh(cap, hair, j.head, 0, 0.13, -0.01).rotation.x = -0.22;
    // fringe
    const fringe = new THREE.BoxGeometry(0.17, 0.035, 0.05);
    mesh(fringe, hair, j.head, 0, 0.19, 0.075).rotation.x = 0.4;
  } else {
    const ring = new THREE.CylinderGeometry(0.105, 0.108, 0.05, 9, 1, true);
    ring.scale(0.92, 1, 1.02);
    mesh(ring, flatMat(o.hair, { side: THREE.DoubleSide }), j.head, 0, 0.1, -0.012);
  }
  if (o.hairStyle === 'long') {
    const back = new THREE.BoxGeometry(0.2, 0.3, 0.06);
    mesh(back, hair, j.head, 0, 0.03, -0.08).rotation.x = 0.12;
  }
  if (o.hairStyle === 'bun') {
    mesh(new THREE.IcosahedronGeometry(0.045, 0), hair, j.head, 0, 0.21, -0.07);
  }
  if (o.beard) {
    const beard = new THREE.CylinderGeometry(0.088, 0.055, 0.08, 7, 1, true);
    beard.scale(1, 1, 0.98);
    mesh(beard, flatMat(o.hair, { side: THREE.DoubleSide }), j.head, 0, 0.03, 0.022);
    mesh(new THREE.BoxGeometry(0.05, 0.012, 0.012), hair, j.head, 0, 0.058, 0.105); // moustache
  }

  // ---- arms
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1;
    const sh = (j['shoulder' + side] = joint(j.chest, 0.2 * s * sw, 0.06, 0, 'shoulder' + side));
    sh.userData.rest = sh.position.clone();
    mesh(new THREE.IcosahedronGeometry(0.068, 0), top, sh);
    mesh(limbGeo(0.064, 0.052, 0.29, 7), top, sh);
    const el = (j['elbow' + side] = joint(sh, 0, -0.29, 0, 'elbow' + side));
    mesh(new THREE.IcosahedronGeometry(0.053, 0), top, el);
    mesh(limbGeo(0.052, 0.042, 0.24, 7), top, el);
    mesh(limbGeo(0.045, 0.045, 0.03, 7), shirt, el, 0, -0.235, 0); // cuff
    const wr = (j['wrist' + side] = joint(el, 0, -0.26, 0, 'wrist' + side));
    const palm = new THREE.BoxGeometry(0.075, 0.09, 0.034);
    mesh(palm, skin, wr, 0, -0.045, 0);
    const fingers = new THREE.BoxGeometry(0.07, 0.05, 0.03);
    mesh(fingers, skin, wr, 0, -0.105, 0.006).rotation.x = -0.25;
    const thumb = new THREE.BoxGeometry(0.022, 0.05, 0.024);
    const th = mesh(thumb, skin, wr, -0.038 * s, -0.04, 0.02);
    th.rotation.z = 0.5 * s;
  }

  return { root, body, j, opts: o };
}

// Reset all joint rotations so poses are a pure function of their inputs.
export function resetPose(h) {
  for (const k in h.j) {
    const n = h.j[k];
    if (n.isGroup) n.rotation.set(0, 0, 0);
    if (n.userData.rest) n.position.copy(n.userData.rest);
  }
  h.j.hips.position.set(0, 1.005, 0);
  for (const k of ['browL', 'browR']) h.j[k].position.y = 0.137;
  h.j.mouth.scale.set(1, 1, 1);
}

// Procedural walk cycle. phase: radians; amp: 0 (standing) … 1 (full stride).
export function applyWalk(h, phase, amp) {
  const j = h.j;
  const sL = Math.sin(phase);
  const cL = Math.cos(phase);
  const legs = [
    ['L', sL, cL],
    ['R', -sL, -cL],
  ];
  for (const [side, s, c] of legs) {
    const thigh = -0.4 * amp * s;
    const knee = 0.05 + amp * (0.06 + 0.66 * Math.pow(Math.max(0, c), 1.6));
    j['hip' + side].rotation.x = thigh - 0.02;
    j['knee' + side].rotation.x = knee;
    // keep foot near flat; add a little toe-off at the end of stance
    const toeOff = 0.35 * amp * Math.max(0, Math.sin(phase * (side === 'L' ? 1 : 1) + (side === 'L' ? -2.4 : 0.74)));
    j['ankle' + side].rotation.x = -(thigh + knee) * 0.9 + toeOff * 0.4;
  }
  j.hips.position.y = 1.005 - 0.028 * amp * sL * sL + 0.006 * amp;
  j.hips.rotation.y = 0.08 * amp * sL;
  j.hips.rotation.z = 0.025 * amp * cL;
  j.spine.rotation.y = -0.11 * amp * sL;
  j.spine.rotation.x = 0.045 * amp;
  j.chest.rotation.z = -0.02 * amp * cL;
  j.neck.rotation.y = 0.05 * amp * sL;
  // arms counter-swing
  j.shoulderL.rotation.x = 0.34 * amp * sL;
  j.shoulderL.rotation.z = 0.07;
  j.elbowL.rotation.x = -0.2 - 0.22 * amp * Math.max(0, -sL);
  j.shoulderR.rotation.x = -0.34 * amp * sL;
  j.shoulderR.rotation.z = -0.07;
  j.elbowR.rotation.x = -0.2 - 0.22 * amp * Math.max(0, sL);
}

// Weighted blend helper for single rotation channels.
export function blendRot(node, axis, value, w) {
  node.rotation[axis] = node.rotation[axis] * (1 - w) + value * w;
}

// Head look in the character's local space. yaw: + = toward character's left.
export function lookAt(h, yaw, pitch, w = 1, roll = 0) {
  const j = h.j;
  blendRot(j.neck, 'y', yaw * 0.4, w);
  blendRot(j.head, 'y', yaw * 0.6, w);
  blendRot(j.neck, 'x', pitch * 0.45, w);
  blendRot(j.head, 'x', pitch * 0.55, w);
  blendRot(j.head, 'z', roll, w);
}

// Computes yaw/pitch to look at a world point from a character root.
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
export function lookAngles(h, world, eyeHeight = 1.66) {
  h.root.updateMatrixWorld(true);
  _v.copy(world);
  h.root.worldToLocal(_v);
  _v.y -= eyeHeight * h.opts.height;
  const yaw = Math.atan2(_v.x, _v.z);
  const pitch = -Math.atan2(_v.y, Math.hypot(_v.x, _v.z));
  return { yaw: THREE.MathUtils.clamp(yaw, -1.4, 1.4), pitch: THREE.MathUtils.clamp(pitch, -1.0, 0.9) };
}

// "Floating" pose: limbs drift loosely, as if weightless.
export function applyFloat(h, t, w, seed = 0) {
  const j = h.j;
  const f = (a, b) => Math.sin(t * a + seed * 1.7 + b);
  blendRot(j.shoulderL, 'z', 1.05 + 0.18 * f(2.3, 0), w);
  blendRot(j.shoulderR, 'z', -1.0 - 0.18 * f(2.1, 1), w);
  blendRot(j.shoulderL, 'x', -0.25 + 0.25 * f(1.7, 2), w);
  blendRot(j.shoulderR, 'x', -0.15 + 0.25 * f(1.5, 3), w);
  blendRot(j.elbowL, 'x', -0.45 + 0.2 * f(2.6, 4), w);
  blendRot(j.elbowR, 'x', -0.5 + 0.2 * f(2.4, 5), w);
  blendRot(j.hipL, 'x', -0.3 + 0.22 * f(1.9, 6), w);
  blendRot(j.hipR, 'x', -0.05 + 0.22 * f(1.6, 7), w);
  blendRot(j.hipL, 'z', 0.1, w);
  blendRot(j.hipR, 'z', -0.1, w);
  blendRot(j.kneeL, 'x', 0.55 + 0.25 * f(2.2, 8), w);
  blendRot(j.kneeR, 'x', 0.35 + 0.25 * f(2.0, 9), w);
  blendRot(j.ankleL, 'x', 0.45, w);
  blendRot(j.ankleR, 'x', 0.4, w);
  blendRot(j.spine, 'x', -0.08 + 0.05 * f(1.2, 10), w);
}

export function surprisedFace(h, k) {
  h.j.browL.position.y = 0.137 + 0.014 * k;
  h.j.browR.position.y = 0.137 + 0.01 * k;
  h.j.browL.rotation.z = 0.15 * k;
  h.j.browR.rotation.z = -0.25 * k; // one brow skeptical
  h.j.mouth.scale.set(1 - 0.35 * k, 1 + 2.4 * k, 1);
}
