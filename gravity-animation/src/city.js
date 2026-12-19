// Procedural city block: street, sidewalks, buildings, skyline, sky, static props.
import * as THREE from 'three';
import { flatMat } from './human.js';
import {
  add, createLamp, createTree, createHydrant, createTrafficLight, createBollard, createParkingMeter,
} from './props.js';
import { mulberry32 } from './timeline.js';

// Road along X. Road |z| < 5.2, curbs, sidewalks 5.2..10, facades at |z| = 10.
export const ROAD_HALF = 5.2;
export const FACADE = 10.2;
const CROSS = { x0: -15.5, x1: -7.0 }; // cross street

function canvasTex(w, h, draw, repeatX = 1, repeatY = 1) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function asphaltTex(rand) {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#3b3c3f';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const v = 45 + Math.floor(rand() * 28);
      ctx.fillStyle = `rgb(${v},${v},${v + 3})`;
      ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
    }
    // patches & cracks
    ctx.strokeStyle = 'rgba(25,25,27,0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      let x = rand() * w, y = rand() * h;
      ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (rand() - 0.5) * 60; y += (rand() - 0.5) * 60; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = 'rgba(30,30,33,0.35)';
      ctx.fillRect(rand() * w, rand() * h, 60 + rand() * 90, 40 + rand() * 70);
    }
  }, 14, 2);
}

function sidewalkTex(rand) {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#a7a29a';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) {
      const v = 150 + Math.floor(rand() * 30);
      ctx.fillStyle = `rgba(${v},${v - 4},${v - 10},0.5)`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
    // tile slabs: 4x4 per texture
    ctx.strokeStyle = '#7d786f';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * 64); ctx.lineTo(w, i * 64); ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = `rgba(90,85,78,${0.05 + rand() * 0.08})`;
      ctx.fillRect(Math.floor(rand() * 4) * 64, Math.floor(rand() * 4) * 64, 64, 64);
    }
  }, 60, 2.4);
}

// Instanced batches keyed by material.
class Batcher {
  constructor() { this.items = new Map(); }
  push(geoKey, geo, mat, matrix) {
    const key = geoKey + '|' + mat.uuid;
    if (!this.items.has(key)) this.items.set(key, { geo, mat, mats: [] });
    this.items.get(key).mats.push(matrix.clone());
  }
  build(parent, { castShadow = false, receiveShadow = true } = {}) {
    for (const { geo, mat, mats } of this.items.values()) {
      const im = new THREE.InstancedMesh(geo, mat, mats.length);
      mats.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = castShadow;
      im.receiveShadow = receiveShadow;
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      parent.add(im);
    }
  }
}

// Lit shop interior seen through glass: warm back wall, shelves, goods, pendant lamps.
function shopTex(seed) {
  const r = mulberry32(seed);
  return canvasTex(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#6b5038'); g.addColorStop(0.55, '#8a6a48'); g.addColorStop(1, '#3a2c20');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 4; row++) {
      const y = 60 + row * 42;
      ctx.fillStyle = '#2e2219'; ctx.fillRect(0, y, w, 5);
      for (let x = 4; x < w - 8; ) {
        const iw = 6 + r() * 16, ih = 10 + r() * 24;
        const c = ['#b5543a', '#d8c79a', '#4f6d5a', '#c99a3e', '#7a5a8a', '#e3ddcf', '#3f5a7a'][Math.floor(r() * 7)];
        ctx.fillStyle = c; ctx.fillRect(x, y - ih, iw, ih);
        x += iw + 2 + r() * 6;
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = 30 + i * 64;
      ctx.fillStyle = '#1e1712'; ctx.fillRect(x - 1, 0, 2, 22);
      const lg = ctx.createRadialGradient(x, 26, 2, x, 26, 40);
      lg.addColorStop(0, 'rgba(255,225,170,0.9)'); lg.addColorStop(1, 'rgba(255,200,140,0)');
      ctx.fillStyle = lg; ctx.fillRect(x - 40, 0, 80, 70);
    }
    // a counter and a silhouetted shopper
    ctx.fillStyle = '#2a1f17'; ctx.fillRect(0, 210, w, 46);
    ctx.fillStyle = 'rgba(30,22,18,0.85)';
    const px = 40 + r() * 170;
    ctx.beginPath(); ctx.arc(px, 120, 11, 0, 6.3); ctx.fill();
    ctx.fillRect(px - 14, 132, 28, 80);
  });
}

