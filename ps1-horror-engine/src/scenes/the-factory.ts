import {FACTORY, type FactoryParams} from '../engine/environments/Factory';
import type {CameraShot, CharacterAction, CharacterInstance, DialogueLine, EpisodeSpec, LightSpec, SceneSpec, SoundCue, Vec2, Vec3} from '../engine/types';
import {TIMING} from './factory-timing';

/**
 * LOSTPOLYGON 003: THE FACTORY (60 s)
 *
 * Halcyon Works, a night-shift plant (environment 'factory'). Everything is
 * written in EPISODE frames (30 fps) and sliced into shots, each its own
 * SceneSpec with up to six lights; the episode plays them back to back.
 *
 * The voices are ElevenLabs clips from the user's account (public/audio/factory),
 * placed from their measured timings (factory-timing.ts). Captions use the
 * LostPolygon pixel style.
 *
 *   S1    0–180   A sealed crate thrashes on the belt. Evan stares.
 *   S2  180–465   The supervisor's rules. Identical workers.
 *   S3  465–720   A crate falls. Knocking. A voice inside.
 *   S4  720–990   The manufacturing room.
 *   S5  990–1320  The terminal: MANUFACTURED: SIX MONTHS AGO.
 *   S6 1320–1674  The supervisor behind him. Memories that aren't real.
 *   S7 1674–1800  His double's first shift, then back into the opening shot (loop).
 */

const FPS = 30;
const f = (s: number) => Math.round(s * FPS);
const F = FACTORY;
const B = F.belt;

// ---------------------------------------------------------------- voices (episode seconds: where each clip file starts)

type Who = 'narr' | 'sup' | 'box';
const VOICE: {id: string; at: number; who: Who}[] = [
  {id: 'v01', at: 0.07, who: 'narr'},
  {id: 'v02', at: 6.24, who: 'sup'},
  {id: 'v03', at: 10.25, who: 'narr'},
  {id: 'v04', at: 15.8, who: 'narr'},
  {id: 'v05', at: 20.0, who: 'box'},
  {id: 'v06', at: 22.41, who: 'narr'},
  {id: 'v07', at: 24.39, who: 'narr'},
  {id: 'v08', at: 33.47, who: 'narr'},
  {id: 'v09', at: 44.4, who: 'sup'},
  {id: 'v10', at: 48.6, who: 'narr'},
  {id: 'v11', at: 55.94, who: 'sup'},
];
const at = (id: string) => VOICE.find((v) => v.id === id)!.at;
const heard = (id: string, i = 0) => f(at(id) + TIMING[id].phrases![i].start);

const CAPTIONS: DialogueLine[] = VOICE.flatMap((v) => {
  const ph = TIMING[v.id].phrases!;
  return ph.map((p, i) => {
    const start = f(v.at + p.start) - 1;
    const next = i + 1 < ph.length ? f(v.at + ph[i + 1].start) - 2 : f(v.at + p.end + 0.4);
    return {
      speaker: v.who === 'sup' ? 'supervisor' : v.who === 'box' ? 'crate' : null,
      text: p.text,
      start,
      end: Math.max(next, start + f(1.0)),
      ...(v.who === 'box' ? {tone: 'disturbing' as const} : {}),
    };
  });
});

// ---------------------------------------------------------------- world marks

const HERO: Vec2 = [1.35, 2.4];
/** Crate j's position along belt A at conveyor clock c (frames). */
const crateZ = (j: number, c: number) => B.z0 + ((((j * B.spacing + (c / 30) * B.speed) % (B.z1 - B.z0)) + (B.z1 - B.z0)) % (B.z1 - B.z0));
const SHAKER = 13; // the crate thrashing in the opening (and the loop)
const FALLER = 10; // the crate that falls at FALL
const FALL = 472;
const LAND: Vec3 = [0.95, F.crate[1] / 2, crateZ(FALLER, FALL) + 0.45];
const CRATE_SPOT: Vec2 = [1.55, LAND[2] - 0.95];
const SUP_STOP: Vec2 = [1.55, 1.05];
const DOOR_IN: Vec2 = [0, -32.2];
const AT_TERM: Vec2 = [F.terminal[0], F.terminal[2] - 0.72];
const SUP_ROOM: Vec2 = [2.85, -32.75];
const BACKED: Vec2 = [6.9, -31.3];
const CLONE_IN: Vec2 = [8, 11.5];
const CLONE_STOP: Vec2 = [8, 10.55];
const SUP_ENTR: Vec2 = [7.85, 9.75];

