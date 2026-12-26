import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useScene} from '../context';
import {createPS1Material, type PS1Material} from '../ps1/material';
import {makeTexture, texSpeckle, texStain} from '../ps1/textures';
import type {Vec3} from '../types';

/**
 * The thing on the roof (007). A procedural low-poly giant (about 5 m standing)
 * posed entirely in WORLD space: the scene gives pelvis, chest, look target and
 * the four contacts (hands: wrist point on the contact plane, finger direction,
 * palm normal; feet: sole point, toe direction). Elbows and knees are solved by
 * two-bone IK, so a hand or foot is exactly where it is placed: fingers rest on
 * a chimney cap and wrap its edge, boots sit on the roof snow.
 *
 * Contact convention: a hand's palm surface lies on the plane through `p`
 * perpendicular to `n` (n points out of the palm, into the surface it touches),
 * fingers run along `dir` and curl toward `n`. A finger joint placed on an edge
 * folds around it without entering the surface.
 *
 * Opt-in: rendered only by scenes that place it (SnowTown's `extra`).
 */

export interface CHand {
  /** Wrist point on the contact plane. */
  p: Vec3;
  /** Finger direction. */
  dir: Vec3;
  /** Palm normal (out of the palm). */
  n: Vec3;
  /** 0 open .. 1 fist. */
  curl?: number;
  /** Explicit joint angles (radians) for the three finger joints, overrides curl. */
  joints?: [number, number, number];
  /** Finger spread 0..1. */
  spread?: number;
  /** Per-finger extra curl (tapping, twitching): index 0..3. */
  twitch?: [number, number, number, number];
}
export interface CFoot {
  /** Sole point under the ankle. */
  p: Vec3;
  /** Toe direction. */
  dir: Vec3;
  /** Surface normal (default world up). */
  up?: Vec3;
}
export interface CreaturePose {
  pelvis: Vec3;
  /** Point between the shoulders. */
  chest: Vec3;
  /** Direction the chest faces. */
  fwd: Vec3;
  /** Look target (world point) and head roll (radians, + = toward its right shoulder). */
  look: Vec3;
  tilt?: number;
  handL: CHand;
  handR: CHand;
  footL: CFoot;
  footR: CFoot;
  /** Bend hints (directions). */
  elbowL?: Vec3;
  elbowR?: Vec3;
  kneeL?: Vec3;
  kneeR?: Vec3;
  /** Wind sway of the beard and hat 0..1. */
  wind?: number;
}

/** 'ancient' (007 v2): the santa body, paler, deeper eyes, dirtier beard, faded coat, longer finger bones. */
export type CreatureVariant = 'santa' | 'him' | 'ancient';

// ---------------------------------------------------------------- vector helpers

type V = THREE.Vector3;
const v3 = (a: Vec3): V => new THREE.Vector3(a[0], a[1], a[2]);
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

/** Two-bone IK. Stretches the bones evenly if the target is beyond reach (never misses a contact). */
export const solveIK = (a: V, t: V, l1: number, l2: number, hint: V): {mid: V; k: number} => {
  const d0 = a.distanceTo(t);
  const reach = (l1 + l2) * 0.995;
  const k = d0 > reach ? d0 / reach : 1;
  const L1 = l1 * k, L2 = l2 * k;
  const d = Math.max(Math.abs(L1 - L2) + 1e-3, Math.min(d0, (L1 + L2) * 0.9999));
  const dir = t.clone().sub(a).normalize();
  const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  const perp = hint.clone().sub(dir.clone().multiplyScalar(hint.dot(dir)));
  if (perp.lengthSq() < 1e-8) perp.set(0, 0, 1).sub(dir.clone().multiplyScalar(dir.z));
  perp.normalize();
  return {mid: a.clone().add(dir.multiplyScalar(x)).add(perp.multiplyScalar(h)), k};
};

const basisQ = (y: V, xHint: V): THREE.Quaternion => {
  const Y = y.clone().normalize();
  let X = xHint.clone().sub(Y.clone().multiplyScalar(xHint.dot(Y)));
  if (X.lengthSq() < 1e-8) X = new THREE.Vector3(1, 0, 0).sub(Y.clone().multiplyScalar(Y.x));
  X.normalize();
  const Z = new THREE.Vector3().crossVectors(X, Y).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
};

// ---------------------------------------------------------------- textures

