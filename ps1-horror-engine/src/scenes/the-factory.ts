import {FACTORY, type FactoryParams} from '../engine/environments/Factory';
import type {CameraShot, CharacterAction, CharacterInstance, DialogueLine, EpisodeSpec, LightSpec, SceneSpec, SoundCue, Vec2, Vec3} from '../engine/types';
import {TIMING} from './factory-r2-timing';

/**
 * LOSTPOLYGON 003: THE FACTORY (60 s), final cinematic revision.
 *
 * Halcyon Works, environment 'factory' in its feed layout: line A runs out of a
 * hatch from the manufacturing room. Everything is written in EPISODE frames
 * (30 fps) and sliced into shots, each its own SceneSpec with up to six lights.
 *
 * Voices are ElevenLabs clips from the user's account (public/audio/factory,
 * lines-r2.json), placed from their measured timings (factory-r2-timing.ts).
 * Captions use the LostPolygon pixel style.
 *
 *   00.0–04.0  Hook. Evan, motionless; slow push into his face.
 *   04.0–16.0  The job: forty dollars an hour, one rule.
 *   16.0–23.3  Crying inside a container. The line stops. "Please… don't let them finish."
 *   23.3–32.0  He follows the line into the restricted room. They are building people.
 *   32.0–44.6  His file: name, face, no birthday. MANUFACTURED: SIX MONTHS AGO.
 *   44.6–51.0  "What about my family?" / "Those memories were installed." UNIT DEFECTIVE.
 *   51.0–59.4  Next morning: his replacement. "Welcome aboard." A crate starts shaking.
 *   59.4–60.0  Black.
 */

const FPS = 30;
const f = (s: number) => Math.round(s * FPS);
const F = FACTORY;
const B = F.belt;

// ---------------------------------------------------------------- voices (episode seconds: where each clip file starts)

type Who = 'narr' | 'evan' | 'sup' | 'box';
const VOICE: {id: string; at: number; who: Who}[] = [
  {id: 'r01', at: 0.05, who: 'narr'},
  {id: 'r02', at: 4.0, who: 'narr'},
  {id: 'r03', at: 16.1, who: 'narr'},
  {id: 'rbox', at: 18.85, who: 'box'},
  {id: 'r04', at: 23.25, who: 'narr'},
  {id: 'r05', at: 32.0, who: 'narr'},
  {id: 'r06', at: 44.6, who: 'evan'},
  {id: 'r07', at: 47.0, who: 'sup'},
  {id: 'r08', at: 51.0, who: 'narr'},
  {id: 'rwel', at: 57.1, who: 'sup'},
];
const at = (id: string) => VOICE.find((v) => v.id === id)!.at;
/** Episode frame where phrase i of a clip starts / ends. */
const ph0 = (id: string, i = 0) => f(at(id) + TIMING[id].phrases![i].start);
const ph1 = (id: string, i = 0) => f(at(id) + TIMING[id].phrases![i].end);

const CAPTIONS: DialogueLine[] = VOICE.flatMap((v) => {
  const ph = TIMING[v.id].phrases!;
  return ph.map((p, i) => {
    const start = f(v.at + p.start) - 1;
    const next = i + 1 < ph.length ? f(v.at + ph[i + 1].start) - 2 : f(v.at + p.end + 0.35);
    return {
      speaker: null,
      text: p.text,
      start,
      end: Math.max(Math.min(next, f(v.at + p.end + 0.9)), start + f(0.9)),
      ...(v.who === 'box' ? {tone: 'disturbing' as const} : {}),
    };
  });
});

// ---------------------------------------------------------------- the line

const BX = -2.4; // line A (feed layout)
const Z0 = -30.3;
const LEN = B.z1 - Z0;
const crateZ = (j: number, c: number) => Z0 + ((((j * B.spacing + (c / 30) * B.speed) % LEN) + LEN) % LEN);
/** Conveyor clock at which crate j sits at z. */
const clockAt = (j: number, z: number) => ((((z - Z0 - j * B.spacing) % LEN) + LEN) % LEN) / B.speed * 30;

const STATION: Vec2 = [BX + 0.85, 2.0];
const S_Z = 2.0;
const CRY = 10; // the crate that cries: it stops right at Evan's station
const STOP_A = 512; // line starts slowing (episode frame)
const STOP_D = 24; // frames to a standstill
const OFF = clockAt(CRY, STATION[1]) - (STOP_A + STOP_D / 2);
/** Line A clock during the night shift: running, then slowing to a stop with the crying crate at Evan. */
const NIGHT_KEYS: [number, number][] = (() => {
  const k: [number, number][] = [[-100, -100 + OFF], [STOP_A, STOP_A + OFF]];
  for (let i = 3; i <= STOP_D; i += 3) k.push([STOP_A + i, STOP_A + OFF + i - (i * i) / (2 * STOP_D)]);
  k.push([5000, STOP_A + OFF + STOP_D / 2]);
  return k;
})();
const nightClock = (fr: number) => {
  if (fr <= STOP_A) return fr + OFF;
  const i = Math.min(fr - STOP_A, STOP_D);
  return STOP_A + OFF + i - (i * i) / (2 * STOP_D);
};
/** Crates passing Evan's station (episode frames) while the line runs. */
const passes = (a: number, b: number) => {
  const out: {j: number; fr: number}[] = [];
  for (let j = 0; j < Math.ceil(LEN / B.spacing); j++) {
    for (let k = -1; k < 3; k++) {
      const fr = clockAt(j, STATION[1]) + k * (LEN / B.speed) * 30 - OFF;
      if (fr >= a && fr <= b && fr <= STOP_A) out.push({j, fr: Math.round(fr)});
    }
  }
  return out.sort((p, q) => p.fr - q.fr);
};
// Next morning: the line runs again; crate SHK reaches the replacement as it starts shaking.
const SHK = CRY;
const MORNING_OFF = clockAt(SHK, 1.15) - 1768;
const SHAKE_7 = [1756, 1782] as [number, number];

