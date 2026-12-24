import * as THREE from 'three';
import {evaluateRoot} from '../engine/characters/pose';
import {SG} from '../engine/environments/SnowTown';
import type {CameraKey, CameraShot, CharacterAction, CharacterInstance, DialogueLine, EpisodeSpec, LightSpec, SceneSpec, SoundCue, Vec2, Vec3} from '../engine/types';
import {TIMING} from './snowglobe-timing';

/**
 * LOSTPOLYGON 006: THE SNOW GLOBE — Christmas Eve special (about 100 s).
 *
 * One world (environment 'snowTown'): Maple Street on Christmas Eve 1998, the
 * hero house (living room with tree and fireplace, stairs, Danny's bedroom
 * upstairs), the neighbours, St. Anselm church, Pine St. Market, the woods.
 * The same town, at 1/810 scale, sits inside the snow globe; the miniature
 * Danny and the tiny families are ordinary characters placed in the globe's
 * frame (CharacterInstance.space). The sky above the town is the inside of a
 * glass dome; beyond the clouds rest five enormous fingers.
 *
 * Everything is written in EPISODE frames (30 fps) and sliced into shots; each
 * shot is its own SceneSpec (live: the spec holds functions).
 *
 *   S1  0–14    Christmas Eve. The present. The globe: church, market, Dad's truck.
 *   S2  14–37   Something moving in the miniature living room: Danny. She shakes it; the blizzard; he grabs it; the snow stops dead.
 *   S3  37–66   Tiny families. Upstairs. Tapping at the window. Five fingers beyond the clouds.
 *   S4  66–82   He drops the globe. The town tilts: furniture, cars, people, the bell.
 *   S5  82–100  A girl's voice above the sky. Her mother. Stillness. "One of them is looking at me." Black.
 */

const FPS = 30;
const fn = (s: number) => Math.round(s * FPS);
const DEG = Math.PI / 180;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a || 1));
  return t * t * (3 - 2 * t);
};
const easeIn = (t: number) => t * t;
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------------------------------------------------------------- voices (episode seconds)

type Who = 'narr' | 'sister' | 'giant';
/** [clip, who, gap after the previous speech (s)] */
const PLAN: [string, Who, number][] = [
  ['n01', 'narr', 0.35],
  ['n02', 'narr', 0.6],
  ['n03', 'narr', 0.9],
  ['s01', 'sister', 0.7],
  ['n04', 'narr', 0.6],
  ['n05', 'narr', 0.5],
  ['n06', 'narr', 0.8],
  ['n07', 'narr', 0.9],
  ['n08', 'narr', 2.2],
  ['n09', 'narr', 0.9],
  ['n10', 'narr', 1.6],
  ['n11', 'narr', 2.0],
  ['n12', 'narr', 0.5],
  ['n13', 'narr', 0.9],
  ['g01', 'giant', 0.8],
  ['w01', 'giant', 0.9],
  ['n14', 'narr', 1.2],
  ['g02', 'giant', 2.4],
];
const VOICE: {id: string; at: number; who: Who}[] = [];
{
  let end = 0;
  for (const [id, who, gap] of PLAN) {
    const sp = TIMING[id].speech ?? [0, TIMING[id].duration];
    const at = Math.max(0, end + gap - sp[0]);
    VOICE.push({id, at, who});
    end = at + sp[1];
  }
}
const at = (id: string) => VOICE.find((v) => v.id === id)!.at;
const spEnd = (id: string) => at(id) + (TIMING[id].speech ?? [0, TIMING[id].duration])[1];
/** Phrase start / end, episode frames. */
const ph0 = (id: string, i = 0) => fn(at(id) + TIMING[id].phrases![i].start);
const ph1 = (id: string, i = 0) => fn(at(id) + TIMING[id].phrases![i].end);
const AT = (id: string) => fn(at(id));

const CAPTIONS: DialogueLine[] = VOICE.flatMap((v) => {
  const ph = TIMING[v.id].phrases!;
  return ph.map((p, i) => {
    const start = fn(v.at + p.start) - 1;
    const next = i + 1 < ph.length ? fn(v.at + ph[i + 1].start) - 2 : fn(v.at + p.end + 0.4);
    return {speaker: null, text: p.text, start, end: Math.max(Math.min(next, fn(v.at + p.end + 0.7)), start + fn(0.9))};
  });
});

/** The whisper ends; the film cuts to black. */
const CUT = fn(spEnd('g02') + 0.2);
const END = CUT + fn(1.2);

// ---------------------------------------------------------------- story beats (episode frames)

const LR = ph0('n01', 1) - 4; // into the living room
const UNWRAP: [number, number] = [LR + 4, LR + 20];
const LIFT: [number, number] = [LR + 22, LR + 46];
const SHAKE_A: [number, number] = [AT('s01') - 6, AT('s01') + 24];
const SHAKE_B: [number, number] = [ph1('s01') + 6, ph1('n04', 0) + 10];
const BLIZZ = ph1('n04', 0) + 4; // the snow outside begins to thicken
const GRAB = ph0('n05', 0) + 9;
const STOP = GRAB + 6; // the snow outside stops dead
const CLEAR: [number, number] = [ph0('n05', 1) + 6, ph0('n05', 1) + 26]; // the whiteout falls away
const TURN: [number, number] = [ph0('n06', 0), ph1('n06', 0) + 14];
const STAIRS = AT('n07') - 6;
const BED = AT('n07') + fn(1.85);
const TAPS = [AT('n08') - 58, AT('n08') - 42, AT('n08') - 26];
const FINGERS = TAPS[0] - 30;
const WINDOW = ph0('n09', 0) - 30; // he steps to the window
const DROP = ph0('n11', 0) + 6;
const TILT0 = ph0('n11', 1) + 4;
const LAND = TILT0 + 22;
const BELL0 = ph0('n12', 2) - 16;
const HUSH = AT('g01'); // the chaos gives way to the voice above
const FREEZE = ph0('n14', 0) + 4; // everything stops
const LOOKUP = ph1('n14', 1) + 6;

// Snow and world controls (episode frames).
const snowTime = (f: number) => {
  // Real time until he grabs the globe; suspended mid-air until the tilt; again at the freeze.
  const s = (x: number) => x / FPS;
  if (f < STOP) return s(f);
  if (f < TILT0) return s(STOP);
  if (f < FREEZE) return s(STOP) + s(f - TILT0) * 1.4;
  return s(STOP) + s(FREEZE - TILT0) * 1.4;
};
const snow = (f: number) => {
  if (f < BLIZZ) return 0.75;
  if (f < STOP) return 0.75 + 2.4 * smooth(BLIZZ, BLIZZ + 70, f);
  if (f < TILT0) return lerp(3.15, 0.9, smooth(CLEAR[0], CLEAR[1], f));
  return 0.9 + 0.8 * smooth(TILT0, TILT0 + 60, f);
};
const whiteout = (f: number) => (f < STOP ? smooth(BLIZZ + 10, BLIZZ + 80, f) : 1 - smooth(CLEAR[0], CLEAR[1], f));
/** Degrees, downhill toward -X. */
const tilt = (f: number) => {
  if (f < TILT0) return 0;
  const up = 17 * easeIn(smooth(TILT0, TILT0 + 75, f)) + 2.2 * Math.sin((f - TILT0) / 9) * smooth(TILT0 + 40, TILT0 + 90, f) * (1 - smooth(HUSH - 30, HUSH + 20, f));
  const settle = lerp(1, 0.62, smooth(HUSH, ph1('g01', 0) + 10, f));
  const v = up * settle;
  if (f >= FREEZE) return tiltAtFreeze;
  return v;
};
const tiltAtFreeze = (() => {
  const f = FREEZE - 1;
  const up = 17 * easeIn(smooth(TILT0, TILT0 + 75, f)) + 2.2 * Math.sin((f - TILT0) / 9) * smooth(TILT0 + 40, TILT0 + 90, f) * (1 - smooth(HUSH - 30, HUSH + 20, f));
  return up * lerp(1, 0.62, smooth(HUSH, ph1('g01', 0) + 10, f));
})();
const slide = (f: number) => (f < TILT0 ? 0 : 11 * easeIn(smooth(TILT0 + 10, Math.min(FREEZE, TILT0 + 300), Math.min(f, FREEZE))));
const swing = (f: number) => (f < TILT0 || f >= FREEZE ? (f >= FREEZE ? swingAtFreeze : 0) : 14 * Math.sin((f - TILT0) / 7) * smooth(TILT0, TILT0 + 30, f) * (1 - 0.6 * smooth(HUSH, HUSH + 40, f)));
const swingAtFreeze = 14 * Math.sin((FREEZE - 1 - TILT0) / 7) * 0.4;
const bell = (f: number) => (f < BELL0 ? 0 : f >= FREEZE ? 0 : 38 * Math.sin((f - BELL0) / 11) * smooth(BELL0, BELL0 + 20, f) * (1 - smooth(HUSH - 20, HUSH + 50, f)));
const skyGlass = (f: number) => 0.15 + 0.7 * smooth(FINGERS, ph0('n10', 1), f) + 0.1 * smooth(HUSH, FREEZE, f);

