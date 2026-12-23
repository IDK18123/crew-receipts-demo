import {COAST, type CoastModule, type CoastParams} from '../engine/environments/Coast';
import type {SkyParams} from '../engine/environments/Sky';
import type {CameraShot, CharacterAction, CharacterInstance, DialogueLine, EnvironmentSpec, EpisodeSpec, LightSpec, SceneSpec, SoundCue, Vec2, Vec3} from '../engine/types';
import {TIMING} from './lighthouse-timing';

/**
 * LOSTPOLYGON 005: THE LIGHTHOUSE (about 147 s).
 *
 * One world (environment 'coast'): the lighthouse on its headland, the
 * keeper's cottage against the east side of the tower, the generator room
 * against the west side, the entrance door facing south, the fishing town
 * across the bay. Everything is written in EPISODE frames (30 fps) and sliced
 * into shots; each shot is its own SceneSpec with up to six lights.
 *
 * Voices: ElevenLabs clips (public/audio/lighthouse), two takes each, the
 * better one chosen and measured (lighthouse-timing.ts); every cut, caption
 * and mouth is placed from the measured audio.
 *
 *   S1  0–11    The storm. "My father drowned eleven years ago."
 *   S2  11–46   Golden evening, the lantern room: the three rules. He drowned. Eleven years.
 *   S3  46–65   Midnight. The generator dies, the light goes out. Footsteps. Three knocks.
 *   S4  65–95   His father's voice through the door. He almost opens it.
 *   S5  95–118  Voices from the fog. The generator. The light comes back; silence.
 *   S6  118–147 The phone. His daughter. "He's already inside." Black.
 */

const FPS = 30;
const EL = COAST.lantern.y;
/** Frames from NEW-timeline seconds. */
const fn = (s: number) => Math.round(s * FPS);

// ---------------------------------------------------------------- voices (episode seconds)

/**
 * Revision timeline. Every clip has had its dead air removed (prep-voice tighten: no speed or pitch
 * change); each clip now starts a set gap after the previous speech ends. The rest of the film was
 * staged on the original timeline, so those times go through R(): each original speech span maps
 * onto its new span and the gaps between them shrink, keeping the knocks, the cough and the
 * generator their room.
 */
type Who = 'narr' | 'father' | 'fatherDoor' | 'hero' | 'girl' | 'entity';
/** [clip, who, gap after the previous speech (s), original start, original speech end] */
const PLAN: [string, Who, number, number?, number?][] = [
  ['n01', 'narr', 0.25, 0.25, 10.66],
  ['n02', 'narr', 0.75, 11.4, 18.6],
  ['f01', 'father', 0.55, 19.2, 31.76],
  ['n03', 'narr', 0.45, 33.0, 40.29],
  ['n04', 'narr', 0.45, 40.7, 42.94],
  ['n05', 'narr', 1.6, 45.6, 53.84],
  ['n06', 'narr', 0.6, 55.0, 60.2],
  ['f02', 'fatherDoor', 3.8, 65.0, 70.61],
  ['n07', 'narr', 1.9, 73.0, 81.09],
  ['h01', 'hero', 0.5, 81.7, 82.18],
  ['f03', 'fatherDoor', 0.9, 83.6, 88.08],
  ['n08', 'narr', 0.6, 88.9, 94.42],
  ['n09', 'narr', 0.45, 95.0, 105.17],
  ['n10', 'narr', 3.0, 109.2, 115.68],
  // The new ending.
  ['n11r', 'narr', 0.45],
  ['d01', 'girl', 4.4],
  ['h02r', 'hero', 0.35],
  ['d02r', 'girl', 0.4],
  ['h03r', 'hero', 0.3],
  ['d03r', 'girl', 0.35],
  ['n12', 'narr', 1.5],
  ['h04', 'hero', 0.35],
  ['e01', 'entity', 0.65],
];
const VOICE: {id: string; at: number; who: Who}[] = [];
const KNOTS: [number, number][] = [[0, 0]];
{
  let end = 0;
  for (const [id, who, gap, o0, o1] of PLAN) {
    const sp = TIMING[id].speech ?? [0, TIMING[id].duration];
    const at = Math.max(0, end + gap - sp[0]);
    VOICE.push({id, at, who});
    if (o0 !== undefined && o1 !== undefined) KNOTS.push([o0, at], [o1, at + sp[1]]);
    end = at + sp[1];
  }
}
const at = (id: string) => VOICE.find((v) => v.id === id)!.at;
const spEnd = (id: string) => at(id) + (TIMING[id].speech ?? [0, TIMING[id].duration])[1];
// After the last original line: the walk back and the ringing phone (original 118.2 s) lead into the call.
KNOTS.push([118.2, spEnd('n11r') + 0.25], [122.3, at('d01') - 0.75]);
/** Original-timeline seconds -> new seconds (piecewise linear). */
const R = (t: number) => {
  for (let i = 1; i < KNOTS.length; i++) {
    const [a0, b0] = KNOTS[i - 1];
    const [a1, b1] = KNOTS[i];
    if (t <= a1) return b0 + ((t - a0) * (b1 - b0)) / Math.max(1e-6, a1 - a0);
  }
  const [a, b] = KNOTS[KNOTS.length - 1];
  return b + (t - a);
};
/** Frames from ORIGINAL-timeline seconds (staging written before the revision). */
const f = (s: number) => fn(R(s));
/** Frames from original-timeline frames. */
const F = (frame: number) => f(frame / FPS);
const ph0 = (id: string, i = 0) => fn(at(id) + TIMING[id].phrases![i].start);
const ph1 = (id: string, i = 0) => fn(at(id) + TIMING[id].phrases![i].end);

const CAPTIONS: DialogueLine[] = VOICE.flatMap((v) => {
  const ph = TIMING[v.id].phrases!;
  return ph.map((p, i) => {
    const start = fn(v.at + p.start) - 1;
    const next = i + 1 < ph.length ? fn(v.at + ph[i + 1].start) - 2 : fn(v.at + p.end + 0.35);
    return {speaker: null, text: p.text, start, end: Math.max(Math.min(next, fn(v.at + p.end + 0.6)), start + fn(0.8))};
  });
});

/** The line goes dead the moment the entity finishes; cut to black on the click. */
const HANGUP = fn(spEnd('e01') + 0.12);
const BLACK = HANGUP + 3;
const END = BLACK + fn(1.5);

// ---------------------------------------------------------------- story beats (episode frames)

const GEN_DIE = f(48.8);
const POWER_OFF = f(49.7);
const BACKUP_ON = f(51.0);
const KNOCKS = [f(61.8), f(62.7), f(63.6)];
const CRANK = [f(100.8), f(105.6), f(106.8)];
const CATCH = f(107.6);
const RING = [f(118.2), f(120.3)];
const LIFT = f(122.3);
/** The ending beats (new timeline). */
const FREEZE = ph1('d03r') + 4;

// Lamp: rotating normally, slowing and dying with the power, back when the generator catches.
const ROT = 0.035;
const A_STOP = POWER_OFF + 4;
const A_HOLD = A_STOP * ROT + 0.5;
const LAMP: [number, number][] = [[-100, 1], [POWER_OFF, 1], [POWER_OFF + 16, 0], [CATCH + 4, 0], [CATCH + 18, 1]];
const BEAM: [number, number][] = [[-100, -100 * ROT], [POWER_OFF, POWER_OFF * ROT], [A_STOP + 26, A_HOLD], [CATCH + 4, A_HOLD], [CATCH + 34, A_HOLD + 0.55], [END + 100, A_HOLD + 0.55 + (END + 100 - CATCH - 34) * ROT]];
const GEN: [number, number][] = [
  [-100, 1], [GEN_DIE, 1], [POWER_OFF, 0],
  [CRANK[0], 0], [CRANK[0] + 5, 0.35], [CRANK[0] + 22, 0],
  [CRANK[1], 0], [CRANK[1] + 5, 0.4], [CRANK[1] + 20, 0],
  [CRANK[2], 0], [CRANK[2] + 6, 0.45], [CRATCH(), 0.3], [CATCH, 1], [END + 100, 1],
];
function CRATCH() {
  return CATCH - 4;
}

// Lightning: frames of flashes (episode).
const FLASHES = [f(0.7), f(4.9), f(46.2), f(48.6), f(57.6), f(67.4), f(86.2), f(98.6), f(103.4), f(111.0), ph0('h02r') + 20, ph0('n12') + 30];

// ---------------------------------------------------------------- places

const D = COAST.door;
const DOOR_C: Vec3 = [0, 1.55, D.z];
const BAR: Vec3 = [0.22, 1.18, D.z - 0.1];
const headingTo = (from: Vec2, to: Vec2) => (Math.atan2(-(to[0] - from[0]), -(to[1] - from[1])) * 180) / Math.PI;
/** Where he stands at the door, facing it. */
const AT_DOOR: Vec2 = [0.75, 1.95];
const H_DOOR = headingTo(AT_DOOR, [0, D.z]);
const BACKED: Vec2 = [1.65, 1.05];
/** Writing the log, south of the table, facing the window (north). */
const AT_TABLE: Vec2 = [5.05, -1.12];
const LOG: Vec3 = [5.2, 0.8, -1.9];
const AT_PANEL: Vec2 = [-3.8, -1.5];
const AGAINST_WALL: Vec2 = [-2.98, -1.82];
const AT_PHONE: Vec2 = [4.45, 1.98];
const WALL_HAND: Vec3 = [4.12, 1.42, 2.56];
/** On the phone he turns from the wall towards the tower doorway. */
const PHONE_H = headingTo(AT_PHONE, [3.4, 0.3]);

