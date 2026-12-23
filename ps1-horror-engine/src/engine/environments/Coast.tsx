import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../context';
import {makeTexture, textures} from '../ps1/textures';
import {hash, keyed} from '../timeline';
import type {Vec3} from '../types';
import {Block, Panel} from './blocks';

/**
 * THE LIGHTHOUSE (LostPolygon 005).
 *
 * One coherent world. A lighthouse on a rocky headland at the origin, ground
 * level y = 0, the sea 7 m below. The keeper's cottage (living room) is built
 * against the east side of the tower, the generator room against the west
 * side; the entrance door faces south (+Z), towards the cliff stairs and,
 * across the bay, the fishing town. Interiors and exteriors are the same
 * geometry, so every window looks out at the real sea.
 *
 * `show` picks modules per shot; everything animated is a pure function of
 * the frame.
 */

export type CoastModule = 'sea' | 'headland' | 'tower' | 'interior' | 'lantern' | 'town' | 'rain' | 'spray';

export const COAST = {
  seaY: -7,
  tower: {r0: 3.4, r1: 2.5, h: 19, wall: 0.6},
  /** Entrance door, south side of the tower (inside face). */
  door: {z: 2.86, w: 1.08, h: 2.2},
  /** Keeper's cottage, east. */
  living: {x0: 2.2, x1: 8.2, z0: -2.6, z1: 2.6, h: 2.7},
  /** Generator room, west. */
  gen: {x0: -8.0, x1: -2.2, z0: -2.2, z1: 2.2, h: 2.6},
  lantern: {y: 19, r: 1.85, lensY: 20.45},
  /** Wall telephone (living room, south wall). */
  phone: [4.45, 1.45, 2.52] as Vec3,
  /** Breaker lever on the generator room panel. */
  lever: [-3.55, 1.32, -2.06] as Vec3,
  /** Living room north window centre (sill 0.95, 1.0 x 1.1). */
  window: [5.4, 1.5, -2.6] as Vec3,
  town: [-40, -5.5, 125] as Vec3,
  /** The protagonist's house in town (front door, street side). */
  home: [-31, -5.5, 136.6] as Vec3,
  plateau: 13,
};

export interface CoastParams {
  show: CoastModule[];
  /** Storm strength 0 (calm evening) .. 1.4 (violent). */
  storm?: number;
  /** Lamp level keys [frame, 0..1] (scene frames). */
  lamp?: [number, number][];
  /** Beam angle keys [frame, radians]; piecewise linear, so the lamp can stop and restart. */
  beamAngle?: [number, number][];
  /** How visible the beam is in the air (fog / rain): 0..1. */
  beamHaze?: number;
  /** Rain density 0..1 (exterior rain around the camera). */
  rain?: number;
  /** Generator running level keys (vibration, flywheel, gauges). */
  generator?: [number, number][];
  /** Frames at which the entrance door is struck (rattle). */
  knocks?: number[];
  /** Telephone handset lifted off the hook from this frame. */
  handsetOff?: number;
  /** Phone bell ringing frame ranges (the bell hammer shakes). */
  ringing?: [number, number][];
  /** Warm daylight: no rain on the glass, open sky colours. */
  day?: boolean;
  /** Overturned dinghy on the rocks (after the drowning). */
  wreck?: boolean;
  /** Light ids that drive fixtures. */
  ids?: {tower?: string; living?: string; desk?: string; gen?: string; backup?: string; street?: string; homeWin?: string; townWin?: string};
  /** Wind strength for grass and wires. */
  wind?: number;
}

// ---------------------------------------------------------------- textures

const T = {
  whitewash: () =>
    makeTexture('lh-whitewash', 64, 64, (g, r) => {
      g.fillStyle = '#b8b6ac';
      g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 400; i++) {
        g.fillStyle = `rgba(${r() > 0.5 ? '255,255,250' : '40,40,36'},${r() * 0.08})`;
        g.fillRect(r() * 64, r() * 64, 1 + r() * 3, 1 + r() * 2);
      }
      // Stone courses and rust/grime streaks running down.
      g.fillStyle = 'rgba(60,58,50,0.14)';
      for (let y = 0; y < 64; y += 8) g.fillRect(0, y, 64, 1);
      for (let i = 0; i < 7; i++) {
        const x = r() * 64;
        g.fillStyle = `rgba(${r() > 0.6 ? '110,70,40' : '50,56,50'},${0.1 + r() * 0.15})`;
        g.fillRect(x, r() * 20, 1 + r() * 2, 20 + r() * 44);
      }
    }),
  stone: (base = '#5a5c58') =>
    makeTexture(`lh-stone${base}`, 64, 64, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 10) {
        const off = (y / 10) % 2 ? 8 : 0;
        for (let x = -off; x < 64; x += 16) {
          const s = 0.85 + r() * 0.3;
          g.fillStyle = `rgba(${Math.round(90 * s)},${Math.round(92 * s)},${Math.round(86 * s)},0.55)`;
          g.fillRect(x + 1, y + 1, 14, 8);
        }
        g.fillStyle = 'rgba(20,20,18,0.5)';
        g.fillRect(0, y, 64, 1);
      }
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(${r() > 0.5 ? '90,110,70' : '20,20,18'},${r() * 0.2})`;
        g.fillRect(r() * 64, r() * 64, 2 + r() * 4, 1 + r() * 3);
      }
    }),
  plaster: () =>
    makeTexture('lh-plaster', 64, 64, (g, r) => {
      g.fillStyle = '#9c9686';
      g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 300; i++) {
        g.fillStyle = `rgba(${r() > 0.5 ? '255,250,240' : '30,26,20'},${r() * 0.07})`;
        g.fillRect(r() * 64, r() * 64, 1 + r() * 3, 1 + r() * 3);
      }
      // Wainscot boards on the lower third, damp stains above.
      g.fillStyle = '#5c4a36';
      g.fillRect(0, 44, 64, 20);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      for (let x = 0; x < 64; x += 8) g.fillRect(x, 44, 1, 20);
      g.fillRect(0, 43, 64, 1);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = `rgba(70,60,40,${0.1 + r() * 0.12})`;
        g.beginPath();
        g.ellipse(r() * 64, 10 + r() * 20, 5 + r() * 8, 4 + r() * 8, 0, 0, Math.PI * 2);
        g.fill();
      }
    }),
  planks: (base = '#5a4632') =>
    makeTexture(`lh-planks${base}`, 64, 64, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 64, 64);
      for (let x = 0; x < 64; x += 8) {
        g.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.1})`;
        g.fillRect(x, 0, 1, 64);
        g.fillStyle = `rgba(255,240,220,${r() * 0.06})`;
        g.fillRect(x + 2 + r() * 4, 0, 1, 64);
      }
      for (let i = 0; i < 12; i++) {
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(Math.floor(r() * 8) * 8 + 3, r() * 64, 2, 1);
      }
    }),
  flagstone: () =>
    makeTexture('lh-flag', 64, 64, (g, r) => {
      g.fillStyle = '#4a4a46';
      g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 9; i++) {
        const x = (i % 3) * 21 + r() * 3;
        const y = Math.floor(i / 3) * 21 + r() * 3;
        const s = 0.8 + r() * 0.35;
        g.fillStyle = `rgb(${Math.round(84 * s)},${Math.round(84 * s)},${Math.round(78 * s)})`;
        g.fillRect(x, y, 18 + r() * 2, 18 + r() * 2);
      }
      for (let i = 0; i < 200; i++) {
        g.fillStyle = `rgba(0,0,0,${r() * 0.12})`;
        g.fillRect(r() * 64, r() * 64, 1, 1);
      }
    }),
  rock: (base = '#4c4e4a') =>
    makeTexture(`lh-rock${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 140; i++) {
        const s = r();
        g.fillStyle = s > 0.8 ? 'rgba(120,124,96,0.35)' : s > 0.5 ? 'rgba(20,22,20,0.3)' : 'rgba(150,150,140,0.12)';
        g.fillRect(r() * 32, r() * 32, 1 + r() * 4, 1 + r() * 3);
      }
    }),
  turf: (base = '#3a4a2c') =>
    makeTexture(`lh-turf${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 200; i++) {
        const s = r();
        g.fillStyle = s > 0.85 ? 'rgba(90,86,70,0.5)' : s > 0.4 ? 'rgba(80,100,50,0.4)' : 'rgba(20,28,16,0.35)';
        g.fillRect(r() * 32, r() * 32, 1, 1 + r() * 2);
      }
    }),
  sea: () =>
    makeTexture('lh-sea', 64, 64, (g, r) => {
      g.fillStyle = '#26403c';
      g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = `rgba(${r() > 0.7 ? '200,214,206' : '10,24,22'},${0.05 + r() * 0.14})`;
        g.fillRect(r() * 64, r() * 64, 3 + r() * 10, 1);
      }
    }),
  glass: () =>
    makeTexture('lh-glass', 16, 16, (g) => {
      g.fillStyle = 'rgba(150,170,180,0.18)';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = 'rgba(220,230,235,0.12)';
      g.fillRect(2, 0, 1, 16);
    }),
  rainGlass: () =>
    makeTexture('lh-rainglass', 32, 64, (g, r) => {
      g.clearRect(0, 0, 32, 64);
      for (let i = 0; i < 26; i++) {
        const x = Math.floor(r() * 32);
        const y = Math.floor(r() * 64);
        const l = 3 + Math.floor(r() * 10);
        g.fillStyle = `rgba(190,205,215,${0.25 + r() * 0.35})`;
        g.fillRect(x, y, 1, l);
        g.fillRect(x, y + l, 2, 2);
      }
    }),
  siding: (base: string) =>
    makeTexture(`lh-siding${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 4) {
        g.fillStyle = 'rgba(0,0,0,0.28)';
        g.fillRect(0, y, 32, 1);
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.fillRect(0, y + 1, 32, 1);
      }
      for (let i = 0; i < 40; i++) {
        g.fillStyle = `rgba(${r() > 0.5 ? '230,226,210' : '20,18,16'},${r() * 0.14})`;
        g.fillRect(r() * 32, r() * 32, 1 + r() * 5, 1);
      }
    }),
  slate: (base = '#34383c') =>
    makeTexture(`lh-slate${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 4) {
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(0, y, 32, 1);
        for (let x = (y / 4) % 2 ? 3 : 0; x < 32; x += 6) g.fillRect(x, y, 1, 4);
      }
      for (let i = 0; i < 30; i++) {
        g.fillStyle = `rgba(120,130,110,${r() * 0.2})`;
        g.fillRect(r() * 32, r() * 32, 2, 1);
      }
    }),
  photo: (seed: number) =>
    makeTexture(`lh-photo${seed}`, 16, 16, (g) => {
      // A faded family snapshot: sky, sea, two figures.
      const rr = (k: number) => hash(seed * 13 + k);
      g.fillStyle = '#c8bca0';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#8a9aa0';
      g.fillRect(1, 1, 14, 7);
      g.fillStyle = '#4a5a58';
      g.fillRect(1, 8, 14, 7);
      g.fillStyle = '#3a2a20';
      g.fillRect(4 + Math.floor(rr(1) * 3), 6, 2, 7);
      g.fillRect(9 + Math.floor(rr(2) * 2), 8 + Math.floor(rr(3) * 2), 2, 5);
    }),
  logbook: () =>
    makeTexture('lh-log', 16, 16, (g) => {
      g.fillStyle = '#d8ceb4';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = 'rgba(40,40,60,0.6)';
      for (let y = 2; y < 15; y += 2) g.fillRect(1, y, 6 + ((y * 7) % 5), 1);
      for (let y = 2; y < 15; y += 2) g.fillRect(9, y, 4 + ((y * 3) % 3), 1);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(8, 0, 1, 16);
    }),
  panel: () =>
    makeTexture('lh-panel', 32, 32, (g) => {
      g.fillStyle = '#4a544c';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(0, 15, 32, 1);
      g.fillRect(15, 0, 1, 32);
      g.fillStyle = 'rgba(230,226,200,0.6)';
      for (let i = 0; i < 4; i++) g.fillRect(3 + i * 7, 3, 4, 1);
    }),
};