// ---------------------------------------------------------------- marks

const AT_TERM: Vec2 = [F.terminal[0], F.terminal[2] - 0.72];
const KEYS_L: Vec3 = [F.terminal[0] - 0.16, 0.84, F.terminal[2] - 0.3];
const KEYS_R: Vec3 = [F.terminal[0] + 0.16, 0.84, F.terminal[2] - 0.3];
const SCREEN: Vec3 = [F.terminal[0], F.terminal[1], F.terminal[2]];
const SUP_ROOM: Vec2 = [2.7, -32.55];
const STEP_BACK: Vec2 = [4.15, -31.8];
const CLONE_IN: Vec2 = [8, 11.45];
const CLONE_STOP: Vec2 = [8, 9.95];
const SUP_ENTR: Vec2 = [8.85, 9.3];
const LINE_IN: Vec2 = [STATION[0] + 0.15, 3.3];

const headingTo = (from: Vec2, to: Vec2) => (Math.atan2(-(to[0] - from[0]), -(to[1] - from[1])) * 180) / Math.PI;

// ---------------------------------------------------------------- lights

const L = {
  key: (i = 1.6): LightSpec => ({id: 'key', position: [BX + 2.2, 5.6, 3.2], color: '#d8e8dc', intensity: i, range: 9}),
  mid: (i = 1.6): LightSpec => ({id: 'mid', position: [BX + 1, 5.8, -9], color: '#c8dccc', intensity: i, range: 15}),
  far: (i = 1.5): LightSpec => ({id: 'far', position: [-1, 5.8, -23], color: '#c8dccc', intensity: i, range: 14}),
  right: (i = 1.6): LightSpec => ({id: 'right', position: [6.5, 5.6, -10], color: '#c8dccc', intensity: i, range: 12}),
  beacon: (): LightSpec => ({id: 'beacon', position: [BX + 1.2, 3.4, -7.5], color: '#ffa030', intensity: 1.4, range: 8, flicker: 'alarm'}),
  doorBeacon: (): LightSpec => ({id: 'beacon', position: [-1.5, 3.0, -28.8], color: '#ffa030', intensity: 1.6, range: 7, flicker: 'alarm'}),
  green: (): LightSpec => ({id: 'green', position: [0, 3.6, -28.6], color: '#4aff8a', intensity: 1.1, range: 9}),
  crate: (): LightSpec => ({id: 'crate', position: [BX + 0.9, 2.0, S_Z + 0.9], color: '#b8d0c0', intensity: 1.1, range: 2.6}),
  rim: (): LightSpec => ({id: 'rim', position: [BX + 0.6, 2.6, -1.2], color: '#a8c8b4', intensity: 1.1, range: 5}),
  entrance: (i = 1.7): LightSpec => ({id: 'entrance', position: [7.9, 3.2, 8.6], color: '#e0e8de', intensity: i, range: 7}),
  amberEntr: (): LightSpec => ({id: 'amberEntr', position: [9.4, 2.6, 11.2], color: '#ffb050', intensity: 0.9, range: 5}),
  chL: (z = -36): LightSpec => ({id: 'chL', position: [-1.9, 1.6, z], color: '#4aff8a', intensity: 1.5, range: 5}),
  chR: (z = -36): LightSpec => ({id: 'chR', position: [1.9, 1.6, z], color: '#4aff8a', intensity: 1.5, range: 5}),
  roomMid: (): LightSpec => ({id: 'roomMid', position: [0, 4.6, -42], color: '#9adcb0', intensity: 1.4, range: 14}),
  roomNear: (i = 1.2): LightSpec => ({id: 'roomNear', position: [1.5, 4.4, -32.5], color: '#a8dcbc', intensity: i, range: 7}),
  doorGreen: (): LightSpec => ({id: 'doorGreen', position: [0.2, 2.2, -31.2], color: '#5aff9a', intensity: 1.3, range: 5}),
  spark: (): LightSpec => ({id: 'spark', position: [-1.6, 1.4, -34.3], color: '#fff0c8', intensity: 1.6, range: 3, flicker: 'strobe', seed: 0.3}),
  screen: (o: number): LightSpec => ({id: 'screen', position: [F.terminal[0], 1.2, F.terminal[2] - 0.45], color: '#9ae0b4', intensity: 1.2, range: 2.6, keys: SCREEN_ON.map(([a, b]) => [a - o, b])}),
  screenRed: (o: number): LightSpec => ({id: 'screenRed', position: [F.terminal[0], 1.2, F.terminal[2] - 0.4], color: '#ff4a3a', intensity: 1.4, range: 2.6, keys: RED_ON.map(([a, b]) => [a - o, b])}),
};
const MANUF = ph0('r05', 3) + 18; // "...a MANUFACTURING date": the red box appears
const DEFECT = ph1('r07') + 10; // after "...installed."
const SCREEN_ON: [number, number][] = [[0, 0.7], [5000, 0.7]];
const RED_ON: [number, number][] = [[0, 0], [MANUF - 1, 0], [MANUF + 2, 1], [DEFECT - 4, 0.6], [DEFECT, 1.15]];