// ---------------------------------------------------------------- helpers

const speak = (id: string, gain = 0.6): CharacterAction => ({type: 'speak', start: fn(at(id)), end: fn(at(id) + TIMING[id].duration), envelope: TIMING[id].envelope!, gain});
const fear = (start: number, end: number, k: number, blend = 12): CharacterAction => ({type: 'expression', start, end, fear: k, blend});
const loopReach = (start: number, end: number, period: number, side: 'left' | 'right', targets: Vec3[], elbow = 0.5): CharacterAction[] => {
  const out: CharacterAction[] = [];
  let i = 0;
  for (let s = start; s < end; s += period / 2, i++) out.push({type: 'reach', ik: true, start: s, end: Math.min(end, s + period * 0.6), side, target: targets[i % targets.length], elbow, blend: 7});
  return out;
};
const HOLD_P: Vec3 = [0.27, 0.74, 0.08];
const HOLD_C: Vec3 = [-0.28, 0.74, 0.08];
const hold = (start: number, end: number, who: 'parent' | 'child', h = 0.74): CharacterAction =>
  who === 'parent'
    ? {type: 'reach', ik: true, start, end, side: 'right', target: [HOLD_P[0], h, HOLD_P[2]], local: true, elbow: 0.15, blend: 8}
    : {type: 'reach', ik: true, start, end, side: 'left', target: [HOLD_C[0], h, HOLD_C[2]], local: true, elbow: 0.15, blend: 8};

// ---------------------------------------------------------------- cast: the flashback

/** Lantern gallery, west side (elevation 19): the glazing is at r 1.85, the railing at r 2.9. */
const L_FATHER: Vec2 = [-2.3, 0.35];
const L_BOY: Vec2 = [-2.3, -0.72];
/** Polishing the lantern glass from outside. */
const GLASS: Vec3[] = [[-1.92, EL + 1.62, 0.5], [-1.9, EL + 1.32, 0.2], [-1.92, EL + 1.45, 0.55], [-1.9, EL + 1.7, 0.18]];
const F_RULES = f(19.2);
const COUGH: [number, number] = [ph1('f01', 2) + 4, fn(spEnd('f01')) + 2];

const fatherLantern: CharacterInstance = {
  id: 'father',
  character: 'keeper',
  position: L_FATHER,
  heading: -90,
  elevation: EL,
  props: [{item: 'rag', hand: 'right', color: '#c8c0a8', active: [[0, F_RULES - 6]]}],
  actions: [
    // Polishing the lantern glass from the gallery.
    ...loopReach(F(300), F_RULES - 10, 26, 'right', GLASS, 0.6),
    {type: 'lean', start: F(300), end: F_RULES - 4, amount: 0.1, blend: 10},
    {type: 'lookAt', start: F(300), end: F_RULES - 12, target: [-1.85, EL + 1.45, 0.35], blend: 10},
    // He turns to the boy and comes down to his height for the rules.
    {type: 'turn', start: F_RULES - 14, end: F_RULES + 6, heading: headingTo(L_FATHER, L_BOY) - 8},
    {type: 'crouch', start: F_RULES - 4, end: COUGH[0] - 6, amount: 0.32, blend: 14},
    {type: 'lookAt', start: F_RULES - 6, end: ph0('f01', 1) - 4, target: [L_BOY[0], EL + 1.05, L_BOY[1]], blend: 10},
    // "Never answer voices coming from the ocean": he looks out to sea and points.
    {type: 'lookAt', start: ph0('f01', 1) - 4, end: ph1('f01', 1) - 6, target: [-12, EL - 2, -2], blend: 12},
    {type: 'reach', ik: true, start: ph0('f01', 1) + 6, end: ph1('f01', 1) - 8, side: 'right', target: [-3.0, EL + 1.4, 0.05], elbow: 0.25, blend: 10},
    // "...that door after midnight": back to the boy, a finger pointing down the stairs.
    {type: 'lookAt', start: ph1('f01', 1) - 6, end: COUGH[0], target: [L_BOY[0], EL + 1.05, L_BOY[1]], blend: 10},
    {type: 'reach', ik: true, start: ph0('f01', 2) + 20, end: ph1('f01', 2) - 4, side: 'right', target: [-2.75, EL + 0.6, 0.1], elbow: 0.2, blend: 10},
    speak('f01', 0.62),
    // The cough: turns aside, hand to the mouth.
    {type: 'lookAt', start: COUGH[0] - 4, end: COUGH[1] + 4, target: [-2.0, EL + 1.2, 2.0], blend: 6},
    {type: 'reach', ik: true, start: COUGH[0] - 2, end: COUGH[1] + 2, side: 'right', target: [0.04, 1.42, 0.2], local: true, elbow: 1.1, blend: 6},
    {type: 'lean', start: COUGH[0], end: COUGH[1], amount: 0.22, blend: 4},
    {type: 'flinch', start: COUGH[0] + 3, end: COUGH[0] + 14, strength: 0.4, decay: 8},
    {type: 'flinch', start: COUGH[0] + 16, end: COUGH[0] + 28, strength: 0.35, decay: 8},
    // Afterwards, a hand on the boy's shoulder.
    {type: 'lookAt', start: COUGH[1] + 4, end: F(1240), target: [L_BOY[0], EL + 1.05, L_BOY[1]], blend: 12},
    {type: 'reach', ik: true, start: COUGH[1] + 14, end: F(1240), side: 'left', target: [L_BOY[0] - 0.02, EL + 0.98, L_BOY[1] + 0.12], elbow: 0.35, blend: 12},
    {type: 'smile', start: COUGH[1] + 20, end: F(1240), amount: 0.35, blend: 16},
  ],
};
const boyLantern: CharacterInstance = {
  id: 'boy',
  character: 'keeperBoy',
  position: L_BOY,
  heading: headingTo(L_BOY, [-1.9, 0.3]),
  elevation: EL,
  actions: [
    {type: 'lookAt', start: F(300), end: F_RULES - 10, target: [-1.95, EL + 1.45, 0.35], blend: 12},
    {type: 'turn', start: F_RULES - 10, end: F_RULES + 6, heading: headingTo(L_BOY, L_FATHER)},
    {type: 'lookAt', start: F_RULES - 6, end: ph0('f01', 1) + 10, target: [L_FATHER[0], EL + 1.35, L_FATHER[1]], blend: 10},
    {type: 'lookAt', start: ph0('f01', 1) + 10, end: ph1('f01', 1), target: [-12, EL - 2, -2], blend: 14},
    {type: 'lookAt', start: ph1('f01', 1), end: F(1240), target: [L_FATHER[0], EL + 1.4, L_FATHER[1]], blend: 12},
    {type: 'lookAt', start: ph0('f01', 2) + 26, end: ph1('f01', 2) + 4, target: [-2.75, EL + 0.3, 0.1], blend: 12},
    {type: 'smile', start: f(33.2), end: F(1240), amount: 0.7, blend: 14},
  ],
};

// Walking up the path together, holding hands (golden evening).
const PATH0 = F(330);
const PATH1 = F(440);
const fatherPath: CharacterInstance = {
  id: 'fatherP',
  character: 'keeper',
  position: [-0.25, 11.8],
  heading: 0,
  actions: [{type: 'walk', start: PATH0, end: PATH1, to: [-0.25, 6.4], stride: 0.66, ease: 'linear'}, hold(PATH0, PATH1 + 30, 'parent'), {type: 'lookAt', start: PATH0, end: PATH1, target: [0.4, 1.05, 5], blend: 10}],
};
const boyPath: CharacterInstance = {
  id: 'boyP',
  character: 'keeperBoy',
  position: [0.32, 11.8],
  heading: 0,
  actions: [{type: 'walk', start: PATH0, end: PATH1, to: [0.32, 6.4], stride: 0.44, ease: 'linear'}, hold(PATH0, PATH1 + 30, 'child'), {type: 'lookAt', start: PATH0, end: PATH0 + 50, target: [-0.25, 1.6, 9], blend: 10}, {type: 'lookAt', start: PATH0 + 50, end: PATH1 + 30, target: [0, 14, 0], blend: 14}],
};