const headingTo = (from: Vec2, to: Vec2) => (Math.atan2(-(to[0] - from[0]), -(to[1] - from[1])) * 180) / Math.PI;

// ---------------------------------------------------------------- lights

const L = {
  hallKey: (): LightSpec => ({id: 'hallKey', position: [1.6, 5.8, 2.4], color: '#d8e8dc', intensity: 1.7, range: 9}),
  hallMid: (): LightSpec => ({id: 'hallMid', position: [0, 5.8, -9], color: '#c8dccc', intensity: 1.7, range: 15}),
  hallFar: (): LightSpec => ({id: 'hallFar', position: [-5, 5.8, -21], color: '#c8dccc', intensity: 1.6, range: 15}),
  hallRight: (): LightSpec => ({id: 'hallRight', position: [6.5, 5.6, -10], color: '#c8dccc', intensity: 1.6, range: 12}),
  beacon: (): LightSpec => ({id: 'beacon', position: [0.9, 3.4, -7.5], color: '#ffa030', intensity: 1.5, range: 8, flicker: 'alarm'}),
  green: (): LightSpec => ({id: 'green', position: [0, 4.0, -28.8], color: '#4aff8a', intensity: 1.2, range: 10}),
  entrance: (): LightSpec => ({id: 'entrance', position: [8.2, 3.2, 9.2], color: '#d8e4dc', intensity: 1.6, range: 7}),
  amberEntr: (): LightSpec => ({id: 'amberEntr', position: [9.5, 2.6, 11.2], color: '#ffb050', intensity: 0.9, range: 5}),
  chL: (z = -36): LightSpec => ({id: 'chL', position: [-1.9, 1.6, z], color: '#4aff8a', intensity: 1.5, range: 5}),
  chR: (z = -36): LightSpec => ({id: 'chR', position: [1.9, 1.6, z], color: '#4aff8a', intensity: 1.5, range: 5}),
  roomMid: (): LightSpec => ({id: 'roomMid', position: [0, 4.6, -42], color: '#9adcb0', intensity: 1.4, range: 14}),
  roomNear: (): LightSpec => ({id: 'roomNear', position: [1.5, 4.4, -32.5], color: '#a8dcbc', intensity: 1.2, range: 7}),
  spark: (): LightSpec => ({id: 'spark', position: [-1.6, 1.4, -34.3], color: '#fff0c8', intensity: 1.6, range: 3, flicker: 'strobe', seed: 0.3}),
  screen: (o: number, keys: [number, number][]): LightSpec => ({id: 'screen', position: [F.terminal[0], 1.2, F.terminal[2] - 0.45], color: '#9ae0b4', intensity: 1.2, range: 2.6, keys: keys.map(([a, b]) => [a - o, b])}),
  screenRed: (o: number, keys: [number, number][]): LightSpec => ({id: 'screenRed', position: [F.terminal[0], 1.2, F.terminal[2] - 0.4], color: '#ff4a3a', intensity: 1.3, range: 2.4, keys: keys.map(([a, b]) => [a - o, b])}),
};
const SCREEN_ON: [number, number][] = [[0, 0.6], [1000, 0.6], [1060, 1]];
const RED_ON: [number, number][] = [[0, 0], [1162, 0], [1166, 1]];

// ---------------------------------------------------------------- environment per segment

const TERMINAL: FactoryParams['terminal'] = [
  {at: -1000, mode: 'login'},
  {at: 1050, mode: 'list'},
  {at: 1110, mode: 'file', stage: 0},
  {at: 1124, mode: 'file', stage: 1},
  {at: 1136, mode: 'file', stage: 2},
  {at: 1148, mode: 'file', stage: 2},
  {at: 1162, mode: 'file', stage: 3},
];

const fallKeys = (o: number): NonNullable<FactoryParams['loose']>['keys'] => {
  const z0 = crateZ(FALLER, FALL);
  const top = B.top + F.crate[1] / 2;
  return [
    [FALL - 8 - o, 0, top, crateZ(FALLER, FALL - 8), 0, 0, 0],
    [FALL - o, 0.05, top, z0, 0, 0, -0.1],
    [FALL + 4 - o, 0.42, top - 0.05, z0 + 0.15, 0.1, 0.2, -0.75],
    [FALL + 9 - o, LAND[0] - 0.05, LAND[1] + 0.06, LAND[2] - 0.05, 0.05, 0.4, -1.45],
    [FALL + 10 - o, LAND[0], LAND[1], LAND[2], 0, 0.45, -Math.PI / 2],
    [FALL + 13 - o, LAND[0], LAND[1] + 0.05, LAND[2], 0, 0.45, -Math.PI / 2 + 0.06],
    [FALL + 16 - o, LAND[0], LAND[1], LAND[2], 0, 0.45, -Math.PI / 2],
  ];
};

