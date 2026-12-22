import {BED, TABLES, type BedroomParams} from '../engine/environments/Bedroom';
import type {SkyParams} from '../engine/environments/Sky';
import {STREET, type CarSpec, type SuburbParams} from '../engine/environments/Suburb';
import type {
  AudioSpec,
  CameraShot,
  CharacterAction,
  CharacterInstance,
  DialogueLine,
  EnvironmentSpec,
  EpisodeSpec,
  LightSpec,
  SceneSpec,
  SoundCue,
  Vec2,
  Vec3,
} from '../engine/types';
import {TIMING} from './stay-asleep-timing';

/**
 * STAY ASLEEP (60 s, LostPolygon)
 *
 * A bedroom at midnight inside a house on a suburban street (the Suburb
 * world, shared with The Emergency Broadcast). Everything is written in
 * EPISODE frames (30 fps) and sliced into short segments, so each shot gets
 * its own six lights; the episode plays them back to back.
 *
 * Voices are ElevenLabs clips from the user's account, cached in
 * public/audio/stay-asleep (see lines.json / prep.json). Their measured
 * durations and character timings (stay-asleep-timing.ts) place the voice,
 * the captions and the girlfriend's mouth.
 *
 *   S1   0–150   Hook: her phone rattles on the bedside table. His face.
 *   S2 150–450   Police lights, no sirens. Alert: do not respond.
 *   S3 450–750   She speaks in her sleep. He backs away.
 *   S4 750–1050  The street is full of sleepers. Every head turns.
 *   S5 1050–1350 Alert: too late. The mattress creaks. She is standing.
 *   S6 1350–1650 He pretends to sleep. She leans over him.
 *   S7 1650–1800 Alert cancelled. Except you. Black.
 */

const FPS = 30;
const f = (s: number) => Math.round(s * FPS);

// ---------------------------------------------------------------- voice placement (episode seconds)

type Who = 'narr' | 'alert' | 'gf';
/** `at` = where the clip file starts in the film. */
const VOICE: {id: string; at: number; who: Who}[] = [
  {id: 'v01', at: 0.55, who: 'narr'},
  {id: 'v02', at: 5.6, who: 'narr'},
  {id: 'v03', at: 11.2, who: 'alert'},
  {id: 'v04', at: 15.4, who: 'gf'},
  {id: 'v05', at: 20.5, who: 'narr'},
  {id: 'v06', at: 25.5, who: 'narr'},
  {id: 'v07', at: 35.8, who: 'alert'},
  {id: 'v08', at: 46.8, who: 'narr'},
  {id: 'v09', at: 52.6, who: 'gf'},
  {id: 'v10', at: 58.38, who: 'gf'},
];
const clipAt = (id: string) => VOICE.find((v) => v.id === id)!.at;
/** Episode frame where a phrase of a clip is heard. */
const heard = (id: string, i = 0) => f(clipAt(id) + TIMING[id].phrases![i].start);
const heardEnd = (id: string, i = 0) => f(clipAt(id) + TIMING[id].phrases![i].end);

export const END = heardEnd('v10') + 3; // cut to black right after "Except you."

/** Captions straight from the alignment: each phrase from its first letter to the next phrase (min 1.1 s). */
const CAPTIONS: DialogueLine[] = VOICE.flatMap((v) => {
  const ph = TIMING[v.id].phrases!;
  return ph.map((p, i) => {
    const start = f(v.at + p.start) - 2;
    const next = i + 1 < ph.length ? f(v.at + ph[i + 1].start) - 3 : f(v.at + p.end + 0.45);
    const end = Math.max(next, start + f(1.1));
    return {
      speaker: v.who === 'gf' ? 'girlfriend' : v.who === 'alert' ? 'phone' : null,
      text: p.text,
      start,
      end: Math.min(end, v.id === 'v10' ? END - 1 : 99999),
      tone: v.who === 'alert' ? ('alert' as const) : v.who === 'gf' ? ('disturbing' as const) : ('narration' as const),
    };
  });
});

// ---------------------------------------------------------------- world

const NIGHT = {ambientIn: '#232a40', ambientOut: '#1c2232', fog: '#070910', skyTop: '#03050b', skyHor: '#0e1424'};

/** His seat on the edge of the bed (facing the window corner) and his marks. */
const SITPOS: Vec2 = [0.66, -1.12];
const SIT_H = -140;
const BACKED: Vec2 = [1.35, -0.05];
const WIN: Vec2 = [1.2, 1.55];
const WIN_C: Vec3 = [1.2, 1.5, 2.2];
const BEDSIDE: Vec2 = [1.12, -0.55];
/** Lying: feet position on the mattress (head on the pillow at BED.headZ). */
const LIE_HIM: Vec3 = [BED.x + BED.sides.right, 0.7, -1.98 + 1.78];
const LIE_HER: Vec3 = [BED.x + BED.sides.left, 0.7, -1.9 + 1.66];
const FACE_HER: Vec3 = [BED.x + BED.sides.left, 0.72, -1.78];
const FACE_HIM: Vec3 = [BED.x + BED.sides.right, 0.72, -1.86];
const HER_STAND: Vec2 = [-1.12, -0.55];
const HER_LEAN: Vec2 = [1.02, -1.42];

const PHONE_HER: Vec3 = [TABLES.left[0] + 0.08, TABLES.top, TABLES.left[2] + 0.06];
const PHONE_HIM: Vec3 = [0.1, 0.551, -1.5];