// He inherits the job: at the door with the key, overcast morning.
const inherit: CharacterInstance = {
  id: 'young',
  character: 'keeperSonYoung',
  position: [0.15, 4.0],
  heading: 0,
  props: [{item: 'key', hand: 'right'}],
  actions: [
    {type: 'lookAt', start: F(1100), end: F(1240), target: [0.3, 1.6, D.z + 0.5], blend: 10},
    {type: 'reach', ik: true, start: F(1170), end: F(1240), side: 'right', target: [0.42, 1.08, D.z + 0.2], elbow: 0.3, blend: 12},
  ],
};
// Montage: the logbook by daylight, the harbour with his daughter, the lantern.
const logDay: CharacterInstance = {
  id: 'logDay',
  character: 'keeperSonYoung',
  position: AT_TABLE,
  heading: 0,
  actions: [
    {type: 'lean', start: F(1200), end: F(1300), amount: 0.42, blend: 1},
    {type: 'lookAt', start: F(1200), end: F(1300), target: LOG, blend: 1},
    ...loopReach(F(1200), F(1300), 18, 'right', [LOG, [LOG[0] + 0.07, LOG[1], LOG[2] + 0.02]], 0.6),
    {type: 'reach', ik: true, start: F(1200), end: F(1300), side: 'left', target: [4.85, 0.8, -1.88], elbow: 0.5, blend: 1},
  ],
};
const T0: Vec3 = COAST.town;
const QUAY_Z = T0[2] + 3.3;
const harbourDad: CharacterInstance = {
  id: 'hDad',
  character: 'keeperSon',
  position: [T0[0] - 4, QUAY_Z],
  heading: -90,
  elevation: T0[1],
  actions: [{type: 'walk', start: F(1240), end: F(1320), to: [T0[0] + 0.5, QUAY_Z], stride: 0.62, ease: 'linear'}, hold(F(1240), F(1320), 'parent', 0.7), {type: 'lookAt', start: F(1240), end: F(1320), target: [T0[0] - 1, T0[1] + 1.1, QUAY_Z + 0.6], blend: 10}],
};
const harbourGirl: CharacterInstance = {
  id: 'hGirl',
  character: 'keeperGirl',
  position: [T0[0] - 4, QUAY_Z + 0.55],
  heading: -90,
  elevation: T0[1],
  actions: [{type: 'walk', start: F(1240), end: F(1320), to: [T0[0] + 0.5, QUAY_Z + 0.55], stride: 0.42, ease: 'linear'}, hold(F(1240), F(1320), 'child', 0.7), {type: 'lookAt', start: F(1240), end: F(1320), target: [T0[0] + 14, T0[1] + 1, T0[2] - 12], blend: 10}, {type: 'smile', start: F(1240), end: F(1320), amount: 0.6, blend: 1}],
};
const fisher: CharacterInstance = {
  id: 'fisher',
  character: 'fisherA',
  position: [T0[0] + 14.2, T0[2] - 8],
  heading: -100,
  elevation: T0[1] - 0.3,
  actions: [{type: 'lean', start: F(1200), end: F(1340), amount: 0.3, blend: 1}, {type: 'lookAt', start: F(1200), end: F(1340), target: [T0[0] + 18.6, T0[1] - 1, T0[2] - 9], blend: 1}],
};
const fisher2: CharacterInstance = {
  id: 'fisher2',
  character: 'fisherB',
  position: [T0[0] + 6, QUAY_Z + 1.2],
  heading: 120,
  elevation: T0[1],
  actions: [{type: 'lookAt', start: F(1200), end: F(1340), target: [T0[0] - 2, T0[1] + 1.5, QUAY_Z], blend: 1}],
};
const lanternSon: CharacterInstance = {
  id: 'lSon',
  character: 'keeperSon',
  position: L_FATHER,
  heading: -90,
  elevation: EL,
  props: [{item: 'rag', hand: 'right', color: '#c8c0a8'}],
  actions: [
    ...loopReach(F(1290), F(1380), 24, 'right', GLASS, 0.6),
    {type: 'lean', start: F(1290), end: F(1380), amount: 0.1, blend: 1},
    {type: 'lookAt', start: F(1290), end: F(1380), target: [-1.85, EL + 1.45, 0.35], blend: 1},
  ],
};

// ---------------------------------------------------------------- cast: the night (one continuous performance)

const W1 = f(61.0);
const W_IN = f(63.7);
const AT_DOOR_T = f(67.2);
const REACH0 = f(77.8);
const REACH1 = f(91.9);
const BACK0 = f(92.0);
const BACK1 = f(94.8);
const RUN0 = f(95.1);
const RUN1 = f(98.8);
const LEVER0 = f(100.2);
const SLUMP = f(108.8);
const WALK_BACK = f(113.8);
const HURRY = f(118.7);
const AT_PHONE_T = f(121.6);