const CT = {
  coat: (base: string, key: string) =>
    makeTexture(`cr-coat${key}${base}`, 16, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 32);
      // Folds and wear.
      for (let x = 1; x < 16; x += 3 + Math.floor(r() * 2)) {
        g.fillStyle = `rgba(0,0,0,${0.1 + r() * 0.12})`;
        g.fillRect(x, 0, 1, 32);
      }
      texStain(g, r, 16, 32, 5, '30,16,10');
      g.fillStyle = 'rgba(150,120,100,0.16)';
      for (let i = 0; i < 6; i++) g.fillRect(Math.floor(r() * 14), Math.floor(r() * 30), 2, 2);
      texSpeckle(g, r, 16, 32, 60, 0.18);
    }),
  fur: () =>
    makeTexture('cr-fur', 16, 16, (g, r) => {
      g.fillStyle = '#6e6656';
      g.fillRect(0, 0, 16, 16);
      for (let i = 0; i < 40; i++) {
        const v = 70 + Math.floor(r() * 70);
        g.fillStyle = `rgba(${v},${v - 6},${v - 22},0.6)`;
        g.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 1, 2 + Math.floor(r() * 2));
      }
      texStain(g, r, 16, 16, 3, '70,58,30');
      texSpeckle(g, r, 16, 16, 30, 0.25);
    }),
  boot: () =>
    makeTexture('cr-boot', 16, 16, (g, r) => {
      g.fillStyle = '#1c1816';
      g.fillRect(0, 0, 16, 16);
      for (let i = 0; i < 10; i++) {
        g.fillStyle = `rgba(120,110,100,${0.08 + r() * 0.12})`;
        g.fillRect(Math.floor(r() * 15), Math.floor(r() * 15), 2, 1);
      }
      texSpeckle(g, r, 16, 16, 30, 0.2);
    }),
  skin: (base: string, key: string) =>
    makeTexture(`cr-skin${key}${base}`, 16, 16, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 16);
      for (let y = 2; y < 16; y += 4) {
        g.fillStyle = `rgba(60,50,46,${0.1 + r() * 0.08})`;
        g.fillRect(0, y, 16, 1);
      }
      texStain(g, r, 16, 16, 3, '70,64,70');
      texSpeckle(g, r, 16, 16, 30, 0.12);
    }),
  nail: () =>
    makeTexture('cr-nail', 8, 8, (g, r) => {
      g.fillStyle = '#8a8070';
      g.fillRect(0, 0, 8, 8);
      g.fillStyle = '#4a4238';
      g.fillRect(0, 5, 8, 3);
      texSpeckle(g, r, 8, 8, 10, 0.3);
    }),
  beard: (base: string, key: string) =>
    makeTexture(`cr-beard${key}${base}`, 16, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 32);
      for (let x = 0; x < 16; x++) {
        const v = r();
        g.fillStyle = v < 0.5 ? `rgba(40,36,30,${0.12 + r() * 0.2})` : `rgba(255,250,230,${0.08 + r() * 0.14})`;
        g.fillRect(x, 0, 1, 32);
      }
      texStain(g, r, 16, 32, 4, '80,66,40');
      // Ragged, darker tips.
      g.fillStyle = 'rgba(30,26,20,0.25)';
      g.fillRect(0, 26, 16, 6);
    }),
  /** Face on an 8x6 sphere, front at u = 0.75: pale, nearly featureless, sunken eyes (not glowing), slight asymmetry. */
  face: (skin: string, variant: CreatureVariant, hair: string) =>
    makeTexture(`cr-face${variant}${skin}${hair}`, 64, 32, (g, r) => {
      g.fillStyle = skin;
      g.fillRect(0, 0, 64, 32);
      texStain(g, r, 64, 32, 10, '60,56,62');
      texSpeckle(g, r, 64, 32, 160, 0.12);
      const cx = 48; // u = 0.75
      // Sunken sockets: soft, deep, lopsided.
      const sock = (x: number, y: number, rx: number, ry: number, k: number) => {
        const gr = g.createRadialGradient(x, y, 0, x, y, rx);
        gr.addColorStop(0, `rgba(8,6,6,${k})`);
        gr.addColorStop(0.55, `rgba(20,16,18,${k * 0.75})`);
        gr.addColorStop(1, 'rgba(40,34,36,0)');
        g.save();
        g.translate(x, y);
        g.scale(1, ry / rx);
        g.translate(-x, -y);
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x, y, rx, 0, Math.PI * 2);
        g.fill();
        g.restore();
      };
      if (variant === 'ancient') {
        // Deeper, wider, lopsided hollows; the brow and cheekbones stand out.
        sock(cx - 4.8, 14.6, 4.6, 3.4, 1.0);
        sock(cx + 4.5, 15.6, 4.1, 3.1, 1.0);
        sock(cx - 4.8, 14.8, 2.0, 1.4, 1.0);
        sock(cx + 4.5, 15.8, 1.8, 1.3, 1.0);
        g.fillStyle = 'rgba(255,250,236,0.12)';
        g.fillRect(cx - 9, 10, 18, 1);
        g.fillRect(cx - 9, 18, 4, 1);
        g.fillRect(cx + 5, 19, 4, 1);
      }
      if (variant === 'santa' || variant === 'ancient') {
        if (variant === 'santa') {
          sock(cx - 4.6, 14.2, 3.6, 2.6, 0.95);
          sock(cx + 4.2, 15.0, 3.2, 2.4, 0.92);
        }
        // Long nose shadow, hollow cheeks.
        g.fillStyle = 'rgba(40,34,36,0.22)';
        g.fillRect(cx - 1, 15, 1, 6);
        g.fillStyle = 'rgba(30,26,28,0.16)';
        g.fillRect(cx - 9, 19, 4, 5);
        g.fillRect(cx + 5, 19, 4, 5);
        // Thin wisps of dirty white hair at the sides and back.
        g.fillStyle = hair;
        for (let x = 0; x < 64; x++) {
          if (Math.abs(x - cx) < 10) continue;
          const len = 6 + Math.floor(r() * 10);
          g.globalAlpha = 0.65;
          g.fillRect(x, 6, 1, len);
        }
        g.globalAlpha = 1;
      } else {
        // His face, wrong: dark hair, his stubble, eyes darkened and set too deep.
        g.fillStyle = hair;
        g.fillRect(0, 0, 64, 7);
        for (let x = 0; x < 64; x++) if (Math.abs(x - cx) > 9) g.fillRect(x, 7, 1, 4 + Math.floor(r() * 4));
        sock(cx - 4.2, 14.5, 2.8, 2.0, 0.85);
        sock(cx + 4.0, 14.8, 2.7, 2.0, 0.85);
        g.fillStyle = 'rgba(30,22,18,0.35)';
        for (let i = 0; i < 70; i++) g.fillRect(cx - 9 + Math.floor(r() * 18), 21 + Math.floor(r() * 7), 1, 1);
        g.fillStyle = 'rgba(40,20,20,0.6)';
        g.fillRect(cx - 3, 24, 6, 1);
      }
    }),
};