const ALERT1 = ['DO NOT WAKE', 'ANYONE WHO', 'IS ASLEEP.'];
const ALERT2 = ['IF A SLEEPING', 'PERSON BEGINS', 'SPEAKING, DO', 'NOT RESPOND.'];
const ALERT3 = ['IF THEY', 'IDENTIFY YOU', 'AS AWAKE, IT IS', 'ALREADY', 'TOO LATE.'];
const ALERT4 = ['ALERT', 'CANCELLED.', 'EVERYONE IS', 'ASLEEP.'];

// Global phone timeline: what each screen shows, and when it rattles.
const PHONES = {
  her: {position: PHONE_HER, rotY: 0.25, states: [{at: -10, lines: ALERT1}, {at: 330, lines: ALERT2}, {at: 1059, lines: ALERT3}, {at: 1650, lines: ALERT4}] as const, buzz: [[0, 74], [80, 150]] as [number, number][]},
  him: {
    position: PHONE_HIM,
    rotY: -0.06,
    states: [{at: -10, lines: ALERT1}, {at: 200, lines: null}, {at: 318, lines: ALERT2}, {at: 640, lines: null}, {at: 790, lines: 'off'}, {at: 1059, lines: ALERT3}, {at: 1300, lines: null}, {at: 1420, lines: 'off'}, {at: 1652, lines: ALERT4}] as const,
    buzz: [[0, 70], [318, 384], [1059, 1125]] as [number, number][],
  },
};

const headingTo = (from: Vec2, to: Vec2) => (Math.atan2(-(to[0] - from[0]), -(to[1] - from[1])) * 180) / Math.PI;

/** The neighbourhood, sleepwalking: lawns and street. Initial headings are scattered; all snap to his window at TURN. */
const TURN = 975;
const SLEEPERS: {pos: Vec2; h: number; def: string}[] = (() => {
  const spots: [number, number][] = [
    [-2.6, 5.2], [3.8, 4.6], [-0.9, 7.9], [5.6, 7.2], [-5.2, 6.8], [1.6, 10.4], [-3.4, 11.2], [6.6, 11.6], [-7.8, 10.2], [3.4, 13.4],
    [-1.2, 14.2], [9.2, 9.0], [-9.6, 13.8], [8.4, 15.0], [0.2, 17.2], [-5.8, 16.4], [5.2, 18.4], [-11.8, 8.4], [12.6, 12.4], [-13.6, 17.8],
    [11.4, 18.6], [-2.8, 19.6], [15.8, 7.6], [-16.4, 11.4], [2.6, 21.0], [-8.8, 20.4],
  ];
  const defs = ['sleeperA', 'sleeperB', 'sleeperC', 'sleeperD', 'sleeperE', 'sleeperF'];
  return spots.map(([x, z], i) => ({pos: [x, z] as Vec2, h: ((i * 137) % 360) - 180, def: defs[i % defs.length]}));
})();

const suburbExtra = (cars: CarSpec[]): NonNullable<EnvironmentSpec['extras']>[number] => ({
  type: 'suburb',
  offset: [0, 0, 0],
  params: {
    glassTint: '#121a26',
    houses: [
      {x: 0.5, z: STREET.facade, facing: 1, siding: '#6a6e78', roof: '#2e2a2a', door: -3.3, windows: [{x: 0.7, w: 1.6, hole: true}, {x: 3.4, w: 1.2}], garage: true, chimney: true, porchLight: 'porch'},
      {x: 1.0, z: STREET.across, facing: -1, siding: '#8a8070', roof: '#3a2a24', door: -3.0, windows: [{x: 0.8, w: 1.6}, {x: 3.4, w: 1.2}], garage: true},
      {x: -14.5, z: STREET.facade, facing: 1, siding: '#7a6a5e', roof: '#33302c', door: 2.5, windows: [{x: -1.5}, {x: 1.0, w: 1.0}], chimney: true},
      {x: 16, z: STREET.facade, facing: 1, siding: '#5e6e7e', roof: '#2a2c30', door: -2.5, windows: [{x: 0.5}, {x: 3.0, w: 1.0}], garage: true},
      {x: -14.5, z: STREET.across, facing: -1, siding: '#6e7e6e', roof: '#2e2a26', door: 2.0, windows: [{x: -1.6}, {x: 1.2}], chimney: true},
      {x: 15.5, z: STREET.across, facing: -1, siding: '#948e7e', roof: '#3a3430', door: -2.0, windows: [{x: 1.0}, {x: 3.4, w: 1.0}]},
      {x: -29, z: STREET.facade, facing: 1, siding: '#6e6058', door: 0, windows: [{x: -2.5}, {x: 2.5}]},
      {x: 30, z: STREET.across, facing: -1, siding: '#62626a', door: 0, windows: [{x: -2.5}, {x: 2.5}]},
    ],
    cars: [{x: 6.8, z: 5.9, rot: -Math.PI / 2, color: '#2a3a4a'}, {x: -5.3, z: 19.4, rot: Math.PI / 2, color: '#1e2a22'}, ...cars],
    trees: [
      {x: -5.6, z: 4.2, s: 1.1},
      {x: 11.2, z: 5.0, s: 0.95},
      {x: -11, z: 20.6, s: 1.05},
      {x: 10.4, z: 21.2, s: 1.0, pine: true},
      {x: -20, z: 5.2, s: 1.2},
      {x: 21, z: 20.2, s: 1.1},
      {x: -24, z: 19, s: 1.1, pine: true},
    ],
    lamps: [
      {x: -7.5, z: 8.2, side: 1, light: 'lampA'},
      {x: 8.5, z: 16.9, side: -1, light: 'lampB'},
      {x: 24, z: 8.2, side: 1, light: 'lampA'},
      {x: -23, z: 16.9, side: -1, light: 'lampB'},
    ],
  } satisfies SuburbParams,
});

