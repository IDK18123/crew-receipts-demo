import type {CameraKey, CameraShot, CharacterAction, CharacterInstance, CharacterProp, DialogueLine, EpisodeSpec, LightSpec, SceneSpec, Vec2, Vec3} from '../engine/types';
import {clamp, hash, lerp, noise1, smoothstep, windowBlend} from '../engine/timeline';
import {SUB, type SubwayParams} from '../engine/environments/Subway';
import {callEndedScreen, callScreen, lockScreen, messageScreen} from '../engine/ps1/trainPaper';
import {TIMING} from './train-timing';

/**
 * 008 — THE LAST TRAIN. LostPolygon Studios.
 *
 * Every frame number below is an episode frame (30 fps). Each shot is its own scene; the cast,
 * the set state and the camera are written once in episode time and shifted into each shot.
 * Sets: the carriage (S1–S3; S3 re-enters the same carriage, which is the point), the driver's
 * cab (S4) and the carriage stopped at the station (S5–S6).
 */

const FPS = 30;
const F = (s: number) => Math.round(s * FPS);

// ---------------------------------------------------------------- voices (seconds)

export const VO: Record<string, number> = {
  w1: 0.12, p1: 3.25, w2: 4.85, i1: 11.3,
  n1: 18.55, p2: 27.4, e1: 29.75,
  n2: 37.6, i2: 45.7,
  p3: 61.0, i3: 66.6,
  p4: 78.0, g1: 80.05,
  g2: 90.6,
};
const at = (id: string) => VO[id];
const ph0 = (id: string, i = 0) => at(id) + TIMING[id].phrases![i].start;
const ph1 = (id: string, i = 0) => at(id) + TIMING[id].phrases![i].end;
const vEnd = (id: string) => at(id) + (TIMING[id].speech ?? [0, TIMING[id].duration])[1];

// ---------------------------------------------------------------- the cut list (seconds)

export const CUT = {
  s1a: 0, s1b: 3.15, s1c: 4.75, s1d: 7.25, s1e: 9.85, s1f: 10.75, s1g: 14.35,
  s2a: 16.6, s2b: 18.35, s2c: 21.55, s2c2: 23.25, s2d: 24.55, s2e: 27.25, s2f: 28.75, s2g: 33.6, s2h: 34.7,
  s3a: 35.7, s3b: 37.75, s3c: 40.55, s3d: 42.75, s3d2: 44.35, s3e: 45.55, s3f: 48.05, s3g: 51.35,
  s4a: 53.6, s4b: 55.75, s4c: 57.05, s4d: 58.7, s4e: 60.85, s4f: 64.75, s4g: 66.45,
  s5a: 69.65, s5b: 71.5, s5c: 76.25, s5d: 77.85, s5e: 79.85, s5f: 82.35,
  s6a: 83.55, s6b: 88.6, s6c: 89.8, s6d: 91.55, black: 94.6, title: 95.6, end: 100.6,
};
/** Everything with sound stops here: the last line is heard in silence. */
export const SILENCE = 89.0;
export const IMPACT = 9.95;
export const BRAKE = 64.85;
export const STOP = 69.4;
export const DOORS_OPEN = 71.0;
export const BUZZ = 82.55;

// ---------------------------------------------------------------- motion of the train

const V = 15.5; // m/s
/** Metres travelled: steady until the brakes, then a hard decel to a stop. */
const dist = (f: number) => {
  const t = f / FPS;
  if (t < BRAKE) return V * t;
  const T = STOP - BRAKE;
  const u = Math.min(t - BRAKE, T);
  return V * BRAKE + V * (u - (u * u) / (2 * T));
};
const speed = (f: number) => {
  const t = f / FPS;
  return t < BRAKE ? 1 : clamp(1 - (t - BRAKE) / (STOP - BRAKE));
};
/** Small whole-carriage vibration + rail-joint bumps (applied to every camera). */
const sway = (f: number, k = 1): {d: Vec3; roll: number} => {
  const t = f / FPS;
  const s = speed(f) * k;
  const joint = (t * V) / 13; // a rail joint every 13 m
  const ph = joint - Math.floor(joint);
  const bump = Math.exp(-ph * 22) * 0.006 + Math.exp(-Math.max(0, ph - 0.12) * 22) * (ph > 0.12 ? 0.004 : 0);
  return {
    d: [(noise1(t * 0.9 + 3) - 0.5) * 0.018 * s, (Math.sin(t * 9.1) * 0.0012 - bump) * s, (noise1(t * 0.5 + 11) - 0.5) * 0.008 * s],
    roll: (noise1(t * 0.7 + 7) - 0.5) * 0.7 * s,
  };
};
/** Braking jolt: the world lurches forward. */
const jolt = (f: number) => {
  const t = f / FPS - BRAKE;
  return t < 0 ? 0 : Math.exp(-t * 2.2) * Math.sin(t * 13) * 0.025 + (t < 4.5 ? (noise1(t * 30) - 0.5) * 0.008 * (1 - t / 4.5) : 0);
};

// ---------------------------------------------------------------- light

const GREEN = '#b9dfa6';
const STRIP_Z = [-6.75, -2.25, 2.25, 6.75];
/** Strip brightness over the film: steady hum, the impact flicker, the dimming at the brakes, the station. */
const stripLevel = (f: number, i: number) => {
  const t = f / FPS;
  let k = 1 + (noise1(t * 6 + i * 13) - 0.5) * 0.05;
  // Impact: stutter for ~0.7 s.
  if (t > IMPACT && t < IMPACT + 0.75) {
    const u = (t - IMPACT) * 30;
    k *= hash(Math.floor(u) * 3.1 + i) > 0.45 ? 0.15 + 0.3 * hash(u + i) : 1.1;
  }
  // Intercom i2: one tube shudders.
  if (i === 2 && t > at('i2') && t < at('i2') + 0.5) k *= hash(Math.floor(t * 30)) > 0.5 ? 0.3 : 1;
  // The brakes: lights brown out and recover only partly.
  if (t > BRAKE) {
    const u = t - BRAKE;
    k *= lerp(1, 0.42, smoothstep(0, 1.2, u));
    if (u < 2.2) k *= hash(Math.floor(u * 24) + i * 7) > 0.65 ? 0.4 : 1;
  }
  // Station: a little life comes back.
  if (t > STOP) k *= lerp(1, 1.4, smoothstep(STOP, STOP + 1.5, t));
  // Grief: the last shots sag further.
  if (t > SILENCE) k *= 0.85;
  return Math.max(0, k);
};
const keysFor = (a: number, b: number, fn: (f: number) => number): [number, number][] => {
  const out: [number, number][] = [];
  for (let f = a - 1; f <= b + 1; f++) out.push([f, fn(f)]);
  return out;
};
const strips = (a: number, b: number, k = 1, range = 6.2): LightSpec[] =>
  STRIP_Z.map((z, i) => ({id: `f${i}`, position: [0, 2.1, z], color: GREEN, intensity: 0.95 * k, range, keys: keysFor(a, b, (f) => stripLevel(f, i))}));

// ---------------------------------------------------------------- set states

type SetKind = 'car' | 'cab' | 'station';
const adsAt = (f: number) => {
  const t = f / FPS;
  // Ads turn into funeral notices: none at first, a few by S2, most by the station.
  return t < 16 ? 0 : t < 35 ? 0.19 : t < 45 ? 0.38 : t < 53 ? 0.56 : t < 69 ? 0.62 : 0.94;
};
const setParams = (kind: SetKind, extra: Partial<SubwayParams> = {}): SubwayParams => ({
  strips: ['f0', 'f1', 'f2', 'f3'],
  dist,
  ads: adsAt,
  sway: 0.05,
  cab: kind === 'cab',
  station: kind === 'station',
  platformZ: (f) => -(dist(F(STOP)) - dist(f)),
  doors: (f) => smoothstep(F(DOORS_OPEN), F(DOORS_OPEN) + 22, f),
  lever: (f) => {
    const t = f / FPS;
    return t < BRAKE ? 0.62 + Math.sin(t * 0.8) * 0.04 + (hash(Math.floor(t * 0.7)) - 0.5) * 0.08 : lerp(0.62, -0.1, smoothstep(BRAKE, BRAKE + 0.6, t));
  },
  ...extra,
});

// ---------------------------------------------------------------- seats and people

const SEAT_X = 1.08;
const L = -1, R = 1;
type Side = -1 | 1;
const seatPos = (side: Side, z: number): Vec2 => [side * SEAT_X, z];
const seatHeading = (side: Side) => (side < 0 ? -90 : 90);
const HEAD_SIT = 1.2;

/** A seated passenger: unnaturally still, eyes forward, breathing barely there. */
const seated = (id: string, character: string, side: Side, z: number, actions: CharacterAction[] = [], down = 0): CharacterInstance => ({
  id,
  character,
  position: seatPos(side, z),
  heading: seatHeading(side),
  actions: [
    {type: 'sit', start: -2000, end: 99999, transition: 1},
    {type: 'still', start: -2000, end: 99999, amount: 0.85, blend: 1},
    ...restHands(),
    ...(down ? [{type: 'lookAt' as const, start: -2000, end: 99999, target: [side * -0.2, 0.3, z] as Vec3, blend: 1}] : [{type: 'gaze' as const, start: -2000, end: 99999, target: [side * -3, HEAD_SIT, z] as Vec3}]),
    ...actions,
  ],
});