const hero: CharacterInstance = {
  id: 'hero',
  character: 'keeperSon',
  position: AT_TABLE,
  heading: 0,
  props: [{item: 'handset', hand: 'left', active: [[LIFT, END + 10]], offset: [0, -0.02, -0.03], tilt: [0, 0, 0]}],
  actions: [
    // Writing the log by lamplight.
    {type: 'lean', start: F(1300), end: POWER_OFF + 6, amount: 0.42, blend: 1},
    {type: 'lookAt', start: F(1300), end: POWER_OFF + 4, target: LOG, blend: 1},
    ...loopReach(F(1300), POWER_OFF, 18, 'right', [LOG, [LOG[0] + 0.07, LOG[1], LOG[2] + 0.02]], 0.6),
    {type: 'reach', ik: true, start: F(1300), end: POWER_OFF + 8, side: 'left', target: [4.85, 0.8, -1.88], elbow: 0.5, blend: 1},
    // The lamp dies: he straightens and looks up, then out of the window.
    {type: 'flinch', start: POWER_OFF + 2, end: POWER_OFF + 20, strength: 0.35, decay: 10},
    {type: 'lookAt', start: POWER_OFF + 4, end: POWER_OFF + 50, target: [5.4, 2.6, 0.2], blend: 10},
    {type: 'lookAt', start: POWER_OFF + 50, end: f(58.4), target: [5.4, 1.4, -8], blend: 16},
    fear(POWER_OFF, f(60), 0.35, 30),
    // Footsteps outside: his head turns towards the tower and the door.
    {type: 'lookAt', start: f(58.4), end: W1, target: [1.0, 1.5, 2.0], blend: 14},
    fear(f(58.4), f(64), 0.6, 16),
    {type: 'flinch', start: KNOCKS[0], end: KNOCKS[0] + 14, strength: 0.6, decay: 8},
    // Through the doorway into the tower room, slowly, to the door.
    {type: 'walk', start: W1, end: W_IN, to: [3.55, 0.05], stride: 0.5, ease: 'easeInOut'},
    {type: 'walk', start: W_IN, end: f(65.4), to: [2.2, 0.85], stride: 0.48, ease: 'linear'},
    {type: 'walk', start: f(65.4), end: AT_DOOR_T, to: AT_DOOR, stride: 0.45, ease: 'easeOut'},
    {type: 'flinch', start: KNOCKS[1], end: KNOCKS[1] + 12, strength: 0.4, decay: 8},
    {type: 'flinch', start: KNOCKS[2], end: KNOCKS[2] + 12, strength: 0.4, decay: 8},
    {type: 'lookAt', start: W1, end: REACH1, target: DOOR_C, blend: 14, maxYaw: 80},
    {type: 'turn', start: AT_DOOR_T, end: AT_DOOR_T + 10, heading: H_DOOR},
    {type: 'flinch', start: f(65.45), end: f(65.45) + 16, strength: 0.7, decay: 10},
    fear(f(64), f(73), 0.75, 12),
    // The cough: recognition.
    {type: 'flinch', start: f(71.1), end: f(71.1) + 16, strength: 0.4, decay: 12},
    fear(f(73), REACH0, 0.5, 20),
    {type: 'lean', start: f(73), end: REACH0, amount: 0.12, tilt: 8, blend: 20},
    // He forgets: his hand goes to the bar.
    {type: 'reach', ik: true, start: REACH0, end: REACH1, side: 'right', target: BAR, elbow: 0.4, tremble: 0.5, blend: 30},
    {type: 'lean', start: REACH0, end: REACH1, amount: 0.18, blend: 20},
    speak('h01', 0.45),
    fear(f(83.4), f(88.6), 0.7, 12),
    // He remembers.
    fear(f(88.6), f(96), 0.9, 10),
    {type: 'walk', start: BACK0, end: BACK1, to: BACKED, stride: 0.38, ease: 'easeInOut', backward: true},
    {type: 'lookAt', start: BACK0, end: RUN0, target: DOOR_C, blend: 10},
    // Runs for the generator room.
    {type: 'walk', start: RUN0, end: RUN0 + 30, to: [0.0, 1.95], stride: 0.9, ease: 'easeIn', run: true},
    {type: 'walk', start: RUN0 + 30, end: RUN0 + 58, to: [-1.9, 0.95], stride: 0.9, ease: 'linear', run: true},
    {type: 'walk', start: RUN0 + 58, end: RUN0 + 80, to: [-3.2, 0.0], stride: 0.85, ease: 'linear', run: true},
    {type: 'walk', start: RUN0 + 80, end: RUN1, to: AT_PANEL, stride: 0.6, ease: 'easeOut'},
    {type: 'turn', start: RUN1, end: RUN1 + 8, heading: 0},
    {type: 'lookAt', start: RUN0, end: RUN1, target: [-4, 1.4, -2], blend: 10, maxYaw: 50},
    // The lever: three tries.
    {type: 'reach', ik: true, start: LEVER0, end: SLUMP, side: 'right', target: [COAST.lever[0], COAST.lever[1] + 0.02, COAST.lever[2] - 0.02], elbow: 0.35, tremble: 0.35, blend: 8},
    {type: 'reach', ik: true, start: LEVER0 + 20, end: SLUMP - 8, side: 'left', target: [-4.12, 1.42, -2.06], elbow: 0.6, blend: 12},
    {type: 'lean', start: LEVER0, end: SLUMP, amount: 0.22, blend: 10},
    {type: 'lookAt', start: LEVER0, end: f(103.0), target: [-3.8, 1.6, -2.1], blend: 8},
    {type: 'lookAround', start: f(103.0), end: f(105.4), amplitude: 0.7, speed: 1.4},
    {type: 'lookAt', start: f(105.4), end: SLUMP, target: [-4.1, 1.7, -2.1], blend: 8},
    ...CRANK.map((c): CharacterAction => ({type: 'flinch', start: c + 4, end: c + 20, strength: 0.35, decay: 10})),
    fear(f(96), CATCH + 10, 0.95, 10),
    // The light comes back. Silence. He leans back against the wall.
    {type: 'lookAt', start: CATCH + 2, end: SLUMP + 10, target: [-4.8, 2.4, 0.1], blend: 8},
    {type: 'turn', start: SLUMP, end: SLUMP + 16, heading: 180},
    {type: 'walk', start: SLUMP + 16, end: SLUMP + 50, to: AGAINST_WALL, stride: 0.35, ease: 'easeOut', backward: true},
    {type: 'lookAt', start: SLUMP + 50, end: WALK_BACK, target: [-3.0, 3.4, 1.0], blend: 20},
    fear(CATCH + 10, WALK_BACK, 0.35, 30),
    // Back through the tower room. The phone.
    {type: 'walk', start: WALK_BACK, end: WALK_BACK + 40, to: [-3.25, -0.05], stride: 0.55, ease: 'easeIn'},
    {type: 'walk', start: WALK_BACK + 40, end: WALK_BACK + 82, to: [-1.9, 1.0], stride: 0.55, ease: 'linear'},
    {type: 'walk', start: WALK_BACK + 82, end: RING[0] + 6, to: [-0.1, 1.95], stride: 0.55, ease: 'easeOut'},
    {type: 'lookAt', start: WALK_BACK + 70, end: RING[0] + 6, target: DOOR_C, blend: 16, maxYaw: 70},
    {type: 'flinch', start: RING[0] + 3, end: RING[0] + 22, strength: 0.7, decay: 10},
    fear(RING[0], AT_PHONE_T, 0.55, 8),
    {type: 'lookAt', start: RING[0] + 6, end: HURRY, target: [3.6, 1.5, 2.4], blend: 8},
    {type: 'walk', start: HURRY, end: HURRY + 30, to: [1.9, 1.0], stride: 0.7, ease: 'easeIn'},
    {type: 'walk', start: HURRY + 30, end: HURRY + 56, to: [3.35, 0.15], stride: 0.7, ease: 'linear'},
    {type: 'walk', start: HURRY + 56, end: AT_PHONE_T, to: AT_PHONE, stride: 0.6, ease: 'easeOut'},
    {type: 'turn', start: AT_PHONE_T, end: AT_PHONE_T + 8, heading: 180},
    {type: 'lookAt', start: HURRY + 40, end: LIFT + 20, target: COAST.phone, blend: 8},
    // Lifts the handset to his ear and turns towards the tower doorway.
    {type: 'reach', ik: true, start: LIFT - 10, end: LIFT + 4, side: 'left', target: [COAST.phone[0] + 0.11, COAST.phone[1] - 0.02, COAST.phone[2] - 0.05], elbow: 0.3, blend: 8},
    {type: 'reach', ik: true, start: LIFT + 4, end: FREEZE, side: 'left', target: [-0.16, 1.57, -0.02], local: true, elbow: 1.5, blend: 12},
    // Frozen, the hand holding the handset starts to shake.
    {type: 'reach', ik: true, start: FREEZE, end: END + 10, side: 'left', target: [-0.16, 1.57, -0.02], local: true, elbow: 1.5, tremble: 0.55, blend: 6},
    {type: 'turn', start: LIFT + 8, end: LIFT + 30, heading: PHONE_H},
    {type: 'lookAt', start: LIFT + 20, end: ph0('d02r'), target: [3.2, 1.5, 0.2], blend: 14, maxYaw: 30},
    // "Hey, sweetheart. Is everything okay?" — tired, trying to sound normal.
    speak('h02r', 0.55),
    fear(AT_PHONE_T, ph0('d02r'), 0.3, 12),
    {type: 'smile', start: ph0('h02r') - 4, end: ph1('h02r', 0) + 6, amount: 0.2, blend: 8},
    // "Why are you calling me?" — a small frown, his head tilts.
    {type: 'lean', start: ph0('d02r'), end: FREEZE, amount: 0.04, tilt: 9, blend: 10},
    {type: 'lookAt', start: ph0('d02r'), end: FREEZE, target: [3.6, 1.35, 0.5], blend: 10, maxYaw: 30},
    fear(ph0('d02r'), ph0('d03r'), 0.45, 10),
    speak('h03r', 0.6),
    // "You're sitting right next to me." He freezes: breath catches, the colour goes out of him.
    {type: 'flinch', start: FREEZE - 2, end: FREEZE + 22, strength: 0.35, decay: 16},
    fear(ph0('d03r') + 10, ph0('e01') + 2, 1, 8),
    // Under his own voice he stops breathing: mouth shut, still trembling.
    fear(ph0('e01') - 4, END + 10, 0.6, 6),
    {type: 'lookAt', start: FREEZE, end: ph0('h04'), target: [4.62, 1.46, 0.85], blend: 18, maxYaw: 35},
    // Trembling, his free hand comes up towards his mouth.
    {type: 'reach', ik: true, start: FREEZE + 20, end: ph0('h04') - 4, side: 'right', target: [0.1, 1.38, 0.22], local: true, elbow: 0.9, tremble: 0.8, blend: 14},
    // "Sweetheart, listen to me. That's not me." — pressing into the phone, desperate.
    speak('h04', 0.9),
    {type: 'lean', start: ph0('h04') - 4, end: HANGUP, amount: 0.16, tilt: -6, blend: 6},
    {type: 'lookAt', start: ph0('h04') - 4, end: ph0('e01'), target: [4.2, 1.45, 1.2], blend: 8, maxYaw: 35},
    {type: 'reach', ik: true, start: ph0('h04') - 2, end: END + 10, side: 'right', target: [0.08, 1.12, 0.26], local: true, elbow: 0.6, tremble: 0.9, blend: 8},
    // His own voice on the line. He stops breathing.
    {type: 'flinch', start: ph0('e01') + 6, end: ph0('e01') + 30, strength: 0.3, decay: 20},
    {type: 'lookAt', start: ph0('e01'), end: END + 10, target: [3.7, 1.62, 0.9], blend: 20, maxYaw: 35},
  ],
};

// ---------------------------------------------------------------- segments

const shiftInst = (c: CharacterInstance, o: number): CharacterInstance => ({
  ...c,
  actions: c.actions.map((a) => ({...a, start: a.start - o, end: a.end - o})),
  props: c.props?.map((p) => ({...p, active: p.active?.map(([a, b]) => [a - o, b - o] as [number, number])})),
});
const shiftKeys = (k: [number, number][] | undefined, o: number) => k?.map(([a, b]) => [a - o, b] as [number, number]);

type Kind = 'storm' | 'golden' | 'dawn' | 'grey' | 'night' | 'inside' | 'insideDay' | 'black';
interface Seg {
  id: string;
  start: number;
  end: number;
  src?: number;
  kind: Kind;
  show: CoastModule[];
  lights: LightSpec[];
  shots: CameraShot[];
  cast: CharacterInstance[];
  handheld?: number;
  coast?: Partial<CoastParams>;
  ambient?: string;
  fog?: {color: string; near: number; far: number};
  flashes?: boolean;
}

const MOOD: Record<Exclude<Kind, 'black'>, {ambient: string; fog: {color: string; near: number; far: number}; sky: SkyParams; storm: number; rain: number; haze: number; day?: boolean}> = {
  storm: {ambient: '#2a3a46', fog: {color: '#1a242a', near: 8, far: 150}, sky: {radius: 140, keys: [{at: 0, top: '#080c10', horizon: '#1e2a30', clouds: '#141c22', stars: 0}]}, storm: 1.25, rain: 1, haze: 0.9},
  night: {ambient: '#24303c', fog: {color: '#141c24', near: 20, far: 160}, sky: {radius: 150, keys: [{at: 0, top: '#05080c', horizon: '#162028', clouds: '#10161c', stars: 0.4}]}, storm: 0.35, rain: 0, haze: 0.55},
  golden: {ambient: '#8a7462', fog: {color: '#c49a78', near: 40, far: 240}, sky: {radius: 230, keys: [{at: 0, top: '#4a5a7a', horizon: '#e8a46a', clouds: '#e0b090', stars: 0, glow: 0.8}]}, storm: 0.12, rain: 0, haze: 0.05, day: true},
  dawn: {ambient: '#5a646a', fog: {color: '#7a868c', near: 15, far: 160}, sky: {radius: 150, keys: [{at: 0, top: '#4a5660', horizon: '#9aa4a8', clouds: '#8a949a', stars: 0}]}, storm: 0.5, rain: 0, haze: 0.1, day: true},
  grey: {ambient: '#7a8288', fog: {color: '#9aa2a6', near: 20, far: 200}, sky: {radius: 190, keys: [{at: 0, top: '#6a7680', horizon: '#b4bcc0', clouds: '#c0c6ca', stars: 0}]}, storm: 0.3, rain: 0, haze: 0.05, day: true},
  inside: {ambient: '#2a2a2c', fog: {color: '#10161a', near: 10, far: 130}, sky: {radius: 120, keys: [{at: 0, top: '#080c10', horizon: '#1e2a30', clouds: '#141c22', stars: 0}]}, storm: 1.25, rain: 0, haze: 0.9},
  insideDay: {ambient: '#6a6660', fog: {color: '#9aa2a6', near: 20, far: 200}, sky: {radius: 190, keys: [{at: 0, top: '#6a7680', horizon: '#b4bcc0', clouds: '#c0c6ca', stars: 0}]}, storm: 0.3, rain: 0, haze: 0.05, day: true},
};