const skyExtra: NonNullable<EnvironmentSpec['extras']>[number] = {
  type: 'sky',
  offset: [0, 0, 0],
  params: {radius: 42, keys: [{at: 0, top: NIGHT.skyTop, horizon: NIGHT.skyHor, stars: 1, glow: 0, clouds: '#141822'}], glowDir: [0, 0.1, -1], glowColor: '#203050'} satisfies SkyParams,
};

/** The cruiser that crawls past in S2, and the two parked at the ends of the block later. */
const CRUISER = {lane: 13.9, x0: -26, x1: 24, t0: 124, t1: 444};
const policeCars = (o: number, parked: boolean): CarSpec[] => [
  {x: 0, z: CRUISER.lane, rot: 0, color: '#141618', police: true, drive: [[CRUISER.t0 - o, CRUISER.x0], [CRUISER.t1 - o, CRUISER.x1]]},
  ...(parked ? [{x: -10.5, z: 12.4, rot: 0.4, color: '#141618', police: true}, {x: 12.5, z: 10.6, rot: Math.PI - 0.3, color: '#141618', police: true}] : []),
];

// ---------------------------------------------------------------- lights (o = segment offset)

const L = {
  moon: (): LightSpec => ({id: 'moon', position: [1.2, 1.9, 3.1], color: '#6a7cb0', intensity: 1.35, range: 6}),
  fill: (k = 1): LightSpec => ({id: 'fill', position: [-0.6, 2.3, 0.3], color: '#46527a', intensity: 0.85 * k, range: 6.5}),
  winR: (): LightSpec => ({id: 'winR', position: [1.45, 1.6, 2.7], color: '#ff2418', intensity: 1.35, range: 5.2, flicker: 'police', seed: 0}),
  winB: (): LightSpec => ({id: 'winB', position: [0.95, 1.6, 2.7], color: '#2a4cff', intensity: 1.6, range: 5.2, flicker: 'police', seed: 0.5}),
  phoneHer: (o: number, keys?: [number, number][]): LightSpec => ({id: 'phoneHer', position: [PHONE_HER[0], PHONE_HER[1] + 0.25, PHONE_HER[2] + 0.1], color: '#c8d8ff', intensity: 1.2, range: 1.6, keys: keys?.map(([a, b]) => [a - o, b])}),
  phoneHim: (o: number, keys: [number, number][]): LightSpec => ({id: 'phoneHim', position: [PHONE_HIM[0], PHONE_HIM[1] + 0.28, PHONE_HIM[2]], color: '#c8d8ff', intensity: 1.3, range: 1.7, keys: keys.map(([a, b]) => [a - o, b])}),
  lampA: (): LightSpec => ({id: 'lampA', position: [-7.5, 4.8, 9.5], color: '#ffb060', intensity: 2.3, range: 14}),
  lampB: (): LightSpec => ({id: 'lampB', position: [8.5, 4.8, 15.6], color: '#ffb060', intensity: 2.3, range: 14}),
  moonOut: (): LightSpec => ({id: 'moonOut', position: [-20, 40, 30], color: '#6a7aaa', intensity: 0.95, range: 130}),
  /** Soft cool key over the pillows for the close shots in S6/S7. */
  pillow: (): LightSpec => ({id: 'pillow', position: [-0.25, 1.75, -1.05], color: '#7084b8', intensity: 0.95, range: 2.6}),
  porch: (): LightSpec => ({id: 'porch', position: [-2.15, 2.1, 3.0], color: '#ffd8a0', intensity: 0.8, range: 3.4}),
  copR: (o: number): LightSpec => ({id: 'copR', position: [0, 2.2, CRUISER.lane], color: '#ff2010', intensity: 2.6, range: 13, flicker: 'police', seed: 0, path: [[CRUISER.t0 - o, CRUISER.x0, 2.2, CRUISER.lane], [CRUISER.t1 - o, CRUISER.x1, 2.2, CRUISER.lane]]}),
  copB: (o: number): LightSpec => ({id: 'copB', position: [0, 2.2, CRUISER.lane], color: '#2040ff', intensity: 3.0, range: 13, flicker: 'police', seed: 0.5, path: [[CRUISER.t0 - o, CRUISER.x0, 2.2, CRUISER.lane - 0.4], [CRUISER.t1 - o, CRUISER.x1, 2.2, CRUISER.lane - 0.4]]}),
  parkedR: (): LightSpec => ({id: 'parkedR', position: [-10.5, 2.2, 12.4], color: '#ff2010', intensity: 2.6, range: 14, flicker: 'police', seed: 0}),
  parkedB: (): LightSpec => ({id: 'parkedB', position: [12.5, 2.2, 10.6], color: '#2040ff', intensity: 3.0, range: 14, flicker: 'police', seed: 0.5}),
};
/** Phone screen glow, in episode frames: lit while a notification is up. */
const HIS_GLOW: [number, number][] = [[0, 1], [195, 1], [215, 0.35], [318, 0.35], [320, 1], [630, 1], [650, 0.35], [785, 0.35], [792, 0], [1058, 0], [1060, 1], [1290, 1], [1310, 0.35], [1415, 0.35], [1422, 0], [1651, 0], [1654, 1.1]];
const HER_GLOW: [number, number][] = [[0, 1], [400, 1], [440, 0.35], [1050, 0.35], [1060, 1], [1300, 1], [1330, 0.3]];

