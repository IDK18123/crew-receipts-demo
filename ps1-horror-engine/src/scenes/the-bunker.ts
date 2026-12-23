import {SANCTUARY, type SanctuaryModule, type SanctuaryParams} from '../engine/environments/Bunker';
import type {FeedCam} from '../engine/environments/surveillance';
import {STREET, type CarSpec, type SuburbParams} from '../engine/environments/Suburb';
import type {SkyParams} from '../engine/environments/Sky';
import type {CameraShot, CharacterAction, CharacterInstance, DialogueLine, EnvironmentSpec, EpisodeSpec, LightSpec, SceneSpec, SoundCue, Vec2, Vec3} from '../engine/types';
import {TIMING} from './bunker-timing';

/**
 * LOSTPOLYGON 004: THE BUNKER (about 173 s).
 *
 * One world: a suburban street with a civil-defence shelter at its east end
 * (environment 'suburb' plus 'sanctuary' modules), and, far away, the rooms of
 * the bunker. Everything is written in EPISODE frames (30 fps) and sliced into
 * shots; each shot is its own SceneSpec with up to six lights. A shot can show
 * another moment of the timeline (`src`), which is how the last flashback
 * replays the evacuation night from a new angle.
 *
 * Voices: ElevenLabs clips (public/audio/bunker, lines.json), measured
 * (bunker-timing.ts); every cut, caption and mouth is placed from them.
 *
 *   000–019  Evacuation night. Sirens, red light, his mother's hand. The doors close.
 *   019–039  Twenty years underground: jobs, the speakers, the empty beds.
 *   039–051  His mother's death. He takes her place in maintenance.
 *   051–062  Birdsong in the ventilation shaft. Walter.
 *   062–100  Walter's confession; the monitor six years ago; the key.
 *   100–119  The maintenance exit. Sunlight. Grass. The world hadn't ended.
 *   119–137  The fence. PROJECT SANCTUARY. "Begin phase two."
 *   137–173  Sirens in town. Nobody listens. The man outside the bunker was him. Black.
 */

const FPS = 30;
const f = (s: number) => Math.round(s * FPS);
const SH = SANCTUARY.shelter;
const EX = SANCTUARY.exit;
const FN = SANCTUARY.fence;
const R = {
  dorm: SANCTUARY.dorm,
  caf: SANCTUARY.cafeteria,
  gh: SANCTUARY.greenhouse,
  cls: SANCTUARY.classroom,
  med: SANCTUARY.medical,
  ws: SANCTUARY.workshop,
  surv: SANCTUARY.surveillance,
};
/** World point from a room origin + local offset. */
const at3 = (o: Vec3, x: number, y: number, z: number): Vec3 => [o[0] + x, o[1] + y, o[2] + z];
const at2 = (o: Vec3, x: number, z: number): Vec2 => [o[0] + x, o[2] + z];

// ---------------------------------------------------------------- voices (episode seconds: where each clip file starts)

type Who = 'narr' | 'hero' | 'walter' | 'sci' | 'pa' | 'shout';
const VOICE: {id: string; at: number; who: Who}[] = [
  {id: 'b01', at: 0.1, who: 'narr'},
  {id: 'b02', at: 6.3, who: 'narr'},
  {id: 'b03', at: 13.6, who: 'narr'},
  {id: 'b04', at: 19.4, who: 'narr'},
  {id: 'b05', at: 21.9, who: 'narr'},
  {id: 'b06', at: 28.9, who: 'narr'},
  {id: 'b07', at: 32.7, who: 'narr'},
  {id: 'b08', at: 39.7, who: 'narr'},
  {id: 'b09', at: 42.1, who: 'narr'},
  {id: 'b10', at: 46.0, who: 'narr'},
  {id: 'b11', at: 48.6, who: 'narr'},
  {id: 'b12', at: 51.8, who: 'narr'},
  {id: 'w01', at: 58.8, who: 'walter'},
  {id: 'p01', at: 60.7, who: 'hero'},
  {id: 'w02', at: 63.2, who: 'walter'},
  {id: 'p02', at: 66.5, who: 'hero'},
  {id: 'w03', at: 68.0, who: 'walter'},
  {id: 'p03', at: 76.0, who: 'hero'},
  {id: 'w04', at: 77.2, who: 'walter'},
  {id: 'p04', at: 81.0, who: 'hero'},
  {id: 'w05', at: 83.4, who: 'walter'},
  {id: 'w06', at: 87.6, who: 'walter'},
  {id: 'w07', at: 97.0, who: 'walter'},
  {id: 'b13', at: 100.6, who: 'narr'},
  {id: 'b14', at: 106.0, who: 'narr'},
  {id: 'b15', at: 108.2, who: 'narr'},
  {id: 'b16', at: 114.4, who: 'narr'},
  {id: 'b17', at: 119.4, who: 'narr'},
  {id: 'b18', at: 125.6, who: 'narr'},
  {id: 's01', at: 132.4, who: 'sci'},
  {id: 'b19', at: 137.0, who: 'narr'},
  {id: 'pa01', at: 138.7, who: 'pa'},
  {id: 'p05', at: 148.0, who: 'shout'},
  {id: 'p06', at: 151.2, who: 'shout'},
  {id: 'b20', at: 153.6, who: 'narr'},
  {id: 'b21', at: 155.2, who: 'narr'},
  {id: 'b22', at: 161.2, who: 'narr'},
  {id: 'b23', at: 169.2, who: 'narr'},
];
const at = (id: string) => VOICE.find((v) => v.id === id)!.at;
const ph0 = (id: string, i = 0) => f(at(id) + TIMING[id].phrases![i].start);
const ph1 = (id: string, i = 0) => f(at(id) + TIMING[id].phrases![i].end);

const CAPTIONS: DialogueLine[] = VOICE.flatMap((v) => {
  const ph = TIMING[v.id].phrases!;
  return ph.map((p, i) => {
    const start = f(v.at + p.start) - 1;
    const next = i + 1 < ph.length ? f(v.at + ph[i + 1].start) - 2 : f(v.at + p.end + 0.35);
    return {
      speaker: null,
      text: v.who === 'shout' ? p.text.toUpperCase() : p.text,
      start,
      end: Math.max(Math.min(next, f(v.at + p.end + 0.9)), start + f(0.9)),
    };
  });
});

const END = 5205;
const BLACK = 5160;

// ---------------------------------------------------------------- helpers

const headingTo = (from: Vec2, to: Vec2) => (Math.atan2(-(to[0] - from[0]), -(to[1] - from[1])) * 180) / Math.PI;
const speak = (id: string, gain = 0.55): CharacterAction => ({type: 'speak', start: f(at(id)), end: f(at(id) + TIMING[id].duration), envelope: TIMING[id].envelope!, gain});
/** Mouth working the same shout over and over (the man outside). */
const shoutLoop = (start: number, end: number): CharacterAction[] => {
  const env = [...TIMING.p05.envelope!, ...TIMING.p06.envelope!];
  const out: CharacterAction[] = [];
  for (let s = start; s < end; s += env.length + 6) out.push({type: 'speak', start: s, end: Math.min(end, s + env.length), envelope: env, gain: 0.9});
  return out;
};
const loopReach = (start: number, end: number, period: number, side: 'left' | 'right', target: Vec3, phase = 0, elbow = 0.5): CharacterAction[] => {
  const out: CharacterAction[] = [];
  for (let s = start + phase; s < end; s += period) out.push({type: 'reach', ik: true, start: s, end: s + period * 0.6, side, target, elbow, blend: 8});
  return out;
};
const still = (fear = 0): CharacterAction => ({type: 'expression', start: -100, end: 6000, fear, blend: 1});
/** A walker on a straight line at constant speed: position at episode frame t. */
const lineAt = (p0: Vec2, p1: Vec2, t0: number, t1: number) => (t: number): Vec2 => {
  const k = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
  return [p0[0] + (p1[0] - p0[0]) * k, p0[1] + (p1[1] - p0[1]) * k];
};
/** Hand-holding: the parent's right hand and the child's left hand meet between them (child on the right). */
const HOLD_P: Vec3 = [0.27, 0.74, 0.08];
const HOLD_C: Vec3 = [-0.28, 0.74, 0.08];
/** The same grip with the two of them facing back the way they came (child now on the parent's left). */
const holdBack = (start: number, end: number, who: 'parent' | 'child'): CharacterAction =>
  who === 'parent'
    ? {type: 'reach', ik: true, start, end, side: 'left', target: [-HOLD_P[0], HOLD_P[1], HOLD_P[2]], local: true, elbow: 0.15, blend: 8}
    : {type: 'reach', ik: true, start, end, side: 'right', target: [-HOLD_C[0], HOLD_C[1], HOLD_C[2]], local: true, elbow: 0.15, blend: 8};
const hold = (start: number, end: number, who: 'parent' | 'child'): CharacterAction =>
  who === 'parent'
    ? {type: 'reach', ik: true, start, end, side: 'right', target: HOLD_P, local: true, elbow: 0.15, blend: 8}
    : {type: 'reach', ik: true, start, end, side: 'left', target: HOLD_C, local: true, elbow: 0.15, blend: 8};
/** Ear covering: parent's right hand over the child's near ear; the child presses his other hand to his own ear. */
const coverEars = (start: number, end: number, who: 'parent' | 'child', childGap = 0.5): CharacterAction[] =>
  who === 'parent'
    ? [
        {type: 'reach', ik: true, start, end, side: 'right', target: [childGap - 0.07, 1.08, 0.04], local: true, elbow: 0.7, blend: 10},
        {type: 'reach', ik: true, start: start + 4, end, side: 'left', target: [childGap - 0.18, 0.92, 0.26], local: true, elbow: 0.45, blend: 12},
      ]
    : [{type: 'lean', start: start + 4, end, amount: 0.25, tilt: 10, blend: 10}];

// ---------------------------------------------------------------- lights

const L = {
  // Night street: red emergency light everywhere, a little moon.
  beaconN: (): LightSpec => ({id: 'beacon', position: [SH.x - 0.8, 5.2, SH.z], color: '#ff2a1a', intensity: 2.4, range: 26, flicker: 'alarm'}),
  redFlood: (x = 8): LightSpec => ({id: 'redFlood', position: [x, 7, 12.5], color: '#e0281c', intensity: 1.5, range: 22}),
  redFlood2: (x = -10): LightSpec => ({id: 'redFlood2', position: [x, 7, 12.5], color: '#c02018', intensity: 1.3, range: 20}),
  moonN: (): LightSpec => ({id: 'moon', position: [-30, 50, 40], color: '#5a6a9a', intensity: 0.9, range: 140}),
  lampN: (x = 2, z = 8.2): LightSpec => ({id: 'lamp', position: [x, 4.8, z], color: '#ffb060', intensity: 1.2, range: 10}),
  faceN: (p: Vec3): LightSpec => ({id: 'faceN', position: p, color: '#ff5a40', intensity: 0.9, range: 4}),
  tunnelRed: (x = 40): LightSpec => ({id: 'tunnelRed', position: [x, 3.9, SH.z], color: '#ff4a3a', intensity: 1.6, range: 12}),
  // Day.
  sun: (i = 1.55): LightSpec => ({id: 'sun', position: [-70, 90, 70], color: '#fff0d8', intensity: i, range: 280}),
  sky: (): LightSpec => ({id: 'skyfill', position: [40, 40, -60], color: '#a8c0e0', intensity: 0.7, range: 200}),
  beaconD: (): LightSpec => ({id: 'beacon', position: [SH.x - 0.8, 5.2, SH.z], color: '#ff3020', intensity: 1.2, range: 12, flicker: 'alarm'}),
  // Bunker.
  tube: (id: string, p: Vec3, i = 1.5, range = 8, color = '#d8e8d8'): LightSpec => ({id, position: p, color, intensity: i, range, flicker: 'fluorescent', seed: p[0] * 0.13 + p[2] * 0.07}),
  steady: (id: string, p: Vec3, i = 1.2, range = 6, color = '#d8e8d8'): LightSpec => ({id, position: p, color, intensity: i, range}),
};

// ---------------------------------------------------------------- the street (shared by night and day)

const HOUSES: SuburbParams['houses'] = [
  {x: 1, z: STREET.facade, facing: 1, siding: '#7a7468', roof: '#3a2e2a', door: -3.0, windows: [{x: 0.6, w: 1.6}, {x: 3.3, w: 1.2}], garage: true, chimney: true},
  {x: -14.5, z: STREET.facade, facing: 1, siding: '#6a7680', roof: '#2e2e32', door: 2.5, windows: [{x: -1.5}, {x: 1.0, w: 1.0}]},
  {x: 16, z: STREET.facade, facing: 1, siding: '#8a8272', roof: '#3a3430', door: -2.5, windows: [{x: 0.5}, {x: 3.0, w: 1.0}], garage: true},
  {x: -29, z: STREET.facade, facing: 1, siding: '#7e6e62', door: 0, windows: [{x: -2.5}, {x: 2.5}], chimney: true},
  {x: 1.0, z: STREET.across, facing: -1, siding: '#6e7a6a', roof: '#2e2a26', door: -3.0, windows: [{x: 0.8, w: 1.6}, {x: 3.4, w: 1.2}], garage: true},
  {x: -14.5, z: STREET.across, facing: -1, siding: '#8e8676', roof: '#3a2a24', door: 2.0, windows: [{x: -1.6}, {x: 1.2}], chimney: true},
  {x: 15.5, z: STREET.across, facing: -1, siding: '#626e7e', roof: '#2a2c30', door: -2.0, windows: [{x: 1.0}, {x: 3.4, w: 1.0}]},
  {x: -29, z: STREET.across, facing: -1, siding: '#76706a', door: 0, windows: [{x: -2.5}, {x: 2.5}]},
];
const TREES: SuburbParams['trees'] = [
  {x: -6.6, z: 4.4, s: 1.1}, {x: 10.2, z: 5.0, s: 0.95}, {x: -9.5, z: 20.6, s: 1.05}, {x: 9.4, z: 21.2, s: 1.0, pine: true},
  {x: -21, z: 5.2, s: 1.2}, {x: 21.5, z: 20.4, s: 1.1}, {x: -24, z: 19, s: 1.1, pine: true},
  // Behind the houses (seen from the field).
  {x: -6.5, z: -9.5, s: 1.25}, {x: 12.8, z: -12, s: 1.15}, {x: -20, z: -10, s: 1.3, pine: true}, {x: 22, z: -9, s: 1.2}, {x: -2, z: -15.5, s: 0.9},
  {x: -16, z: -24, s: 1.4}, {x: 14, z: -27, s: 1.3, pine: true}, {x: -30, z: -30, s: 1.5}, {x: 26, z: -36, s: 1.4},
];
const suburb = (day: boolean, cars: CarSpec[]): SuburbParams => ({
  glassTint: day ? '#6a7e90' : '#1a0e10',
  houses: HOUSES,
  cars: [{x: -8.5, z: 8.3 + 0.95, rot: 0, color: day ? '#7a2a22' : '#2a1a18'}, {x: 11.2, z: 16.6 - 0.95, rot: Math.PI, color: '#2a3a4a'}, {x: -20.5, z: 9.25, rot: 0, color: '#3a4a3a'}, ...cars],
  trees: TREES,
  lamps: [{x: -7.5, z: 8.2, side: 1, light: day ? undefined : 'lamp'}, {x: 8.5, z: 16.9, side: -1}, {x: -23, z: 16.9, side: -1}],
  ...(day ? {grass: '#4e6e30', leaves: '#3e6428', wind: 1} : {}),
});
const DAY_CARS = (o: number): CarSpec[] => [
  {x: 0, z: 10.6, rot: 0, color: '#c8c4b8', drive: [[3220 - o, -30], [3380 - o, 18], [3381 - o, -60]]},
  {x: 0, z: 14.3, rot: Math.PI, color: '#3a5a8a', drive: [[3240 - o, 30], [3420 - o, -40]]},
  {x: 0, z: 10.6, rot: 0, color: '#8a3a2a', drive: [[3560 - o, -40], [3800 - o, 18], [3801 - o, -60]]},
  {x: 0, z: 14.3, rot: Math.PI, color: '#5a6a3a', drive: [[3700 - o, 30], [3990 - o, -40]]},
  // A car that pulls over when the sirens start.
  {x: 0, z: 10.6, rot: 0, color: '#d8d4c8', drive: [[4080 - o, -36], [4190 - o, -14], [4230 - o, -11], [9000 - o, -11]]},
];