/** Passengers, as they sit in every carriage (the train repeats itself). */
const P = {
  elder: {c: 'trainElder', side: R as Side, z: 1.4, down: 1},
  suit: {c: 'trainSuit', side: R as Side, z: 3.3, down: 0},
  nurse: {c: 'trainNurse', side: L as Side, z: 7.3, down: 0},
  worker: {c: 'trainWorker', side: L as Side, z: -1.7, down: 0},
  teen: {c: 'trainTeen', side: R as Side, z: -1.45, down: 0},
  student: {c: 'trainStudent', side: L as Side, z: -3.75, down: 0},
  widow: {c: 'trainWidow', side: R as Side, z: -3.4, down: 1},
  mother: {c: 'trainMother', side: R as Side, z: 7.55, down: 0},
};
type PName = keyof typeof P;
const MAN_SEAT: Vec2 = [-SEAT_X, 2.0];
const MAN_HEAD: Vec3 = [-1.02, HEAD_SIT + 0.03, 2.0];

/** Everyone turns to him (synchronised), holds, and slowly looks away again. */
const stare = (target: (f: number) => Vec3, f0: number, f1: number, blend = 14): CharacterAction[] => [
  {type: 'lookAt', start: f0, end: f1, target: target(f0), blend, maxYaw: 110},
  {type: 'gaze', start: f0, end: f1, target: target(f0), blend: 6},
];
const followAct = (fn: (f: number) => Vec3, f0: number, f1: number, blend = 14): CharacterAction[] => {
  // A lookAt has a fixed target; for a moving target, chain short windows.
  // First window eases the eyes over (blend frames), then short windows track the target.
  const out: CharacterAction[] = [{type: 'gaze', start: f0, end: Math.min(f1, f0 + blend + 6), target: fn(f0 + blend), blend}];
  for (let f = f0 + blend; f < f1; f += 6) out.push({type: 'gaze', start: f, end: Math.min(f1, f + 8), target: fn(f + 3), blend: 2});
  return out;
};

const passengers = (names: PName[], extra: Partial<Record<PName, CharacterAction[]>> = {}, override: Partial<Record<PName, {side: Side; z: number}>> = {}): CharacterInstance[] =>
  names.map((n) => {
    const p = {...P[n], ...(override[n] ?? {})};
    return seated(n, p.c, p.side, p.z, extra[n] ?? [], extra[n]?.some((a) => a.type === 'lookAt') ? 0 : P[n].down);
  });

// ---------------------------------------------------------------- the man (Daniel)

const speak = (id: string, gain = 0.55): CharacterAction => ({type: 'speak', start: F(at(id)), end: F(at(id) + TIMING[id].duration), envelope: TIMING[id].envelope!, gain});

/** The phone and what it shows, by episode frame. */
const phoneScreen = (f: number) => {
  const t = f / FPS;
  if (t < IMPACT - 0.1) return callScreen(Math.floor(t + 187));
  if (t < CUT.s1g) return callEndedScreen();
  if (t < CUT.s2b) return lockScreen();
  if (t < BUZZ) return null;
  return messageScreen(t > BUZZ + 0.05);
};
const PHONE: CharacterProp = {item: 'phone', hand: 'right', active: [[-9999, 99999]], screen: phoneScreen, place: () => HANG};

// ---------------------------------------------------------------- hand poses (solved offline: arm angles + phone placement)

interface ArmPose {shoulder: Vec3; elbow: number; offset?: Vec3; tilt?: Vec3}
const POSE: Record<string, ArmPose> = {
  ear: {shoulder: [0.891, 1.334, 1.318], elbow: 2.675, offset: [0.025, -0.113, 0.001], tilt: [-2.618, -2.269, 2.007]},
  look: {shoulder: [0.33, 0.721, 0.787], elbow: 2.088, offset: [0.021, -0.048, -0.04], tilt: [-0.314, -0.105, -1.867]},
  lap: {shoulder: [0.042, 0.759, 0.468], elbow: 1.69, offset: [0.031, -0.052, -0.003], tilt: [-2.932, 3.142, 0.838]},
  rest: {shoulder: [-0.503, 1.472, 0.645], elbow: 1.174},
};
const mirrorArm = (p: ArmPose): ArmPose => ({...p, shoulder: [p.shoulder[0], -p.shoulder[1], -p.shoulder[2]]});
const HANG = {offset: [0, -0.075, -0.03] as Vec3, tilt: [0, 0, 0] as Vec3};
/** A sequence of right-hand phone holds: [pose, from, to] in episode frames (blend frames). */
type Hold = [keyof typeof POSE, number, number];
const armActs = (holds: Hold[], blend = 9): CharacterAction[] => holds.map(([k, a, b]) => ({type: 'arm', start: a, end: b, side: 'right', shoulder: POSE[k].shoulder, elbow: POSE[k].elbow, blend}));
const phoneProp = (holds: Hold[], blend = 9): CharacterProp => ({
  item: 'phone',
  hand: 'right',
  active: [[-9999, 99999]],
  screen: phoneScreen,
  place: (f) => {
    let w0 = 1;
    const off: Vec3 = [0, 0, 0];
    const tl: Vec3 = [0, 0, 0];
    let tot = 0;
    for (const [k, a, b] of holds) {
      const w = windowBlend(f, a, b, blend);
      if (w <= 0) continue;
      const p = POSE[k];
      for (let i = 0; i < 3; i++) {
        off[i] += (p.offset ?? HANG.offset)[i] * w;
        tl[i] += (p.tilt ?? HANG.tilt)[i] * w;
      }
      tot += w;
    }
    w0 = Math.max(0, 1 - tot);
    for (let i = 0; i < 3; i++) {
      off[i] += HANG.offset[i] * w0;
      tl[i] += HANG.tilt[i] * w0;
    }
    const n = tot + w0;
    return {offset: [off[0] / n, off[1] / n, off[2] / n], tilt: [tl[0] / n, tl[1] / n, tl[2] / n]};
  },
});
const restHands = (a = -2000, b = 99999, blend = 1): CharacterAction[] => [
  {type: 'arm', start: a, end: b, side: 'right', shoulder: POSE.rest.shoulder, elbow: POSE.rest.elbow, blend},
  {type: 'arm', start: a, end: b, side: 'left', shoulder: mirrorArm(POSE.rest).shoulder, elbow: POSE.rest.elbow, blend},
];
const restLeft = (a = -2000, b = 99999, blend = 1): CharacterAction[] => [{type: 'arm', start: a, end: b, side: 'left', shoulder: mirrorArm(POSE.rest).shoulder, elbow: POSE.rest.elbow, blend}];

// ---------------------------------------------------------------- reflections

/** A character's reflection in the glass of the wall at x = side * HW (mirrored across that plane). */
const reflect = (inst: CharacterInstance, side: Side, opts: {delay?: number; look?: Vec3; id?: string} = {}): CharacterInstance => {
  const d = opts.delay ?? 0;
  const acts = inst.actions.map((a) => ({...a, start: a.start + d, end: a.end + d}) as CharacterAction).filter((a) => !(opts.look && (a.type === 'lookAt' || a.type === 'gaze')));
  if (opts.look) acts.push({type: 'lookAt', start: -9999, end: 99999, target: opts.look, blend: 1, maxYaw: 120}, {type: 'gaze', start: -9999, end: 99999, target: opts.look});
  return {
    ...inst,
    id: opts.id ?? `${inst.id}-refl`,
    actions: acts,
    props: inst.props,
    space: () => ({position: [side * 2 * SUB.HW, 0, 0], rotation: [0, 0, 0], scale: [-1, 1, 1]}),
  };
};

// ---------------------------------------------------------------- camera helpers

type Cam = (f: number) => CameraKey;
const fix = (k: CameraKey): Cam => () => k;
const glide = (a: CameraKey, b: CameraKey, f0: number, f1: number, power = 1): Cam => (f) => {
  const u = smoothstep(0, 1, Math.pow(clamp((f - f0) / Math.max(1, f1 - f0)), power));
  return {
    position: [lerp(a.position[0], b.position[0], u), lerp(a.position[1], b.position[1], u), lerp(a.position[2], b.position[2], u)],
    lookAt: [lerp(a.lookAt[0], b.lookAt[0], u), lerp(a.lookAt[1], b.lookAt[1], u), lerp(a.lookAt[2], b.lookAt[2], u)],
    fov: lerp(a.fov ?? 50, b.fov ?? 50, u),
    near: a.near,
    roll: lerp(a.roll ?? 0, b.roll ?? 0, u),
  };
};
/** Handheld: slow drift + faster shake (panic). */
const hand = (cam: Cam, k: number, seed = 0): Cam => (f) => {
  const c = cam(f);
  const t = f / FPS + seed * 17;
  const n = (o: number, s: number) => (noise1(t * s + o) - 0.5) * 2;
  const d: Vec3 = [n(1, 0.7) * 0.02 * k + n(5, 3.1) * 0.006 * k, n(2, 0.6) * 0.016 * k + n(6, 3.7) * 0.005 * k, n(3, 0.5) * 0.012 * k];
  return {...c, position: [c.position[0] + d[0], c.position[1] + d[1], c.position[2] + d[2]], lookAt: [c.lookAt[0] + d[0] * 0.6, c.lookAt[1] + d[1] * 0.6, c.lookAt[2] + d[2] * 0.6], roll: (c.roll ?? 0) + n(4, 0.9) * 0.6 * k};
};
/** The camera rides the train (sway + joints + brake jolt). */
const ride = (cam: Cam, k = 1): Cam => (f) => {
  const c = cam(f);
  const s = sway(f, k);
  const j = jolt(f);
  return {
    ...c,
    position: [c.position[0] + s.d[0], c.position[1] + s.d[1], c.position[2] + s.d[2] - j],
    lookAt: [c.lookAt[0] + s.d[0] * 0.8, c.lookAt[1] + s.d[1] * 0.8, c.lookAt[2] + s.d[2] - j * 1.6],
    roll: (c.roll ?? 0) + s.roll,
  };
};

