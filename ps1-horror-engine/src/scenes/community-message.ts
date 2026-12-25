import {SG} from '../engine/environments/SnowTown';
import type {CameraKey, CameraShot, CharacterAction, CharacterInstance, EpisodeSpec, LightSpec, SceneSpec, SoundCue, Vec3} from '../engine/types';
import {TIMING} from './community-timing';

/**
 * LostPolygon Studios: Christmas, a message to our community.
 *
 * One continuous selfie-vlog take in the 006 living room. Danny (in the studio T-shirt) sits in
 * front of the lit tree and the snowy window, holding his phone at arm's length in his right hand.
 * The camera is that phone: one fixed key per frame from a smooth handheld drift, and his right
 * hand follows the same path. Mark's ElevenLabs lines drive the mouth. Ends as his left hand
 * reaches for the lens.
 */

const FPS = 30;
const fr = (s: number) => Math.round(s * FPS);

// ---------------------------------------------------------------- voice timeline (seconds)

/** Lines in order, and the pause before each (natural breaths between thoughts). */
const PLAN: [string, number][] = [
  ['c01', 0.9],
  ['c02', 1.0],
  ['c03', 0.85],
  ['c04', 1.05],
  ['c05', 0.95],
  ['c06', 1.15],
  ['c07', 0.9],
  ['c08', 1.25],
  ['c09', 0.8],
  ['c10', 1.6], // the beat before the last line: he pauses, smiles
];
const AT: Record<string, number> = {};
{
  let t = 0;
  for (const [id, gap] of PLAN) {
    t += gap + 0.25;
    AT[id] = t;
    t += TIMING[id].duration;
  }
}
const sp = (id: string) => TIMING[id].speech ?? [0, TIMING[id].duration];
const s0 = (id: string) => AT[id] + sp(id)[0];
const s1 = (id: string) => AT[id] + sp(id)[1];

/** The end: a smile after the last word, then the reach for the lens; the recording stops. */
const REACH0 = s1('c10') + 0.55;
const END = fr(REACH0 + 0.75);

// ---------------------------------------------------------------- layout

/** Where he sits (x, z), facing -Z: the tree and the window are behind him. */
const SEAT: [number, number] = [0.85, -11.45];
const HEAD: Vec3 = [SEAT[0], 1.2, SEAT[1] - 0.06];
/** Phone (camera) rest position: arm's length, a little above his eyes, toward his right hand (+X). */
const LENS0: Vec3 = [SEAT[0] + 0.1, 1.24, SEAT[1] - 0.76];

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const wob = (t: number, f: number, p: number) => Math.sin(2 * Math.PI * f * t + p);

/** Framing adjustments: small, slow resets of the phone (seconds, [dx, dy, dz]). */
const ADJUST: [number, Vec3][] = [
  [8.5, [-0.012, 0.018, 0.0]],
  [19.0, [0.01, -0.01, 0.025]],
  [33.5, [0.006, 0.012, -0.015]],
  [47.0, [-0.01, -0.008, 0.01]],
];

/** Phone position at episode frame f (before the reach at the end). */
const lensAt = (f: number): Vec3 => {
  const t = f / FPS;
  let x = LENS0[0] + 0.009 * wob(t, 0.11, 0.3) + 0.005 * wob(t, 0.29, 1.7) + 0.0018 * wob(t, 1.3, 0.2);
  let y = LENS0[1] + 0.008 * wob(t, 0.09, 2.1) + 0.004 * wob(t, 0.37, 0.4) + 0.0015 * wob(t, 1.7, 2.6);
  let z = LENS0[2] + 0.006 * wob(t, 0.07, 4.0) + 0.003 * wob(t, 0.23, 1.1);
  let sum: Vec3 = [0, 0, 0];
  for (const [at, d] of ADJUST) {
    const k = smooth(at, at + 0.7, t);
    sum = [sum[0] + d[0] * k, sum[1] + d[1] * k, sum[2] + d[2] * k];
  }
  // As his left hand comes in to stop the recording, the phone tips a touch toward it.
  const r = smooth(REACH0, REACH0 + 0.6, t);
  x += sum[0] - 0.01 * r;
  y += sum[1] - 0.008 * r;
  z += sum[2];
  return [x, y, z];
};

const camAt = (f: number): CameraKey => {
  const t = f / FPS;
  const p = lensAt(f);
  const look: Vec3 = [HEAD[0] + 0.012 * wob(t, 0.13, 0.9) + 0.006 * wob(t, 0.41, 2.2), HEAD[1] - 0.2 + 0.01 * wob(t, 0.17, 1.4), HEAD[2]];
  return {position: p, lookAt: look, fov: 64, near: 0.03, roll: 1.2 * wob(t, 0.08, 0.5) + 0.6 * wob(t, 0.31, 2.0)};
};