// ---------------------------------------------------------------- environment per segment

const TERMINAL: FactoryParams['terminal'] = [
  {at: -5000, mode: 'list'},
  {at: ph0('r05', 0) + 34, mode: 'file2', stage: 0}, // "...my own personnel FILE"
  {at: ph0('r05', 2) + 8, mode: 'file2', stage: 1}, // "But instead of a birthday"
  {at: MANUF, mode: 'file2', stage: 2},
  {at: DEFECT, mode: 'defect'},
];

const envParams = (o: number, s: {morning?: boolean; shake?: [number, number]; strength?: number; haze?: number}): FactoryParams => ({
  clockKeys: s.morning ? [[-100, -100 + MORNING_OFF + o], [3000, 3000 + MORNING_OFF + o]] : NIGHT_KEYS.map(([a, b]) => [a - o, b]),
  shake: s.shake ? {index: s.morning ? SHK : CRY, windows: [], frames: [[s.shake[0] - o, s.shake[1] - o]], strength: s.strength ?? 1} : undefined,
  door: [[DOOR_OPEN - o, 0], [DOOR_OPEN + 28 - o, 1]],
  terminal: TERMINAL.map((t) => ({...t, at: t.at - o})),
  feed: {x: BX},
  haze: s.haze ?? 0.05,
  beacon: 'beacon',
  spark: 'spark',
});

// ---------------------------------------------------------------- performances (episode frames)

const loopReach = (start: number, end: number, period: number, side: 'left' | 'right', target: Vec3, phase = 0): CharacterAction[] => {
  const out: CharacterAction[] = [];
  for (let s = start + phase; s < end; s += period) out.push({type: 'reach', start: s, end: s + period * 0.55, side, target, elbow: 0.5, blend: 7});
  return out;
};
const speak = (id: string, gain = 0.55): CharacterAction => ({type: 'speak', start: f(at(id)), end: f(at(id) + TIMING[id].duration), envelope: TIMING[id].envelope!, gain});
/** Both hands on a crate as it passes the station. */
const guide = (fr: number, hold = 30): CharacterAction[] => [
  {type: 'reach', start: fr - 16, end: fr + hold, side: 'right', target: [BX + 0.33, 1.24, STATION[1] - 0.2], elbow: 0.45, blend: 9},
  {type: 'reach', start: fr - 14, end: fr + hold, side: 'left', target: [BX + 0.33, 1.24, STATION[1] + 0.24], elbow: 0.45, blend: 9},
  {type: 'lookAt', start: fr - 40, end: fr + hold, target: [BX, 1.2, STATION[1] - 0.3], blend: 10},
];

const DOOR_OPEN = 752;

/** Evan on the line: the hook, his shift, the crying crate. */
const evanLine: CharacterInstance = {
  id: 'evan',
  character: 'evan',
  position: STATION,
  heading: 168,
  actions: [
    // Hook: motionless, staring past the lens. Blank, then a flicker of dread.
    {type: 'expression', start: -30, end: 125, fear: 0.18, blend: 1},
    {type: 'expression', start: 60, end: 125, fear: 0.45, blend: 50},
    {type: 'lookAt', start: -30, end: 122, target: [STATION[0] + 0.5, 1.62, 9], blend: 1},
    {type: 'turn', start: 120, end: 121, heading: 90},
    // His shift: watching the line, guiding crates as they pass.
    {type: 'expression', start: 120, end: 520, fear: 0, blend: 1},
    {type: 'lookAt', start: 121, end: 520, target: [BX, 1.15, -1.5], blend: 12},
    ...passes(121, STOP_A + 20).flatMap((p) => guide(p.fr)),
    // The crying crate: he steadies it as the line stops, then freezes.
    ...guide(STOP_A + STOP_D, 26),
    {type: 'expression', start: ph0('r03') + 30, end: 720, fear: 0.65, blend: 14},
    {type: 'lookAt', start: STOP_A + 50, end: 640, target: [BX, 1.25, STATION[1]], blend: 14},
    {type: 'lean', start: 560, end: 640, amount: 0.55, blend: 24},
    {type: 'flinch', start: ph0('rbox') + 1, end: ph0('rbox') + 40, strength: 0.8},
    {type: 'expression', start: ph0('rbox'), end: 720, fear: 0.95, blend: 8},
    // Silence: he looks around. Nobody else noticed.
    {type: 'lookAround', start: 642, end: 700, amplitude: 0.9, speed: 1.1},
    {type: 'lookAt', start: 680, end: 720, target: [BX + 1, 1.4, -28], blend: 10},
  ],
};