// ---------------------------------------------------------------- shots

interface Shot {
  id: string;
  a: number; // seconds
  b: number;
  set: SetKind;
  setExtra?: Partial<SubwayParams>;
  cast: CharacterInstance[];
  cam: Cam;
  lights?: LightSpec[];
  pix?: number;
  exposure?: number;
  fog?: {near: number; far: number; color?: string};
  ambient?: string;
  sat?: number;
  /** Shot-specific caption height. */
  capY?: number;
}

const shiftInst = (c: CharacterInstance, o: number): CharacterInstance => ({
  ...c,
  actions: c.actions.map((a) => {
    const b = {...a, start: a.start - o, end: a.end - o} as CharacterAction;
    if (b.type === 'reach' && b.follow) {
      const g = b.follow;
      return {...b, follow: (f: number) => g(f + o)};
    }
    return b;
  }),
  props: c.props?.map((p) => ({...p, active: p.active?.map(([a, b]) => [a - o, b - o] as [number, number]), screen: p.screen ? (f: number) => p.screen!(f + o) : undefined, place: p.place ? (f: number) => p.place!(f + o) : undefined})),
  visible: c.visible?.map(([a, b]) => [a - o, b - o] as [number, number]),
  space: c.space ? (f: number) => c.space!(f + o) : undefined,
});
const shiftParams = (p: SubwayParams, o: number): SubwayParams => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p)) out[k] = typeof v === 'function' ? (f: number, ...r: unknown[]) => (v as (...x: unknown[]) => unknown)(f + o, ...r) : v;
  return out as SubwayParams;
};

// ---- captions (narration, dialogue, intercom: all LostPolygon pixel captions)
const CAP_LINES = Object.keys(VO).flatMap((id) => {
  const ph = TIMING[id].phrases!;
  return ph.map((p, i) => {
    const s = at(id) + p.start;
    const next = i + 1 < ph.length ? at(id) + ph[i + 1].start - 0.05 : at(id) + p.end + 0.45;
    return {text: p.text, a: s - 0.03, b: Math.max(Math.min(next, at(id) + p.end + 0.7), s + 0.85)};
  });
});

// ---------------------------------------------------------------- S1 — the call

const PHONE_EAR: Vec3 = [-1.08, 1.14, 2.13];
const PHONE_LAP: Vec3 = [-0.78, 0.84, 2.04];
const PHONE_LOOK: Vec3 = [-0.66, 1.03, 2.02];

/** Phone at his ear for the call, lowered to look when it fails, into his lap, up again to check it. */
const HOLDS_S1: Hold[] = [
  ['ear', -400, F(IMPACT + 0.2)],
  ['look', F(IMPACT + 0.2), F(CUT.s1f + 0.45)],
  ['lap', F(CUT.s1f + 0.45), F(CUT.s2a - 0.15)],
  ['look', F(CUT.s2a - 0.15), F(CUT.s2b + 0.2)],
  ['lap', F(CUT.s2b + 0.2), F(CUT.s2b + 0.6)],
];
const manS1: CharacterInstance = {
  id: 'man',
  character: 'trainMan',
  position: MAN_SEAT,
  heading: -90,
  props: [phoneProp(HOLDS_S1)],
  actions: [
    {type: 'sit', start: -2000, end: F(CUT.s2b + 0.25), transition: 20},
    ...armActs(HOLDS_S1),
    ...restLeft(-2000, F(CUT.s2b + 0.4), 10),
    {type: 'grip', start: -200, end: F(CUT.s2b + 0.5), side: 'right', amount: 0.7, blend: 6},
    {type: 'grip', start: -200, end: F(CUT.s2b + 0.5), side: 'left', amount: 0.45, blend: 6},
    // Listening: confused, then frightened.
    {type: 'lookAt', start: -200, end: F(IMPACT), target: [1.0, 1.05, 1.6], blend: 12},
    {type: 'gaze', start: -200, end: F(3.0), target: [1.2, 1.1, 1.4], blend: 8},
    {type: 'gaze', start: F(3.0), end: F(CUT.s1d), target: [1.0, 1.05, 2.3], blend: 8},
    {type: 'face', start: -200, end: F(CUT.s1c), brow: 0.25, inner: 0.55, frown: 0.25, blend: 10},
    {type: 'face', start: F(CUT.s1c), end: F(CUT.s1d + 0.4), brow: 0.35, inner: 0.7, frown: 0.15, blend: 12},
    {type: 'face', start: F(CUT.s1d), end: F(CUT.s2b), brow: 0.55, inner: 0.65, wide: 0.75, blend: 16},
    speak('p1', 0.6),
    {type: 'lean', start: F(ph0('p1')) - 4, end: F(vEnd('p1')) + 10, amount: 0.25, blend: 6},
    // The call drops: he looks at the phone.
    {type: 'lookAt', start: F(IMPACT) - 2, end: F(CUT.s1f + 0.5), target: [-0.66, 0.98, 2.02], blend: 6},
    {type: 'flinch', start: F(IMPACT), end: F(IMPACT + 0.7), strength: 0.6},
    // He feels them: looks up, slowly, from one face to the next.
    {type: 'lookAt', start: F(CUT.s1f + 0.3), end: F(CUT.s1g + 0.6), target: [0.4, 1.2, -2.5], blend: 12},
    {type: 'lookAt', start: F(CUT.s1g + 0.4), end: F(CUT.s1g + 1.25), target: [1.0, 1.2, 1.0], blend: 10},
    {type: 'lookAt', start: F(CUT.s1g + 1.15), end: F(CUT.s2a + 0.3), target: [0.6, 1.2, 1.3], blend: 10},
    {type: 'gaze', start: F(CUT.s1g), end: F(CUT.s1g + 0.6), target: [1.08, 1.2, 1.3], blend: 3},
    {type: 'gaze', start: F(CUT.s1g + 0.6), end: F(CUT.s1g + 1.2), target: [-1.08, 1.2, -1.7], blend: 3},
    {type: 'gaze', start: F(CUT.s1g + 1.2), end: F(CUT.s2a), target: [0.0, 1.2, 1.55], blend: 3},
    {type: 'tremor', start: F(CUT.s1f), end: F(CUT.s2b), amount: 0.45, blend: 10},
    {type: 'still', start: F(CUT.s1g), end: F(CUT.s2a), amount: 0.8, blend: 8},
    // S2 opening: he checks the phone (no signal; the photo on his lock screen).
    {type: 'lookAt', start: F(CUT.s2a - 0.1), end: F(CUT.s2b + 0.2), target: [-0.6, 0.85, 2.0], blend: 8},
  ],
};

/** Passengers' stare in S1: all of them, synchronised, after the call drops. */
const STARE0 = F(CUT.s1f - 0.1);
const STARE1 = F(CUT.s2a + 0.6);
const s1Cast = (): CharacterInstance[] => [
  manS1,
  ...passengers(['elder', 'suit', 'nurse', 'worker', 'teen', 'student', 'widow', 'mother'], {
    elder: stare(() => MAN_HEAD, STARE0, STARE1),
    suit: stare(() => MAN_HEAD, STARE0, STARE1),
    nurse: stare(() => MAN_HEAD, STARE0, STARE1),
    worker: stare(() => MAN_HEAD, STARE0, STARE1),
    teen: stare(() => MAN_HEAD, STARE0, STARE1),
    student: stare(() => MAN_HEAD, STARE0, STARE1),
    widow: stare(() => MAN_HEAD, STARE0, STARE1),
    mother: stare(() => MAN_HEAD, STARE0, STARE1),
  }),
];

// ---------------------------------------------------------------- S2 — the carriage