// ---------------------------------------------------------------- shifting episode-frame specs into a segment

const shiftAction = (a: CharacterAction, o: number): CharacterAction => ({...a, start: a.start - o, end: a.end - o});
const shiftInst = (c: CharacterInstance, o: number): CharacterInstance => ({...c, actions: c.actions.map((a) => shiftAction(a, o)), visible: c.visible?.map(([a, b]) => [a - o, b - o])});
const shiftKeys = (k: [number, number][] | undefined, o: number) => k?.map(([a, b]) => [a - o, b] as [number, number]);

const bedroomParams = (o: number): BedroomParams => ({
  curtains: [[0, 0.9]],
  coverLeft: shiftKeys([[0, 1], [1190, 1], [1206, 0.3]], o),
  coverRight: [[0, 0.12]],
  phones: [PHONES.her, PHONES.him].map((p) => ({
    position: p.position,
    rotY: p.rotY,
    states: p.states.map((s) => ({at: s.at - o, lines: s.lines as string[] | null | 'off'})),
    buzz: p.buzz.map(([a, b]) => [a - o, b - o] as [number, number]),
  })),
});

// ---------------------------------------------------------------- performances (episode frames)

/** Heel-strike frames for a walk (footsteps). */
const steps = (start: number, end: number, from: Vec2, to: Vec2, stride: number) => {
  const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / stride));
  return Array.from({length: n}, (_, i) => Math.round(start + ((i + 0.6) / n) * (end - start)));
};

const HIM_WALKS = {
  back: [580, 630, SITPOS, BACKED, 0.32] as const,
  toWin: [668, 728, BACKED, WIN, 0.5] as const,
  toBed: [1352, 1386, WIN, BEDSIDE, 0.7] as const,
};

const him: CharacterInstance = {
  id: 'him',
  character: 'boyfriend',
  position: SITPOS,
  heading: SIT_H,
  actions: [
    {type: 'sit', start: -30, end: 578, transition: 16, seatHeight: 0.56},
    {type: 'expression', start: -30, end: 1395, fear: 0.55, blend: 1},
    // S1/S2: staring at the phone, then out of the window.
    {type: 'lookAt', start: -30, end: 200, target: [1.7, 1.12, -0.25], blend: 1},
    {type: 'lookAt', start: 196, end: 318, target: WIN_C, blend: 10},
    {type: 'lookAt', start: 314, end: 425, target: [PHONE_HIM[0], PHONE_HIM[1], PHONE_HIM[2]], blend: 8},
    // S2 end / S3: over his shoulder at her.
    {type: 'lookAt', start: 420, end: 700, target: FACE_HER, blend: 14},
    {type: 'flinch', start: heard('v04') + 2, end: heard('v04') + 40, strength: 0.7},
    {type: 'expression', start: heard('v04'), end: 1395, fear: 1, blend: 6},
    {type: 'stand', start: 0, end: 1352},
    {type: 'walk', start: HIM_WALKS.back[0], end: HIM_WALKS.back[1], to: BACKED, stride: 0.32, backward: true, ease: 'easeOut'},
    {type: 'turn', start: 655, end: 672, heading: 180},
    {type: 'walk', start: HIM_WALKS.toWin[0], end: HIM_WALKS.toWin[1], to: WIN, stride: 0.5, ease: 'easeInOut'},
    {type: 'lookAt', start: 690, end: 1250, target: [1.2, 1.4, 10], blend: 15},
    // S4: when every head turns to the window, he recoils.
    {type: 'flinch', start: TURN + 4, end: TURN + 50, strength: 1},
    // S5: the phone behind him; the mattress; he turns around.
    {type: 'turn', start: 1248, end: 1262, heading: 0},
    {type: 'lookAt', start: 1246, end: 1352, target: [HER_STAND[0], 1.5, HER_STAND[1]], blend: 8},
    // S6: back to bed, eyes shut, rigid.
    {type: 'walk', start: HIM_WALKS.toBed[0], end: HIM_WALKS.toBed[1], to: BEDSIDE, stride: 0.7, ease: 'easeIn'},
    {type: 'lie', start: 1388, end: 1900, at: LIE_HIM, heading: 180, transition: 6},
    {type: 'eyes', start: 1388, end: 1715, closed: 1, blend: 2},
    {type: 'expression', start: 1388, end: 1900, fear: 0.15, blend: 1},
    // S7: eyes snap open in terror.
    {type: 'expression', start: 1715, end: 1900, fear: 1, blend: 3},
  ],
};