// ---------------------------------------------------------------- geometry helpers

const TAU = Math.PI * 2;

/**
 * A ring wall (cylinder / frustum) built from facets: `segs` around, `rows` = list of heights.
 * Segment s spans angles [s, s + 1] * TAU / segs, measured from +Z towards +X.
 */
function ringGeo(r0: number, r1: number, y0: number, y1: number, rows: number[], segs: number, inward: boolean, skip?: (s: number, k: number) => boolean, tile = 1.2) {
  const pos: number[] = [];
  const uv: number[] = [];
  const rAt = (y: number) => r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  for (let s = 0; s < segs; s++)
    for (let k = 0; k < rows.length - 1; k++) {
      if (skip?.(s, k)) continue;
      const a0 = (s / segs) * TAU;
      const a1 = ((s + 1) / segs) * TAU;
      const ya = rows[k];
      const yb = rows[k + 1];
      const P = (a: number, y: number) => [rAt(y) * Math.sin(a), y, rAt(y) * Math.cos(a)];
      const q = [P(a0, ya), P(a1, ya), P(a1, yb), P(a0, yb)];
      const circ = TAU * r0;
      const U = (a: number) => ((a / TAU) * circ) / tile;
      const quv = [
        [U(a0), ya / tile],
        [U(a1), ya / tile],
        [U(a1), yb / tile],
        [U(a0), yb / tile],
      ];
      const order = inward ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      for (const i of order) {
        pos.push(...q[i]);
        uv.push(...quv[i]);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/**
 * A straight wall with openings, both faces subdivided for vertex lighting.
 * Runs along `axis` at constant coordinate `c`, from `a` to `b`; the inner face is on the `inDir` side.
 * Openings are in wall coordinates: u from `a`, v = height.
 */
function wallGeo(axis: 'x' | 'z', c: number, a: number, b: number, h: number, thick: number, inDir: 1 | -1, holes: {u0: number; u1: number; v0: number; v1: number}[], tile = 1.2) {
  const L = b - a;
  const us = new Set<number>([0, L]);
  const vs = new Set<number>([0, h]);
  for (let u = 0.6; u < L; u += 0.6) us.add(+u.toFixed(3));
  for (let v = 0.6; v < h; v += 0.6) vs.add(+v.toFixed(3));
  for (const o of holes) {
    us.add(o.u0);
    us.add(o.u1);
    vs.add(o.v0);
    vs.add(o.v1);
  }
  const U = [...us].sort((p, q) => p - q);
  const V = [...vs].sort((p, q) => p - q);
  const inner: number[] = [];
  const innerUv: number[] = [];
  const outer: number[] = [];
  const outerUv: number[] = [];
  const pt = (u: number, v: number, off: number): number[] => (axis === 'x' ? [a + u, v, c + off] : [c + off, v, a + u]);
  // Facing: for axis x the wall normal is ±Z; for axis z it is ±X.
  const flip = (axis === 'x' ? inDir > 0 : inDir < 0) ? false : true;
  const quad = (arr: number[], uvs: number[], u0: number, u1: number, v0: number, v1: number, off: number, face: boolean) => {
    const q = [pt(u0, v0, off), pt(u1, v0, off), pt(u1, v1, off), pt(u0, v1, off)];
    const t = [
      [u0 / tile, v0 / tile],
      [u1 / tile, v0 / tile],
      [u1 / tile, v1 / tile],
      [u0 / tile, v1 / tile],
    ];
    const order = face ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const i of order) {
      arr.push(...q[i]);
      uvs.push(...t[i]);
    }
  };
  for (let i = 0; i < U.length - 1; i++)
    for (let j = 0; j < V.length - 1; j++) {
      const um = (U[i] + U[i + 1]) / 2;
      const vm = (V[j] + V[j + 1]) / 2;
      if (holes.some((o) => um > o.u0 && um < o.u1 && vm > o.v0 && vm < o.v1)) continue;
      // axis x: quad (u along +X, v up) has normal +Z when wound 0,1,2.
      quad(inner, innerUv, U[i], U[i + 1], V[j], V[j + 1], 0, axis === 'x' ? inDir > 0 : inDir < 0);
      quad(outer, outerUv, U[i], U[i + 1], V[j], V[j + 1], -inDir * thick, axis === 'x' ? inDir < 0 : inDir > 0);
    }
  void flip;
  const mk = (p: number[], t: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
    g.computeVertexNormals();
    return g;
  };
  return {inner: mk(inner, innerUv), outer: mk(outer, outerUv)};
}

/** Seeded, lumpy rock. */
function rockGeo(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  const cache = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!cache.has(k)) cache.set(k, 0.72 + hash(seed * 97 + cache.size * 7.3) * 0.5);
    const s = cache.get(k)!;
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.8, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  return g;
}

const useLevelMat = (base: string, id: string | undefined, gain = 1) => {
  const {lightLevel} = useScene();
  const m = usePS1Material({emissive: 1, fog: 0.3});
  const k = id ? lightLevel(id) : 1;
  m.uniforms.uColor.value.set(base).multiplyScalar(Math.max(0.04, k) * gain);
  return m;
};

const Glow: React.FC<{position: Vec3; size: number; color: string; level: number}> = ({position, size, color, level}) => {
  const {camera} = useScene();
  const m = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.15, depthWrite: false});
  m.uniforms.uColor.value.set(color).multiplyScalar(level);
  const yaw = Math.atan2(camera.position[0] - position[0], camera.position[2] - position[2]);
  const dy = camera.position[1] - position[1];
  const dh = Math.hypot(camera.position[0] - position[0], camera.position[2] - position[2]);
  const pitch = -Math.atan2(dy, dh);
  if (level < 0.01) return null;
  return (
    <mesh position={position} rotation={[pitch, yaw, 0, 'YXZ']} renderOrder={6}>
      <planeGeometry args={[size, size]} />
      <primitive object={m} attach="material" />
    </mesh>
  );
};

// ---------------------------------------------------------------- the sea

const Sea: React.FC<{storm: number}> = ({storm}) => {
  const {t} = useScene();
  const N = 96;
  const S = 260;
  const mat = usePS1Material({map: T.sea(), repeat: [40, 40], fog: 1});
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(2, 2, N, N);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    // Denser near the lighthouse, coarse far away.
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      p.setXYZ(i, Math.sign(x) * Math.pow(Math.abs(x), 1.7) * S, 0, Math.sign(z) * Math.pow(Math.abs(z), 1.7) * S + 40);
    }
    (g as any).base = Float32Array.from(p.array as Float32Array);
    return g;
  }, []);
  const base = (geo as any).base as Float32Array;
  const p = geo.attributes.position as THREE.BufferAttribute;
  const W = [
    [0.95, 30, 0.2, 1.0, 0.0],
    [0.55, 17, -0.35, 1.25, 1.3],
    [0.32, 9, 0.7, 1.7, 2.1],
    [0.16, 4.6, -0.9, 2.6, 0.7],
  ];
  const amp = 0.12 + storm;
  for (let i = 0; i < p.count; i++) {
    const x = base[i * 3];
    const z = base[i * 3 + 2];
    let y = 0;
    for (const [A, L, dir, w, ph] of W) {
      const k = TAU / L;
      const dx = Math.sin(dir);
      const dz = Math.cos(dir);
      y += A * amp * Math.sin(k * (x * dx + z * dz) + w * t * (0.7 + storm * 0.35) + ph);
    }
    p.setY(i, y);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  mat.uniforms.uOffset.value.set(t * 0.01, t * 0.035 * (0.4 + storm));
  return <mesh geometry={geo} material={mat} position={[0, COAST.seaY, 0]} />;
};