const S2_STAND = F(CUT.s2b + 0.25);
const DOOR_SPOT: Vec2 = [-0.98, 0.32];
const ELDER_SPOT: Vec2 = [0.28, 1.05];
const manS2Path = {
  walk0: F(CUT.s2c - 0.2),
  walk1: F(CUT.s2d + 0.2),
  turn: F(CUT.s2e - 0.15),
  toElder1: F(CUT.s2e + 0.85),
};
const manS2: CharacterInstance = {
  id: 'man',
  character: 'trainMan',
  position: MAN_SEAT,
  heading: -90,
  props: [phoneProp([['look', -400, F(CUT.s2b + 0.2)], ['lap', F(CUT.s2b + 0.2), S2_STAND + 4]])],
  actions: [
    {type: 'sit', start: -2000, end: S2_STAND + 16, transition: 22},
    ...armActs([['look', -400, F(CUT.s2b + 0.2)], ['lap', F(CUT.s2b + 0.2), S2_STAND + 4]], 12),
    ...restLeft(-2000, S2_STAND + 4, 12),
    {type: 'grip', start: -200, end: 99999, side: 'right', amount: 0.7, blend: 6},
    {type: 'lookAt', start: -200, end: S2_STAND + 4, target: [-0.6, 0.85, 2.0], blend: 8},
    {type: 'face', start: -200, end: F(CUT.s2e), brow: 0.4, inner: 0.7, frown: 0.2, blend: 12},
    // Up; a slow look round the carriage.
    {type: 'turn', start: S2_STAND + 10, end: S2_STAND + 34, heading: 0},
    {type: 'lookAround', start: S2_STAND + 26, end: manS2Path.walk0, amplitude: 38, speed: 0.35},
    // Down the aisle, past the rigid passengers, to the door glass.
    {type: 'walk', start: manS2Path.walk0, end: manS2Path.walk1, to: [-0.28, 0.75], stride: 0.55, ease: 'easeInOut'},
    {type: 'lookAt', start: manS2Path.walk0, end: F(CUT.s2c2 + 0.3), target: [1.1, 1.2, 0.4], blend: 14},
    {type: 'lookAt', start: F(CUT.s2c2 + 0.2), end: manS2Path.walk1, target: [-1.1, 1.2, -1.7], blend: 12},
    {type: 'walk', start: manS2Path.walk1, end: F(CUT.s2d + 0.95), to: DOOR_SPOT, stride: 0.4, ease: 'easeInOut'},
    {type: 'turn', start: F(CUT.s2d + 0.8), end: F(CUT.s2d + 1.3), heading: 90},
    {type: 'lean', start: F(CUT.s2d + 1.0), end: manS2Path.turn, amount: 0.35, blend: 14},
    {type: 'lookAt', start: F(CUT.s2d + 0.9), end: manS2Path.turn, target: [-6, 1.4, 0.32], blend: 12},
    {type: 'reach', start: F(CUT.s2d + 1.1), end: manS2Path.turn, side: 'left', target: [-1.36, 1.42, 0.12], ik: true, blend: 10},
    // He turns to the old man.
    {type: 'turn', start: manS2Path.turn, end: manS2Path.turn + 14, heading: -30},
    {type: 'walk', start: manS2Path.turn + 6, end: manS2Path.toElder1, to: ELDER_SPOT, stride: 0.45, ease: 'easeInOut'},
    {type: 'turn', start: manS2Path.toElder1 - 4, end: manS2Path.toElder1 + 10, heading: -90},
    {type: 'lookAt', start: manS2Path.turn + 4, end: F(CUT.s2g + 0.3), target: [1.0, 1.05, 1.4], blend: 12},
    speak('p2', 0.55),
    {type: 'face', start: F(CUT.s2e), end: F(CUT.s2g), brow: 0.3, inner: 0.6, blend: 10},
    {type: 'face', start: F(CUT.s2g - 0.3), end: 99999, brow: 0.55, inner: 0.7, wide: 0.6, blend: 8},
    {type: 'flinch', start: F(ph0('e1', 1)), end: F(ph0('e1', 1) + 0.6), strength: 0.25},
    // ...and looks to the connecting door at the front.
    {type: 'turn', start: F(CUT.s2g + 0.35), end: F(CUT.s2g + 0.95), heading: 0},
    {type: 'lookAt', start: F(CUT.s2g + 0.2), end: 99999, target: [0, 1.6, -9], blend: 10},
    {type: 'tremor', start: F(CUT.s2f), end: 99999, amount: 0.3, blend: 12},
  ],
};
const ELDER_UP = F(CUT.s2f + 0.1);
const s2Cast = (): CharacterInstance[] => [
  manS2,
  ...passengers(['suit', 'nurse', 'worker', 'teen', 'student', 'widow', 'mother'], {
    // Hidden: the teenager's eyes follow him while his head stays dead still.
    teen: followAct((f) => {
      const u = clamp((f - manS2Path.walk0) / (manS2Path.walk1 - manS2Path.walk0));
      return [lerp(-0.4, -0.28, u), 1.62, lerp(2.0, 0.75, u)];
    }, F(CUT.s2c2 + 0.45), F(CUT.s2d + 0.3), 14),
  }),
  // The old man: head down; looks up slowly, and answers.
  seated('elder', 'trainElder', R, P.elder.z, [
    {type: 'lookAt', start: -2000, end: ELDER_UP + 12, target: [0.88, 0.3, 1.4], blend: 2},
    {type: 'lookAt', start: ELDER_UP, end: 99999, target: [0.28, 1.62, 1.05], blend: 30},
    {type: 'gaze', start: ELDER_UP + 6, end: 99999, target: [0.26, 1.62, 1.05], blend: 12},
    speak('e1', 0.42),
    {type: 'face', start: ELDER_UP, end: 99999, brow: -0.1, squint: 0.25, blend: 20},
  ], 0),
];

// ---------------------------------------------------------------- S3 — the repeating train

/** He walks the same carriage again and again: entering through the rear door each time. */
const S3_ENTER = F(CUT.s3b + 0.1);
const S3_FRONT = F(CUT.s3d + 1.45);
const S3_ENTER2 = F(CUT.s3d2);
const S3_STOP = F(at('i2') + 0.2);
const TURN0 = F(CUT.s3f + 0.35);
const TURN1 = F(CUT.s3g + 2.6);
const manS3a: CharacterInstance = {
  id: 'man',
  character: 'trainMan',
  position: [0.05, -5.8],
  heading: 0,
  props: [PHONE],
  actions: [
    {type: 'grip', start: -9999, end: 99999, side: 'right', amount: 0.7, blend: 6},
    {type: 'face', start: -9999, end: 99999, brow: 0.5, inner: 0.7, wide: 0.5, blend: 8},
    {type: 'walk', start: F(CUT.s3a), end: F(CUT.s3a + 1.2), to: [0.08, -8.3], stride: 0.6},
    {type: 'reach', start: F(CUT.s3a + 1.0), end: F(CUT.s3a + 1.9), side: 'left', target: [0.3, 1.0, -8.95], ik: true, blend: 6},
    {type: 'lean', start: F(CUT.s3a + 1.1), end: F(CUT.s3a + 1.8), amount: -0.2, blend: 6},
    {type: 'walk', start: F(CUT.s3a + 1.75), end: F(CUT.s3b), to: [0.0, -10.2], stride: 0.6},
  ],
};
/** Carriage "two" (the same carriage), walked rear to front. */
const manS3b: CharacterInstance = {
  id: 'man',
  character: 'trainMan',
  position: [0, 9.6],
  heading: 0,
  props: [PHONE],
  actions: [
    {type: 'grip', start: -9999, end: 99999, side: 'right', amount: 0.7, blend: 6},
    {type: 'face', start: -9999, end: 99999, brow: 0.55, inner: 0.75, wide: 0.55, blend: 8},
    {type: 'walk', start: S3_ENTER, end: F(CUT.s3c + 0.2), to: [0.02, 5.6], stride: 0.62},
    {type: 'lookAround', start: S3_ENTER + 10, end: F(CUT.s3c + 0.4), amplitude: 35, speed: 0.6},
    {type: 'walk', start: F(CUT.s3c + 0.2), end: F(CUT.s3d), to: [0.05, 1.2], stride: 0.65},
    {type: 'lookAt', start: F(CUT.s3c + 0.1), end: F(CUT.s3d + 0.2), target: [1.1, 1.15, 1.4], blend: 10},
    {type: 'walk', start: F(CUT.s3d), end: S3_FRONT, to: [0.02, -8.7], stride: 0.8, run: false},
    {type: 'lookAt', start: F(CUT.s3d + 0.3), end: S3_FRONT, target: [0, 1.6, -9.5], blend: 8},
    {type: 'tremor', start: F(CUT.s3c), end: 99999, amount: 0.25, blend: 10},
  ],
};
/** Carriage "three": he hurries in; the intercom stops him; they all turn; he backs away, then runs. */
const BACK0 = F(CUT.s3g + 0.15);
const BACK1 = F(CUT.s3g + 1.05);
const RUN0 = F(CUT.s3g + 1.15);
const manS3c: CharacterInstance = {
  id: 'man',
  character: 'trainMan',
  position: [0, 9.6],
  heading: 0,
  props: [PHONE],
  actions: [
    {type: 'grip', start: -9999, end: 99999, side: 'right', amount: 0.75, blend: 6},
    {type: 'walk', start: S3_ENTER2, end: S3_STOP, to: [0.04, 6.0], stride: 0.75, ease: 'easeOut'},
    {type: 'face', start: -9999, end: F(at('i2')), brow: 0.55, inner: 0.75, wide: 0.5, blend: 8},
    // The voice: he looks up at the speaker.
    {type: 'lookAt', start: S3_STOP - 6, end: F(CUT.s3f + 0.6), target: [0, 2.4, 4.2], blend: 10},
    {type: 'face', start: F(at('i2')), end: TURN0, brow: 0.7, inner: 0.6, wide: 0.8, blend: 8},
    // They turn: his eyes go from one to the next.
    {type: 'lookAt', start: F(CUT.s3f + 0.5), end: 99999, target: [0, 1.25, 0.5], blend: 12},
    {type: 'gaze', start: TURN0 + 10, end: TURN0 + 28, target: [-1.08, 1.2, 3.95], blend: 3},
    {type: 'gaze', start: TURN0 + 28, end: TURN0 + 50, target: [1.08, 1.2, 3.3], blend: 3},
    {type: 'gaze', start: TURN0 + 50, end: BACK1, target: [1.08, 1.2, 1.4], blend: 3},
    {type: 'face', start: TURN0, end: 99999, brow: 0.8, inner: 0.85, wide: 1, frown: 0.2, blend: 10},
    {type: 'tremor', start: F(CUT.s3e), end: 99999, amount: 0.55, blend: 10},
    {type: 'walk', start: BACK0, end: BACK1, to: [0.0, 7.1], stride: 0.42, backward: true, ease: 'easeOut'},
    {type: 'walk', start: RUN0, end: RUN0 + 60, to: [0.0, -2.5], stride: 1.1, run: true, ease: 'easeIn'},
  ],
};
const S3_MAN_HEAD = (f: number): Vec3 => [0, 1.62, f < BACK0 ? 6.0 : 7.0];
const s3Cast = (man: CharacterInstance, opts: {turn?: boolean; bald?: boolean; girl?: boolean; poleHead?: boolean} = {}): CharacterInstance[] => {
  const turn = (n: PName): CharacterAction[] => {
    if (!opts.turn) return [];
    const p = P[n];
    const tgt: Vec3 = [0, 1.62, 6.6];
    void p;
    return [{type: 'lookAt', start: TURN0, end: 99999, target: tgt, blend: 70, maxYaw: 120}, {type: 'gaze', start: TURN0 + 30, end: 99999, target: tgt, blend: 20}];
  };
  const list = passengers(['elder', 'suit', 'nurse', 'worker', 'teen', 'student', 'widow', 'mother'], {
    elder: turn('elder'),
    suit: turn('suit'),
    nurse: turn('nurse'),
    worker: turn('worker'),
    // Hidden: a head behind the pole turns to follow him before the others.
    teen: opts.poleHead ? [{type: 'lookAt', start: F(CUT.s3d + 0.5), end: F(CUT.s3d + 3.5), target: [0.05, 1.6, -4.5], blend: 26, maxYaw: 110}] : turn('teen'),
    student: turn('student'),
    widow: turn('widow'),
    mother: turn('mother'),
  });
  if (opts.bald) list.push(seated('bald', 'trainBald', R, 4.75, turn('suit')));
  if (opts.girl) list.push({...seated('girlBg', 'trainGirl', R, -7.4, [], 1), visible: [[F(CUT.s3b), F(CUT.s3b + 1.6)]]});
  void S3_MAN_HEAD;
  return [man, ...list];
};

