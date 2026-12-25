import {gripReach, type CHand, type CFoot, type CreaturePose} from '../engine/characters/Creature';
import type {Vec3} from '../engine/types';

/**
 * 007: where the thing on the roof puts its hands and feet, frame by frame.
 *
 * Roof geometry is SnowTown's (Roof component): a gable along X with the snow
 * surface 0.1 m above the slope plane. Two roofs matter:
 *   NB  — the neighbour across the street (house 7: x 4, front z 9.5, 2 storeys), front slope faces the street (−Z).
 *   HERO — the family's house (front z −9.5), front slope faces the street (+Z).
 */

export type Roof = {ridgeY: number; ridgeZ: number; slope: number; dirZ: 1 | -1; x0: number; x1: number; eaveZ: number};
const SNOW = 0.118; // vertical thickness from the slope plane to the snow surface
export const NB: Roof = {ridgeY: 8.4, ridgeZ: 14, slope: 2.8 / 4.5, dirZ: -1, x0: -1.45, x1: 9.45, eaveZ: 9.05};
export const HERO: Roof = {ridgeY: 8.4, ridgeZ: -14, slope: 2.9 / 4.5, dirZ: 1, x0: -5.45, x1: 5.45, eaveZ: -9.05};
/** Snow-surface height of the street-side slope at z. */
export const roofY = (r: Roof, z: number) => r.ridgeY - r.slope * Math.abs(z - r.ridgeZ) + SNOW;
/** Outward surface normal of the street-side slope. */
export const roofN = (r: Roof): Vec3 => {
  const l = Math.hypot(1, r.slope);
  return [0, 1 / l, (r.dirZ * r.slope) / l];
};
export const onRoof = (r: Roof, x: number, z: number, lift = 0): Vec3 => {
  const n = roofN(r);
  return [x + n[0] * lift, roofY(r, z) + n[1] * lift, z + n[2] * lift];
};

/** The neighbour's chimney (added by the scene): brick stack on the front slope, with a cap. */
export const NB_CHIMNEY = {x: 6.0, z: 12.0, w: 0.9, cap: 1.05, top: 9.7, capTop: 9.85};
/** The family's chimney (SnowTown hero house): x −5.9..−5.0, z −12.8..−11.2, top 9.4. */
export const HERO_CHIMNEY = {x0: -5.9, x1: -5.0, z0: -12.8, z1: -11.2, top: 9.4};

// ---------------------------------------------------------------- small vector helpers

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const lerpV = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a || 1));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- the crawl (one limb at a time)

export interface Crawl {
  roof: Roof;
  /** Path along +X at a fixed z (the body's centre line on the slope). */
  x0: number;
  z: number;
  /** Stride per full cycle (m). */
  stride: number;
  /** Cycle progress at a frame (may stop: the body and planted limbs stop with it). */
  progress: (f: number) => number;
  /** Look target and head tilt per frame. */
  look: (f: number, chest: Vec3) => {look: Vec3; tilt: number};
  t: (f: number) => number;
}

const D = 0.32; // fraction of a cycle a limb is in the air
const LIMBS: {id: 'handL' | 'handR' | 'footL' | 'footR'; phase: number; u: number; w: number}[] = [
  {id: 'handL', phase: 0.0, u: 1.35, w: -0.8},
  {id: 'footR', phase: 0.25, u: -1.45, w: 0.95},
  {id: 'handR', phase: 0.5, u: 1.35, w: 0.8},
  {id: 'footL', phase: 0.75, u: -1.45, w: -0.95},
];

/** Planted X of a limb for step k. */
const plantX = (c: Crawl, l: (typeof LIMBS)[number], k: number) => c.x0 + c.stride * (k + l.phase + (1 + D) / 2) + l.u;

/** Where each limb is at progress p: planted, or mid-step (arc off the roof). */
const limbAt = (c: Crawl, l: (typeof LIMBS)[number], p: number): {x: number; lift: number; inAir: number} => {
  const q = p - l.phase;
  const k = Math.floor(q);
  const fr = q - k;
  if (fr >= D) return {x: plantX(c, l, k), lift: 0, inAir: 0};
  const t = fr / D;
  const e = t * t * (3 - 2 * t);
  return {x: plantX(c, l, k - 1) + (plantX(c, l, k) - plantX(c, l, k - 1)) * e, lift: Math.sin(t * Math.PI) * (l.id.startsWith('hand') ? 0.55 : 0.45), inAir: Math.sin(t * Math.PI)};
};