// ---------------------------------------------------------------- places

const headingTo = (from: Vec2, to: Vec2) => (Math.atan2(-(to[0] - from[0]), -(to[1] - from[1])) * 180) / Math.PI;
const fwdOf = (h: number): Vec2 => [-Math.sin(h * DEG), -Math.cos(h * DEG)];
const rightOf = (h: number): Vec2 => {
  const [fx, fz] = fwdOf(h);
  return [-fz, fx];
};
/** The globe's centre sits this far above the bottom of its base. */
const GLOBE_LIFT = SG.globe.ground + 0.07;

const PR = SG.present;
const SIS: Vec2 = [0.12, -11.18];
const SIS_H = 0;
const SIS_HOLD: Vec3 = [0.12, 0.5, -11.46];
const DAN: Vec2 = [-0.62, -11.62];
const DAN_H = headingTo(DAN, [SIS_HOLD[0], SIS_HOLD[2]]);
const DAN_HOLD: Vec3 = (() => {
  const [fx, fz] = fwdOf(DAN_H);
  return [DAN[0] + fx * 0.36, 0.72, DAN[1] + fz * 0.36];
})();
const CHAIR_H = -36.7;
const DAD: Vec2 = [SG.armchair[0] + 0.598 * 0.08, SG.armchair[2] - 0.801 * 0.08];
const DAD_WIN: Vec2 = [-2.0, -10.2];

// Upstairs.
const ST = SG.stairs;
const UP = SG.hero.fl2;
const stairY = (z: number) => clamp((ST.z - z) / (ST.run * ST.n)) * UP;
const BED_DOOR: Vec2 = [2.25, -12.75];
const BED_MID: Vec2 = [1.0, -11.45];
const BED_WIN: Vec2 = [0.75, -10.05];
const BED_FALL: Vec2 = [0.05, -10.55];

// ---------------------------------------------------------------- the globe (pose in episode frames)

type Pose = {position: Vec3; rotation: Vec3};
const BOX: Vec3 = [PR[0], 0.02 + GLOBE_LIFT, PR[2]];
const rootOf = (inst: CharacterInstance, f: number) => evaluateRoot(inst, f);

/** Held in front of a character (relative to its root): forward, up, side. */
const heldBy = (inst: CharacterInstance, f: number, y: number, fwd = 0.32, side = 0.0, lift = 0): Vec3 => {
  const r = rootOf(inst, f);
  const h = (r.heading * 180) / Math.PI;
  const [fx, fz] = fwdOf(h);
  const [rx, rz] = rightOf(h);
  const ey = inst.space ? inst.space(f).position[1] : (inst.elevation ?? 0);
  return [r.pos[0] + fx * fwd + rx * side, ey + y + lift, r.pos[1] + fz * fwd + rz * side];
};

const shakeOff = (f: number, [a, b]: [number, number], k: number): {d: Vec3; r: number} => {
  const w = smooth(a, a + 4, f) * (1 - smooth(b - 4, b, f));
  if (w <= 0) return {d: [0, 0, 0], r: 0};
  const ph = (f - a) * 0.95;
  return {d: [Math.sin(ph) * 0.07 * k * w, Math.abs(Math.sin(ph * 0.5)) * 0.06 * k * w, Math.cos(ph * 1.3) * 0.02 * w], r: Math.sin(ph) * 0.3 * k * w};
};

const danny = (): CharacterInstance => DANNY;
const dannyUp = (): CharacterInstance => DANNY_UP;
const dannyBed = (): CharacterInstance => DANNY_BED;

const globePose = (f: number): Pose | null => {
  if (f < LIFT[0]) return {position: BOX, rotation: [0, 0.4, 0]};
  if (f < GRAB) {
    const t = smooth(LIFT[0], LIFT[1], f);
    let p = lerp3(BOX, SIS_HOLD, t);
    p = [p[0], p[1] + Math.sin(t * Math.PI) * 0.12, p[2]];
    const breathe = 0;
    const a = shakeOff(f, SHAKE_A, 0.8);
    const b = shakeOff(f, SHAKE_B, 1.15);
    return {position: [p[0] + a.d[0] + b.d[0], p[1] + breathe + a.d[1] + b.d[1], p[2] + a.d[2] + b.d[2]], rotation: [0, 0.4 + t * 0.35, a.r + b.r]};
  }
  if (f < STAIRS) {
    const t = smooth(GRAB, GRAB + 7, f);
    const rot = 0.75 - 2.6 * smooth(TURN[0], TURN[1], f);
    const stand = smooth(STAIRS - 26, STAIRS - 6, f);
    const held = heldBy(danny(), f, 0.72 + stand * 0.42, 0.36);
    const p = lerp3(SIS_HOLD, held, t);
    return {position: p, rotation: [0, rot, 0]};
  }
  if (f < BED) return {position: heldBy(dannyUp(), f, 1.02, 0.3), rotation: [0, -1.85, 0]};
  if (f < DROP) return {position: heldBy(dannyBed(), f, 1.05 + 0.1 * smooth(WINDOW, WINDOW + 30, f), 0.3), rotation: [0, -1.85, 0]};
  // The drop: slow, as if time thickened, then it lands and rolls downhill (-X).
  const from = heldBy(dannyBed(), DROP, 1.15, 0.3);
  if (f < LAND) {
    const t = Math.pow(clamp((f - DROP) / (LAND - DROP)), 1.35);
    return {position: [from[0] - t * 0.12, lerp(from[1], UP + GLOBE_LIFT, t), from[2] - t * 0.08], rotation: [t * 0.6, -1.85, t * 0.4]};
  }
  const roll = Math.min(1.3, 0.22 * Math.max(0, slide(f) - slide(LAND)) + (f - LAND) * 0.004);
  return {position: [from[0] - 0.12 - roll, UP + GLOBE_LIFT, from[2] - 0.08], rotation: [0.6, -1.85, 0.4 + roll / SG.globe.r]};
};
const agitation = (f: number) => {
  const a = shakeOff(f, SHAKE_A, 1).r !== 0 ? 1 : 0;
  const b = shakeOff(f, SHAKE_B, 1).r !== 0 ? 1 : 0;
  const sw = Math.max(a, b);
  const rest = 0.25 * (1 - smooth(LIFT[1] + 40, LIFT[1] + 160, f));
  return Math.max(sw, rest, f >= GRAB ? 0 : 0) * (f >= STOP && f < TILT0 ? 0 : 1) + (f >= TILT0 && f < FREEZE ? 0.6 : 0);
};

/** Town point → world point inside the globe at frame f. */
const qOf = (r: Vec3) => new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2]));
const inGlobe = (pose: Pose, p: Vec3): Vec3 => {
  const v = new THREE.Vector3(p[0] * SG.globe.scale, -SG.globe.ground + p[1] * SG.globe.scale, p[2] * SG.globe.scale).applyQuaternion(qOf(pose.rotation));
  return [pose.position[0] + v.x, pose.position[1] + v.y, pose.position[2] + v.z];
};
const miniSpace = (f: number) => {
  const pose = globePose(f) ?? {position: [0, -10, 0] as Vec3, rotation: [0, 0, 0] as Vec3};
  const origin = inGlobe(pose, [0, 0, 0]);
  return {position: origin, rotation: pose.rotation, scale: SG.globe.scale};
};
/** A static globe pose for macro shots (the globe is held still at these moments). */
const poseAt = (f: number) => globePose(f)!;

// ---------------------------------------------------------------- helpers

const speak = (id: string, gain = 0.6): CharacterAction => ({type: 'speak', start: AT(id), end: fn(at(id) + TIMING[id].duration), envelope: TIMING[id].envelope!, gain});
const fear = (start: number, end: number, k: number, blend = 14): CharacterAction => ({type: 'expression', start, end, fear: k, blend});
const smile = (start: number, end: number, amount = 0.7, blend = 14): CharacterAction => ({type: 'smile', start, end, amount, blend});
const look = (start: number, end: number, target: Vec3, blend = 10): CharacterAction => ({type: 'lookAt', start, end, target, blend});
/** Both hands on the globe (it moves; the hands follow). */
const holdGlobe = (start: number, end: number, blend = 8, w = 0.095): CharacterAction[] => (['left', 'right'] as const).map((side) => ({
  type: 'reach', ik: true, start, end, side, blend, elbow: 0.45, target: [0, 0, 0] as Vec3,
  follow: (f: number) => {
    const g = globePose(f)!.position;
    const inst = side === 'left' || side === 'right' ? null : null;
    void inst;
    return g;
  },
}));