// ---------------------------------------------------------------- S4 — the cab

const CAB_DOOR = F(CUT.s4a + 1.2);
const DOOR_PULL = (f: number) => {
  const t = f / FPS - CUT.s4a;
  // Stuck, one heave that gives a crack, then it swings.
  return t < 0.5 ? 0 : t < 0.9 ? 0.05 * smoothstep(0.5, 0.9, t) : t < 1.25 ? 0.05 : Math.min(1, 0.05 + 0.95 * smoothstep(1.25, 2.0, t));
};
const PAPER_HAND: Vec3 = [0.42, 1.08, SUB.CAB1 + 0.62];
const manS4: CharacterInstance = {
  id: 'man',
  character: 'trainMan',
  position: [0.15, -7.9],
  heading: 0,
  props: [PHONE],
  actions: [
    {type: 'grip', start: -9999, end: F(CUT.s4a + 0.4), side: 'right', amount: 0.75, blend: 6},
    {type: 'face', start: -9999, end: F(CUT.s4d), brow: 0.6, inner: 0.7, frown: 0.5, squint: 0.2, blend: 8},
    {type: 'walk', start: F(CUT.s4a - 0.4), end: F(CUT.s4a + 0.3), to: [0.18, -8.42], stride: 0.6},
    // Both hands on the handle: he heaves.
    {type: 'reach', start: F(CUT.s4a + 0.2), end: F(CUT.s4a + 2.1), side: 'left', target: [0.3, 1.0, -8.9], ik: true, blend: 5, follow: (f) => {
      const o = DOOR_PULL(f);
      const a = -o * 1.45;
      return [-0.41 + Math.cos(a) * 0.74, 1.0, -8.97 - Math.sin(a) * 0.74];
    }},
    {type: 'grip', start: F(CUT.s4a + 0.3), end: F(CUT.s4a + 2.1), side: 'left', amount: 0.95, blend: 3},
    {type: 'lean', start: F(CUT.s4a + 0.45), end: F(CUT.s4a + 1.3), amount: -0.35, blend: 5},
    {type: 'tremor', start: F(CUT.s4a + 0.4), end: F(CUT.s4a + 1.4), amount: 0.8, blend: 4},
    {type: 'face', start: F(CUT.s4a + 0.4), end: F(CUT.s4a + 1.4), brow: -0.3, frown: 0.8, squint: 0.7, blend: 4},
    // In: the empty cab.
    {type: 'walk', start: F(CUT.s4b + 0.3), end: F(CUT.s4c + 0.9), to: [0.3, -10.55], stride: 0.42, ease: 'easeInOut'},
    {type: 'lookAround', start: F(CUT.s4b + 0.3), end: F(CUT.s4c + 0.3), amplitude: 30, speed: 0.5},
    {type: 'lookAt', start: F(CUT.s4c + 0.3), end: F(CUT.s4f + 0.2), target: PAPER_HAND, blend: 12},
    {type: 'face', start: F(CUT.s4c), end: F(CUT.s4e), brow: 0.4, inner: 0.8, blend: 10},
    {type: 'reach', start: F(CUT.s4d + 0.9), end: F(CUT.s4f + 0.1), side: 'right', target: [0.4, 1.09, SUB.CAB1 + 0.66], ik: true, blend: 12, tremble: 0.8},
    {type: 'tremor', start: F(CUT.s4d), end: 99999, amount: 0.6, blend: 10},
    // "No. No, this isn't real."
    speak('p3', 0.62),
    {type: 'face', start: F(CUT.s4e), end: F(CUT.s4f), brow: 0.5, inner: 1, frown: 0.7, wide: 0.3, blend: 8},
    {type: 'lookAt', start: F(ph0('p3', 1)) - 8, end: F(CUT.s4f + 0.1), target: [0.1, 1.5, -12], blend: 14},
    // Brakes: he grabs the desk; the lights die; the voice.
    {type: 'reach', start: F(BRAKE), end: 99999, side: 'right', target: [0.55, 1.02, SUB.CAB1 + 0.55], ik: true, blend: 4},
    {type: 'reach', start: F(BRAKE + 0.1), end: 99999, side: 'left', target: [-0.1, 1.02, SUB.CAB1 + 0.55], ik: true, blend: 5},
    {type: 'grip', start: F(BRAKE), end: 99999, side: 'right', amount: 1, blend: 3},
    {type: 'grip', start: F(BRAKE), end: 99999, side: 'left', amount: 1, blend: 3},
    {type: 'flinch', start: F(BRAKE), end: F(BRAKE + 1.0), strength: 1},
    {type: 'lean', start: F(BRAKE + 0.1), end: 99999, amount: 0.4, blend: 8},
    {type: 'lookAt', start: F(BRAKE + 0.2), end: 99999, target: [0, 2.3, -8.5], blend: 14},
    {type: 'face', start: F(BRAKE), end: 99999, brow: 0.75, inner: 0.9, wide: 0.9, blend: 6},
  ],
};

// ---------------------------------------------------------------- S5 — the station

/** Each passenger: stands, walks to a door, out onto the platform and into the fog. */
const exitWalk = (n: PName, t0: number, door: number, away: number): CharacterInstance => {
  const p = P[n];
  const f0 = F(t0);
  const stand = f0 + 16;
  const dz = door - p.z;
  const toDoor = f0 + 20 + Math.round(Math.abs(dz) * 26 + 18);
  const out = toDoor + 34;
  const gone = out + 120;
  const side = p.side;
  const acts: CharacterAction[] = [
    {type: 'sit', start: -2000, end: stand, transition: 18},
    {type: 'still', start: -2000, end: 99999, amount: 0.75, blend: 1},
    {type: 'walk', start: f0 + 20, end: toDoor, to: [side < 0 ? 0.35 : 0.55, door], stride: 0.55, ease: 'easeInOut'},
    {type: 'walk', start: toDoor, end: out, to: [2.4, door + (away > 0 ? 0.4 : -0.4)], stride: 0.6},
    {type: 'walk', start: out, end: gone, to: [4.0, door + away * 5.5], stride: 0.6},
  ];
  if (P[n].down) acts.push({type: 'lookAt', start: -2000, end: stand + 8, target: [side * -0.2, 0.3, p.z], blend: 10});
  return {id: n, character: p.c, position: seatPos(side, p.z), heading: seatHeading(side), actions: acts, visible: [[-99999, gone]]};
};
const EXITS: [PName, number, number, number][] = [
  ['teen', 71.6, 0, -1],
  ['worker', 71.9, 0, -1],
  ['nurse', 72.2, 5.6, 1],
  ['suit', 72.5, 5.6, 1],
  ['student', 72.75, -5.6, -1],
  ['widow', 73.1, -5.6, -1],
  ['mother', 73.4, 5.6, 1],
  ['elder', 74.0, 0, 1],
];
const GIRL_Z = 2.15;
const GIRL_UP = F(CUT.s6c + 0.12);
const girlS5: CharacterInstance = {
  id: 'girl',
  character: 'trainGirl',
  visible: [[F(CUT.s5c), 99999]],
  position: [SEAT_X - 0.04, GIRL_Z],
  heading: 90,
  actions: [
    {type: 'sit', start: -2000, end: 99999, transition: 1, seatHeight: 0.45},
    // Head down; small, calm; swings one foot.
    {type: 'lookAt', start: -2000, end: GIRL_UP + 14, target: [0.75, 0.25, GIRL_Z + 0.1], blend: 2},
    {type: 'smile', start: -2000, end: 99999, amount: 0.15, blend: 1},
    speak('g1', 0.42),
    // "Hi, Daddy."
    {type: 'lookAt', start: GIRL_UP, end: 99999, target: [-1.02, 1.22, 2.0], blend: 22},
    {type: 'gaze', start: GIRL_UP + 8, end: 99999, target: [-1.02, 1.22, 2.0], blend: 10},
    {type: 'smile', start: GIRL_UP + 10, end: 99999, amount: 0.55, blend: 24},
    speak('g2', 0.4),
  ],
};
const MAN_SIT_S5 = F(CUT.s5c - 0.2);
/** S5–S6: the phone rests in his lap; it buzzes; he lifts it, reads, and lowers it. */
const HOLDS_S5: Hold[] = [
  ['lap', MAN_SIT_S5 + 20, F(BUZZ + 0.3)],
  ['look', F(BUZZ + 0.3), F(CUT.s6b + 0.5)],
  ['lap', F(CUT.s6b + 0.5), 99999],
];
const manS5: CharacterInstance = {
  id: 'man',
  character: 'trainMan',
  position: [-0.62, 2.0],
  heading: 90,
  props: [phoneProp(HOLDS_S5)],
  actions: [
    {type: 'grip', start: -9999, end: 99999, side: 'right', amount: 0.7, blend: 6},
    ...armActs(HOLDS_S5, 12),
    ...restLeft(MAN_SIT_S5, 99999, 26),
    // S5b: he stands at the front, watching them go (positioned by the S5b cast below).
    {type: 'turn', start: MAN_SIT_S5 - 10, end: MAN_SIT_S5 + 10, heading: -90},
    {type: 'walk', start: MAN_SIT_S5 - 10, end: MAN_SIT_S5 + 6, to: [-SEAT_X + 0.02, 2.0], stride: 0.3, backward: true},
    {type: 'sit', start: MAN_SIT_S5 + 6, end: 99999, transition: 26},
    {type: 'face', start: -9999, end: F(CUT.s5d), brow: 0.5, inner: 0.85, blend: 10},
    {type: 'lookAt', start: -9999, end: F(CUT.s5f), target: [1.0, 0.95, GIRL_Z], blend: 14},
    {type: 'gaze', start: -9999, end: F(CUT.s5f), target: [1.0, 0.95, GIRL_Z], blend: 6},
    speak('p4', 0.5),
    {type: 'face', start: F(CUT.s5d), end: F(BUZZ), brow: 0.35, inner: 0.7, blend: 12},
    {type: 'tremor', start: -9999, end: F(CUT.s5d), amount: 0.25, blend: 10},
    // The phone buzzes: he lifts it and reads.
    {type: 'lookAt', start: F(BUZZ + 0.15), end: F(CUT.s6b + 0.6), target: [-0.66, 0.98, 2.02], blend: 10},
    {type: 'face', start: F(BUZZ + 0.4), end: F(CUT.s6b + 0.3), brow: 0.4, inner: 0.9, blend: 20},
    {type: 'tremor', start: F(CUT.s6a + 1.6), end: 99999, amount: 0.65, blend: 40},
    // He lowers it. Silence. He looks up at her.
    {type: 'face', start: F(CUT.s6b), end: 99999, brow: 0.45, inner: 1, frown: 0.85, blend: 22},
    {type: 'lookAt', start: F(CUT.s6b + 0.4), end: 99999, target: [1.0, 1.0, GIRL_Z], blend: 24},
    {type: 'gaze', start: F(CUT.s6b + 0.5), end: 99999, target: [1.0, 1.0, GIRL_Z], blend: 10},
    {type: 'eyes', start: F(CUT.s6d + 1.1), end: F(CUT.s6d + 1.6), closed: 0.6, blend: 6},
  ],
};

