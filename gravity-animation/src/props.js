// Procedural low-poly props: cars, street furniture, coffee cup.
import * as THREE from 'three';
import { flatMat } from './human.js';

export function add(parent, geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const glassMat = () =>
  flatMat('#1b2530', { roughness: 0.08, metalness: 0.55, envMapIntensity: 1.2 });
const chrome = () => flatMat('#b9bcc0', { roughness: 0.25, metalness: 0.9 });
const rubber = () => flatMat('#1c1c1e', { roughness: 0.9 });

// Extrude a side-profile (x = length, y = height) across the car width (z).
function profileGeo(points, width, bevel = 0.04) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 1,
  });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  return g;
}

const CAR_SPECS = {
  sedan: {
    w: 1.82,
    body: [[-2.2, 0.3], [2.2, 0.3], [2.25, 0.62], [2.05, 0.8], [0.95, 0.86], [-1.25, 0.88], [-2.12, 0.84], [-2.25, 0.62]],
    cabin: [[-1.3, 0.86], [0.95, 0.86], [0.3, 1.36], [-0.95, 1.38]],
    wheelX: [1.38, -1.38],
  },
  hatch: {
    w: 1.76,
    body: [[-1.85, 0.3], [1.9, 0.3], [1.95, 0.62], [1.7, 0.82], [0.75, 0.88], [-1.8, 0.9], [-1.92, 0.62]],
    cabin: [[-1.82, 0.88], [0.75, 0.88], [0.15, 1.42], [-1.6, 1.44]],
    wheelX: [1.2, -1.2],
  },
  taxi: null, // sedan + sign
  van: {
    w: 1.95,
    body: [[-2.4, 0.32], [2.35, 0.32], [2.42, 0.7], [2.25, 0.95], [1.4, 1.1], [-2.35, 1.12], [-2.45, 0.7]],
    cabin: [[-2.35, 1.1], [1.4, 1.1], [0.95, 1.95], [-2.3, 1.98]],
    wheelX: [1.55, -1.5],
    opaqueRear: true,
  },
};
CAR_SPECS.taxi = CAR_SPECS.sedan;

