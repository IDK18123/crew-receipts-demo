import {ROOM, type LivingRoomParams} from '../engine/environments/LivingRoom';
import type {SkyParams} from '../engine/environments/Sky';
import {STREET, type SuburbParams} from '../engine/environments/Suburb';
import type {
  AudioSpec,
  CameraShot,
  CharacterAction,
  CharacterInstance,
  CharacterProp,
  DialogueLine,
  EnvironmentSpec,
  EpisodeSpec,
  LightSpec,
  SceneSpec,
  SoundCue,
  Vec2,
  Vec3,
} from '../engine/types';

/**
 * THE EMERGENCY BROADCAST (60 s, LostPolygon)
 *
 * One continuous world: the living room at the origin, wrapped by the
 * protagonist's house, on a suburban street. The film is cut into segments
 * (each its own SceneSpec, so each can have its own six lights) and played
 * back to back by the episode at the bottom of this file.
 *
 *   EB1   0–150    The hook: emergency broadcast, he stares at the TV.
 *   EB2a 150–400   The warning: over-the-shoulder, he closes the curtains.
 *   EB2b 400–450   Wide exterior: the deserted street at night.
 *   EB3a 450–560   Night turns to a red dawn. Car alarms.
 *   EB3b 560–810   Red glow through the curtains; he peeks through a gap.
 *   EB3c 810–900   His view: the neighbour stares at the sky, starts laughing.
 *   EB4  900–1350  The voice. He approaches, freezes. Mother's photo. Backs away.
 *   EB5 1350–1800  The TV corrects itself. The phone. The eye. Black.
 *
 * Voices are NOT generated: every line is a caption (and mouth movement where
 * the speaker is on screen), timed with room for ElevenLabs reads.
 */

// ---------------------------------------------------------------- world

const SIT: Vec2 = [-0.25, 0.3];
const STAND_F: Vec2 = [-0.25, -0.3];
const AISLE: Vec2 = [0.85, -0.22];
const WIN: Vec2 = [1.2, 1.48];
const BACKED: Vec2 = [0.62, 0.42];
const SCREEN = ROOM.tv.screen;
const SCREEN_LOOK: Vec3 = [SCREEN[0] - 0.03, SCREEN[1], SCREEN[2]];
const NEIGHBOR: Vec2 = [1.4, 19.8];
const WIN_C: Vec3 = [1.2, 1.55, 2.1];

const NIGHT = {
  ambientIn: '#0b0c12',
  ambientOut: '#10141e',
  fog: '#080a12',
  skyTop: '#03050b',
  skyHor: '#0e1220',
};
const DAWN = {
  ambientIn: '#1c0e0c',
  ambientOut: '#4a2620',
  fog: '#6a2216',
  skyTop: '#2a0604',
  skyHor: '#8a2a14',
};