/** Wave spray bursting against the rocks. */
const Spray: React.FC<{storm: number}> = ({storm}) => {
  const {t, camera} = useScene();
  const m = usePS1Material({map: textures.fog(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.6, depthWrite: false});
  m.uniforms.uColor.value.set('#c8d4d4').multiplyScalar(0.75);
  const spots = useMemo(
    () =>
      Array.from({length: 14}, (_, i) => {
        const a = (i / 14) * TAU + hash(i * 3.1) * 0.3;
        const r = 18.5 + hash(i * 5.7) * 3;
        return {x: Math.sin(a) * r, z: Math.cos(a) * r, period: 3.8 + hash(i * 2.3) * 3.2, phase: hash(i * 9.1) * 6, size: 5 + hash(i * 1.7) * 6};
      }),
    [],
  );
  if (storm < 0.2) return null;
  return (
    <group>
      {spots.map((s, i) => {
        // Skip the south side where the cliff stairs run.
        if (s.z > 12 && Math.abs(s.x) < 6) return null;
        const k = ((t + s.phase) % s.period) / s.period;
        if (k > 0.55) return null;
        const g = k / 0.55;
        const sz = s.size * storm * (0.4 + g);
        const yaw = Math.atan2(camera.position[0] - s.x, camera.position[2] - s.z);
        return (
          <mesh key={i} position={[s.x, COAST.seaY + 0.5 + g * 4 * storm, s.z]} rotation={[0, yaw, 0]} renderOrder={5} scale={[sz, sz * 0.8, 1]}>
            <planeGeometry args={[1, 1]} />
            <primitive object={m} attach="material" />
          </mesh>
        );
      })}
    </group>
  );
};

// ---------------------------------------------------------------- headland

const Tufts: React.FC<{wind: number; spots: [number, number, number][]}> = ({wind, spots}) => {
  const {t} = useScene();
  const m = usePS1Material({map: T.turf('#5a6a3c'), side: THREE.DoubleSide});
  const geo = useMemo(() => {
    const g = new THREE.ConeGeometry(0.16, 0.55, 4, 1, true);
    g.translate(0, 0.27, 0);
    return g;
  }, []);
  return (
    <group>
      {spots.map(([x, z, s], i) => (
        <mesh key={i} geometry={geo} material={m} position={[x, 0, z]} scale={[s, s * (0.8 + hash(i) * 0.5), s]} rotation={[Math.sin(t * 2.6 + i) * 0.18 * wind + 0.12 * wind, hash(i * 3) * 3, Math.cos(t * 2.1 + i * 1.3) * 0.1 * wind]} />
      ))}
    </group>
  );
};

const Railing: React.FC<{pts: [number, number][]; y?: number; h?: number}> = ({pts, y = 0, h = 1.0}) => {
  const metal = textures.metal('#5a4a3e');
  return (
    <group>
      {pts.map(([x, z], i) => (
        <Block key={`p${i}`} size={[0.05, h, 0.05]} position={[x, y + h / 2, z]} material={{map: metal}} />
      ))}
      {pts.slice(1).map(([x, z], i) => {
        const [px, pz] = pts[i];
        const L = Math.hypot(x - px, z - pz);
        const a = Math.atan2(x - px, z - pz);
        return (
          <group key={`r${i}`} position={[(x + px) / 2, y, (z + pz) / 2]} rotation={[0, a, 0]}>
            <Block size={[0.045, 0.045, L]} position={[0, h, 0]} material={{map: metal}} />
            <Block size={[0.03, 0.03, L]} position={[0, h * 0.5, 0]} material={{map: metal}} />
          </group>
        );
      })}
    </group>
  );
};

const Headland: React.FC<{wind: number; wreck?: boolean}> = ({wind, wreck}) => {
  const R = COAST.plateau;
  const top = useMemo(() => {
    const g = new THREE.CircleGeometry(R + 1, 40, 0, TAU);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const r = Math.hypot(x, z);
      if (r > R * 0.95) {
        const a = Math.atan2(x, z);
        const k = 1 + (hash(Math.round(a * 20)) - 0.5) * 0.12;
        p.setXYZ(i, x * k, -0.25 * hash(i), z * k);
      }
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const cliff = useMemo(() => {
    const rows = [0, -1.5, -3, -4.5, -6, -7.6, -9];
    const segs = 40;
    const g = ringGeo(R + 0.8, R + 7, 0, -9, rows, segs, false, undefined, 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const a = Math.atan2(x, z);
      const n = 1 + (hash(Math.round(a * 12) * 7 + Math.round(y * 0.7) * 31) - 0.5) * 0.18;
      p.setXYZ(i, x * n, y, z * n);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const rockMat = usePS1Material({map: T.rock()});
  const rockMat2 = usePS1Material({map: T.rock('#3e403c')});
  const rocks = useMemo(
    () =>
      Array.from({length: 46}, (_, i) => {
        const a = (i / 46) * TAU + hash(i * 1.3) * 0.12;
        const r = R + 2 + hash(i * 2.1) * 6.5;
        const s = 1.4 + hash(i * 4.4) * 2.6;
        const y = -1.5 - hash(i * 5.5) * 6.5;
        return {g: rockGeo(i + 1), x: Math.sin(a) * r, y, z: Math.cos(a) * r, s, rot: hash(i * 6.6) * 3};
      }),
    [],
  );
  // Path from the door south to the cliff stairs, and the stairs down the cliff.
  const tuftSpots = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let i = 0; i < 150; i++) {
      const a = hash(i * 1.9) * TAU;
      const r = 4.2 + hash(i * 3.7) * (R - 4.8);
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r;
      if (Math.abs(x) < 1.4 && z > 3) continue;
      if (x > 1.6 && x < 9 && Math.abs(z) < 3.6) continue;
      if (x < -1.6 && x > -9 && Math.abs(z) < 3.2) continue;
      out.push([x, z, 0.7 + hash(i * 8.1) * 0.9]);
    }
    return out;
  }, []);
  const steps = Array.from({length: 22}, (_, i) => i);
  return (
    <group>
      <mesh geometry={top}>
        <primitive object={usePS1Material({map: T.turf(), repeat: [10, 10]})} attach="material" />
      </mesh>
      <mesh geometry={cliff} material={rockMat} />
      {rocks.map((r, i) => (
        <mesh key={i} geometry={r.g} material={i % 3 ? rockMat : rockMat2} position={[r.x, r.y, r.z]} scale={[r.s, r.s, r.s]} rotation={[0, r.rot, 0]} />
      ))}
      {/* Gravel path from the door to the stairs. */}
      <Panel size={[1.4, R - 3.2]} position={[0, 0.02, 3.2 + (R - 3.2) / 2]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.4, 1.4]} material={{map: T.flagstone()}} />
      {/* Stone stairs descending the cliff towards the spit. */}
      {steps.map((i) => (
        <Block key={`st${i}`} size={[1.5, 0.28, 0.45]} position={[0, -0.14 - i * 0.26, R + 0.2 + i * 0.42]} material={{map: T.stone('#55574f')}} />
      ))}
      <Block size={[2.2, 6, 10]} position={[0, -3.4 - 2.6, R + 4.6]} material={{map: T.rock()}} />
      <Railing pts={[[0.85, 4.0], [0.85, 7.0], [0.85, 10.0], [0.85, R - 0.2]]} />
      <Railing pts={Array.from({length: 7}, (_, i) => [0.9, R + 0.4 + i * 1.5] as [number, number])} y={0} h={1.0} />
      <Tufts wind={wind} spots={tuftSpots} />
      {wreck && (
        <group position={[-11, COAST.seaY + 0.6, 17]} rotation={[0.2, 0.7, 2.7]}>
          <Block size={[1.3, 0.5, 3.4]} position={[0, 0, 0]} material={{map: T.planks('#6a3a2a')}} />
          <Block size={[1.1, 0.08, 3.0]} position={[0, 0.26, 0]} material={{map: T.planks('#4a3a2a')}} />
        </group>
      )}
    </group>
  );
};

// ---------------------------------------------------------------- the lighthouse

const TOWER_ROWS = [0, 0.75, 1.5, 2.25, 3.0, 3.7, 4.6, 5.5, 6.5, 7.6, 8.5, 9.5, 10.5, 11.6, 12.5, 13.5, 14.5, 15.6, 16.5, 17.7, 19];
const SEGS = 32;
/** Door (south), living-room doorway (east), generator doorway (west): segments and rows below 2.25 m. */
const OPEN_SEGS = new Set([31, 0, 7, 8, 23, 24]);
const isOpening = (s: number, k: number) => OPEN_SEGS.has(s) && TOWER_ROWS[k + 1] <= 2.25;
const isSlit = (s: number, k: number) => (s === 0 || s === 16) && [8, 12, 16].includes(k);

const Tower: React.FC<{interior: boolean; exterior: boolean}> = ({interior, exterior}) => {
  const {r0, r1, h, wall} = COAST.tower;
  const outer = useMemo(() => ringGeo(r0, r1, 0, h, TOWER_ROWS, SEGS, false, (s, k) => isOpening(s, k) || isSlit(s, k), 1.6), []);
  const inner = useMemo(() => ringGeo(r0 - wall, r1 - wall + 0.0, 0, h, TOWER_ROWS, SEGS, true, (s, k) => isOpening(s, k), 1.2), []);
  const outerMat = usePS1Material({map: T.whitewash()});
  const innerMat = usePS1Material({map: T.plaster()});
  const band = usePS1Material({map: T.stone('#3a3e42')});
  const bandGeo = useMemo(() => ringGeo(r0 + 0.06, r0 + 0.02, 0, 1.0, [0, 1.0], SEGS, false, (s) => OPEN_SEGS.has(s), 1.4), []);
  const stairs = useMemo(() => {
    // Spiral stair round a central column: wedge steps 0.2 m apart, 16 per turn, first step at the north.
    const pos: number[] = [];
    const uv: number[] = [];
    const n = 94;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI + (i / 16) * TAU;
      const a1 = a0 + TAU / 16 + 0.02;
      const y1 = 0.2 * (i + 1);
      const y0 = y1 - 0.07;
      const ri = 0.16;
      const ro = 1.12;
      const P = (r: number, a: number, y: number) => [r * Math.sin(a), y, r * Math.cos(a)];
      const v = [P(ri, a0, y0), P(ro, a0, y0), P(ro, a1, y0), P(ri, a1, y0), P(ri, a0, y1), P(ro, a0, y1), P(ro, a1, y1), P(ri, a1, y1)];
      const faces = [
        [4, 5, 6, 7],
        [0, 3, 2, 1],
        [1, 2, 6, 5],
        [0, 1, 5, 4],
        [3, 7, 6, 2],
      ];
      for (const f of faces) {
        for (const k of [0, 1, 2, 0, 2, 3]) {
          pos.push(...v[f[k]]);
          uv.push(k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }, []);
  const rail = useMemo(() => {
    // Helical handrail on the outer edge of the steps.
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 94 * 4; i++) {
      const a = Math.PI + (i / 64) * TAU;
      pts.push(new THREE.Vector3(1.1 * Math.sin(a), 0.2 + (i / 4) * 0.2 + 0.85, 1.1 * Math.cos(a)));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 94 * 4, 0.025, 3, false);
  }, []);
  const ironMat = usePS1Material({map: textures.metal('#3a3632')});
  const stepMat = usePS1Material({map: textures.metal('#4e4a44')});
  const slitMat = usePS1Material({color: '#0a0c0e'});
  const SEG_A = TAU / SEGS;
  const jamb = (aDeg: number, key: string) => {
    const a = (aDeg * Math.PI) / 180;
    const rm = r0 - wall / 2;
    return (
      <group key={key} position={[rm * Math.sin(a), 0, rm * Math.cos(a)]} rotation={[0, a, 0]}>
        <Block size={[0.06, 2.25, wall + 0.02]} position={[0, 1.125, 0]} material={{map: T.stone('#6a6a64')}} />
      </group>
    );
  };
  return (
    <group>
      {exterior && <mesh geometry={outer} material={outerMat} />}
      {exterior && <mesh geometry={bandGeo} material={band} />}
      {exterior &&
        [0, 16].flatMap((s) =>
          [8, 12, 16].map((k) => {
            const a = (s + 0.5) * SEG_A;
            const y = (TOWER_ROWS[k] + TOWER_ROWS[k + 1]) / 2;
            const r = r0 + ((r1 - r0) * y) / h - 0.12;
            return <Block key={`sl${s}${k}`} size={[0.5, 1.0, 0.1]} position={[r * Math.sin(a), y, r * Math.cos(a)]} rotation={[0, a, 0]} material={{color: '#0a0c0e'}} />;
          }),
        )}
      {interior && <mesh geometry={inner} material={innerMat} />}
      {interior && (
        <>
          <mesh geometry={stairs} material={stepMat} />
          <mesh geometry={rail} material={ironMat} />
          <mesh material={ironMat} position={[0, h / 2, 0]}>
            <cylinderGeometry args={[0.16, 0.16, h, 8]} />
          </mesh>
          <Panel size={[5.6, 5.6]} position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.4, 1.4]} material={{map: T.flagstone()}} />
        </>
      )}
      {/* Wall thickness at the openings. */}
      {[-11.25, 11.25, 78.75, 101.25, 258.75, 281.25].map((d, i) => jamb(d, `j${i}`))}
      {[0, 90, 270].map((d) => {
        const a = (d * Math.PI) / 180;
        const rm = r0 - wall / 2;
        return (
          <group key={`l${d}`} position={[rm * Math.sin(a), 2.25, rm * Math.cos(a)]} rotation={[0, a, 0]}>
            <Block size={[1.12, 0.06, wall + 0.02]} position={[0, 0.0, 0]} material={{map: T.stone('#6a6a64')}} />
          </group>
        );
      })}
      <mesh material={slitMat} visible={false} />
    </group>
  );
};

/** The entrance door: heavy planks, iron straps, a drop bar on the inside. Rattles when struck. */
const EntranceDoor: React.FC<{knocks?: number[]}> = ({knocks}) => {
  const {frame} = useScene();
  const {z, w, h} = COAST.door;
  let rattle = 0;
  for (const k of knocks ?? []) {
    const d = frame - k;
    if (d >= 0 && d < 10) rattle += Math.exp(-d * 0.45) * Math.sin(d * 2.4) * 0.012;
  }
  return (
    <group position={[-w / 2, 0, z]}>
      <group rotation={[0, rattle, 0]}>
        <Block size={[w, h, 0.1]} position={[w / 2, h / 2, 0.05]} material={{map: T.planks('#4a3624')}} />
        {[0.35, 1.1, 1.85].map((y) => (
          <Block key={y} size={[w * 0.96, 0.07, 0.02]} position={[w / 2, y, -0.01]} material={{map: textures.metal('#2a2622')}} />
        ))}
        <Block size={[0.06, 0.18, 0.06]} position={[w - 0.12, 1.05, -0.04]} material={{map: textures.metal('#2a2622')}} />
      </group>
      {/* Drop bar across the door in two brackets. */}
      <Block size={[w + 0.3, 0.12, 0.09]} position={[w / 2, 1.18, -0.08]} material={{map: T.planks('#3a2c1e')}} />
      {[-0.05, w + 0.05].map((x) => (
        <Block key={x} size={[0.08, 0.22, 0.14]} position={[x, 1.18, -0.06]} material={{map: textures.metal('#2a2622')}} />
      ))}
    </group>
  );
};

/** Caged bulb fixture whose glow follows a light id. */
const CagedLamp: React.FC<{position: Vec3; id?: string; color?: string; hang?: number}> = ({position, id, color = '#ffd8a0', hang = 0.25}) => {
  const {lightLevel} = useScene();
  const bulb = useLevelMat(color, id, 1.1);
  const k = id ? lightLevel(id) : 1;
  return (
    <group position={position}>
      <Block size={[0.015, hang, 0.015]} position={[0, hang / 2, 0]} material={{color: '#111'}} />
      <mesh material={bulb}>
        <octahedronGeometry args={[0.07, 0]} />
      </mesh>
      <mesh position={[0, -0.02, 0]}>
        <cylinderGeometry args={[0.1, 0.12, 0.2, 6, 1, true]} />
        <primitive object={usePS1Material({map: textures.metal('#2a2a26'), side: THREE.DoubleSide, transparent: true, opacity: 0.55})} attach="material" />
      </mesh>
      <Glow position={[0, 0, 0]} size={0.9} color={color} level={0.55 * k} />
    </group>
  );
};

/** Window: frame, mullions, glass, rain running down the glass. Faces along the wall's normal. */
const Window: React.FC<{position: Vec3; rotY: number; w: number; h: number; rain: boolean; day?: boolean}> = ({position, rotY, w, h, rain, day}) => {
  const {frame} = useScene();
  const glass = usePS1Material({map: T.glass(), transparent: true, emissive: day ? 0.2 : 0, side: THREE.DoubleSide, depthWrite: false});
  const drops = usePS1Material({map: T.rainGlass(), transparent: true, emissive: 0.3, side: THREE.DoubleSide, depthWrite: false, repeat: [w * 1.2, h * 0.8]});
  drops.uniforms.uOffset.value.set(0, frame * 0.012);
  const wood = T.planks('#d8d4c8');
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh material={glass} renderOrder={3}>
        <planeGeometry args={[w, h]} />
      </mesh>
      {rain && (
        <mesh material={drops} position={[0, 0, 0.005]} renderOrder={4}>
          <planeGeometry args={[w, h]} />
        </mesh>
      )}
      <Block size={[w + 0.12, 0.08, 0.16]} position={[0, -h / 2 - 0.04, 0]} material={{map: wood}} />
      <Block size={[w + 0.12, 0.07, 0.12]} position={[0, h / 2 + 0.035, 0]} material={{map: wood}} />
      <Block size={[0.07, h, 0.12]} position={[-w / 2 - 0.035, 0, 0]} material={{map: wood}} />
      <Block size={[0.07, h, 0.12]} position={[w / 2 + 0.035, 0, 0]} material={{map: wood}} />
      <Block size={[0.035, h, 0.05]} position={[0, 0, 0]} material={{map: wood}} />
      <Block size={[w, 0.035, 0.05]} position={[0, h * 0.1, 0]} material={{map: wood}} />
    </group>
  );
};

/** A room built against the tower: four walls with openings, floor, ceiling, pitched roof outside. */
const Annex: React.FC<{
  box: {x0: number; x1: number; z0: number; z1: number; h: number};
  holes: {north?: {u0: number; u1: number; v0: number; v1: number}[]; south?: {u0: number; u1: number; v0: number; v1: number}[]; far?: {u0: number; u1: number; v0: number; v1: number}[]};
  /** Which x side is the far (outer) end wall: +1 = x1, -1 = x0. */
  farSide: 1 | -1;
  floor: THREE.Texture;
  interior: boolean;
  exterior: boolean;
}> = ({box, holes, farSide, floor, interior, exterior}) => {
  const {x0, x1, z0, z1, h} = box;
  const t = 0.3;
  const walls = useMemo(() => {
    const north = wallGeo('x', z0, x0, x1, h, t, 1, holes.north ?? []);
    const south = wallGeo('x', z1, x0, x1, h, t, -1, holes.south ?? []);
    const far = farSide > 0 ? wallGeo('z', x1, z0, z1, h, t, -1, holes.far ?? []) : wallGeo('z', x0, z0, z1, h, t, 1, holes.far ?? []);
    return {north, south, far};
  }, []);
  const innerMat = usePS1Material({map: T.plaster()});
  const outerMat = usePS1Material({map: T.whitewash()});
  const W = x1 - x0;
  const D = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const roof = useMemo(() => {
    // Gable roof along X, ridge at the middle; overhang 0.35.
    const ov = 0.35;
    const rise = 1.4;
    const L = W + 0.3;
    const half = D / 2 + t + ov;
    const slope = Math.hypot(half, rise);
    return {L, half, rise, slope, ang: Math.atan2(rise, half)};
  }, []);
  const slateMat = usePS1Material({map: T.slate(), repeat: [W / 1.2, 3]});
  const gableMat = usePS1Material({map: T.whitewash()});
  const gable = useMemo(() => {
    const s = new THREE.Shape();
    const half = D / 2 + t;
    s.moveTo(-half, 0);
    s.lineTo(half, 0);
    s.lineTo(0, roof.rise * (half / roof.half));
    s.closePath();
    const g = new THREE.ShapeGeometry(s);
    return g;
  }, []);
  return (
    <group>
      {interior && (
        <>
          <mesh geometry={walls.north.inner} material={innerMat} />
          <mesh geometry={walls.south.inner} material={innerMat} />
          <mesh geometry={walls.far.inner} material={innerMat} />
          <Panel size={[W, D]} position={[cx, 0.005, cz]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.6, 1.6]} material={{map: floor}} />
          <Panel size={[W, D]} position={[cx, h, cz]} rotation={[Math.PI / 2, 0, 0]} tile={[1.4, 1.4]} material={{map: T.planks('#3a3026')}} />
          {Array.from({length: Math.floor(W / 1.2)}, (_, i) => (
            <Block key={`bm${i}`} size={[0.14, 0.16, D]} position={[x0 + 0.8 + i * 1.2, h - 0.08, cz]} material={{map: T.planks('#2e241a')}} />
          ))}
        </>
      )}
      {exterior && (
        <>
          <mesh geometry={walls.north.outer} material={outerMat} />
          <mesh geometry={walls.south.outer} material={outerMat} />
          <mesh geometry={walls.far.outer} material={outerMat} />
          {[1, -1].map((s) => (
            <group key={s} position={[cx, h + roof.rise / 2, cz + (s * roof.half) / 2]} rotation={[s * roof.ang, 0, 0]}>
              <mesh material={slateMat} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[roof.L, roof.slope, 4, 2]} />
              </mesh>
              <mesh material={slateMat} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
                <planeGeometry args={[roof.L, roof.slope, 4, 2]} />
              </mesh>
            </group>
          ))}
          <mesh geometry={gable} material={gableMat} position={[farSide > 0 ? x1 + t : x0 - t, h, cz]} rotation={[0, farSide > 0 ? Math.PI / 2 : -Math.PI / 2, 0]} />
        </>
      )}
    </group>
  );
};