// ---------------------------------------------------------------- geometry cache

const frustumCache = new Map<string, THREE.BufferGeometry>();
/** Unit frustum: radius 1 at y=0, `ratio` at y=1, `sides` facets. */
const frustum = (ratio: number, sides = 6) => {
  const k = `${Math.round(ratio * 20) / 20}_${sides}`;
  let g = frustumCache.get(k);
  if (!g) {
    g = new THREE.CylinderGeometry(Math.round(ratio * 20) / 20, 1, 1, sides, 1, false);
    g.translate(0, 0.5, 0);
    frustumCache.set(k, g);
  }
  return g;
};
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const quadGeo = (() => {
  // Tapered strip: width 1 at y=0 -> 0.55 at y=-1 (hangs down its local -Y).
  const g = new THREE.BufferGeometry();
  const p = [-0.5, 0, 0, 0.5, 0, 0, 0.275, -1, 0, -0.5, 0, 0, 0.275, -1, 0, -0.275, -1, 0];
  const uv = [0, 1, 1, 1, 0.78, 0, 0, 1, 0.78, 0, 0.22, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  return g;
})();
const headGeo = (() => {
  const g = new THREE.SphereGeometry(0.5, 8, 6);
  return g;
})();
const blobGeo = (() => {
  const g = new THREE.PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  return g;
})();

// ---------------------------------------------------------------- pieces

/** Palm length and finger lengths (scale 1). A finger's first joint sits PALM + 0.42 * length past the wrist. */
export const PALM = 0.26;
export const FINGERS = [0.56, 0.66, 0.62, 0.5];
/** Distance from the wrist to the middle finger's second joint: put this on an edge to fold the fingers over it. */
export const gripReach = (s = 1) => (PALM + FINGERS[1] * 0.42) * s;

type Mats = Record<'coat' | 'fur' | 'boot' | 'skin' | 'nail' | 'beard' | 'face' | 'hair' | 'belt' | 'buckle' | 'blob' | 'pants', PS1Material>;

const useMats = (variant: CreatureVariant): Mats => {
  const {shared} = useScene();
  return useMemo(() => {
    const m = (o: Parameters<typeof createPS1Material>[1]) => createPS1Material(shared, o);
    const him = variant === 'him';
    const anc = variant === 'ancient';
    const skin = him ? '#98847a' : anc ? '#a6a094' : '#8c877e';
    const beardC = anc ? '#8e887a' : '#6e685c';
    const hair = him ? '#22180f' : anc ? '#8a8474' : '#847c6c';
    const glow = makeTexture('cr-blob', 16, 16, (g) => {
      const gr = g.createRadialGradient(8, 8, 0, 8, 8, 8);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 16, 16);
    }, false);
    return {
      coat: m({map: CT.coat(him ? '#5e1814' : anc ? '#4a1816' : '#3a1211', 'c')}),
      pants: m({map: CT.coat(him ? '#481410' : anc ? '#30120f' : '#2c0f0e', 'p')}),
      fur: m({map: CT.fur()}),
      boot: m({map: CT.boot()}),
      skin: m({map: CT.skin(skin, variant)}),
      nail: m({map: CT.nail()}),
      beard: m({map: CT.beard(beardC, variant), side: THREE.DoubleSide}),
      hair: m({map: CT.beard(hair, `h${variant}`), side: THREE.DoubleSide}),
      face: m({map: CT.face(skin, variant, hair)}),
      belt: m({color: '#16120f'}),
      buckle: m({color: '#6a5e44'}),
      blob: m({map: glow, color: '#000000', transparent: true, opacity: 0.55, depthWrite: false, layer: -4}),
    } as Mats;
  }, [shared, variant]);
};

/** Frustum between two points (radius r0 at a, r1 at b), elliptical with zScale, x axis toward `side`. */
const Limb: React.FC<{a: V; b: V; r0: number; r1: number; m: THREE.Material; side?: V; zs?: number; sides?: number}> = ({a, b, r0, r1, m, side, zs = 1, sides = 6}) => {
  const d = b.clone().sub(a);
  const len = d.length();
  if (len < 1e-5) return null;
  const q = basisQ(d, side ?? new THREE.Vector3(1, 0, 0.3));
  return <mesh geometry={frustum(r1 / r0, sides)} material={m} position={a.toArray()} quaternion={q} scale={[r0, len, r0 * zs]} />;
};