const herEnv = TIMING;
const her: CharacterInstance = {
  id: 'girlfriend',
  character: 'girlfriend',
  position: HER_STAND,
  heading: headingTo(HER_STAND, WIN),
  actions: [
    // Asleep: on her back, eyes shut, perfectly still. Gets up off-screen at the creak (1200).
    {type: 'lie', start: -30, end: 1200, at: LIE_HER, heading: 180, transition: 1, still: true},
    {type: 'eyes', start: -30, end: 1900, closed: 1, blend: 1},
    {type: 'speak', start: f(clipAt('v04')), end: f(clipAt('v04') + herEnv.v04.duration), envelope: herEnv.v04.envelope!, gain: 0.32},
    // S6: she glides around the foot of the bed to his side and folds over him.
    {type: 'walk', start: 1500, end: 1532, to: [0.1, 0.42], stride: 0.28, ease: 'linear'},
    {type: 'walk', start: 1532, end: 1566, to: [1.05, 0.25], stride: 0.28, ease: 'linear'},
    {type: 'walk', start: 1566, end: 1590, to: HER_LEAN, stride: 0.28, ease: 'easeOut'},
    {type: 'turn', start: 1586, end: 1598, heading: headingTo(HER_LEAN, [FACE_HIM[0], FACE_HIM[2]])},
    {type: 'lean', start: 1594, end: 1900, amount: 2.6, blend: 26},
    {type: 'lookAt', start: 1594, end: 1900, target: FACE_HIM, blend: 20},
    {type: 'speak', start: f(clipAt('v09')), end: f(clipAt('v09') + herEnv.v09.duration), envelope: herEnv.v09.envelope!, gain: 0.5},
    {type: 'smile', start: 1716, end: 1900, amount: 1, blend: 10},
    {type: 'speak', start: f(clipAt('v10')), end: f(clipAt('v10') + herEnv.v10.duration), envelope: herEnv.v10.envelope!, gain: 0.45},
  ],
};
/** Once she is up, something else is moving her: crooked head, a faint twitch. */
const herUp = (o: number): CharacterInstance => ({...shiftInst(her, o), distort: {tilt: 14, twitch: 0.25}});

const sleepers = (o: number): CharacterInstance[] =>
  SLEEPERS.map((s, i) => {
    const face = headingTo(s.pos, [WIN_C[0], WIN_C[2]]);
    return shiftInst(
      {
        id: `sleeper${i}`,
        character: s.def,
        position: s.pos,
        heading: s.h,
        actions: [
          {type: 'eyes', start: -30, end: 1900, closed: 1, blend: 1},
          // All at once, mechanically: 5 frames, no ease.
          {type: 'turn', start: TURN, end: TURN + 5, heading: face, ease: 'linear'},
          {type: 'lookAt', start: TURN, end: 1900, target: WIN_C, blend: 4, maxYaw: 30},
        ],
      },
      o,
    );
  });

// ---------------------------------------------------------------- segments

interface Seg {
  id: string;
  start: number;
  end: number;
  lights: LightSpec[];
  shots: CameraShot[];
  cast: CharacterInstance[];
  outside?: boolean;
  parked?: boolean;
  ambient?: string;
  handheld?: number;
  cutToBlack?: number;
}

const seg = (s: Seg): SceneSpec => ({
  id: `SA-${s.id}`,
  title: `Stay Asleep — ${s.id}`,
  fps: FPS,
  durationInFrames: s.end - s.start,
  environment: {
    type: 'bedroom',
    params: bedroomParams(s.start) as unknown as Record<string, unknown>,
    ambient: s.ambient ?? (s.outside ? NIGHT.ambientOut : NIGHT.ambientIn),
    lights: s.lights,
    fog: {color: NIGHT.fog, near: s.outside ? 8 : 6, far: s.outside ? 55 : 40, sheets: 0},
    extras: [suburbExtra(policeCars(s.start, !!s.parked)), skyExtra],
  },
  characters: s.cast,
  camera: {handheld: s.handheld ?? 0.005, shots: s.shots},
  dialogue: CAPTIONS.map((c) => ({...c, start: c.start - s.start, end: c.end - s.start})).filter((c) => c.end > 0 && c.start < s.end - s.start),
  look: {fadeIn: 0, fadeOut: 0, captions: 'cinematic', ...(s.cutToBlack !== undefined ? {cutToBlack: s.cutToBlack - s.start} : {})},
});

const cam = (position: Vec3, lookAt: Vec3, fov: number) => ({position, lookAt, fov});
const move = (start: number, end: number, from: ReturnType<typeof cam>, to: ReturnType<typeof cam>, ease: 'linear' | 'easeOut' | 'easeInOut' = 'linear'): CameraShot => ({type: 'move', start, end, from, to, ease});

const inRoom = (o: number) => [shiftInst(him, o), shiftInst(her, o)];
const inRoomUp = (o: number) => [shiftInst(him, o), herUp(o)];
const PH = PHONE_HER;
const PM = PHONE_HIM;