/** The keeper's cottage: living room with table, stove, armchair, photographs, telephone, desk. */
const Living: React.FC<{p: CoastParams; interior: boolean; exterior: boolean}> = ({p, interior, exterior}) => {
  const {frame} = useScene();
  const B = COAST.living;
  const ring = p.ringing?.some(([a, b]) => frame >= a && frame < b) ? Math.sin(frame * 2.9) * 0.01 : 0;
  const lifted = p.handsetOff !== undefined && frame >= p.handsetOff;
  const ids = p.ids ?? {};
  const rain = !p.day && (p.storm ?? 0) > 0.2;
  return (
    <group>
      <Annex
        box={B}
        farSide={1}
        floor={T.planks('#5a4430')}
        interior={interior}
        exterior={exterior}
        holes={{north: [{u0: COAST.window[0] - B.x0 - 0.5, u1: COAST.window[0] - B.x0 + 0.5, v0: 0.95, v1: 2.05}], far: [{u0: 1.9, u1: 2.8, v0: 1.0, v1: 2.0}], south: [{u0: 4.2, u1: 5.2, v0: 1.0, v1: 2.0}]}}
      />
      <Window position={[COAST.window[0], 1.5, B.z0 - 0.15]} rotY={0} w={1.0} h={1.1} rain={rain} day={p.day} />
      <Window position={[B.x1 + 0.15, 1.5, B.z0 + 2.35]} rotY={Math.PI / 2} w={0.9} h={1.0} rain={rain} day={p.day} />
      <Window position={[B.x0 + 4.7, 1.5, B.z1 + 0.15]} rotY={0} w={1.0} h={1.0} rain={rain} day={p.day} />
      {exterior && (
        <>
          {/* Chimney for the stove. */}
          <Block size={[0.5, 1.6, 0.5]} position={[7.6, B.h + 1.2, -1.9]} material={{map: T.stone('#4a4a46')}} />
        </>
      )}
      {interior && (
        <>
          {/* Table and two chairs under the north window. */}
          <Block size={[1.3, 0.06, 0.75]} position={[5.4, 0.74, -1.95]} material={{map: T.planks('#6a5038')}} />
          {[-0.58, 0.58].flatMap((dx) => [-0.3, 0.3].map((dz) => <Block key={`tl${dx}${dz}`} size={[0.06, 0.72, 0.06]} position={[5.4 + dx, 0.36, -1.95 + dz]} material={{map: T.planks('#4a3828')}} />))}
          {[
            [4.55, -1.85, -Math.PI / 2],
            [6.3, -1.6, Math.PI / 2 + 0.3],
          ].map(([x, z, r], i) => (
            <group key={`ch${i}`} position={[x, 0, z]} rotation={[0, r, 0]}>
              <Block size={[0.44, 0.05, 0.44]} position={[0, 0.46, 0]} material={{map: T.planks('#5a4230')}} />
              <Block size={[0.44, 0.5, 0.05]} position={[0, 0.72, 0.2]} material={{map: T.planks('#5a4230')}} />
              {[-0.19, 0.19].flatMap((a) => [-0.19, 0.19].map((b) => <Block key={`${a}${b}`} size={[0.04, 0.46, 0.04]} position={[a, 0.23, b]} material={{map: T.planks('#3e2e20')}} />))}
            </group>
          ))}
          {/* Oil lamp, mug and the logbook on the table. */}
          <Block size={[0.36, 0.03, 0.26]} position={[5.2, 0.785, -1.9]} rotation={[0, 0.2, 0]} material={{map: T.logbook()}} />
          <Block size={[0.08, 0.1, 0.08]} position={[5.75, 0.82, -2.05]} material={{map: textures.plastic('#d8d0c0')}} />
          {/* Wood stove and pipe in the north-east corner. */}
          <Block size={[0.6, 0.75, 0.55]} position={[7.6, 0.375, -1.9]} material={{map: textures.metal('#2a2826')}} />
          <Block size={[0.14, B.h - 0.75, 0.14]} position={[7.6, 0.75 + (B.h - 0.75) / 2, -1.95]} material={{map: textures.metal('#222')}} />
          {/* Armchair by the east window. */}
          <group position={[7.35, 0, 1.35]} rotation={[0, 0.9, 0]}>
            <Block size={[0.8, 0.42, 0.8]} position={[0, 0.21, 0]} material={{map: textures.cloth('#5a3a2e')}} />
            <Block size={[0.8, 0.6, 0.18]} position={[0, 0.72, 0.31]} material={{map: textures.cloth('#5a3a2e')}} />
            <Block size={[0.16, 0.25, 0.8]} position={[-0.36, 0.55, 0]} material={{map: textures.cloth('#4e3226')}} />
            <Block size={[0.16, 0.25, 0.8]} position={[0.36, 0.55, 0]} material={{map: textures.cloth('#4e3226')}} />
          </group>
          {/* Sideboard with family photographs above it (south wall). */}
          <Block size={[1.5, 0.85, 0.45]} position={[5.8, 0.425, B.z1 - 0.24]} material={{map: T.planks('#4e3a28')}} />
          {[
            [5.25, 1.55, 0.3, 0.38, 1],
            [5.75, 1.62, 0.36, 0.28, 2],
            [6.3, 1.52, 0.26, 0.34, 3],
            [5.55, 1.15, 0.22, 0.17, 4],
            [6.1, 1.12, 0.2, 0.25, 5],
          ].map(([x, y, w, hh, s]) => (
            <group key={`ph${s}`} position={[x, y, B.z1 - 0.02]} rotation={[0, Math.PI, 0]}>
              <Block size={[w + 0.05, hh + 0.05, 0.02]} position={[0, 0, 0]} material={{map: T.planks('#2e2218')}} />
              <Panel size={[w, hh]} position={[0, 0, 0.012]} material={{map: T.photo(s)}} />
            </group>
          ))}
          {/* Wall telephone (south wall, by the doorway): box, bell, cradle, handset on the hook. */}
          <group position={[COAST.phone[0], COAST.phone[1], B.z1 - 0.06]} rotation={[0, Math.PI, 0]}>
            <Block size={[0.22, 0.32, 0.08]} position={[0, 0, 0]} material={{map: T.planks('#3a2a1c')}} />
            {[-0.05, 0.05].map((x) => (
              <mesh key={x} position={[x, 0.12, 0.05 + ring]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.035, 0.035, 0.03, 8]} />
                <primitive object={usePS1Material({map: textures.metal('#9a9a90')})} attach="material" />
              </mesh>
            ))}
            <Block size={[0.05, 0.05, 0.05]} position={[0, -0.04, 0.06]} material={{map: textures.plastic('#111')}} />
            <Block size={[0.12, 0.02, 0.06]} position={[0.08, 0.04, 0.06]} material={{map: textures.metal('#555')}} />
            {!lifted && (
              <group position={[0.11, -0.02, 0.07]}>
                <Block size={[0.03, 0.2, 0.03]} position={[0, 0, 0]} material={{map: textures.plastic('#141210')}} />
                <Block size={[0.05, 0.045, 0.045]} position={[0, 0.1, 0.015]} material={{map: textures.plastic('#141210')}} />
                <Block size={[0.05, 0.045, 0.045]} position={[0, -0.1, 0.015]} material={{map: textures.plastic('#141210')}} />
              </group>
            )}
          </group>
          {/* Coat hooks with the father's old oilskin. */}
          <Block size={[0.6, 0.06, 0.04]} position={[B.x0 + 1.9, 1.75, B.z0 + 0.03]} material={{map: T.planks('#3a2c1e')}} />
          <Block size={[0.42, 0.95, 0.12]} position={[B.x0 + 1.75, 1.28, B.z0 + 0.1]} material={{map: textures.cloth('#a8882a')}} />
          {/* Rug. */}
          <Panel size={[2.0, 1.4]} position={[5.6, 0.012, 0.4]} rotation={[-Math.PI / 2, 0, 0.1]} material={{map: textures.cloth('#6a3a30')}} />
          <CagedLamp position={[5.4, B.h - 0.3, 0.2]} id={ids.living} color="#ffcf90" />
          <CagedLamp position={[B.x0 + 1.1, 2.1, B.z1 - 0.15]} id={ids.backup} color="#ff9a40" hang={0.04} />
        </>
      )}
    </group>
  );
};

