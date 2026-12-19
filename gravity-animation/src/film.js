// The film: builds the scene once, then renderAt(t) poses everything as a
// pure function of t and renders one frame. No state carries between frames,
// so any frame can be rendered in any order (deterministic, seekable).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  DURATION, FPS, BEATS, FLOATERS, BYSTANDERS, CAR_ALARM, MAN_Z,
  manWalk, walkerWalk, manLift, manDrift, clamp, lerp, smoothstep, easeOutCubic, easeInOutSine, mulberry32, wobble,
} from './timeline.js';
import {
  createHuman, resetPose, applyWalk, applyFloat, lookAt, lookAngles, blendRot, surprisedFace, flatMat,
} from './human.js';
import {
  add, createCar, createTrashCan, createCone, createBench, createNewsBox, createMailbox, createCup,
} from './props.js';
import { buildCity, buildSky } from './city.js';

const SIDEWALK_Y = 0.16;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ camera
// Keyframed one-take camera: cubic Hermite through keys (Catmull-Rom tangents),
// coming to rest on the last key.
// Shot A (0–4 s): tracking walk, then push-in on the coffee.
// Shot B (4–10 s): hard cut on the gravity "boom" to an over-the-shoulder
// reveal, then a dramatic crane pull-back from 7 s.
const SHOT_A = [
  { t: 0.0, pos: V(1.85, 0.85, 4.4), tgt: V(-7.6, 2.3, 8.6), fov: 50 },
  { t: 1.0, pos: V(2.95, 0.92, 4.5), tgt: V(-5.8, 2.2, 8.4), fov: 47 },
  { t: 2.0, pos: V(2.3, 1.3, 5.0), tgt: V(-0.9, 1.75, 7.3), fov: 40 },
  { t: 3.0, pos: V(1.95, 1.62, 4.85), tgt: V(0.2, 1.86, 6.95), fov: 38 },
  { t: 4.0, pos: V(1.82, 1.66, 4.98), tgt: V(0.22, 1.9, 6.95), fov: 36 },
];
const SHOT_B = [
  { t: 4.0, pos: V(-3.3, 1.2, 8.9), tgt: V(4.5, 2.1, 4.4), fov: 50 },
  { t: 5.5, pos: V(-3.0, 1.05, 8.6), tgt: V(5.0, 3.0, 4.3), fov: 50 },
  { t: 7.0, pos: V(-3.4, 1.35, 8.7), tgt: V(4.6, 3.9, 4.8), fov: 52 },
];
// 7–10 s: pull back down the street on a curved (quadratic Bezier) path that
// arcs up over the sidewalk clutter and tilts up, so the man ends floating
// against the sky. Eased out: it punches on the big hit, then settles.
const PULL = {
  p: [V(-3.4, 1.35, 8.7), V(-6.5, 3.0, 4.4), V(-10.5, 1.4, 5.3)],
  g: [V(4.6, 3.9, 4.8), V(2.0, 4.6, 6.0), V(0.5, 5.5, 5.6)],
  fov: [52, 60],
};
export const CUT_AT = 4.0;
const keysAt = (t) => (t < CUT_AT ? SHOT_A : SHOT_B);
const bez = (q, u) => new THREE.Vector3().addScaledVector(q[0], (1 - u) * (1 - u)).addScaledVector(q[1], 2 * u * (1 - u)).addScaledVector(q[2], u * u);
function cameraAt(t) {
  if (t >= BEATS.bigHit) {
    const u = 1 - Math.pow(1 - clamp((t - BEATS.bigHit) / (DURATION - BEATS.bigHit)), 2.6);
    return { pos: bez(PULL.p, u), tgt: bez(PULL.g, u), fov: lerp(PULL.fov[0], PULL.fov[1], u) };
  }
  const K = keysAt(t);
  return { pos: hermite(K, t, 'pos'), tgt: hermite(K, t, 'tgt'), fov: fovAt(t) };
}

function hermite(keys, t, field) {
  const n = keys.length;
  let i = 0;
  while (i < n - 2 && t > keys[i + 1].t) i++;
  const k0 = keys[i];
  const k1 = keys[i + 1];
  const h = k1.t - k0.t;
  const u = clamp((t - k0.t) / h);
  const tangent = (j) => {
    if (j === 0) return keys[1][field].clone().sub(keys[0][field]).divideScalar(keys[1].t - keys[0].t);
    if (j === n - 1) return new THREE.Vector3(); // ease into final framing
    return keys[j + 1][field].clone().sub(keys[j - 1][field]).divideScalar(keys[j + 1].t - keys[j - 1].t);
  };
  const m0 = tangent(i).multiplyScalar(h);
  const m1 = tangent(i + 1).multiplyScalar(h);
  const u2 = u * u;
  const u3 = u2 * u;
  return new THREE.Vector3()
    .addScaledVector(k0[field], 2 * u3 - 3 * u2 + 1)
    .addScaledVector(m0, u3 - 2 * u2 + u)
    .addScaledVector(k1[field], -2 * u3 + 3 * u2)
    .addScaledVector(m1, u3 - u2);
}
function fovAt(t) {
  const K = keysAt(t);
  let i = 0;
  while (i < K.length - 2 && t > K[i + 1].t) i++;
  const a = K[i];
  const b = K[i + 1];
  return lerp(a.fov, b.fov, easeInOutSine((t - a.t) / (b.t - a.t)));
}
function shake(t) {
  // handheld drift + impacts at the gravity pulse and the big hit
  const base = V(wobble(t * 1.3, 1) * 0.008, wobble(t * 1.1, 2) * 0.007, wobble(t * 0.9, 3) * 0.006);
  for (const [t0, amp, decay] of [[BEATS.gravityPulse, 0.035, 3.2], [BEATS.bigHit, 0.05, 2.6]]) {
    const d = t - t0;
    if (d > 0) {
      const e = amp * Math.exp(-d * decay);
      base.x += e * Math.sin(d * 37.0);
      base.y += e * Math.sin(d * 29.0 + 1.3);
    }
  }
  return base;
}