// Hands either side of the globe, in the holder's frame.
const sideHold = (holder: () => CharacterInstance, start: number, end: number, blend = 8, w = 0.1, dy = -0.03): CharacterAction[] =>
  (['left', 'right'] as const).map((side) => ({
    type: 'reach' as const, ik: true, start, end, side, blend, elbow: 0.45, target: [0, 0, 0] as Vec3,
    follow: (f: number): Vec3 => {
      const g = globePose(f)!.position;
      const h = (rootOf(holder(), f).heading * 180) / Math.PI;
      const [rx, rz] = rightOf(h);
      const s = side === 'right' ? 1 : -1;
      // Elevated / transported characters are posed in their own space: bring the world target down.
      const hi = holder();
      const ey = (hi.elevation ?? 0) + (hi.space ? hi.space(f).position[1] : 0);
      return [g[0] + rx * w * s, g[1] + dy - ey, g[2] + rz * w * s];
    },
  }));
void holdGlobe;

// ---------------------------------------------------------------- cast (episode frames)

const SKY_UP: Vec3 = [3, 44, 34];

const DANNY: CharacterInstance = {
  id: 'danny',
  character: 'sgTeen',
  position: DAN,
  heading: DAN_H,
  visible: [[0, STAIRS]],
  actions: [
    {type: 'crouch', start: -60, end: STAIRS - 22, amount: 0.92, blend: 20},
    smile(0, ph1('n03', 1), 0.55),
    look(0, LIFT[1], [PR[0], 0.2, PR[2]], 12),
    look(LIFT[1], ph0('n03', 0) - 10, [SIS_HOLD[0], SIS_HOLD[1] + 0.2, SIS_HOLD[2] + 0.25], 12),
    // He notices: leans in close to the glass.
    {type: 'lean', start: ph0('n03', 0) - 6, end: SHAKE_A[0] - 6, amount: 0.45, blend: 16},
    look(ph0('n03', 0) - 10, SHAKE_A[0], SIS_HOLD, 8),
    fear(ph0('n03', 2), GRAB, 0.35, 20),
    {type: 'eyes', start: ph0('n03', 2) + 4, end: ph0('n03', 2) + 7, closed: 1, blend: 2},
    // Looks down at his own sweater.
    look(ph0('n03', 3) - 4, ph0('n03', 3) + 34, [DAN[0] + 0.1, 0.45, DAN[1] + 0.05], 8),
    look(ph0('n03', 3) + 34, SHAKE_A[0], SIS_HOLD, 10),
    look(SHAKE_A[0], GRAB, [SIS_HOLD[0], SIS_HOLD[1] + 0.25, SIS_HOLD[2]], 10),
    // To the window as the snow thickens.
    look(BLIZZ + 20, GRAB - 14, [-1.2, 1.4, -9.5], 14),
    fear(BLIZZ + 30, STAIRS, 0.55, 18),
    // Grabs it.
    ...sideHold(danny, GRAB - 7, STAIRS + 2, 6),
    look(GRAB - 8, STAIRS, [0, 0, 0], 6),
    {type: 'flinch', start: GRAB - 4, end: GRAB + 10, strength: 0.5},
  ].map((a) => (a.type === 'lookAt' && a.start === GRAB - 8 ? {...a, target: DAN_HOLD} : a)) as CharacterAction[],
};

const DANNY_UP: CharacterInstance = (() => {
  const from: Vec2 = [4.3, -9.9];
  const top: Vec2 = [4.3, -17.0];
  const inst: CharacterInstance = {
    id: 'dannyUp',
    character: 'sgTeen',
    position: from,
    heading: 0,
    visible: [[STAIRS - 2, BED]],
    actions: [
      {type: 'walk', start: STAIRS, end: BED - 4, to: top, run: true, stride: 0.9, ease: 'linear'},
      fear(STAIRS - 10, BED, 0.5),
      ...sideHold(() => DANNY_UP, STAIRS - 10, BED + 2, 4),
    ],
  };
  inst.space = (f: number) => {
    const r = evaluateRoot(inst, f);
    return {position: [0, stairY(r.pos[1]), 0], rotation: [0, 0, 0], scale: 1};
  };
  return inst;
})();

const DANNY_BED: CharacterInstance = {
  id: 'dannyBed',
  character: 'sgTeen',
  position: BED_DOOR,
  heading: 90,
  elevation: UP,
  visible: [[BED - 2, END]],
  actions: [
    {type: 'walk', start: BED, end: TAPS[0] + 8, to: BED_MID, stride: 0.62},
    // The taps: he freezes, turns his head to the window.
    {type: 'flinch', start: TAPS[0], end: TAPS[0] + 16, strength: 0.6},
    {type: 'turn', start: TAPS[1], end: TAPS[1] + 24, heading: headingTo(BED_MID, BED_WIN)},
    look(TAPS[0] + 2, WINDOW, [BED_WIN[0], UP + 1.5, -9.5], 6),
    fear(BED, LOOKUP, 0.6, 20),
    {type: 'walk', start: WINDOW, end: WINDOW + 48, to: BED_WIN, stride: 0.45},
    {type: 'lean', start: WINDOW + 40, end: DROP + 10, amount: 0.55, blend: 16},
    look(WINDOW + 4, ph0('n10', 0) - 6, [BED_WIN[0], UP + 1.3, 0], 10),
    // The slow look up.
    look(ph0('n10', 0) - 6, DROP + 20, SKY_UP, 40),
    fear(ph0('n10', 1), DROP + 30, 1.0, 30),
    {type: 'eyes', start: ph0('n10', 1) + 30, end: ph0('n10', 1) + 33, closed: 1, blend: 2},
    ...sideHold(() => DANNY_BED, BED - 4, DROP, 6),
    // The drop and the tilt: he staggers downhill, catches himself low by the bed.
    {type: 'flinch', start: DROP, end: DROP + 18, strength: 0.4},
    {type: 'walk', start: TILT0 + 26, end: TILT0 + 74, to: BED_FALL, backward: true, stride: 0.5},
    {type: 'crouch', start: TILT0 + 60, end: END + 60, amount: 0.95, blend: 18},
    {type: 'flinch', start: TILT0 + 70, end: TILT0 + 92, strength: 0.8},
    look(DROP + 20, ph0('n13', 0), [-1, UP + 0.4, -10.7], 14),
    look(ph0('n13', 0), END + 60, SKY_UP, 30),
    fear(ph0('n13', 1), END + 60, 0.8, 20),
    {type: 'eyes', start: FREEZE + 30, end: FREEZE + 33, closed: 1, blend: 2},
  ],
};

const SISTER: CharacterInstance = {
  id: 'sister',
  character: 'sgSister',
  position: SIS,
  heading: SIS_H,
  visible: [[0, END]],
  actions: [
    {type: 'crouch', start: -60, end: END + 60, amount: 0.85, blend: 20},
    smile(0, BLIZZ + 40, 0.9),
    look(0, LIFT[0], [PR[0], 0.1, PR[2]], 8),
    // Tearing the paper: quick alternating hands.
    {type: 'reach', ik: true, start: UNWRAP[0] - 4, end: UNWRAP[1], side: 'right', target: [PR[0] + 0.08, 0.26, PR[2] + 0.05], blend: 4, elbow: 0.4},
    {type: 'reach', ik: true, start: UNWRAP[0], end: UNWRAP[1] + 2, side: 'left', target: [PR[0] - 0.1, 0.24, PR[2] + 0.06], blend: 4, elbow: 0.4},
    ...sideHold(() => SISTER, LIFT[0], GRAB, 6, 0.1),
    look(LIFT[0], SHAKE_A[0], [SIS_HOLD[0], SIS_HOLD[1] + 0.05, SIS_HOLD[2]], 8),
    {type: 'laugh', start: SHAKE_A[0], end: SHAKE_A[1] + 6, intensity: 0.6},
    look(SHAKE_A[0], ph1('s01'), [DAN[0], 1.0, DAN[1]], 10),
    speak('s01', 0.75),
    look(ph1('s01'), GRAB, [SIS_HOLD[0], SIS_HOLD[1], SIS_HOLD[2]], 8),
    {type: 'flinch', start: GRAB - 2, end: GRAB + 14, strength: 0.7},
    look(GRAB + 4, STAIRS, [DAN[0], 1.0, DAN[1]], 10),
    fear(GRAB, END + 60, 0.4, 30),
    look(STAIRS, TILT0, [4.0, 1.4, -11.2], 20),
    // The tilt: she grabs the couch side, looks up.
    {type: 'flinch', start: TILT0 + 10, end: TILT0 + 40, strength: 0.9},
    fear(TILT0, END + 60, 1.0, 20),
    look(TILT0 + 30, END + 60, [0, 6, -11], 30),
  ],
};