/** Generator room: diesel generator, switch panel, fuel, workbench, tools. */
const GenRoom: React.FC<{p: CoastParams; interior: boolean; exterior: boolean}> = ({p, interior, exterior}) => {
  const {frame, lightLevel} = useScene();
  const B = COAST.gen;
  const run = p.generator ? keyed(p.generator, frame) : 1;
  const shake = run > 0.02 ? Math.sin(frame * 3.7) * 0.006 * run + Math.sin(frame * 5.3) * 0.004 * run : 0;
  const ids = p.ids ?? {};
  const fly = frame * 0.9 * run;
  const ok = useLevelMat(run > 0.5 ? '#40ff60' : '#ff3020', undefined, 1);
  return (
    <group>
      <Annex box={B} farSide={-1} floor={T.flagstone()} interior={interior} exterior={exterior} holes={{north: [{u0: 1.4, u1: 2.2, v0: 1.2, v1: 2.0}]}} />
      <Window position={[B.x0 + 1.8, 1.6, B.z0 - 0.15]} rotY={0} w={0.8} h={0.8} rain={!p.day && (p.storm ?? 0) > 0.2} day={p.day} />
      {exterior && <Block size={[0.16, 1.6, 0.16]} position={[-5.9, B.h + 0.6, -0.4]} material={{map: textures.metal('#2a2622')}} />}
      {interior && (
        <>
          {/* Generator on a concrete plinth. */}
          <Block size={[2.2, 0.18, 1.1]} position={[-5.4, 0.09, -0.4]} material={{map: T.stone('#5a5a54')}} />
          <group position={[-5.4, 0.18 + shake, -0.4]}>
            <Block size={[1.5, 0.75, 0.75]} position={[0, 0.375, 0]} material={{map: textures.metal('#3e5246')}} />
            <Block size={[1.1, 0.28, 0.6]} position={[-0.1, 0.89, 0]} material={{map: textures.metal('#34463c')}} />
            <Block size={[0.3, 0.55, 0.8]} position={[-0.85, 0.42, 0]} material={{map: T.panel()}} />
            <group position={[0.85, 0.42, 0]} rotation={[fly, 0, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.36, 0.36, 0.1, 10]} />
                <primitive object={usePS1Material({map: textures.metal('#5a5a52')})} attach="material" />
              </mesh>
              <Block size={[0.12, 0.6, 0.06]} position={[0.06, 0, 0]} material={{map: textures.metal('#2a2a26')}} />
            </group>
          </group>
          {/* Exhaust pipe to the roof. */}
          <Block size={[0.12, B.h - 1.2, 0.12]} position={[-5.9, 1.2 + (B.h - 1.2) / 2, -0.4]} material={{map: textures.metal('#2a2622')}} />
          {/* Fuel tank and cans. */}
          <mesh position={[-7.35, 1.0, -1.2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.38, 0.38, 1.2, 10]} />
            <primitive object={usePS1Material({map: textures.metal('#6a2a22')})} attach="material" />
          </mesh>
          {[-7.5, -7.1].map((x) => (
            <Block key={x} size={[0.3, 0.42, 0.18]} position={[x, 0.21, 1.6]} material={{map: textures.plastic('#8a2a1e')}} />
          ))}
          {/* Switch panel on the north wall: breakers, gauges, the main lever. */}
          <Block size={[1.3, 1.1, 0.12]} position={[-3.7, 1.45, B.z0 + 0.07]} material={{map: T.panel()}} />
          <Block size={[0.06, 0.26, 0.06]} position={[COAST.lever[0], COAST.lever[1] + (run > 0.5 ? 0.05 : -0.05), B.z0 + 0.16]} rotation={[run > 0.5 ? -0.5 : 0.5, 0, 0]} material={{map: textures.plastic('#b81e14')}} />
          {[-4.15, -3.95].map((x, i) => (
            <mesh key={x} position={[x, 1.72, B.z0 + 0.14]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.08, 0.08, 0.02, 10]} />
              <primitive object={usePS1Material({map: textures.plastic(i ? '#e8e0c8' : '#e0dcc8')})} attach="material" />
            </mesh>
          ))}
          {[-4.15, -3.95].map((x, i) => (
            <Block key={`n${x}`} size={[0.008, 0.07, 0.006]} position={[x, 1.72, B.z0 + 0.16]} rotation={[0, 0, -1.1 + run * (1.6 + i * 0.3) + shake * 20]} material={{color: '#111'}} />
          ))}
          <mesh material={ok} position={[-3.25, 1.78, B.z0 + 0.15]}>
            <boxGeometry args={[0.05, 0.05, 0.03]} />
          </mesh>
          {/* Cables from the panel. */}
          <Block size={[0.05, 0.05, 2.2]} position={[-3.7, 2.35, B.z0 + 1.1]} material={{color: '#111'}} />
          {/* Workbench with tools on a pegboard (south wall). */}
          <Block size={[2.0, 0.08, 0.6]} position={[-4.6, 0.9, B.z1 - 0.32]} material={{map: T.planks('#5a4632')}} />
          {[-5.5, -3.7].map((x) => (
            <Block key={x} size={[0.08, 0.9, 0.5]} position={[x, 0.45, B.z1 - 0.32]} material={{map: T.planks('#3e2e20')}} />
          ))}
          <Block size={[1.8, 0.8, 0.03]} position={[-4.6, 1.55, B.z1 - 0.03]} material={{map: T.planks('#7a6a50')}} />
          {[
            [-5.2, 1.6, 0.04, 0.32],
            [-4.9, 1.55, 0.05, 0.26],
            [-4.55, 1.62, 0.12, 0.05],
            [-4.2, 1.55, 0.04, 0.3],
            [-3.9, 1.6, 0.06, 0.2],
          ].map(([x, y, w, hh], i) => (
            <Block key={`tool${i}`} size={[w, hh, 0.03]} position={[x, y, B.z1 - 0.06]} material={{map: textures.metal('#8a8a84')}} />
          ))}
          <Block size={[0.4, 0.25, 0.3]} position={[-4.0, 1.07, B.z1 - 0.35]} material={{map: textures.metal('#7a2a1a')}} />
          <CagedLamp position={[-4.8, B.h - 0.28, 0.1]} id={ids.gen} color="#ffe0a8" />
          <CagedLamp position={[B.x1 - 0.5, 2.05, B.z1 - 0.12]} id={ids.backup} color="#ff9a40" hang={0.04} />
        </>
      )}
      {void lightLevel}
    </group>
  );
};