const skyNight: SkyParams = {radius: 50, keys: [{at: 0, top: '#07050a', horizon: '#2a0d0d', stars: 0.6, glow: 0.6, clouds: '#1a0c0e'}], glowDir: [1, 0.05, 0], glowColor: '#5a1410'};
const skyDay: SkyParams = {radius: 78, keys: [{at: 0, top: '#5a8ac4', horizon: '#d0dce4', stars: 0, glow: 0, clouds: '#f0f0ec'}]};

// ---------------------------------------------------------------- night: the evacuation (episode frames 0..560; replayed in the last flashback)

const DOORS_NIGHT: [number, number][] = [[-100, 1], [470, 1], [500, 0.82], [540, 0.12], [556, 0]];
const MOM0: Vec2 = [13.5, 12.0];
const MOM1: Vec2 = [36.0, 12.0];
const momAt = lineAt(MOM0, MOM1, -30, 430);
const GAP = 0.55;
const OUTSIDER: Vec2 = [24, 8.6];
const COVER_N: [number, number] = [148, 236];

const mom: CharacterInstance = {
  id: 'mom',
  character: 'mom',
  position: MOM0,
  heading: -90,
  actions: [
    still(0.55),
    {type: 'walk', start: -30, end: 430, to: MOM1, stride: 0.6, ease: 'linear'},
    hold(-30, COVER_N[0] + 2, 'parent'),
    ...coverEars(COVER_N[0], COVER_N[1], 'parent', GAP),
    hold(COVER_N[1] - 2, 436, 'parent'),
    holdBack(446, 600, 'parent'),
    {type: 'lookAt', start: -30, end: COVER_N[0], target: [40, 1.4, 12], blend: 10, maxYaw: 50},
    {type: 'lookAt', start: COVER_N[1], end: 430, target: [44, 1.4, 12], blend: 10},
    // Inside: she turns back to watch the doors close.
    {type: 'turn', start: 432, end: 452, heading: 85},
    {type: 'lookAt', start: 440, end: 600, target: [SH.x + 1, 1.8, SH.z], blend: 12},
    {type: 'expression', start: 440, end: 600, fear: 0.75, blend: 20},
  ],
};
const boy: CharacterInstance = {
  id: 'boy',
  character: 'boy',
  position: [MOM0[0], MOM0[1] + GAP],
  heading: -90,
  actions: [
    still(0.45),
    {type: 'walk', start: -30, end: 430, to: [MOM1[0], MOM1[1] + GAP], stride: 0.42, ease: 'linear'},
    hold(-30, COVER_N[0] + 6, 'child'),
    ...coverEars(COVER_N[0], COVER_N[1], 'child'),
    hold(COVER_N[1] - 2, 436, 'child'),
    holdBack(446, 600, 'child'),
    // He looks up at her, then around at the crowd and the lights.
    {type: 'lookAt', start: -30, end: 60, target: [MOM0[0] + 3, 1.6, MOM0[1]], blend: 10},
    {type: 'lookAround', start: 60, end: 140, amplitude: 0.7, speed: 0.9},
    {type: 'lookAt', start: COVER_N[1], end: 330, target: [SH.x, 4.5, SH.z], blend: 14},
    {type: 'turn', start: 434, end: 452, heading: 95},
    {type: 'lookAt', start: 440, end: 600, target: [SH.x + 1, 1.5, SH.z], blend: 12},
    {type: 'expression', start: 440, end: 600, fear: 0.85, blend: 20},
  ],
};
/** The man outside the shelter (only ever seen in the last flashback). */
const outsider: CharacterInstance = {
  id: 'outsider',
  character: 'outsider',
  position: OUTSIDER,
  heading: 135,
  actions: [
    still(1),
    ...shoutLoop(-30, 600),
    ...[0, 52, 104, 156, 208, 260, 312, 364, 416].flatMap((s, i): CharacterAction[] => [
      {type: 'reach', ik: true, start: s - 30, end: s + 10, side: 'right', target: [0.25, 1.75, 0.55], local: true, elbow: 0.3, blend: 8},
      {type: 'reach', ik: true, start: s - 22 + (i % 2) * 6, end: s + 16, side: 'left', target: [-0.3, 1.5, 0.55], local: true, elbow: 0.3, blend: 8},
    ]),
    {type: 'turn', start: 60, end: 80, heading: 110},
    {type: 'turn', start: 150, end: 170, heading: 160},
    {type: 'turn', start: 230, end: 250, heading: 120},
    {type: 'lookAt', start: -30, end: 600, target: [MOM0[0] + 8, 1.4, 12], blend: 20},
    {type: 'lean', start: -30, end: 600, amount: 0.25, blend: 10},
  ],
};

const NIGHT_DEFS = ['civA', 'civB', 'civC', 'civD', 'civE', 'civB', 'civA', 'civC', 'civD', 'civE'];
const crowdNight = (): CharacterInstance[] => {
  const out: CharacterInstance[] = [];
  for (let i = 0; i < 28; i++) {
    const x0 = 27.5 - i * 0.8 - (i % 3) * 0.4;
    const v = 1.58 + ((i * 0.37) % 0.24);
    const band = i % 2 === 0 ? 9.6 + ((i * 1.7) % 1.3) : 14.0 + ((i * 1.3) % 1.6);
    const xEnd = 39 + (i % 7) * 1.8;
    const zEnd = i % 2 === 0 ? 9.7 + ((i * 2.3) % 1.4) : 13.8 + ((i * 2.3) % 1.6);
    const dur = Math.round((Math.hypot(xEnd - x0, zEnd - band) / v) * 30);
    out.push({
      id: `civ${i}`,
      character: NIGHT_DEFS[i % NIGHT_DEFS.length],
      position: [x0, band],
      heading: -90,
      actions: [
        still(0.5 + (i % 3) * 0.15),
        {type: 'walk', start: -30, end: -30 + dur, to: [xEnd, zEnd], stride: 0.62, ease: 'linear'},
        {type: 'lookAt', start: -30, end: 700, target: [SH.x, 2.5, SH.z], blend: 20, maxYaw: 40},
        ...(i % 4 === 1 ? [{type: 'lookAround', start: 20 + i * 7, end: 120 + i * 7, amplitude: 0.6, speed: 1.2} as CharacterAction] : []),
        {type: 'turn', start: -30 + dur, end: -10 + dur, heading: 80 + (i % 5) * 6},
      ],
    });
  }
  // A father carrying no bags, leading his daughter by the hand.
  const p0: Vec2 = [21.2, 14.3];
  const p1: Vec2 = [46, 14.3];
  const dur = Math.round(((p1[0] - p0[0]) / 1.55) * 30);
  out.push(
    {id: 'civDad', character: 'civE', position: p0, heading: -90, actions: [still(0.6), {type: 'walk', start: -30, end: -30 + dur, to: p1, stride: 0.6, ease: 'linear'}, hold(-30, 700, 'parent')]},
    {id: 'civKid', character: 'civKid', position: [p0[0], p0[1] + 0.5], heading: -90, actions: [still(0.6), {type: 'walk', start: -30, end: -30 + dur, to: [p1[0], p1[1] + 0.5], stride: 0.4, ease: 'linear'}, hold(-30, 700, 'child'), {type: 'lookAt', start: -30, end: 700, target: [SH.x, 4.5, SH.z], blend: 20}]},
  );
  return out;
};
const NIGHT_CAST = (): CharacterInstance[] => [mom, boy, outsider, ...crowdNight()];

// ---------------------------------------------------------------- underground: residents

/** Seated at a cafeteria bench, eating; during the announcement everyone looks up at the speaker. */
const diner = (id: string, def: string, x: number, z: number, side: 1 | -1, i: number): CharacterInstance => ({
  id,
  character: def,
  position: [x, z],
  heading: side > 0 ? 90 : -90,
  actions: [
    still(0.1),
    {type: 'sit', start: -100, end: 6000, transition: 1, seatHeight: 0.46},
    ...loopReach(-100, 880, 46 + (i % 4) * 7, 'right', [x - side * 0.36, 0.8, z], i * 9, 0.7),
    {type: 'lookAt', start: -100, end: 880, target: [x - side * 0.5, 0.75, z], blend: 10},
    {type: 'lookAt', start: 880 + (i % 3) * 3, end: 1000, target: at3(R.caf, -5.85, 2.6, 0), blend: 10},
    {type: 'lean', start: -100, end: 880, amount: 0.25, blend: 10},
  ],
});
const cafeteria = (): CharacterInstance[] => {
  const defs = ['resA', 'resB', 'resC', 'resD', 'resE', 'resKid', 'resB', 'resC', 'resA', 'resKidB', 'resD', 'resE'];
  const out: CharacterInstance[] = [];
  let i = 0;
  for (const tx of [-3.6, -1.2, 1.2, 3.6]) {
    for (const side of [1, -1] as const) {
      for (const dz of [-1.8, 0.6, 2.6]) {
        if ((i * 7) % 5 === 3) {
          i++;
          continue;
        }
        out.push(diner(`diner${i}`, defs[i % defs.length], R.caf[0] + tx + side * 0.62, R.caf[2] + 1 + dz + (side > 0 ? 0.3 : -0.2), side, i));
        i++;
      }
    }
  }
  return out;
};
/** Greenhouse workers tending the beds. */
const greenhouse = (): CharacterInstance[] =>
  [
    {def: 'resA', x: -1.75, z: -2.5, h: -90, tx: -2.85},
    {def: 'resD', x: 1.75, z: -0.5, h: 90, tx: 2.85},
    {def: 'resC', x: -1.75, z: 1.8, h: 90, tx: -0.65},
    {def: 'resB', x: 1.75, z: 3.4, h: -90, tx: 0.65},
    {def: 'resE', x: -5.2, z: 0.5, h: -90, tx: -4.15},
    {def: 'resKidB', x: 5.2, z: -2, h: 90, tx: 4.15},
  ].map((w, i) => {
    const tgt = at3(R.gh, w.tx, 0.86, w.z + 0.2);
    return {
      id: `gh${i}`,
      character: w.def,
      position: at2(R.gh, w.x, w.z),
      heading: w.h,
      actions: [still(0.05), {type: 'lean', start: -100, end: 6000, amount: 0.5, blend: 1}, ...loopReach(-100, 1200, 50 + i * 5, i % 2 ? 'left' : 'right', tgt, i * 11, 0.4), {type: 'lookAt', start: -100, end: 1200, target: tgt, blend: 1}],
    } satisfies CharacterInstance;
  });
const classroom = (): CharacterInstance[] => {
  const kids = ['resKid', 'resKidB', 'boyBunker', 'resKidB', 'resKid', 'resKidB', 'resKid'];
  const seats: [number, number][] = [[-1.5, -0.3], [0, -0.3], [1.5, -0.3], [-1.5, 1.1], [0, 1.1], [1.5, 1.1], [0, 2.5]];
  const out: CharacterInstance[] = seats.map(([x, z], i) => ({
    id: `kid${i}`,
    character: kids[i],
    position: at2(R.cls, x, z),
    heading: 0,
    actions: [still(0.15), {type: 'sit', start: -100, end: 6000, transition: 1, seatHeight: 0.38}, {type: 'lookAt', start: -100, end: 6000, target: at3(R.cls, 0, 1.6, -4), blend: 1}],
  }));
  out.push({
    id: 'teacher',
    character: 'resD',
    position: at2(R.cls, -1.0, -3.0),
    heading: 180,
    actions: [still(0), {type: 'reach', ik: true, start: 880, end: 1000, side: 'right', target: at3(R.cls, 0.4, 1.7, -3.9), elbow: 0.4, blend: 12}, {type: 'lookAt', start: -100, end: 6000, target: at3(R.cls, 0, 0.9, 1.0), blend: 1}],
  });
  return out;
};