// ---------------------------------------------------------------- shot list

const C = CUT;
const s1Lights = (a: number, b: number, phone = 0): LightSpec[] => [
  ...strips(F(a), F(b)),
  {id: 'rim', position: [1.2, 1.7, 3.2], color: '#7d93a6', intensity: 0.35, range: 4},
  ...(phone ? [{id: 'phone', position: [-0.62, 1.05, 2.05], color: '#a8c4e8', intensity: phone, range: 0.9} as LightSpec] : []),
];

const SHOTS: Shot[] = [
  // ===== S1 — the call. No intro: straight into his face.
  {id: '1a', a: C.s1a, b: C.s1b, set: 'car', cast: s1Cast(), lights: s1Lights(C.s1a, C.s1b),
    cam: ride(glide({position: [-0.36, 1.25, 2.6], lookAt: [-1.02, 1.13, 2.04], fov: 36}, {position: [-0.46, 1.24, 2.5], lookAt: [-1.02, 1.135, 2.04], fov: 32}, F(C.s1a), F(C.s1b)))},
  {id: '1b', a: C.s1b, b: C.s1c, set: 'car', cast: s1Cast(), lights: s1Lights(C.s1b, C.s1c),
    cam: ride(fix({position: [-0.36, 1.2, 1.72], lookAt: [-1.02, 1.13, 2.02], fov: 34}))},
  {id: '1c', a: C.s1c, b: C.s1d, set: 'car', cast: s1Cast(), lights: s1Lights(C.s1c, C.s1d),
    cam: ride(glide({position: [-0.74, 1.27, 2.6], lookAt: [-1.0, 1.19, 2.1], fov: 34, near: 0.02}, {position: [-0.76, 1.26, 2.52], lookAt: [-1.0, 1.19, 2.1], fov: 32, near: 0.02}, F(C.s1c), F(C.s1d)))},
  {id: '1d', a: C.s1d, b: C.s1e, set: 'car', cast: s1Cast(), lights: s1Lights(C.s1d, C.s1e),
    cam: ride(glide({position: [-0.36, 1.22, 2.08], lookAt: [-1.02, 1.14, 2.0], fov: 33}, {position: [-0.46, 1.22, 2.06], lookAt: [-1.02, 1.145, 2.0], fov: 29}, F(C.s1d), F(C.s1e)))},
  {id: '1e', a: C.s1e, b: C.s1f, set: 'car', cast: s1Cast(), lights: s1Lights(C.s1e, C.s1f, 0.6), pix: 3,
    cam: ride(fix({position: [-0.95, 1.25, 2.04], lookAt: [-0.68, 0.85, 2.12], fov: 40, near: 0.02}))},
  {id: '1f', a: C.s1f, b: C.s1g, set: 'car', cast: s1Cast(), lights: s1Lights(C.s1f, C.s1g),
    cam: ride(glide({position: [-0.1, 1.62, 4.0], lookAt: [0.0, 1.02, -2.5], fov: 50}, {position: [-0.1, 1.6, 3.75], lookAt: [0.0, 1.02, -2.5], fov: 46}, F(C.s1f), F(C.s1g)))},
  {id: '1g', a: C.s1g, b: C.s2a, set: 'car', cast: s1Cast(), lights: s1Lights(C.s1g, C.s2a),
    cam: ride(glide({position: [-0.38, 1.22, 1.76], lookAt: [-1.02, 1.14, 2.02], fov: 33}, {position: [-0.47, 1.22, 1.8], lookAt: [-1.02, 1.145, 2.02], fov: 28}, F(C.s1g), F(C.s2a)))},

  // ===== S2 — the carriage.
  {id: '2a', a: C.s2a, b: C.s2b, set: 'car', cast: s1Cast(), lights: s1Lights(C.s2a, C.s2b, 0.5), pix: 3,
    cam: ride(fix({position: [-0.95, 1.25, 2.04], lookAt: [-0.68, 0.85, 2.12], fov: 40, near: 0.02}))},
  {id: '2b', a: C.s2b, b: C.s2c, set: 'car', cast: s2Cast(), lights: s1Lights(C.s2b, C.s2c),
    cam: ride(glide({position: [0.3, 0.75, 0.3], lookAt: [-0.85, 1.35, 2.0], fov: 56}, {position: [0.3, 0.78, 0.45], lookAt: [-0.7, 1.45, 1.9], fov: 54}, F(C.s2b), F(C.s2c)))},
  {id: '2c', a: C.s2c, b: C.s2c2, set: 'car', cast: s2Cast(), lights: s1Lights(C.s2c, C.s2c2),
    cam: ride(glide({position: [0.45, 1.5, -1.0], lookAt: [-0.4, 1.4, 1.6], fov: 50}, {position: [0.42, 1.5, -1.35], lookAt: [-0.5, 1.4, 0.9], fov: 50}, F(C.s2c), F(C.s2c2)))},
  {id: '2c2', a: C.s2c2, b: C.s2d, set: 'car', cast: s2Cast(), lights: s1Lights(C.s2c2, C.s2d),
    cam: ride(fix({position: [0.48, 1.21, -1.52], lookAt: [1.03, 1.13, -1.45], fov: 32}))},
  {id: '2d', a: C.s2d, b: C.s2e, set: 'car', cast: [...s2Cast(), reflect(manS2, L, {delay: 7})], setExtra: {figure: {z: 26, side: -1}}, lights: s1Lights(C.s2d, C.s2e),
    cam: ride(glide({position: [-0.3, 1.56, -0.38], lookAt: [-1.4, 1.45, 0.2], fov: 46}, {position: [-0.33, 1.55, -0.33], lookAt: [-1.4, 1.45, 0.2], fov: 42}, F(C.s2d), F(C.s2e)))},
  {id: '2e', a: C.s2e, b: C.s2f, set: 'car', cast: s2Cast(), lights: s1Lights(C.s2e, C.s2f),
    cam: ride(fix({position: [-0.2, 1.5, 0.05], lookAt: [1.0, 1.0, 1.45], fov: 46}))},
  {id: '2f', a: C.s2f, b: C.s2g, set: 'car', cast: s2Cast(), lights: s1Lights(C.s2f, C.s2g),
    cam: ride(glide({position: [0.42, 1.12, 1.48], lookAt: [1.03, 1.07, 1.4], fov: 34}, {position: [0.5, 1.12, 1.46], lookAt: [1.03, 1.08, 1.4], fov: 30}, F(C.s2f), F(C.s2g)))},
  {id: '2g', a: C.s2g, b: C.s2h, set: 'car', cast: s2Cast(), lights: s1Lights(C.s2g, C.s2h),
    cam: ride(fix({position: [0.0, 1.55, -0.3], lookAt: [0.28, 1.5, 1.05], fov: 36}))},
  {id: '2h', a: C.s2h, b: C.s3a, set: 'car', cast: s2Cast(), lights: s1Lights(C.s2h, C.s3a),
    cam: ride(glide({position: [0.22, 1.62, 0.6], lookAt: [0, 1.55, -9], fov: 44}, {position: [0.2, 1.62, 0.2], lookAt: [0, 1.6, -9], fov: 40}, F(C.s2h), F(C.s3a)))},

  // ===== S3 — every carriage the same.
  {id: '3a', a: C.s3a, b: C.s3b, set: 'car', cast: s3Cast(manS3a), setExtra: {front: (f) => smoothstep(F(C.s3a + 1.1), F(C.s3a + 1.7), f)}, lights: s1Lights(C.s3a, C.s3b),
    cam: ride(fix({position: [0.05, 0.95, -4.4], lookAt: [0, 1.35, -9.5], fov: 50}))},
  {id: '3b', a: C.s3b, b: C.s3c, set: 'car', cast: s3Cast(manS3b, {bald: true, girl: true}), setExtra: {rear: (f) => 1 - smoothstep(F(C.s3b + 0.9), F(C.s3b + 1.6), f)}, lights: s1Lights(C.s3b, C.s3c),
    cam: ride(glide({position: [0, 1.45, -8.5], lookAt: [0, 1.25, 9], fov: 50}, {position: [0, 1.45, -8.1], lookAt: [0, 1.25, 9], fov: 50}, F(C.s3b), F(C.s3c)))},
  {id: '3c', a: C.s3c, b: C.s3d, set: 'car', cast: s3Cast(manS3b, {bald: true}), lights: s1Lights(C.s3c, C.s3d),
    cam: ride(glide({position: [-0.55, 1.22, 0.4], lookAt: [1.05, 1.0, 1.5], fov: 44}, {position: [-0.5, 1.2, 0.55], lookAt: [1.05, 1.0, 1.45], fov: 40}, F(C.s3c), F(C.s3d)))},
  {id: '3d', a: C.s3d, b: C.s3d2, set: 'car', cast: s3Cast(manS3b, {bald: true, poleHead: true}), setExtra: {front: (f) => smoothstep(F(C.s3d + 1.0), F(C.s3d + 1.4), f)}, lights: s1Lights(C.s3d, C.s3d2),
    cam: ride(hand(glide({position: [0.15, 1.5, 3.2], lookAt: [0, 1.35, -9], fov: 54}, {position: [0.1, 1.5, 0.6], lookAt: [0, 1.4, -9], fov: 54}, F(C.s3d), F(C.s3d2)), 0.6, 2))},
  {id: '3d2', a: C.s3d2, b: C.s3e, set: 'car', cast: s3Cast(manS3c, {bald: true}), setExtra: {rear: (f) => 1 - smoothstep(F(C.s3d2 + 0.6), F(C.s3d2 + 1.0), f)}, lights: s1Lights(C.s3d2, C.s3e),
    cam: ride(hand(fix({position: [0.25, 1.2, 1.8], lookAt: [0, 1.45, 9], fov: 48}), 0.5, 3))},
  {id: '3e', a: C.s3e, b: C.s3f, set: 'car', cast: s3Cast(manS3c, {bald: true}), lights: s1Lights(C.s3e, C.s3f),
    cam: ride(glide({position: [0.14, 1.5, 5.1], lookAt: [0.02, 1.6, 6.0], fov: 40}, {position: [0.14, 1.49, 5.18], lookAt: [0.02, 1.61, 6.0], fov: 36}, F(C.s3e), F(C.s3f)))},
  {id: '3f', a: C.s3f, b: C.s3g, set: 'car', cast: s3Cast(manS3c, {bald: true, turn: true}), lights: s1Lights(C.s3f, C.s3g),
    cam: ride(glide({position: [0.52, 1.82, 7.85], lookAt: [-0.05, 1.08, 1.2], fov: 50}, {position: [0.5, 1.8, 7.7], lookAt: [-0.05, 1.08, 1.2], fov: 44}, F(C.s3f), F(C.s3g)))},
  {id: '3g', a: C.s3g, b: C.s4a, set: 'car', cast: s3Cast(manS3c, {bald: true, turn: true}), lights: s1Lights(C.s3g, C.s4a),
    cam: ride(hand(fix({position: [0.1, 1.05, 2.6], lookAt: [0, 1.5, 9], fov: 52}), 1.1, 4))},

  // ===== S4 — the cab.
  {id: '4a', a: C.s4a, b: C.s4b, set: 'cab', cast: [manS4, ...passengers(['worker', 'student'])], setExtra: {front: DOOR_PULL}, lights: [...strips(F(C.s4a), F(C.s4b)), cabLight(0.5)],
    cam: ride(hand(fix({position: [-0.95, 1.25, -7.5], lookAt: [0.1, 1.15, -8.95], fov: 50}), 0.35, 5))},
  {id: '4b', a: C.s4b, b: C.s4c, set: 'cab', cast: [manS4], setExtra: {front: () => 1}, lights: [...strips(F(C.s4b), F(C.s4c)), cabLight(0.8)], exposure: 1.05,
    cam: ride(glide({position: [-0.25, 1.7, -7.6], lookAt: [0.1, 1.2, -11.8], fov: 54}, {position: [-0.2, 1.68, -8.0], lookAt: [0.1, 1.2, -11.8], fov: 52}, F(C.s4b), F(C.s4c)))},
  {id: '4c', a: C.s4c, b: C.s4d, set: 'cab', cast: [manS4], setExtra: {front: () => 1}, lights: [...strips(F(C.s4c), F(C.s4d)), cabLight(0.9)],
    cam: ride(fix({position: [-0.72, 1.4, -11.2], lookAt: [0.3, 1.32, -10.45], fov: 46}))},
  {id: '4d', a: C.s4d, b: C.s4e, set: 'cab', cast: [manS4], setExtra: {front: () => 1}, lights: [...strips(F(C.s4d), F(C.s4e)), cabLight(0.9), {id: 'paper', position: [0.5, 1.45, SUB.CAB1 + 0.9], color: '#c8dcb4', intensity: 0.5, range: 1.2}], pix: 2,
    cam: ride(glide({position: [0.48, 1.42, SUB.CAB1 + 0.78], lookAt: [0.5, 1.03, SUB.CAB1 + 0.56], fov: 38, near: 0.02}, {position: [0.43, 1.3, SUB.CAB1 + 0.72], lookAt: [0.48, 1.03, SUB.CAB1 + 0.66], fov: 30, near: 0.02}, F(C.s4d + 0.5), F(C.s4e - 0.2), 0.8))},
  {id: '4e', a: C.s4e, b: C.s4f, set: 'cab', cast: [manS4], setExtra: {front: () => 1}, lights: [...strips(F(C.s4e), F(C.s4f)), cabLight(1.0)],
    cam: ride(glide({position: [0.24, 1.22, -11.22], lookAt: [0.3, 1.56, -10.55], fov: 38}, {position: [0.25, 1.24, -11.15], lookAt: [0.3, 1.57, -10.55], fov: 34}, F(C.s4e), F(C.s4f)))},
  {id: '4f', a: C.s4f, b: C.s4g, set: 'cab', cast: [manS4], setExtra: {front: () => 1}, lights: [...strips(F(C.s4f), F(C.s4g)), cabLight(0.9)],
    cam: ride(hand(fix({position: [-0.35, 1.6, -8.7], lookAt: [0.25, 1.25, -11.5], fov: 50}), 0.7, 6), 1.4)},
  {id: '4g', a: C.s4g, b: C.s5a, set: 'cab', cast: [manS4], setExtra: {front: () => 1}, lights: [...strips(F(C.s4g), F(C.s5a)), cabLight(0.8)],
    cam: ride(glide({position: [-0.35, 1.72, -8.55], lookAt: [0.25, 1.46, -11.8], fov: 56}, {position: [-0.3, 1.7, -8.85], lookAt: [0.25, 1.46, -11.8], fov: 52}, F(C.s4g), F(C.s5a)))},

  // ===== S5 — the station.
  {id: '5a', a: C.s5a, b: C.s5b, set: 'station', cast: [...passengers(['elder', 'suit', 'nurse', 'worker', 'teen', 'student', 'widow', 'mother']), girlS5], lights: stationLights(C.s5a, C.s5b), fog: {near: 3, far: 26, color: '#141a16'},
    cam: ride(fix({position: [-0.55, 1.38, 3.6], lookAt: [1.6, 1.25, 0.2], fov: 54}))},
  {id: '5b', a: C.s5b, b: C.s5c, set: 'station', cast: [{...manS5, position: [-0.2, -7.4], heading: 0, actions: [{type: 'grip', start: -9999, end: 99999, side: 'right', amount: 0.7, blend: 6}, {type: 'turn', start: -9999, end: 99999, heading: 180}, {type: 'lookAt', start: F(C.s5b), end: 99999, target: [1.6, 1.4, 0], blend: 20}, {type: 'face', start: -9999, end: 99999, brow: 0.6, inner: 0.85, wide: 0.4, blend: 8}, {type: 'tremor', start: -9999, end: 99999, amount: 0.3, blend: 8}]}, ...EXITS.map(([n, t, d, a]) => exitWalk(n, t, d, a)), girlS5], lights: stationLights(C.s5b, C.s5c), fog: {near: 3, far: 26, color: '#141a16'},
    cam: ride(glide({position: [-1.0, 1.22, 3.3], lookAt: [3.4, 1.3, -0.6], fov: 50}, {position: [-0.97, 1.21, 3.15], lookAt: [3.4, 1.3, -0.6], fov: 47}, F(C.s5b), F(C.s5c)), 0)},
  {id: '5c', a: C.s5c, b: C.s5d, set: 'station', cast: [manS5, girlS5], lights: stationLights(C.s5c, C.s5d), fog: {near: 3, far: 26, color: '#141a16'},
    cam: ride(glide({position: [-0.62, 1.55, 3.3], lookAt: [0.9, 0.95, 1.9], fov: 46}, {position: [-0.66, 1.42, 3.15], lookAt: [0.95, 0.9, 2.0], fov: 42}, F(C.s5c), F(C.s5d)), 0)},
  {id: '5d', a: C.s5d, b: C.s5e, set: 'station', cast: [manS5, girlS5], lights: stationLights(C.s5d, C.s5e), fog: {near: 3, far: 26, color: '#141a16'},
    cam: ride(fix({position: [-0.45, 1.2, 2.32], lookAt: [-1.02, 1.21, 2.0], fov: 32}), 0)},
  {id: '5e', a: C.s5e, b: C.s5f, set: 'station', cast: [manS5, girlS5], lights: stationLights(C.s5e, C.s5f), fog: {near: 3, far: 26, color: '#141a16'},
    cam: ride(glide({position: [0.36, 0.78, 1.9], lookAt: [1.05, 0.9, 2.15], fov: 40}, {position: [0.4, 0.77, 1.93], lookAt: [1.05, 0.9, 2.15], fov: 37}, F(C.s5e), F(C.s5f)), 0)},
  {id: '5f', a: C.s5f, b: C.s6a, set: 'station', cast: [manS5, girlS5], lights: [...stationLights(C.s5f, C.s6a), {id: 'phone', position: [-0.62, 1.0, 2.05], color: '#a8c4e8', intensity: 0.7, range: 0.9, keys: [[F(BUZZ) - 1, 0], [F(BUZZ), 1]]}], fog: {near: 3, far: 26, color: '#141a16'},
    cam: ride(fix({position: [-0.15, 1.12, 2.62], lookAt: [-0.8, 0.92, 2.02], fov: 44}), 0)},

  // ===== S6 — the message.
  {id: '6a', a: C.s6a, b: C.s6b, set: 'station', cast: [manS5, girlS5], lights: [...stationLights(C.s6a, C.s6b), {id: 'phone', position: [-0.62, 1.1, 2.05], color: '#a8c4e8', intensity: 0.6, range: 0.9}], fog: {near: 3, far: 26, color: '#141a16'}, pix: 2,
    cam: phoneCam},
  {id: '6b', a: C.s6b, b: C.s6c, set: 'station', cast: [manS5, girlS5], lights: stationLights(C.s6b, C.s6c), fog: {near: 3, far: 26, color: '#141a16'},
    cam: ride(glide({position: [-0.3, 1.18, 2.42], lookAt: [-1.0, 1.1, 2.0], fov: 40}, {position: [-0.36, 1.2, 2.38], lookAt: [-1.0, 1.15, 2.0], fov: 36}, F(C.s6b), F(C.s6c)), 0)},
  {id: '6c', a: C.s6c, b: C.s6d, set: 'station', cast: [manS5, girlS5], lights: stationLights(C.s6c, C.s6d, true), fog: {near: 3, far: 26, color: '#141a16'},
    cam: ride(glide({position: [0.38, 0.97, 1.98], lookAt: [1.05, 0.95, 2.15], fov: 34}, {position: [0.42, 0.97, 2.0], lookAt: [1.05, 0.96, 2.15], fov: 31}, F(C.s6c), F(C.s6d)), 0)},
  {id: '6d', a: C.s6d, b: C.black, set: 'station', cast: [manS5, girlS5], lights: stationLights(C.s6d, C.black), fog: {near: 3, far: 26, color: '#141a16'},
    cam: ride(glide({position: [-0.38, 1.22, 2.1], lookAt: [-1.02, 1.14, 2.0], fov: 33}, {position: [-0.46, 1.22, 2.08], lookAt: [-1.02, 1.145, 2.0], fov: 29}, F(C.s6d), F(C.black)), 0)},
];