// ---------------------------------------------------------------- performance

const speak = (id: string): CharacterAction => ({type: 'speak', start: fr(AT[id]), end: fr(AT[id] + TIMING[id].duration), envelope: TIMING[id].envelope!, gain: 0.62});

/** Left-hand gesture toward a point in front of him (world), held for a beat. */
const gesture = (t0: number, t1: number, dx: number, y: number, dz: number, amount = 0.75, blend = 9): CharacterAction => ({
  type: 'reach',
  start: fr(t0),
  end: fr(t1),
  side: 'left',
  target: [SEAT[0] + dx, y, SEAT[1] + dz],
  amount,
  blend,
  ik: true,
});

/** Head: at the lens, except for a few thoughtful glances away. */
const LOOKS: [number, number, Vec3][] = (() => {
  const lens: Vec3 = [LENS0[0], LENS0[1] - 0.02, LENS0[2]];
  const g1: [number, number, Vec3] = [s0('c03') - 0.25, s0('c03') + 1.0, [SEAT[0] - 0.45, 0.85, SEAT[1] - 1.6]]; // "Honestly..." looks down and away
  const g2: [number, number, Vec3] = [s0('c05') + 0.1, s0('c05') + 1.6, [SEAT[0] - 0.55, 1.75, SEAT[1] - 1.8]]; // "your theories" thinking, up
  const g3: [number, number, Vec3] = [s0('c07') + 0.0, s0('c07') + 0.8, [SEAT[0] + 0.5, 1.12, SEAT[1] - 1.6]]; // "only getting started" glance aside
  const glances = [g1, g2, g3];
  const out: [number, number, Vec3][] = [];
  let t = 0;
  for (const g of glances) {
    out.push([t, g[0], lens], g);
    t = g[1];
  }
  out.push([t, END / FPS + 1, lens]);
  return out;
})();

const DANNY: CharacterInstance = {
  id: 'danny',
  character: 'lpTee',
  position: SEAT,
  heading: 0,
  actions: [
    {type: 'sit', start: -30, end: END + 30, transition: 1, seatHeight: 0.46},
    ...LOOKS.map(([a, b, target]): CharacterAction => ({type: 'lookAt', start: fr(a), end: fr(b), target, blend: 14, maxYaw: 35})),
    // Right hand holds the phone (the camera), just behind the lens and below it.
    {type: 'reach', start: -30, end: END + 30, side: 'right', target: LENS0, follow: (f: number) => {
      const p = lensAt(f);
      return [p[0] + 0.16, p[1] - 0.3, p[2] - 0.05];
    }, amount: 1, blend: 1, ik: true},
    ...PLAN.map(([id]) => speak(id)),
    // Gestures (left hand), on the meaning of each line.
    gesture(s0('c02') + 3.6, s0('c02') + 6.2, -0.14, 0.88, -0.4, 0.7), // "thousands of you" (open toward the lens)
    gesture(s0('c04') + 3.7, s0('c04') + 6.4, -0.12, 0.9, -0.32, 0.65, 12), // "your support means..." open hand
    gesture(s0('c06') + 2.4, s0('c06') + 4.4, -0.13, 0.9, -0.38, 0.6), // "a small taste"
    gesture(s0('c07') + 1.1, s0('c07') + 3.6, -0.16, 0.86, -0.38, 0.55), // "grateful"
    gesture(s0('c08') + 1.6, s0('c08') + 3.8, -0.12, 0.9, -0.42, 0.7), // "Merry Christmas to you and your families"
    // The end: he reaches for the lens to stop recording (the hand stops short of the glass).
    {type: 'reach', start: fr(REACH0), end: END + 30, side: 'left', target: [LENS0[0] - 0.035, LENS0[1] - 0.03, LENS0[2] + 0.17], amount: 1, blend: 18, ik: true},
    // Leans: settling in, a little energy on the hopeful lines, toward the lens at the end.
    {type: 'lean', start: fr(s0('c06')), end: fr(s1('c07') + 0.3), amount: 0.1, blend: 25},
    {type: 'lean', start: fr(REACH0 - 0.1), end: END + 30, amount: 0.22, blend: 16},
    // Smiles: warm, sincere; small and mischievous at the end.
    {type: 'smile', start: fr(s0('c01') - 0.4), end: fr(s0('c01') + 1.2), amount: 0.45, blend: 12},
    {type: 'smile', start: fr(s0('c03') + 0.6), end: fr(s1('c03') + 0.7), amount: 0.4, blend: 12},
    {type: 'smile', start: fr(s1('c05') - 0.6), end: fr(s0('c06') + 0.8), amount: 0.25, blend: 15},
    {type: 'smile', start: fr(s0('c07') + 0.8), end: fr(s1('c07') + 0.5), amount: 0.3, blend: 15},
    {type: 'smile', start: fr(s0('c08') + 1.4), end: fr(s1('c09') + 0.3), amount: 0.5, blend: 12},
    {type: 'smile', start: fr(s1('c09') + 0.55), end: fr(s0('c10') + 0.2), amount: 0.42, blend: 8}, // the beat: a sly smile
    {type: 'smile', start: fr(s0('c10') + 0.2), end: fr(s1('c10')), amount: 0.2, blend: 6},
    {type: 'smile', start: fr(s1('c10')), end: END + 30, amount: 0.5, blend: 8},
  ],
};