// Dorm. The questioner lies awake at night (left bunk 3, bottom); by morning the bed is empty.
const BED3 = at3(R.dorm, -3.9, 0, 1.2);
const questioner: CharacterInstance = {
  id: 'questioner',
  character: 'resE',
  position: [BED3[0], BED3[2] + 0.9],
  heading: 0,
  actions: [still(0.3), {type: 'lie', start: -100, end: 6000, at: [BED3[0] - 0.88, 0.58, BED3[2]], heading: 90, transition: 1}, {type: 'lookAt', start: -100, end: 6000, target: [BED3[0] + 0.8, 3, BED3[2]], blend: 1}],
};
const dormMorning = (): CharacterInstance[] => [
  // Residents leaving for their shifts, walking down the aisle; nobody looks at the empty bed.
  ...[
    {def: 'resA', p0: [-0.3, 5.5], p1: [-0.3, -5.2], t0: 560, t1: 720},
    {def: 'resB', p0: [0.5, 6.2], p1: [0.4, -4.4], t0: 575, t1: 740},
    {def: 'resC', p0: [-0.2, 5.0], p1: [-0.3, -4.0], t0: 1080, t1: 1200},
    {def: 'resD', p0: [0.5, 6.2], p1: [0.6, -3.6], t0: 1098, t1: 1220},
  ].map((r, i) => ({
    id: `walker${i}`,
    character: r.def,
    position: at2(R.dorm, r.p0[0], r.p0[1]),
    heading: 0,
    actions: [still(0.05), {type: 'walk', start: r.t0, end: r.t1, to: at2(R.dorm, r.p1[0], r.p1[1]), stride: 0.55, ease: 'linear'} as CharacterAction, {type: 'lookAt', start: r.t0, end: r.t1, target: at3(R.dorm, r.p1[0], 1.5, -7), blend: 10} as CharacterAction],
  })),
  // Waking up: one sitting on her bunk edge, one folding a blanket.
  {id: 'waker0', character: 'resB', position: at2(R.dorm, 3.3, -3.2), heading: 90, actions: [still(0.1), {type: 'sit', start: -100, end: 6000, transition: 1, seatHeight: 0.44}, {type: 'lookAt', start: -100, end: 6000, target: at3(R.dorm, 0, 0.4, -3), blend: 1}]},
  {id: 'waker1', character: 'resC', position: at2(R.dorm, 3.0, 3.4), heading: -90, actions: [still(0.1), ...loopReach(400, 1300, 60, 'right', at3(R.dorm, 3.9, 0.9, 3.4), 0, 0.4), ...loopReach(400, 1300, 60, 'left', at3(R.dorm, 3.9, 0.9, 3.6), 4, 0.4), {type: 'lean', start: -100, end: 6000, amount: 0.35, blend: 1}]},
];

// Workshop marks.
const VENT: Vec3 = at3(R.ws, -3.92, 1.6, -2);
const AT_VENT: Vec2 = at2(R.ws, -3.3, -2);
const BENCH_WALTER: Vec2 = at2(R.ws, 0.9, -4.75);
const CAM_WS: Vec3 = at3(R.ws, -4.75, 2.9, 2.6);
const CRT: Vec3 = at3(R.ws, 4.08, 1.14, 1.0);
const AISLE_W: Vec2 = at2(R.ws, 2.8, -2.25);
const AISLE_H: Vec2 = at2(R.ws, 2.8, -1.05);

/** His mother and Walter, years ago (montage). */
const momWork: CharacterInstance = {
  id: 'momMid',
  character: 'momMid',
  position: AT_VENT,
  heading: 62,
  props: [{item: 'wrench', hand: 'right'}],
  actions: [still(0.05), ...loopReach(-100, 1200, 38, 'right', [VENT[0] - 0.02, 1.48, VENT[2] - 0.2], 0, 0.5), {type: 'reach', ik: true, start: -100, end: 1200, side: 'left', target: [VENT[0] - 0.02, 1.75, VENT[2] + 0.28], elbow: 0.4, blend: 1}, {type: 'lookAt', start: -100, end: 820, target: VENT, blend: 1}, {type: 'lookAt', start: 820, end: 870, target: at3(R.ws, -1.9, 1.6, -2.6), blend: 10}, {type: 'smile', start: 820, end: 870, amount: 0.25, blend: 10}],
};
const walterWork: CharacterInstance = {
  id: 'walterMid',
  character: 'walterMid',
  position: at2(R.ws, -0.4, -2.9),
  heading: 120,
  actions: [still(0), {type: 'walk', start: 770, end: 818, to: at2(R.ws, -2.0, -2.55), stride: 0.5, ease: 'easeOut'}, {type: 'lookAt', start: 760, end: 900, target: [AT_VENT[0], 1.5, AT_VENT[1]], blend: 10}, {type: 'reach', ik: true, start: 822, end: 870, side: 'right', target: [VENT[0] + 0.3, 1.7, VENT[2] - 0.45], elbow: 0.4, blend: 10}],
};

// ---------------------------------------------------------------- medical (episode 1185..1455)

const MED_BED_FEET: Vec3 = at3(R.med, -0.02, 0.84, -1.2);
const STOOL: Vec2 = at2(R.med, -0.3, 0.0);
const momOld: CharacterInstance = {
  id: 'momOld',
  character: 'momOld',
  position: [MED_BED_FEET[0], MED_BED_FEET[2] + 1],
  heading: 0,
  actions: [
    still(0),
    {type: 'lie', start: -100, end: 6000, at: MED_BED_FEET, heading: -90, transition: 1},
    {type: 'eyes', start: -100, end: 1262, closed: 0.55, blend: 1},
    {type: 'eyes', start: 1262, end: 6000, closed: 0.3, blend: 12},
    {type: 'lookAt', start: -100, end: 1262, target: at3(R.med, -0.6, 3, -1.2), blend: 1},
    {type: 'lookAt', start: 1262, end: 6000, target: [STOOL[0], 1.25, STOOL[1]], blend: 16},
    {type: 'smile', start: 1270, end: 1340, amount: 0.18, blend: 16},
  ],
};
const heroMed: CharacterInstance = {
  id: 'hero',
  character: 'hero',
  position: STOOL,
  heading: 0,
  actions: [
    still(0.1),
    {type: 'sit', start: -100, end: 6000, transition: 1, seatHeight: 0.5},
    {type: 'reach', ik: true, start: -100, end: 6000, side: 'left', target: at3(R.med, -0.72, 0.86, -0.78), elbow: 0.35, blend: 1},
    {type: 'lean', start: -100, end: 6000, amount: 0.3, blend: 1},
    {type: 'lookAt', start: -100, end: 1375, target: at3(R.med, -1.35, 0.95, -1.2), blend: 1},
    // "I couldn't remember." He looks down.
    {type: 'lookAt', start: 1378, end: 1455, target: at3(R.med, -0.85, 0.7, -0.95), blend: 22},
    {type: 'expression', start: 1380, end: 1455, fear: 0.35, blend: 20},
  ],
};

// ---------------------------------------------------------------- the workshop, present day (1455..3015)

const BIRDS = ph0('b12', 1) - 6;
const heroWork: CharacterInstance = {
  id: 'hero',
  character: 'hero',
  position: at2(R.ws, 0.4, -4.0),
  heading: 120,
  props: [{item: 'wrench', hand: 'right', active: [[1480, 1690]]}],
  actions: [
    still(0.05),
    // b11: he takes the wrench from the bench and goes to her post at the vent.
    {type: 'reach', ik: true, start: 1462, end: 1484, side: 'right', target: at3(R.ws, 0.0, 1.0, -5.0), elbow: 0.5, blend: 7},
    {type: 'lookAt', start: 1455, end: 1490, target: at3(R.ws, 0.0, 0.9, -5.2), blend: 8},
    {type: 'walk', start: 1488, end: 1548, to: AT_VENT, stride: 0.55, ease: 'easeInOut'},
    {type: 'turn', start: 1540, end: 1552, heading: 90},
    {type: 'lookAt', start: 1490, end: 1548, target: VENT, blend: 12},
    // b12: repairing.
    ...loopReach(1552, BIRDS, 34, 'right', [VENT[0] - 0.02, 1.48, VENT[2] - 0.2], 0, 0.5),
    {type: 'reach', ik: true, start: 1552, end: BIRDS + 10, side: 'left', target: [VENT[0] - 0.02, 1.78, VENT[2] + 0.28], elbow: 0.4, blend: 8},
    {type: 'lookAt', start: 1552, end: BIRDS + 4, target: VENT, blend: 8},
    // Birdsong. He stops, listens, presses his ear to the grille.
    {type: 'lookAt', start: BIRDS + 4, end: 1690, target: [VENT[0], 2.6, VENT[2] + 0.6], blend: 18},
    {type: 'expression', start: BIRDS, end: 1760, fear: 0.3, blend: 20},
    {type: 'walk', start: 1690, end: 1712, to: [AT_VENT[0] - 0.22, AT_VENT[1] + 0.1], stride: 0.25, ease: 'easeInOut'},
    {type: 'lean', start: 1700, end: 1772, amount: 0.45, tilt: -24, blend: 14},
    {type: 'lookAt', start: 1700, end: 1772, target: [VENT[0] - 0.2, 1.62, VENT[2] + 1.4], blend: 14},
    {type: 'reach', ik: true, start: 1706, end: 1772, side: 'right', target: [VENT[0] - 0.02, 1.82, VENT[2] - 0.34], elbow: 0.4, blend: 10},
    {type: 'eyes', start: 1716, end: 1766, closed: 0.85, blend: 10},
    // Walter's whisper: he straightens and turns.
    {type: 'flinch', start: f(at('w01')) + 2, end: f(at('w01')) + 30, strength: 0.6},
    {type: 'turn', start: f(at('w01')) + 6, end: f(at('w01')) + 24, heading: 160},
    {type: 'lookAt', start: f(at('w01')) + 4, end: 1875, target: [at2(R.ws, -2.4, -1.0)[0], 1.62, at2(R.ws, -2.4, -1.0)[1]], blend: 8},
    {type: 'expression', start: f(at('w01')), end: 1875, fear: 0.55, blend: 12},
    speak('p01', 0.5),
  ],
};
const WALTER_STOP: Vec2 = at2(R.ws, -2.4, -1.0);
const walterWork2: CharacterInstance = {
  id: 'walter',
  character: 'walter',
  position: BENCH_WALTER,
  heading: 0,
  actions: [
    still(0.2),
    ...loopReach(1455, 1712, 52, 'right', at3(R.ws, 0.9, 1.0, -5.25), 0, 0.5),
    {type: 'lookAt', start: 1455, end: 1712, target: at3(R.ws, 0.9, 0.95, -5.4), blend: 1},
    // He hears it too. He checks the camera, then goes over.
    {type: 'lookAt', start: 1712, end: 1744, target: [AT_VENT[0], 1.6, AT_VENT[1]], blend: 10, maxYaw: 80},
    {type: 'turn', start: 1708, end: 1724, heading: 110},
    {type: 'lookAt', start: 1730, end: 1752, target: CAM_WS, blend: 8},
    {type: 'expression', start: 1712, end: 1880, fear: 0.6, blend: 14},
    {type: 'walk', start: 1748, end: 1790, to: WALTER_STOP, stride: 0.55, ease: 'easeOut'},
    {type: 'lookAt', start: 1752, end: 1880, target: [AT_VENT[0] - 0.2, 1.58, AT_VENT[1] + 0.1], blend: 10},
    {type: 'turn', start: 1786, end: 1796, heading: headingTo(WALTER_STOP, AT_VENT)},
    {type: 'reach', ik: true, start: 1792, end: 1832, side: 'right', target: [AT_VENT[0] - 0.15, 1.35, AT_VENT[1] + 0.25], elbow: 0.4, blend: 10},
    speak('w01', 0.45),
    {type: 'lookAt', start: 1830, end: 1850, target: CAM_WS, blend: 8},
  ],
};

// The private spot between the storage shelves.
const WALTER_FACE: Vec3 = [AISLE_W[0], 1.57, AISLE_W[1]];
const HERO_FACE: Vec3 = [AISLE_H[0], 1.65, AISLE_H[1]];
const KEY_GIVE: Vec3 = [AISLE_W[0] + 0.05, 1.12, AISLE_W[1] + 0.62];
const KEY_SWAP = f(at('w07')) + 66;
const walterAisle: CharacterInstance = {
  id: 'walter',
  character: 'walter',
  position: AISLE_W,
  heading: 180,
  props: [{item: 'key', hand: 'right', active: [[f(at('w06')) + 214, KEY_SWAP]]}],
  actions: [
    still(0.45),
    {type: 'lookAt', start: 1870, end: 2490, target: HERO_FACE, blend: 10},
    speak('w02', 0.45),
    speak('w03', 0.45),
    speak('w04', 0.45),
    {type: 'lookAt', start: f(at('w03')) + 60, end: f(at('w03')) + 120, target: [AISLE_W[0] + 0.6, 2.0, AISLE_W[1] - 1], blend: 18},
    // Shame: he can't look at him.
    {type: 'lookAt', start: 2490, end: 2830, target: [AISLE_W[0] + 0.1, 0.4, AISLE_W[1] + 1.0], blend: 20},
    {type: 'expression', start: 2490, end: 2830, fear: 0.75, blend: 20},
    {type: 'lean', start: 2500, end: 2830, amount: 0.2, tilt: 8, blend: 20},
    speak('w05', 0.4),
    speak('w06', 0.42),
    {type: 'lookAround', start: 2700, end: 2760, amplitude: 0.5, speed: 1.2},
    // "I'm not letting that happen to you." He looks up, takes the key from his pocket.
    {type: 'lookAt', start: 2830, end: 3020, target: HERO_FACE, blend: 14},
    {type: 'reach', ik: true, start: 2846, end: 2866, side: 'right', target: [0.22, 0.88, 0.02], local: true, elbow: 0.2, blend: 8},
    {type: 'reach', ik: true, start: 2864, end: KEY_SWAP + 10, side: 'right', target: KEY_GIVE, elbow: 0.25, tremble: 0.012, blend: 14},
    speak('w07', 0.45),
  ],
};
const heroAisle: CharacterInstance = {
  id: 'hero',
  character: 'hero',
  position: AISLE_H,
  heading: 0,
  props: [{item: 'key', hand: 'right', active: [[KEY_SWAP, 3020]]}],
  actions: [
    still(0.4),
    {type: 'lookAt', start: 1870, end: 3020, target: WALTER_FACE, blend: 10},
    speak('p02', 0.5),
    speak('p03', 0.5),
    {type: 'expression', start: f(at('p04')) - 10, end: 2620, fear: 0.2, blend: 10},
    {type: 'lean', start: f(at('p04')), end: f(at('p04')) + 60, amount: 0.3, blend: 8},
    speak('p04', 0.62),
    {type: 'expression', start: 2620, end: 3020, fear: 0.55, blend: 20},
    // He doesn't want it. Then he takes it.
    {type: 'reach', ik: true, start: KEY_SWAP - 34, end: KEY_SWAP + 2, side: 'right', target: [KEY_GIVE[0], KEY_GIVE[1] + 0.02, KEY_GIVE[2] + 0.06], elbow: 0.35, tremble: 0.004, blend: 22},
    {type: 'reach', ik: true, start: KEY_SWAP + 2, end: 3020, side: 'right', target: [0.18, 1.0, 0.25], local: true, elbow: 0.6, blend: 14},
    {type: 'lookAt', start: KEY_SWAP - 50, end: KEY_SWAP + 10, target: KEY_GIVE, blend: 10},
  ],
};