const DAD_INST: CharacterInstance = {
  id: 'dad',
  character: 'sgDad',
  position: DAD,
  heading: CHAIR_H,
  visible: [[0, END]],
  actions: [
    {type: 'sit', start: -60, end: BLIZZ + 36, seatHeight: 0.44, transition: 22},
    smile(0, BLIZZ + 20, 0.6),
    look(0, BLIZZ + 10, [SIS[0], 0.6, SIS[1]], 14),
    {type: 'laugh', start: SHAKE_A[0] + 4, end: SHAKE_A[1] + 10, intensity: 0.4},
    // The blizzard: he gets up and goes to the window.
    look(BLIZZ + 10, STAIRS, [-1.2, 1.4, -8.0], 16),
    {type: 'walk', start: BLIZZ + 50, end: BLIZZ + 100, to: DAD_WIN, stride: 0.6},
    {type: 'turn', start: BLIZZ + 100, end: BLIZZ + 120, heading: 180},
    fear(BLIZZ + 40, END + 60, 0.4, 30),
    look(GRAB, STAIRS, [DAN[0], 0.9, DAN[1]], 14),
    // The tilt: he braces and pulls her close.
    {type: 'walk', start: TILT0 + 20, end: TILT0 + 70, to: [-0.6, -11.0], stride: 0.6},
    {type: 'crouch', start: TILT0 + 60, end: END + 60, amount: 0.7, blend: 18},
    {type: 'reach', ik: true, start: TILT0 + 70, end: END + 60, side: 'left', target: [SIS[0] - 0.05, 0.7, SIS[1] + 0.05], blend: 10, elbow: 0.5},
    fear(TILT0, END + 60, 0.9, 20),
    look(TILT0 + 40, END + 60, [0, 6, -11], 30),
  ],
};

// The miniature Danny: in the miniature living room, then he looks up at us.
const MINI_DAN: CharacterInstance = {
  id: 'miniDanny',
  character: 'sgTeen',
  position: [1.2, -13.2],
  heading: 90,
  visible: [[LIFT[1], STAIRS]],
  space: miniSpace,
  actions: [
    {type: 'walk', start: ph0('n03', 0) - 30, end: ph0('n03', 2) - 8, to: [-0.4, -11.6], stride: 0.6},
    {type: 'turn', start: ph0('n03', 2) - 8, end: ph0('n03', 2) + 14, heading: 180},
    look(ph0('n03', 2) - 2, STAIRS, [-0.55, 1.95, -9.0], 12),
    fear(ph0('n03', 3), STAIRS, 0.15, 20),
  ],
};

// Tiny families inside the miniature houses (diorama rooms).
const D0 = SG.dioramas[0];
const D1 = SG.dioramas[1];
const tiny = (id: string, character: string, pos: Vec2, heading: number, actions: CharacterAction[]): CharacterInstance => ({id, character, position: pos, heading, visible: [[LIFT[1], STAIRS]], space: miniSpace, actions});
const sway = (start: number, end: number): CharacterAction => ({type: 'lookAround', start, end, amplitude: 0.25, speed: 0.6});
const TINY: CharacterInstance[] = [
  tiny('t0a', 'sgTownA', [D0.x - 1.3, D0.z - 1.5], 160, [smile(0, END, 0.8), {type: 'laugh', start: TURN[0], end: TURN[1] + 90, intensity: 0.7}, {type: 'reach', start: TURN[0] + 20, end: TURN[1] + 80, side: 'right', target: [D0.x - 0.9, 1.6, D0.z - 1.2], blend: 12, ik: true}]),
  tiny('t0b', 'sgTownB', [D0.x + 0.1, D0.z - 1.7], 200, [smile(0, END, 0.8), sway(0, END), look(0, END, [D0.x - 1.3, 1.6, D0.z - 1.5])]),
  tiny('t0c', 'sgKid', [D0.x + 0.9, D0.z - 2.1], 150, [smile(0, END, 1), {type: 'laugh', start: TURN[0] + 30, end: TURN[1] + 120, intensity: 1}]),
  tiny('t1a', 'sgGran', [D1.x - 0.4, D1.z + 1.6], 0, [{type: 'sit', start: -60, end: END, seatHeight: 0.46}, smile(0, END, 0.8), look(0, END, [D1.x + 1.1, 0.9, D1.z + 2.2])]),
  tiny('t1b', 'sgTownE', [D1.x - 1.2, D1.z + 1.9], -20, [smile(0, END, 0.7), {type: 'laugh', start: ph0('n06', 2) - 20, end: ph0('n06', 2) + 70, intensity: 0.6}]),
  tiny('t1c', 'sgKid', [D1.x + 0.9, D1.z + 1.3], 20, [smile(0, END, 1), sway(0, END)]),
];

// Neighbours on the street.
const street = (id: string, character: string, pos: Vec2, heading: number, actions: CharacterAction[]): CharacterInstance => ({id, character, position: pos, heading, actions});
const RUN = TILT0 + 40;
const NEIGHBOURS: CharacterInstance[] = [
  street('n1', 'sgTownA', [-3.4, -4.7], 20, [smile(0, TILT0, 0.6), look(0, TILT0, [-2.4, 1.6, -4.4]), {type: 'flinch', start: TILT0 + 8, end: TILT0 + 30, strength: 0.8}, {type: 'walk', start: RUN, end: RUN + 100, to: [-11.5, -4.3], run: true, stride: 1.0}, fear(TILT0, END, 1), look(FREEZE, END, [-11, 40, 30], 20)]),
  street('n2', 'sgTownB', [-2.4, -4.5], -60, [smile(0, TILT0, 0.7), look(0, TILT0, [-3.4, 1.7, -4.7]), {type: 'walk', start: RUN + 6, end: RUN + 110, to: [-10.4, -3.6], run: true, stride: 1.0}, fear(TILT0, END, 1), look(FREEZE, END, [-10, 40, 30], 20)]),
  street('n3', 'sgTownC', [9.5, 4.6], 90, [{type: 'walk', start: 0, end: fn(9), to: [2.5, 4.6], stride: 0.7}, {type: 'walk', start: RUN + 3, end: RUN + 105, to: [-6.0, 4.0], run: true, stride: 1.0}, fear(TILT0, END, 1), look(FREEZE, END, [-6, 40, 30], 20)]),
  street('n4', 'sgKid', [10.3, 5.1], 90, [{type: 'walk', start: 0, end: fn(9), to: [3.3, 5.1], stride: 0.55}, smile(0, TILT0, 1), {type: 'walk', start: RUN + 10, end: RUN + 110, to: [-5.2, 4.4], run: true, stride: 0.8}, fear(TILT0, END, 1), look(FREEZE, END, [-5, 40, 30], 20)]),
  street('n5', 'sgTownD', [16.5, -4.6], -90, [{type: 'walk', start: RUN - 10, end: RUN + 120, to: [7.5, -3.0], run: true, stride: 1.0}, fear(TILT0, END, 1), look(FREEZE, END, [7, 40, 30], 20)]),
  street('n6', 'sgTownE', [-14, 4.7], 160, [{type: 'walk', start: RUN - 4, end: RUN + 110, to: [-21, 2.2], run: true, stride: 1.0}, fear(TILT0, END, 1), look(FREEZE, END, [-21, 40, 30], 20)]),
];

// ---------------------------------------------------------------- lights