const envParams = (o: number, s: {clock0?: number; door?: [number, number][]} = {}): FactoryParams => ({
  clock0: s.clock0 ?? o,
  shake: {index: SHAKER, windows: [[-200, 182], [1748, 2000]], strength: 1},
  hide: o >= FALL - 10 && o < 1674 ? [FALLER] : [],
  loose: o >= FALL - 10 && o < 1674 ? {keys: fallKeys(o), knock: [[545 - o, 640 - o]], shake: [[492 - o, 520 - o]]} : undefined,
  door: s.door ?? (o >= 720 ? [[722 - o, 0], [752 - o, 1]] : [[0, 0]]),
  terminal: TERMINAL.map((t) => ({...t, at: t.at - o})),
  beacon: 'beacon',
  spark: 'spark',
});

// ---------------------------------------------------------------- performances (episode frames)

const loopReach = (start: number, end: number, period: number, side: 'left' | 'right', target: Vec3, phase = 0): CharacterAction[] => {
  const out: CharacterAction[] = [];
  for (let s = start + phase; s < end; s += period) out.push({type: 'reach', start: s, end: s + period * 0.55, side, target, elbow: 0.5, blend: 7});
  return out;
};

const sharedSpeak = (id: string): CharacterAction => ({type: 'speak', start: f(at(id)), end: f(at(id) + TIMING[id].duration), envelope: TIMING[id].envelope!, gain: 0.55});

/** Evan in the hall (S1–S3). */
const evanHall: CharacterInstance = {
  id: 'evan',
  character: 'evan',
  position: HERO,
  heading: 90,
  actions: [
    {type: 'expression', start: -30, end: 180, fear: 0.9, blend: 1},
    {type: 'lookAt', start: -30, end: 176, target: [0, 1.2, crateZ(SHAKER, 140)], blend: 1},
    {type: 'flinch', start: 92, end: 140, strength: 0.6},
    // S2: turns to the supervisor, then back to the console.
    {type: 'expression', start: 180, end: 465, fear: 0.2, blend: 20},
    {type: 'turn', start: 176, end: 190, heading: headingTo(HERO, SUP_STOP)},
    {type: 'lookAt', start: 180, end: 312, target: [SUP_STOP[0], 1.72, SUP_STOP[1]], blend: 10},
    {type: 'turn', start: 312, end: 326, heading: 90},
    ...loopReach(330, 460, 44, 'right', [0.86, 1.0, 2.3]),
    {type: 'lookAt', start: 326, end: 470, target: [0.8, 1.0, 2.4], blend: 10},
    // A glance at the restricted door.
    {type: 'lookAt', start: 360, end: 392, target: [0, 1.6, -30], blend: 8},
    // S3: the crate falls.
    {type: 'flinch', start: FALL + 10, end: FALL + 60, strength: 1},
    {type: 'expression', start: FALL + 8, end: 720, fear: 0.85, blend: 6},
    {type: 'lookAt', start: FALL - 6, end: 690, target: [LAND[0], LAND[1], LAND[2]], blend: 6},
    {type: 'walk', start: 520, end: 575, to: CRATE_SPOT, stride: 0.42, ease: 'easeInOut'},
    {type: 'turn', start: 570, end: 584, heading: headingTo(CRATE_SPOT, [LAND[0], LAND[2]])},
    {type: 'lean', start: 588, end: 690, amount: 1.3, blend: 18},
    {type: 'flinch', start: heard('v05') + 2, end: heard('v05') + 36, strength: 0.6},
    {type: 'expression', start: heard('v05'), end: 720, fear: 1, blend: 4},
    // "It sounded human." He straightens and looks to the restricted door.
    {type: 'turn', start: 690, end: 706, heading: 0},
    {type: 'lookAt', start: 690, end: 760, target: [0, 1.5, -30], blend: 10},
  ],
};