const SEGS: Seg[] = [
  // S1 — the hook: her phone rattling beside her sleeping face.
  {
    id: '1a',
    start: 0,
    end: 81,
    lights: [L.phoneHer(0, HER_GLOW), L.moon(), L.fill(0.8), L.winR(), L.winB(), L.phoneHim(0, HIS_GLOW)],
    shots: [
      move(0, 34, cam([PH[0] + 0.01, PH[1] + 0.25, PH[2] + 0.07], [PH[0], PH[1], PH[2] - 0.004], 48), cam([PH[0] + 0.01, PH[1] + 0.26, PH[2] + 0.08], [PH[0], PH[1], PH[2] - 0.004], 48)),
      move(34, 81, cam([PH[0] + 0.01, PH[1] + 0.26, PH[2] + 0.08], [PH[0], PH[1], PH[2] - 0.004], 48), cam([PH[0] - 0.05, PH[1] + 0.68, PH[2] + 0.45], [FACE_HER[0] - 0.15, 0.66, -1.84], 56), 'easeInOut'),
    ],
    cast: inRoom(0),
  },
  {
    id: '1b',
    start: 81,
    end: 150,
    lights: [L.phoneHim(81, HIS_GLOW), L.moon(), L.fill(0.8), L.winR(), L.winB(), L.phoneHer(81, HER_GLOW)],
    shots: [move(0, 69, cam([1.18, 1.22, -0.52], [0.7, 1.18, -1.12], 44), cam([1.1, 1.2, -0.6], [0.69, 1.17, -1.12], 40), 'easeOut')],
    cast: inRoom(81),
  },
  // S2 — he sits beside her; the window flashes red and blue.
  {
    id: '2a',
    start: 150,
    end: 285,
    lights: [L.moon(), L.fill(1.8), L.winR(), L.winB(), L.phoneHim(150, HIS_GLOW), L.copR(150)],
    shots: [move(0, 135, cam([-0.9, 1.5, 0.6], [0.3, 0.85, -1.4], 60), cam([-0.85, 1.48, 0.5], [0.3, 0.85, -1.4], 56))],
    cast: inRoom(150),
  },
  {
    id: '2b',
    start: 285,
    end: 318,
    lights: [L.copR(285), L.copB(285), L.lampA(), L.lampB(), L.moonOut(), L.porch()],
    shots: [move(0, 33, cam([1.2, 1.55, 1.75], [1.4, 1.0, 13.5], 60), cam([1.2, 1.55, 1.8], [2.0, 1.0, 13.5], 60))],
    cast: [],
    outside: true,
  },
  {
    id: '2c',
    start: 318,
    end: 420,
    lights: [L.phoneHim(318, HIS_GLOW), L.moon(), L.fill(0.7), L.winR(), L.winB(), L.copR(318)],
    shots: [move(0, 102, cam([PM[0], PM[1] + 0.29, PM[2] + 0.06], [PM[0], PM[1], PM[2] - 0.002], 50), cam([PM[0], PM[1] + 0.27, PM[2] + 0.055], [PM[0], PM[1], PM[2] - 0.002], 50))],
    cast: inRoom(318),
  },
  {
    id: '2d',
    start: 420,
    end: 450,
    lights: [L.moon(), L.fill(), L.winR(), L.winB(), L.phoneHim(420, HIS_GLOW), L.phoneHer(420, HER_GLOW)],
    shots: [move(0, 30, cam([-0.15, 1.35, -0.95], [0.66, 1.15, -1.15], 48), cam([-0.12, 1.35, -0.98], [0.66, 1.15, -1.15], 46))],
    cast: inRoom(420),
  },
  // S3 — she speaks without waking.
  {
    id: '3a',
    start: 450,
    end: 560,
    lights: [L.moon(), L.fill(0.6), L.winR(), L.winB(), L.phoneHer(450, HER_GLOW), L.phoneHim(450, HIS_GLOW)],
    shots: [move(0, 110, cam([FACE_HER[0] + 0.1, FACE_HER[1] + 0.42, FACE_HER[2] + 0.36], FACE_HER, 46), cam([FACE_HER[0] + 0.07, FACE_HER[1] + 0.34, FACE_HER[2] + 0.28], FACE_HER, 42))],
    cast: inRoom(450),
    handheld: 0.003,
  },
  {
    id: '3b',
    start: 560,
    end: 650,
    lights: [L.moon(), L.fill(), L.winR(), L.winB(), L.phoneHim(560, HIS_GLOW), L.phoneHer(560, HER_GLOW)],
    shots: [move(0, 90, cam([-0.6, 1.35, 0.8], [0.9, 1.1, -0.9], 52), cam([-0.6, 1.4, 0.95], [1.1, 1.25, -0.5], 54), 'easeInOut')],
    cast: inRoom(560),
  },
  {
    id: '3c',
    start: 650,
    end: 750,
    lights: [L.moon(), L.fill(), L.winR(), L.winB(), L.phoneHer(650, HER_GLOW), L.phoneHim(650, HIS_GLOW)],
    shots: [move(0, 100, cam([-1.9, 1.9, -1.9], [0.8, 0.9, 1.0], 62), cam([-1.8, 1.9, -1.75], [1.1, 1.1, 1.6], 58))],
    cast: inRoom(650),
  },
  // S4 — the street.
  {
    id: '4a',
    start: 750,
    end: 855,
    lights: [L.lampA(), L.lampB(), L.moonOut(), L.parkedR(), L.parkedB(), L.porch()],
    shots: [move(0, 105, cam([0.82, 1.74, 1.25], [0.6, 0.8, 9], 46), cam([0.86, 1.72, 1.4], [0.5, 0.8, 9], 40))],
    cast: [shiftInst(him, 750), ...sleepers(750)],
    outside: true,
    parked: true,
  },
  {
    id: '4b',
    start: 855,
    end: 930,
    lights: [L.lampA(), L.lampB(), L.moonOut(), L.parkedR(), L.parkedB(), L.porch()],
    shots: [move(0, 75, cam([-14, 7.5, 27], [0, 0.5, 8], 54), cam([-12.5, 7.0, 26], [0.5, 0.6, 8], 52))],
    cast: [shiftInst(him, 855), ...sleepers(855)],
    outside: true,
    parked: true,
  },
  {
    id: '4c',
    start: 930,
    end: 969,
    lights: [L.lampA(), L.lampB(), L.moonOut(), L.parkedR(), L.parkedB(), L.porch()],
    shots: [move(0, 39, cam([-2.45, 1.58, 6.75], [-2.6, 1.52, 5.2], 36), cam([-2.45, 1.58, 6.6], [-2.6, 1.52, 5.2], 34))],
    cast: sleepers(930),
    outside: true,
    parked: true,
  },
  {
    id: '4d',
    start: 969,
    end: 1022,
    lights: [L.lampA(), L.lampB(), L.moonOut(), L.parkedR(), L.parkedB(), L.porch()],
    shots: [move(0, 53, cam([2.2, 2.0, 23.5], [1.0, 1.4, 4.0], 50), cam([2.15, 2.0, 23.0], [1.0, 1.5, 4.0], 48))],
    cast: [shiftInst(him, 969), ...sleepers(969)],
    outside: true,
    parked: true,
  },
  {
    id: '4e',
    start: 1022,
    end: 1050,
    lights: [L.moon(), L.fill(), L.winR(), L.winB(), L.parkedR(), L.porch()],
    shots: [move(0, 28, cam([1.25, 1.62, 2.05], [1.2, 1.6, 1.3], 46), cam([1.25, 1.62, 2.0], [1.2, 1.6, 1.3], 44))],
    cast: inRoom(1022),
  },
  // S5 — the phone again, the mattress, and she is up.
  {
    id: '5a',
    start: 1050,
    end: 1185,
    lights: [L.phoneHim(1050, HIS_GLOW), L.moon(), L.fill(0.7), L.winR(), L.winB(), L.phoneHer(1050, HER_GLOW)],
    shots: [move(0, 135, cam([PM[0], PM[1] + 0.29, PM[2] + 0.06], [PM[0], PM[1], PM[2] - 0.002], 50), cam([PM[0], PM[1] + 0.27, PM[2] + 0.055], [PM[0], PM[1], PM[2] - 0.002], 50))],
    cast: inRoom(1050),
  },
  {
    id: '5b',
    start: 1185,
    end: 1245,
    lights: [L.moon(), L.fill(0.6), L.winR(), L.winB(), L.phoneHim(1185, HIS_GLOW), L.porch()],
    shots: [move(0, 60, cam([1.75, 1.62, 2.05], [1.2, 1.6, 1.5], 44), cam([1.72, 1.62, 2.02], [1.2, 1.6, 1.5], 40))],
    cast: [shiftInst(him, 1185)],
  },
  {
    id: '5c',
    start: 1245,
    end: 1350,
    lights: [L.moon(), L.fill(), L.winR(), L.winB(), L.phoneHim(1245, HIS_GLOW), L.phoneHer(1245, HER_GLOW)],
    shots: [move(0, 105, cam([0.55, 1.75, 2.0], [-0.7, 1.2, -0.7], 58), cam([0.6, 1.72, 1.9], [-0.9, 1.25, -0.6], 50), 'easeOut')],
    cast: inRoomUp(1245),
  },
  // S6 — he pretends to sleep; she comes to his side.
  {
    id: '6a',
    start: 1350,
    end: 1395,
    lights: [L.moon(), L.fill(), L.winR(), L.winB(), L.phoneHim(1350, HIS_GLOW), L.phoneHer(1350, HER_GLOW)],
    shots: [move(0, 45, cam([-1.9, 1.7, -1.6], [0.6, 0.9, 0.6], 62), cam([-1.85, 1.7, -1.55], [0.7, 0.85, 0.2], 62))],
    cast: inRoomUp(1350),
  },
  {
    id: '6b',
    start: 1395,
    end: 1500,
    lights: [L.moon(), L.fill(0.7), L.winR(), L.winB(), L.phoneHim(1395, HIS_GLOW), L.pillow()],
    shots: [move(0, 105, cam([FACE_HIM[0] + 0.05, FACE_HIM[1] + 0.85, FACE_HIM[2] + 0.4], FACE_HIM, 46), cam([FACE_HIM[0] + 0.04, FACE_HIM[1] + 0.62, FACE_HIM[2] + 0.3], FACE_HIM, 44))],
    cast: inRoomUp(1395),
    handheld: 0.003,
  },
  {
    id: '6c',
    start: 1500,
    end: 1578,
    lights: [L.moon(), L.fill(), L.winR(), L.winB(), L.phoneHim(1500, HIS_GLOW), L.phoneHer(1500, HER_GLOW)],
    shots: [move(0, 78, cam([-1.7, 2.05, 1.4], [0.9, 0.8, -0.2], 60), cam([-1.6, 2.0, 1.2], [1.0, 0.8, -0.6], 58))],
    cast: inRoomUp(1500),
  },
  {
    id: '6d',
    start: 1578,
    end: 1650,
    lights: [L.moon(), L.fill(0.7), L.winR(), L.winB(), L.phoneHim(1578, HIS_GLOW), L.pillow()],
    shots: [move(0, 72, cam([-0.6, 1.02, -1.72], [0.45, 0.98, -1.79], 48), cam([-0.52, 1.02, -1.73], [0.45, 0.98, -1.79], 44))],
    cast: inRoomUp(1578),
    handheld: 0.003,
  },
  // S7 — alert cancelled; his eyes open; her grin; black.
  {
    id: '7a',
    start: 1650,
    end: 1686,
    lights: [L.phoneHim(1650, HIS_GLOW), L.moon(), L.fill(0.6), L.winR(), L.winB(), L.pillow()],
    shots: [move(0, 36, cam([PM[0], PM[1] + 0.27, PM[2] + 0.055], [PM[0], PM[1], PM[2] - 0.002], 50), cam([PM[0], PM[1] + 0.25, PM[2] + 0.05], [PM[0], PM[1], PM[2] - 0.002], 50))],
    cast: inRoomUp(1650),
    handheld: 0.002,
  },
  {
    id: '7a2',
    start: 1686,
    end: 1712,
    lights: [L.phoneHim(1686, HIS_GLOW), L.moon(), L.fill(0.6), L.winR(), L.winB(), L.pillow()],
    shots: [move(0, 26, cam([-0.32, 0.92, -1.36], [0.3, 0.8, -1.72], 72), cam([-0.3, 0.92, -1.38], [0.3, 0.8, -1.72], 70))],
    cast: inRoomUp(1686),
    handheld: 0.002,
  },
  {
    id: '7b',
    start: 1712,
    end: 1735,
    lights: [L.phoneHim(1712, HIS_GLOW), L.moon(), L.fill(0.6), L.winR(), L.winB(), L.pillow()],
    shots: [move(0, 23, cam([FACE_HIM[0] - 0.05, FACE_HIM[1] + 0.3, FACE_HIM[2] + 0.12], FACE_HIM, 40), cam([FACE_HIM[0] - 0.05, FACE_HIM[1] + 0.28, FACE_HIM[2] + 0.11], FACE_HIM, 38))],
    cast: inRoomUp(1712),
    handheld: 0.002,
  },
  {
    id: '7c',
    start: 1735,
    end: 1800,
    lights: [L.phoneHim(1735, HIS_GLOW), L.moon(), L.fill(0.6), L.winR(), L.winB(), L.pillow()],
    // His point of view, from the pillow, up into her face.
    shots: [move(0, 65, cam([0.4, 0.8, -1.82], [0.55, 1.25, -1.75], 56), cam([0.4, 0.82, -1.82], [0.55, 1.25, -1.75], 50))],
    cast: [herUp(1735)],
    handheld: 0.002,
    cutToBlack: END,
  },
];