// ---------------------------------------------------------------- the lantern

const beamMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {uLevel: {value: 1}, uColor: {value: new THREE.Color('#fff0c8')}},
    vertexShader: `varying float vK; void main(){ vK = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uLevel; uniform vec3 uColor; varying float vK; void main(){ float a = pow(vK, 1.8) * uLevel; gl_FragColor = vec4(uColor * a, a); }`,
  });

const Lantern: React.FC<{p: CoastParams; interiorView: boolean}> = ({p, interiorView}) => {
  const {frame, camera} = useScene();
  const L = COAST.lantern;
  const level = p.lamp ? keyed(p.lamp, frame) : 1;
  const ang = p.beamAngle ? keyed(p.beamAngle, frame) : frame * 0.035;
  const haze = p.beamHaze ?? 0.5;
  const beam = useMemo(beamMaterial, []);
  beam.uniforms.uLevel.value = level * haze * 0.55;
  const coneLen = 70;
  const cone = useMemo(() => {
    const g = new THREE.ConeGeometry(coneLen * Math.tan(0.07), coneLen, 18, 1, true);
    // Apex at the origin, opening along +Y; uv.y = 1 at the apex.
    g.translate(0, -coneLen / 2, 0);
    g.rotateZ(Math.PI / 2);
    return g;
  }, []);
  const lens = useLevelMat('#ffe8b0', undefined, 0.25 + level * 1.1);
  const brass = usePS1Material({map: textures.metal('#8a7440')});
  const iron = usePS1Material({map: textures.metal('#2e3236')});
  const red = usePS1Material({map: textures.metal('#5a1e18')});
  const glass = usePS1Material({map: T.glass(), transparent: true, side: THREE.DoubleSide, depthWrite: false});
  const floor = usePS1Material({map: textures.metal('#3a3a36')});
  // Flash towards the camera when the beam sweeps past it.
  const dx = camera.position[0];
  const dz = camera.position[2];
  const cd = Math.atan2(dz, dx);
  const facing = Math.max(Math.cos(cd + ang), Math.cos(cd + ang + Math.PI));
  const flare = level * (0.35 + 1.6 * Math.pow(Math.max(0, facing), 10));
  const y0 = L.y;
  return (
    <group>
      {/* Gallery deck and railing. */}
      <mesh material={floor} position={[0, y0 - 0.1, 0]}>
        <cylinderGeometry args={[3.0, 2.7, 0.2, 24]} />
      </mesh>
      <Railing pts={Array.from({length: 25}, (_, i) => [2.9 * Math.sin((i / 24) * TAU), 2.9 * Math.cos((i / 24) * TAU)] as [number, number])} y={y0} h={1.0} />
      {/* Lantern: iron base wall, glazing, red dome, vent ball. */}
      <mesh material={iron} position={[0, y0 + 0.45, 0]}>
        <cylinderGeometry args={[L.r, L.r, 0.9, 8, 1, true]} />
      </mesh>
      <mesh material={iron} position={[0, y0 + 0.45, 0]} scale={[0.98, 1, 0.98]}>
        <cylinderGeometry args={[L.r, L.r, 0.9, 8, 1, true]} />
        <primitive object={usePS1Material({map: textures.metal('#3a3e40'), side: THREE.BackSide})} attach="material" />
      </mesh>
      <mesh material={glass} position={[0, y0 + 2.05, 0]} renderOrder={3}>
        <cylinderGeometry args={[L.r, L.r, 2.3, 8, 1, true]} />
      </mesh>
      {Array.from({length: 8}, (_, i) => {
        const a = (i / 8) * TAU + TAU / 16;
        return <Block key={i} size={[0.06, 2.3, 0.06]} position={[L.r * Math.sin(a) * 0.98, y0 + 2.05, L.r * Math.cos(a) * 0.98]} material={{map: textures.metal('#2a2e30')}} />;
      })}
      {[0.9, 2.05, 3.2].map((y) => (
        <mesh key={y} material={iron} position={[0, y0 + y, 0]}>
          <torusGeometry args={[L.r, 0.035, 3, 8]} />
        </mesh>
      ))}
      <mesh material={red} position={[0, y0 + 3.75, 0]}>
        <coneGeometry args={[L.r + 0.25, 1.1, 8]} />
      </mesh>
      <mesh material={red} position={[0, y0 + 4.45, 0]}>
        <sphereGeometry args={[0.22, 6, 4]} />
      </mesh>
      <Block size={[0.03, 1.0, 0.03]} position={[0, y0 + 5.0, 0]} material={{color: '#222'}} />
      {/* Inside: floor, pedestal, the rotating lens. */}
      <mesh material={floor} position={[0, y0 + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[L.r, 8]} />
      </mesh>
      <mesh material={iron} position={[0, y0 + 0.45, 0]}>
        <cylinderGeometry args={[0.22, 0.3, 0.9, 8]} />
      </mesh>
      <group position={[0, L.lensY, 0]} rotation={[0, ang, 0]}>
        <mesh material={lens}>
          <cylinderGeometry args={[0.5, 0.5, 1.05, 12]} />
        </mesh>
        {[-0.4, -0.2, 0, 0.2, 0.4].map((y) => (
          <mesh key={y} material={brass} position={[0, y, 0]}>
            <torusGeometry args={[0.52, 0.025, 3, 12]} />
          </mesh>
        ))}
        <mesh material={brass} position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.3, 0.52, 0.18, 12]} />
        </mesh>
        {/* Bull's-eye panels on the two beam sides. */}
        {[0, Math.PI].map((a) => (
          <mesh key={a} position={[Math.cos(a) * 0.52, 0, -Math.sin(a) * 0.52]} rotation={[0, a + Math.PI / 2, 0]} material={lens}>
            <circleGeometry args={[0.26, 8]} />
          </mesh>
        ))}
      </group>
      {/* Hatch where the spiral stair arrives. */}
      <Block size={[0.9, 0.02, 0.9]} position={[-1.0, y0 + 0.02, 0.55]} material={{color: '#0a0a0a'}} />
      <Railing pts={[[-1.45, 0.1], [-1.45, 1.0], [-0.55, 1.0]]} y={y0} h={0.9} />
      {/* The beam: two cones, opposite. */}
      {level > 0.01 && !interiorView && (
        <group position={[0, L.lensY, 0]} rotation={[0, ang, 0.03]}>
          <mesh geometry={cone} material={beam} renderOrder={7} />
          <mesh geometry={cone} material={beam} rotation={[0, Math.PI, 0]} renderOrder={7} />
        </group>
      )}
      <Glow position={[0, L.lensY, 0]} size={interiorView ? 2.2 : 9} color="#fff0c8" level={interiorView ? level * 0.5 : flare} />
    </group>
  );
};