/** Evan in the manufacturing room (S4–S6). */
const evanRoom: CharacterInstance = {
  id: 'evan',
  character: 'evan',
  position: [0.1, -28.6],
  heading: 0,
  actions: [
    {type: 'expression', start: 600, end: 1000, fear: 0.7, blend: 1},
    {type: 'walk', start: 752, end: 812, to: DOOR_IN, stride: 0.45, ease: 'easeOut'},
    {type: 'lookAt', start: 800, end: 900, target: [0, 2.0, -50], blend: 12},
    {type: 'lookAt', start: 900, end: 995, target: [-2.4, 1.5, -35], blend: 12},
    {type: 'walk', start: 995, end: 1055, to: AT_TERM, stride: 0.45, ease: 'easeInOut'},
    {type: 'turn', start: 1050, end: 1064, heading: 180},
    {type: 'lookAt', start: 1055, end: 1400, target: [F.terminal[0], F.terminal[1], F.terminal[2]], blend: 10},
    {type: 'expression', start: 1000, end: 1700, fear: 0.6, blend: 30},
    {type: 'expression', start: 1162, end: 1700, fear: 1, blend: 30},
    // S6: he turns and backs away from the supervisor.
    {type: 'turn', start: 1396, end: 1410, heading: headingTo(AT_TERM, SUP_ROOM)},
    {type: 'flinch', start: 1398, end: 1440, strength: 0.9},
    {type: 'lookAt', start: 1400, end: 1700, target: [SUP_ROOM[0], 1.72, SUP_ROOM[1]], blend: 8},
    {type: 'walk', start: 1500, end: 1640, to: BACKED, stride: 0.34, backward: true, ease: 'easeInOut'},
  ],
};

const supervisorHall: CharacterInstance = {
  id: 'supervisor',
  character: 'supervisor',
  position: [2.4, -6],
  heading: 180,
  actions: [
    {type: 'walk', start: 60, end: 182, to: SUP_STOP, stride: 0.7, ease: 'easeOut'},
    {type: 'turn', start: 178, end: 190, heading: headingTo(SUP_STOP, HERO)},
    {type: 'lookAt', start: 185, end: 320, target: [HERO[0], 1.65, HERO[1]], blend: 10},
    sharedSpeak('v02'),
    // Walks back toward the restricted door while Evan works.
    {type: 'walk', start: 330, end: 470, to: [1.9, -8], stride: 0.7, ease: 'easeIn'},
  ],
};

const supervisorRoom: CharacterInstance = {
  id: 'supervisor',
  character: 'supervisor',
  position: [1.6, -37.5],
  heading: 180,
  actions: [
    {type: 'walk', start: 1318, end: 1380, to: SUP_ROOM, stride: 0.6, ease: 'easeOut'},
    {type: 'turn', start: 1376, end: 1388, heading: headingTo(SUP_ROOM, AT_TERM)},
    {type: 'lookAt', start: 1380, end: 1700, target: [AT_TERM[0], 1.65, AT_TERM[1]], blend: 10},
    sharedSpeak('v09'),
  ],
};

const supervisorEntr: CharacterInstance = {
  id: 'supervisor',
  character: 'supervisor',
  position: SUP_ENTR,
  heading: 180,
  props: [{item: 'bundle', hand: 'right', active: [[1640, 1728]], color: '#4e5a50'}],
  actions: [
    sharedSpeak('v11'),
    {type: 'lookAt', start: 1640, end: 1800, target: [CLONE_STOP[0], 1.65, CLONE_STOP[1]], blend: 6},
    {type: 'reach', start: 1686, end: 1736, side: 'right', target: [8.0, 1.1, 10.2], elbow: 0.6, blend: 10},
    {type: 'expression', start: 1640, end: 1800, fear: 0, blend: 1},
    {type: 'smile', start: 1670, end: 1800, amount: 0.35, blend: 10},
  ],
};

const clone: CharacterInstance = {
  id: 'clone',
  character: 'evanStreet',
  position: CLONE_IN,
  heading: 0,
  props: [{item: 'bundle', hand: 'left', active: [[1729, 1800]], color: '#4e5a50'}],
  actions: [
    {type: 'walk', start: 1672, end: 1700, to: CLONE_STOP, stride: 0.5, ease: 'easeOut'},
    {type: 'lookAt', start: 1660, end: 1748, target: [SUP_ENTR[0], 1.75, SUP_ENTR[1]], blend: 6},
    {type: 'reach', start: 1712, end: 1800, side: 'left', target: [8.05, 1.08, 10.1], elbow: 0.7, blend: 10},
    {type: 'smile', start: 1700, end: 1748, amount: 0.25, blend: 10},
    // He looks toward the line, where a crate starts to shake.
    {type: 'lookAt', start: 1746, end: 1800, target: [0, 1.2, 4], blend: 8, maxYaw: 80},
    {type: 'expression', start: 1752, end: 1800, fear: 0.35, blend: 10},
  ],
};