const flashKeys = (base: string, flash: string, o: number, s0: number, s1: number) => {
  const keys: {at: number; ambient: string}[] = [{at: -10000, ambient: base}];
  for (const fr of FLASHES) {
    if (fr < s0 - 10 || fr > s1 + 10) continue;
    const t = fr - o;
    keys.push({at: t - 1, ambient: base}, {at: t, ambient: flash}, {at: t + 2, ambient: base}, {at: t + 4, ambient: flash}, {at: t + 9, ambient: base});
  }
  return keys;
};

const envFor = (s: Seg): EnvironmentSpec => {
  const o = s.src ?? s.start;
  if (s.kind === 'black') return {type: 'coast', params: {show: []}, ambient: '#000000', lights: [], fog: {color: '#000000', near: 0.01, far: 0.02, sheets: 0}};
  const m = MOOD[s.kind];
  const ambient = s.ambient ?? m.ambient;
  const params: CoastParams = {
    show: s.show,
    storm: m.storm,
    rain: m.rain,
    beamHaze: m.haze,
    day: m.day,
    lamp: shiftKeys(m.day ? [[-100, 0]] : LAMP, o),
    beamAngle: shiftKeys(BEAM, o),
    generator: shiftKeys(GEN, o),
    knocks: KNOCKS.map((k) => k - o),
    handsetOff: LIFT - o,
    ringing: RING.map((r) => [r - o, r - o + 30] as [number, number]),
    ids: {living: 'llamp', tower: 'tlamp', gen: 'glamp', backup: 'bk', street: 'street', homeWin: 'home', townWin: 'townw', desk: 'llamp'},
    ...s.coast,
  };
  const night = !m.day;
  return {
    type: 'coast',
    params: params as unknown as Record<string, unknown>,
    ambient,
    lights: s.lights,
    fog: {...(s.fog ?? m.fog), sheets: s.kind === 'storm' ? 8 : 0, sheetOpacity: 0.28, drift: [1.6, 0.4], volume: [[-30, -6, -30], [30, 12, 30]]},
    background: (s.fog ?? m.fog).color,
    keys: night && s.flashes !== false ? flashKeys(ambient, s.kind === 'inside' ? '#5a6878' : '#8a9cb0', o, s.start, s.end) : undefined,
    extras: [{type: 'sky', offset: [0, 0, 0], params: m.sky as unknown as Record<string, unknown>}],
  };
};

const seg = (s: Seg): SceneSpec => {
  const o = s.src ?? s.start;
  return {
    id: `LH-${s.id}`,
    title: `The Lighthouse — ${s.id}`,
    fps: FPS,
    durationInFrames: s.end - s.start,
    environment: envFor(s),
    characters: s.cast.map((c) => shiftInst(c, o)),
    camera: {handheld: s.handheld ?? 0.003, shots: s.shots.map((c) => (c.start === 0 ? {...c, end: s.end - s.start} : c))},
    dialogue: s.kind === 'black' ? [] : CAPTIONS.map((c) => ({...c, start: c.start - s.start, end: c.end - s.start})).filter((c) => c.end > 0 && c.start < s.end - s.start),
    look: {fadeIn: 0, fadeOut: 0, captions: 'pixel', exposure: s.kind === 'inside' || s.kind === 'storm' || s.kind === 'night' ? 1.35 : 1.15},
  };
};

const cam = (position: Vec3, lookAt: Vec3, fov: number) => ({position, lookAt, fov});
type Cam = ReturnType<typeof cam>;
const move = (start: number, end: number, from: Cam, to: Cam, ease: 'linear' | 'easeOut' | 'easeInOut' = 'linear'): CameraShot => ({type: 'move', start, end, from, to, ease});
const hold1 = (n: number, c: Cam): CameraShot => ({type: 'fixed', start: 0, end: n, ...c});

// ---------------------------------------------------------------- lights

const flashLight = (o: number, p: Vec3 = [-30, 60, -40], k = 2.2): LightSpec => ({
  id: 'flash',
  position: p,
  color: '#c8d8ff',
  intensity: k,
  range: 200,
  keys: [[-10000, 0], ...FLASHES.flatMap((fr): [number, number][] => [[fr - o - 1, 0], [fr - o, 1], [fr - o + 2, 0.15], [fr - o + 4, 0.8], [fr - o + 9, 0]])],
});
const L = {
  moon: (): LightSpec => ({id: 'moon', position: [-40, 70, -60], color: '#6a7c94', intensity: 0.9, range: 220}),
  lantern: (o: number, k = 1.6): LightSpec => ({id: 'lantern', position: [0, EL + 1.45, 0], color: '#ffe0a0', intensity: k, range: 40, keys: shiftKeys(LAMP, o)}),
  sun: (): LightSpec => ({id: 'sun', position: [-140, 30, -20], color: '#ffb070', intensity: 1.7, range: 320}),
  skyFill: (c = '#6a7ca0', k = 0.5): LightSpec => ({id: 'fill', position: [60, 50, 80], color: c, intensity: k, range: 260}),
  grey: (): LightSpec => ({id: 'grey', position: [-30, 60, 40], color: '#c8d0d4', intensity: 1.0, range: 200}),
  living: (k = 1.35): LightSpec => ({id: 'llamp', position: [5.4, 2.3, 0.2], color: '#ffcf90', intensity: k, range: 6.5, offAt: POWER_OFF, onAt: CATCH + 2}),
  tower: (k = 1.1): LightSpec => ({id: 'tlamp', position: [-1.9, 2.3, 1.6], color: '#ffd8a0', intensity: k, range: 5.5, offAt: POWER_OFF, onAt: CATCH + 2}),
  gen: (k = 1.4): LightSpec => ({id: 'glamp', position: [-4.8, 2.3, 0.1], color: '#ffe0a8', intensity: k, range: 6.5, offAt: POWER_OFF, onAt: CATCH + 2, flicker: 'flicker', seed: 3}),
  backup: (o: number, p: Vec3, k = 0.85, range = 4.2): LightSpec => ({id: 'bk', position: p, color: '#ff9a40', intensity: k, range, keys: [[-10000, 0], [BACKUP_ON - o - 1, 0], [BACKUP_ON - o, 0.6], [BACKUP_ON - o + 3, 0.2], [BACKUP_ON - o + 6, 1], [CATCH - o + 2, 1], [CATCH - o + 8, 0]]}),
  /** Cold light from outside a window: the storm, the beam sweeping past, lightning. */
  window: (o: number, p: Vec3, k = 0.7): LightSpec => ({id: 'win', position: p, color: '#7a90b0', intensity: k, range: 5, keys: [[-10000, 0.35], ...FLASHES.flatMap((fr): [number, number][] => [[fr - o - 1, 0.35], [fr - o, 3.2], [fr - o + 2, 0.6], [fr - o + 4, 2.4], [fr - o + 9, 0.35]])]}),
  steady: (id: string, p: Vec3, k: number, range: number, color: string): LightSpec => ({id, position: p, color, intensity: k, range}),
  street: (p: Vec3): LightSpec => ({id: 'street', position: p, color: '#ffb060', intensity: 1.4, range: 14}),
};
const LIV_BK: Vec3 = [3.3, 2.05, 2.4];
const TOW_BK: Vec3 = [1.8, 2.25, 1.7];
const GEN_BK: Vec3 = [-2.7, 2.0, 2.0];
const LIVING = (o: number) => [L.living(), L.backup(o, LIV_BK), L.window(o, [5.4, 2.0, -3.6]), L.window(o, [9.2, 1.8, -0.3], 0.5), flashLight(o, [-20, 40, -40], 0.6)];
const TOWER = (o: number) => [L.tower(), L.backup(o, TOW_BK, 0.9, 4.6), L.living(0.8), L.steady('rim', [0, 2.6, 0], 0.25, 4, '#6a7a90'), flashLight(o, [0, 30, 10], 0.25)];
const GENR = (o: number) => [L.gen(), L.backup(o, GEN_BK, 0.9, 4.6), L.window(o, [-6.2, 2.0, -3.2], 0.6), L.steady('rim2', [-3, 2.4, 1.5], 0.25, 4, '#6a7a90')];
const STORM = (o: number) => [L.moon(), L.lantern(o), flashLight(o), L.skyFill('#3a4a60', 0.45)];

// ---------------------------------------------------------------- shots

const EXT: CoastModule[] = ['sea', 'spray', 'headland', 'tower', 'rain', 'town'];
const EXT_DRY: CoastModule[] = ['sea', 'headland', 'tower', 'town'];
const IN: CoastModule[] = ['interior', 'sea', 'headland', 'spray'];
const LANT: CoastModule[] = ['lantern', 'sea', 'headland', 'tower', 'town'];