const L = {
  moon: (k = 0.9): LightSpec => ({id: 'moon', position: [-20, 60, 30], color: '#9ab0d8', intensity: k, range: 200}),
  fire: (k = 1.4): LightSpec => ({id: 'fire', position: [-4.2, 0.6, -12], color: '#ff8a3a', intensity: k, range: 5.5, flicker: 'candle'}),
  lamp: (k = 1.0): LightSpec => ({id: 'lamp', position: [0.4, 1.2, -13.9], color: '#ffc890', intensity: k, range: 5}),
  tree: (k = 0.8): LightSpec => ({id: 'tree', position: [1.4, 1.3, -10.9], color: '#ffb080', intensity: k, range: 3.8}),
  ceil: (k = 0.6): LightSpec => ({id: 'ceil', position: [-1.2, 2.5, -12], color: '#ffd8b0', intensity: k, range: 5}),
  bed: (k = 0.9): LightSpec => ({id: 'bed', position: [0.85, 3.8, -13.6], color: '#ffd8a0', intensity: k, range: 4.5}),
  desk: (k = 0.6): LightSpec => ({id: 'desk', position: [1.9, 4.0, -12.0], color: '#ffe0b0', intensity: k, range: 3.5}),
  hall: (k = 0.8): LightSpec => ({id: 'hall', position: [4.3, 2.6, -12.5], color: '#ffd8a0', intensity: k, range: 5.5}),
  /** The warm glow of the giant fingers through the sky. */
  giant: (k = 0.7): LightSpec => ({id: 'giant', position: [6, 40, 40], color: '#ffc0a0', intensity: k, range: 120, keys: [[-1e5, 0], [FINGERS, 0], [ph0('n10', 1), 1], [1e5, 1]]}),
  lampPost: (p: Vec3, k = 1.0): LightSpec => ({id: `lp${p[0]}`, position: p, color: '#ffcf80', intensity: k, range: 12}),
  window: (p: Vec3, k = 0.8, c = '#ffc890'): LightSpec => ({id: `w${p[0]}_${p[2]}`, position: p, color: c, intensity: k, range: 7}),
  church: (k = 1.0): LightSpec => ({id: 'church', position: [44, 6, -2], color: '#ffd8a0', intensity: k, range: 18}),
  /** Warm glow of the hand through the bedroom window, on his face. */
  faceGlow: (k = 0.9): LightSpec => ({id: 'faceGlow', position: [0.85, UP + 1.9, -9.35], color: '#ffc0a4', intensity: k, range: 2.6, keys: [[-1e5, 0], [FINGERS, 0], [ph0('n10', 1), 1], [1e5, 1]]}),
  /** A small key light on the globe for the macro shots (the room's light, gathered by the glass). */
  globeKey: (p: Vec3, k = 0.9, range = 0.5): LightSpec => ({id: 'gkey', position: p, color: '#ffe0c0', intensity: k, range}),
};

// ---------------------------------------------------------------- shots

type Kind = 'int' | 'bed' | 'ext' | 'macro' | 'stairs' | 'black';
type Show = 'town' | 'interior' | 'sky' | 'snow';
interface Seg {
  id: string;
  /** Episode frames [start, end). */
  a: number;
  b: number;
  kind: Kind;
  shots: CameraShot[];
  cast: CharacterInstance[];
  lights: LightSpec[];
  show?: Show[];
  far?: number;
  handheld?: number;
  exposure?: number;
  globe?: boolean;
}
const cam = (position: Vec3, lookAt: Vec3, fov: number, extra: Partial<CameraKey> = {}): CameraKey => ({position, lookAt, fov, ...extra});
const fix = (c: CameraKey): CameraShot => ({type: 'fixed', start: 0, end: 1, ...c});
const mv = (from: CameraKey, to: CameraKey, ease: 'linear' | 'easeOut' | 'easeInOut' | 'easeIn' = 'easeInOut'): CameraShot => ({type: 'move', start: 0, end: 1, from, to, ease});

const MOOD: Record<Exclude<Kind, 'black'>, {ambient: string; amb: number; fog: {color: string; near: number; far: number}; exposure: number; show: Show[]}> = {
  int: {ambient: '#4a4250', amb: 1, fog: {color: '#1a2438', near: 30, far: 160}, exposure: 1.25, show: ['town', 'interior', 'sky', 'snow']},
  bed: {ambient: '#3e4458', amb: 1, fog: {color: '#1a2438', near: 30, far: 160}, exposure: 1.3, show: ['town', 'interior', 'sky', 'snow']},
  stairs: {ambient: '#4a4250', amb: 1, fog: {color: '#1a2438', near: 30, far: 160}, exposure: 1.25, show: ['interior']},
  ext: {ambient: '#8a96b4', amb: 1, fog: {color: '#1a2438', near: 30, far: 160}, exposure: 1.3, show: ['town', 'interior', 'sky', 'snow']},
  macro: {ambient: '#4a4250', amb: 1, fog: {color: '#1a2438', near: 30, far: 160}, exposure: 1.3, show: ['interior']},
};

const envParams = (o: number, s: Seg) => {
  const w = <T,>(g: (f: number) => T) => (f: number) => g(f + o);
  return {
    show: s.show ?? MOOD[s.kind as Exclude<Kind, 'black'>].show,
    snow: w(snow),
    whiteout: s.kind === 'ext' || s.kind === 'int' || s.kind === 'bed' ? w(whiteout) : () => 0,
    snowTime: w(snowTime),
    tilt: w(tilt),
    slide: w(slide),
    swing: w(swing),
    bell: w(bell),
    fingers: FINGERS - o,
    skyGlass: w(skyGlass),
    unwrap: w((f: number) => smooth(UNWRAP[0], UNWRAP[1], f)),
    curtains: () => 1,
    globe: s.globe === false ? undefined : {pose: w(globePose), agitation: w(agitation)},
  };
};

const shiftInst = (c: CharacterInstance, o: number): CharacterInstance => ({
  ...c,
  actions: c.actions.map((a) => {
    const b = {...a, start: a.start - o, end: a.end - o};
    if (b.type === 'reach' && b.follow) {
      const g = b.follow;
      return {...b, follow: (f: number) => g(f + o)};
    }
    return b;
  }),
  visible: c.visible?.map(([a, b]) => [a - o, b - o] as [number, number]),
  space: c.space ? (f: number) => c.space!(f + o) : undefined,
});

/** Depth precision: a near plane as far out as each shot allows (keys that set their own keep it). */
const withNear = (c: CameraShot, near: number): CameraShot => {
  if (c.type === 'fixed') return {...c, near: c.near ?? near};
  if (c.type === 'move') return {...c, from: {...c.from, near: c.from.near ?? near}, to: {...c.to, near: c.to.near ?? near}};
  return {...c, near: c.near ?? near};
};
const seg = (s: Seg): SceneSpec => {
  const o = s.a;
  const n = s.b - s.a;
  const m = s.kind === 'black' ? MOOD.int : MOOD[s.kind];
  return {
    id: `SG-${s.id}`,
    title: `The Snow Globe — ${s.id}`,
    live: true,
    fps: FPS,
    durationInFrames: n,
    width: 1080,
    height: 1920,
    environment: {
      type: 'snowTown',
      params: s.kind === 'black' ? {show: []} : envParams(o, s),
      ambient: s.kind === 'black' ? '#000000' : m.ambient,
      ambientIntensity: m.amb,
      fog: {...m.fog, sheets: 0} as never,
      background: '#0c1220',
      lights: s.kind === 'black' ? [] : s.lights,
    },
    characters: s.kind === 'black' ? [] : s.cast.map((c) => shiftInst(c, o)),
    camera: {far: s.far ?? 150, handheld: s.handheld ?? 0, shots: s.kind === 'black' ? [{type: 'fixed', start: 0, end: n, position: [0, -50, 0], lookAt: [0, -60, 0], fov: 50}] : s.shots.map((c) => withNear({...c, start: 0, end: n} as CameraShot, s.kind === 'macro' ? 0.002 : 0.1))},
    dialogue: CAPTIONS.map((c) => ({...c, start: c.start - s.a, end: c.end - s.a})).filter((c) => c.end > 0 && c.start < n),
    look: {pixelation: 4, vertexSnap: s.kind === 'macro' ? 3 : 1.0, affine: 0.4, fadeIn: 0, fadeOut: 0, captions: 'pixel', exposure: s.exposure ?? m.exposure, ...(s.kind === 'black' ? {cutToBlack: 0} : {})},
  };
};

// Cast groups.
const LIVING = [DANNY, SISTER, DAD_INST];
const MINI = [MINI_DAN, ...TINY];
const LR_LIGHTS = (k = 1) => [L.fire(1.4 * k), L.lamp(1.0 * k), L.tree(0.8 * k), L.ceil(0.55 * k), L.moon(0.7)];
const BED_LIGHTS = (k = 1) => [L.bed(0.9 * k), L.desk(0.6 * k), L.hall(0.5), L.moon(0.7), L.giant(0.55), L.faceGlow(0.9)];
const EXT_LIGHTS = (extra: LightSpec[] = []) => [L.moon(0.9), L.lampPost([2, 4.6, 4.6], 1.0), L.window([0, 1.6, -8.6], 0.9), ...extra].slice(0, 6);