// ---------------------------------------------------------------- rain

const Rain: React.FC<{density: number; wind: number}> = ({density, wind}) => {
  const {t, camera} = useScene();
  const N = Math.round(1600 * density);
  const m = usePS1Material({transparent: true, additive: true, emissive: 1, flat: true, fog: 0.5, depthWrite: false, side: THREE.DoubleSide});
  m.uniforms.uColor.value.set('#8a98a4');
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(1600 * 18), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(1600 * 12), 2));
    return g;
  }, []);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const arr = p.array as Float32Array;
  const [cx, cy, cz] = camera.position;
  const BX = 22;
  const BY = 14;
  const vy = 14;
  const vx = -3.5 * wind;
  const yaw = Math.atan2(camera.lookAt[0] - cx, camera.lookAt[2] - cz);
  const rx = Math.cos(yaw) * 0.022;
  const rz = -Math.sin(yaw) * 0.022;
  const len = 0.55;
  for (let i = 0; i < 1600; i++) {
    const o = i * 18;
    if (i >= N) {
      arr.fill(0, o, o + 18);
      continue;
    }
    const hx = hash(i * 1.17);
    const hz = hash(i * 2.31);
    const hy = hash(i * 3.73);
    const fall = (t * vy + hy * BY) % BY;
    const x0 = cx + ((((hx * BX + -vx * (fall / vy) - cx) % BX) + BX) % BX) - BX / 2;
    const z0 = cz + ((((hz * BX - cz) % BX) + BX) % BX) - BX / 2;
    const y0 = cy + BY / 2 - fall;
    const x1 = x0 + (vx / vy) * len;
    const y1 = y0 + len;
    const q = [
      [x0 - rx, y0, z0 - rz],
      [x0 + rx, y0, z0 + rz],
      [x1 + rx, y1, z0 + rz],
      [x1 - rx, y1, z0 - rz],
    ];
    const order = [0, 1, 2, 0, 2, 3];
    for (let k = 0; k < 6; k++) {
      arr[o + k * 3] = q[order[k]][0];
      arr[o + k * 3 + 1] = q[order[k]][1];
      arr[o + k * 3 + 2] = q[order[k]][2];
    }
  }
  p.needsUpdate = true;
  geo.computeBoundingSphere();
  return <mesh geometry={geo} material={m} frustumCulled={false} renderOrder={8} />;
};

// ---------------------------------------------------------------- the town

const HOUSES = [
  {x: -64, w: 6.0, d: 6, h: 3.2, c: '#7e7e76', roof: '#3a3634', two: false},
  {x: -56.5, w: 5.5, d: 6, h: 5.4, c: '#566a78', roof: '#2e3034', two: true},
  {x: -49, w: 6.5, d: 7, h: 3.4, c: '#7a4236', roof: '#34302e', two: false},
  {x: -41.5, w: 5.0, d: 6, h: 5.2, c: '#9a8a5e', roof: '#3a3430', two: true},
  // The protagonist's house.
  {x: -31, w: 6.6, d: 7, h: 5.6, c: '#6e7a7e', roof: '#2a2e32', two: true, home: true},
  {x: -22.5, w: 5.4, d: 6, h: 3.3, c: '#5e6e5a', roof: '#363a34', two: false},
  {x: -15, w: 6.2, d: 6, h: 5.0, c: '#8a8a80', roof: '#2e2e30', two: true},
  {x: -7, w: 5.6, d: 6, h: 3.4, c: '#7a5a44', roof: '#3a322c', two: false},
];

const FishHouse: React.FC<{h: (typeof HOUSES)[number]; z: number; lit: (i: number) => number; i: number}> = ({h, z, lit, i}) => {
  const siding = T.siding(h.c);
  const rise = h.w * 0.32;
  const halfW = h.w / 2 + 0.25;
  const slope = Math.hypot(halfW, rise);
  const ang = Math.atan2(rise, halfW);
  const winMat = useLevelMat('#ffc070', undefined, 0.15 + lit(i) * 0.9);
  const gable = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-h.w / 2, 0);
    s.lineTo(h.w / 2, 0);
    s.lineTo(0, rise);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  }, []);
  const sideMat = usePS1Material({map: siding, side: THREE.DoubleSide});
  const roofMat = usePS1Material({map: T.slate(h.roof), repeat: [h.d / 1.2, 2], side: THREE.DoubleSide});
  const wins = h.two ? [[-h.w * 0.25, 1.4], [h.w * 0.25, 1.4], [-h.w * 0.25, 3.9], [h.w * 0.25, 3.9]] : [[-h.w * 0.28, 1.4], [h.w * 0.22, 1.4]];
  return (
    <group position={[h.x, 0, z + h.d / 2]}>
      <Block size={[h.w, h.h, h.d]} position={[0, h.h / 2, 0]} material={{map: siding}} />
      {[1, -1].map((s) => (
        <mesh key={s} geometry={gable} material={sideMat} position={[0, h.h, (s * h.d) / 2 + s * 0.005]} />
      ))}
      {[1, -1].map((s) => (
        <group key={`r${s}`} position={[(s * halfW) / 2, h.h + rise / 2, 0]} rotation={[0, 0, -s * ang]}>
          <mesh material={roofMat} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
            <planeGeometry args={[h.d + 0.5, slope, 2, 2]} />
          </mesh>
        </group>
      ))}
      {/* Street-facing (-Z) windows and door. */}
      {wins.map(([x, y], k) => (
        <group key={k} position={[x, y, -h.d / 2 - 0.02]}>
          <Block size={[0.95, 1.05, 0.06]} position={[0, 0, 0]} material={{map: T.planks('#d0ccc0')}} />
          <mesh material={winMat} position={[0, 0, -0.035]}>
            <planeGeometry args={[0.8, 0.9]} />
          </mesh>
        </group>
      ))}
      <Block size={[1.0, 2.05, 0.08]} position={[h.w * 0.02, 1.02, -h.d / 2 - 0.03]} material={{map: T.planks('#3a2e24')}} />
      <Block size={[1.6, 0.18, 1.2]} position={[h.w * 0.02, 0.09, -h.d / 2 - 0.6]} material={{map: T.planks('#4a4036')}} />
    </group>
  );
};

const hullGeo = (w: number, l: number, hh: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -l / 2);
  s.lineTo(w / 2, -l / 2);
  s.lineTo(w / 2, l * 0.2);
  s.quadraticCurveTo(w / 2, l / 2, 0, l / 2 + 0.6);
  s.quadraticCurveTo(-w / 2, l / 2, -w / 2, l * 0.2);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {depth: hh, bevelEnabled: false, curveSegments: 3});
  g.rotateX(-Math.PI / 2);
  return g;
};