const suburb = (glassTint: string): NonNullable<EnvironmentSpec['extras']>[number] => ({
  type: 'suburb',
  offset: [0, 0, 0],
  params: {
    glassTint,
    houses: [
      // The protagonist's house: its living-room window is a real opening onto the room.
      {x: 0.5, z: STREET.facade, facing: 1, siding: '#6e786c', roof: '#2e2a2a', door: -3.3, windows: [{x: 0.7, w: 1.6, hole: true}, {x: 3.4, w: 1.2}], garage: true, chimney: true, porchLight: 'porch'},
      // The neighbour's house, straight across the street.
      {x: 1.0, z: STREET.across, facing: -1, siding: '#9a8a70', roof: '#3a2a24', door: -3.0, windows: [{x: 0.8, w: 1.6}, {x: 3.4, w: 1.2}], garage: true},
      {x: -14.5, z: STREET.facade, facing: 1, siding: '#8a7a6a', roof: '#33302c', door: 2.5, windows: [{x: -1.5}, {x: 1.0, w: 1.0}], chimney: true},
      {x: 16, z: STREET.facade, facing: 1, siding: '#6a7a8a', roof: '#2a2c30', door: -2.5, windows: [{x: 0.5}, {x: 3.0, w: 1.0}], garage: true},
      {x: -14.5, z: STREET.across, facing: -1, siding: '#7a8a7a', roof: '#2e2a26', door: 2.0, windows: [{x: -1.6}, {x: 1.2}], chimney: true},
      {x: 15.5, z: STREET.across, facing: -1, siding: '#a09a8a', roof: '#3a3430', door: -2.0, windows: [{x: 1.0}, {x: 3.4, w: 1.0}]},
      {x: -29, z: STREET.facade, facing: 1, siding: '#7a6a60', door: 0, windows: [{x: -2.5}, {x: 2.5}]},
      {x: 30, z: STREET.across, facing: -1, siding: '#6a6a72', door: 0, windows: [{x: -2.5}, {x: 2.5}]},
    ],
    cars: [
      {x: -4.5, z: 10.2, rot: 0, color: '#6a1e1a', alarm: 'alarmA'},
      {x: 6.8, z: 5.9, rot: -Math.PI / 2, color: '#2a3a4a'},
      {x: 6.5, z: 14.8, rot: Math.PI, color: '#8a8a84', alarm: 'alarmC'},
      {x: -5.3, z: 19.4, rot: Math.PI / 2, color: '#1e2a22'},
    ],
    trees: [
      {x: -5.6, z: 5.6, s: 1.1},
      {x: 11.2, z: 5.8, s: 0.95},
      {x: -11, z: 19.6, s: 1.05},
      {x: 10.4, z: 20.4, s: 1.0, pine: true},
      {x: -20, z: 5.2, s: 1.2},
      {x: 21, z: 20.2, s: 1.1},
      {x: -12.5, z: 8.0, s: 0.9},
      {x: 13.5, z: 17.0, s: 0.85},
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

const sky = (keys: SkyParams['keys'], radius = 40): NonNullable<EnvironmentSpec['extras']>[number] => ({
  type: 'sky',
  offset: [0, 0, 0],
  params: {radius, keys, glowDir: [0, 0.1, -1], glowColor: '#ff3010'} satisfies SkyParams,
});
const NIGHT_SKY = {top: NIGHT.skyTop, horizon: NIGHT.skyHor, stars: 1, glow: 0, clouds: '#141822'};
const DAWN_SKY = {top: DAWN.skyTop, horizon: DAWN.skyHor, stars: 0, glow: 1, clouds: '#7a2a1a'};

const env = (o: {
  room: LivingRoomParams;
  lights: LightSpec[];
  ambient: string;
  fog: string;
  sky: SkyParams['keys'];
  glass: string;
  keys?: EnvironmentSpec['keys'];
  eye?: Record<string, unknown>;
  fogNear?: number;
}): EnvironmentSpec => ({
  type: 'livingRoom',
  params: o.room as unknown as Record<string, unknown>,
  ambient: o.ambient,
  lights: o.lights,
  keys: o.keys,
  fog: {color: o.fog, near: o.fogNear ?? 6, far: 46, sheets: 0},
  extras: [suburb(o.glass), sky(o.sky), ...(o.eye ? [{type: 'skyEye', offset: [0, 0, 0] as Vec3, params: o.eye}] : [])],
});

// ---------------------------------------------------------------- lights

const L = {
  tv: (extra: Partial<LightSpec> = {}): LightSpec => ({id: 'tv', position: [0.27, 0.9, -1.25], color: '#ff2a18', intensity: 1.7, range: 4.6, flicker: 'alarm', ...extra}),
  tvBounce: (extra: Partial<LightSpec> = {}): LightSpec => ({id: 'tvBounce', position: [-0.2, 2.3, -0.3], color: '#8a1410', intensity: 0.55, range: 4.5, flicker: 'alarm', ...extra}),
  moon: (): LightSpec => ({id: 'moon', position: [1.2, 1.9, 3.1], color: '#4a5a86', intensity: 0.75, range: 4.2}),
  candle: (): LightSpec => ({id: 'candle', position: [ROOM.candle[0] + 0.08, ROOM.candle[1] + 0.12, ROOM.candle[2]], color: '#ff9a40', intensity: 0.8, range: 1.5, flicker: 'candle', seed: 3}),
  lampA: (keys?: [number, number][]): LightSpec => ({id: 'lampA', position: [-7.5, 4.8, 9.5], color: '#ffb060', intensity: 1.9, range: 11, keys}),
  lampB: (keys?: [number, number][]): LightSpec => ({id: 'lampB', position: [8.5, 4.8, 15.6], color: '#ffb060', intensity: 1.9, range: 11, keys}),
  moonOut: (keys?: [number, number][]): LightSpec => ({id: 'moonOut', position: [-20, 40, 30], color: '#5a6a96', intensity: 0.55, range: 130, keys}),
  porch: (): LightSpec => ({id: 'porch', position: [-2.15, 2.1, 3.0], color: '#ffd8a0', intensity: 0.8, range: 3.2}),
  windowGlow: (): LightSpec => ({id: 'windowGlow', position: [1.2, 1.5, 3.0], color: '#ff2a18', intensity: 1.1, range: 3.8, flicker: 'alarm'}),
  skyRed: (keys?: [number, number][], at: Vec3 = [1, 40, -20]): LightSpec => ({id: 'skyRed', position: at, color: '#ff3a1a', intensity: 1.35, range: 115, keys}),
  alarmA: (keys?: [number, number][]): LightSpec => ({id: 'alarmA', position: [-4.5, 1.0, 10.2], color: '#ff9a20', intensity: 1.3, range: 4.5, flicker: 'hazard', keys}),
  alarmC: (keys?: [number, number][]): LightSpec => ({id: 'alarmC', position: [6.5, 1.0, 14.8], color: '#ff9a20', intensity: 1.3, range: 4.5, flicker: 'hazard', seed: 1.3, keys}),
  windowRed: (keys?: [number, number][]): LightSpec => ({id: 'windowRed', position: [1.2, 1.7, 2.55], color: '#ff3218', intensity: 1.3, range: 5.5, keys}),
  redFill: (): LightSpec => ({id: 'redFill', position: [-0.6, 2.4, 0.4], color: '#6a1610', intensity: 0.55, range: 6}),
  gap: (keys?: [number, number][]): LightSpec => ({id: 'gap', position: [1.22, 1.55, 2.35], color: '#ff4a22', intensity: 1.7, range: 3.6, keys}),
};

// ---------------------------------------------------------------- the man

const PHONE = (active?: [number, number][]): CharacterProp => ({item: 'phone', hand: 'right', active, frontCamera: true, fov: 96, tilt: [0.55, 0.2, 0], offset: [0, -0.14, -0.03]});

const man = (position: Vec2, heading: number, actions: CharacterAction[], phone?: [number, number][]): CharacterInstance => ({
  id: 'man',
  character: 'man',
  position,
  heading,
  props: [PHONE(phone)],
  actions,
});

const seated = (end = 600, transition = 1): CharacterAction => ({type: 'sit', start: -30, end, transition, seatHeight: 0.47});

/** Heel-strike frames for a walk (for footstep sounds). */
const steps = (start: number, end: number, from: Vec2, to: Vec2, stride: number) => {
  const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / stride));
  return Array.from({length: n}, (_, i) => Math.round(start + ((i + 0.6) / n) * (end - start)));
};

const LOOPED = new Set(['tv-alert', 'crt-static', 'room-tone', 'crickets', 'wind-low', 'ambience-drone', 'car-alarm-a', 'car-alarm-b']);
const sfx = (src: string, start: number, volume = 1, duration?: number): SoundCue => ({src: `audio/${src}.wav`, start, volume, duration, ...(LOOPED.has(src) && duration ? {loop: true} : {})});

// ---------------------------------------------------------------- EB1: the hook (5 s)

const eb1: SceneSpec = {
  id: 'EB1',
  title: 'The Emergency Broadcast — 1 hook',
  fps: 30,
  durationInFrames: 150,
  environment: env({
    room: {tv: {light: 'tv', states: [{at: 0, mode: 'alert'}]}, curtains: [[0, 1.4]], candleLight: 'candle', clock: '23:59:56'},
    lights: [L.tv(), L.tvBounce(), L.moon(), L.candle(), L.lampA(), L.moonOut()],
    ambient: NIGHT.ambientIn,
    fog: NIGHT.fog,
    sky: [{at: 0, ...NIGHT_SKY}],
    glass: '#141c28',
  }),
  characters: [
    man(SIT, 0, [
      seated(),
      {type: 'lookAt', start: -30, end: 600, target: SCREEN_LOOK, blend: 1},
      // Confusion: a slow lean in, head tilting.
      {type: 'lean', start: 70, end: 600, amount: 0.25, tilt: 9, blend: 40},
      {type: 'expression', start: 60, end: 600, fear: 0.25, blend: 40},
    ]),
  ],
  camera: {
    handheld: 0.006,
    shots: [
      // The broadcast fills the frame.
      {type: 'move', start: 0, end: 50, from: {position: [SCREEN_LOOK[0], SCREEN[1] + 0.01, -0.76], lookAt: SCREEN_LOOK, fov: 50}, to: {position: [SCREEN_LOOK[0], SCREEN[1] + 0.01, -0.86], lookAt: SCREEN_LOOK, fov: 50}, ease: 'linear'},
      // Reveal: him on the couch at midnight, lit by the TV, window and street behind.
      {type: 'move', start: 50, end: 150, from: {position: [0.55, 1.12, -1.0], lookAt: [-0.22, 1.12, 0.35], fov: 48}, to: {position: [0.95, 1.3, -1.6], lookAt: [-0.05, 1.08, 0.6], fov: 60}, ease: 'easeOut'},
    ],
  },
  audio: {
    sfx: [
      sfx('tv-alert', 0, 0.55, 150),
      sfx('crt-static', 0, 0.12, 150),
      sfx('room-tone', 0, 0.3, 150),
      sfx('crickets', 0, 0.12, 150),
      sfx('sting-low', 50, 0.3),
    ],
  },
  look: {fadeIn: 0, fadeOut: 0},
};

// ---------------------------------------------------------------- EB2a: the warning (8.3 s)

const W1 = steps(148, 166, SIT, STAND_F, 0.4);
const W2 = steps(166, 188, STAND_F, AISLE, 0.6);
const W3 = steps(188, 214, AISLE, WIN, 0.62);

const eb2a: SceneSpec = {
  id: 'EB2a',
  title: 'The Emergency Broadcast — 2 warning',
  fps: 30,
  durationInFrames: 250,
  environment: env({
    room: {tv: {light: 'tv', states: [{at: 0, mode: 'warning'}]}, curtains: [[0, 1.4], [228, 1.4], [250, 0]], candleLight: 'candle', clock: '00:00:01'},
    lights: [L.tv(), L.tvBounce(), L.moon(), L.candle(), L.lampA(), L.moonOut()],
    ambient: NIGHT.ambientIn,
    fog: NIGHT.fog,
    sky: [{at: 0, ...NIGHT_SKY}],
    glass: '#141c28',
  }),
  characters: [
    man(SIT, 0, [
      seated(168, 20),
      {type: 'stand', start: 0, end: 600},
      {type: 'lookAt', start: -30, end: 112, target: SCREEN_LOOK, blend: 8},
      // A nervous glance back at the window, then back to the screen.
      {type: 'lookAt', start: 106, end: 140, target: WIN_C, blend: 8},
      {type: 'lookAt', start: 134, end: 160, target: SCREEN_LOOK, blend: 8},
      {type: 'expression', start: -30, end: 600, fear: 0.4, blend: 1},
      {type: 'walk', start: 148, end: 166, to: STAND_F, stride: 0.4},
      {type: 'walk', start: 166, end: 188, to: AISLE, stride: 0.6, ease: 'linear'},
      {type: 'walk', start: 188, end: 214, to: WIN, stride: 0.62, ease: 'easeOut'},
      {type: 'turn', start: 208, end: 220, heading: 180},
      {type: 'lookAt', start: 214, end: 300, target: [1.2, 1.55, 2.08], blend: 8},
      // Grab both curtain edges (his left hand takes the right edge: he faces +Z) and pull them shut.
      {type: 'reach', start: 214, end: 236, side: 'left', target: [1.88, 1.62, 2.02], elbow: 0.45, blend: 8},
      {type: 'reach', start: 214, end: 236, side: 'right', target: [0.52, 1.62, 2.02], elbow: 0.45, blend: 8},
      {type: 'reach', start: 230, end: 270, side: 'left', target: [1.28, 1.6, 2.02], elbow: 0.7, blend: 6},
      {type: 'reach', start: 230, end: 270, side: 'right', target: [1.12, 1.6, 2.02], elbow: 0.7, blend: 6},
    ]),
  ],
  dialogue: [
    {speaker: 'tv', text: 'Close all curtains. Remain indoors.', start: 6, end: 70},
    {speaker: 'tv', text: 'Under no circumstances should you look at the sky.', start: 76, end: 148},
  ],
  camera: {
    handheld: 0.006,
    shots: [
      // Over his shoulder, facing the TV.
      {type: 'move', start: 0, end: 148, from: {position: [-0.1, 1.45, 1.15], lookAt: [0.1, 0.95, -1.69], fov: 50}, to: {position: [-0.08, 1.42, 1.05], lookAt: [0.1, 0.95, -1.69], fov: 47}, ease: 'linear'},
      // He gets up and crosses to the window.
      {type: 'track', start: 148, end: 250, position: [-1.55, 1.6, -1.45], target: 'man', fov: 56, offset: [0, -0.35, 0.2]},
    ],
  },
  audio: {
    sfx: [
      sfx('tv-alert', 0, 0.3, 250),
      sfx('crt-static', 0, 0.12, 250),
      sfx('room-tone', 0, 0.3, 250),
      sfx('crickets', 0, 0.12, 250),
      sfx('chair-sit', 150, 0.4),
      ...[...W1, ...W2, ...W3].map((f) => sfx('footstep', f, 0.35)),
      sfx('curtain', 228, 0.8),
    ],
  },
  look: {fadeIn: 0, fadeOut: 0},
};

// ---------------------------------------------------------------- EB2b: the street at night (1.7 s)

const nightStreetLights = (): LightSpec[] => [L.lampA(), L.lampB(), L.windowGlow(), L.moonOut(), L.porch(), L.tv()];

const eb2b: SceneSpec = {
  id: 'EB2b',
  title: 'The Emergency Broadcast — 2 street',
  fps: 30,
  durationInFrames: 50,
  environment: env({
    room: {tv: {light: 'tv', states: [{at: 0, mode: 'warning'}]}, curtains: [[0, 0]], curtainGlow: [[0, 0]], candleLight: 'candle'},
    lights: nightStreetLights(),
    ambient: NIGHT.ambientOut,
    fog: NIGHT.fog,
    sky: [{at: 0, ...NIGHT_SKY}],
    glass: '#141c28',
  }),
  characters: [],
  camera: {
    handheld: 0.004,
    shots: [{type: 'move', start: 0, end: 50, from: {position: [-5.0, 2.0, 17.5], lookAt: [0.8, 2.4, 3.0], fov: 62}, to: {position: [-4.7, 2.0, 17.2], lookAt: [0.8, 2.4, 3.0], fov: 61}, ease: 'linear'}],
  },
  audio: {sfx: [sfx('crickets', 0, 0.35, 50), sfx('wind-low', 0, 0.3, 50)]},
  look: {fadeIn: 0, fadeOut: 0},
};

// ---------------------------------------------------------------- EB3a: the sunrise (3.7 s)

const eb3a: SceneSpec = {
  id: 'EB3a',
  title: 'The Emergency Broadcast — 3 dawn',
  fps: 30,
  durationInFrames: 110,
  environment: env({
    room: {tv: {light: 'tv', states: [{at: 0, mode: 'off'}]}, curtains: [[0, 0]], curtainGlow: [[0, 0], [60, 0.2], [100, 0.4]], candleLight: 'candle'},
    lights: [L.lampA([[0, 1], [38, 1], [62, 0]]), L.lampB([[0, 1], [44, 1], [66, 0]]), L.moonOut([[0, 1], [60, 0]]), L.skyRed([[0, 0], [20, 0], [92, 1]], [0, 40, -60]), L.alarmA([[0, 0], [79, 0], [80, 1]]), L.alarmC([[0, 0], [87, 0], [88, 1]])],
    ambient: NIGHT.ambientOut,
    keys: [
      {at: 20, ambient: NIGHT.ambientOut, fog: NIGHT.fog},
      {at: 95, ambient: DAWN.ambientOut, fog: DAWN.fog},
    ],
    fog: NIGHT.fog,
    sky: [
      {at: 0, ...NIGHT_SKY},
      {at: 20, ...NIGHT_SKY},
      {at: 95, ...DAWN_SKY},
    ],
    glass: '#2a1414',
  }),
  characters: [],
  camera: {
    handheld: 0.003,
    shots: [{type: 'move', start: 0, end: 110, from: {position: [-5.2, 1.7, 15.3], lookAt: [0.8, 3.2, 2.0], fov: 64}, to: {position: [-5.0, 1.7, 15.1], lookAt: [0.8, 3.4, 2.0], fov: 63}, ease: 'linear'}],
  },
  audio: {sfx: [sfx('crickets', 0, 0.3, 60), sfx('wind-low', 0, 0.35, 110)]},
  look: {fadeIn: 0, fadeOut: 0},
};

// ---------------------------------------------------------------- EB3b: red light through the curtains (8.3 s)

const morningRoom = (extra: Partial<LivingRoomParams>): LivingRoomParams => ({
  tv: {light: 'tv', states: [{at: 0, mode: 'off'}]},
  candleLight: 'candle',
  glowColor: '#ff3218',
  clock: '06:12:40',
  ...extra,
});

const M1 = steps(100, 118, SIT, STAND_F, 0.4);
const M2 = steps(118, 142, STAND_F, AISLE, 0.6);
const M3 = steps(142, 186, AISLE, WIN, 0.5);

const eb3b: SceneSpec = {
  id: 'EB3b',
  title: 'The Emergency Broadcast — 3 curtains',
  fps: 30,
  durationInFrames: 250,
  environment: env({
    room: morningRoom({curtains: [[0, 0], [205, 0], [228, 0.16]], curtainGlow: [[0, 0.45], [90, 1]]}),
    lights: [L.windowRed([[0, 0.55], [90, 1]]), L.redFill(), L.candle(), L.gap([[0, 0], [205, 0], [228, 1]]), L.skyRed(), L.alarmC()],
    ambient: DAWN.ambientIn,
    fog: DAWN.fog,
    sky: [{at: 0, ...DAWN_SKY}],
    glass: '#2a1414',
  }),
  characters: [
    man(SIT, 0, [
      seated(118, 20),
      {type: 'stand', start: 0, end: 600},
      {type: 'expression', start: -30, end: 600, fear: 0.55, blend: 1},
      {type: 'lookAt', start: -30, end: 58, target: SCREEN_LOOK, blend: 1},
      // He turns his head towards the glowing curtains behind him.
      {type: 'lookAt', start: 52, end: 104, target: [1.2, 1.5, 2.1], blend: 16},
      {type: 'walk', start: 100, end: 118, to: STAND_F, stride: 0.4},
      {type: 'walk', start: 118, end: 142, to: AISLE, stride: 0.6, ease: 'linear'},
      {type: 'walk', start: 142, end: 186, to: WIN, stride: 0.5, ease: 'easeOut'},
      {type: 'turn', start: 180, end: 194, heading: 180},
      // Pinches the curtains at the middle and makes a small gap. Eyes level: never up.
      {type: 'reach', start: 190, end: 300, side: 'left', target: [1.24, 1.58, 2.0], elbow: 0.55, blend: 12},
      {type: 'lean', start: 205, end: 300, amount: 0.22, blend: 16},
      {type: 'lookAt', start: 196, end: 300, target: [1.3, 1.45, 19], blend: 10},
    ]),
  ],
  camera: {
    handheld: 0.006,
    shots: [
      // Dawn has come in red through the curtains behind him.
      {type: 'move', start: 0, end: 100, from: {position: [0.9, 1.22, -1.55], lookAt: [-0.05, 1.15, 0.8], fov: 58}, to: {position: [0.8, 1.2, -1.35], lookAt: [-0.05, 1.15, 0.8], fov: 56}, ease: 'linear'},
      // He gets up and goes to the window.
      {type: 'track', start: 100, end: 190, position: [-1.55, 1.6, -1.45], target: 'man', fov: 56, offset: [0, -0.35, 0.2]},
      // Close profile at the gap: a slit of red light across his face.
      {type: 'move', start: 190, end: 250, from: {position: [2.25, 1.62, 1.75], lookAt: [1.2, 1.6, 1.72], fov: 46}, to: {position: [2.2, 1.62, 1.78], lookAt: [1.2, 1.6, 1.72], fov: 42}, ease: 'linear'},
    ],
  },
  audio: {
    sfx: [
      sfx('room-tone', 0, 0.3, 250),
      sfx('heartbeat', 120, 0.35),
      sfx('chair-sit', 100, 0.35),
      ...[...M1, ...M2, ...M3].map((f) => sfx('footstep', f, 0.3)),
      sfx('curtain', 206, 0.35, 30),
    ],
  },
  look: {fadeIn: 0, fadeOut: 0},
};

// ---------------------------------------------------------------- EB3c: his view through the gap (3 s)

const neighbor: CharacterInstance = {
  id: 'neighbor',
  character: 'neighbor',
  position: NEIGHBOR,
  heading: 0,
  actions: [
    {type: 'stand', start: -30, end: 600},
    // Staring straight up at whatever is in the sky above the protagonist's house.
    {type: 'lookAt', start: -30, end: 600, target: [1.0, 60, -10], blend: 1},
    {type: 'laugh', start: 38, end: 600, intensity: 1, build: 45},
  ],
};

const eb3c: SceneSpec = {
  id: 'EB3c',
  title: 'The Emergency Broadcast — 3 neighbour',
  fps: 30,
  durationInFrames: 90,
  environment: env({
    room: morningRoom({curtains: [[0, 0.16]], curtainGlow: [[0, 1]]}),
    lights: [L.skyRed([[0, 1]], [1, 40, -12]), L.alarmA(), L.alarmC(), L.gap(), L.windowRed(), L.redFill()],
    ambient: DAWN.ambientOut,
    fog: DAWN.fog,
    sky: [{at: 0, ...DAWN_SKY}],
    glass: '#2a1414',
  }),
  characters: [neighbor],
  dialogue: [{speaker: null, text: '[ the neighbour begins to laugh ]', start: 44, end: 90, y: 72}],
  camera: {
    handheld: 0.004,
    shots: [
      // Through the gap: the street, eye level. The curtain edges frame it.
      {type: 'move', start: 0, end: 44, from: {position: [1.2, 1.6, 1.72], lookAt: [1.35, 1.25, 19.8], fov: 40}, to: {position: [1.2, 1.6, 1.74], lookAt: [1.35, 1.3, 19.8], fov: 34}, ease: 'linear'},
      // Closer on him (his eyes, focusing): the head tipped back, laughing.
      {type: 'move', start: 44, end: 90, from: {position: [1.2, 1.6, 1.74], lookAt: [1.4, 1.45, 19.8], fov: 9}, to: {position: [1.2, 1.6, 1.74], lookAt: [1.4, 1.5, 19.8], fov: 7}, ease: 'linear'},
    ],
  },
  audio: {sfx: [sfx('heartbeat', 0, 0.3), sfx('wind-low', 0, 0.3, 90)]},
  look: {fadeIn: 0, fadeOut: 0},
};

// ---------------------------------------------------------------- EB4: the voice (15 s)

const MOTHER_1 = 70;
const APPROACH = steps(180, 275, BACKED, [1.2, 1.42], 0.38);
const BACK = steps(362, 440, [1.2, 1.42], BACKED, 0.42);

const eb4: SceneSpec = {
  id: 'EB4',
  title: 'The Emergency Broadcast — 4 voice',
  fps: 30,
  durationInFrames: 450,
  environment: env({
    room: morningRoom({curtains: [[0, 0.16], [30, 0.1]], curtainGlow: [[0, 1]]}),
    lights: [L.windowRed(), L.redFill(), L.candle(), L.gap([[0, 1], [30, 0.7]]), L.skyRed(), L.alarmC()],
    ambient: DAWN.ambientIn,
    fog: DAWN.fog,
    sky: [{at: 0, ...DAWN_SKY}],
    glass: '#2a1414',
  }),
  characters: [
    man(WIN, 180, [
      {type: 'stand', start: -30, end: 600},
      {type: 'expression', start: -30, end: 600, fear: 0.7, blend: 1},
      {type: 'reach', start: -30, end: 24, side: 'left', target: [1.24, 1.58, 2.0], elbow: 0.55, blend: 10},
      // Shaken, he steps back from the gap.
      {type: 'walk', start: 18, end: 66, to: BACKED, stride: 0.45, backward: true, ease: 'easeOut'},
      {type: 'lookAt', start: -30, end: 600, target: [1.2, 1.5, 2.12], blend: 1},
      // The voice: a flinch, then a tilt of the head. He knows it.
      {type: 'flinch', start: MOTHER_1 + 2, end: MOTHER_1 + 40, strength: 0.35, decay: 14},
      {type: 'lean', start: 90, end: 180, amount: 0.12, tilt: -10, blend: 25},
      // Drawn back to the window, slowly, a hand rising to the curtain...
      {type: 'walk', start: 180, end: 275, to: [1.2, 1.42], stride: 0.38, ease: 'linear'},
      {type: 'reach', start: 232, end: 352, side: 'right', target: [1.2, 1.56, 2.02], amount: 0.75, elbow: 0.7, blend: 42},
      // ...and he freezes.
      {type: 'flinch', start: 275, end: 300, strength: 0.25, decay: 6},
      // Backs away from the window in terror.
      {type: 'walk', start: 362, end: 440, to: BACKED, stride: 0.42, backward: true, ease: 'easeInOut'},
      {type: 'reach', start: 362, end: 600, side: 'left', target: [0.9, 1.0, 1.6], amount: 0.4, elbow: 0.9, blend: 25},
    ]),
  ],
  dialogue: [
    // Mother, offscreen, outside the window (voice to be added).
    {speaker: null, text: 'Come outside, sweetheart.', start: MOTHER_1, end: MOTHER_1 + 56, y: 70},
    {speaker: null, text: "It's beautiful.", start: MOTHER_1 + 62, end: MOTHER_1 + 110, y: 70},
  ],
  camera: {
    handheld: 0.006,
    shots: [
      // Behind him, facing the window the voice comes from.
      {type: 'move', start: 0, end: 180, from: {position: [-0.05, 1.9, -0.95], lookAt: [1.2, 1.45, 2.1], fov: 52}, to: {position: [0.02, 1.88, -0.8], lookAt: [1.2, 1.45, 2.1], fov: 48}, ease: 'linear'},
      // From the side: he's drawn back to the window. He stops dead.
      {type: 'track', start: 180, end: 275, position: [2.25, 1.45, 0.35], target: 'man', fov: 52, offset: [0, -0.25, 0.35]},
      // Her photograph, beside the memorial candle.
      {type: 'move', start: 275, end: 362, from: {position: [-1.25, 1.02, -0.6], lookAt: [-2.46, 0.92, -0.6], fov: 44}, to: {position: [-1.4, 1.0, -0.6], lookAt: [-2.46, 0.92, -0.6], fov: 42}, ease: 'linear'},
      // From the window: he backs away, into the room, the dead TV behind him.
      {type: 'track', start: 362, end: 450, position: [1.35, 1.55, 1.98], target: 'man', fov: 54, offset: [0, -0.1, 0]},
    ],
  },
  audio: {
    sfx: [
      sfx('room-tone', 0, 0.3, 450),
      ...steps(18, 66, WIN, BACKED, 0.45).map((f) => sfx('footstep', f, 0.3)),
      ...APPROACH.map((f) => sfx('footstep', f, 0.22)),
      sfx('heartbeat', 200, 0.4),
      sfx('memorial-tone', 276, 0.4),
      ...BACK.map((f) => sfx('footstep', f, 0.32)),
      sfx('riser', 300, 0.35, 150),
    ],
  },
  look: {fadeIn: 0, fadeOut: 0},
};

// ---------------------------------------------------------------- EB5: the revelation (15 s)

const TV_ON = 18;
// Facing the TV from where he backed away to.
const FACE_TV = (Math.atan2(-(SCREEN[0] - BACKED[0]), -(SCREEN[2] - BACKED[1])) * 180) / Math.PI;
const fwd = (d: number): Vec2 => {
  const h = (FACE_TV * Math.PI) / 180;
  return [BACKED[0] - Math.sin(h) * d, BACKED[1] - Math.cos(h) * d];
};
const right = (p: Vec2, d: number): Vec2 => {
  const h = (FACE_TV * Math.PI) / 180;
  return [p[0] + Math.cos(h) * d, p[1] - Math.sin(h) * d];
};
// Where he holds the phone up: in front of his face, a little to the right.
const PH = right(fwd(0.4), 0.12);
const PHONE_AT: Vec3 = [PH[0], 1.41, PH[1]];
// Reach aims the straight arm, then bends the elbow: aim the upper arm forward-down, bend ~90°.
const AIM_2D = right(fwd(0.4), 0.14);
const PHONE_AIM: Vec3 = [AIM_2D[0], 0.97, AIM_2D[1]];
const PHONE_ON = 190;
const SC = right(fwd(0.44), 0.2);
/** The phone's screen once raised (it sits past his fingertips). */
const SCREEN_AT: Vec3 = [SC[0], 1.52, SC[1]];

// The eye: outside the window, behind him, on the line from the phone through the curtain gap.
const GAP: Vec3 = [1.2, 1.58, 2.25];
const EYE_R = 3.2;
const dir = (() => {
  const d = [GAP[0] - PHONE_AT[0], GAP[1] - PHONE_AT[1], GAP[2] - PHONE_AT[2]];
  const n = Math.hypot(...d);
  return d.map((v) => v / n);
})();
const EYE_AT: Vec3 = [GAP[0] + dir[0] * (2.4 + EYE_R), GAP[1] + dir[1] * (2.4 + EYE_R), GAP[2] + dir[2] * (2.4 + EYE_R)];

const eb5: SceneSpec = {
  id: 'EB5',
  title: 'The Emergency Broadcast — 5 revelation',
  fps: 30,
  durationInFrames: 450,
  environment: env({
    room: morningRoom({
      tv: {light: 'tv', states: [{at: 0, mode: 'off'}, {at: TV_ON, mode: 'static'}, {at: TV_ON + 16, mode: 'correction'}]},
      // The curtains drift apart on their own, just as he looks into the phone.
      curtains: [[0, 0.1], [236, 0.1], [270, 0.75]],
      curtainGlow: [[0, 1]],
    }),
    lights: [L.windowRed(), L.redFill(), L.candle(), L.tv({keys: [[0, 0], [TV_ON - 1, 0], [TV_ON, 1]]}), L.gap([[0, 0.7], [250, 1.2]]), {id: 'phone', position: [PHONE_AT[0], PHONE_AT[1] + 0.1, PHONE_AT[2] + 0.1], color: '#8aa4c4', intensity: 0.5, range: 1.0, keys: [[0, 0], [PHONE_ON - 1, 0], [PHONE_ON + 4, 1]]}],
    ambient: DAWN.ambientIn,
    fog: DAWN.fog,
    sky: [{at: 0, ...DAWN_SKY}],
    glass: '#2a1414',
    eye: {position: EYE_AT, radius: EYE_R, target: PHONE_AT, open: [[0, 0.55], [300, 0.7]]},
  }),
  characters: [
    man(
      BACKED,
      180,
      [
        {type: 'stand', start: -30, end: 600},
        {type: 'expression', start: -30, end: 600, fear: 0.9, blend: 1},
        {type: 'lookAt', start: -30, end: 40, target: [1.2, 1.5, 2.12], blend: 1},
        // The TV comes on by itself behind him. He spins round.
        {type: 'flinch', start: TV_ON + 1, end: TV_ON + 40, strength: 0.7, decay: 16},
        {type: 'turn', start: TV_ON + 8, end: TV_ON + 40, heading: FACE_TV},
        {type: 'lookAt', start: TV_ON + 14, end: PHONE_ON + 4, target: SCREEN_LOOK, blend: 10},
        // The phone in his hand wakes up on its own. He looks down, then lifts it.
        {type: 'lookAt', start: PHONE_ON + 2, end: 248, target: [PHONE_AT[0] + 0.1, 0.95, PHONE_AT[2] + 0.05], blend: 8},
        {type: 'reach', start: 214, end: 336, side: 'right', target: PHONE_AIM, elbow: 1.6, blend: 16},
        {type: 'lookAt', start: 242, end: 340, target: SCREEN_AT, blend: 10},
        // He lowers the phone; his eyes stay fixed ahead.
        {type: 'lookAt', start: 334, end: 600, target: [fwd(2)[0], 1.62, fwd(2)[1]], blend: 14},
      ],
      [[PHONE_ON, 600]],
    ),
  ],
  dialogue: [
    {speaker: 'tv', text: 'Correction.', start: TV_ON + 18, end: 66},
    {speaker: 'tv', text: 'The object in the sky is not the sun.', start: 70, end: 128},
    {speaker: 'tv', text: 'Do not acknowledge its presence.', start: 132, end: 186},
    // After the cut to black (voice to be added).
    {speaker: null, text: 'I can see you too.', start: 398, end: 444, y: 48},
  ],
  camera: {
    handheld: 0.006,
    shots: [
      // From the window: the TV snaps on behind him.
      {type: 'track', start: 0, end: 66, position: [1.35, 1.55, 1.98], target: 'man', fov: 60, offset: [-0.2, -0.3, -0.6]},
      // Over his shoulder, facing the broadcast.
      {type: 'move', start: 66, end: 186, from: {position: [right(fwd(-0.5), 0.28)[0], 1.72, right(fwd(-0.5), 0.28)[1]], lookAt: SCREEN_LOOK, fov: 46}, to: {position: [right(fwd(-0.42), 0.26)[0], 1.7, right(fwd(-0.42), 0.26)[1]], lookAt: SCREEN_LOOK, fov: 42}, ease: 'linear'},
      // The phone lights up in his hand; he raises it.
      {type: 'move', start: 186, end: 256, from: {position: [right(fwd(1.1), -0.55)[0], 1.3, right(fwd(1.1), -0.55)[1]], lookAt: [BACKED[0], 1.25, BACKED[1]], fov: 52}, to: {position: [right(fwd(1.0), -0.6)[0], 1.4, right(fwd(1.0), -0.6)[1]], lookAt: [BACKED[0], 1.42, BACKED[1]], fov: 48}, ease: 'easeInOut'},
      // His eyes on the screen: the front camera shows his face. Behind him, through the window...
      {type: 'move', start: 256, end: 322, from: {position: [right(fwd(0.17), 0.03)[0], 1.66, right(fwd(0.17), 0.03)[1]], lookAt: SCREEN_AT, fov: 40}, to: {position: [right(fwd(0.19), 0.05)[0], 1.64, right(fwd(0.19), 0.05)[1]], lookAt: SCREEN_AT, fov: 30}, ease: 'linear'},
      // Slow push in on his face.
      {type: 'move', start: 322, end: 392, from: {position: [fwd(1.0)[0], 1.6, fwd(1.0)[1]], lookAt: [BACKED[0], 1.6, BACKED[1]], fov: 44}, to: {position: [fwd(0.62)[0], 1.62, fwd(0.62)[1]], lookAt: [BACKED[0], 1.62, BACKED[1]], fov: 36}, ease: 'easeIn'},
    ],
  },
  audio: {
    sfx: [
      sfx('room-tone', 0, 0.3, 392),
      sfx('tv-on', TV_ON, 0.7),
      sfx('crt-burst', TV_ON, 0.5),
      sfx('crt-static', TV_ON, 0.25, 16),
      sfx('tv-alert', TV_ON + 16, 0.3, 186 - TV_ON - 16),
      sfx('phone-wake', PHONE_ON, 0.6),
      sfx('heartbeat', 230, 0.45),
      sfx('riser', 200, 0.5, 192),
      sfx('whine', 256, 0.2),
      sfx('sting-low', 260, 0.35),
      // The cut to black, then near silence for the whisper.
      sfx('static-hit', 392, 0.6),
    ],
  },
  look: {fadeIn: 0, fadeOut: 0, cutToBlack: 392},
};

// ---------------------------------------------------------------- the episode

/** Score / beds that run across cuts: car alarms from the dawn until the end, and a slow dread drone. */
const bed: AudioSpec = {
  sfx: [
    sfx('ambience-drone', 0, 0.22, 450),
    sfx('ambience-drone', 450, 0.3, 900),
    sfx('ambience-drone', 1350, 0.38, 392),
    sfx('car-alarm-a', 530, 0.22, 1350 + 392 - 530),
    sfx('car-alarm-b', 545, 0.16, 1350 + 392 - 545),
  ],
};

export const emergencyBroadcastScenes: SceneSpec[] = [eb1, eb2a, eb2b, eb3a, eb3b, eb3c, eb4, eb5];

export const emergencyBroadcast: EpisodeSpec = {
  id: 'EmergencyBroadcast',
  title: 'The Emergency Broadcast',
  fps: 30,
  scenes: emergencyBroadcastScenes,
  audio: bed,
};

/** Dialogue lines in episode time (for caption / voice-over timing sheets). */
export const episodeDialogue = (): (DialogueLine & {scene: string})[] => {
  let off = 0;
  const out: (DialogueLine & {scene: string})[] = [];
  for (const s of emergencyBroadcastScenes) {
    for (const d of s.dialogue ?? []) out.push({...d, start: d.start + off, end: d.end + off, scene: s.id});
    off += s.durationInFrames;
  }
  return out;
};