// Macro cameras (computed from the held globe at the moment of the shot).
const macro = (f: number, eye: Vec3, at: Vec3, fov = 46): CameraKey => ({...cam(inGlobe(poseAt(f), eye), inGlobe(poseAt(f), at), fov), near: 0.002});
const MACRO_FAR = 2.5;

// Times of the cuts (episode frames).
const C = {
  a: 0,
  b: LR,
  c: ph0('n01', 2) - 4,
  d: ph0('n01', 2) + 22,
  e: ph0('n01', 3) - 6,
  f: ph0('n01', 3) + 40,
  g: AT('n02') - 10,
  h: ph0('n03', 0) - 6,
  i: ph0('n03', 1),
  j: ph0('n03', 2) - 10,
  k: ph0('n03', 3) - 2,
  l: ph0('n03', 3) + 44,
  m: SHAKE_A[0] - 10,
  n: ph0('n04', 0) - 4,
  o: ph1('n04', 0) + 18,
  p: ph0('n04', 2) - 8,
  q: ph0('n05', 0) - 12,
  r: ph0('n05', 1) - 6,
  s: ph0('n06', 0) - 6,
  t: ph0('n06', 1) - 6,
  u: ph0('n06', 2) - 4,
  v: ph1('n06', 2) - 14,
  w: STAIRS,
  x: BED,
  y: AT('n08') - 8,
  z: ph0('n08', 1) - 8,
  aa: ph1('n08', 1) + 10,
  ab: ph0('n10', 0) - 34,
  ac: ph0('n10', 2) - 2,
  ad: ph1('n10', 2) + 16,
  ae: ph0('n11', 0) - 6,
  af: ph0('n11', 1) - 4,
  ag: ph0('n12', 0) - 6,
  ah: ph0('n12', 1) - 6,
  ai: ph0('n12', 2) - 8,
  aj: ph0('n13', 0) + 4,
  ak: ph0('n13', 1) - 6,
  al: AT('g01') - 6,
  am: AT('w01') - 4,
  an: FREEZE - 8,
  ao: ph0('n14', 1) - 10,
  ap: AT('g02') - 6,
  aq: CUT,
  ar: END,
};

const HOLD_F = LIFT[1] + 30; // the globe is still in her hands for the macro shots
/** Mini Danny's key: a soft light in the miniature living room (about 10 town-metres of reach). */
const MINI_ME_LIGHTS = () => [...LR_LIGHTS(), L.globeKey(inGlobe(poseAt(LIFT[1] + 30), [-0.3, 2.4, -8.6]), 0.5, 12 * SG.globe.scale)];
const G0 = poseAt(HOLD_F).position;
const GD = poseAt(TURN[1] + 10).position;