const SEGS: Seg[] = [
  // ---- S1. The storm.
  {id: '01', start: 0, end: f(4.0), kind: 'storm', show: EXT, lights: STORM(0), cast: [], handheld: 0.006,
    shots: [move(0, f(4.0), cam([26, -2.2, -34], [0, 9, 0], 46), cam([22, -1.6, -28], [0, 10, 0], 44))]},
  {id: '02', start: f(4.0), end: f(7.4), kind: 'storm', show: EXT, lights: [...STORM(f(4.0)), L.steady('doorlight', [0.8, 2.4, 4.2], 0.6, 4, '#ff9a40')], cast: [], handheld: 0.005,
    shots: [move(0, f(3.4), cam([2.2, 1.5, 11.5], [0, 1.6, 2.8], 42), cam([1.8, 1.45, 9.8], [0, 1.5, 2.8], 40))]},
  {id: '03', start: f(7.4), end: f(11.2), src: f(70.2), kind: 'inside', show: IN, lights: TOWER(f(70.2)), cast: [hero],
    shots: [move(0, f(3.8), cam([-1.3, 1.55, 0.95], [0.6, 1.45, 2.15], 48), cam([-1.1, 1.55, 1.1], [0.6, 1.5, 2.15], 44))]},

  // ---- S2. The three rules (golden evening).
  {id: '04', start: f(11.2), end: f(14.6), kind: 'golden', show: EXT_DRY, lights: [L.sun(), L.skyFill()], cast: [fatherPath, boyPath],
    shots: [move(0, f(3.4), cam([4.5, 2.0, 15.5], [0, 3.5, 4], 50), cam([3.8, 2.4, 13.5], [0, 5.0, 3.5], 50))]},
  {id: '05', start: f(14.6), end: f(18.8), kind: 'golden', show: LANT, lights: [L.sun(), L.skyFill(), L.steady('lsun', [-3, EL + 2, -1], 0.6, 6, '#ffc890')], cast: [fatherLantern, boyLantern],
    shots: [move(0, f(4.2), cam([-6.4, EL + 1.9, 2.2], [-2.3, EL + 1.15, -0.1], 46), cam([-6.0, EL + 1.85, 1.9], [-2.3, EL + 1.15, -0.1], 42))]},
  {id: '06', start: f(18.8), end: f(23.9), kind: 'golden', show: LANT, lights: [L.sun(), L.skyFill(), L.steady('lsun', [-3, EL + 2, -1], 0.6, 6, '#ffc890')], cast: [fatherLantern, boyLantern],
    shots: [move(0, f(5.1), cam([-2.0, EL + 1.22, -1.45], [-2.32, EL + 1.4, 0.35], 44), cam([-2.02, EL + 1.22, -1.4], [-2.32, EL + 1.4, 0.35], 40))]},
  {id: '07', start: f(23.9), end: f(27.0), kind: 'golden', show: LANT, lights: [L.sun(), L.skyFill(), L.steady('lsun', [-3, EL + 2, -1], 0.6, 6, '#ffc890')], cast: [fatherLantern, boyLantern],
    shots: [move(0, f(3.1), cam([-5.2, EL + 1.55, -2.6], [-2.3, EL + 1.15, -0.15], 46), cam([-5.0, EL + 1.55, -2.45], [-2.3, EL + 1.15, -0.15], 42))]},
  {id: '08', start: f(27.0), end: f(30.9), kind: 'golden', show: LANT, lights: [L.sun(), L.skyFill(), L.steady('lsun', [-3, EL + 2, -1], 0.6, 6, '#ffc890')], cast: [fatherLantern, boyLantern],
    shots: [move(0, f(3.9), cam([-2.05, EL + 1.15, -1.3], [-2.32, EL + 1.38, 0.35], 36), cam([-2.07, EL + 1.15, -1.26], [-2.32, EL + 1.38, 0.35], 32))]},
  {id: '09', start: f(30.9), end: f(33.0), kind: 'golden', show: LANT, lights: [L.sun(), L.skyFill(), L.steady('lsun', [-3, EL + 2, -1], 0.6, 6, '#ffc890')], cast: [fatherLantern, boyLantern],
    shots: [hold1(f(2.1), cam([-4.8, EL + 1.6, 1.9], [-2.3, EL + 1.2, 0.0], 42))]},
  {id: '10', start: f(33.0), end: f(36.6), kind: 'golden', show: LANT, lights: [L.sun(), L.skyFill(), L.steady('lsun', [-3, EL + 2, -1], 0.6, 6, '#ffc890')], cast: [fatherLantern, boyLantern],
    shots: [move(0, f(3.6), cam([-3.7, EL + 1.3, 0.05], [-2.3, EL + 1.0, -0.72], 42), cam([-3.6, EL + 1.28, 0.0], [-2.3, EL + 1.0, -0.72], 38))]},
  {id: '11', start: f(36.6), end: f(38.6), kind: 'dawn', show: ['sea', 'spray', 'headland', 'tower'], lights: [L.grey(), L.skyFill('#8a96a0', 0.4)], cast: [], coast: {wreck: true},
    shots: [move(0, f(2.0), cam([-17, 1.0, 30], [-11, -6.2, 17], 44), cam([-16.6, 0.9, 29.4], [-11, -6.2, 17], 42))]},
  {id: '12', start: f(38.6), end: f(40.7), kind: 'grey', show: EXT_DRY, lights: [L.grey(), L.skyFill('#a0aab0', 0.5)], cast: [inherit],
    shots: [move(0, f(2.1), cam([1.3, 1.75, 6.2], [0.1, 1.35, D.z], 46), cam([1.2, 1.72, 5.9], [0.1, 1.35, D.z], 44))]},
  // Montage: eleven years.
  {id: '13', start: f(40.7), end: f(42.0), kind: 'insideDay', show: IN, lights: [L.steady('day', [5.4, 2.0, -3.6], 1.8, 8, '#d8e0e8'), L.skyFill('#a0aab0', 0.3)], cast: [logDay],
    shots: [hold1(f(1.3), cam([6.6, 1.6, -0.3], [5.1, 1.0, -1.6], 44))]},
  {id: '14', start: f(42.0), end: f(43.3), kind: 'grey', show: ['sea', 'town'], lights: [L.grey(), L.skyFill('#a0aab0', 0.5)], cast: [harbourDad, harbourGirl, fisher, fisher2],
    shots: [move(0, f(1.3), cam([T0[0] + 6, T0[1] + 1.8, T0[2] - 3.5], [T0[0] - 2, T0[1] + 1.0, QUAY_Z + 0.4], 48), cam([T0[0] + 5.6, T0[1] + 1.8, T0[2] - 3.4], [T0[0] - 1.4, T0[1] + 1.0, QUAY_Z + 0.4], 48))]},
  {id: '15', start: f(43.3), end: f(44.5), kind: 'night', show: EXT_DRY, lights: [L.moon(), L.lantern(f(43.3), 1.4), L.street([T0[0] - 10, T0[1] + 5, T0[2] + 6])], cast: [],
    shots: [move(0, f(1.2), cam([-36, -3.0, 118], [0, 10, 0], 40), cam([-35.5, -3.0, 117.5], [0, 10, 0], 40))]},
  {id: '16', start: f(44.5), end: f(45.6), kind: 'night', show: LANT, lights: [L.moon(), L.steady('lens', [0, EL + 1.45, 0], 1.0, 3.5, '#ffe0a0')], cast: [lanternSon], coast: {lamp: [[-100, 0.35]]},
    shots: [hold1(f(1.1), cam([-5.2, EL + 1.75, 1.6], [-2.2, EL + 1.4, 0.3], 44))]},

  // ---- S3. Midnight.
  {id: '17', start: f(45.6), end: f(48.2), kind: 'storm', show: EXT, lights: STORM(f(45.6)), cast: [], handheld: 0.006,
    shots: [move(0, f(2.6), cam([-24, 3.5, -22], [0, 11, 0], 50), cam([-21, 3.2, -19], [0, 11, 0], 48))]},
  {id: '18', start: f(48.2), end: f(50.4), kind: 'inside', show: IN, lights: LIVING(f(48.2)), cast: [hero],
    shots: [move(0, f(2.2), cam([6.85, 1.55, -0.05], [5.1, 1.1, -1.5], 46), cam([6.7, 1.55, -0.15], [5.1, 1.15, -1.5], 44))]},
  {id: '19', start: f(50.4), end: f(54.0), kind: 'storm', show: EXT, lights: STORM(f(50.4)), cast: [], handheld: 0.005,
    shots: [move(0, f(3.6), cam([9, 1.2, 22], [0, 12, 0], 52), cam([8.4, 1.0, 20.5], [0, 12.5, 0], 52))]},
  {id: '20', start: f(54.0), end: f(56.6), kind: 'inside', show: IN, lights: LIVING(f(54.0)), cast: [hero],
    shots: [move(0, f(2.6), cam([5.35, 1.5, -2.3], [5.05, 1.45, -1.1], 52), cam([5.33, 1.5, -2.28], [5.05, 1.48, -1.1], 46))]},
  {id: '21', start: f(56.6), end: f(59.0), kind: 'inside', show: IN, lights: LIVING(f(56.6)), cast: [hero],
    shots: [move(0, f(2.4), cam([4.75, 1.72, -0.35], [5.55, 1.35, -6], 44), cam([4.85, 1.7, -0.5], [5.5, 1.3, -6], 40))]},
  {id: '22', start: f(59.0), end: f(61.0), kind: 'inside', show: IN, lights: LIVING(f(59.0)), cast: [hero],
    shots: [move(0, f(2.0), cam([4.4, 1.6, -0.4], [5.05, 1.58, -1.12], 46), cam([4.45, 1.6, -0.45], [5.05, 1.58, -1.12], 42))]},
  {id: '23', start: f(61.0), end: f(65.0), kind: 'inside', show: IN, lights: TOWER(f(61.0)), cast: [hero],
    shots: [move(0, f(4.0), cam([-1.7, 1.5, 0.5], [2.8, 1.35, 0.3], 52), cam([-1.6, 1.5, 0.6], [1.3, 1.35, 1.6], 50), 'easeInOut')]},

  // ---- S4. His father.
  {id: '24', start: f(65.0), end: f(68.6), kind: 'inside', show: IN, lights: TOWER(f(65.0)), cast: [hero],
    shots: [move(0, f(3.6), cam([-1.95, 1.55, 1.3], [0.9, 1.4, 2.0], 50), cam([-1.85, 1.55, 1.45], [0.6, 1.4, 2.2], 46))]},
  {id: '25', start: f(68.6), end: f(72.6), kind: 'inside', show: IN, lights: TOWER(f(68.6)), cast: [hero],
    shots: [move(0, f(4.0), cam([1.55, 1.68, 1.05], [0.1, 1.4, D.z], 46), cam([1.45, 1.66, 1.18], [0.1, 1.4, D.z], 42))]},
  {id: '26', start: f(72.6), end: f(77.0), kind: 'inside', show: IN, lights: TOWER(f(72.6)), cast: [hero],
    shots: [move(0, f(4.4), cam([0.05, 1.68, 2.55], [0.75, 1.62, 1.95], 44), cam([0.1, 1.68, 2.5], [0.75, 1.62, 1.95], 40))]},
  {id: '27', start: f(77.0), end: f(81.5), kind: 'inside', show: IN, lights: TOWER(f(77.0)), cast: [hero],
    shots: [move(0, f(4.5), cam([-1.6, 1.4, 1.6], [0.45, 1.3, 2.25], 48), cam([-1.45, 1.4, 1.75], [0.4, 1.3, 2.3], 44))]},
  {id: '28', start: f(81.5), end: f(83.4), kind: 'inside', show: IN, lights: TOWER(f(81.5)), cast: [hero],
    shots: [hold1(f(1.9), cam([0.12, 1.66, 2.55], [0.75, 1.62, 1.95], 42))]},
  {id: '29', start: f(83.4), end: f(88.6), kind: 'inside', show: IN, lights: TOWER(f(83.4)), cast: [hero],
    shots: [move(0, f(5.2), cam([1.4, 1.7, 1.0], [0.0, 1.35, D.z], 46), cam([1.3, 1.68, 1.12], [0.0, 1.35, D.z], 40))]},
  {id: '30', start: f(88.6), end: f(92.0), kind: 'inside', show: IN, lights: TOWER(f(88.6)), cast: [hero],
    shots: [move(0, f(3.4), cam([0.0, 1.66, 2.5], [0.75, 1.62, 1.95], 44), cam([0.05, 1.66, 2.48], [0.75, 1.62, 1.95], 38))]},
  {id: '31', start: f(92.0), end: f(95.0), kind: 'inside', show: IN, lights: TOWER(f(92.0)), cast: [hero],
    shots: [move(0, f(3.0), cam([-1.9, 1.5, 1.0], [0.8, 1.3, 2.0], 52), cam([-1.85, 1.5, 0.95], [1.1, 1.3, 1.6], 52))]},

  // ---- S5. The voices.
  {id: '32', start: f(95.0), end: f(97.3), kind: 'inside', show: IN, lights: TOWER(f(95.0)), cast: [hero], handheld: 0.008,
    shots: [move(0, f(2.3), cam([-2.2, 1.6, -0.9], [0.8, 1.2, 1.6], 56), cam([-2.0, 1.6, -0.8], [-2.4, 1.2, 0.6], 56), 'easeInOut')]},
  {id: '33', start: f(97.3), end: f(100.4), kind: 'storm', show: ['sea', 'spray', 'headland', 'tower', 'rain'], lights: [L.moon(), flashLight(f(97.3)), L.skyFill('#3a4a60', 0.4), L.steady('bkwin', [0.6, 2.0, 3.6], 0.3, 4, '#ff9a40')], cast: [], handheld: 0.006,
    fog: {color: '#1a242a', near: 3, far: 60},
    shots: [move(0, f(3.1), cam([3.5, 1.1, 8.5], [8, 0.5, 18], 50), cam([3.8, 1.0, 9.0], [8.5, 0.3, 19], 48))]},
  {id: '34', start: f(100.4), end: f(103.0), kind: 'inside', show: IN, lights: GENR(f(100.4)), cast: [hero], handheld: 0.012,
    shots: [move(0, f(2.6), cam([-4.9, 1.65, -0.7], [-3.6, 1.38, -1.95], 54), cam([-4.8, 1.62, -0.8], [-3.6, 1.38, -1.95], 50))]},
  {id: '35', start: f(103.0), end: f(105.4), kind: 'inside', show: IN, lights: GENR(f(103.0)), cast: [hero], handheld: 0.012,
    shots: [move(0, f(2.4), cam([-4.45, 1.6, -1.92], [-3.5, 1.62, -1.45], 50), cam([-4.4, 1.6, -1.9], [-3.5, 1.62, -1.45], 46))]},
  {id: '36', start: f(105.4), end: f(107.6), kind: 'inside', show: IN, lights: GENR(f(105.4)), cast: [hero], handheld: 0.012,
    shots: [move(0, f(2.2), cam([-4.6, 1.75, -0.6], [-3.7, 1.25, -2.0], 50), cam([-4.5, 1.72, -0.65], [-3.7, 1.25, -2.0], 46))]},
  {id: '37', start: f(107.6), end: f(109.6), kind: 'inside', show: IN, lights: GENR(f(107.6)), cast: [hero], handheld: 0.006,
    shots: [move(0, f(2.0), cam([-6.6, 1.75, 1.4], [-3.8, 1.3, -1.6], 54), cam([-6.4, 1.75, 1.3], [-3.8, 1.3, -1.6], 52))]},
  {id: '38', start: f(109.6), end: f(112.2), kind: 'storm', show: EXT, lights: STORM(f(109.6)), cast: [], handheld: 0.004,
    shots: [move(0, f(2.6), cam([30, 2.0, 6], [0, 14, 0], 50), cam([28, 1.8, 5.5], [0, 14.5, 0], 48))]},
  {id: '39', start: f(112.2), end: f(115.0), kind: 'inside', show: IN, lights: GENR(f(112.2)), cast: [hero],
    shots: [move(0, f(2.8), cam([-4.9, 1.6, 0.6], [-3.0, 1.4, -1.8], 50), cam([-4.7, 1.6, 0.4], [-3.0, 1.45, -1.8], 44))]},
  {id: '40', start: f(115.0), end: RING[0] + 20, kind: 'inside', show: IN, lights: TOWER(f(115.0)), cast: [hero],
    shots: [move(0, 1, cam([1.85, 1.6, -0.7], [-1.6, 1.2, 1.2], 54), cam([1.95, 1.6, -0.55], [-0.4, 1.25, 1.8], 52))]},

  // ---- S6. The phone (revised ending: everything stays on him, inside the lighthouse).
  {id: '41', start: RING[0] + 20, end: LIFT + 30, kind: 'inside', show: IN, lights: LIVING(RING[0] + 20), cast: [hero],
    shots: [move(0, 1, cam([6.1, 1.6, 0.2], [3.9, 1.4, 1.5], 50), cam([5.7, 1.6, 0.5], [4.45, 1.45, 2.1], 46), 'easeInOut')]},
  {id: '42', start: LIFT + 30, end: ph0('d02r') - 4, kind: 'inside', show: IN, lights: LIVING(LIFT + 30), cast: [hero],
    shots: [move(0, 1, cam([4.78, 1.62, 0.72], [4.42, 1.56, 1.96], 46), cam([4.75, 1.62, 0.8], [4.42, 1.56, 1.96], 43))]},
  {id: '43', start: ph0('d02r') - 4, end: ph0('d03r') - 4, kind: 'inside', show: IN, lights: LIVING(ph0('d02r') - 4), cast: [hero],
    shots: [move(0, 1, cam([4.68, 1.64, 0.98], [4.42, 1.6, 1.96], 42), cam([4.66, 1.64, 1.04], [4.42, 1.6, 1.96], 39))]},
  {id: '44', start: ph0('d03r') - 4, end: ph0('n12') + 8, kind: 'inside', show: IN, lights: LIVING(ph0('d03r') - 4), cast: [hero],
    shots: [move(0, 1, cam([4.72, 1.63, 0.9], [4.42, 1.6, 1.96], 40), cam([4.62, 1.63, 1.16], [4.42, 1.61, 1.96], 35), 'easeInOut')]},
  {id: '45', start: ph0('n12') + 8, end: ph0('h04') - 4, kind: 'inside', show: IN, lights: LIVING(ph0('n12') + 8), cast: [hero],
    shots: [move(0, 1, cam([5.02, 1.62, 0.98], [4.42, 1.58, 1.95], 42), cam([4.9, 1.62, 1.12], [4.42, 1.58, 1.95], 38))]},
  {id: '46', start: ph0('h04') - 4, end: ph0('e01') - 2, kind: 'inside', show: IN, lights: LIVING(ph0('h04') - 4), cast: [hero], handheld: 0.009,
    shots: [move(0, 1, cam([4.66, 1.64, 1.06], [4.42, 1.6, 1.96], 38), cam([4.63, 1.64, 1.14], [4.42, 1.6, 1.96], 35))]},
  {id: '47', start: ph0('e01') - 2, end: BLACK, kind: 'inside', show: IN, lights: LIVING(ph0('e01') - 2), cast: [hero], handheld: 0.002,
    shots: [move(0, 1, cam([4.6, 1.63, 1.22], [4.41, 1.61, 1.96], 33), cam([4.54, 1.62, 1.38], [4.41, 1.61, 1.96], 30))]},
  {id: '49', start: BLACK, end: END, kind: 'black', show: [], lights: [], shots: [hold1(1, cam([0, 1.6, 0], [0, 1.6, -1], 40))], cast: []},
];