function cabLight(k: number): LightSpec {
  return {id: 'cab', position: [0.2, 1.35, SUB.CAB1 + 0.45], color: '#8fd6a0', intensity: k, range: 2.4, keys: keysFor(F(C.s4a), F(C.s5a), (f) => (f / FPS > BRAKE ? 0.75 + 0.25 * hash(Math.floor(f / 3)) : 1))};
}
function stationLights(a: number, b: number, girlKey = false): LightSpec[] {
  return [
    ...strips(F(a), F(b), 0.9),
    {id: 'plat', position: [3.4, 3.6, 0], color: '#a9cfa0', intensity: 1.1, range: 11},
    ...(girlKey ? [{id: 'gk', position: [0.2, 1.5, 2.6], color: '#d8d0c0', intensity: 0.3, range: 1.6} as LightSpec] : []),
  ];
}
/** 6a: the camera floats over the phone screen in his trembling hand. */
function phoneCam(f: number): CameraKey {
  const t = f / FPS;
  const tr = smoothstep(C.s6a + 1.6, C.s6a + 3.5, t);
  const n = (o: number) => (noise1(t * 7 + o) - 0.5) * 0.004 * tr;
  const c: Vec3 = [-0.68, 0.85, 2.12];
  return {position: [-0.95 + n(1), 1.25 + n(2), 2.04 + n(3)], lookAt: [c[0] + n(1) * 0.5, c[1] + n(2) * 0.5, c[2]], fov: 40, near: 0.02};
}