const PALETTE = ['#9a5a45', '#b07a5a', '#d4c4a3', '#c4b090', '#6f7c86', '#8b8f93', '#93a38c', '#b46a4c', '#56636f', '#c9a98a', '#a39a8e'];
const AWNINGS = ['#2f5d50', '#8c2f2f', '#c4922e', '#2c3e66', '#5b3a5e', '#3d5a3a'];

export function buildCity(scene) {
  const rand = mulberry32(1337);
  const city = new THREE.Group();
  scene.add(city);

  // ---------------------------------------------------------------- ground
  const asphalt = new THREE.MeshStandardMaterial({ map: asphaltTex(rand), roughness: 0.92 });
  const road = add(city, new THREE.BoxGeometry(240, 0.1, ROAD_HALF * 2), asphalt, 0, -0.05, 0, false);
  road.receiveShadow = true;
  const crossRoad = add(city, new THREE.BoxGeometry(CROSS.x1 - CROSS.x0, 0.1, 120), new THREE.MeshStandardMaterial({ map: asphaltTex(mulberry32(7)), roughness: 0.92 }), (CROSS.x0 + CROSS.x1) / 2, -0.049, 0, false);
  crossRoad.material.map.repeat.set(1, 8);
  const swMat = new THREE.MeshStandardMaterial({ map: sidewalkTex(rand), roughness: 0.88 });
  const curbMat = flatMat('#9c978f', { roughness: 0.8 });
  for (const s of [1, -1]) {
    // sidewalk slabs split around the cross street
    for (const [a, b] of [[-120, CROSS.x0], [CROSS.x1, 120]]) {
      const len = b - a;
      const sw = add(city, new THREE.BoxGeometry(len, 0.16, FACADE - ROAD_HALF + 2), swMat.clone(), (a + b) / 2, 0.08, s * ((FACADE + ROAD_HALF + 2) / 2), false);
      sw.material.map = swMat.map.clone();
      sw.material.map.repeat.set(len / 2, (FACADE - ROAD_HALF + 2) / 2);
      sw.material.map.needsUpdate = true;
      add(city, new THREE.BoxGeometry(len, 0.18, 0.22), curbMat, (a + b) / 2, 0.09, s * (ROAD_HALF + 0.11), false);
    }
  }
  // far ground plane under everything
  add(city, new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), flatMat('#4a4744', { roughness: 1 }), 0, -0.12, 0, false);

  // lane markings
  const marks = new Batcher();
  const white = flatMat('#d9d6cc', { roughness: 0.7 });
  const yellow = flatMat('#d1a63a', { roughness: 0.7 });
  const m4 = new THREE.Matrix4();
  const dash = new THREE.BoxGeometry(2.2, 0.012, 0.14);
  for (let x = -118; x < 118; x += 4.5) {
    if (x > CROSS.x0 - 3 && x < CROSS.x1 + 1) continue;
    for (const z of [-0.12, 0.12]) marks.push('yl', new THREE.BoxGeometry(4.5, 0.012, 0.1), yellow, m4.makeTranslation(x, 0.006, z));
    for (const z of [-2.6, 2.6]) marks.push('dash', dash, white, m4.makeTranslation(x, 0.006, z));
  }
  // crosswalk stripes on both sides of the intersection
  const stripe = new THREE.BoxGeometry(0.55, 0.013, 3.2);
  for (const cx of [CROSS.x0 - 1.8, CROSS.x1 + 1.8]) {
    for (let z = -4.6; z <= 4.6; z += 1.0) {
      marks.push('zebra', new THREE.BoxGeometry(3.2, 0.013, 0.55), white, m4.makeTranslation(cx, 0.007, z));
    }
  }
  void stripe;
  // parking bay ticks
  for (let x = -40; x < 40; x += 6.2) {
    for (const s of [1, -1]) marks.push('tick', new THREE.BoxGeometry(0.12, 0.012, 1.8), white, m4.makeTranslation(x, 0.006, s * 4.1));
  }
  marks.build(city, { castShadow: false });

  // ------------------------------------------------------------- buildings
  const bodies = new Batcher(); // cast shadows
  const details = new Batcher(); // small details, receive only
  const glass = flatMat('#26323d', { roughness: 0.12, metalness: 0.65, envMapIntensity: 1.1 });
  const glassWarm = flatMat('#4a3a2a', { roughness: 0.3, metalness: 0.2, emissive: '#ffb36b', emissiveIntensity: 0.35 });
  const shopGlass = flatMat('#2b3a44', { roughness: 0.08, metalness: 0.6, envMapIntensity: 1.3 });
  const shopTexs = [shopTex(11), shopTex(23), shopTex(37)];
  const shopLits = shopTexs.map((tx) => new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: '#ffffff', emissiveIntensity: 0.42, roughness: 0.35, metalness: 0.1 }));
  const mullion = flatMat('#2a2724', { roughness: 0.5, metalness: 0.5 });
  const sillMat = flatMat('#cfc8bb', { roughness: 0.7 });
  const roofMat = flatMat('#5a5753', { roughness: 0.95 });
  const acMat = flatMat('#9da2a5', { roughness: 0.55, metalness: 0.3 });
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  let curXf = null; // optional transform (used for the cross-street blocks)
  const box = (batch, mat, cx, cy, cz, sx, sy, sz, rx = 0) => {
    tmpQ.setFromEuler(new THREE.Euler(rx, 0, 0));
    tmpM.compose(tmpP.set(cx, cy, cz), tmpQ, tmpS.set(sx, sy, sz));
    if (curXf) tmpM.premultiply(curXf);
    batch.push('box', boxG, mat, tmpM);
  };

  const makeBuilding = (side, x0, x1, opts) => {
    const w = x1 - x0;
    const cx = (x0 + x1) / 2;
    const h = opts.h;
    const d = 14;
    const fz = side * (opts.facade ?? FACADE); // facade plane
    const bz = fz + side * (d / 2);
    const out = -side; // direction toward street
    const col = flatMat(opts.color, { roughness: 0.85 });
    const trim = flatMat(opts.trim, { roughness: 0.8 });
    box(bodies, col, cx, h / 2, bz, w, h, d);
    // ground floor storefront
    const gfH = 4.2;
    box(bodies, trim, cx, gfH + 0.2, fz + out * 0.12, w, 0.4, 0.26); // sign band / cornice
    const bays = Math.max(1, Math.round(w / 3.4));
    const bw = w / bays;
    for (let b = 0; b < bays; b++) {
      const bx = x0 + bw * (b + 0.5);
      const isDoor = b === Math.floor(bays / 2) && bays > 1;
      const lit = rand() < 0.55;
      const gh = isDoor ? 2.5 : 2.9, gy = isDoor ? 1.25 : 1.75;
      box(details, lit ? shopLits[Math.floor(rand() * 3)] : shopGlass, bx, gy, fz + out * 0.03, bw - 0.5, gh, 0.06);
      // mullions + transom bar
      const panes = isDoor ? 2 : bw > 3 ? 3 : 2;
      for (let k = 1; k < panes; k++) box(details, mullion, bx - (bw - 0.5) / 2 + ((bw - 0.5) * k) / panes, gy, fz + out * 0.07, 0.06, gh, 0.06);
      box(details, mullion, bx, gy + gh / 2 - 0.55, fz + out * 0.07, bw - 0.5, 0.06, 0.06);
      box(details, mullion, bx, gy + gh / 2, fz + out * 0.07, bw - 0.44, 0.08, 0.08);
      box(details, mullion, bx, gy - gh / 2, fz + out * 0.07, bw - 0.44, 0.08, 0.1);
      box(details, trim, bx, 0.25, fz + out * 0.08, bw - 0.3, 0.5, 0.14); // stall riser
      box(details, trim, bx - bw / 2 + 0.12, gfH / 2, fz + out * 0.1, 0.24, gfH, 0.2); // pilaster
      if (opts.awning) {
        box(bodies, opts.awningMat, bx, 3.55, fz + out * 0.62, bw - 0.4, 0.07, 1.3, -side * 0.33);
        box(details, opts.awningMat, bx, 3.3, fz + out * 1.24, bw - 0.4, 0.38, 0.04);
      }
    }
    box(details, trim, x1 - 0.12, gfH / 2, fz + out * 0.1, 0.24, gfH, 0.2);
    // upper floors
    const floorH = opts.floorH;
    const nFloors = Math.floor((h - gfH - 1.4) / floorH);
    if (opts.style === 'glass') {
      // curtain wall with mullions
      box(details, glass, cx, gfH + 0.6 + (nFloors * floorH) / 2, fz + out * 0.04, w - 0.6, nFloors * floorH, 0.05);
      for (let f = 0; f <= nFloors; f++) box(details, trim, cx, gfH + 0.6 + f * floorH, fz + out * 0.09, w - 0.5, 0.16, 0.12);
      const cols = Math.round(w / 1.5);
      for (let c = 0; c <= cols; c++) box(details, trim, x0 + 0.3 + ((w - 0.6) * c) / cols, gfH + 0.6 + (nFloors * floorH) / 2, fz + out * 0.08, 0.07, nFloors * floorH, 0.1);
      for (let k = 0; k < Math.round(nFloors * cols * 0.12); k++) {
        const f = Math.floor(rand() * nFloors);
        const c = Math.floor(rand() * cols);
        const cw = (w - 0.6) / cols;
        box(details, glassWarm, x0 + 0.3 + cw * (c + 0.5), gfH + 0.6 + floorH * (f + 0.5), fz + out * 0.06, cw - 0.12, floorH - 0.25, 0.05);
      }
    } else {
      const cols = Math.max(2, Math.floor(w / opts.winSpacing));
      const cw = w / cols;
      for (let f = 0; f < nFloors; f++) {
        const fy = gfH + 0.9 + f * floorH;
        for (let c = 0; c < cols; c++) {
          const wx = x0 + cw * (c + 0.5);
          const lit = rand() < 0.1;
          box(details, lit ? glassWarm : glass, wx, fy + opts.winH / 2, fz + out * 0.02, opts.winW, opts.winH, 0.08);
          box(details, sillMat, wx, fy - 0.05, fz + out * 0.09, opts.winW + 0.2, 0.1, 0.18);
          if (opts.lintel) box(details, trim, wx, fy + opts.winH + 0.1, fz + out * 0.06, opts.winW + 0.16, 0.18, 0.12);
        }
        if (opts.ledges && f % 3 === 2) box(details, trim, cx, fy + floorH - 0.45, fz + out * 0.1, w, 0.18, 0.2);
      }
      if (opts.pilasters) {
        for (let c = 0; c <= cols; c++) box(details, trim, x0 + cw * c, gfH + (h - gfH) / 2, fz + out * 0.08, 0.3, h - gfH - 0.5, 0.16);
      }
    }
    // windows on the side walls (visible at alleys and the cross-street corners)
    const nSide = Math.max(1, Math.floor((d - 2.5) / 2.3));
    for (const [ex, dir] of [[x0, -1], [x1, 1]]) {
      for (let f = 0; f < nFloors; f++) {
        const fy = gfH + 0.9 + f * floorH;
        for (let c = 0; c < nSide; c++) {
          const wz = fz + side * (1.4 + ((d - 2.8) * (c + 0.5)) / nSide);
          box(details, rand() < 0.1 ? glassWarm : glass, ex + dir * 0.02, fy + 0.9, wz, 0.08, 1.8, 1.15);
          box(details, sillMat, ex + dir * 0.09, fy - 0.05, wz, 0.18, 0.1, 1.35);
        }
      }
      box(details, trim, ex + dir * 0.06, gfH + 0.2, bz, 0.14, 0.4, d); // band course
    }
    // cornice + parapet
    box(bodies, trim, cx, h - 0.5, fz + out * 0.25, w + 0.1, 0.5, 0.5);
    box(bodies, trim, cx, h + 0.35, bz, w, 0.7, d);
    box(details, roofMat, cx, h + 0.02, bz, w - 0.6, 0.1, d - 0.6);
    // rooftop clutter
    const nAc = 1 + Math.floor(rand() * 3);
    for (let k = 0; k < nAc; k++) {
      box(bodies, acMat, x0 + 1 + rand() * (w - 2), h + 0.55, bz + (rand() - 0.5) * (d - 4), 1.4, 0.9, 1.0);
    }
    if (opts.tower) {
      const tw = new THREE.Group();
      tw.position.set(cx + (rand() - 0.5) * (w - 4), h, bz + side * 2);
      const wood = flatMat('#6e4b33', { roughness: 0.9 });
      add(tw, new THREE.CylinderGeometry(1.2, 1.2, 2.2, 10), wood, 0, 2.7, 0);
      add(tw, new THREE.ConeGeometry(1.35, 0.9, 10), flatMat('#3b3632', { roughness: 0.8 }), 0, 4.25, 0);
      for (const a of [0, 1, 2, 3]) add(tw, new THREE.CylinderGeometry(0.06, 0.06, 1.6, 5), flatMat('#2b2d30', { metalness: 0.5 }), Math.cos(a * 1.57 + 0.78) * 0.9, 0.8, Math.sin(a * 1.57 + 0.78) * 0.9);
      if (curXf) tw.applyMatrix4(curXf);
      city.add(tw);
    }
  };

  for (const side of [1, -1]) {
    let x = -96;
    while (x < 96) {
      let w = 7 + Math.floor(rand() * 8);
      if (x < CROSS.x1 && x + w > CROSS.x0) { x = CROSS.x1 + 0.4; continue; }
      if (x < CROSS.x0 && x + w > CROSS.x0) w = CROSS.x0 - 0.4 - x;
      if (w < 4) { x += w + 0.4; continue; }
      const near = Math.abs(x + w / 2) < 30;
      makeBuilding(side, x, x + w, randomOpts(near));
      x += w + (rand() < 0.25 ? 0.6 : 0.05);
    }
  }

  // Buildings lining the cross street (built along X, then rotated 90°).
  const xc = (CROSS.x0 + CROSS.x1) / 2;
  curXf = new THREE.Matrix4().makeTranslation(xc, 0, 0).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
  for (const side of [1, -1]) {
    for (const [a, b] of [[-110, -24.6], [24.6, 110]]) {
      let x = a;
      while (x < b - 4) {
        const w = Math.min(7 + Math.floor(rand() * 8), b - x);
        makeBuilding(side, x, x + w, { ...randomOpts(true), facade: (CROSS.x1 - CROSS.x0) / 2 + 0.35 });
        x += w + 0.05;
      }
    }
  }
  curXf = null;

  function randomOpts(near) {
      const style = rand() < 0.22 ? 'glass' : 'brick';
      const color = PALETTE[Math.floor(rand() * PALETTE.length)];
      return {
        h: near ? 15 + Math.floor(rand() * 18) : 12 + Math.floor(rand() * 30),
        color,
        trim: rand() < 0.5 ? '#e4dccb' : '#5b534c',
        style,
        floorH: 3.2 + rand() * 0.4,
        winW: 1.0 + rand() * 0.4,
        winH: 1.6 + rand() * 0.4,
        winSpacing: 1.9 + rand() * 0.7,
        lintel: rand() < 0.6,
        ledges: rand() < 0.6,
        pilasters: rand() < 0.35,
        awning: rand() < 0.65,
        awningMat: flatMat(AWNINGS[Math.floor(rand() * AWNINGS.length)], { roughness: 0.9, side: THREE.DoubleSide }),
        tower: rand() < 0.3,
      };
  }

  // Distant skyline (fog softens it)
  const far = flatMat('#7c8592', { roughness: 1 });
  const far2 = flatMat('#8d95a0', { roughness: 1 });
  for (let i = 0; i < 70; i++) {
    const side = rand() < 0.5 ? 1 : -1;
    const fx = -150 + rand() * 300;
    const fz = side * (45 + rand() * 90);
    const h = 25 + rand() * 75;
    box(bodies, rand() < 0.5 ? far : far2, fx, h / 2, fz, 10 + rand() * 14, h, 10 + rand() * 14);
  }
  for (let i = 0; i < 26; i++) {
    const s = rand() < 0.5 ? 1 : -1;
    const h = 30 + rand() * 80;
    box(bodies, far2, s * (125 + rand() * 60), h / 2, (rand() - 0.5) * 60, 14, h, 14);
  }

  bodies.build(city, { castShadow: true, receiveShadow: true });
  details.build(city, { castShadow: false, receiveShadow: true });

  // ---------------------------------------------------------- static props
  const props = new THREE.Group();
  city.add(props);
  const place = (obj, x, z, ry = 0) => { obj.position.set(x, 0.16, z); obj.rotation.y = ry; props.add(obj); return obj; };
  for (const x of [-34, -20.5, 12.5, 26]) place(createLamp(), x, 5.75, 0);
  for (const x of [-27, -3.5, 11, 25]) place(createLamp(), x, -5.75, Math.PI);
  const trees = [];
  for (const x of [-24, 9.5, 21]) trees.push(place(createTree(rand), x, 6.25));
  for (const x of [-30, -1.5, 15]) trees.push(place(createTree(rand), x, -6.25));
  place(createHydrant(), -5.6, 5.75);
  place(createHydrant(), 13.5, -5.75);
  for (const s of [1, -1]) for (const z of [6.4, 7.6, 8.8]) { place(createBollard(), CROSS.x1 + 0.5, s * z); place(createBollard(), CROSS.x0 - 0.5, s * z); }
  for (const x of [-12.4, 10.6, 19.5]) place(createParkingMeter(), x, 5.6, -Math.PI / 2);
  for (const x of [-10.6, 2.4, 19.2]) place(createParkingMeter(), x, -5.6, Math.PI / 2);
  const tl1 = place(createTrafficLight(), CROSS.x0 - 0.4, 5.75, 0);
  const tl2 = place(createTrafficLight(), CROSS.x0 - 0.4, -5.75, Math.PI);
  void tl1; void tl2;

  return { city, trees };
}

// Gradient sky dome with a soft sun glow.
export function buildSky(scene, sunDir) {
  const geo = new THREE.SphereGeometry(600, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color('#3b5f8f') },
      mid: { value: new THREE.Color('#a9b9c9') },
      horizon: { value: new THREE.Color('#e9c39a') },
      sunDir: { value: sunDir.clone().normalize() },
      sunCol: { value: new THREE.Color('#ffd9a8') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 top, mid, horizon, sunDir, sunCol;
      varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        c = mix(c, top, smoothstep(0.2, 0.85, h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        c += sunCol * (pow(s, 64.0) * 0.55 + pow(s, 6.0) * 0.18);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
  return sky;
}