export function createCar({ type = 'sedan', color = '#b5302a' }) {
  const spec = CAR_SPECS[type];
  const car = new THREE.Group();
  const paint = flatMat(color, { roughness: 0.32, metalness: 0.35, envMapIntensity: 0.9 });
  const w = spec.w;
  add(car, profileGeo(spec.body, w), paint);
  // cabin glass (slightly narrower) + body-coloured roof and pillars
  const cab = spec.cabin;
  add(car, profileGeo(cab, w - 0.14, 0.03), glassMat());
  const roofY = Math.max(cab[2][1], cab[3][1]);
  const roof = profileGeo(
    [[cab[3][0] - 0.02, roofY - 0.06], [cab[2][0] + 0.03, roofY - 0.07], [cab[2][0], roofY + 0.02], [cab[3][0], roofY + 0.03]],
    w - 0.1,
    0.02
  );
  add(car, roof, paint);
  // pillars: B pillar + window belt line on both sides
  const midX = (cab[0][0] + cab[1][0]) / 2 - 0.1;
  for (const s of [1, -1]) {
    const b = add(car, new THREE.BoxGeometry(0.09, roofY - cab[0][1], 0.02), paint, midX, (roofY + cab[0][1]) / 2, s * (w / 2 - 0.065));
    b.castShadow = false;
    add(car, new THREE.BoxGeometry(3.6 * (w / 1.82), 0.03, 0.02), chrome(), (spec.body[0][0] + spec.body[1][0]) / 2, 0.88, s * (w / 2 + 0.002), false).scale.x = 0.95;
    if (spec.opaqueRear) {
      add(car, new THREE.BoxGeometry(2.6, 0.62, 0.02), paint, -1.0, 1.5, s * (w / 2 - 0.06), false);
    }
    // side mirrors
    add(car, new THREE.BoxGeometry(0.12, 0.09, 0.14), paint, cab[1][0] - 0.2, cab[1][1] + 0.08, s * (w / 2 + 0.06));
    // door handle line
    add(car, new THREE.BoxGeometry(0.16, 0.025, 0.02), chrome(), midX + 0.55, 0.74, s * (w / 2 + 0.005), false);
    add(car, new THREE.BoxGeometry(0.16, 0.025, 0.02), chrome(), midX - 0.55, 0.74, s * (w / 2 + 0.005), false);
  }
  const front = spec.body[1][0];
  const rear = spec.body[0][0];
  // bumpers
  add(car, new THREE.BoxGeometry(0.16, 0.18, w + 0.02), flatMat('#2a2b2e', { roughness: 0.6 }), front + 0.03, 0.38, 0);
  add(car, new THREE.BoxGeometry(0.16, 0.18, w + 0.02), flatMat('#2a2b2e', { roughness: 0.6 }), rear - 0.03, 0.38, 0);
  // lights (soft emissive, not blown out)
  const head = flatMat('#fff3d6', { emissive: '#ffe6b0', emissiveIntensity: 0.35, roughness: 0.2 });
  const tail = flatMat('#7a0d0d', { emissive: '#ff2a1a', emissiveIntensity: 0.45, roughness: 0.3 });
  for (const s of [1, -1]) {
    add(car, new THREE.BoxGeometry(0.06, 0.1, 0.32), head, front + 0.04, 0.62, s * (w / 2 - 0.25), false);
    add(car, new THREE.BoxGeometry(0.06, 0.1, 0.3), tail, rear - 0.04, 0.66, s * (w / 2 - 0.24), false);
  }
  add(car, new THREE.BoxGeometry(0.04, 0.12, 0.6), flatMat('#151617', { roughness: 0.5 }), front + 0.06, 0.5, 0, false); // grille
  add(car, new THREE.BoxGeometry(0.03, 0.1, 0.36), flatMat('#e7e2d4', { roughness: 0.5 }), rear - 0.08, 0.48, 0, false); // plate
  if (type === 'taxi') {
    add(car, new THREE.BoxGeometry(0.5, 0.16, 0.22), flatMat('#f4efe0', { emissive: '#ffd27a', emissiveIntensity: 0.25 }), -0.35, roofY + 0.12, 0);
    for (const s of [1, -1]) add(car, new THREE.BoxGeometry(2.4, 0.08, 0.02), flatMat('#1d1d1d'), 0.1, 0.62, s * (w / 2 + 0.004), false);
  }
  // wheels (in sub-groups so suspension can droop while floating)
  car.userData.wheels = [];
  const tyreG = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14);
  tyreG.rotateX(Math.PI / 2);
  const hubG = new THREE.CylinderGeometry(0.2, 0.2, 0.25, 8);
  hubG.rotateX(Math.PI / 2);
  for (const wx of spec.wheelX) {
    for (const s of [1, -1]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.34, s * (w / 2 - 0.1));
      car.add(wg);
      add(wg, tyreG, rubber());
      add(wg, hubG, chrome(), 0, 0, s * 0.005);
      wg.userData.rest = wg.position.clone();
      car.userData.wheels.push(wg);
    }
  }
  // dark underbody to sell the silhouette when it lifts
  add(car, new THREE.BoxGeometry(front - rear - 0.4, 0.06, w - 0.3), flatMat('#141414'), (front + rear) / 2, 0.29, 0, false);
  return car;
}

export function createTrashCan() {
  const g = new THREE.Group();
  const metal = flatMat('#2f4a3a', { roughness: 0.5, metalness: 0.45 });
  const band = flatMat('#22352a', { roughness: 0.5, metalness: 0.45 });
  add(g, new THREE.CylinderGeometry(0.29, 0.25, 0.86, 12), metal, 0, 0.43, 0);
  add(g, new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12), band, 0, 0.22, 0);
  add(g, new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12), band, 0, 0.66, 0);
  const lid = new THREE.Group();
  lid.position.y = 0.86;
  add(lid, new THREE.CylinderGeometry(0.31, 0.31, 0.06, 12), band, 0, 0.03, 0);
  add(lid, new THREE.CylinderGeometry(0.2, 0.3, 0.12, 12), metal, 0, 0.12, 0);
  add(lid, new THREE.BoxGeometry(0.12, 0.05, 0.04), band, 0, 0.2, 0);
  g.add(lid);
  g.userData.lid = lid;
  return g;
}

export function createCone() {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.42, 0.04, 0.42), flatMat('#232323'), 0, 0.02, 0);
  add(g, new THREE.ConeGeometry(0.16, 0.6, 10, 1, true), flatMat('#e8601c', { roughness: 0.6, side: THREE.DoubleSide }), 0, 0.34, 0);
  add(g, new THREE.CylinderGeometry(0.085, 0.112, 0.1, 10, 1, true), flatMat('#ececec', { roughness: 0.4 }), 0, 0.37, 0);
  return g;
}