const Boat: React.FC<{position: Vec3; rot: number; color: string; seed: number; storm: number}> = ({position, rot, color, seed, storm}) => {
  const {t} = useScene();
  const geo = useMemo(() => hullGeo(2.4, 6.5, 1.1), []);
  const hull = usePS1Material({map: T.planks(color)});
  const bob = Math.sin(t * 1.3 + seed) * (0.08 + storm * 0.3);
  const roll = Math.sin(t * 1.05 + seed * 2) * (0.03 + storm * 0.12);
  return (
    <group position={[position[0], position[1] + bob, position[2]]} rotation={[Math.sin(t * 0.8 + seed) * 0.03 * (1 + storm), rot, roll]}>
      <mesh geometry={geo} material={hull} position={[0, -0.6, 0]} />
      <Block size={[2.2, 0.06, 5.6]} position={[0, 0.5, -0.2]} material={{map: T.planks('#6a5a44')}} />
      <Block size={[1.5, 1.3, 1.6]} position={[0, 1.15, -1.2]} material={{map: T.siding('#c8c4b4')}} />
      <Block size={[1.7, 0.08, 1.8]} position={[0, 1.84, -1.2]} material={{map: T.slate('#3a3a3a')}} />
      <Block size={[0.08, 4.0, 0.08]} position={[0, 2.5, 0.6]} material={{map: textures.metal('#4a4a44')}} />
      <Block size={[1.6, 0.06, 0.06]} position={[0, 3.6, 0.6]} material={{map: textures.metal('#4a4a44')}} />
    </group>
  );
};

const Pole: React.FC<{x: number; z: number; street?: boolean; id?: string}> = ({x, z, street, id}) => {
  const {lightLevel} = useScene();
  const k = id ? lightLevel(id) : 1;
  const lamp = useLevelMat('#ffb060', id, 1.2);
  return (
    <group position={[x, 0, z]}>
      <Block size={[0.2, 7.5, 0.2]} position={[0, 3.75, 0]} material={{map: T.planks('#3e3428')}} />
      <Block size={[1.6, 0.1, 0.1]} position={[0, 7.0, 0]} material={{map: T.planks('#3e3428')}} />
      {street && (
        <>
          <Block size={[0.08, 0.08, 1.4]} position={[0, 5.4, -0.7]} material={{map: textures.metal('#444')}} />
          <mesh material={lamp} position={[0, 5.3, -1.35]}>
            <boxGeometry args={[0.3, 0.12, 0.45]} />
          </mesh>
          <Glow position={[0, 5.15, -1.35]} size={2.6} color="#ffb060" level={0.6 * k} />
        </>
      )}
    </group>
  );
};

const Town: React.FC<{p: CoastParams; storm: number}> = ({p, storm}) => {
  const {frame, lightLevel} = useScene();
  const [ox, oy, oz] = COAST.town;
  const ids = p.ids ?? {};
  const streetZ = oz + 4;
  const houseZ = oz + 8.5;
  const winLevel = ids.townWin ? lightLevel(ids.townWin) : 0.6;
  const lit = (i: number) => (HOUSES[i].home ? (ids.homeWin ? lightLevel(ids.homeWin) : 1) : hash(i * 7.7) > 0.35 ? winLevel : 0.05);
  const poles = Array.from({length: 7}, (_, i) => -66 + i * 10.5);
  const wire = textures.metal('#111');
  const beachRocks = useMemo(() => Array.from({length: 14}, (_, i) => rockGeo(200 + i)), []);
  const beachMat = usePS1Material({map: T.rock('#5a5a54')});
  return (
    <group>
      <group position={[0, oy, 0]}>
        {/* Land: road, verge, hill behind. */}
        <Panel size={[90, 40]} position={[ox + 5, -0.01, oz + 22]} rotation={[-Math.PI / 2, 0, 0]} tile={[3, 3]} material={{map: T.turf('#34402a')}} />
        <Panel size={[90, 6]} position={[ox + 5, 0.01, streetZ]} rotation={[-Math.PI / 2, 0, 0]} tile={[3, 3]} material={{map: T.flagstone()}} />
        {/* Quay wall down to the water. */}
        <Panel size={[90, 2.4]} position={[ox + 5, -1.2, oz + 0.9]} tile={[1.6, 1.6]} material={{map: T.stone('#4a4c48')}} />
        {HOUSES.map((h, i) => (
          <FishHouse key={i} h={h} z={houseZ} lit={lit} i={i} />
        ))}
        {/* Distant buildings up the hill, and the church. */}
        {Array.from({length: 12}, (_, i) => {
          const x = ox - 40 + i * 8 + hash(i) * 3;
          const z = oz + 30 + hash(i * 2) * 18;
          const hh = 3 + hash(i * 3) * 4;
          return <Block key={`d${i}`} size={[5 + hash(i * 4) * 3, hh, 5]} position={[x, 2 + hash(i * 5) * 4 + hh / 2, z]} material={{map: T.siding(['#6a6a64', '#5a6268', '#6a5a50'][i % 3])}} />;
        })}
        <Block size={[4, 9, 6]} position={[ox + 10, 6.5, oz + 46]} material={{map: T.whitewash()}} />
        <mesh position={[ox + 10, 13.5, oz + 44]}>
          <coneGeometry args={[1.6, 5, 4]} />
          <primitive object={usePS1Material({map: T.slate('#2a2a2e')})} attach="material" />
        </mesh>
        {/* Telephone poles and wires along the road; streetlights on every other one. */}
        {poles.map((x, i) => (
          <Pole key={x} x={x} z={streetZ + 3.2} street={i % 2 === 0} id={i % 2 === 0 ? ids.street : undefined} />
        ))}
        {poles.slice(1).map((x, i) =>
          [-0.7, 0.7].map((dx) => (
            <group key={`w${i}${dx}`}>
              {[0, 1, 2, 3].map((k) => {
                const sag = (u: number) => -0.45 * 4 * u * (1 - u) - Math.sin(frame * 0.2 + i + k) * 0.03 * (p.wind ?? 0);
                const u0 = k / 4;
                const u1 = (k + 1) / 4;
                const xa = poles[i] + dx + 10.5 * u0;
                const xb = poles[i] + dx + 10.5 * u1;
                const ya = 6.95 + sag(u0);
                const yb = 6.95 + sag(u1);
                return <Block key={k} size={[Math.hypot(xb - xa, yb - ya), 0.02, 0.02]} position={[(xa + xb) / 2, (ya + yb) / 2, streetZ + 3.2]} rotation={[0, 0, Math.atan2(yb - ya, xb - xa)]} material={{map: wire}} />;
              })}
            </group>
          )),
        )}
        {/* The pier, out into the bay towards the lighthouse. */}
        <Panel size={[3, 34]} position={[ox + 14, -0.3, oz - 15]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.5, 1.5]} material={{map: T.planks('#5a4c3c')}} />
        {Array.from({length: 12}, (_, i) =>
          [-1.4, 1.4].map((dx) => <Block key={`pp${i}${dx}`} size={[0.22, 2.4, 0.22]} position={[ox + 14 + dx, -1.4, oz - 0.5 - i * 2.9]} material={{map: T.planks('#3a3026')}} />),
        )}
        <Railing pts={[[ox + 15.4, oz], [ox + 15.4, oz - 32]]} y={-0.3} h={0.9} />
        {/* Rocky beach at the west end. */}
        {beachRocks.map((g, i) => (
          <mesh key={`br${i}`} geometry={g} material={beachMat} position={[ox - 34 + hash(i) * 14, -1.4 - hash(i * 2) * 0.6, oz - 1 - hash(i * 3) * 6]} scale={0.8 + hash(i * 4) * 1.4} />
        ))}
      </group>
      {/* Moored boats (on the water). */}
      <Boat position={[ox + 18.6, COAST.seaY + 0.4, oz - 9]} rot={0.05} color="#2e4a5a" seed={1} storm={storm} />
      <Boat position={[ox + 9.4, COAST.seaY + 0.4, oz - 15]} rot={Math.PI - 0.08} color="#7a2e24" seed={2} storm={storm} />
      <Boat position={[ox + 18.8, COAST.seaY + 0.4, oz - 22]} rot={0.12} color="#3e5a3a" seed={3} storm={storm} />
      <Boat position={[ox - 4, COAST.seaY + 0.4, oz - 8]} rot={1.4} color="#5a5a62" seed={4} storm={storm} />
    </group>
  );
};

// ---------------------------------------------------------------- root

export const Coast: React.FC<{params?: CoastParams}> = ({params}) => {
  const p: CoastParams = params ?? {show: []};
  const show = new Set(p.show);
  const storm = p.storm ?? 1;
  const wind = p.wind ?? (p.day ? 0.4 : 1);
  const interior = show.has('interior');
  const exterior = show.has('tower');
  const ids = p.ids ?? {};
  return (
    <group>
      {show.has('sea') && <Sea storm={storm} />}
      {show.has('spray') && <Spray storm={storm} />}
      {show.has('headland') && <Headland wind={wind} wreck={p.wreck} />}
      {(interior || exterior) && (
        <>
          <Tower interior={interior} exterior={exterior} />
          <EntranceDoor knocks={p.knocks} />
          <Living p={p} interior={interior} exterior={exterior} />
          <GenRoom p={p} interior={interior} exterior={exterior} />
          {interior && <CagedLamp position={[-1.9, 2.35, 1.6]} id={ids.tower} color="#ffd8a0" hang={0.05} />}
          {interior && <CagedLamp position={[1.8, 2.3, 1.75]} id={ids.backup} color="#ff9a40" hang={0.04} />}
        </>
      )}
      {(show.has('lantern') || exterior) && <Lantern p={p} interiorView={show.has('lantern') && !exterior} />}
      {show.has('town') && <Town p={p} storm={storm} />}
      {show.has('rain') && (p.rain ?? 0) > 0 && <Rain density={p.rain ?? 0} wind={wind} />}
    </group>
  );
};