/** Box from a along y, with size [w, len, t], x toward side. */
const Bar: React.FC<{a: V; y: V; len: number; w: number; t: number; side: V; m: THREE.Material; off?: V}> = ({a, y, len, w, t, side, m, off}) => {
  const q = basisQ(y, side);
  const c = a.clone().add(y.clone().normalize().multiplyScalar(len / 2));
  if (off) c.add(off);
  return <mesh geometry={boxGeo} material={m} position={c.toArray()} quaternion={q} scale={[w, len, t]} />;
};

/** A long skeletal hand (palm + four three-joint fingers + thumb) on its contact plane. */
export const CreatureHand: React.FC<{h: CHand; side: -1 | 1; s: number; mats: Pick<Mats, 'skin' | 'nail'>; key?: string; long?: boolean}> = ({h, side, s, mats, long}) => {
  const p = v3(h.p), dir = v3(h.dir).normalize();
  const n = v3(h.n).sub(dir.clone().multiplyScalar(v3(h.n).dot(dir))).normalize();
  const lat = new THREE.Vector3().crossVectors(dir, n).normalize(); // thumb side: right hand +lat, left hand -lat
  const thumbSide = side > 0 ? 1 : -1;
  const palmL = PALM * s, palmW = 0.17 * s, th = 0.04 * s;
  const out: React.ReactNode[] = [];
  // Palm (sits on the back side of the contact plane).
  out.push(<Bar key="palm" a={p} y={dir} len={palmL} w={palmW} t={th} side={lat} m={mats.skin} off={n.clone().multiplyScalar(-th / 2)} />);
  const lens = FINGERS;
  const sp = h.spread ?? 0.3;
  const curl = h.curl ?? 0.35;
  const base = h.joints ?? [curl * 0.45, curl * 1.5, curl * 1.15];
  for (let i = 0; i < 4; i++) {
    const L = lens[i] * s;
    const segs = long ? [L * 0.42, L * 0.33 * 1.45, L * 0.25 * 1.25] : [L * 0.42, L * 0.33, L * 0.25];
    const off = (i - 1.5) * 0.048 * s * (1 + sp * 0.6);
    const fan = (i - 1.5) * 0.09 * sp;
    let d = dir.clone().add(lat.clone().multiplyScalar(fan)).normalize();
    let nn = n.clone();
    let j = p.clone().add(dir.clone().multiplyScalar(palmL)).add(lat.clone().multiplyScalar(off));
    let ang = 0;
    const tw = h.twitch?.[i] ?? 0;
    for (let k = 0; k < 3; k++) {
      ang = base[k] + (k === 0 ? tw * 0.6 : tw * 0.4);
      // Rotate d toward nn by ang (about the finger's lateral axis).
      const c = Math.cos(ang), si = Math.sin(ang);
      const d2 = d.clone().multiplyScalar(c).add(nn.clone().multiplyScalar(si)).normalize();
      const n2 = nn.clone().multiplyScalar(c).sub(d.clone().multiplyScalar(si)).normalize();
      d = d2;
      nn = n2;
      const r = (0.018 - k * 0.0025) * s * (long ? 0.82 : 1);
      const a = j.clone().add(nn.clone().multiplyScalar(-r));
      const b = a.clone().add(d.clone().multiplyScalar(segs[k]));
      out.push(<Limb key={`f${i}${k}`} a={a} b={b} r0={r} r1={r * 0.85} m={k === 2 ? mats.nail : mats.skin} side={lat} sides={5} />);
      // Knuckle.
      if (k < 2) out.push(<mesh key={`k${i}${k}`} geometry={boxGeo} material={mats.skin} position={b.toArray()} quaternion={basisQ(d, lat)} scale={[r * 2.3, r * 2.0, r * 2.3]} />);
      j = j.clone().add(d.clone().multiplyScalar(segs[k]));
    }
  }
  // Thumb.
  {
    const curlT = (h.joints ? h.joints[1] * 0.6 : curl * 1.0) as number;
    let d = dir.clone().multiplyScalar(0.55).add(lat.clone().multiplyScalar(thumbSide * 0.75)).add(n.clone().multiplyScalar(0.25)).normalize();
    let j = p.clone().add(dir.clone().multiplyScalar(palmL * 0.25)).add(lat.clone().multiplyScalar(thumbSide * palmW * 0.45));
    const nn0 = n.clone();
    for (let k = 0; k < 2; k++) {
      const c = Math.cos(curlT * 0.6), si = Math.sin(curlT * 0.6);
      d = d.clone().multiplyScalar(c).add(nn0.clone().multiplyScalar(si)).normalize();
      const L = (k === 0 ? 0.17 : 0.14) * s;
      const r = 0.022 * s;
      const a = j.clone().add(n.clone().multiplyScalar(-r));
      out.push(<Limb key={`t${k}`} a={a} b={a.clone().add(d.clone().multiplyScalar(L))} r0={r} r1={r * 0.8} m={k === 1 ? mats.nail : mats.skin} side={lat} sides={5} />);
      j = j.clone().add(d.clone().multiplyScalar(L));
    }
  }
  return <group>{out}</group>;
};