// Six years ago: his mother and Walter repairing the old monitor.
const CRT_AT_W: Vec2 = [CRT[0] - 0.62, CRT[2] + 0.42];
const CRT_AT_M: Vec2 = [CRT[0] - 0.62, CRT[2] - 0.42];
const CONNECT = ph0('w03', 2) + 24;
const momCRT: CharacterInstance = {
  id: 'momMid',
  character: 'momMid',
  position: CRT_AT_M,
  heading: -70,
  actions: [
    still(0.05),
    ...loopReach(2080, CONNECT, 30, 'right', [CRT[0] + 0.15, 1.0, CRT[2] - 0.2], 0, 0.5),
    {type: 'lookAt', start: 2080, end: CONNECT, target: [CRT[0] + 0.1, 0.98, CRT[2] - 0.1], blend: 1},
    {type: 'lean', start: 2080, end: 2420, amount: 0.35, blend: 1},
    {type: 'lookAt', start: CONNECT, end: 2420, target: CRT, blend: 8},
    {type: 'flinch', start: CONNECT + 2, end: CONNECT + 30, strength: 0.4},
    {type: 'expression', start: CONNECT, end: 2420, fear: 0.5, blend: 14},
    {type: 'reach', ik: true, start: CONNECT + 30, end: 2420, side: 'left', target: [CRT[0] - 0.08, 1.12, CRT[2] - 0.12], elbow: 0.3, blend: 20},
  ],
};
const walterCRT: CharacterInstance = {
  id: 'walterMid',
  character: 'walterMid',
  position: CRT_AT_W,
  heading: -110,
  actions: [
    still(0.05),
    {type: 'lookAt', start: 2080, end: CONNECT, target: [CRT[0] + 0.1, 0.98, CRT[2] - 0.1], blend: 1},
    {type: 'reach', ik: true, start: 2080, end: CONNECT + 10, side: 'left', target: [CRT[0] - 0.1, 0.92, CRT[2] + 0.35], elbow: 0.4, blend: 1},
    {type: 'lookAt', start: CONNECT, end: 2420, target: CRT, blend: 8},
    {type: 'lean', start: CONNECT + 10, end: 2420, amount: 0.3, blend: 20},
    {type: 'expression', start: CONNECT, end: 2420, fear: 0.55, blend: 14},
    {type: 'lookAt', start: CONNECT + 60, end: CONNECT + 110, target: CAM_WS, blend: 10},
  ],
};

// The garden on the other end of that camera (a street of its own, far away).
const GARDEN_O: Vec3 = [700, 0, 0];
const gardenExtra = (): NonNullable<EnvironmentSpec['extras']>[number] => ({
  type: 'suburb',
  offset: GARDEN_O,
  params: {
    houses: [{x: 1, z: STREET.facade, facing: 1, siding: '#c8c0a8', roof: '#5a3a2a', door: -2.5, windows: [{x: 0.6, w: 1.6}, {x: 3.0, w: 1.2}], chimney: true}],
    cars: [],
    trees: [{x: 4.6, z: 5.6, s: 0.42}, {x: 6.0, z: 5.4, s: 0.38}, {x: -3.5, z: 5.0, s: 1.0}],
    lamps: [],
    grass: '#4e6e30',
    leaves: '#3e6428',
    wind: 0.6,
    glassTint: '#6a7e90',
  } satisfies SuburbParams,
});
const gardener: CharacterInstance = {
  id: 'gardener',
  character: 'gardener',
  position: [GARDEN_O[0] + 3.6, 5.55],
  heading: -95,
  props: [{item: 'can', hand: 'right', color: '#4a8a5a'}],
  actions: [still(0), {type: 'reach', ik: true, start: -100, end: 6000, side: 'right', target: [0.22, 0.78, 0.48], local: true, elbow: 0.3, blend: 1}, {type: 'lookAt', start: -100, end: 6000, target: [GARDEN_O[0] + 4.6, 0.4, 5.6], blend: 1}, {type: 'walk', start: 2250, end: 2420, to: [GARDEN_O[0] + 3.3, 5.5], stride: 0.2, ease: 'linear'}],
};
const GARDEN_FEED: FeedCam = {position: [GARDEN_O[0] + 1.2, 3.4, 9.8], lookAt: [GARDEN_O[0] + 4.0, 0.6, 5.2], fov: 52, lights: [{position: [GARDEN_O[0] - 60, 80, 60], color: '#fff4e0', intensity: 2.4, range: 200}]};

// ---------------------------------------------------------------- surface, present day

// The maintenance corridor and exit (3015..3180).
const DOOR_OPEN = f(at('b13')) + 112;
const EXIT_DOOR: [number, number][] = [[-100, 0], [DOOR_OPEN, 0], [DOOR_OPEN + 10, 0.1], [DOOR_OPEN + 30, 0.75], [DOOR_OPEN + 44, 0.9]];
const LOCK: Vec3 = [EX.x + EX.w / 2 - 0.2, 1.05, EX.z - 0.14];
const AT_DOOR: Vec2 = [EX.x + 0.05, EX.z - 0.75];
const heroCorr: CharacterInstance = {
  id: 'hero',
  character: 'hero',
  position: [EX.x - 0.1, EX.z - 12],
  heading: 180,
  props: [{item: 'key', hand: 'right', active: [[2990, DOOR_OPEN + 4]]}],
  actions: [
    still(0.35),
    {type: 'walk', start: 3015, end: 3090, to: AT_DOOR, stride: 0.6, ease: 'easeOut'},
    {type: 'lookAt', start: 3015, end: 3200, target: [EX.x, 1.3, EX.z], blend: 10},
    {type: 'reach', ik: true, start: 3092, end: DOOR_OPEN + 6, side: 'right', target: LOCK, elbow: 0.5, tremble: 0.004, blend: 10},
    {type: 'lookAt', start: 3090, end: DOOR_OPEN, target: LOCK, blend: 8},
    {type: 'reach', ik: true, start: DOOR_OPEN - 4, end: DOOR_OPEN + 30, side: 'left', target: [EX.x + EX.w / 2 - 0.15, 1.05, EX.z - 0.5], elbow: 0.4, blend: 8},
    // The light. He raises an arm against it and steps out.
    {type: 'flinch', start: DOOR_OPEN + 14, end: DOOR_OPEN + 50, strength: 0.6},
    {type: 'reach', ik: true, start: DOOR_OPEN + 16, end: 3260, side: 'right', target: [0.06, 1.7, 0.22], local: true, elbow: 1.0, blend: 10},
    {type: 'eyes', start: DOOR_OPEN + 14, end: 3250, closed: 0.7, blend: 8},
    {type: 'walk', start: DOOR_OPEN + 40, end: 3200, to: [EX.x + 0.2, EX.z + 2.2], stride: 0.35, ease: 'easeInOut'},
    {type: 'expression', start: DOOR_OPEN + 14, end: 3300, fear: 0.5, blend: 12},
  ],
};

// The field (3180..3580). He walks out a little way, looks, kneels, touches the grass.
const FIELD_STAND: Vec2 = [EX.x + 1.2, EX.z + 5.5];
const KNEEL = 3410;
const heroField: CharacterInstance = {
  id: 'hero',
  character: 'hero',
  position: [EX.x + 0.2, EX.z + 2.2],
  heading: 180,
  actions: [
    still(0.45),
    {type: 'reach', ik: true, start: 3100, end: 3245, side: 'right', target: [0.06, 1.7, 0.22], local: true, elbow: 1.0, blend: 10},
    {type: 'eyes', start: 3100, end: 3235, closed: 0.6, blend: 8},
    {type: 'eyes', start: 3235, end: 3400, closed: 0.2, blend: 20},
    {type: 'walk', start: 3235, end: 3330, to: FIELD_STAND, stride: 0.42, ease: 'easeInOut'},
    {type: 'lookAt', start: 3200, end: 3290, target: [-6.5, 4.5, -9.5], blend: 16},
    {type: 'lookAt', start: 3290, end: 3340, target: [8.5, 1.4, 6], blend: 16},
    {type: 'lookAt', start: 3340, end: 3410, target: [-4, 1.0, -12], blend: 16},
    {type: 'crouch', start: KNEEL, end: 3600, amount: 1, blend: 18},
    {type: 'reach', ik: true, start: KNEEL + 10, end: 3600, side: 'right', target: [0.22, 0.5, 0.42], local: true, elbow: 0.2, blend: 16},
    {type: 'lookAt', start: KNEEL, end: 3470, target: [FIELD_STAND[0] + 0.2, 0, FIELD_STAND[1] + 0.5], blend: 14},
    {type: 'lookAt', start: 3470, end: 3600, target: [2, 3, 4], blend: 30},
    {type: 'expression', start: 3400, end: 3600, fear: 0.3, blend: 30},
  ],
};
/** Children playing tag behind the houses. */
const tag = (id: string, def: string, pts: Vec2[], t0: number, t1: number, step: number): CharacterInstance => {
  const acts: CharacterAction[] = [still(0), {type: 'smile', start: -100, end: 6000, amount: 0.3, blend: 1}];
  let t = t0;
  for (let i = 1; t < t1; i++, t += step) acts.push({type: 'walk', start: t, end: t + step, to: pts[i % pts.length], stride: 0.55, ease: 'linear', run: true});
  return {id, character: def, position: pts[0], heading: 0, actions: acts};
};
const ring = (cx: number, cz: number, r: number, n: number, phase: number): Vec2[] => Array.from({length: n}, (_, i) => [cx + Math.cos(phase + (i / n) * Math.PI * 2) * r, cz + Math.sin(phase + (i / n) * Math.PI * 2) * r * 0.7] as Vec2);
const KIDS = (): CharacterInstance[] => [
  tag('kidA', 'kidA', ring(-1.2, -11.6, 2.6, 8, 0), 3150, 3700, 16),
  tag('kidB', 'kidB', ring(-1.2, -11.6, 2.6, 8, 2.2), 3150, 3700, 15),
  tag('kidC', 'kidC', ring(-1.0, -11.8, 1.6, 6, 4.0), 3150, 3700, 17),
];

// The fence and the sign (3580..4110).
const GATE_IN: Vec2 = [FN.gateX - 0.2, FN.z - 3];
const GATE_OUT: Vec2 = [FN.gateX - 0.6, FN.z + 2.4];
const READ: Vec2 = [FN.signX + 1.3, FN.z + 2.6];
const SIGN: Vec3 = [FN.signX, 1.55, FN.z + 0.12];
const heroFence: CharacterInstance = {
  id: 'hero',
  character: 'hero',
  position: [FIELD_STAND[0] + 2.5, FIELD_STAND[1] + 6.5],
  heading: 160,
  actions: [
    still(0.3),
    {type: 'walk', start: 3560, end: 3660, to: GATE_IN, stride: 0.6, ease: 'easeIn'},
    {type: 'walk', start: 3660, end: 3700, to: GATE_OUT, stride: 0.55, ease: 'linear'},
    {type: 'lookAt', start: 3560, end: 3700, target: [GATE_OUT[0], 1.6, GATE_OUT[1] + 6], blend: 12},
    // Through the gate, he turns back: the sign faces the town.
    {type: 'walk', start: 3700, end: 3730, to: READ, stride: 0.35, ease: 'easeOut'},
    {type: 'turn', start: 3706, end: 3734, heading: headingTo(READ, [SIGN[0], SIGN[2]])},
    {type: 'lookAt', start: 3712, end: 4110, target: SIGN, blend: 14},
    {type: 'expression', start: 3720, end: 4110, fear: 0.7, blend: 30},
  ],
};
const FENCE_FEED: FeedCam = {position: [READ[0] + 4.5, 3.4, READ[1] + 3.6], lookAt: [READ[0] - 0.5, 1.0, READ[1] - 0.6], fov: 48, lights: [{position: [-60, 80, 60], color: '#fff4e0', intensity: 5, range: 200}]};
const SCI: Vec2 = at2(R.surv, 0.15, -0.95);
const scientist: CharacterInstance = {
  id: 'scientist',
  character: 'scientist',
  position: SCI,
  heading: 0,
  actions: [
    still(0),
    {type: 'lookAt', start: 3900, end: 4110, target: at3(R.surv, 0, 1.15, -2.0), blend: 1},
    {type: 'lean', start: 3900, end: 4110, amount: 0.3, blend: 1},
    {type: 'reach', ik: true, start: 3900, end: 4110, side: 'left', target: at3(R.surv, -0.25, 0.8, -1.5), elbow: 0.2, blend: 1},
    {type: 'reach', ik: true, start: f(at('s01')) - 10, end: 4110, side: 'right', target: at3(R.surv, 0.5, 0.8, -1.6), elbow: 0.3, blend: 12},
    speak('s01', 0.35),
  ],
};

// ---------------------------------------------------------------- sirens in town (4100..5160)