export const theLighthouseScenes: SceneSpec[] = SEGS.map(seg);

// ---------------------------------------------------------------- sound (episode frames)

/** Voice activity for ducking: 1 while anyone speaks (gentle attack and release). */
const DUCK: [number, number][] = [[-10, 0]];
for (const v of VOICE) {
  const sp = TIMING[v.id].speech ?? [0, TIMING[v.id].duration];
  const a = fn(v.at + sp[0]);
  const b = fn(v.at + sp[1]);
  const last = DUCK[DUCK.length - 1][0];
  if (a - 6 <= last + 1) DUCK.pop();
  else DUCK.push([a - 6, 0]);
  DUCK.push([a, 1], [b + 4, 1], [b + 16, 0]);
}

/** The mix (revision): beds 10–14 dB lower than before, ducked under speech, faded at bed changes. */
const BED = {waves: 0.25, rain: 0.5, wind: 0.6, thunder: 0.3};
const fx = (id: string, start: number, volume = 1, duration?: number, loop = false): SoundCue => ({src: `audio/lighthouse/${id}.wav`, start, volume, duration, ...(loop ? {loop: true} : {})});
const bed = (c: SoundCue, duck = 0.5, fade = 8): SoundCue => ({...c, duck, fadeIn: fade, fadeOut: fade});
const LOOPED = new Set(['wind-low', 'room-tone', 'heartbeat', 'ambience-drone']);
const sfx = (src: string, start: number, volume = 1, duration?: number): SoundCue => ({src: `audio/${src}.wav`, start, volume, duration, ...(LOOPED.has(src) && duration ? {loop: true} : {})});
/** Storm outside, heard from inside (muffled versions are prepared as -in files). */
const stormIn = (a: number, b: number, k = 1): SoundCue[] => [bed(fx('x-rain-in', a, 0.55 * BED.rain * k, b - a, true)), bed(fx('x-waves-in', a, 0.5 * BED.waves * k, b - a, true)), bed(sfx('wind-low', a, 0.22 * BED.wind * k, b - a))];
const stormOut = (a: number, b: number, k = 1): SoundCue[] => [bed(fx('x-rain', a, 0.42 * BED.rain * k, b - a, true)), bed(fx('x-waves', a, 0.62 * BED.waves * k, b - a, true)), bed(sfx('wind-low', a, 0.3 * BED.wind * k, b - a))];
const thunder = (): SoundCue[] =>
  FLASHES.filter((fr) => fr < LIFT).map((fr, i) => bed(fx('x-thunder', fr + 12 + (i % 3) * 8, BED.thunder * (fr < f(11) || (fr > f(46) && fr < f(48)) || (fr > f(109) && fr < f(112)) ? 0.5 : 0.3), 150), 0.7, 4));