const WORKERS: {def: string; pos: Vec2; h: number; target: Vec3; phase: number}[] = [
  {def: 'workerA', pos: [5.35, -4], h: 90, target: [4.9, 1.0, -4], phase: 0},
  {def: 'workerB', pos: [5.35, -11], h: 90, target: [4.9, 1.0, -11], phase: 0},
  {def: 'workerC', pos: [5.35, -18], h: 90, target: [4.9, 1.0, -18], phase: 0},
  {def: 'workerD', pos: [-3.85, -2], h: 90, target: [-4.3, 1.0, -2], phase: 0},
  {def: 'workerA', pos: [0.95, -14], h: 90, target: [0.35, 1.05, -14], phase: 0},
  {def: 'workerC', pos: [-6.95, -9.5], h: -90, target: [-6.3, 1.05, -9.5], phase: 0},
  {def: 'workerB', pos: [-0.95, -19], h: -90, target: [-0.35, 1.05, -19], phase: 0},
];
/** All of them move in perfect sync: the same reach, every 1.5 s. */
const workers = (): CharacterInstance[] =>
  WORKERS.map((w, i) => ({
    id: `worker${i}`,
    character: w.def,
    position: w.pos,
    heading: w.h,
    actions: [...loopReach(-60, 1800, 45, 'right', w.target, w.phase), {type: 'lookAt', start: -60, end: 1800, target: w.target, blend: 1}],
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
  clock0?: number;
  handheld?: number;
}

const seg = (s: Seg): SceneSpec => ({
  id: `TF-${s.id}`,
  title: `The Factory — ${s.id}`,
  fps: FPS,
  durationInFrames: s.end - s.start,
  environment: {
    type: 'factory',
    params: envParams(s.start, {clock0: s.clock0}) as unknown as Record<string, unknown>,
    ambient: s.room ? '#16221c' : '#1e2622',
    lights: s.lights,
    fog: {color: s.room ? '#08120c' : '#121814', near: s.room ? 7 : 10, far: s.room ? 34 : 62, sheets: 0},
  },
  characters: s.cast.map((c) => shiftInst(c, s.start)),
  camera: {handheld: s.handheld ?? 0.005, shots: s.shots},
  dialogue: CAPTIONS.map((c) => ({...c, start: c.start - s.start, end: c.end - s.start})).filter((c) => c.end > 0 && c.start < s.end - s.start),
  look: {fadeIn: 0, fadeOut: 0, captions: 'pixel'},
});

const cam = (position: Vec3, lookAt: Vec3, fov: number) => ({position, lookAt, fov});
type Cam = ReturnType<typeof cam>;
const move = (start: number, end: number, from: Cam, to: Cam, ease: 'linear' | 'easeOut' | 'easeInOut' = 'linear'): CameraShot => ({type: 'move', start, end, from, to, ease});
const lerp3 = (a: Vec3, b: Vec3, k: number): Vec3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// The opening composition (and the loop back into it).
const OPEN_A = cam([1.0, 1.02, 6.4], [0.0, 1.12, 2.6], 46);
const OPEN_B = cam([0.9, 1.06, 5.9], [0.0, 1.14, 3.0], 42);
const OPEN_PRE = cam(lerp3(OPEN_A.position, OPEN_B.position, -21 / 90), lerp3(OPEN_A.lookAt, OPEN_B.lookAt, -21 / 90), 46 + (46 - 42) * (21 / 90));

const hall = [L.hallKey(), L.hallMid(), L.beacon(), L.green(), L.hallFar(), L.hallRight()];
const H = (n: number) => hall.slice(0, n);
const W = workers();
const EH = evanHall;

const SEGS: Seg[] = [
  // S1 — the hook.
  {id: '1a', start: 0, end: 90, lights: H(6), shots: [move(0, 90, OPEN_A, OPEN_B)], cast: [EH, ...W]},
  {id: '1b', start: 90, end: 180, lights: H(6), shots: [move(0, 90, cam([0.75, 1.62, 3.75], [1.35, 1.6, 2.35], 40), cam([0.82, 1.62, 3.6], [1.35, 1.62, 2.38], 34), 'easeOut')], cast: [EH, supervisorHall, ...W]},
  // S2 — the rules.
  {id: '2a', start: 180, end: 228, lights: H(6), shots: [move(0, 48, cam([10.5, 6.8, 9.5], [-1.5, 0.8, -12], 62), cam([10.2, 6.6, 9.0], [-1.5, 0.8, -12], 60))], cast: [EH, supervisorHall, ...W], handheld: 0.003},
  {id: '2b', start: 228, end: 312, lights: H(6), shots: [move(0, 84, cam([1.85, 1.78, 3.35], [1.5, 1.62, 0.6], 40), cam([1.82, 1.76, 3.2], [1.5, 1.62, 0.6], 36))], cast: [EH, supervisorHall, ...W]},
  {id: '2c', start: 312, end: 392, lights: H(6), shots: [move(0, 80, cam([0.58, 1.42, 0.95], [1.25, 1.4, 2.4], 48), cam([0.6, 1.42, 1.1], [1.25, 1.42, 2.4], 44))], cast: [EH, supervisorHall, ...W]},
  {id: '2d', start: 392, end: 465, lights: [L.hallRight(), L.hallMid(), L.beacon(), L.green(), L.hallFar(), L.hallKey()], shots: [move(0, 73, cam([4.7, 1.7, 0.5], [5.35, 1.3, -9], 32), cam([4.72, 1.72, -0.2], [5.35, 1.3, -9.5], 30))], cast: [supervisorHall, ...W]},
  // S3 — it falls; something knocks; a voice.
  {id: '3a', start: 465, end: 540, lights: H(6), shots: [move(0, 75, cam([2.7, 1.9, 0.9], [0.5, 0.8, 4.6], 56), cam([2.65, 1.85, 1.1], [0.6, 0.7, 4.7], 54))], cast: [EH, ...W]},
  {id: '3b', start: 540, end: 615, lights: H(6), shots: [move(0, 75, cam([2.2, 0.75, 6.7], [0.95, 0.4, 4.85], 50), cam([2.1, 0.72, 6.5], [0.95, 0.4, 4.85], 46))], cast: [EH, ...W], handheld: 0.004},
  {id: '3c', start: 615, end: 690, lights: H(6), shots: [move(0, 75, cam([0.55, 0.62, 5.7], [1.5, 1.35, CRATE_SPOT[1]], 52), cam([0.6, 0.64, 5.6], [1.5, 1.42, CRATE_SPOT[1]], 46))], cast: [EH, ...W], handheld: 0.004},
  {id: '3d', start: 690, end: 720, lights: H(6), shots: [move(0, 30, cam([1.78, 1.72, 5.25], [0.0, 1.4, -29], 44), cam([1.76, 1.72, 5.15], [0.0, 1.4, -29], 42))], cast: [EH, ...W]},
  // S4 — the manufacturing room.
  {id: '4a', start: 720, end: 800, room: true, lights: [L.chL(-35), L.chR(-35), L.roomMid(), L.roomNear(), L.hallFar(), L.green()], shots: [move(0, 80, cam([0.7, 1.45, -34.2], [0, 1.45, -29], 54), cam([0.6, 1.5, -34.0], [0, 1.5, -29], 50))], cast: [evanRoom, ...bodies()]},
  {id: '4b', start: 800, end: 900, room: true, lights: [L.chL(-38), L.chR(-38), L.roomMid(), L.roomNear(), L.spark(), L.green()], shots: [move(0, 100, cam([0.25, 1.7, -30.9], [0, 1.4, -50], 58), cam([0.2, 4.4, -30.6], [0, 0.8, -52], 62), 'easeInOut')], cast: [evanRoom, ...bodies()], handheld: 0.003},
  {id: '4c', start: 900, end: 990, room: true, lights: [L.chL(-35), L.chR(-35), L.roomMid(), L.roomNear(), L.spark(), L.green()], shots: [move(0, 90, cam([-0.4, 1.75, -33.6], [-2.4, 1.45, -35], 50), cam([-0.7, 1.7, -34.0], [-2.4, 1.5, -35], 42))], cast: [evanRoom, ...bodies()], handheld: 0.003},
  // S5 — the terminal.
  {id: '5a', start: 990, end: 1060, room: true, lights: [L.screen(990, SCREEN_ON), L.chR(-35), L.roomMid(), L.roomNear(), L.spark(), L.chL(-35)], shots: [move(0, 70, cam([4.95, 1.65, -30.85], [1.5, 1.25, -32.4], 54), cam([4.95, 1.65, -30.85], [2.6, 1.3, -31.9], 50))], cast: [evanRoom, ...bodies()]},
  {id: '5b', start: 1060, end: 1230, room: true, lights: [L.screen(1060, SCREEN_ON), L.screenRed(1060, RED_ON), L.roomMid(), L.roomNear(), L.chR(-35), L.chL(-35)], shots: [move(0, 170, cam([F.terminal[0] + 0.03, F.terminal[1] - 0.04, F.terminal[2] - 1.25], [F.terminal[0], F.terminal[1] - 0.12, F.terminal[2]], 40), cam([F.terminal[0] + 0.01, F.terminal[1] - 0.04, F.terminal[2] - 1.12], [F.terminal[0], F.terminal[1] - 0.12, F.terminal[2]], 40))], cast: [], handheld: 0.002},
  {id: '5c', start: 1230, end: 1320, room: true, lights: [L.screen(1230, SCREEN_ON), L.screenRed(1230, RED_ON), L.roomMid(), L.roomNear(), L.chR(-35), L.chL(-35)], shots: [move(0, 90, cam([3.45, 1.55, -30.95], [3.5, 1.58, -31.6], 52), cam([3.47, 1.6, -31.05], [3.5, 1.6, -31.6], 40), 'easeInOut')], cast: [evanRoom, ...bodies()], handheld: 0.002},
  // S6 — the supervisor; it was never real.
  {id: '6a', start: 1320, end: 1410, room: true, lights: [L.screen(1320, SCREEN_ON), L.screenRed(1320, RED_ON), L.roomMid(), L.roomNear(), L.chR(-35), L.chL(-35)], shots: [move(0, 90, cam([3.9, 1.55, -30.98], [3.15, 1.6, -32.6], 56), cam([3.9, 1.56, -30.98], [3.1, 1.62, -32.7], 52))], cast: [evanRoom, supervisorRoom, ...bodies()], handheld: 0.002},
  {id: '6b', start: 1410, end: 1500, room: true, lights: [L.screen(1410, SCREEN_ON), L.screenRed(1410, RED_ON), L.roomMid(), L.roomNear(), L.chR(-35), L.chL(-35)], shots: [move(0, 90, cam([3.95, 1.82, -31.2], [SUP_ROOM[0], 1.7, SUP_ROOM[1]], 38), cam([3.9, 1.8, -31.3], [SUP_ROOM[0], 1.72, SUP_ROOM[1]], 32))], cast: [evanRoom, supervisorRoom, ...bodies()]},
  {id: '6c', start: 1500, end: 1590, room: true, lights: [L.screenRed(1500, RED_ON), L.roomNear(), L.roomMid(), L.chR(-35), L.spark(), L.chL(-35)], shots: [{type: 'track', start: 0, end: 90, position: [6.0, 1.6, -33.9], target: 'evan', fov: 44, offset: [0, -0.15, 0]}], cast: [evanRoom, supervisorRoom, ...bodies()]},
  {id: '6d', start: 1590, end: 1674, room: true, lights: [L.chL(-40), L.chR(-40), L.roomMid(), L.roomNear(), L.spark(), L.screenRed(1590, RED_ON)], shots: [move(0, 84, cam([-1.0, 3.4, -44], [4.0, 1.0, -32.0], 56), cam([-0.8, 3.2, -42.5], [4.2, 1.0, -32.0], 54))], cast: [evanRoom, supervisorRoom, ...bodies()], handheld: 0.003},
  // S7 — his first shift. Then the loop.
  {id: '7a', start: 1674, end: 1746, lights: [L.entrance(), L.amberEntr(), L.hallKey(), L.hallMid(), L.beacon(), L.green()], shots: [move(0, 72, cam([10.3, 1.72, 9.6], [7.9, 1.5, 10.15], 46), cam([10.1, 1.72, 9.75], [7.9, 1.5, 10.15], 42))], cast: [clone, supervisorEntr, ...W]},
  {id: '7b', start: 1746, end: 1779, lights: [L.entrance(), L.amberEntr(), L.hallKey(), L.hallMid(), L.beacon(), L.green()], shots: [move(0, 33, cam([7.0, 1.72, 9.4], [8.0, 1.66, 10.55], 38), cam([7.05, 1.72, 9.5], [8.0, 1.66, 10.55], 34))], cast: [clone, supervisorEntr, ...W]},
  {id: '7c', start: 1779, end: 1800, lights: H(6), shots: [move(0, 21, OPEN_PRE, OPEN_A)], cast: [EH, ...W], clock0: -21},
];

export const theFactoryScenes: SceneSpec[] = SEGS.map(seg);

// ---------------------------------------------------------------- sound (episode frames)

const LOOPED = new Set(['vent-hum', 'fluorescent-buzz', 'ambience-drone', 'heartbeat', 'light-buzz']);
const sfx = (src: string, start: number, volume = 1, duration?: number): SoundCue => ({src: `audio/${src}.wav`, start, volume, duration, ...(LOOPED.has(src) && duration ? {loop: true} : {})});
const fx = (id: string, start: number, volume = 1, duration?: number, loop = false): SoundCue => ({src: `audio/factory/${id}.wav`, start, volume, duration, ...(loop ? {loop: true} : {})});
const steps = (a: number, b: number, n: number, vol: number) => Array.from({length: n}, (_, i) => sfx('footstep-echo', Math.round(a + ((i + 0.5) / n) * (b - a)), vol));

const ROOM_IN = 720;
const ENTR = 1674;

export const theFactory: EpisodeSpec = {
  id: 'TheFactory',
  title: '003: The Factory',
  fps: FPS,
  scenes: theFactoryScenes,
  audio: {
    sfx: [
      ...VOICE.map((v) => fx(v.id, f(v.at), 1)),
      // Hall beds: conveyor motors, distant machinery, electrical hum.
      fx('x-conveyor', 0, 0.5, ROOM_IN, true),
      fx('x-machines', 0, 0.45, ROOM_IN, true),
      sfx('vent-hum', 0, 0.25, ROOM_IN),
      sfx('fluorescent-buzz', 0, 0.12, ROOM_IN),
      // Room beds: muffled machinery, hum, drone.
      fx('x-machines', ROOM_IN, 0.28, ENTR - ROOM_IN, true),
      sfx('light-buzz', ROOM_IN, 0.18, ENTR - ROOM_IN),
      sfx('ambience-drone', ROOM_IN, 0.3, ENTR - ROOM_IN),
      // Back in the hall.
      fx('x-conveyor', ENTR, 0.5, 1800 - ENTR, true),
      fx('x-machines', ENTR, 0.45, 1800 - ENTR, true),
      sfx('vent-hum', ENTR, 0.25, 1800 - ENTR),
      // S1: the thrashing crate.
      fx('x-shake', 0, 0.75),
      fx('x-shake', 88, 0.6),
      sfx('bang-muffled', 6, 0.35),
      sfx('sting-low', 92, 0.3),
      // S2: footsteps of the supervisor.
      ...steps(60, 182, 8, 0.18),
      ...steps(330, 470, 8, 0.12),
      // S3: fall, knocking.
      fx('x-drop', FALL + 8, 0.9),
      fx('x-shake', 492, 0.45),
      fx('x-knock', 545, 0.8),
      fx('x-knock', 600, 0.7),
      ...steps(520, 575, 4, 0.22),
      sfx('sting-low', heard('v05') - 4, 0.25),
      // S4: the door; footsteps; the reveal.
      fx('x-door', 720, 0.9),
      ...steps(752, 812, 5, 0.25),
      sfx('riser', 800, 0.16, 190),
      // S5: terminal clicks.
      ...[1050, 1110, 1124, 1136].map((s) => sfx('light-click', s, 0.35)),
      sfx('static-hit', 1162, 0.25),
      ...steps(995, 1055, 5, 0.22),
      // S6.
      sfx('sting-low', 1330, 0.32),
      ...steps(1318, 1380, 4, 0.18),
      sfx('heartbeat', 1440, 0.3, ENTR - 1440),
      ...steps(1500, 1640, 7, 0.22),
      // S7: the door; the crate starts again (and keeps going into frame 0).
      sfx('door-creak', 1668, 0.3),
      ...steps(1672, 1700, 3, 0.2),
      fx('x-shake', 1752, 0.6),
    ],
  },
};

/** Caption sheet (episode seconds) for checking. */
export const factorySheet = () => CAPTIONS.map((c) => ({text: c.text, in: +(c.start / FPS).toFixed(2), out: +(c.end / FPS).toFixed(2)}));