// ---------------------------------------------------------------- scenes

const sceneOf = (s: Shot): SceneSpec => {
  const a = F(s.a);
  const b = F(s.b);
  const n = b - a;
  const params = shiftParams(setParams(s.set, s.setExtra), a);
  const caps: DialogueLine[] = CAP_LINES.filter((c) => F(c.b) > a && F(c.a) < b).map((c) => ({speaker: null, text: c.text, start: F(c.a) - a, end: F(c.b) - a, y: s.capY ?? 72}));
  return {
    id: `LT-${s.id}`,
    title: `The Last Train — ${s.id}`,
    live: true,
    fps: FPS,
    durationInFrames: n,
    width: 1080,
    height: 1920,
    environment: {
      type: 'subway',
      params: params as Record<string, unknown>,
      ambient: s.ambient ?? (s.set === 'station' ? '#323c36' : '#36403a'),
      ambientIntensity: 1,
      fog: {color: s.fog?.color ?? '#070908', near: s.fog?.near ?? 12, far: s.fog?.far ?? 46, sheets: 0},
      background: '#020303',
      lights: (s.lights ?? strips(a, b)).slice(0, 6),
    },
    characters: s.cast.map((c) => shiftInst(c, a)),
    camera: {far: 90, shots: Array.from({length: n}, (_, i) => ({type: 'fixed', start: i, end: i + 1, ...s.cam(i + a), near: s.cam(i + a).near ?? 0.05}) as CameraShot)},
    dialogue: caps,
    look: {pixelation: s.pix ?? 4, vertexSnap: 1.0, affine: 0.4, fadeIn: 0, fadeOut: 0, captions: 'pixel', exposure: s.exposure ?? 1.5, saturation: s.sat ?? 0.7, tint: '#ecf2e6', vignette: 0.5},
  };
};

const blackScene = (id: string, a: number, b: number, title = false): SceneSpec => ({
  id: `LT-${id}`,
  title: `The Last Train — ${id}`,
  live: true,
  fps: FPS,
  durationInFrames: F(b) - F(a),
  width: 1080,
  height: 1920,
  environment: {type: 'subway', params: {mirror: false, neighbours: false}, ambient: '#000000', ambientIntensity: 1, fog: {color: '#000', near: 1, far: 2, sheets: 0}, lights: []},
  characters: [],
  camera: {shots: [{type: 'fixed', start: 0, end: F(b) - F(a), position: [0, -50, 0], lookAt: [0, -60, 0], fov: 50}]},
  dialogue: [],
  look: {
    pixelation: 4,
    fadeIn: 0,
    fadeOut: 0,
    captions: 'pixel',
    cutToBlack: 0,
    ...(title
      ? {titleCard: {lines: [{text: 'THE LAST TRAIN', size: 112, spacing: 6}, {text: '008', size: 64, gap: 26, color: '#a9c79c'}, {text: 'LOSTPOLYGON STUDIOS', size: 44, gap: 120, spacing: 4, color: '#b8ae9c'}]}}
      : {}),
  },
});

export const theLastTrainScenes: SceneSpec[] = [...SHOTS.map(sceneOf), blackScene('black', C.black, C.title), blackScene('title', C.title, C.end, true)];

export const theLastTrain: EpisodeSpec = {
  id: 'TheLastTrain',
  title: '008: The Last Train',
  fps: FPS,
  live: true,
  scenes: theLastTrainScenes,
  // The soundtrack is mixed offline (scripts/mix-train.py) into stems and a master, then muxed.
  audio: {sfx: []},
};

/** Exported for the offline mixer (dumped to JSON by scripts/dump-train.ts). */
export const TRAIN_TIMELINE = {fps: FPS, VO, CUT, SILENCE, IMPACT, BRAKE, STOP, DOORS_OPEN, BUZZ, EXITS, total: C.end, s3: {S3_ENTER, S3_FRONT, S3_ENTER2, S3_STOP, TURN0, BACK0, BACK1, RUN0}, s2: {S2_STAND, ...manS2Path, ELDER_UP}, s4: {CAB_DOOR}, s5: {MAN_SIT_S5, GIRL_UP}};

// ---------------------------------------------------------------- classic cast version

/** The same film with the engine's original characters (no hi-fi faces or hands). Scene ids LTC-*. */
const classicScene = (s: SceneSpec): SceneSpec => ({
  ...s,
  id: s.id.replace(/^LT-/, 'LTC-'),
  title: `${s.title} (classic)`,
  characters: s.characters?.map((c) => ({...c, character: c.character.startsWith('train') ? `${c.character}C` : c.character})),
});
export const theLastTrainClassicScenes: SceneSpec[] = theLastTrainScenes.map(classicScene);
export const theLastTrainClassic: EpisodeSpec = {...theLastTrain, id: 'TheLastTrainClassic', title: '008: The Last Train (classic characters)', scenes: theLastTrainClassicScenes};