/** First-person arm: sleeve from elbow to wrist, fur cuff, the long hand. */
export const CreatureArm: React.FC<{elbow: Vec3; hand: CHand; side: -1 | 1; variant?: CreatureVariant; scale?: number}> = ({elbow, hand, side, variant = 'him', scale = 0.62}) => {
  const mats = useMats(variant);
  const e = v3(elbow), w = v3(hand.p);
  const s = scale;
  const fd = w.clone().sub(e).normalize();
  const cuffA = w.clone().sub(fd.clone().multiplyScalar(0.2 * s));
  const n = v3(hand.n);
  return (
    <group>
      <Limb a={e.clone().sub(fd.clone().multiplyScalar(0.6 * s))} b={cuffA} r0={0.11 * s} r1={0.085 * s} m={mats.coat} side={n} sides={7} />
      <Limb a={cuffA} b={w.clone().add(fd.clone().multiplyScalar(0.03 * s))} r0={0.12 * s} r1={0.112 * s} m={mats.fur} side={n} sides={7} />
      <Limb a={w.clone().sub(fd.clone().multiplyScalar(0.05 * s))} b={w.clone().add(v3(hand.dir).normalize().multiplyScalar(0.05 * s))} r0={0.045 * s} r1={0.05 * s} m={mats.skin} side={n} sides={5} />
      <CreatureHand h={hand} side={side} s={s} mats={mats} />
    </group>
  );
};

// ---------------------------------------------------------------- the body

const DIM = {
  shoulder: 0.36,
  hip: 0.16,
  upperArm: 1.18,
  forearm: 1.12,
  thigh: 1.28,
  shin: 1.32,
  ankle: 0.13,
  neck: 0.3,
  headH: 0.5,
};