const SIREN = f(at('b19')) - 10;
const DOORS_DAY: [number, number][] = [[-100, 1], [5060, 1], [5090, 0.8], [5132, 0.1], [5150, 0]];
const HERO_SPOT: Vec2 = OUTSIDER;
const SHOUT1: Vec2 = [17, 11.0];
const heroTown: CharacterInstance = {
  id: 'hero',
  character: 'hero',
  position: [4.5, 8.0],
  heading: -90,
  actions: [
    still(0.4),
    {type: 'walk', start: 4040, end: SIREN + 10, to: [7.5, 8.0], stride: 0.55, ease: 'easeOut'},
    {type: 'lookAt', start: 4040, end: SIREN, target: [14, 1.5, 12], blend: 10},
    // The sirens. He looks up; the street fills; he understands.
    {type: 'lookAt', start: SIREN + 4, end: 4230, target: [SH.x - 9, 5.8, SH.z - 7.2], blend: 10},
    {type: 'expression', start: SIREN, end: 6000, fear: 0.75, blend: 14},
    {type: 'lookAround', start: 4232, end: 4330, amplitude: 0.8, speed: 1.0},
    // He runs into the crowd. "There is no war!"
    {type: 'walk', start: 4335, end: 4440, to: SHOUT1, stride: 1.0, run: true, ease: 'easeIn'},
    {type: 'turn', start: 4436, end: 4450, heading: 120},
    {type: 'lookAt', start: 4440, end: 4500, target: [12, 1.6, 12.5], blend: 6},
    speak('p05', 0.95),
    {type: 'reach', ik: true, start: 4446, end: 4492, side: 'right', target: [0.35, 1.35, 0.5], local: true, elbow: 0.2, blend: 6},
    {type: 'reach', ik: true, start: 4446, end: 4492, side: 'left', target: [-0.35, 1.35, 0.5], local: true, elbow: 0.2, blend: 6},
    // Ahead of them to the shelter: "Please! Don't go down there!"
    {type: 'walk', start: 4494, end: 4534, to: HERO_SPOT, stride: 1.0, run: true, ease: 'easeInOut'},
    {type: 'turn', start: 4530, end: 4546, heading: 135},
    speak('p06', 1.0),
    ...[4540, 4590, 4640, 4700].flatMap((s, i): CharacterAction[] => [
      {type: 'reach', ik: true, start: s, end: s + 40, side: 'right', target: [0.3, 1.6 - (i % 2) * 0.25, 0.55], local: true, elbow: 0.25, blend: 7},
      {type: 'reach', ik: true, start: s + 4, end: s + 44, side: 'left', target: [-0.3, 1.45, 0.55], local: true, elbow: 0.25, blend: 7},
    ]),
    {type: 'lookAt', start: 4540, end: 4760, target: [16, 1.5, 12.5], blend: 12},
    // The mother and her boy go past. He stops shouting.
    {type: 'lookAt', start: 4760, end: 4840, target: [24, 1.2, 11.2], blend: 14},
    {type: 'turn', start: 4770, end: 4800, heading: 160},
    {type: 'lookAt', start: 4840, end: 5160, target: [30, 1.6, 12.5], blend: 18},
    {type: 'turn', start: 4840, end: 4870, heading: -60},
    {type: 'expression', start: 4840, end: 6000, fear: 0.9, blend: 30},
  ],
};
const DAY_DEFS = ['dayA', 'dayB', 'dayC', 'dayD', 'dayE', 'dayF', 'dayG', 'gardener'];
const crowdDay = (): CharacterInstance[] => {
  const out: CharacterInstance[] = [];
  for (let i = 0; i < 18; i++) {
    const t0 = 4170 + ((i * 13) % 60);
    const x0 = 16 - i * 1.15 - (i % 3) * 0.4;
    const z0 = i % 2 === 0 ? 13.0 + ((i * 1.3) % 0.6) : 14.2 + ((i * 1.7) % 1.4);
    const v = 1.25 + ((i * 0.29) % 0.25);
    const xEnd = 39 + (i % 7) * 1.8;
    const zEnd = 13.2 + ((i * 2.3) % 2.2);
    const dur = Math.round((Math.hypot(xEnd - x0, zEnd - z0) / v) * 30);
    out.push({
      id: `day${i}`,
      character: DAY_DEFS[i % DAY_DEFS.length],
      position: [x0, z0],
      heading: i % 3 === 0 ? 0 : 180,
      actions: [
        still(0),
        {type: 'lookAt', start: SIREN + 4 + i, end: t0, target: [SH.x - 9, 5.8, SH.z - 7.2], blend: 10},
        {type: 'expression', start: SIREN + 10, end: 6000, fear: 0.6, blend: 30},
        {type: 'turn', start: t0 - 14, end: t0, heading: -90},
        {type: 'walk', start: t0, end: t0 + dur, to: [xEnd, zEnd], stride: 0.62, ease: 'linear'},
        {type: 'lookAt', start: t0, end: 6000, target: [SH.x, 2.5, SH.z], blend: 20, maxYaw: 35},
      ],
    });
  }
  // Two parents who come out and grab their children from the lawn.
  const pair = (id: string, pDef: string, kDef: string, p0: Vec2, k0: Vec2, t0: number): CharacterInstance[] => {
    const meet: Vec2 = [k0[0] + 0.3, k0[1]];
    const end: Vec2 = [46, p0[1] > 10 ? 15.4 : 14.6];
    const dur = Math.round((Math.hypot(end[0] - meet[0], end[1] - meet[1]) / 1.6) * 30);
    return [
      {id: `${id}P`, character: pDef, position: p0, heading: 180, actions: [still(0.7), {type: 'walk', start: t0, end: t0 + 50, to: [meet[0], meet[1] - 0.55], stride: 0.7, ease: 'easeOut'}, {type: 'turn', start: t0 + 50, end: t0 + 62, heading: -90}, hold(t0 + 54, 6000, 'parent'), {type: 'walk', start: t0 + 64, end: t0 + 64 + dur, to: [end[0], end[1] - 0.55], stride: 0.62, ease: 'linear'}]},
      {id: `${id}K`, character: kDef, position: k0, heading: 90, actions: [still(0.4), {type: 'lookAt', start: SIREN, end: t0 + 60, target: [SH.x - 9, 5.8, SH.z - 7.2], blend: 10}, {type: 'turn', start: t0 + 40, end: t0 + 56, heading: -90}, hold(t0 + 56, 6000, 'child'), {type: 'walk', start: t0 + 64, end: t0 + 64 + dur, to: end, stride: 0.42, ease: 'linear'}]},
    ];
  };
  out.push(...pair('famA', 'dayD', 'kidA', [-2.0, 21.5], [-0.5, 18.4], 4210), ...pair('famB', 'dayE', 'kidC', [16.5, 3.4], [13.4, 6.4], 4240));
  return out;
};
// The mother and the little boy who walk past him (the opening, in daylight).
const MD0: Vec2 = [8.5, 10.8];
const MD1: Vec2 = [37.5, 10.8];
const MD_T0 = 4420;
const MD_T1 = 5050;
const momDayAt = lineAt(MD0, MD1, MD_T0, MD_T1);
const GRAB = ph0('b21', 0) + 28;
const COVER_D: [number, number] = [ph0('b21', 1) - 6, 5040];
const momDay: CharacterInstance = {
  id: 'momDay',
  character: 'momDay',
  position: MD0,
  heading: -90,
  actions: [
    still(0.6),
    {type: 'walk', start: MD_T0, end: MD_T1, to: MD1, stride: 0.6, ease: 'linear'},
    {type: 'lookAt', start: MD_T0, end: GRAB - 10, target: [SH.x, 2.0, SH.z], blend: 10},
    {type: 'lookAt', start: GRAB - 10, end: GRAB + 30, target: [momDayAt(GRAB + 10)[0] + 0.9, 0.9, MD0[1] + GAP], blend: 8},
    hold(GRAB, COVER_D[0] + 2, 'parent'),
    ...coverEars(COVER_D[0], COVER_D[1], 'parent', GAP),
    {type: 'lookAt', start: COVER_D[0] + 20, end: 5100, target: [SH.x + 2, 1.6, SH.z], blend: 12},
  ],
};
const boyDay: CharacterInstance = {
  id: 'boyDay',
  character: 'boyDay',
  position: [MD0[0], MD0[1] + GAP],
  heading: -90,
  actions: [
    still(0.5),
    {type: 'walk', start: MD_T0, end: MD_T1, to: [MD1[0], MD1[1] + GAP], stride: 0.42, ease: 'linear'},
    hold(GRAB + 4, COVER_D[0] + 6, 'child'),
    ...coverEars(COVER_D[0], COVER_D[1], 'child'),
    {type: 'lookAt', start: MD_T0, end: COVER_D[0], target: [HERO_SPOT[0], 1.6, HERO_SPOT[1]], blend: 14},
    {type: 'lookAt', start: COVER_D[0], end: 5100, target: [HERO_SPOT[0], 1.6, HERO_SPOT[1]], blend: 14, maxYaw: 70},
  ],
};
const DAY_CAST = (): CharacterInstance[] => [heroTown, momDay, boyDay, ...crowdDay()];

// ---------------------------------------------------------------- segments

const shiftInst = (c: CharacterInstance, o: number): CharacterInstance => ({
  ...c,
  actions: c.actions.map((a) => ({...a, start: a.start - o, end: a.end - o})),
  props: c.props?.map((p) => ({...p, active: p.active?.map(([a, b]) => [a - o, b - o] as [number, number])})),
});
const shiftKeys = (k: [number, number][] | undefined, o: number) => k?.map(([a, b]) => [a - o, b] as [number, number]);

type Kind = 'night' | 'bunker' | 'day' | 'corridor' | 'black';
interface Seg {
  id: string;
  start: number;
  end: number;
  /** Episode frame shown at this shot's first frame (default: start). */
  src?: number;
  kind: Kind;
  show?: SanctuaryModule[];
  sanc?: Partial<SanctuaryParams>;
  lights: LightSpec[];
  shots: CameraShot[];
  cast: CharacterInstance[];
  handheld?: number;
  ambient?: string;
  fog?: {color: string; near: number; far: number};
  keys?: EnvironmentSpec['keys'];
  garden?: boolean;
}

const sanctuary = (s: Seg, o: number): SanctuaryParams => ({
  show: s.show ?? [],
  beacon: 'beacon',
  shelterSign: 'CIVIL DEFENSE',
  wind: s.kind === 'day' || s.kind === 'corridor' ? 1 : 0,
  ...s.sanc,
  blastDoors: shiftKeys(s.kind === 'night' ? DOORS_NIGHT : DOORS_DAY, o),
  exitDoor: shiftKeys(EXIT_DOOR, o),
  monitorStatic: s.sanc?.monitorStatic?.map(([a, b]) => [a - o, b - o] as [number, number]),
});

const envFor = (s: Seg): EnvironmentSpec => {
  const o = s.src ?? s.start;
  if (s.kind === 'black') return {type: 'sanctuary', params: {show: []}, ambient: '#000000', lights: [], fog: {color: '#000000', near: 0.01, far: 0.02, sheets: 0}};
  if (s.kind === 'bunker')
    return {
      type: 'sanctuary',
      params: sanctuary(s, o) as unknown as Record<string, unknown>,
      ambient: s.ambient ?? '#2a2e2a',
      lights: s.lights,
      fog: {...(s.fog ?? {color: '#0c0e0c', near: 6, far: 28}), sheets: 0},
      keys: s.keys,
      extras: s.garden ? [gardenExtra()] : undefined,
    };
  const night = s.kind === 'night';
  const day = s.kind === 'day';
  return {
    type: 'suburb',
    params: suburb(!night, night ? [] : DAY_CARS(o)) as unknown as Record<string, unknown>,
    ambient: s.ambient ?? (night ? '#1e1012' : day ? '#8a9096' : '#161816'),
    lights: s.lights,
    fog: {...(s.fog ?? (night ? {color: '#170a0c', near: 7, far: 50} : day ? {color: '#b8c8d4', near: 24, far: 88} : {color: '#0a0c0a', near: 5, far: 30})), sheets: 0},
    keys: s.keys,
    extras: [
      {type: 'sanctuary', offset: [0, 0, 0], params: sanctuary(s, o) as unknown as Record<string, unknown>},
      {type: 'sky', offset: [0, 0, 0], params: (night ? skyNight : skyDay) as unknown as Record<string, unknown>},
    ],
  };
};

const seg = (s: Seg): SceneSpec => {
  const o = s.src ?? s.start;
  return {
    id: `TB-${s.id}`,
    title: `The Bunker — ${s.id}`,
    fps: FPS,
    durationInFrames: s.end - s.start,
    environment: envFor(s),
    characters: s.cast.map((c) => shiftInst(c, o)),
    camera: {handheld: s.handheld ?? 0.004, shots: s.shots},
    dialogue: s.kind === 'black' ? [] : CAPTIONS.map((c) => ({...c, start: c.start - s.start, end: c.end - s.start})).filter((c) => c.end > 0 && c.start < s.end - s.start),
    look: {fadeIn: 0, fadeOut: 0, captions: 'pixel'},
  };
};

const cam = (position: Vec3, lookAt: Vec3, fov: number) => ({position, lookAt, fov});
type Cam = ReturnType<typeof cam>;
const move = (start: number, end: number, from: Cam, to: Cam, ease: 'linear' | 'easeOut' | 'easeInOut' = 'linear'): CameraShot => ({type: 'move', start, end, from, to, ease});
const hold1 = (n: number, c: Cam): CameraShot => ({type: 'fixed', start: 0, end: n, ...c});
/** A camera that rides alongside a walker: offset (dx, y, dz) from the walker, looking at the walker + look offset. */
const ride = (s0: number, s1: number, pos: (t: number) => Vec2, off: Vec3, look: Vec3, fov: number, fov1 = fov): CameraShot => {
  const a = pos(s0);
  const b = pos(s1);
  return move(0, s1 - s0, cam([a[0] + off[0], off[1], a[1] + off[2]], [a[0] + look[0], look[1], a[1] + look[2]], fov), cam([b[0] + off[0], off[1], b[1] + off[2]], [b[0] + look[0], look[1], b[1] + look[2]], fov1));
};

// Room light sets.
const DORM_DAY = [L.tube('t1', at3(R.dorm, 0, 2.85, -4), 1.5, 8), L.tube('t2', at3(R.dorm, 0, 2.85, 0), 1.5, 8), L.tube('t3', at3(R.dorm, 0, 2.85, 4), 1.5, 8)];
const DORM_NIGHT = [L.steady('n1', at3(R.dorm, 0, 2.2, 2.4), 1.3, 6, '#5a6ab0'), L.steady('n2', at3(R.dorm, 0, 2.2, -3.6), 0.9, 6, '#3a4a8a'), L.steady('n3', at3(R.dorm, -2.4, 1.5, 1.6), 1.1, 3, '#7a8ac8')];
const CAF = [L.tube('c1', at3(R.caf, -3, 3.05, -2), 1.6, 8), L.tube('c2', at3(R.caf, 3, 3.05, -2), 1.6, 8), L.tube('c3', at3(R.caf, -3, 3.05, 3), 1.6, 8), L.tube('c4', at3(R.caf, 3, 3.05, 3), 1.6, 8)];
const GH = [L.steady('g1', at3(R.gh, -3.5, 2.3, 0), 1.3, 7, '#ff9ae6'), L.steady('g2', at3(R.gh, 3.5, 2.3, 0), 1.3, 7, '#ff9ae6'), L.steady('g3', at3(R.gh, 0, 2.3, 0), 1.2, 7, '#ffb0ec'), L.tube('g4', at3(R.gh, 0, 3.05, 5), 1.0, 8)];
const CLS = [L.tube('k1', at3(R.cls, -1.5, 2.85, 0), 1.5, 7), L.tube('k2', at3(R.cls, 1.5, 2.85, 0), 1.5, 7)];
const MED = (heart = true) => [L.tube('m1', at3(R.med, 0, 2.85, -1), 1.4, 6, '#e8eee0'), L.steady('m2', at3(R.med, -2.2, 1.3, -2.1), heart ? 0.6 : 0.3, 2.2, '#6aff9a'), L.steady('m3', at3(R.med, 1.2, 2.2, 1.6), 0.7, 5, '#c8d4c8')];
const WS = [L.tube('w1', at3(R.ws, -2, 3.25, -3), 1.5, 8), L.tube('w2', at3(R.ws, 2, 3.25, -3), 1.5, 8), L.tube('w3', at3(R.ws, 0, 3.25, 3), 1.4, 8)];
const WS_VENT = L.steady('wv', at3(R.ws, -2.6, 2.2, -1.2), 0.8, 3.5, '#d0dcd0');
const WS_AISLE = L.steady('wa', at3(R.ws, 2.8, 2.6, -1.6), 0.9, 3.2, '#c8d4c4');
const CRT_GLOW = L.steady('crt', [CRT[0] - 0.4, 1.2, CRT[2]], 0.8, 2.4, '#b8d0c8');
const SURV = [L.tube('s1', at3(R.surv, 0, 2.65, 1.5), 0.9, 6, '#c8d8e0'), L.steady('s2', at3(R.surv, 0, 1.3, -1.4), 1.1, 3, '#a8c8d0'), L.steady('s3', at3(R.surv, -1, 1.7, -1.2), 0.6, 3, '#90b0c0')];
const CORR = [L.tube('e1', [EX.x, 2.6, EX.z - 4], 1.2, 6), L.tube('e2', [EX.x, 2.6, EX.z - 10], 1.2, 6), L.tube('e3', [EX.x, 2.6, EX.z - 16], 1.0, 6)];
const NIGHT_L = (x = 8) => [L.beaconN(), L.redFlood(x), L.redFlood2(x - 18), L.moonN(), L.lampN()];
const DAY_L = () => [L.sun(), L.sky()];