// ---------------------------------------------------------------- lights

const LIGHTS: LightSpec[] = [
  {id: 'fire', position: [-4.2, 0.6, -12], color: '#ff8a3a', intensity: 1.6, range: 6.5, flicker: 'candle'},
  {id: 'tree', position: [1.4, 1.3, -10.9], color: '#ffb080', intensity: 0.85, range: 3.8},
  {id: 'lamp', position: [0.4, 1.2, -13.9], color: '#ffc890', intensity: 0.9, range: 5},
  {id: 'ceil', position: [-1.2, 2.5, -12], color: '#ffd8b0', intensity: 0.5, range: 5},
  // Soft warm fill from the room behind the phone, so his face and the shirt read clearly.
  {id: 'fill', position: [SEAT[0] + 0.35, 1.55, SEAT[1] - 1.3], color: '#ffe2c4', intensity: 0.75, range: 2.6},
  {id: 'moon', position: [-20, 60, 30], color: '#9ab0d8', intensity: 0.7, range: 200},
];

// ---------------------------------------------------------------- scene

export const communityMessageScene: SceneSpec = {
  id: 'CommunityMessage-take',
  live: true,
  fps: FPS,
  durationInFrames: END,
  width: 1080,
  height: 1920,
  environment: {
    type: 'snowTown',
    params: {
      show: ['town', 'interior', 'sky', 'snow'],
      snow: () => 0.75,
      whiteout: () => 0,
      fingers: 1e9,
      skyGlass: () => 0,
      unwrap: () => 1,
      curtains: () => 1,
    },
    ambient: '#4c4452',
    ambientIntensity: 1,
    fog: {color: '#1a2438', near: 30, far: 160, sheets: 0} as never,
    background: '#0c1220',
    lights: LIGHTS,
  },
  characters: [DANNY],
  camera: {
    far: 150,
    handheld: 0,
    shots: Array.from({length: END}, (_, f): CameraShot => ({type: 'fixed', start: f, end: f + 1, ...camAt(f)})),
  },
  look: {pixelation: 2, vertexSnap: 1.0, affine: 0.4, fadeIn: 0, fadeOut: 0, captions: 'pixel', exposure: 1.3},
};

// ---------------------------------------------------------------- sound

const DUCK: [number, number][] = [[-10, 0]];
for (const [id] of PLAN) {
  const a = fr(s0(id)), b = fr(s1(id));
  DUCK.push([a - 6, 0], [a, 1], [b + 4, 1], [b + 14, 0]);
}
const fx = (id: string, start: number, volume = 1, duration?: number, loop = false): SoundCue => ({src: `audio/community/${id}.wav`, start, volume, duration, ...(loop ? {loop: true} : {})});

export const communityMessage: EpisodeSpec = {
  id: 'CommunityMessage',
  title: 'LostPolygon Studios: A Message to Our Community',
  fps: FPS,
  live: true,
  scenes: [communityMessageScene],
  audio: {
    duck: DUCK,
    sfx: [
      ...PLAN.map(([id]) => fx(id, fr(AT[id]), 1)),
      {...fx('x-room', 0, 0.1, END, true), duck: 0.3},
      {...fx('x-fire', 0, 0.16, END, true), duck: 0.45},
      {...fx('x-winter', 0, 0.12, END, true), duck: 0.4},
      {...fx('x-cloth', 4, 0.35), duck: 0.3},
      {...fx('x-cloth', fr(REACH0) - 2, 0.4), duck: 0.3},
      fx('x-click', END - 2, 0.45),
    ],
  },
};

export const COMMUNITY_DEBUG = {AT, END, REACH0, SEAT, LENS0, HEAD, SG};