// --------------------------------------------------------- grade / vignette
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1080, 1920) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main(){
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, col * vec3(0.93, 0.99, 1.07), (1.0 - l) * 0.35);   // cool shadows
      col = mix(col, col * vec3(1.05, 1.0, 0.93), l * 0.25);            // warm highlights
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.18);               // gentle S-curve
      vec2 d = vUv - 0.5; d.x *= uRes.x / uRes.y;
      col *= mix(0.68, 1.0, smoothstep(0.85, 0.22, length(d)));          // vignette
      float g = hash(floor(vUv * uRes) + floor(uTime * 30.0) * 17.0) - 0.5;
      col += g * 0.022;                                                  // film grain (deterministic per frame)
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`,
};

export function createFilm(canvas, { width = 1080, height = 1920, pixelRatio = 1, shadowSize = 4096, samples = 4 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const fogColor = new THREE.Color('#c9b7a2');
  scene.fog = new THREE.Fog(fogColor, 45, 230);
  scene.background = fogColor;

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 900);

  // ---------------------------------------------------------------- light
  const sunDir = V(0.62, 0.7, -0.33).normalize(); // late-afternoon sun down the street axis
  const sky = buildSky(scene, sunDir);
  // environment (reflections) from the sky gradient only
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  buildSky(envScene, sunDir);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(500, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4a4440' }));
  ground.position.y = -5;
  envScene.add(ground);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 0.55;

  const hemi = new THREE.HemisphereLight('#b8c9dc', '#5e5047', 1.0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffd3a0', 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight('#9fb4d6', 0.45);
  fill.position.set(30, 12, 40);
  scene.add(fill);

  // ----------------------------------------------------------------- city
  const { trees } = buildCity(scene);

  // ------------------------------------------------------------ characters
  const man = createHuman({ skin: '#c68e6a', hair: '#2a1d15', beard: true, top: '#34505f', shirt: '#ece7dd', pants: '#2b3448', shoes: '#5a3826' });
  const woman = createHuman({ skin: '#8d5a3c', hair: '#141010', hairStyle: 'long', top: '#c9922e', topStyle: 'coat', shirt: '#3a2f2a', pants: '#1f1f24', shoes: '#1a1a1a', shoulder: 0.9, height: 0.96 });
  const oldMan = createHuman({ skin: '#e0b394', hair: '#b9b5ae', hairStyle: 'bald', beard: true, top: '#5d6168', topStyle: 'coat', shirt: '#d9d2c2', pants: '#8a7a62', shoes: '#3a2a20', belly: 1.12, height: 0.98 });
  const walker = createHuman({ skin: '#a86f4c', hair: '#3b2416', hairStyle: 'bun', top: '#9b2f2f', topStyle: 'hoodie', pants: '#34445e', shoes: '#e8e6e0', height: 0.97, shoulder: 0.93 });
  for (const h of [man, woman, oldMan, walker]) scene.add(h.root);
  // phone for the woman
  const phone = new THREE.Group();
  add(phone, new THREE.BoxGeometry(0.075, 0.15, 0.012), flatMat('#151515', { roughness: 0.3 }));
  add(phone, new THREE.BoxGeometry(0.065, 0.13, 0.002), flatMat('#202a33', { emissive: '#8fb0d0', emissiveIntensity: 0.35 }), 0, 0, 0.007, false);
  phone.position.set(0.03, -0.1, 0.03);
  phone.rotation.set(-0.3, 0, 0);
  woman.j.wristR.add(phone);

  // coffee cup (world space, held by a grip anchor in the right hand)
  const cup = createCup();
  scene.add(cup);
  const grip = new THREE.Object3D();
  grip.position.set(-0.05, -0.075, 0.02);
  man.j.wristL.add(grip);
  const cupLid = cup.userData.lid;
  const flyLid = cupLid.clone();
  scene.add(flyLid);

  // coffee "blob" (smooth, glossy, wobbling liquid)
  const blobGeo = new THREE.SphereGeometry(0.055, 28, 20);
  const blobBase = blobGeo.attributes.position.array.slice();
  const coffeeMat = new THREE.MeshPhysicalMaterial({ color: '#4a2611', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0, envMapIntensity: 1.4 });
  const blob = new THREE.Mesh(blobGeo, coffeeMat);
  blob.castShadow = true;
  scene.add(blob);
  const drops = [];
  const dropGeo = new THREE.SphereGeometry(1, 10, 8);
  const rd = mulberry32(99);
  for (let i = 0; i < 11; i++) {
    const d = new THREE.Mesh(dropGeo, coffeeMat);
    d.castShadow = true;
    d.userData = { r: 0.085 + rd() * 0.09, s: 0.006 + rd() * 0.01, w: 1.2 + rd() * 1.8, p: rd() * 6.28, tilt: (rd() - 0.5) * 1.6, t0: BEATS.lidPop + 0.12 + i * 0.07, yo: (rd() - 0.5) * 0.08 };
    scene.add(d);
    drops.push(d);
  }

  // -------------------------------------------------------------- floaters
  const floaters = [];
  const rf = mulberry32(4242);
  for (const spec of FLOATERS) {
    let obj;
    if (spec.kind === 'car') obj = createCar(spec);
    else if (spec.kind === 'trash') obj = createTrashCan();
    else if (spec.kind === 'cone') obj = createCone();
    else if (spec.kind === 'bench') obj = createBench();
    else if (spec.kind === 'newsbox') obj = createNewsBox();
    else if (spec.kind === 'mailbox') obj = createMailbox();
    const onRoad = Math.abs(spec.z) < 5.2;
    const baseY = onRoad ? 0 : SIDEWALK_Y;
    obj.position.set(spec.x, baseY, spec.z);
    obj.rotation.y = spec.rotY;
    scene.add(obj);
    const heavy = spec.kind === 'car';
    const f = {
      spec, obj, base: obj.position.clone(), baseRot: obj.rotation.clone(), seed: rf() * 100,
      drift: V((rf() - 0.5) * (heavy ? 0.25 : 0.6), 0, (rf() - 0.5) * (heavy ? 0.25 : 0.6)),
      spin: V((rf() - 0.5) * (heavy ? 0.22 : 1.4), (rf() - 0.5) * (heavy ? 0.25 : 1.2), (rf() - 0.5) * (heavy ? 0.22 : 1.4)),
    };
    if (spec.id === CAR_ALARM.carId) {
      // clone light materials so only this car blinks
      f.blink = [];
      obj.traverse((m) => {
        if (m.isMesh && m.material.emissiveIntensity > 0.3 && m.material.emissiveIntensity < 0.5) {
          m.material = m.material.clone();
          f.blink.push(m.material);
        }
        if (m.isMesh && m.material.emissiveIntensity > 0.34 && m.material.emissiveIntensity < 0.36) {
          if (!f.blink.includes(m.material)) { m.material = m.material.clone(); f.blink.push(m.material); }
        }
      });
    }
    if (spec.kind === 'trash') {
      // lid floats separately; trash pieces spill out
      const lid = obj.userData.lid;
      f.lid = lid;
      f.lidSpin = V((rf() - 0.5) * 6, (rf() - 0.5) * 4, (rf() - 0.5) * 6);
      f.bits = [];
      const cols = ['#e9e4d8', '#c9c1ae', '#b33a2c', '#9ea3a6', '#d8c27a', '#7c9a5a'];
      for (let i = 0; i < 9; i++) {
        const geo = i % 3 === 0 ? new THREE.CylinderGeometry(0.03, 0.03, 0.11, 8) : new THREE.IcosahedronGeometry(0.045 + rf() * 0.03, 0);
        const m = add(scene, geo, flatMat(cols[i % cols.length], { roughness: 0.7, metalness: i % 3 === 0 ? 0.6 : 0 }));
        m.visible = false;
        f.bits.push({ m, t0: spec.t0 + 0.18 + i * 0.06, v: V((rf() - 0.5) * 1.2, 0.8 + rf() * 1.2, (rf() - 0.5) * 1.2), a: 1.8 + rf() * 1.6, spin: V(rf() * 8, rf() * 8, rf() * 8) });
      }
    }
    floaters.push(f);
  }
  const floaterById = Object.fromEntries(floaters.map((f) => [f.spec.id, f]));

  // ---------------------------------------------------- debris & dust motes
  const debris = [];
  const rdb = mulberry32(777);
  const debrisKinds = [
    { geo: new THREE.IcosahedronGeometry(0.06, 0), mat: flatMat('#ebe6da', { roughness: 0.9 }) }, // paper ball
    { geo: new THREE.PlaneGeometry(0.32, 0.42), mat: flatMat('#d9d5ca', { roughness: 0.9, side: THREE.DoubleSide }) }, // newspaper
    { geo: new THREE.CircleGeometry(0.07, 3), mat: flatMat('#8a7a2e', { roughness: 0.9, side: THREE.DoubleSide }) }, // leaf
    { geo: new THREE.CircleGeometry(0.06, 3), mat: flatMat('#a5562a', { roughness: 0.9, side: THREE.DoubleSide }) }, // leaf
    { geo: new THREE.CylinderGeometry(0.033, 0.033, 0.12, 8), mat: flatMat('#b8bcc0', { roughness: 0.3, metalness: 0.8 }) }, // can
    { geo: new THREE.BoxGeometry(0.16, 0.1, 0.1), mat: flatMat('#a88b62', { roughness: 0.9 }) }, // box
  ];
  const debrisCounts = [26, 14, 40, 30, 14, 8];
  const debrisMeshes = debrisKinds.map((k, i) => {
    const im = new THREE.InstancedMesh(k.geo, k.mat, debrisCounts[i]);
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    scene.add(im);
    return im;
  });
  debrisKinds.forEach((k, ki) => {
    for (let i = 0; i < debrisCounts[ki]; i++) {
      const isLeaf = ki === 2 || ki === 3;
      let x, z;
      if (isLeaf) {
        // leaves spawn near trees, mostly in the canopies
        const tr = trees[Math.floor(rdb() * trees.length)].position;
        x = tr.x + (rdb() - 0.5) * 2.4;
        z = tr.z + (rdb() - 0.5) * 2.4;
      } else {
        x = -16 + rdb() * 40;
        z = (rdb() < 0.5 ? 1 : -1) * (1 + rdb() * 8.5);
      }
      const inCanopy = isLeaf && rdb() < 0.65;
      const y = inCanopy ? 3.0 + rdb() * 1.6 : (Math.abs(z) > 5.2 ? SIDEWALK_Y : 0) + 0.02;
      const dist = Math.hypot(x - 1, z - 6);
      debris.push({
        im: debrisMeshes[ki], idx: i, base: V(x, y, z), flat: ki === 1 || isLeaf,
        t0: 4.0 + clamp(dist / 14, 0, 1) * 1.6 + rdb() * 1.6,
        a: 1.4 + rdb() * 2.4, drift: V((rdb() - 0.5) * 1.6, 0, (rdb() - 0.5) * 1.6),
        rot: V(rdb() * 6.28, rdb() * 6.28, rdb() * 6.28), spin: V((rdb() - 0.5) * 7, (rdb() - 0.5) * 7, (rdb() - 0.5) * 7),
        flutter: 2 + rdb() * 4, seed: rdb() * 50, scale: 0.8 + rdb() * 0.5,
      });
    }
  });
  const motes = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.018, 0), flatMat('#d8cbb4', { roughness: 0.6 }), 260);
  motes.frustumCulled = false;
  scene.add(motes);
  const moteData = [];
  const rm = mulberry32(31337);
  for (let i = 0; i < 260; i++) {
    moteData.push({ base: V(-10 + rm() * 24, rm() * 3.5, -2 + rm() * 11), t0: 4.0 + rm() * 2.5, v: 0.25 + rm() * 0.7, seed: rm() * 40 });
  }

  // ------------------------------------------------------------ composer
  const rt = new THREE.WebGLRenderTarget(width * pixelRatio, height * pixelRatio, { type: THREE.HalfFloatType, samples });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);

  // --------------------------------------------------------------- posing
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const tmpE = new THREE.Euler();
  const M4 = new THREE.Matrix4();

  function placeHuman(h, x, z, rotY, lift = 0) {
    h.root.position.set(x, SIDEWALK_Y + lift, z);
    h.root.rotation.set(0, rotY, 0);
  }

  // Blob anchor: the cup top at the moment the lid pops (computed once).
  let popPos = null;
  function cupTop(out) {
    grip.getWorldPosition(out);
    out.y += -0.07 + 0.14;
    return out;
  }

  function blobPos(t, out) {
    const k = t - BEATS.lidPop;
    const p0 = popPos;
    const w = manWalk(t);
    const face = tmpV2.set(w.x + 0.36, 1.88, MAN_Z - 0.06);
    const travel = easeInOutSine(clamp(k / 1.5));
    out.copy(p0).lerp(face, travel);
    out.y += 0.18 * Math.sin(Math.PI * clamp(k / 1.5)) * (1 - travel * 0.3); // arcs upward as it leaves
    out.x += 0.035 * Math.sin(t * 2.3) + 0.02 * Math.sin(t * 3.7);
    out.z += 0.03 * Math.sin(t * 1.9 + 1);
    out.y += 0.025 * Math.sin(t * 2.9) + 0.07 * Math.max(0, t - BEATS.gravityPulse) * 0.8;
    out.y += manLift(t);
    const dr = manDrift(t);
    out.x += dr.dx + 0.15 * smoothstep(7.0, 9.0, t);
    out.z += dr.dz;
    return out;
  }

  function poseMan(t) {
    const h = man;
    resetPose(h);
    const w = manWalk(t);
    const turn = 0.3 * smoothstep(4.3, 5.4, t) * (1 - smoothstep(6.8, 7.6, t));
    const lift = manLift(t);
    const fw = smoothstep(7.05, 7.9, t);
    const dr = manDrift(t);
    placeHuman(h, w.x + dr.dx, MAN_Z + dr.dz, Math.PI / 2 + turn + 0.35 * Math.max(0, t - BEATS.manLift) * fw, lift);
    h.root.rotation.z = 0.1 * fw * Math.sin(t * 1.3);
    h.root.rotation.x = -0.06 * fw;
    applyWalk(h, w.phase, w.amp);
    const j = h.j;
    // left arm carries the coffee in front of the body (camera side)
    j.shoulderL.rotation.x = -0.3 + 0.05 * w.amp * Math.sin(w.phase);
    j.shoulderL.rotation.z = 0.1;
    j.elbowL.rotation.x = -1.2;
    // inspect the cup
    const insp = smoothstep(2.05, 2.5, t) * (1 - smoothstep(4.1, 4.8, t));
    blendRot(j.shoulderL, 'x', -0.6, insp);
    blendRot(j.shoulderL, 'z', 0.2, insp);
    blendRot(j.elbowL, 'x', -1.6, insp);
    blendRot(j.spine, 'x', -0.07, smoothstep(2.2, 2.6, t) * (1 - smoothstep(4.5, 5.2, t)));
    // "what?" palm-up gesture with the free hand
    const shrug = smoothstep(2.9, 3.3, t) * (1 - smoothstep(3.85, 4.35, t));
    blendRot(j.shoulderR, 'x', -0.5, shrug);
    blendRot(j.shoulderR, 'z', -0.45, shrug);
    blendRot(j.elbowR, 'x', -1.3, shrug);
    blendRot(j.wristR, 'y', 1.1, shrug);
    j.shoulderL.position.y += 0.03 * shrug;
    j.shoulderR.position.y += 0.035 * shrug;
    // bracing as the world lets go
    const brace = smoothstep(4.0, 4.4, t) * (1 - smoothstep(6.9, 7.4, t));
    blendRot(j.shoulderR, 'z', -0.35, brace * 0.8);
    blendRot(j.shoulderR, 'x', -0.15, brace * 0.8);
    blendRot(j.elbowR, 'x', -0.5, brace * 0.8);
    // knees soften right before lift-off, heels rise
    const pre = smoothstep(6.85, 7.2, t) * (1 - fw);
    blendRot(j.kneeL, 'x', 0.35, pre);
    blendRot(j.kneeR, 'x', 0.35, pre);
    blendRot(j.hipL, 'x', -0.2, pre);
    blendRot(j.hipR, 'x', -0.2, pre);
    applyFloat(h, t, fw, 0);
    // keep coffee arm partially extended while floating
    blendRot(j.shoulderL, 'z', 0.85 + 0.1 * Math.sin(t * 2.1), fw);
    blendRot(j.elbowL, 'x', -0.9, fw);
    // head & face
    let yaw = 0, pitch = 0.06, roll = 0;
    if (t >= 1.85) {
      const a = lookAngles(h, blobPos(Math.max(t, BEATS.lidPop), tmpV));
      const wB = smoothstep(1.95, 2.25, t) * (1 - smoothstep(4.15, 4.6, t));
      yaw = lerp(yaw, a.yaw, wB);
      pitch = lerp(pitch, a.pitch, wB);
      roll = 0.17 * smoothstep(2.6, 3.0, t) * (1 - smoothstep(3.9, 4.3, t)); // puzzled head tilt
    }
    if (t >= 4.1) {
      const car = floaterById.carA.obj.position;
      const a = lookAngles(h, tmpV.set(car.x, car.y + 0.8, car.z));
      const wC = smoothstep(4.15, 4.6, t) * (1 - fw);
      yaw = lerp(yaw, a.yaw, wC);
      pitch = lerp(pitch, Math.min(a.pitch, -0.15) - 0.25 * smoothstep(5.5, 6.8, t), wC);
    }
    yaw = lerp(yaw, 0.35 * Math.sin(t * 0.9), fw);
    pitch = lerp(pitch, 0.45, fw); // looks down at the street falling away
    lookAt(h, yaw, pitch, 1, roll);
    surprisedFace(h, Math.max(smoothstep(2.15, 2.4, t) * (1 - 0.5 * smoothstep(3.4, 3.9, t)), smoothstep(4.05, 4.3, t)));
  }

  function poseWoman(t) {
    const h = woman;
    resetPose(h);
    const b = BYSTANDERS.phoneWoman;
    const dt = Math.max(0, t - b.lift);
    const fw = smoothstep(b.lift - 0.1, b.lift + 0.7, t);
    placeHuman(h, b.x, b.z, b.rotY + 0.4 * dt * fw, 0.5 * 0.95 * dt * dt + 0.06 * fw);
    applyWalk(h, 0, 0);
    h.j.chest.rotation.x = 0.015 * Math.sin(t * 2.2);
    const notice = smoothstep(4.35, 4.85, t);
    blendRot(h.j.shoulderR, 'x', -0.55, 1 - notice * 0.8);
    blendRot(h.j.elbowR, 'x', -1.55, 1 - notice * 0.7);
    blendRot(h.j.shoulderL, 'x', -0.25, 1 - notice);
    blendRot(h.j.elbowL, 'x', -1.2, 1 - notice);
    lookAt(h, 0.05 + 0.35 * notice, lerp(0.5, -0.55, notice), 1);
    applyFloat(h, t, fw, 2);
    surprisedFace(h, notice);
  }

  function poseOldMan(t) {
    const h = oldMan;
    resetPose(h);
    const b = BYSTANDERS.oldMan;
    const dt = Math.max(0, t - b.lift);
    const fw = smoothstep(b.lift - 0.1, b.lift + 0.7, t);
    placeHuman(h, b.x, b.z, b.rotY, 0.5 * 0.8 * dt * dt + 0.05 * fw);
    applyWalk(h, 0, 0);
    const point = smoothstep(4.6, 5.1, t);
    blendRot(h.j.shoulderR, 'x', -2.55, point);
    blendRot(h.j.shoulderR, 'z', -0.2, point);
    blendRot(h.j.elbowR, 'x', -0.2, point);
    const back = smoothstep(4.1, 4.5, t);
    blendRot(h.j.spine, 'x', -0.12, back);
    lookAt(h, -0.3 * back, -0.6 * back + 0.05, 1);
    applyFloat(h, t, fw, 5);
    surprisedFace(h, back);
  }

  function poseWalker(t) {
    const h = walker;
    resetPose(h);
    const w = walkerWalk(t);
    const b = BYSTANDERS.walker;
    const dt = Math.max(0, t - b.lift);
    const fw = smoothstep(b.lift - 0.1, b.lift + 0.7, t);
    const turn = 0.9 * smoothstep(4.6, 5.6, t);
    placeHuman(h, w.x, w.z, -Math.PI / 2 - turn - 0.3 * dt * fw, 0.5 * 1.1 * dt * dt + 0.06 * fw);
    applyWalk(h, w.phase, w.amp);
    const look = smoothstep(4.4, 4.9, t);
    lookAt(h, 0.4 * look, -0.65 * look, 1);
    applyFloat(h, t, fw, 9);
    surprisedFace(h, look);
  }

  function floatOffset(f, t, out, outRot) {
    const dt = t - f.spec.t0;
    out.set(0, 0, 0);
    outRot.set(0, 0, 0);
    if (dt < 0) {
      // pre-lift rattle
      const k = smoothstep(-0.45, 0, dt);
      out.y = k * 0.006 * Math.abs(Math.sin(t * 61 + f.seed));
      outRot.z = k * 0.008 * Math.sin(t * 47 + f.seed);
      return 0;
    }
    const a = f.spec.accel;
    out.y = 0.5 * a * dt * dt + 0.035 * smoothstep(0, 0.3, dt);
    out.x = 0.5 * f.drift.x * dt * dt + 0.02 * Math.sin(dt * 1.7 + f.seed) * dt;
    out.z = 0.5 * f.drift.z * dt * dt;
    const ang = (dt * dt * 0.5) / (1 + 0.4 * dt); // angular accel that eases off (drag)
    outRot.set(f.spin.x * ang, f.spin.y * ang, f.spin.z * ang);
    return dt;
  }

  function poseFloaters(t) {
    const off = new THREE.Vector3();
    const rot = new THREE.Vector3();
    for (const f of floaters) {
      const dt = floatOffset(f, t, off, rot);
      f.obj.position.copy(f.base).add(off);
      f.obj.rotation.set(f.baseRot.x + rot.x, f.baseRot.y + rot.y, f.baseRot.z + rot.z);
      if (f.obj.userData.wheels) {
        const droop = 0.11 * smoothstep(0, 0.6, dt);
        for (const wg of f.obj.userData.wheels) wg.position.y = wg.userData.rest.y - droop;
      }
      if (f.blink) {
        const on = t > CAR_ALARM.start && t < CAR_ALARM.end && Math.floor((t - CAR_ALARM.start) / 0.26) % 2 === 0;
        for (const m of f.blink) m.emissiveIntensity = on ? 1.6 : 0.35;
      }
      if (f.lid) {
        const ld = Math.max(0, dt - 0.08);
        f.lid.position.set(0, 0.86 + (dt > 0.08 ? 0.6 * ld + 0.9 * ld * ld : 0), 0);
        f.lid.rotation.set(f.lidSpin.x * ld * ld * 0.5, f.lidSpin.y * ld, f.lidSpin.z * ld * ld * 0.5);
        for (const b of f.bits) {
          const bd = t - b.t0;
          b.m.visible = bd > 0;
          if (bd > 0) {
            // spill from the can's mouth (in world space)
            tmpV.set(0, 0.8, 0);
            f.obj.localToWorld(tmpV);
            b.m.position.set(tmpV.x + b.v.x * bd, tmpV.y + b.v.y * bd + 0.5 * b.a * bd * bd, tmpV.z + b.v.z * bd);
            b.m.rotation.set(b.spin.x * bd, b.spin.y * bd, b.spin.z * bd);
          }
        }
      }
    }
  }

  function poseDebris(t) {
    const s = new THREE.Vector3();
    for (const d of debris) {
      const dt = t - d.t0;
      tmpV.copy(d.base);
      tmpE.set(d.flat ? -Math.PI / 2 + d.rot.x * 0.1 : d.rot.x, d.rot.y, d.flat ? d.rot.z * 0.1 : d.rot.z);
      if (dt > 0) {
        tmpV.x += 0.5 * d.drift.x * dt * dt + (d.flat ? 0.18 * Math.sin(dt * d.flutter + d.seed) : 0);
        tmpV.z += 0.5 * d.drift.z * dt * dt + (d.flat ? 0.12 * Math.cos(dt * d.flutter * 0.8 + d.seed) : 0);
        tmpV.y += 0.5 * d.a * dt * dt + 0.06 * smoothstep(0, 0.2, dt);
        tmpE.x += d.spin.x * dt;
        tmpE.y += d.spin.y * dt;
        tmpE.z += d.spin.z * dt;
      } else if (dt > -0.4) {
        tmpV.y += 0.01 * Math.abs(Math.sin(t * 50 + d.seed));
      }
      tmpQ.setFromEuler(tmpE);
      M4.compose(tmpV, tmpQ, s.setScalar(d.scale));
      d.im.setMatrixAt(d.idx, M4);
    }
    for (const im of debrisMeshes) im.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < moteData.length; i++) {
      const m = moteData[i];
      const dt = t - m.t0;
      const sc = dt > 0 ? smoothstep(0, 0.6, dt) : 0;
      tmpV.copy(m.base);
      if (dt > 0) {
        tmpV.y += m.v * dt + 0.15 * dt * dt;
        tmpV.x += 0.2 * Math.sin(dt * 0.9 + m.seed);
        tmpV.z += 0.2 * Math.cos(dt * 0.7 + m.seed);
      }
      tmpQ.setFromEuler(tmpE.set(t * 2 + m.seed, t * 3 + m.seed, 0));
      M4.compose(tmpV, tmpQ, s.setScalar(sc + 1e-4));
      motes.setMatrixAt(i, M4);
    }
    motes.instanceMatrix.needsUpdate = true;
    // trees rustle after the pulse
    const rustle = smoothstep(4.0, 5.0, t);
    trees.forEach((tr, i) => {
      for (const [k, b] of tr.userData.blobs.entries()) {
        b.scale.setScalar(1 + rustle * 0.03 * Math.sin(t * 7 + i * 3 + k));
      }
      tr.rotation.z = rustle * 0.012 * Math.sin(t * 3.1 + i);
    });
  }

  function poseCoffee(t) {
    // cup follows the grip, stays upright with a little wobble
    cupTop(tmpV);
    cup.position.set(tmpV.x, tmpV.y - 0.14, tmpV.z);
    const jolt = smoothstep(2.0, 2.05, t) * Math.exp(-Math.max(0, t - 2.0) * 6) * Math.sin((t - 2.0) * 40);
    cup.rotation.set(0.04 * Math.sin(t * 3.2) + 0.08 * jolt, man.root.rotation.y, 0.03 * Math.sin(t * 2.7));
    const popped = t >= BEATS.lidPop;
    cupLid.visible = !popped;
    flyLid.visible = popped;
    cup.userData.surface.visible = popped && t < BEATS.lidPop + 0.12;
    if (popped) {
      const k = t - BEATS.lidPop;
      // pops up and away from his face (forward and away from camera), then keeps drifting up
      flyLid.position.set(popPos.x + 0.55 * k + 0.1 * k * k, popPos.y + 0.012 + 1.5 * k + 0.25 * k * k + manLift(t) * 0.5, popPos.z + 0.3 * k);
      flyLid.rotation.set(2.1 * k, 1.3 * k, 3.4 * k);
    }
    // blob
    blob.visible = popped;
    if (popped) {
      const k = t - BEATS.lidPop;
      blobPos(t, tmpV);
      const emerge = smoothstep(0, 0.32, k);
      blob.position.copy(tmpV);
      blob.position.y -= (1 - emerge) * 0.06;
      const s = 0.3 + 0.7 * emerge;
      blob.scale.set(s * (1 + 0.15 * (1 - emerge)), s * (1 + 0.5 * (1 - emerge)), s * (1 + 0.15 * (1 - emerge)));
      const pos = blobGeo.attributes.position;
      const arr = pos.array;
      const amp = 0.09 + 0.08 * Math.exp(-k * 1.5);
      for (let i = 0; i < arr.length; i += 3) {
        const x = blobBase[i], y = blobBase[i + 1], z = blobBase[i + 2];
        const nx = x / 0.055, ny = y / 0.055, nz = z / 0.055;
        const d = 1 + amp * (Math.sin(nx * 3.1 + t * 5.3) * Math.sin(ny * 2.7 + t * 4.1) + 0.6 * Math.sin(nz * 4.3 - t * 6.2 + ny * 2.0));
        arr[i] = x * d;
        arr[i + 1] = y * d * (1 + 0.06 * Math.sin(t * 7.1));
        arr[i + 2] = z * d;
      }
      pos.needsUpdate = true;
      blobGeo.computeVertexNormals();
    }
    for (const d of drops) {
      const u = d.userData;
      const dk = t - u.t0;
      d.visible = dk > 0;
      if (dk > 0) {
        const a = u.p + t * u.w;
        const r = u.r * smoothstep(0, 0.4, dk);
        d.position.set(
          blob.position.x + Math.cos(a) * r,
          blob.position.y + u.yo + Math.sin(a) * r * Math.sin(u.tilt) + 0.02 * Math.sin(t * 3 + u.p),
          blob.position.z + Math.sin(a) * r * Math.cos(u.tilt)
        );
        d.scale.setScalar(u.s * smoothstep(0, 0.25, dk));
      }
    }
  }

  function poseCamera(t) {
    const { pos: p, tgt: g, fov } = cameraAt(t);
    p.add(shake(t));
    camera.position.copy(p);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.lookAt(g);
    return g;
  }

  function poseLights(t) {
    // shadow frustum follows the action and widens as the camera pulls back
    const wide = smoothstep(6.5, 9.5, t);
    const c = tmpV.set(lerp(manWalk(t).x + 1.5, 2, wide), 0, lerp(5.5, 3, wide));
    const half = lerp(16, 42, wide);
    sun.target.position.copy(c);
    sun.position.copy(c).addScaledVector(sunDir, 120);
    const sc = sun.shadow.camera;
    sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half;
    sc.near = 1; sc.far = 260;
    sc.updateProjectionMatrix();
  }

  function poseAll(t) {
    t = clamp(t, 0, DURATION);
    poseFloaters(t);
    poseMan(t);
    poseWoman(t);
    poseOldMan(t);
    poseWalker(t);
    scene.updateMatrixWorld(true);
    poseCoffee(t);
    poseDebris(t);
    poseLights(t);
    poseCamera(t);
    grade.uniforms.uTime.value = t;
    return t;
  }

  // compute the blob anchor (cup top at the lid pop) deterministically
  poseFloaters(BEATS.lidPop);
  popPos = new THREE.Vector3(0, 1.2, MAN_Z);
  poseMan(BEATS.lidPop - 1e-4);
  man.root.updateMatrixWorld(true);
  popPos = cupTop(new THREE.Vector3());

  function renderAt(t) {
    poseAll(t);
    composer.render();
  }

  function setSize(w, h, pr = pixelRatio) {
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    grade.uniforms.uRes.value.set(w * pr, h * pr);
  }
  setSize(width, height, pixelRatio);
  let cur = { w: width, h: height, pr: pixelRatio };
  const resize = (w, h, pr = 1) => { cur = { w, h, pr }; setSize(w, h, pr); };

  function setShadowSize(n) {
    if (sun.shadow.mapSize.x === n) return;
    sun.shadow.mapSize.set(n, n);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }

  // Switch to full delivery quality (1080×1920, 4K shadow map); returns a restore fn.
  function beginExport() {
    const prev = { ...cur, shadow: sun.shadow.mapSize.x };
    resize(1080, 1920, 1);
    setShadowSize(4096);
    return () => { resize(prev.w, prev.h, prev.pr); setShadowSize(prev.shadow); };
  }

  // Verification helper: screen-space bounds of key subjects at time t.
  function probe(t) {
    poseAll(t);
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const rect = (obj) => {
      const b = new THREE.Box3().setFromObject(obj);
      let x0 = 1, y0 = 1, x1 = -1, y1 = -1;
      for (let i = 0; i < 8; i++) {
        const v = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      const cx0 = Math.max(x0, -1), cx1 = Math.min(x1, 1), cy0 = Math.max(y0, -1), cy1 = Math.min(y1, 1);
      const area = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
      const vis = area > 0 ? (Math.max(0, cx1 - cx0) * Math.max(0, cy1 - cy0)) / area : 0;
      return { x0, x1, y0, y1, visibleFraction: +vis.toFixed(3), heightFrac: +((y1 - y0) / 2).toFixed(3), inFrustum: frustum.intersectsBox(b) };
    };
    return {
      t,
      man: rect(man.root),
      head: rect(man.j.head),
      blob: blob.visible ? rect(blob) : null,
      floatersInView: floaters.filter((f) => frustum.intersectsBox(new THREE.Box3().setFromObject(f.obj))).map((f) => f.spec.id),
      floatersLifted: floaters.filter((f) => t > f.spec.t0).map((f) => f.spec.id),
      manLift: +manLift(t).toFixed(3),
      nearestFloater: +Math.min(99, ...floaters.filter((f) => frustum.intersectsBox(new THREE.Box3().setFromObject(f.obj))).map((f) => new THREE.Box3().setFromObject(f.obj).distanceToPoint(camera.position))).toFixed(2),
      camera: camera.position.toArray().map((v) => +v.toFixed(2)),
    };
  }

  return { renderer, scene, camera, renderAt, setSize: resize, setShadowSize, beginExport, probe, poseAll, canvas: renderer.domElement, FPS, DURATION };
}