const NIGHT = NIGHT_CAST();
const DAY = DAY_CAST();
const H = 0.0045; // handheld, emergencies
const WS_ROOMS: SanctuaryModule[] = ['workshop'];

const MOM = (t: number) => momAt(t);
const MD = (t: number) => momDayAt(t);

const SEGS: Seg[] = [
  // ================= S1: the evacuation (0..582)
  // The hook: walking with the crowd, red light, sirens; the camera backs up ahead of them.
  {id: '01', start: 0, end: 96, kind: 'night', show: ['shelter'], lights: [...NIGHT_L(12), L.faceN([MOM(48)[0] + 2.2, 1.6, 11.3])], cast: NIGHT, handheld: H,
    shots: [ride(0, 96, MOM, [3.0, 1.32, -0.9], [0, 1.05, 0.35], 44, 40)]},
  // His face; her hand over his ear.
  {id: '02', start: 96, end: 196, kind: 'night', show: ['shelter'], lights: [...NIGHT_L(16), L.faceN([MOM(150)[0] + 1.5, 1.5, 13.2])], cast: NIGHT, handheld: H,
    shots: [ride(96, 196, MOM, [1.25, 1.2, GAP + 0.75], [0, 0.9, GAP], 38, 36)]},
  // "I remember the sirens." The beacon, the horns.
  {id: '03', start: 196, end: 246, kind: 'night', show: ['shelter'], lights: NIGHT_L(18), cast: NIGHT, handheld: H,
    shots: [move(0, 50, cam([SH.x - 13.5, 1.6, SH.z - 2.6], [SH.x - 9, 5.4, SH.z - 7.2], 42), cam([SH.x - 13.3, 1.6, SH.z - 2.8], [SH.x - 9, 5.6, SH.z - 7.2], 40))]},
  // "My mother grabbed my hand."
  {id: '04', start: 246, end: 292, kind: 'night', show: ['shelter'], lights: [...NIGHT_L(18), L.faceN([MOM(270)[0] + 1, 1.0, 12.3])], cast: NIGHT, handheld: H,
    shots: [ride(246, 292, MOM, [1.5, 0.92, 0.27], [0, 0.8, 0.27], 46)]},
  // "...followed hundreds of terrified people" — high and wide, the crowd pouring into the shelter.
  {id: '05', start: 292, end: 356, kind: 'night', show: ['shelter'], lights: NIGHT_L(14), cast: NIGHT, handheld: 0.003,
    shots: [move(0, 64, cam([6, 8.5, 4.5], [26, 0.5, 13], 52), cam([7.5, 8.2, 4.8], [27, 0.6, 13], 50))]},
  // "...into an underground shelter." From behind, through the portal.
  {id: '06', start: 356, end: 410, kind: 'night', show: ['shelter', 'tunnel'], lights: [L.beaconN(), L.redFlood(18), L.tunnelRed(36), L.tunnelRed(46), L.moonN()], cast: NIGHT, handheld: H,
    shots: [ride(356, 410, MOM, [-3.6, 1.45, 0.4], [3, 1.3, 0.2], 48)]},
  // Inside, they turn back. The doors begin to close on the red night.
  {id: '07', start: 410, end: 500, kind: 'night', show: ['shelter', 'tunnel'], lights: [L.tunnelRed(38), L.tunnelRed(46), L.beaconN(), L.redFlood(18), L.moonN(), L.faceN([34.5, 1.6, 12.3])], cast: NIGHT, handheld: 0.003,
    shots: [move(0, 90, cam([42.5, 1.55, 13.4], [MOM1[0] - 3, 1.25, 12.2], 50), cam([41.4, 1.5, 13.2], [MOM1[0] - 3, 1.25, 12.2], 46), 'easeOut')]},
  // "We never went home." Over the boy's shoulder: the last of the light, the slam.
  {id: '08', start: 500, end: 562, kind: 'night', show: ['shelter', 'tunnel'], lights: [L.tunnelRed(38), L.tunnelRed(46), L.beaconN(), L.redFlood(18), L.moonN(), L.faceN([34.5, 1.4, 12.8])], cast: NIGHT, handheld: 0.003,
    shots: [move(0, 62, cam([MOM1[0] + 1.9, 1.45, 12.72], [SH.x, 1.25, 12.3], 46), cam([MOM1[0] + 1.7, 1.44, 12.7], [SH.x, 1.25, 12.3], 42))]},
  {id: '08b', start: 562, end: 582, kind: 'black', lights: [], shots: [hold1(20, cam([0, 1.6, 0], [0, 1.6, -1], 40))], cast: []},

  // ================= S2: twenty years underground (582..1185)
  // "That was twenty years ago." The dormitory, morning.
  {id: '09', start: 582, end: 660, kind: 'bunker', show: ['dorm'], lights: DORM_DAY, cast: [...dormMorning()],
    shots: [move(0, 78, cam(at3(R.dorm, 0.4, 1.75, 6.4), at3(R.dorm, -0.2, 1.2, -6), 54), cam(at3(R.dorm, 0.3, 1.7, 5.4), at3(R.dorm, -0.2, 1.2, -6), 52))]},
  // "Everyone underground had an assigned job." Greenhouse.
  {id: '10', start: 660, end: 736, kind: 'bunker', show: ['greenhouse'], lights: GH, cast: greenhouse(), ambient: '#2e2a2e',
    shots: [move(0, 76, cam(at3(R.gh, 4.6, 2.5, 6.4), at3(R.gh, -1.2, 0.6, -3), 54), cam(at3(R.gh, 3.8, 2.4, 5.8), at3(R.gh, -1.4, 0.6, -3.2), 52))]},
  // "My mother worked in maintenance..."
  {id: '11', start: 736, end: 802, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_VENT], cast: [momWork, walterWork],
    shots: [move(0, 66, cam(at3(R.ws, -3.75, 1.58, 0.4), at3(R.ws, -3.3, 1.5, -2.0), 44), cam(at3(R.ws, -3.75, 1.58, 0.1), at3(R.ws, -3.3, 1.52, -2.0), 40))]},
  // "...alongside a man named Walter."
  {id: '12', start: 802, end: 868, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_VENT], cast: [momWork, walterWork],
    shots: [move(0, 66, cam(at3(R.ws, -1.5, 1.66, 1.1), at3(R.ws, -2.75, 1.45, -2.3), 50), cam(at3(R.ws, -1.6, 1.66, 0.9), at3(R.ws, -2.75, 1.45, -2.3), 47))]},
  // "Every morning, the speakers told us..." The cafeteria looks up.
  {id: '13', start: 868, end: 916, kind: 'bunker', show: ['cafeteria'], lights: CAF, cast: cafeteria(),
    shots: [move(0, 48, cam(at3(R.caf, 4.8, 2.3, 5.4), at3(R.caf, -1.5, 0.9, -1.5), 56), cam(at3(R.caf, 4.6, 2.2, 5.1), at3(R.caf, -1.6, 1.0, -1.6), 54))]},
  // "...the radiation outside would kill us." The classroom.
  {id: '14', start: 916, end: 975, kind: 'bunker', show: ['classroom'], lights: CLS, cast: classroom(),
    shots: [move(0, 59, cam(at3(R.cls, 2.6, 1.45, 3.4), at3(R.cls, -0.4, 1.3, -3.9), 52), cam(at3(R.cls, 2.3, 1.42, 2.9), at3(R.cls, -0.4, 1.35, -3.9), 48))]},
  // "Anyone who questioned the announcements disappeared." Night: an occupied bed.
  {id: '15', start: 975, end: 1084, kind: 'bunker', show: ['dorm'], sanc: {night: true}, lights: DORM_NIGHT, cast: [questioner], ambient: '#1a1e2c', fog: {color: '#04050a', near: 4, far: 18},
    shots: [move(0, 109, cam([BED3[0] + 2.0, 1.15, BED3[2] + 2.0], [BED3[0] - 0.1, 0.55, BED3[2]], 46), cam([BED3[0] + 1.8, 1.1, BED3[2] + 1.75], [BED3[0] - 0.1, 0.55, BED3[2]], 42))]},
  // "By breakfast, their beds were empty." Same frame, morning.
  {id: '16', start: 1084, end: 1185, kind: 'bunker', show: ['dorm'], sanc: {emptyBed: true}, lights: DORM_DAY, cast: dormMorning(),
    shots: [move(0, 101, cam([BED3[0] + 2.0, 1.15, BED3[2] + 2.0], [BED3[0] - 0.1, 0.55, BED3[2]], 46), cam([BED3[0] + 1.8, 1.1, BED3[2] + 1.75], [BED3[0] - 0.1, 0.55, BED3[2]], 42))]},

  // ================= S3: his mother (1185..1455)
  {id: '17', start: 1185, end: 1262, kind: 'bunker', show: ['medical'], lights: MED(), cast: [momOld, heroMed],
    shots: [move(0, 77, cam(at3(R.med, 1.9, 1.7, 2.2), at3(R.med, -0.7, 0.85, -1.0), 50), cam(at3(R.med, 1.7, 1.65, 1.9), at3(R.med, -0.7, 0.85, -1.0), 47))]},
  // "Before she died, she asked me to describe what the sky looked like." Her face, over his shoulder.
  {id: '18', start: 1262, end: 1376, kind: 'bunker', show: ['medical'], lights: [...MED(), L.steady('mf', at3(R.med, -0.6, 1.8, -0.2), 0.6, 2.5, '#c8d0c4')], cast: [momOld, heroMed],
    shots: [move(0, 114, cam(at3(R.med, 0.2, 1.78, 0.55), at3(R.med, -1.3, 0.88, -1.2), 40), cam(at3(R.med, 0.12, 1.75, 0.42), at3(R.med, -1.3, 0.88, -1.2), 36))]},
  // "I couldn't remember." His face.
  {id: '19', start: 1376, end: 1456, kind: 'bunker', show: ['medical'], lights: [...MED(), L.steady('mh', at3(R.med, -0.9, 1.6, -0.4), 0.7, 2.6, '#c8d0c4')], cast: [momOld, heroMed],
    shots: [move(0, 80, cam(at3(R.med, -1.15, 1.28, -0.55), at3(R.med, -0.28, 1.2, 0.05), 40), cam(at3(R.med, -1.05, 1.27, -0.5), at3(R.med, -0.28, 1.2, 0.05), 36))]},
  // "I was assigned to take her place in maintenance."
  {id: '20', start: 1456, end: 1552, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_VENT], cast: [heroWork, walterWork2],
    shots: [move(0, 96, cam(at3(R.ws, 1.2, 1.7, 1.8), at3(R.ws, 0.2, 1.3, -4.0), 54), cam(at3(R.ws, 1.0, 1.7, 1.6), at3(R.ws, -2.4, 1.3, -2.4), 54))]},

  // ================= S4: birdsong (1552..1875)
  {id: '21', start: 1552, end: 1640, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_VENT], cast: [heroWork, walterWork2],
    shots: [move(0, 88, cam(at3(R.ws, -3.25, 1.62, 0.2), [VENT[0] + 0.5, 1.55, VENT[2] - 0.4], 42), cam(at3(R.ws, -3.3, 1.62, -0.1), [VENT[0] + 0.5, 1.56, VENT[2] - 0.4], 40))]},
  // "I heard birds singing." He stops.
  {id: '22', start: 1640, end: 1700, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_VENT], cast: [heroWork, walterWork2],
    shots: [move(0, 60, cam([AT_VENT[0] + 0.85, 1.68, AT_VENT[1] + 1.1], [AT_VENT[0] - 0.1, 1.64, AT_VENT[1]], 40), cam([AT_VENT[0] + 0.78, 1.68, AT_VENT[1] + 1.0], [AT_VENT[0] - 0.1, 1.65, AT_VENT[1]], 36))]},
  // His ear to the grille.
  {id: '23', start: 1700, end: 1730, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_VENT], cast: [heroWork, walterWork2],
    shots: [move(0, 30, cam([VENT[0] + 0.5, 1.66, VENT[2] + 1.0], [VENT[0] + 0.2, 1.6, VENT[2] + 0.05], 40), cam([VENT[0] + 0.48, 1.66, VENT[2] + 0.92], [VENT[0] + 0.2, 1.6, VENT[2] + 0.05], 38))]},
  // Walter looks up at the camera.
  {id: '24', start: 1730, end: 1760, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_VENT], cast: [heroWork, walterWork2],
    shots: [move(0, 30, cam(at3(R.ws, -1.0, 1.4, -2.9), [BENCH_WALTER[0], 1.62, BENCH_WALTER[1]], 42), cam(at3(R.ws, -0.9, 1.4, -2.95), [BENCH_WALTER[0] - 0.1, 1.62, BENCH_WALTER[1]], 40))]},
  // Insert: the wall camera, red light blinking.
  {id: '24b', start: 1760, end: 1776, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_VENT], cast: [heroWork, walterWork2],
    shots: [hold1(16, cam(at3(R.ws, -3.75, 2.55, 1.75), CAM_WS, 30))]},
  // "Get away from that vent." Over the hero's shoulder to Walter.
  {id: '25', start: 1776, end: 1810, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_VENT], cast: [heroWork, walterWork2],
    shots: [move(0, 34, cam([AT_VENT[0] - 0.55, 1.68, AT_VENT[1] - 0.45], [WALTER_STOP[0], 1.56, WALTER_STOP[1]], 44), cam([AT_VENT[0] - 0.5, 1.68, AT_VENT[1] - 0.4], [WALTER_STOP[0], 1.56, WALTER_STOP[1]], 42))]},
  // "How are there birds outside?"
  {id: '26', start: 1810, end: 1875, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_VENT], cast: [heroWork, walterWork2],
    shots: [move(0, 65, cam([WALTER_STOP[0] + 0.25, 1.66, WALTER_STOP[1] + 0.75], [AT_VENT[0] - 0.2, 1.62, AT_VENT[1] + 0.1], 40), cam([WALTER_STOP[0] + 0.22, 1.66, WALTER_STOP[1] + 0.68], [AT_VENT[0] - 0.2, 1.63, AT_VENT[1] + 0.1], 37))]},

  // ================= S5: the confession, between the shelves (1875..3015)
  {id: '27', start: 1875, end: 1992, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_AISLE], cast: [walterAisle, heroAisle], ambient: '#222622',
    shots: [move(0, 117, cam([AISLE_H[0] + 0.32, 1.72, AISLE_H[1] + 0.9], WALTER_FACE, 42), cam([AISLE_H[0] + 0.3, 1.72, AISLE_H[1] + 0.75], WALTER_FACE, 38))]},
  {id: '28', start: 1992, end: 2040, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_AISLE], cast: [walterAisle, heroAisle], ambient: '#222622',
    shots: [move(0, 48, cam([AISLE_W[0] - 0.3, 1.66, AISLE_W[1] - 0.95], HERO_FACE, 42), cam([AISLE_W[0] - 0.28, 1.66, AISLE_W[1] - 0.85], HERO_FACE, 39))]},
  {id: '29', start: 2040, end: 2090, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_AISLE], cast: [walterAisle, heroAisle], ambient: '#222622',
    shots: [move(0, 50, cam([AISLE_H[0] + 0.3, 1.72, AISLE_H[1] + 0.72], WALTER_FACE, 38), cam([AISLE_H[0] + 0.28, 1.72, AISLE_H[1] + 0.62], WALTER_FACE, 35))]},
  // Six years ago.
  {id: '30', start: 2090, end: 2172, kind: 'bunker', show: WS_ROOMS, sanc: {monitorOpen: true, monitorFeed: GARDEN_FEED, monitorStatic: [[-100, CONNECT]]}, garden: true, lights: [...WS, CRT_GLOW], cast: [momCRT, walterCRT, gardener], ambient: '#24282a',
    shots: [move(0, 82, cam([CRT[0] - 0.3, 1.65, CRT[2] + 2.6], [CRT[0] - 0.55, 1.3, CRT[2] - 0.1], 46), cam([CRT[0] - 0.35, 1.65, CRT[2] + 2.3], [CRT[0] - 0.55, 1.3, CRT[2] - 0.1], 43))]},
  // "We accidentally connected to an outside camera."
  {id: '31', start: 2172, end: 2272, kind: 'bunker', show: WS_ROOMS, sanc: {monitorOpen: true, monitorFeed: GARDEN_FEED, monitorStatic: [[-100, CONNECT]]}, garden: true, lights: [...WS, CRT_GLOW], cast: [momCRT, walterCRT, gardener], ambient: '#24282a',
    shots: [move(0, 100, cam([CRT[0] - 1.35, 1.38, CRT[2] - 0.05], [CRT[0], 1.14, CRT[2]], 42), cam([CRT[0] - 1.1, 1.36, CRT[2] - 0.03], [CRT[0], 1.13, CRT[2]], 38))]},
  // "What did you see?"
  {id: '32', start: 2272, end: 2312, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_AISLE], cast: [walterAisle, heroAisle], ambient: '#222622',
    shots: [move(0, 40, cam([AISLE_W[0] - 0.28, 1.66, AISLE_W[1] - 0.85], HERO_FACE, 39), cam([AISLE_W[0] - 0.27, 1.66, AISLE_W[1] - 0.8], HERO_FACE, 37))]},
  // "A woman watering her garden." The screen.
  {id: '33', start: 2312, end: 2422, kind: 'bunker', show: WS_ROOMS, sanc: {monitorOpen: true, monitorFeed: GARDEN_FEED}, garden: true, lights: [...WS, CRT_GLOW], cast: [momCRT, walterCRT, gardener], ambient: '#24282a', handheld: 0.002,
    shots: [move(0, 110, cam([CRT[0] - 0.75, 1.15, CRT[2]], [CRT[0], 1.13, CRT[2]], 40), cam([CRT[0] - 0.6, 1.14, CRT[2]], [CRT[0], 1.13, CRT[2]], 38))]},
  // "Why didn't you tell anyone?"
  {id: '34', start: 2422, end: 2496, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_AISLE], cast: [walterAisle, heroAisle], ambient: '#222622',
    shots: [move(0, 74, cam([AISLE_W[0] - 0.27, 1.66, AISLE_W[1] - 0.8], HERO_FACE, 36), cam([AISLE_W[0] - 0.25, 1.66, AISLE_W[1] - 0.7], HERO_FACE, 33))]},
  // "Your mother wanted to. I convinced her to stay quiet."
  {id: '35', start: 2496, end: 2626, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_AISLE], cast: [walterAisle, heroAisle], ambient: '#222622',
    shots: [move(0, 130, cam([AISLE_H[0] + 0.3, 1.66, AISLE_H[1] + 0.68], WALTER_FACE, 38), cam([AISLE_H[0] + 0.26, 1.62, AISLE_H[1] + 0.5], WALTER_FACE, 34))]},
  // "She spent the rest of her life down here because I was afraid."
  {id: '36', start: 2626, end: 2780, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_AISLE], cast: [walterAisle, heroAisle], ambient: '#222622',
    shots: [move(0, 154, cam([AISLE_H[0] + 0.3, 1.66, AISLE_H[1] + 0.45], WALTER_FACE, 36), cam([AISLE_H[0] + 0.27, 1.64, AISLE_H[1] + 0.3], WALTER_FACE, 32))]},
  // His reaction.
  {id: '37', start: 2780, end: 2832, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_AISLE], cast: [walterAisle, heroAisle], ambient: '#222622',
    shots: [move(0, 52, cam([AISLE_W[0] - 0.25, 1.66, AISLE_W[1] - 0.7], HERO_FACE, 34), cam([AISLE_W[0] - 0.24, 1.66, AISLE_W[1] - 0.66], HERO_FACE, 32))]},
  // "I'm not letting that happen to you." The key comes out.
  {id: '38', start: 2832, end: 2906, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_AISLE], cast: [walterAisle, heroAisle], ambient: '#222622',
    shots: [move(0, 74, cam([AISLE_H[0] + 0.32, 1.6, AISLE_H[1] + 0.75], [AISLE_W[0], 1.35, AISLE_W[1]], 44), cam([AISLE_H[0] + 0.3, 1.6, AISLE_H[1] + 0.65], [AISLE_W[0], 1.4, AISLE_W[1]], 40))]},
  // "Take the key." The trembling hand.
  {id: '39', start: 2906, end: 2962, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_AISLE, L.steady('key', [KEY_GIVE[0] - 0.3, 1.6, KEY_GIVE[2] + 0.4], 1.2, 2.2, '#e8e0c8')], cast: [walterAisle, heroAisle], ambient: '#222622',
    shots: [move(0, 56, cam([AISLE_W[0] - 0.42, 1.42, KEY_GIVE[2] + 0.55], [KEY_GIVE[0], 1.2, KEY_GIVE[2] - 0.25], 44), cam([AISLE_W[0] - 0.38, 1.4, KEY_GIVE[2] + 0.48], [KEY_GIVE[0], 1.2, KEY_GIVE[2] - 0.25], 40))]},
  // He takes it.
  {id: '40', start: 2962, end: 3015, kind: 'bunker', show: WS_ROOMS, lights: [...WS, WS_AISLE], cast: [walterAisle, heroAisle], ambient: '#222622',
    shots: [move(0, 53, cam([AISLE_W[0] - 0.3, 1.5, AISLE_W[1] - 0.9], [AISLE_H[0], 1.35, AISLE_H[1] - 0.1], 46), cam([AISLE_W[0] - 0.28, 1.52, AISLE_W[1] - 0.82], [AISLE_H[0], 1.4, AISLE_H[1] - 0.1], 44))]},

  // ================= S6: the exit (3015..3580)
  {id: '41', start: 3015, end: 3080, kind: 'corridor', show: ['exit', 'field', 'fence'], lights: CORR, cast: [heroCorr],
    shots: [move(0, 65, cam([EX.x - 0.6, 1.75, EX.z - 16.5], [EX.x, 1.3, EX.z], 46), cam([EX.x - 0.55, 1.72, EX.z - 8.5], [EX.x, 1.3, EX.z], 44), 'easeOut')]},
  // The key in the lock.
  {id: '42', start: 3080, end: DOOR_OPEN + 4, kind: 'corridor', show: ['exit', 'field', 'fence'], lights: [...CORR, L.steady('lk', [EX.x + 0.6, 1.7, EX.z - 1.6], 1.6, 3.2, '#e0ead8')], cast: [heroCorr], ambient: '#262a26',
    shots: [move(0, DOOR_OPEN + 4 - 3080, cam([EX.x + 0.85, 1.55, EX.z - 2.5], [EX.x + 0.25, 1.15, EX.z - 0.1], 50), cam([EX.x + 0.8, 1.52, EX.z - 2.3], [EX.x + 0.3, 1.12, EX.z - 0.1], 46))]},
  // The door swings open; the light swallows everything.
  {id: '43', start: DOOR_OPEN + 4, end: 3180, kind: 'corridor', show: ['exit', 'field', 'fence'], lights: CORR, cast: [heroCorr, ...KIDS()],
    keys: [{at: 0, ambient: '#161816', fog: '#0a0c0a'}, {at: 10, ambient: '#3a3c3a', fog: '#6a6e6a'}, {at: 26, ambient: '#ffffff', fog: '#ffffff'}, {at: 76, ambient: '#ffffff', fog: '#ffffff'}],
    shots: [move(0, 3180 - DOOR_OPEN - 4, cam([EX.x - 0.4, 1.7, EX.z - 4.6], [EX.x + 0.1, 1.5, EX.z + 6], 50), cam([EX.x - 0.3, 1.7, EX.z - 3.4], [EX.x + 0.1, 1.5, EX.z + 6], 48), 'easeOut')]},
  // "The sunlight hurt my eyes." Outside, the exposure settles.
  {id: '44', start: 3180, end: 3246, kind: 'day', show: ['exit', 'field', 'fence'], lights: DAY_L(), cast: [heroField, ...KIDS()],
    keys: [{at: 0, ambient: '#ffffff', fog: '#ffffff'}, {at: 40, ambient: '#c8ccd0', fog: '#d8e0e4'}, {at: 66, ambient: '#8a9096', fog: '#b8c8d4'}],
    shots: [move(0, 66, cam([EX.x + 1.3, 1.62, EX.z + 4.0], [EX.x + 0.2, 1.62, EX.z + 2.2], 40), cam([EX.x + 1.2, 1.63, EX.z + 3.8], [EX.x + 0.2, 1.63, EX.z + 2.2], 36))]},
  // "There were trees." The wind in them.
  {id: '45', start: 3246, end: 3292, kind: 'day', show: ['field', 'fence', 'exit'], lights: DAY_L(), cast: [heroField, ...KIDS()],
    shots: [move(0, 46, cam([-6.0, 1.6, -27], [-6.8, 4.6, -10], 50), cam([-6.0, 1.6, -26.2], [-6.9, 4.8, -10], 48))]},
  // "Cars." Between the houses, the street.
  {id: '46', start: 3292, end: 3336, kind: 'day', show: ['field', 'fence'], lights: DAY_L(), cast: [heroField, ...KIDS()],
    shots: [move(0, 44, cam([8.4, 1.6, -26], [8.6, 1.0, 12], 34), cam([8.4, 1.6, -25.4], [8.6, 1.0, 12], 33))]},
  // "Houses. Children playing."
  {id: '47', start: 3336, end: 3410, kind: 'day', show: ['field', 'fence'], lights: DAY_L(), cast: [heroField, ...KIDS()],
    shots: [move(0, 74, cam([-1.6, 1.5, -21.5], [-1.2, 1.0, -11.6], 40), cam([-1.7, 1.5, -21.0], [-1.2, 1.0, -11.6], 36))]},
  // He kneels and touches the grass.
  {id: '48', start: 3410, end: 3446, kind: 'day', show: ['field', 'fence', 'exit'], lights: DAY_L(), cast: [heroField, ...KIDS()],
    shots: [move(0, 36, cam([FIELD_STAND[0] + 3.0, 1.05, FIELD_STAND[1] + 1.4], [FIELD_STAND[0] + 0.1, 0.55, FIELD_STAND[1] + 0.3], 40), cam([FIELD_STAND[0] + 2.8, 1.0, FIELD_STAND[1] + 1.3], [FIELD_STAND[0] + 0.1, 0.52, FIELD_STAND[1] + 0.3], 38))]},
  // "The world hadn't ended. Only ours had." Wide: a man kneeling in a field, the town beyond.
  {id: '49', start: 3446, end: 3580, kind: 'day', show: ['field', 'fence', 'exit'], lights: DAY_L(), cast: [heroField, ...KIDS()], handheld: 0.002,
    shots: [move(0, 134, cam([FIELD_STAND[0] - 1.4, 1.5, FIELD_STAND[1] - 3.2], [FIELD_STAND[0] + 0.8, 1.0, FIELD_STAND[1] + 10], 48), cam([FIELD_STAND[0] - 1.6, 2.6, FIELD_STAND[1] - 4.2], [FIELD_STAND[0] + 0.8, 0.8, FIELD_STAND[1] + 10], 50), 'easeInOut')]},

  // ================= S7: the fence (3580..4110)
  {id: '50', start: 3580, end: 3700, kind: 'day', show: ['field', 'fence'], lights: DAY_L(), cast: [heroFence],
    shots: [move(0, 120, cam([GATE_IN[0] - 6, 1.7, GATE_IN[1] - 6.5], [GATE_IN[0] - 0.5, 1.3, GATE_IN[1] - 3], 50), cam([GATE_IN[0] - 4.5, 1.7, GATE_IN[1] - 2.0], [GATE_OUT[0], 1.4, GATE_OUT[1]], 48), 'easeInOut')]},
  // He turns back. The sign.
  {id: '51', start: 3700, end: 3770, kind: 'day', show: ['field', 'fence'], lights: DAY_L(), cast: [heroFence],
    shots: [move(0, 70, cam([SIGN[0] + 0.5, 1.75, FN.z + 8.5], [SIGN[0] + 0.5, 1.5, SIGN[2]], 42), cam([SIGN[0] + 0.3, 1.72, FN.z + 7.2], [SIGN[0] + 0.2, 1.55, SIGN[2]], 38), 'easeOut')]},
  // His face: disbelief.
  {id: '52', start: 3770, end: 3850, kind: 'day', show: ['field', 'fence'], lights: DAY_L(), cast: [heroFence],
    shots: [move(0, 80, cam([READ[0] - 0.55, 1.68, READ[1] - 1.0], [READ[0], 1.66, READ[1]], 40), cam([READ[0] - 0.5, 1.68, READ[1] - 0.88], [READ[0], 1.66, READ[1]], 36))]},
  // High and wide: the fence, the field, the hidden exit. The town is right there.
  {id: '53', start: 3850, end: 3970, kind: 'day', show: ['field', 'fence', 'exit'], lights: DAY_L(), cast: [heroFence],
    shots: [move(0, 120, cam([12, 9, -6], [-4, 0.5, -30], 54), cam([11, 11, -4], [-4, 0.5, -30], 54), 'easeInOut')]},
  // The surveillance room. "Subject has discovered the surface."
  {id: '54', start: 3970, end: 4036, kind: 'bunker', show: ['surveillance', 'fence', 'field'], sanc: {feeds: [FENCE_FEED]}, lights: SURV, cast: [scientist, heroFence], ambient: '#1a1e20',
    shots: [move(0, 66, cam(at3(R.surv, 0.95, 1.6, -0.35), at3(R.surv, 0, 1.15, -1.95), 36), cam(at3(R.surv, 0.85, 1.58, -0.55), at3(R.surv, 0, 1.15, -1.95), 32))]},
  // "Begin phase two."
  {id: '55', start: 4036, end: 4110, kind: 'bunker', show: ['surveillance', 'fence', 'field'], sanc: {feeds: [FENCE_FEED]}, lights: SURV, cast: [scientist, heroFence], ambient: '#1a1e20',
    shots: [move(0, 74, cam(at3(R.surv, -0.45, 1.5, -1.95), [SCI[0], 1.66, SCI[1]], 40), cam(at3(R.surv, -0.4, 1.5, -1.85), [SCI[0], 1.66, SCI[1]], 36))]},

  // ================= S8: the sirens (4110..5160)
  {id: '56', start: 4110, end: 4162, kind: 'day', show: ['shelter'], lights: [...DAY_L(), L.beaconD()], cast: DAY, handheld: 0.003,
    shots: [move(0, 52, cam([5.2, 1.65, 6.4], [7.5, 1.7, 8.0], 44), cam([5.3, 1.65, 6.3], [7.5, 2.1, 8.0], 44))]},
  // "A nuclear attack has been detected." The horns.
  {id: '57', start: 4162, end: 4222, kind: 'day', show: ['shelter'], lights: [...DAY_L(), L.beaconD()], cast: DAY, handheld: 0.003,
    shots: [move(0, 60, cam([SH.x - 11.5, 1.5, SH.z - 4.4], [SH.x - 9, 5.8, SH.z - 7.2], 40), cam([SH.x - 11.6, 1.5, SH.z - 4.6], [SH.x - 9, 5.8, SH.z - 7.2], 36))]},
  // "Proceed immediately to your designated underground shelters." The street empties toward the shelter.
  {id: '58', start: 4222, end: 4332, kind: 'day', show: ['shelter'], lights: [...DAY_L(), L.beaconD()], cast: DAY, handheld: H,
    shots: [move(0, 110, cam([-6, 2.8, 17.4], [12, 0.8, 11.5], 54), cam([-4.5, 2.6, 17.2], [14, 0.8, 11.5], 52))]},
  // "Do not approach anyone claiming the threat is false." His face.
  {id: '59', start: 4332, end: 4420, kind: 'day', show: ['shelter'], lights: [...DAY_L(), L.beaconD()], cast: DAY, handheld: H,
    shots: [move(0, 88, cam([13.6, 1.7, 13.2], [7.8, 1.6, 8.3], 42), cam([13.8, 1.7, 13.4], [10.5, 1.5, 9.6], 46))]},
  // "There is no war!"
  {id: '60', start: 4420, end: 4500, kind: 'day', show: ['shelter'], lights: [...DAY_L(), L.beaconD()], cast: DAY, handheld: 0.007,
    shots: [move(0, 80, cam([14.2, 1.55, 14.2], [16.6, 1.6, 11.2], 46), cam([14.8, 1.55, 14.4], [SHOUT1[0], 1.62, SHOUT1[1]], 40))]},
  // "Please! Don't go down there!" At the shelter, in front of everyone.
  {id: '61', start: 4500, end: 4610, kind: 'day', show: ['shelter'], lights: [...DAY_L(), L.beaconD()], cast: DAY, handheld: 0.007,
    shots: [move(0, 110, cam([HERO_SPOT[0] - 1.2, 1.6, HERO_SPOT[1] + 3.4], [HERO_SPOT[0] + 0.4, 1.62, HERO_SPOT[1]], 44), cam([HERO_SPOT[0] - 0.9, 1.6, HERO_SPOT[1] + 2.6], [HERO_SPOT[0] + 0.2, 1.64, HERO_SPOT[1]], 38))]},
  // "Nobody listened." From the shelter mouth: the crowd streams past him.
  {id: '62', start: 4610, end: 4660, kind: 'day', show: ['shelter'], lights: [...DAY_L(), L.beaconD()], cast: DAY, handheld: 0.003,
    shots: [move(0, 50, cam([SH.x - 1.6, 3.8, SH.z + 3.2], [HERO_SPOT[0] - 1.2, 0.8, 10.4], 58), cam([SH.x - 1.7, 3.7, SH.z + 3.1], [HERO_SPOT[0] - 1.2, 0.8, 10.4], 56))]},
  // "I watched a mother grab her little boy's hand." The opening, in daylight.
  {id: '63', start: 4660, end: 4744, kind: 'day', show: ['shelter'], lights: [...DAY_L(), L.beaconD()], cast: DAY, handheld: H,
    shots: [ride(4660, 4744, MD, [3.0, 1.32, -0.9], [0, 1.05, 0.35], 44, 40)]},
  // "She covered his ears as they walked past me."
  {id: '64', start: 4744, end: 4832, kind: 'day', show: ['shelter'], lights: [...DAY_L(), L.beaconD()], cast: DAY, handheld: H,
    shots: [ride(4744, 4832, MD, [1.25, 1.2, GAP + 0.75], [0, 0.9, GAP], 38, 36)]},
  // "And suddenly, I remembered something."
  {id: '65', start: 4832, end: 4908, kind: 'day', show: ['shelter'], lights: [...DAY_L(), L.beaconD()], cast: DAY, handheld: 0.003,
    shots: [move(0, 76, cam([HERO_SPOT[0] + 1.1, 1.66, HERO_SPOT[1] - 1.1], [HERO_SPOT[0], 1.66, HERO_SPOT[1]], 40), cam([HERO_SPOT[0] + 0.95, 1.66, HERO_SPOT[1] - 0.92], [HERO_SPOT[0], 1.67, HERO_SPOT[1]], 34))]},
  // "Twenty years ago, there had been a man outside our bunker." The night, from a new angle.
  {id: '66', start: 4908, end: 5040, kind: 'night', src: 60, show: ['shelter'], lights: [...NIGHT_L(16), L.faceN([OUTSIDER[0] + 1.6, 2.0, OUTSIDER[1] + 1.6])], cast: NIGHT, handheld: H,
    shots: [move(0, 132, cam([OUTSIDER[0] - 2.6, 1.72, 13.3], [OUTSIDER[0], 1.5, OUTSIDER[1]], 50), cam([OUTSIDER[0] - 2.1, 1.72, 13.2], [OUTSIDER[0], 1.55, OUTSIDER[1]], 44), 'easeInOut')]},
  // "Screaming the exact same thing." His face then — his face now.
  {id: '67', start: 5040, end: 5100, kind: 'night', src: 200, show: ['shelter'], lights: [...NIGHT_L(16), L.faceN([OUTSIDER[0] + 1.2, 1.9, OUTSIDER[1] + 1.4])], cast: NIGHT, handheld: H,
    shots: [move(0, 60, cam([OUTSIDER[0] - 0.8, 1.68, OUTSIDER[1] + 1.1], [OUTSIDER[0], 1.68, OUTSIDER[1]], 40), cam([OUTSIDER[0] - 0.7, 1.68, OUTSIDER[1] + 0.95], [OUTSIDER[0], 1.69, OUTSIDER[1]], 36))]},
  // The doors close in front of him.
  {id: '68', start: 5100, end: BLACK, kind: 'day', show: ['shelter', 'tunnel'], lights: [...DAY_L(), L.beaconD(), L.tunnelRed(38)], cast: DAY, handheld: 0.003,
    shots: [move(0, BLACK - 5100, cam([HERO_SPOT[0] - 4.5, 1.7, HERO_SPOT[1] - 1.4], [SH.x, 1.8, SH.z - 0.5], 46), cam([HERO_SPOT[0] - 4.2, 1.7, HERO_SPOT[1] - 1.3], [SH.x, 1.8, SH.z - 0.5], 44))]},
  {id: '69', start: BLACK, end: END, kind: 'black', lights: [], shots: [hold1(END - BLACK, cam([0, 1.6, 0], [0, 1.6, -1], 40))], cast: []},
];