export function createBench() {
  const g = new THREE.Group();
  const wood = flatMat('#8a5a36', { roughness: 0.8 });
  const iron = flatMat('#26282b', { roughness: 0.5, metalness: 0.6 });
  for (let i = 0; i < 3; i++) add(g, new THREE.BoxGeometry(1.8, 0.04, 0.12), wood, 0, 0.45, -0.15 + i * 0.15);
  for (let i = 0; i < 2; i++) {
    const b = add(g, new THREE.BoxGeometry(1.8, 0.11, 0.04), wood, 0, 0.62 + i * 0.15, -0.28);
    b.rotation.x = -0.18;
  }
  for (const s of [1, -1]) {
    add(g, new THREE.BoxGeometry(0.06, 0.45, 0.5), iron, 0.8 * s, 0.225, -0.05);
    add(g, new THREE.BoxGeometry(0.05, 0.45, 0.05), iron, 0.8 * s, 0.65, -0.29);
    add(g, new THREE.BoxGeometry(0.06, 0.05, 0.42), iron, 0.8 * s, 0.6, -0.08);
  }
  return g;
}

export function createNewsBox() {
  const g = new THREE.Group();
  const m = flatMat('#2a5aa8', { roughness: 0.5, metalness: 0.2 });
  add(g, new THREE.BoxGeometry(0.5, 0.6, 0.42), m, 0, 0.72, 0);
  add(g, new THREE.BoxGeometry(0.42, 0.3, 0.02), flatMat('#dad6c8', { roughness: 0.4 }), 0, 0.8, 0.215);
  add(g, new THREE.BoxGeometry(0.54, 0.04, 0.46), m, 0, 1.04, 0);
  add(g, new THREE.BoxGeometry(0.06, 0.42, 0.06), flatMat('#222'), 0, 0.21, 0);
  add(g, new THREE.BoxGeometry(0.4, 0.03, 0.34), flatMat('#222'), 0, 0.015, 0);
  return g;
}

export function createMailbox() {
  const g = new THREE.Group();
  const m = flatMat('#27457a', { roughness: 0.45, metalness: 0.25 });
  add(g, new THREE.BoxGeometry(0.5, 0.72, 0.5), m, 0, 0.6, 0);
  const top = new THREE.CylinderGeometry(0.25, 0.25, 0.5, 10, 1, false, 0, Math.PI);
  top.rotateZ(Math.PI / 2);
  top.rotateY(Math.PI / 2);
  add(g, top, m, 0, 0.96, 0);
  for (const sx of [1, -1]) for (const sz of [1, -1]) add(g, new THREE.BoxGeometry(0.05, 0.24, 0.05), flatMat('#1b2b4a'), sx * 0.2, 0.12, sz * 0.2);
  add(g, new THREE.BoxGeometry(0.3, 0.04, 0.02), flatMat('#111'), 0, 0.88, 0.255);
  return g;
}

export function createHydrant() {
  const g = new THREE.Group();
  const red = flatMat('#a8241d', { roughness: 0.45, metalness: 0.2 });
  add(g, new THREE.CylinderGeometry(0.13, 0.15, 0.08, 10), red, 0, 0.04, 0);
  add(g, new THREE.CylinderGeometry(0.1, 0.11, 0.52, 10), red, 0, 0.34, 0);
  add(g, new THREE.SphereGeometry(0.11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, 0.6, 0);
  add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.06, 6), red, 0, 0.72, 0);
  for (const s of [1, -1]) {
    const n = add(g, new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8), red, 0.13 * s, 0.42, 0);
    n.rotation.z = Math.PI / 2;
  }
  return g;
}

export function createLamp() {
  const g = new THREE.Group();
  const iron = flatMat('#2b2d30', { roughness: 0.45, metalness: 0.6 });
  add(g, new THREE.CylinderGeometry(0.14, 0.18, 0.5, 8), iron, 0, 0.25, 0);
  add(g, new THREE.CylinderGeometry(0.06, 0.08, 5.6, 8), iron, 0, 3.0, 0);
  const arm = add(g, new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), iron, 0, 5.85, -0.6);
  arm.rotation.x = Math.PI / 2 - 0.15;
  add(g, new THREE.BoxGeometry(0.32, 0.12, 0.6), iron, 0, 5.78, -1.3);
  add(g, new THREE.BoxGeometry(0.26, 0.03, 0.5), flatMat('#f6e7c4', { emissive: '#ffd79a', emissiveIntensity: 0.25 }), 0, 5.71, -1.3, false);
  return g;
}