/** Evan follows the line to the restricted room. */
const evanFollow: CharacterInstance = {
  id: 'evan',
  character: 'evan',
  position: [BX + 1.25, -23.6],
  heading: 170,
  actions: [
    {type: 'expression', start: 600, end: 960, fear: 0.6, blend: 1},
    {type: 'walk', start: 700, end: 748, to: [0.75, -29.0], stride: 0.42, ease: 'easeOut'},
    {type: 'lookAt', start: 700, end: 744, target: [BX, 1.4, -30], blend: 10},
    {type: 'turn', start: 744, end: 752, heading: -20},
    {type: 'reach', start: 748, end: 770, side: 'right', target: [F.door.x + F.door.w / 2 + 0.45, 1.3, F.back + 0.1], elbow: 0.5, blend: 6},
    {type: 'lookAt', start: 746, end: 772, target: [F.door.x + F.door.w / 2 + 0.45, 1.3, F.back], blend: 6},
    {type: 'walk', start: 778, end: 846, to: [0.25, -32.7], stride: 0.38, ease: 'easeInOut'},
    {type: 'lookAt', start: 778, end: 846, target: [-0.5, 2.0, -40], blend: 12},
    {type: 'expression', start: 800, end: 960, fear: 0.9, blend: 30},
    {type: 'lookAt', start: 846, end: 960, target: [-2.4, 1.45, -35.2], blend: 16},
  ],
};

/** Evan at the terminal through the confrontation. */
const evanTerm: CharacterInstance = {
  id: 'evan',
  character: 'evan',
  position: AT_TERM,
  heading: 180,
  actions: [
    {type: 'expression', start: 900, end: 1240, fear: 0.45, blend: 1},
    {type: 'lookAt', start: 900, end: 1325, target: SCREEN, blend: 8},
    // Typing.
    ...[960, 990, 1012, 1040].flatMap((s, i) => [
      {type: 'reach', start: s, end: s + 16, side: 'left', target: KEYS_L, elbow: 0.6, blend: 5} as CharacterAction,
      {type: 'reach', start: s + 6 + (i % 2) * 4, end: s + 22, side: 'right', target: KEYS_R, elbow: 0.6, blend: 5} as CharacterAction,
    ]),
    {type: 'expression', start: ph0('r05', 1), end: 1240, fear: 0.7, blend: 30},
    {type: 'flinch', start: MANUF + 2, end: MANUF + 40, strength: 0.5},
    {type: 'expression', start: MANUF, end: 1530, fear: 1, blend: 16},
    // The supervisor behind him. He turns.
    {type: 'turn', start: 1328, end: 1346, heading: headingTo(AT_TERM, SUP_ROOM)},
    {type: 'turn', start: DEFECT - 8, end: DEFECT + 8, heading: 180},
    {type: 'flinch', start: 1318, end: 1350, strength: 0.7},
    {type: 'lookAt', start: 1322, end: DEFECT - 6, target: [SUP_ROOM[0], 1.72, SUP_ROOM[1]], blend: 8},
    speak('r06', 0.5),
    // The screen changes. He looks back at it, and steps away.
    {type: 'lookAt', start: DEFECT - 6, end: 1530, target: SCREEN, blend: 8},
    {type: 'flinch', start: DEFECT + 2, end: DEFECT + 36, strength: 0.6},
    {type: 'walk', start: DEFECT + 20, end: DEFECT + 62, to: STEP_BACK, stride: 0.26, backward: true, ease: 'easeInOut'},
  ],
};

const supervisorRoom: CharacterInstance = {
  id: 'supervisor',
  character: 'supervisor',
  position: [0.55, -38.6],
  heading: 180,
  actions: [
    {type: 'walk', start: 1236, end: 1296, to: [0.6, -33.5], stride: 0.6, ease: 'easeIn'},
    {type: 'walk', start: 1296, end: 1322, to: SUP_ROOM, stride: 0.55, ease: 'easeOut'},
    {type: 'turn', start: 1318, end: 1330, heading: headingTo(SUP_ROOM, AT_TERM)},
    {type: 'lookAt', start: 1300, end: 1530, target: [AT_TERM[0], 1.65, AT_TERM[1]], blend: 10},
    {type: 'expression', start: 1200, end: 1530, fear: 0, blend: 1},
    speak('r07'),
  ],
};

const supervisorEntr: CharacterInstance = {
  id: 'supervisor',
  character: 'supervisor',
  position: SUP_ENTR,
  heading: headingTo(SUP_ENTR, CLONE_STOP),
  props: [{item: 'bundle', hand: 'right', active: [[1500, f(at('rwel')) + 22]], color: '#4e5a50'}],
  actions: [
    speak('rwel'),
    {type: 'lookAt', start: 1500, end: 1800, target: [CLONE_STOP[0], 1.65, CLONE_STOP[1]], blend: 6},
    {type: 'reach', start: f(at('rwel')) - 14, end: f(at('rwel')) + 30, side: 'right', target: [8.42, 1.12, 9.62], elbow: 0.6, blend: 9},
    {type: 'smile', start: f(at('rwel')), end: 1800, amount: 0.3, blend: 10},
  ],
};