export const crawlPose = (c: Crawl, f: number): CreaturePose => {
  const p = c.progress(f);
  const n = roofN(c.roof);
  const bodyX = c.x0 + c.stride * p;
  const t = c.t(f);
  // Weight shifts toward the planted side; the body dips a little as a hand lifts.
  let dip = 0, lat = 0;
  const L: Record<string, ReturnType<typeof limbAt>> = {};
  for (const l of LIMBS) {
    const a = limbAt(c, l, p);
    L[l.id] = a;
    dip += a.inAir * (l.id.startsWith('hand') ? 0.1 : 0.06);
    lat += a.inAir * -Math.sign(l.w) * 0.07;
  }
  const breathe = Math.sin(t * 1.1) * 0.025;
  const chest = onRoof(c.roof, bodyX + 0.62, c.z + lat, 1.05 - dip + breathe);
  const pelvis = onRoof(c.roof, bodyX - 0.75, c.z + lat * 0.5, 1.45 - dip * 0.5);
  const hand = (id: 'handL' | 'handR'): CHand => {
    const l = LIMBS.find((q) => q.id === id)!;
    const a = L[id];
    const z = c.z + l.w;
    return {p: onRoof(c.roof, a.x, z, 0.004 + a.lift), dir: norm([1, 0, Math.sign(l.w) * 0.35]), n: mul(n, -1), curl: 0.25 + a.inAir * 0.5, spread: 0.55 - a.inAir * 0.3};
  };
  const foot = (id: 'footL' | 'footR'): CFoot => {
    const l = LIMBS.find((q) => q.id === id)!;
    const a = L[id];
    return {p: onRoof(c.roof, a.x, c.z + l.w, 0.004 + a.lift), dir: norm([1, 0, Math.sign(l.w) * 0.25]), up: n};
  };
  const lk = c.look(f, chest);
  return {
    pelvis,
    chest,
    fwd: mul(n, -1),
    look: lk.look,
    tilt: lk.tilt,
    handL: hand('handL'),
    handR: hand('handR'),
    footL: foot('footL'),
    footR: foot('footR'),
    elbowL: add(mul(n, 0.7), [0, 0, -1]),
    elbowR: add(mul(n, 0.7), [0, 0, 1]),
    kneeL: add(mul(n, 1.0), [0.3, 0, -0.8]),
    kneeR: add(mul(n, 1.0), [0.3, 0, 0.8]),
    wind: 0.5,
  };
};

/** Every planted contact up to progress p (for the dents it leaves in the roof snow). */
export const crawlPrints = (c: Crawl, p: number): {pos: Vec3; hand: boolean}[] => {
  const out: {pos: Vec3; hand: boolean}[] = [];
  for (const l of LIMBS) {
    const q = p - l.phase;
    const kNow = Math.floor(q);
    const fr = q - kNow;
    const last = fr >= D ? kNow : kNow - 1;
    for (let k = last - 1; k >= last - 12; k--) {
      const x = plantX(c, l, k);
      if (x < c.roof.x0 + 0.3) break;
      out.push({pos: onRoof(c.roof, x + (l.id.startsWith('hand') ? 0.2 : 0.15), c.z + l.w, 0.006), hand: l.id.startsWith('hand')});
    }
  }
  return out;
};

// ---------------------------------------------------------------- keyed poses and blending

const lerpHand = (a: CHand, b: CHand, t: number, arc = 0): CHand => {
  const lift = Math.sin(t * Math.PI) * arc;
  const n = norm(lerpV(a.n, b.n, t));
  const ja = a.joints ?? [(a.curl ?? 0.35) * 0.45, (a.curl ?? 0.35) * 1.5, (a.curl ?? 0.35) * 1.15];
  const jb = b.joints ?? [(b.curl ?? 0.35) * 0.45, (b.curl ?? 0.35) * 1.5, (b.curl ?? 0.35) * 1.15];
  return {
    p: add(lerpV(a.p, b.p, t), mul(n, -lift)),
    dir: norm(lerpV(a.dir, b.dir, t)),
    n,
    joints: [ja[0] + (jb[0] - ja[0]) * t, ja[1] + (jb[1] - ja[1]) * t, ja[2] + (jb[2] - ja[2]) * t],
    spread: (a.spread ?? 0.3) + ((b.spread ?? 0.3) - (a.spread ?? 0.3)) * t,
    twitch: b.twitch,
  };
};
const lerpFoot = (a: CFoot, b: CFoot, t: number, arc = 0): CFoot => {
  const up = norm(lerpV(a.up ?? [0, 1, 0], b.up ?? [0, 1, 0], t));
  return {p: add(lerpV(a.p, b.p, t), mul(up, Math.sin(t * Math.PI) * arc)), dir: norm(lerpV(a.dir, b.dir, t)), up};
};
const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * Blend two poses. Limbs that travel are staggered (one after another, slow and
 * deliberate) and arc off their surface; the body leads.
 */