const DOOR_KNOCKS = KNOCKS.map((k) => fx('x-knock1', k - 2, 0.85));
const STEPS = [fx('x-steps6', f(56.0), 0.38), fx('x-steps4', f(58.95), 0.55)];
const FOG_VOICES: [string, number, number][] = [
  ['v01w', 96.2, 0.55], ['v04w', 98.1, 0.5], ['v02w', 99.6, 0.5], ['v05w', 101.3, 0.55], ['v03w', 102.4, 0.5],
  ['v01w', 103.5, 0.45], ['v04w', 104.4, 0.5], ['v02w', 105.3, 0.55], ['v05w', 106.1, 0.6], ['v03w', 106.7, 0.55],
];
/** During the call the storm and machinery fall away (to this level), then nothing after the click. */
const CALL = LIFT + 10;

export const theLighthouse: EpisodeSpec = {
  id: 'TheLighthouse',
  title: '005: The Lighthouse',
  fps: FPS,
  scenes: theLighthouseScenes,
  audio: {
    duck: DUCK,
    sfx: [
      ...VOICE.map((v) => fx(v.id, fn(v.at), 1)),
      // The father's cough at the door: the same cough as the flashback.
      fx('x-cough-door', f(71.0), 1),
      // ---- S1: storm outside, then inside by the door.
      ...stormOut(0, f(7.4), 1),
      {...fx('x-creak', f(1.0), 0.18), duck: 0.5},
      ...stormIn(f(7.4), f(11.2)),
      // ---- S2: a calm golden evening (gentle sea, wind), the lamp mechanism.
      bed(fx('x-waves', f(11.2), 0.2 * BED.waves * 1.4, f(36.6) - f(11.2), true)),
      bed(sfx('wind-low', f(11.2), 0.12 * BED.wind, f(36.6) - f(11.2))),
      bed(fx('x-lamp', f(14.6), 0.16, f(33.0) - f(14.6), true), 0.4),
      bed(fx('x-waves', f(36.6), 0.3 * BED.waves * 1.4, f(40.7) - f(36.6), true)),
      bed(sfx('wind-low', f(36.6), 0.2 * BED.wind, f(40.7) - f(36.6))),
      bed(sfx('room-tone', f(40.7), 0.18, f(42.0) - f(40.7))),
      bed(fx('x-waves', f(42.0), 0.2 * BED.waves * 1.4, f(45.6) - f(42.0), true)),
      // ---- S3: the storm at midnight; the generator running, then dying.
      ...stormOut(f(45.6), f(48.2), 1),
      ...stormIn(f(48.2), f(50.4)),
      bed(fx('x-genrun', f(48.2), 0.16, GEN_DIE - f(48.2), true), 0.3),
      {...fx('x-gendie', GEN_DIE, 0.22), duck: 0.55},
      ...stormOut(f(50.4), f(54.0), 0.9),
      ...stormIn(f(54.0), f(65.0), 0.8),
      {...sfx('sting-low', POWER_OFF + 4, 0.14), duck: 0.5},
      ...STEPS,
      ...DOOR_KNOCKS,
      // ---- S4: at the door. The storm recedes under the voices.
      ...stormIn(f(65.0), f(95.0), 0.7),
      bed(sfx('heartbeat', f(72.6), 0.12, f(95) - f(72.6)), 0.4),
      bed(sfx('ambience-drone', f(65.0), 0.1, f(95) - f(65.0)), 0.4),
      // ---- S5: voices from the fog; the generator; silence.
      ...stormIn(f(95.0), f(97.3), 0.85),
      ...stormOut(f(97.3), f(100.4), 0.75),
      ...stormIn(f(100.4), CATCH, 0.85),
      ...FOG_VOICES.map(([id, s, v]) => ({...fx(id, f(s), v * 0.85, Math.max(1, CATCH - f(s))), duck: 0.6})),
      bed(sfx('heartbeat', f(95), 0.16, CATCH - f(95)), 0.4),
      fx('x-crank', CRANK[0], 0.6),
      fx('x-crank', CRANK[1], 0.65),
      {...fx('x-catch', CRANK[2], 0.5, fn(at('n10')) + 24 - CRANK[2]), fadeOut: 24, duck: 0.5},
      bed(fx('x-genrun', CATCH + 20, 0.16, CALL - CATCH - 20, true), 0.35),
      bed(fx('x-genrun', CALL, 0.07, HANGUP - CALL, true), 0.3, 20),
      ...stormIn(CATCH, f(109.6), 0.45),
      ...stormOut(f(109.6), f(112.2), 0.5),
      ...stormIn(f(112.2), CALL, 0.5),
      ...stormIn(CALL, HANGUP, 0.22),
      bed(fx('x-lamp', CATCH + 10, 0.07, HANGUP - CATCH - 10, true), 0.3),
      // ---- S6: the phone. Quiet, close; no stingers. The line clicks dead and the film cuts.
      fx('x-phone', RING[0], 0.6, Math.min(66, LIFT - RING[0])),
      ...(RING[1] < LIFT ? [fx('x-phone', RING[1], 0.6, LIFT - RING[1])] : []),
      bed(sfx('heartbeat', FREEZE, 0.08, HANGUP - FREEZE), 0, 30),
      fx('x-hangup', HANGUP - 4, 0.55, BLACK - HANGUP + 2),
      ...thunder(),
    ],
  },
};