const SEGS: Seg[] = [
  // ---- S1: Christmas Eve.
  {id: '01-town', a: C.a, b: C.b, kind: 'ext', cast: NEIGHBOURS.slice(0, 4), lights: EXT_LIGHTS([L.lampPost([-8, 4.6, -4.6], 1.0), L.church(0.8)]), globe: false,
    shots: [mv(cam([-16, 15, 22], [2, 2, -8], 52), cam([-6.5, 4.2, 9], [0.5, 2.6, -9.5], 52), 'easeInOut')]},
  {id: '02-present', a: C.b, b: C.c, kind: 'int', cast: LIVING, lights: LR_LIGHTS(),
    shots: [mv(cam([1.15, 1.1, -13.4], [-0.15, 0.45, -11.35], 52), cam([0.95, 1.0, -13.0], [-0.05, 0.45, -11.4], 48))]},
  {id: '03-mini-church', a: C.c, b: C.d, kind: 'macro', cast: MINI, lights: LR_LIGHTS(), far: MACRO_FAR,
    shots: [mv(macro(HOLD_F, [30, 2.4, 6], [44, 9, -10], 50), macro(HOLD_F, [32, 2.0, 4.0], [44, 10, -10], 50), 'linear')]},
  {id: '04-mini-market', a: C.d, b: C.e, kind: 'macro', cast: MINI, lights: LR_LIGHTS(), far: MACRO_FAR,
    shots: [mv(macro(HOLD_F, [-32, 4.0, -0.5], [-40, 2.2, 12], 52), macro(HOLD_F, [-33.5, 3.6, 1.0], [-40, 2.2, 12], 52), 'linear')]},
  {id: '05-mini-truck', a: C.e, b: C.f, kind: 'macro', cast: MINI, lights: LR_LIGHTS(), far: MACRO_FAR,
    shots: [mv(macro(HOLD_F, [13, 1.6, 1.5], [5, 2.2, -9], 50), macro(HOLD_F, [11.5, 1.5, -0.5], [5, 2.2, -9], 50), 'linear')]},
  {id: '06-real-truck', a: C.f, b: C.g, kind: 'ext', cast: [NEIGHBOURS[2], NEIGHBOURS[3]], lights: EXT_LIGHTS([L.window([7.6, 1.5, -7.2], 0.6), L.lampPost([10, 4.6, -4.6], 1.0)]), globe: false,
    shots: [mv(cam([11.5, 1.5, -0.5], [5, 2.2, -9], 50), cam([10.5, 1.5, -1.5], [5, 2.3, -9], 50), 'linear')]},
  {id: '07-family', a: C.g, b: C.h, kind: 'int', cast: LIVING, lights: LR_LIGHTS(),
    shots: [mv(cam([2.0, 1.65, -14.05], [-1.4, 0.65, -11.2], 62), cam([1.85, 1.55, -13.9], [-1.4, 0.65, -11.2], 60))]},
  // ---- S2: something moving.
  {id: '08-notice', a: C.h, b: C.i, kind: 'int', cast: LIVING, lights: LR_LIGHTS(),
    shots: [mv(cam([0.75, 0.95, -12.2], [-0.5, 0.95, -11.6], 40), cam([0.6, 0.93, -12.05], [-0.5, 0.95, -11.6], 36))]},
  {id: '09-mini-window', a: C.i, b: C.j, kind: 'macro', cast: MINI, lights: MINI_ME_LIGHTS(), far: MACRO_FAR,
    shots: [mv(macro(HOLD_F, [-1.3, 2.2, 6], [-1.3, 1.4, -10], 44), macro(HOLD_F, [-1.3, 1.6, -7.6], [-0.6, 1.2, -12], 44), 'easeInOut')]},
  {id: '10-mini-me', a: C.j, b: C.k, kind: 'macro', cast: MINI, lights: MINI_ME_LIGHTS(), far: MACRO_FAR,
    shots: [mv(macro(HOLD_F, [-0.9, 1.5, -9.0], [-0.4, 1.4, -11.6], 40), macro(HOLD_F, [-0.7, 1.45, -9.7], [-0.4, 1.45, -11.6], 38), 'linear')]},
  {id: '11-sweater', a: C.k, b: C.l, kind: 'int', cast: LIVING, lights: LR_LIGHTS(),
    shots: [mv(cam([0.85, 1.05, -12.1], [-0.6, 0.85, -11.6], 50), cam([0.75, 1.0, -12.0], [-0.6, 0.8, -11.6], 46))]},
  {id: '12-mini-looks', a: C.l, b: C.m, kind: 'macro', cast: MINI, lights: MINI_ME_LIGHTS(), far: MACRO_FAR,
    shots: [mv(macro(HOLD_F, [-0.35, 0.95, -9.75], [-0.4, 1.55, -11.6], 44), macro(HOLD_F, [-0.37, 1.0, -10.0], [-0.4, 1.55, -11.6], 40), 'linear')]},
  {id: '13-shake', a: C.m, b: C.n, kind: 'int', cast: LIVING, lights: LR_LIGHTS(),
    shots: [mv(cam([0.75, 1.0, -12.75], [0.0, 0.6, -11.3], 50), cam([0.65, 0.95, -12.6], [0.0, 0.6, -11.3], 48))]},
  {id: '14-globe-shake', a: C.n, b: C.o, kind: 'macro', cast: LIVING, lights: LR_LIGHTS(), far: 30,
    shots: [fix(cam([0.12, 0.62, -12.0], [0.12, 0.52, -11.46], 40, {near: 0.01}))]},
  {id: '15-window', a: C.o, b: C.p, kind: 'int', cast: LIVING, lights: LR_LIGHTS(),
    shots: [mv(cam([-0.6, 1.5, -13.6], [-1.6, 1.4, -9.5], 54), cam([-0.8, 1.5, -13.0], [-1.6, 1.45, -9.5], 52))]},
  {id: '16-whiteout', a: C.p, b: C.q, kind: 'ext', cast: [], lights: EXT_LIGHTS(), globe: false,
    shots: [mv(cam([-1.2, 1.6, -6.5], [-1.0, 1.8, 12], 58), cam([-1.2, 1.6, -5.8], [-1.0, 1.8, 12], 58), 'linear')]},
  {id: '17-grab', a: C.q, b: C.r, kind: 'int', cast: LIVING, lights: LR_LIGHTS(),
    shots: [mv(cam([1.2, 1.2, -12.9], [-0.25, 0.65, -11.5], 46), cam([1.1, 1.15, -12.8], [-0.3, 0.7, -11.55], 44))]},
  {id: '18-stopped', a: C.r, b: C.s, kind: 'int', cast: [DAD_INST], lights: LR_LIGHTS(),
    shots: [mv(cam([-0.55, 1.45, -10.5], [-1.9, 1.7, 6], 50), cam([-0.6, 1.45, -10.1], [-1.9, 1.7, 6], 48), 'linear')]},
  // ---- S3: tiny people; upstairs; the fingers.
  {id: '19-turn', a: C.s, b: C.t, kind: 'int', cast: LIVING, lights: LR_LIGHTS(),
    shots: [mv(cam([GD[0] + 0.55, GD[1] + 0.12, GD[2] - 0.35], GD, 38, {near: 0.02}), cam([GD[0] + 0.45, GD[1] + 0.1, GD[2] - 0.28], GD, 36, {near: 0.02}))]},
  {id: '20-tiny-a', a: C.t, b: C.u, kind: 'macro', cast: MINI, lights: LR_LIGHTS(), far: MACRO_FAR,
    shots: [mv(macro(TURN[1] + 10, [D0.x - 0.4, 1.3, D0.z + 5.0], [D0.x - 0.4, 1.1, D0.z - 2], 48), macro(TURN[1] + 10, [D0.x - 0.4, 1.3, D0.z + 3.8], [D0.x - 0.4, 1.1, D0.z - 2], 48), 'linear')]},
  {id: '21-tiny-b', a: C.u, b: C.v, kind: 'macro', cast: MINI, lights: LR_LIGHTS(), far: MACRO_FAR,
    shots: [mv(macro(TURN[1] + 10, [D1.x, 1.5, D1.z - 3.8], [D1.x, 1.1, D1.z + 2], 44), macro(TURN[1] + 10, [D1.x + 0.1, 1.45, D1.z - 2.6], [D1.x, 1.1, D1.z + 2], 44), 'linear')]},
  {id: '22-uneasy', a: C.v, b: C.w, kind: 'int', cast: LIVING, lights: LR_LIGHTS(),
    shots: [mv(cam([1.3, 1.1, -12.45], [-0.62, 0.95, -11.62], 44), cam([1.35, 1.25, -12.5], [-0.62, 1.3, -11.62], 46))]},
  {id: '23-stairs', a: C.w, b: C.x, kind: 'stairs', cast: [DANNY_UP], lights: [L.hall(1.0), L.lamp(0.6), L.ceil(0.5), L.moon(0.5)],
    shots: [mv(cam([4.3, 0.9, -9.7], [4.3, 2.2, -14], 64), cam([4.3, 1.1, -10.0], [4.3, 3.4, -15.5], 62), 'linear')]},
  {id: '24-bedroom', a: C.x, b: C.y, kind: 'bed', cast: [DANNY_BED], lights: BED_LIGHTS(),
    shots: [mv(cam([-0.6, UP + 1.55, -13.6], [1.6, UP + 1.1, -11.8], 58), cam([-0.6, UP + 1.5, -13.6], [0.9, UP + 1.2, -11.0], 58), 'easeInOut')]},
  {id: '25-tap', a: C.y, b: C.z, kind: 'bed', cast: [DANNY_BED], lights: BED_LIGHTS(),
    shots: [mv(cam([1.9, UP + 1.6, -12.7], [0.75, UP + 1.3, -9.6], 54), cam([1.75, UP + 1.55, -12.4], [0.75, UP + 1.35, -9.6], 52))]},
  {id: '26-second-floor', a: C.z, b: C.aa, kind: 'ext', cast: [], lights: EXT_LIGHTS([L.window([0.75, 4.3, -9.0], 0.7)]), globe: false,
    shots: [mv(cam([2.8, 1.4, -1.2], [0.6, 4.2, -9.5], 52), cam([2.6, 1.4, -1.8], [0.6, 4.3, -9.5], 50), 'linear')]},
  {id: '27-to-window', a: C.aa, b: C.ab, kind: 'bed', cast: [DANNY_BED], lights: BED_LIGHTS(),
    shots: [mv(cam([-0.4, UP + 1.45, -11.3], [0.9, UP + 1.5, -10.0], 50), cam([-0.25, UP + 1.45, -11.0], [0.8, UP + 1.55, -9.9], 48))]},
  {id: '28-look-up', a: C.ab, b: C.ac, kind: 'bed', cast: [DANNY_BED], lights: BED_LIGHTS(), handheld: 0.0015,
    shots: [mv(cam([0.75, UP + 1.55, -9.75], [0.9, UP + 1.2, 8], 62, {near: 0.02}), cam([0.75, UP + 1.5, -9.75], SKY_UP, 70, {near: 0.02}), 'easeInOut')]},
  {id: '29-wide-fingers', a: C.ac, b: C.ad, kind: 'ext', cast: [], lights: EXT_LIGHTS([L.giant(0.8)]), globe: false,
    shots: [mv(cam([-4, 0.6, -4.2], [6, 30, 40], 82), cam([-4.5, 0.6, -4.6], [6, 32, 40], 84), 'linear')]},
  {id: '30-face-window', a: C.ad, b: C.ae, kind: 'ext', cast: [DANNY_BED], lights: [L.giant(1.0), L.bed(0.8), L.moon(0.7), L.desk(0.5)], globe: false,
    shots: [mv(cam([-0.25, UP + 1.3, -9.68], [0.8, UP + 1.6, -10.15], 54), cam([-0.2, UP + 1.32, -9.7], [0.8, UP + 1.62, -10.15], 48))]},
  // ---- S4: the drop; the tilt.
  {id: '31-drop', a: C.ae, b: C.af, kind: 'bed', cast: [DANNY_BED], lights: BED_LIGHTS(),
    shots: [mv(cam([-0.75, UP + 1.05, -10.35], [0.7, UP + 0.85, -10.05], 58), cam([-0.7, UP + 0.95, -10.35], [0.65, UP + 0.55, -10.1], 58))]},
  {id: '32-tilt-room', a: C.af, b: C.ag, kind: 'bed', cast: [DANNY_BED], lights: BED_LIGHTS(), handheld: 0.004,
    shots: [mv(cam([1.7, UP + 1.65, -13.2], [0.3, UP + 0.8, -10.4], 64), cam([1.7, UP + 1.55, -13.2], [0.2, UP + 0.6, -10.4], 64, {roll: 14}), 'easeIn')]},
  {id: '33-people', a: C.ag, b: C.ah, kind: 'ext', cast: NEIGHBOURS, lights: EXT_LIGHTS([L.giant(0.7), L.lampPost([-8, 4.6, -4.6], 1.0)]), globe: false, handheld: 0.006,
    shots: [mv(cam([-9.0, 1.3, -1.4], [-2, 1.1, -4.0], 58, {roll: 15}), cam([-9.4, 1.3, -1.5], [-3, 1.0, -4.0], 58, {roll: 16}), 'linear')]},
  {id: '34-cars', a: C.ah, b: C.ai, kind: 'ext', cast: NEIGHBOURS.slice(4), lights: EXT_LIGHTS([L.giant(0.7), L.lampPost([22, 4.6, 4.6], 1.0)]), globe: false, handheld: 0.006,
    shots: [mv(cam([4, 1.0, 6.5], [18, 0.8, 0], 56, {roll: 16}), cam([3.5, 1.0, 6.5], [14, 0.8, 0], 56, {roll: 16}), 'linear')]},
  {id: '35-bell', a: C.ai, b: C.aj, kind: 'ext', cast: [], lights: [L.moon(0.9), L.church(1.2), L.giant(0.8), L.lampPost([40, 4.6, 4.6], 0.8)], globe: false, handheld: 0.004,
    shots: [mv(cam([38, 1.6, 5], [44, 17.5, -9], 56, {roll: 16}), cam([38.5, 1.6, 4.5], [44, 18, -9], 54, {roll: 16}), 'linear')]},
  {id: '36-living-tilt', a: C.aj, b: C.ak, kind: 'int', cast: [SISTER, DAD_INST], lights: LR_LIGHTS(), handheld: 0.004,
    shots: [mv(cam([2.1, 1.7, -13.9], [-1.2, 0.6, -11.2], 62, {roll: 15}), cam([2.0, 1.6, -13.8], [-1.3, 0.6, -11.2], 60, {roll: 15}), 'linear')]},
  {id: '37-above-us', a: C.ak, b: C.al, kind: 'bed', cast: [DANNY_BED], lights: BED_LIGHTS(), handheld: 0.003,
    shots: [mv(cam([0.95, UP + 2.3, -11.5], [0.1, UP + 0.6, -10.45], 56, {roll: 14}), cam([0.9, UP + 2.25, -11.4], [0.1, UP + 0.65, -10.45], 52, {roll: 13}), 'linear')]},
  // ---- S5: the voice above.
  {id: '38-sky', a: C.al, b: C.am, kind: 'ext', cast: NEIGHBOURS, lights: EXT_LIGHTS([L.giant(0.9)]), globe: false,
    shots: [mv(cam([-3, 0.5, -3.5], [4, 34, 40], 86, {roll: 11}), cam([-3, 0.5, -3.5], [4, 38, 40], 84, {roll: 10}), 'linear')]},
  {id: '39-not-possible', a: C.am, b: C.an, kind: 'bed', cast: [DANNY_BED], lights: BED_LIGHTS(),
    shots: [mv(cam([1.15, UP + 1.18, -9.5], [0.1, UP + 0.95, -10.45], 54, {roll: -10}), cam([1.1, UP + 1.2, -9.55], [0.1, UP + 0.97, -10.45], 50, {roll: -10}))]},
  {id: '40-stopped', a: C.an, b: C.ao, kind: 'ext', cast: NEIGHBOURS, lights: EXT_LIGHTS([L.giant(0.9), L.lampPost([-8, 4.6, -4.6], 1.0)]), globe: false,
    shots: [fix(cam([-15.5, 1.5, -0.6], [-8, 1.5, -3.6], 56, {roll: 10}))]},
  {id: '41-stare', a: C.ao, b: C.ap, kind: 'bed', cast: [DANNY_BED], lights: BED_LIGHTS(),
    shots: [mv(cam([0.85, UP + 1.3, -9.7], [0.05, UP + 1.05, -10.55], 46, {roll: 10}), cam([0.6, UP + 1.32, -9.9], [0.05, UP + 1.08, -10.55], 36, {roll: 10}), 'easeInOut')]},
  {id: '42-eyes', a: C.ap, b: C.aq, kind: 'bed', cast: [DANNY_BED], lights: BED_LIGHTS(),
    shots: [mv(cam([0.62, UP + 1.42, -9.9], [0.15, UP + 1.1, -10.52], 30, {roll: 8, near: 0.02}), cam([0.56, UP + 1.38, -9.96], [0.15, UP + 1.11, -10.52], 25, {roll: 8, near: 0.02}), 'linear')]},
  {id: '43-black', a: C.aq, b: C.ar, kind: 'black', cast: [], lights: [], shots: []},
];