export const stayAsleepScenes: SceneSpec[] = SEGS.map(seg);

// ---------------------------------------------------------------- sound (episode frames)

const LOOPED = new Set(['room-tone', 'wind-low', 'ambience-drone', 'crickets']);
const sfx = (src: string, start: number, volume = 1, duration?: number): SoundCue => ({src: `audio/${src}.wav`, start, volume, duration, ...(LOOPED.has(src) && duration ? {loop: true} : {})});
const fx = (id: string, start: number, volume = 1, duration?: number): SoundCue => ({src: `audio/stay-asleep/${id}.wav`, start, volume, duration});

const footsteps = (w: readonly [number, number, Vec2, Vec2, number], vol: number) => steps(w[0], w[1], w[2], w[3], w[4]).map((s) => sfx('footstep', s, vol));
const HUSH = 1395; // ambience falls away when he lies down

const bed: AudioSpec = {
  sfx: [
    // Voices.
    ...VOICE.map((v) => fx(v.id, f(v.at), 1)),
    // Beds: room tone, a low drone, wind; nearly gone in S6–S7.
    sfx('room-tone', 0, 0.3, HUSH),
    sfx('room-tone', HUSH, 0.1, END - HUSH),
    sfx('ambience-drone', 0, 0.16, HUSH),
    sfx('ambience-drone', HUSH, 0.07, END - HUSH),
    sfx('wind-low', 0, 0.16, 750),
    sfx('wind-low', 750, 0.24, 300),
    sfx('wind-low', 1050, 0.12, HUSH - 1050),
    // S1: the phones.
    fx('x-buzz', 0, 0.75),
    fx('x-buzz', 74, 0.62),
    fx('x-impact', 6, 0.85),
    sfx('sting-low', 81, 0.25),
    // S2/S5: his phone.
    fx('x-buzz', 318, 0.55),
    fx('x-buzz', 1059, 0.62),
    // S3: the voice, then nothing; his steps back.
    sfx('sting-low', heard('v04') + 36, 0.22),
    ...footsteps(HIM_WALKS.back, 0.3),
    ...footsteps(HIM_WALKS.toWin, 0.32),
    sfx('chair-creak', 578, 0.25),
    // S4: every head turns.
    fx('x-impact', TURN, 0.7),
    // S5: the mattress behind him; the reveal.
    fx('x-mattress', 1196, 0.9),
    sfx('sting-low', 1262, 0.3),
    // S6: back to bed; breathing; her slow steps.
    ...footsteps(HIM_WALKS.toBed, 0.4),
    fx('x-mattress', 1384, 0.55),
    fx('x-breath', 1400, 0.85),
    fx('x-breath', 1580, 0.75, END - 1580),
    ...[1508, 1530, 1552, 1574].map((s) => sfx('footstep', s, 0.13)),
    // S7: the screen; eyes open.
    sfx('phone-wake', 1652, 0.35),
    sfx('riser', 1660, 0.14, END - 1660),
    sfx('sting-low', 1716, 0.32),
  ],
};

export const stayAsleep: EpisodeSpec = {
  id: 'StayAsleep',
  title: 'Stay Asleep',
  fps: FPS,
  scenes: stayAsleepScenes,
  audio: bed,
};

/** Voice / caption sheet in episode seconds (for checking). */
export const staySheet = () => CAPTIONS.map((c) => ({text: c.text, tone: c.tone, in: +(c.start / FPS).toFixed(2), out: +(c.end / FPS).toFixed(2)}));