/** The replacement. */
const clone: CharacterInstance = {
  id: 'clone',
  character: 'evanStreet',
  position: CLONE_IN,
  heading: 0,
  props: [{item: 'bundle', hand: 'left', active: [[f(at('rwel')) + 23, 1748]], color: '#4e5a50'}],
  actions: [
    {type: 'walk', start: 1540, end: 1600, to: CLONE_STOP, stride: 0.5, ease: 'easeOut'},
    {type: 'lookAt', start: 1540, end: 1600, target: [6, 2.2, 0], blend: 10, maxYaw: 60},
    {type: 'lookAt', start: 1600, end: 1748, target: [SUP_ENTR[0], 1.75, SUP_ENTR[1]], blend: 10},
    {type: 'expression', start: 1500, end: 1800, fear: 0, blend: 1},
    {type: 'smile', start: 1640, end: 1748, amount: 0.22, blend: 14},
    {type: 'reach', start: f(at('rwel')) + 8, end: 1748, side: 'left', target: [8.36, 1.08, 9.62], elbow: 0.7, blend: 10},
  ],
};
/** The replacement at the line, in uniform. */
const cloneLine: CharacterInstance = {
  id: 'cloneLine',
  character: 'evan',
  position: LINE_IN,
  heading: 175,
  actions: [
    {type: 'walk', start: 1748, end: 1766, to: STATION, stride: 0.4, ease: 'easeOut'},
    {type: 'turn', start: 1764, end: 1776, heading: 100},
    {type: 'lookAt', start: 1748, end: 1800, target: [BX, 1.2, 0.8], blend: 8},
    {type: 'expression', start: 1748, end: 1800, fear: 0, blend: 1},
    {type: 'expression', start: SHAKE_7[0] + 8, end: 1800, fear: 0.35, blend: 10},
  ],
};

const WORKERS: {def: string; pos: Vec2; h: number; target: Vec3}[] = [
  {def: 'workerA', pos: [5.35, -4], h: 90, target: [4.9, 1.0, -4]},
  {def: 'workerB', pos: [5.35, -11], h: 90, target: [4.9, 1.0, -11]},
  {def: 'workerC', pos: [5.35, -18], h: 90, target: [4.9, 1.0, -18]},
  {def: 'workerD', pos: [-3.85, -2], h: 90, target: [-4.3, 1.0, -2]},
  {def: 'workerA', pos: [BX - 0.85, -12], h: -90, target: [BX - 0.3, 1.05, -12]},
  {def: 'workerC', pos: [-6.95, -9.5], h: -90, target: [-6.3, 1.05, -9.5]},
  {def: 'workerB', pos: [BX + 0.85, -17], h: 90, target: [BX + 0.3, 1.05, -17]},
];
/** All of them move in perfect sync: the same reach, every 1.5 s. */
const workers = (): CharacterInstance[] =>
  WORKERS.map((w, i) => ({
    id: `worker${i}`,
    character: w.def,
    position: w.pos,
    heading: w.h,
    actions: [...loopReach(-60, 1800, 45, 'right', w.target), {type: 'lookAt', start: -60, end: 1800, target: w.target, blend: 1}],
  }));

/** Unfinished bodies in the inner chambers (outer rows use proxies). */
const BODY_DEFS = ['blankB', 'blankA', 'blankD', 'blankC', 'blankE', 'blankF'];
const bodies = (): CharacterInstance[] => {
  const out: CharacterInstance[] = [];
  [-2.4, 2.4].forEach((x, side) => {
    for (let i = 0; i < 6; i++) {
      const z = F.chambers.z0 - i * F.chambers.step;
      out.push({
        id: `body${side}${i}`,
        character: BODY_DEFS[(i + side * 3) % BODY_DEFS.length],
        position: [x + (x < 0 ? -0.05 : 0.05), z],
        heading: x < 0 ? -90 : 90,
        actions: [{type: 'eyes', start: -60, end: 1800, closed: 1, blend: 1}],
      });
    }
  });
  return out;
};

// ---------------------------------------------------------------- segments

const shiftInst = (c: CharacterInstance, o: number): CharacterInstance => ({
  ...c,
  actions: c.actions.map((a) => ({...a, start: a.start - o, end: a.end - o})),
  props: c.props?.map((p) => ({...p, active: p.active?.map(([a, b]) => [a - o, b - o] as [number, number])})),
});

interface Seg {
  id: string;
  start: number;
  end: number;
  lights: LightSpec[];
  shots: CameraShot[];
  cast: CharacterInstance[];
  room?: boolean;
  morning?: boolean;
  shake?: [number, number];
  strength?: number;
  handheld?: number;
  black?: boolean;
  ambient?: string;
}

const seg = (s: Seg): SceneSpec => ({
  id: `TF-${s.id}`,
  title: `The Factory — ${s.id}`,
  fps: FPS,
  durationInFrames: s.end - s.start,
  environment: {
    type: 'factory',
    params: envParams(s.start, {morning: s.morning, shake: s.shake, strength: s.strength, haze: s.room ? 0 : undefined}) as unknown as Record<string, unknown>,
    ambient: s.black ? '#000000' : (s.ambient ?? (s.room ? '#16221c' : '#1e2622')),
    lights: s.lights,
    fog: s.black ? {color: '#000000', near: 0.01, far: 0.02, sheets: 0} : {color: s.room ? '#08120c' : '#121814', near: s.room ? 7 : 10, far: s.room ? 34 : 62, sheets: 0},
  },
  characters: s.cast.map((c) => shiftInst(c, s.start)),
  camera: {handheld: s.handheld ?? 0.004, shots: s.shots},
  dialogue: s.black ? [] : CAPTIONS.map((c) => ({...c, start: c.start - s.start, end: c.end - s.start})).filter((c) => c.end > 0 && c.start < s.end - s.start),
  look: {fadeIn: 0, fadeOut: 0, captions: 'pixel'},
});