export const theSnowGlobeScenes: SceneSpec[] = SEGS.map(seg);

// ---------------------------------------------------------------- sound (episode frames)

/** Voice activity for ducking: 1 while anyone speaks (gentle attack and release). */
const DUCK: [number, number][] = [[-10, 0]];
for (const v of VOICE) {
  const sp = TIMING[v.id].speech ?? [0, TIMING[v.id].duration];
  const a = fn(v.at + sp[0]);
  const b = fn(v.at + sp[1]);
  const last = DUCK[DUCK.length - 1][0];
  if (a - 8 <= last + 1) DUCK.pop();
  else DUCK.push([a - 8, 0]);
  DUCK.push([a, 1], [b + 4, 1], [b + 18, 0]);
}

const fx = (id: string, start: number, volume = 1, duration?: number, loop = false): SoundCue => ({src: `audio/snowglobe/${id}.wav`, start, volume, duration, ...(loop ? {loop: true} : {})});
const bed = (c: SoundCue, duck = 0.5, fade = 12): SoundCue => ({...c, duck, fadeIn: fade, fadeOut: fade});
const spot = (c: SoundCue, duck = 0.6): SoundCue => ({...c, duck});

/** Interior: wind outside muffled; exterior: open. */
const isExt = (a: number, b: number) => SEGS.filter((s) => s.kind === 'ext' && s.a < b && s.b > a).length > 0;
void isExt;

export const theSnowGlobe: EpisodeSpec = {
  id: 'TheSnowGlobe',
  title: '006: The Snow Globe',
  fps: FPS,
  live: true,
  scenes: theSnowGlobeScenes,
  audio: {
    duck: DUCK,
    sfx: [
      ...VOICE.map((v) => fx(v.id, AT(v.id), 1)),
      // ---- S1 / S2: Christmas Eve, warm and quiet.
      bed(fx('x-wind', 0, 0.32, C.b + 8, true), 0.55),
      bed(fx('x-family', 0, 0.12, C.b + 8), 0.5),
      bed(fx('x-wind-in', C.b, 0.22, BLIZZ - C.b, true), 0.5),
      bed(fx('x-fire', C.b, 0.42, TILT0 - C.b, true), 0.55, 20),
      spot(fx('x-paper', UNWRAP[0] - 2, 0.45), 0.7),
      spot(fx('x-globe', LIFT[0], 0.5), 0.7),
      bed(fx('x-wind', C.f, 0.3, C.g - C.f + 6, true), 0.55, 6),
      // The shakes, the blizzard, the grab, the snow stopping dead.
      spot(fx('x-shake', SHAKE_A[0], 0.42), 0.7),
      spot(fx('x-shake', SHAKE_B[0], 0.5), 0.7),
      {...fx('x-blizzard', BLIZZ, 0.42, STOP - BLIZZ + 4), duck: 0.6, fadeIn: 40, fadeOut: 3},
      bed(fx('x-wind-in', BLIZZ, 0.3, STOP - BLIZZ, true), 0.6, 30),
      spot(fx('x-globe', GRAB - 4, 0.55), 0.7),
      bed(fx('x-hum', STOP, 0.14, TILT0 - STOP, true), 0.6, 30),
      // Tiny families: muffled laughter as if through glass.
      bed(fx('x-family-mini', C.t, 0.2, C.v - C.t), 0.6, 8),
      // Upstairs.
      spot(fx('x-stairs', STAIRS - 4, 0.5), 0.75),
      spot(fx('x-steps', BED, 0.6), 0.75),
      ...TAPS.map((t) => fx('x-tap1', t - 1, 0.75)),
      spot(fx('x-steps', WINDOW, 0.5), 0.8),
      bed(fx('x-hum', TILT0 - 600, 0.18, 600, true), 0.5, 60),
      // ---- S4: the drop and the tilt. Layered, ducked, never over a line.
      spot(fx('x-gust', DROP - 6, 0.25), 0.6),
      {...fx('x-groan', TILT0 - 6, 0.55, HUSH - TILT0 + 30, true), duck: 0.55, fadeIn: 30, fadeOut: 40},
      {...fx('x-slide', TILT0 + 24, 0.45), duck: 0.55},
      {...fx('x-ornaments', TILT0 + 10, 0.4), duck: 0.6},
      spot(fx('x-thud', LAND, 0.8), 0.8),
      {...fx('x-roll', LAND + 4, 0.45), duck: 0.6},
      {...fx('x-screams', ph0('n12', 0) - 30, 0.35, HUSH - ph0('n12', 0) + 30), duck: 0.55, fadeIn: 20, fadeOut: 50},
      {...fx('x-cars', ph0('n12', 1) - 20, 0.4), duck: 0.55, fadeOut: 30},
      {...fx('x-bell', BELL0, 0.5, HUSH - BELL0 + 40, true), duck: 0.6, fadeIn: 6, fadeOut: 60},
      {...fx('x-slide', ph0('n13', 0) - 30, 0.3), duck: 0.55},
      bed(fx('x-wind', TILT0, 0.3, FREEZE - TILT0, true), 0.55, 30),
      // ---- S5: the voice above, then nothing.
      bed(fx('x-hum', HUSH - 20, 0.2, FREEZE - HUSH + 20, true), 0.4, 20),
      bed(fx('x-hum', FREEZE, 0.1, CUT - FREEZE, true), 0.2, 6),
    ],
  },
};

export const SNOWGLOBE_DEBUG = {VOICE, C, CUT, END, FPS, TAPS, DROP, TILT0, FREEZE};