export const theBunkerScenes: SceneSpec[] = SEGS.map(seg);

// ---------------------------------------------------------------- sound (episode frames)

const LOOPED = new Set(['vent-hum', 'fluorescent-buzz', 'ambience-drone', 'heartbeat', 'light-buzz', 'room-tone', 'wind-low', 'crickets']);
const sfx = (src: string, start: number, volume = 1, duration?: number): SoundCue => ({src: `audio/${src}.wav`, start, volume, duration, ...(LOOPED.has(src) && duration ? {loop: true} : {})});
const fx = (id: string, start: number, volume = 1, duration?: number, loop = false): SoundCue => ({src: `audio/bunker/${id}.wav`, start, volume, duration, ...(loop ? {loop: true} : {})});
const steps = (a: number, b: number, n: number, vol: number, src = 'footstep-echo') => Array.from({length: n}, (_, i) => sfx(src, Math.round(a + ((i + 0.5) / n) * (b - a)), vol));
/** Bunker room tone for a stretch. */
const bunkerBed = (a: number, b: number, k = 1): SoundCue[] => [sfx('vent-hum', a, 0.22 * k, b - a), sfx('fluorescent-buzz', a, 0.1 * k, b - a), sfx('room-tone', a, 0.2 * k, b - a)];

const SLAM = 556;
const UNDER = 582;
const OUT = DOOR_OPEN + 4;