export const Creature: React.FC<{pose: CreaturePose; variant?: CreatureVariant; scale?: number; t?: number; noHat?: boolean; blobs?: boolean; noHead?: boolean}> = ({pose, variant = 'santa', scale = 1, t = 0, noHat, blobs = true, noHead}) => {
  const mats = useMats(variant);
  // Opt-in (showcase): environment param `creatureGlow` gives the creature glowing eyes.
  const glowColor = (useScene().spec.environment.params as {creatureGlow?: string} | undefined)?.creatureGlow;
  const glowMats = useMemo(() => (glowColor ? {core: new THREE.MeshBasicMaterial({color: glowColor, fog: false, toneMapped: false}), halo: new THREE.MeshBasicMaterial({color: glowColor, fog: false, toneMapped: false, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false})} : null), [glowColor]);
  const s = scale;
  const him = variant === 'him';
  const pel = v3(pose.pelvis), che = v3(pose.chest);
  const spine = che.clone().sub(pel).normalize();
  const fwd0 = v3(pose.fwd);
  const fwd = fwd0.clone().sub(spine.clone().multiplyScalar(fwd0.dot(spine))).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, spine).normalize();
  const wind = pose.wind ?? 0.4;
  const sway = (k: number) => Math.sin(t * 1.3 + k * 1.7) * 0.12 * wind + Math.sin(t * 2.9 + k) * 0.05 * wind;
  const out: React.ReactNode[] = [];
  let key = 0;
  const K = () => `c${key++}`;

  // ---- torso (emaciated: narrow waist, bony shoulders), belt, collar, front trim.
  const waistA = pel.clone().add(spine.clone().multiplyScalar(0.05 * s));
  out.push(<Limb key={K()} a={waistA} b={che.clone().add(spine.clone().multiplyScalar(0.06 * s))} r0={0.25 * s} r1={0.36 * s} zs={0.62} m={mats.coat} side={right} sides={7} />);
  out.push(<Limb key={K()} a={pel.clone().add(spine.clone().multiplyScalar(0.08 * s))} b={pel.clone().add(spine.clone().multiplyScalar(0.21 * s))} r0={0.262 * s} r1={0.27 * s} zs={0.66} m={mats.belt} side={right} sides={7} />);
  out.push(<Bar key={K()} a={pel.clone().add(spine.clone().multiplyScalar(0.095 * s))} y={spine} len={0.1 * s} w={0.12 * s} t={0.03 * s} side={right} m={mats.buckle} off={fwd.clone().multiplyScalar(0.175 * s)} />);
  out.push(<Bar key={K()} a={waistA.clone().add(spine.clone().multiplyScalar(0.16 * s))} y={spine} len={che.distanceTo(waistA) - 0.1 * s} w={0.1 * s} t={0.04 * s} side={right} m={mats.fur} off={fwd.clone().multiplyScalar(0.2 * s)} />);
  out.push(<Limb key={K()} a={che.clone().sub(spine.clone().multiplyScalar(0.02 * s))} b={che.clone().add(spine.clone().multiplyScalar(0.14 * s))} r0={0.3 * s} r1={0.2 * s} zs={0.7} m={mats.fur} side={right} sides={7} />);

  // ---- coat skirt: hangs between the thighs and gravity.
  const hipL = pel.clone().add(right.clone().multiplyScalar(-DIM.hip * s));
  const hipR = pel.clone().add(right.clone().multiplyScalar(DIM.hip * s));
  const ankle = (f: CFoot) => v3(f.p).add((f.up ? v3(f.up) : UP.clone()).normalize().multiplyScalar(DIM.ankle * s));
  const kneeHint = (h: V | undefined, sd: number) => h ?? fwd.clone().add(right.clone().multiplyScalar(sd * 0.5));
  const legL = solveIK(hipL, ankle(pose.footL), DIM.thigh * s, DIM.shin * s, kneeHint(pose.kneeL ? v3(pose.kneeL) : undefined, -1));
  const legR = solveIK(hipR, ankle(pose.footR), DIM.thigh * s, DIM.shin * s, kneeHint(pose.kneeR ? v3(pose.kneeR) : undefined, 1));
  const kneeMid = legL.mid.clone().add(legR.mid).multiplyScalar(0.5);
  const skirtDir = kneeMid.clone().sub(pel).normalize().multiplyScalar(0.55).add(DOWN.clone().multiplyScalar(0.45)).normalize();
  const skirtEnd = pel.clone().add(skirtDir.clone().multiplyScalar(0.95 * s));
  out.push(<Limb key={K()} a={pel.clone().add(spine.clone().multiplyScalar(0.1 * s))} b={skirtEnd} r0={0.27 * s} r1={0.4 * s} zs={0.78} m={mats.coat} side={right} sides={7} />);
  out.push(<Limb key={K()} a={skirtEnd.clone().sub(skirtDir.clone().multiplyScalar(0.06 * s))} b={skirtEnd.clone().add(skirtDir.clone().multiplyScalar(0.1 * s))} r0={0.41 * s} r1={0.42 * s} zs={0.79} m={mats.fur} side={right} sides={7} />);

  // ---- legs: thin trousers into worn black boots.
  for (const [leg, hip, foot] of [[legL, hipL, pose.footL], [legR, hipR, pose.footR]] as const) {
    const an = ankle(foot);
    out.push(<Limb key={K()} a={hip} b={leg.mid} r0={0.12 * s} r1={0.085 * s} m={mats.pants} side={right} />);
    out.push(<mesh key={K()} geometry={boxGeo} material={mats.pants} position={leg.mid.toArray()} quaternion={basisQ(leg.mid.clone().sub(hip), right)} scale={[0.17 * s, 0.17 * s, 0.17 * s]} />);
    const shinD = an.clone().sub(leg.mid);
    const bootTop = leg.mid.clone().add(shinD.clone().multiplyScalar(0.42));
    out.push(<Limb key={K()} a={leg.mid} b={bootTop} r0={0.08 * s} r1={0.075 * s} m={mats.pants} side={right} />);
    out.push(<Limb key={K()} a={bootTop.clone().sub(shinD.clone().normalize().multiplyScalar(0.05 * s))} b={bootTop.clone().add(shinD.clone().normalize().multiplyScalar(0.06 * s))} r0={0.115 * s} r1={0.112 * s} m={mats.fur} side={right} />);
    out.push(<Limb key={K()} a={bootTop} b={an} r0={0.1 * s} r1={0.09 * s} m={mats.boot} side={right} />);
    // Boot foot: sole on the contact plane.
    const up = (foot.up ? v3(foot.up) : UP.clone()).normalize();
    const fd = v3(foot.dir).sub(up.clone().multiplyScalar(v3(foot.dir).dot(up))).normalize();
    const sole = v3(foot.p);
    const heel = sole.clone().sub(fd.clone().multiplyScalar(0.1 * s));
    const q = basisQ(fd, new THREE.Vector3().crossVectors(fd, up));
    const c = heel.clone().add(fd.clone().multiplyScalar(0.3 * s)).add(up.clone().multiplyScalar(0.085 * s));
    out.push(<mesh key={K()} geometry={boxGeo} material={mats.boot} position={c.toArray()} quaternion={q} scale={[0.17 * s, 0.6 * s, 0.17 * s]} />);
    if (blobs) out.push(<mesh key={K()} geometry={blobGeo} material={mats.blob} position={sole.clone().add(fd.clone().multiplyScalar(0.18 * s)).add(up.clone().multiplyScalar(0.012)).toArray()} quaternion={new THREE.Quaternion().setFromUnitVectors(UP, up)} scale={[0.55 * s, 1, 0.9 * s]} />);
  }

  // ---- arms.
  const shL = che.clone().add(right.clone().multiplyScalar(-DIM.shoulder * s)).sub(spine.clone().multiplyScalar(0.07 * s));
  const shR = che.clone().add(right.clone().multiplyScalar(DIM.shoulder * s)).sub(spine.clone().multiplyScalar(0.07 * s));
  for (const [sh, hand, hint, sd] of [[shL, pose.handL, pose.elbowL, -1], [shR, pose.handR, pose.elbowR, 1]] as const) {
    const w = v3(hand.p);
    const hd = v3(hand.dir).normalize();
    // The wrist joint sits a little behind the palm, off the contact plane.
    const wrist = w.clone().sub(hd.clone().multiplyScalar(0.06 * s)).sub(v3(hand.n).normalize().multiplyScalar(0.05 * s));
    const el = solveIK(sh, wrist, DIM.upperArm * s, DIM.forearm * s, hint ? v3(hint) : fwd.clone().multiplyScalar(-0.6).add(right.clone().multiplyScalar(sd)).add(DOWN.clone().multiplyScalar(0.3)));
    out.push(<mesh key={K()} geometry={boxGeo} material={mats.coat} position={sh.toArray()} quaternion={basisQ(spine, right)} scale={[0.25 * s, 0.22 * s, 0.24 * s]} />);
    out.push(<Limb key={K()} a={sh} b={el.mid} r0={0.105 * s} r1={0.08 * s} m={mats.coat} side={right} />);
    out.push(<mesh key={K()} geometry={boxGeo} material={mats.coat} position={el.mid.toArray()} quaternion={basisQ(el.mid.clone().sub(sh), right)} scale={[0.15 * s, 0.15 * s, 0.15 * s]} />);
    const fd = wrist.clone().sub(el.mid).normalize();
    const cuffA = wrist.clone().sub(fd.clone().multiplyScalar(0.2 * s));
    out.push(<Limb key={K()} a={el.mid} b={cuffA} r0={0.08 * s} r1={0.07 * s} m={mats.coat} side={right} />);
    out.push(<Limb key={K()} a={cuffA} b={wrist.clone().add(fd.clone().multiplyScalar(0.02 * s))} r0={(variant === 'ancient' ? 0.084 : 0.11) * s} r1={(variant === 'ancient' ? 0.078 : 0.1) * s} m={mats.fur} side={right} />);
    out.push(<Limb key={K()} a={wrist} b={w.clone().sub(v3(hand.n).normalize().multiplyScalar(0.02 * s))} r0={0.045 * s} r1={0.05 * s} m={mats.skin} side={right} sides={5} />);
    out.push(<CreatureHand key={K()} h={hand} side={sd as -1 | 1} s={s} mats={mats} long={variant === 'ancient'} />);
  }

  // ---- neck and head.
  const headFrom = out.length;
  const look = v3(pose.look);
  const neckA = che.clone().add(spine.clone().multiplyScalar(0.08 * s));
  const toLook = look.clone().sub(neckA).normalize();
  const neckDir = spine.clone().multiplyScalar(0.55).add(toLook.clone().multiplyScalar(0.25)).add(UP.clone().multiplyScalar(0.35)).normalize();
  const headBase = neckA.clone().add(neckDir.clone().multiplyScalar(DIM.neck * s));
  out.push(<Limb key={K()} a={neckA} b={headBase} r0={0.07 * s} r1={0.06 * s} m={mats.skin} side={right} sides={5} />);
  // Head frame: faces the look target; up between world up and the neck; rolled by tilt.
  let hf = look.clone().sub(headBase).normalize();
  let hu = neckDir.clone().multiplyScalar(0.35).add(UP.clone().multiplyScalar(0.65));
  hu = hu.sub(hf.clone().multiplyScalar(hu.dot(hf))).normalize();
  if (pose.tilt) hu.applyAxisAngle(hf, -pose.tilt);
  hf = hf.normalize();
  const hr = new THREE.Vector3().crossVectors(hf, hu).normalize(); // its right
  const hz = hf.clone().negate();
  const hq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(hr, hu, hz));
  const HH = DIM.headH * s;
  const headC = headBase.clone().add(hu.clone().multiplyScalar(HH * 0.48)).add(hf.clone().multiplyScalar(0.02 * s));
  out.push(<mesh key={K()} geometry={headGeo} material={mats.face} position={headC.toArray()} quaternion={hq} scale={[0.36 * s * (him ? 1.1 : 1), HH * 1.02, 0.42 * s]} />);
  // A brow ridge that throws the sockets into shadow.
  out.push(<mesh key={K()} geometry={boxGeo} material={mats.face} position={headC.clone().add(hu.clone().multiplyScalar(HH * 0.16)).add(hf.clone().multiplyScalar(0.165 * s)).toArray()} quaternion={hq} scale={[0.27 * s, 0.045 * s, 0.07 * s]} />);
  // Nose: long, narrow.
  out.push(<mesh key={K()} geometry={boxGeo} material={mats.face} position={headC.clone().add(hu.clone().multiplyScalar(HH * 0.02)).add(hf.clone().multiplyScalar(0.2 * s)).toArray()} quaternion={hq} scale={[0.04 * s, 0.13 * s, 0.05 * s]} />);

  if (glowMats) {
    for (const sd of [-1, 1]) {
      const p = headC.clone().add(hu.clone().multiplyScalar(HH * 0.06)).add(hf.clone().multiplyScalar(0.2 * s)).add(hr.clone().multiplyScalar(sd * 0.085 * s));
      out.push(<mesh key={K()} geometry={boxGeo} material={glowMats.core} position={p.toArray()} quaternion={hq} scale={[0.07 * s, 0.03 * s, 0.02 * s]} />);
      out.push(<mesh key={K()} geometry={boxGeo} material={glowMats.halo} position={p.clone().add(hf.clone().multiplyScalar(0.005 * s)).toArray()} quaternion={hq} scale={[0.14 * s, 0.075 * s, 0.01 * s]} />);
    }
  }
  // Beard: long, matted strands hanging from the jaw toward the ground.
  const chin = headC.clone().sub(hu.clone().multiplyScalar(HH * 0.2)).add(hf.clone().multiplyScalar(0.13 * s));
  const strands = him ? 0 : 15;
  for (let i = 0; i < strands; i++) {
    const u = i / (strands - 1) - 0.5;
    const root = chin.clone().add(hr.clone().multiplyScalar(u * 0.34 * s)).add(hu.clone().multiplyScalar(Math.abs(u) * 0.14 * s)).sub(hf.clone().multiplyScalar(Math.abs(u) * 0.08 * s));
    const back = i % 2 ? 0.035 * s : 0;
    root.sub(hf.clone().multiplyScalar(back));
    const len1 = (0.36 + 0.14 * Math.abs(Math.cos(i * 2.3))) * s;
    const len2 = (0.3 + 0.32 * Math.abs(Math.sin(i * 1.7 + 1))) * s * (Math.abs(u) < 0.3 ? 1.15 : 0.75);
    const d1 = DOWN.clone().multiplyScalar(0.75).add(hu.clone().multiplyScalar(-0.35)).add(hf.clone().multiplyScalar(0.12)).add(hr.clone().multiplyScalar(u * 0.25 + sway(i))).normalize();
    const d2 = DOWN.clone().multiplyScalar(0.95).add(hr.clone().multiplyScalar(u * 0.15 + sway(i + 3) * 1.6)).add(hf.clone().multiplyScalar(0.05)).normalize();
    const mid = root.clone().add(d1.clone().multiplyScalar(len1));
    const w = (0.085 - Math.abs(u) * 0.03) * s;
    for (const [a, d, L, ww] of [[root, d1, len1, w], [mid, d2, len2, w * 0.6]] as const) {
      const yAx = d.clone().negate();
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(hr, yAx, new THREE.Vector3().crossVectors(hr, yAx).normalize()));
      out.push(<mesh key={K()} geometry={quadGeo} material={mats.beard} position={a.toArray()} quaternion={q} scale={[ww, L, 1]} />);
    }
  }
  if (!him) {
    // Moustache over the mouth: the face has no mouth to see.
    out.push(<mesh key={K()} geometry={boxGeo} material={mats.beard} position={headC.clone().sub(hu.clone().multiplyScalar(HH * 0.1)).add(hf.clone().multiplyScalar(0.18 * s)).toArray()} quaternion={hq} scale={[0.22 * s, 0.07 * s, 0.05 * s]} />);
    out.push(<mesh key={K()} geometry={boxGeo} material={mats.beard} position={headC.clone().sub(hu.clone().multiplyScalar(HH * 0.24)).add(hf.clone().multiplyScalar(0.12 * s)).toArray()} quaternion={hq} scale={[0.3 * s, 0.16 * s, 0.14 * s]} />);
  }

  // Hat: a long, faded stocking cap that droops behind and swings.
  if (!noHat && !him) {
    const top = headC.clone().add(hu.clone().multiplyScalar(HH * 0.36));
    out.push(<Limb key={K()} a={top.clone().sub(hu.clone().multiplyScalar(0.06 * s))} b={top.clone().add(hu.clone().multiplyScalar(0.06 * s))} r0={0.205 * s} r1={0.2 * s} zs={1.12} m={mats.fur} side={hr} sides={7} />);
    const c1 = top.clone().add(hu.clone().multiplyScalar(0.3 * s)).sub(hf.clone().multiplyScalar(0.12 * s));
    out.push(<Limb key={K()} a={top.clone().add(hu.clone().multiplyScalar(0.05 * s))} b={c1} r0={0.19 * s} r1={0.11 * s} zs={1.1} m={mats.coat} side={hr} sides={6} />);
    const droop = DOWN.clone().multiplyScalar(0.7).sub(hf.clone().multiplyScalar(0.6)).add(hr.clone().multiplyScalar(sway(9) * 2)).normalize();
    const c2 = c1.clone().add(droop.clone().multiplyScalar(0.42 * s));
    out.push(<Limb key={K()} a={c1} b={c2} r0={0.11 * s} r1={0.05 * s} m={mats.coat} side={hr} sides={5} />);
    out.push(<mesh key={K()} geometry={boxGeo} material={mats.fur} position={c2.toArray()} quaternion={hq} scale={[0.11 * s, 0.11 * s, 0.11 * s]} />);
    // Thin hair under the cap, at the back.
    for (let i = 0; i < 5; i++) {
      const u = i / 4 - 0.5;
      const root = headC.clone().add(hu.clone().multiplyScalar(HH * 0.15)).sub(hf.clone().multiplyScalar(0.15 * s)).add(hr.clone().multiplyScalar(u * 0.3 * s));
      const d = DOWN.clone().multiplyScalar(0.8).sub(hf.clone().multiplyScalar(0.3)).add(hr.clone().multiplyScalar(u * 0.3 + sway(i + 5))).normalize();
      const yAx = d.clone().negate();
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(hr, yAx, new THREE.Vector3().crossVectors(hr, yAx).normalize()));
      out.push(<mesh key={K()} geometry={quadGeo} material={mats.hair} position={root.toArray()} quaternion={q} scale={[0.1 * s, 0.5 * s, 1]} />);
    }
  }
  if (noHead) out.splice(headFrom, out.length - headFrom);
  if (blobs)
    for (const hand of [pose.handL, pose.handR]) {
      const n = v3(hand.n).normalize();
      out.push(<mesh key={K()} geometry={blobGeo} material={mats.blob} position={v3(hand.p).add(v3(hand.dir).normalize().multiplyScalar(0.25 * s)).sub(n.clone().multiplyScalar(-0.012)).toArray()} quaternion={new THREE.Quaternion().setFromUnitVectors(UP, n.clone().negate())} scale={[0.5 * s, 1, 0.7 * s]} />);
    }
  return <group>{out}</group>;
};

export const CREATURE_DIM = DIM;

/** A hand on its own (fingers through a gap, round a jamb), with the creature's materials. */
export const LooseHand: React.FC<{h: CHand; side: -1 | 1; scale?: number; variant?: CreatureVariant}> = ({h, side, scale = 1, variant = 'santa'}) => {
  const mats = useMats(variant);
  return <CreatureHand h={h} side={side} s={scale} mats={mats} long={variant === 'ancient'} />;
};