export function createTree(rand) {
  const g = new THREE.Group();
  const planter = flatMat('#7d7468', { roughness: 0.9 });
  add(g, new THREE.BoxGeometry(1.2, 0.45, 1.2), planter, 0, 0.225, 0);
  add(g, new THREE.BoxGeometry(1.0, 0.05, 1.0), flatMat('#3c2e22', { roughness: 1 }), 0, 0.45, 0);
  add(g, new THREE.CylinderGeometry(0.08, 0.13, 2.6, 6), flatMat('#4a3526', { roughness: 0.9 }), 0, 1.6, 0);
  const greens = ['#4d6b34', '#5b7a3a', '#6b8640', '#3f5d30'];
  const blobs = [];
  for (let i = 0; i < 4; i++) {
    const r = 0.75 + rand() * 0.45;
    const b = add(
      g,
      new THREE.IcosahedronGeometry(r, 0),
      flatMat(greens[i % greens.length], { roughness: 0.85 }),
      (rand() - 0.5) * 1.0,
      3.1 + rand() * 1.1,
      (rand() - 0.5) * 1.0
    );
    b.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    blobs.push(b);
  }
  g.userData.blobs = blobs;
  return g;
}

export function createTrafficLight() {
  const g = new THREE.Group();
  const iron = flatMat('#2b2d30', { roughness: 0.45, metalness: 0.6 });
  add(g, new THREE.CylinderGeometry(0.08, 0.1, 4.2, 8), iron, 0, 2.1, 0);
  const arm = add(g, new THREE.BoxGeometry(0.08, 0.08, 3.4), iron, 0, 4.1, -1.7);
  arm.castShadow = true;
  for (const zz of [-0.05, -3.0]) {
    const box = new THREE.Group();
    box.position.set(0, zz === -0.05 ? 2.9 : 3.65, zz);
    g.add(box);
    add(box, new THREE.BoxGeometry(0.32, 0.9, 0.28), flatMat('#1d2022', { roughness: 0.5 }), 0, 0, 0);
    const cols = [
      ['#3a0d0b', 0], // red off
      ['#3a2a08', 0],
      ['#1aff7a', 0.9], // green on (dimmed)
    ];
    cols.forEach(([c, e], i) => {
      add(box, new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10).rotateZ(Math.PI / 2), flatMat(c, { emissive: c, emissiveIntensity: e * 0.6 }), -0.17, 0.27 - i * 0.27, 0, false);
    });
  }
  return g;
}

export function createBollard() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.09, 0.1, 0.9, 8), flatMat('#2b2d30', { roughness: 0.5, metalness: 0.5 }), 0, 0.45, 0);
  add(g, new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8), flatMat('#c9a24a', { roughness: 0.4, metalness: 0.6 }), 0, 0.8, 0);
  return g;
}

export function createParkingMeter() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6), flatMat('#3a3d40', { metalness: 0.6, roughness: 0.4 }), 0, 0.55, 0);
  add(g, new THREE.BoxGeometry(0.2, 0.32, 0.16), flatMat('#596068', { metalness: 0.5, roughness: 0.35 }), 0, 1.25, 0);
  add(g, new THREE.BoxGeometry(0.14, 0.1, 0.02), flatMat('#9fb6a8', { emissive: '#3e6b55', emissiveIntensity: 0.3 }), 0, 1.3, 0.085, false);
  return g;
}

// Takeaway coffee cup. Origin at cup bottom; height 0.14.
export function createCup() {
  const g = new THREE.Group();
  const paper = flatMat('#f3efe7', { roughness: 0.55 });
  const sleeve = flatMat('#a9733f', { roughness: 0.85 });
  add(g, new THREE.CylinderGeometry(0.043, 0.032, 0.14, 14), paper, 0, 0.07, 0);
  add(g, new THREE.CylinderGeometry(0.0425, 0.036, 0.055, 14), sleeve, 0, 0.075, 0).scale.set(1.03, 1, 1.03);
  add(g, new THREE.CylinderGeometry(0.005, 0.005, 0.03, 4), flatMat('#2b5a3c'), 0, 0.075, 0.042, false); // logo dot
  const lid = new THREE.Group();
  lid.position.y = 0.14;
  const lidMat = flatMat('#2d2a28', { roughness: 0.35 });
  add(lid, new THREE.CylinderGeometry(0.047, 0.046, 0.012, 14), lidMat, 0, 0.006, 0);
  add(lid, new THREE.CylinderGeometry(0.036, 0.042, 0.014, 14), lidMat, 0, 0.018, 0);
  add(lid, new THREE.BoxGeometry(0.018, 0.004, 0.008), flatMat('#0c0b0a'), 0, 0.026, 0.026, false);
  g.add(lid);
  g.userData.lid = lid;
  // visible coffee surface (seen once the lid is gone)
  const surf = add(g, new THREE.CylinderGeometry(0.039, 0.039, 0.004, 14), flatMat('#3b2012', { roughness: 0.2 }), 0, 0.125, 0, false);
  g.userData.surface = surf;
  return g;
}