const cam = (position: Vec3, lookAt: Vec3, fov: number) => ({position, lookAt, fov});
type Cam = ReturnType<typeof cam>;
const move = (start: number, end: number, from: Cam, to: Cam, ease: 'linear' | 'easeOut' | 'easeInOut' = 'linear'): CameraShot => ({type: 'move', start, end, from, to, ease});
const T = F.terminal;
const screenInsert = (n: number, push = 0.1) => move(0, n, cam([T[0] + 0.03, T[1] - 0.04, T[2] - 1.25], [T[0], T[1] - 0.12, T[2]], 40), cam([T[0] + 0.01, T[1] - 0.04, T[2] - 1.25 + push], [T[0], T[1] - 0.12, T[2]], 40));

const W = workers();
const hall = (k = 1.6) => [L.key(k), L.mid(), L.beacon(), L.far(), L.right(), L.rim()];
const room = (o: number) => [L.screen(o), L.screenRed(o), L.roomMid(), L.roomNear(), L.chR(-35), L.chL(-35)];
const S = STATION;

const SEGS: Seg[] = [
  // ---- 00–04 The hook: one unbroken push into his face.
  {id: '01', start: 0, end: 120, lights: [L.key(1.3), L.mid(1.3), L.beacon(), L.far(1.3), L.rim(), L.green()], handheld: 0.003,
    shots: [move(0, 120, cam([S[0] + 0.25, 1.52, 6.9], [S[0], 1.46, S[1]], 42), cam([S[0] + 0.12, 1.63, S[1] + 1.05], [S[0], 1.62, S[1]], 34), 'easeOut')], cast: [evanLine, ...W]},
  // ---- 04–16 The job.
  {id: '02', start: 120, end: 210, lights: hall(), handheld: 0.002,
    shots: [move(0, 90, cam([9.5, 6.6, 9.2], [-2.5, 0.6, -10], 60), cam([9.1, 6.4, 8.6], [-2.6, 0.6, -10.5], 58))], cast: [evanLine, ...W]},
  {id: '03', start: 210, end: 318, lights: hall(),
    shots: [move(0, 108, cam([BX - 0.95, 1.86, S[1] - 2.7], [S[0] - 0.2, 1.36, S[1] + 0.1], 46), cam([BX - 0.88, 1.86, S[1] - 2.45], [S[0] - 0.2, 1.38, S[1] + 0.1], 42))], cast: [evanLine, ...W]},
  {id: '04', start: 318, end: 372, lights: hall(),
    shots: [move(0, 54, cam([BX - 0.7, 1.25, 1.7], [BX, 2.75, -2.6], 48), cam([BX - 0.68, 1.25, 1.45], [BX, 2.8, -2.6], 46))], cast: [evanLine, ...W]},
  {id: '05', start: 372, end: 480, lights: [L.right(), L.mid(), L.beacon(), L.far(), L.key(), L.rim()], handheld: 0.003,
    shots: [move(0, 108, cam([4.7, 1.7, 0.6], [5.35, 1.3, -9], 32), cam([4.72, 1.72, -0.3], [5.35, 1.3, -9.6], 30))], cast: [evanLine, ...W]},
  // ---- 16–23 The incident.
  {id: '06', start: 480, end: 570, lights: hall(),
    shots: [move(0, 90, cam([BX - 1.3, 1.82, S[1] + 1.15], [S[0], 1.42, S[1] - 0.1], 46), cam([BX - 1.15, 1.8, S[1] + 0.95], [S[0], 1.48, S[1] - 0.05], 40))], cast: [evanLine, ...W]},
  {id: '07', start: 570, end: 642, lights: [L.key(1.6), L.mid(), L.beacon(), L.crate(), L.right(), L.rim()], shake: [ph0('rbox') - 4, ph1('rbox') + 6], strength: 0.42, handheld: 0.003,
    shots: [move(0, 72, cam([BX + 0.85, 1.62, S[1] + 1.1], [BX, 1.2, S[1]], 46), cam([BX + 0.72, 1.58, S[1] + 0.92], [BX, 1.2, S[1]], 42))], cast: [evanLine, ...W]},
  {id: '08', start: 642, end: 700, lights: [L.key(1.4), L.mid(), L.doorBeacon(), L.far(), L.green(), L.rim()],
    shots: [move(0, 58, cam([S[0] + 0.3, 1.78, S[1] + 1.75], [BX + 1.05, 1.5, -28], 42), cam([S[0] + 0.28, 1.78, S[1] + 1.6], [BX + 1.05, 1.5, -28], 40))], cast: [evanLine, ...W]},
  // ---- 23–32 The discovery.
  {id: '09', start: 700, end: 780, lights: [L.far(1.7), L.mid(1.3), L.doorBeacon(), L.green(), L.right(1.2), L.key(1.2)],
    shots: [move(0, 80, cam([BX + 0.4, 1.55, -18.4], [0.2, 1.45, -30], 42), cam([BX + 0.75, 1.55, -20.6], [0.35, 1.45, -30], 40))], cast: [evanFollow, ...W]},
  {id: '10', start: 780, end: 840, room: true, lights: [L.doorGreen(), L.chL(-35), L.chR(-35), L.roomNear(), L.roomMid(), L.doorBeacon()],
    shots: [move(0, 60, cam([-1.35, 1.0, -33.6], [0.45, 1.7, -30.2], 52), cam([-1.3, 1.0, -33.5], [0.35, 1.68, -31.0], 50))], cast: [evanFollow, ...bodies()]},
  {id: '11', start: 840, end: 960, room: true, lights: [L.chL(-37), L.chR(-37), L.roomMid(), L.roomNear(), L.spark(), L.chL(-40)], handheld: 0.002,
    shots: [move(0, 120, cam([-0.55, 1.45, -33.9], [-2.4, 1.32, -35.0], 48), cam([-0.8, 1.62, -39.2], [-2.4, 1.42, -40.4], 46), 'easeInOut')], cast: [evanFollow, ...bodies()]},
  // ---- 32–44 The revelation.
  {id: '12', start: 960, end: 1052, room: true, lights: room(960),
    shots: [move(0, 92, cam([5.25, 1.85, -33.3], [3.25, 1.2, -31.0], 52), cam([5.0, 1.8, -33.0], [3.3, 1.2, -31.0], 48))], cast: [evanTerm, ...bodies()]},
  {id: '13', start: 1052, end: 1142, room: true, lights: room(1052), handheld: 0.002, shots: [screenInsert(90)], cast: []},
  {id: '14', start: 1142, end: 1214, room: true, lights: room(1142),
    shots: [move(0, 72, cam([3.02, 1.26, -31.02], [3.5, 1.56, -31.5], 48), cam([3.06, 1.27, -31.02], [3.5, 1.58, -31.5], 44))], cast: [evanTerm, ...bodies()]},
  {id: '15', start: 1214, end: 1300, room: true, lights: room(1214), handheld: 0.002, shots: [screenInsert(86, 0.14)], cast: []},
  // ---- 44–51 The confrontation.
  {id: '16', start: 1300, end: 1336, room: true, lights: room(1300),
    shots: [move(0, 36, cam([3.68, 1.54, -30.97], [3.2, 1.62, -32.5], 50), cam([3.68, 1.55, -30.97], [3.17, 1.62, -32.55], 48))], cast: [evanTerm, supervisorRoom, ...bodies()]},
  {id: '16b', start: 1336, end: 1404, room: true, lights: room(1336),
    shots: [move(0, 68, cam([2.57, 1.78, -33.14], [3.5, 1.6, -31.5], 38), cam([2.6, 1.78, -33.08], [3.5, 1.61, -31.5], 34))], cast: [evanTerm, supervisorRoom, ...bodies()]},
  {id: '17', start: 1404, end: 1462, room: true, lights: room(1404),
    shots: [move(0, 58, cam([4.1, 1.78, -31.15], [SUP_ROOM[0], 1.7, SUP_ROOM[1]], 36), cam([4.06, 1.78, -31.2], [SUP_ROOM[0], 1.72, SUP_ROOM[1]], 32))], cast: [evanTerm, supervisorRoom, ...bodies()]},
  {id: '18', start: 1462, end: 1500, room: true, lights: room(1462),
    shots: [move(0, 38, cam([2.3, 1.6, -31.85], [T[0] + 0.12, T[1] - 0.04, T[2]], 40), cam([2.36, 1.6, -31.75], [T[0] + 0.12, T[1] - 0.04, T[2]], 38))], cast: [evanTerm, supervisorRoom, ...bodies()]},
  {id: '18b', start: 1500, end: 1530, room: true, lights: room(1500),
    shots: [move(0, 30, cam([3.78, 1.55, -30.96], [3.95, 1.58, -31.8], 48), cam([3.8, 1.56, -30.96], [4.08, 1.58, -31.8], 46))], cast: [evanTerm, supervisorRoom, ...bodies()]},
  // ---- 51–60 The ending.
  {id: '19', start: 1530, end: 1626, morning: true, lights: [L.entrance(), L.amberEntr(), L.key(1.7), L.mid(1.7), L.right(1.7), L.far(1.6)], ambient: '#222a26',
    shots: [move(0, 96, cam([6.2, 1.62, 5.6], [8.0, 1.45, 11.0], 46), cam([6.35, 1.62, 6.1], [8.0, 1.45, 11.0], 44))], cast: [clone, supervisorEntr, ...W]},
  {id: '20', start: 1626, end: 1704, morning: true, lights: [L.entrance(), L.amberEntr(), L.key(1.7), L.mid(1.7), L.right(1.7), L.far(1.6)], ambient: '#222a26',
    shots: [move(0, 78, cam([7.95, 1.67, 8.75], [8.0, 1.66, CLONE_STOP[1]], 38), cam([7.97, 1.67, 8.95], [8.0, 1.66, CLONE_STOP[1]], 34), 'easeOut')], cast: [clone, supervisorEntr, ...W]},
  {id: '21', start: 1704, end: 1748, morning: true, lights: [L.entrance(), L.amberEntr(), L.key(1.7), L.mid(1.7), L.right(1.7), L.far(1.6)], ambient: '#222a26',
    shots: [move(0, 44, cam([6.0, 1.52, 9.05], [8.45, 1.42, 9.65], 46), cam([6.1, 1.52, 9.1], [8.45, 1.42, 9.65], 44))], cast: [clone, supervisorEntr, ...W]},
  {id: '22', start: 1748, end: 1782, morning: true, shake: SHAKE_7, strength: 1, lights: [L.key(1.7), L.mid(1.7), L.beacon(), L.far(1.6), L.right(1.6), L.rim()], ambient: '#222a26',
    shots: [move(0, 34, cam([S[0] + 1.0, 1.72, S[1] + 3.3], [BX, 1.15, S[1] - 0.6], 44), cam([S[0] + 0.95, 1.7, S[1] + 3.0], [BX, 1.15, S[1] - 0.6], 42))], cast: [cloneLine, ...W]},
  // ---- Cut to black.
  {id: '23', start: 1782, end: 1800, black: true, lights: [], shots: [{type: 'fixed', start: 0, end: 18, position: [0, 1.6, 0], lookAt: [0, 1.6, -1], fov: 40}], cast: []},
];