export const blendPose = (a: CreaturePose, b: CreaturePose, t: number, order: ('handL' | 'handR' | 'footL' | 'footR')[] = ['handR', 'footL', 'handL', 'footR']): CreaturePose => {
  const body = t * t * (3 - 2 * t);
  const win = (i: number) => {
    const n = order.length;
    const s = (i / n) * 0.55;
    return smooth(s, s + 0.45, t);
  };
  const lim = (id: 'handL' | 'handR' | 'footL' | 'footR') => win(order.indexOf(id));
  const arcH = (x: CHand, y: CHand) => Math.min(0.6, dist(x.p, y.p) * 0.35);
  const arcF = (x: CFoot, y: CFoot) => Math.min(0.5, dist(x.p, y.p) * 0.3);
  return {
    pelvis: lerpV(a.pelvis, b.pelvis, body),
    chest: lerpV(a.chest, b.chest, body),
    fwd: norm(lerpV(a.fwd, b.fwd, body)),
    look: lerpV(a.look, b.look, body),
    tilt: (a.tilt ?? 0) + ((b.tilt ?? 0) - (a.tilt ?? 0)) * body,
    handL: lerpHand(a.handL, b.handL, lim('handL'), arcH(a.handL, b.handL)),
    handR: lerpHand(a.handR, b.handR, lim('handR'), arcH(a.handR, b.handR)),
    footL: lerpFoot(a.footL, b.footL, lim('footL'), arcF(a.footL, b.footL)),
    footR: lerpFoot(a.footR, b.footR, lim('footR'), arcF(a.footR, b.footR)),
    elbowL: lerpV(a.elbowL ?? [0, 0, -1], b.elbowL ?? [0, 0, -1], body),
    elbowR: lerpV(a.elbowR ?? [0, 0, 1], b.elbowR ?? [0, 0, 1], body),
    kneeL: lerpV(a.kneeL ?? [0, 1, 0], b.kneeL ?? [0, 1, 0], body),
    kneeR: lerpV(a.kneeR ?? [0, 1, 0], b.kneeR ?? [0, 1, 0], body),
    wind: b.wind,
  };
};

/** Small living motion on a held pose: breathing, a slow weight shift, finger twitches. */
export const alive = (p: CreaturePose, t: number, k = 1): CreaturePose => {
  const br = Math.sin(t * 1.05) * 0.03 * k;
  const sh = Math.sin(t * 0.37) * 0.025 * k;
  const tw = (s: number): [number, number, number, number] => [0, 1, 2, 3].map((i) => Math.max(0, Math.sin(t * 0.9 + i * 1.9 + s) - 0.75) * 0.6 * k) as [number, number, number, number];
  return {
    ...p,
    chest: add(p.chest, [sh, br, 0]),
    pelvis: add(p.pelvis, [sh * 0.6, br * 0.3, 0]),
    handL: {...p.handL, twitch: tw(0)},
    handR: {...p.handR, twitch: tw(2.1)},
  };
};

// ---------------------------------------------------------------- keyed poses at the neighbour's chimney

const C = NB_CHIMNEY;
const NBn = roofN(NB);
const cx0 = C.x - C.cap / 2, cx1 = C.x + C.cap / 2, cz0 = C.z - C.cap / 2;

/** Risen beside the chimney: one hand over the near top edge, the other wrapped round the street-side corner. */
export const NB_GRIP = (look: Vec3, tilt = 0): CreaturePose => ({
  pelvis: onRoof(NB, 3.55, 11.55, 1.75),
  chest: [4.7, 9.55, 11.35],
  fwd: norm([1, -0.15, -0.35]),
  look,
  tilt,
  // Right hand: palm flat on the near (−X) face, fingers up and over the top edge.
  handR: {p: [cx0 - 0.004, C.capTop - gripReach(), C.z + 0.2], dir: [0, 1, 0], n: [1, 0, 0], joints: [0.05, 1.5, 0.35], spread: 0.35},
  // Left hand: palm on the street (−Z) face, fingers round the far corner.
  handL: {p: [cx1 - gripReach(), C.capTop - 0.62, cz0 - 0.004], dir: [1, 0.12, 0], n: [0, 0, 1], joints: [0.05, 1.45, 0.45], spread: 0.25},
  footL: {p: onRoof(NB, 3.3, 10.55, 0.004), dir: norm([1, 0, -0.3]), up: NBn},
  footR: {p: onRoof(NB, 2.75, 12.35, 0.004), dir: norm([1, 0, 0.25]), up: NBn},
  elbowL: [0, -0.6, -1],
  elbowR: [-0.2, -0.7, 1],
  kneeL: add(mul(NBn, 0.6), [0.6, 0, -0.9]),
  kneeR: add(mul(NBn, 0.6), [0.6, 0, 0.8]),
  wind: 0.45,
});