export const theBunker: EpisodeSpec = {
  id: 'TheBunker',
  title: '004: The Bunker',
  fps: FPS,
  scenes: theBunkerScenes,
  audio: {
    sfx: [
      ...VOICE.map((v) => fx(v.id, f(v.at), 1)),
      // ---- Night: sirens, crowd, the doors.
      fx('x-siren', 0, 0.62, 470, true),
      fx('x-siren', 470, 0.3, SLAM - 470, true),
      fx('x-crowd', 0, 0.55, 420, true),
      fx('x-crowd', 420, 0.36, SLAM - 420, true),
      fx('x-p05far', 212, 0.22),
      ...steps(400, 470, 8, 0.12),
      fx('x-blastdoor', 466, 0.95),
      sfx('bang-muffled', SLAM, 0.8),
      sfx('sting-low', SLAM, 0.35),
      // ---- Underground.
      ...bunkerBed(UNDER, 975),
      sfx('ambience-drone', UNDER, 0.16, 975 - UNDER),
      fx('x-tools', 740, 0.45),
      sfx('chair-creak', 880, 0.15),
      sfx('ambience-drone', 975, 0.3, 1084 - 975),
      sfx('vent-hum', 975, 0.16, 1084 - 975),
      ...bunkerBed(1084, 1185),
      sfx('heartbeat', 1185, 0.12, 1456 - 1185),
      ...bunkerBed(1185, 1456, 0.7),
      // Workshop: repair, then the machinery fades for the birds.
      ...bunkerBed(1456, BIRDS - 20),
      sfx('vent-hum', BIRDS - 20, 0.1, 1875 - BIRDS + 20),
      sfx('room-tone', BIRDS - 20, 0.16, 1875 - BIRDS + 20),
      ...steps(1488, 1548, 5, 0.18),
      fx('x-tools', 1556, 0.5),
      fx('x-birds', BIRDS, 0.4),
      fx('x-birds', BIRDS + 175, 0.26),
      ...steps(1748, 1790, 4, 0.14),
      // The aisle: quieter still.
      ...bunkerBed(1875, 2090, 0.75),
      sfx('ambience-drone', 2090, 0.14, 2272 - 2090),
      ...bunkerBed(2090, 2422, 0.7),
      sfx('crt-static', 2090, 0.18, CONNECT - 2090),
      sfx('static-hit', CONNECT - 2, 0.3),
      fx('x-birds', CONNECT + 10, 0.14),
      ...bunkerBed(2422, 3015, 0.75),
      sfx('ambience-drone', 2626, 0.14, 3015 - 2626),
      fx('x-keylock', KEY_SWAP - 8, 0.4, 30),
      // ---- The exit.
      ...bunkerBed(3015, OUT, 0.9),
      ...steps(3015, 3090, 7, 0.2),
      fx('x-keylock', DOOR_OPEN - 22, 0.75),
      fx('x-hatch', DOOR_OPEN - 2, 0.75),
      sfx('riser', DOOR_OPEN - 20, 0.16, 70),
      // ---- Outside: wind, birds, distant kids and cars.
      fx('x-outdoor', OUT + 10, 0.7, SIREN - OUT - 10, true),
      fx('x-birds', OUT + 30, 0.32),
      fx('x-birds', 3400, 0.26),
      sfx('wind-low', OUT, 0.18, 3970 - OUT),
      // Surveillance room hum.
      sfx('light-buzz', 3970, 0.12, 140),
      sfx('crt-static', 3970, 0.07, 140),
      sfx('ambience-drone', 3970, 0.2, 140),
      // ---- Sirens in town.
      fx('x-siren', SIREN, 0.62, 5060 - SIREN, true),
      fx('x-siren', 5060, 0.42, BLACK - 5060, true),
      fx('x-crowd', 4180, 0.5, BLACK - 4180, true),
      sfx('wind-low', SIREN, 0.12, BLACK - SIREN),
      ...steps(4335, 4440, 10, 0.2, 'footstep'),
      ...steps(4494, 4534, 4, 0.2, 'footstep'),
      // The night, remembered: a far-off voice under the siren.
      fx('x-siren', 4908, 0.32, 5100 - 4908, true),
      fx('x-crowd', 4908, 0.3, 5100 - 4908, true),
      fx('x-p05far', 5034, 0.55),
      sfx('heartbeat', 4832, 0.2, BLACK - 4832),
      fx('x-blastdoor', 5056, 0.9),
      sfx('bang-muffled', 5150, 0.85),
      sfx('sting-low', 5152, 0.4),
    ],
  },
};