export const theFactoryScenes: SceneSpec[] = SEGS.map(seg);

// ---------------------------------------------------------------- sound (episode frames)

const LOOPED = new Set(['vent-hum', 'fluorescent-buzz', 'ambience-drone', 'heartbeat', 'light-buzz', 'room-tone']);
const sfx = (src: string, start: number, volume = 1, duration?: number): SoundCue => ({src: `audio/${src}.wav`, start, volume, duration, ...(LOOPED.has(src) && duration ? {loop: true} : {})});
const fx = (id: string, start: number, volume = 1, duration?: number, loop = false): SoundCue => ({src: `audio/factory/${id}.wav`, start, volume, duration, ...(loop ? {loop: true} : {})});
const steps = (a: number, b: number, n: number, vol: number) => Array.from({length: n}, (_, i) => sfx('footstep-echo', Math.round(a + ((i + 0.5) / n) * (b - a)), vol));

const ROOM_IN = 780;
const MORNING = 1530;
const END = 1782;
const LINE_STOP = STOP_A + STOP_D;

export const theFactory: EpisodeSpec = {
  id: 'TheFactory',
  title: '003: The Factory',
  fps: FPS,
  scenes: theFactoryScenes,
  audio: {
    sfx: [
      ...VOICE.map((v) => fx(v.id, f(v.at), 1)),
      // Night shift, hall: the line, distant machinery, hum.
      fx('x-conveyor', 0, 0.42, LINE_STOP, true),
      fx('x-machines', 0, 0.4, ROOM_IN, true),
      sfx('vent-hum', 0, 0.22, ROOM_IN),
      sfx('fluorescent-buzz', 0, 0.12, ROOM_IN),
      // The line stops: a hollow quiet under the crying.
      sfx('whine', LINE_STOP - 20, 0.08),
      sfx('ambience-drone', LINE_STOP, 0.22, ROOM_IN - LINE_STOP),
      // Manufacturing room: machinery, drone. Cut to almost nothing for the revelation.
      fx('x-machines', ROOM_IN, 0.26, MANUF - ROOM_IN, true),
      sfx('light-buzz', ROOM_IN, 0.14, MORNING - ROOM_IN),
      sfx('ambience-drone', ROOM_IN, 0.3, MANUF - ROOM_IN),
      sfx('riser', 836, 0.14, 124),
      fx('x-machines', MANUF + 66, 0.2, MORNING - MANUF - 66, true),
      sfx('ambience-drone', MANUF + 40, 0.26, MORNING - MANUF - 40),
      sfx('heartbeat', 1336, 0.26, MORNING - 1336),
      // Next morning.
      fx('x-conveyor', MORNING, 0.42, END - MORNING, true),
      fx('x-machines', MORNING, 0.4, END - MORNING, true),
      sfx('vent-hum', MORNING, 0.22, END - MORNING),
      sfx('fluorescent-buzz', MORNING, 0.1, END - MORNING),
      // Foley.
      fx('x-shake', ph0('rbox') - 4, 0.32, 64),
      ...steps(700, 748, 5, 0.22),
      sfx('light-click', 752, 0.35),
      sfx('light-click', 760, 0.3),
      fx('x-door', DOOR_OPEN, 0.85),
      ...steps(778, 846, 5, 0.22),
      ...[960, 990, 1012, 1040, TERMINAL[1].at, TERMINAL[2].at].map((s) => sfx('light-click', s, 0.3)),
      sfx('sting-low', MANUF, 0.3),
      ...steps(1236, 1322, 6, 0.16),
      sfx('static-hit', DEFECT, 0.2),
      sfx('sting-low', DEFECT + 2, 0.24),
      ...steps(DEFECT + 20, DEFECT + 62, 2, 0.16),
      sfx('door-creak', 1530, 0.28),
      ...steps(1540, 1600, 4, 0.2),
      ...steps(1748, 1766, 2, 0.18),
      fx('x-shake', SHAKE_7[0], 0.62, END - SHAKE_7[0]),
      // Black: one knock from inside.
      sfx('bang-muffled', 1789, 0.5),
    ],
  },
};

/** Caption sheet (episode seconds) for checking. */
export const factorySheet = () => CAPTIONS.map((c) => ({text: c.text, in: +(c.start / FPS).toFixed(2), out: +(c.end / FPS).toFixed(2)}));
void nightClock;
