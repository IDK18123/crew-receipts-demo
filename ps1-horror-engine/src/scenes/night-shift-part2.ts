import {OFFICE} from '../engine/environments/SecurityOffice';
import type {SceneSpec, Vec3} from '../engine/types';
import {nightShiftPart1} from './night-shift-part1';

/**
 * THE NIGHT SHIFT — Part 2 of 4 (15 s)
 *
 * Continues directly from Part 1. The radio crackles; the guard flinches and
 * reaches for it. It transmits by itself: "Don't turn around." He freezes.
 * On CAM 02 the double now stands right under the camera, staring into it.
 * We drift up behind the guard... and the office door handle starts to turn.
 * Cut before the door opens.
 *
 * Same world as Part 1 (office at origin, Hall B at x = +50, lot at x = -50).
 * The environment is reused from Part 1 read-only; only the per-shot
 * behaviour (radio, door handle, monitor glitches) differs.
 */

const HALL: Vec3 = [50, 0, 0];
const CAM02: Vec3 = [HALL[0] + 0.85, 2.45, 0.6];
const DOUBLE_SCREEN = OFFICE.screen(0, 1);
/** Radio handset on the desk (left of the monitor bank). */
const RADIO: Vec3 = [-0.98, 0.9, -1.15];
/** Inside face of the office door handle. */
const HANDLE: Vec3 = [0.64, 1.0, 2.14];

const p1Env = nightShiftPart1.environment;
const p1Params = p1Env.params as {monitors: {label: string; glitches?: [number, number][]}[]};

export const nightShiftPart2: SceneSpec = {
  id: 'NightShiftPart2',
  title: 'The Night Shift — Part 2',
  fps: 30,
  durationInFrames: 450,

  environment: {
    ...p1Env,
    // Same lights as Part 1, except the (off-screen) parking-lot lamp is swapped
    // for a dim light by the office door for the final close-up.
    lights: p1Env.lights.map((l) =>
      l.id === 'lotLamp'
        ? {id: 'doorSpill', position: [0.7, 1.5, 1.55] as Vec3, color: '#8090a0', intensity: 1.6, range: 1.9, flicker: 'flicker' as const, seed: 9}
        : l,
    ),
    params: {
      ...p1Env.params,
      // Story time picks up where Part 1 left off (03:07:12 + 15 s).
      clock: '03:07:27',
      monitors: p1Params.monitors.map((m) =>
        m.label.startsWith('CAM 02') ? {...m, glitches: [[240, 244], [331, 334]] as [number, number][]} : {...m},
      ),
      radio: {crackle: [[12, 62]], active: [[120, 232]]},
      doorHandle: {start: 405, end: 450, turn: 0.8},
      doorWindowLight: 'doorSpill',
    },
  },

  characters: [
    {
      id: 'guard',
      character: 'guard',
      position: [0, -0.2],
      heading: 0,
      actions: [
        {type: 'sit', start: -30, end: 480, transition: 1, seatHeight: 0.47},
        // Picks up Part 1's final pose: leaning in, head tilted, eyes on CAM 02...
        {type: 'lean', start: -30, end: 30, amount: 0.95, tilt: 12, blend: 20},
        {type: 'lookAt', start: -30, end: 50, target: DOUBLE_SCREEN, blend: 25},
        // 0.4 s: the radio crackles. He jolts upright and snaps round to it.
        {type: 'flinch', start: 14, end: 60, strength: 1, decay: 24},
        {type: 'lean', start: 10, end: 480, amount: 0.35, blend: 25},
        {type: 'lookAt', start: 25, end: 400, target: RADIO, blend: 25},
        // 1.5–4 s: slowly reaches for it... and stops dead when it speaks.
        {type: 'reach', start: 45, end: 480, side: 'left', target: [-1.0, 0.86, -1.1], amount: 0.8, blend: 75},
        // 4 s on: frozen, frightened.
        {type: 'expression', start: 128, end: 480, fear: 1, blend: 20},
        // 12.5 s: the smallest turn of the head, as if he senses something behind him.
        {type: 'lookAt', start: 375, end: 480, target: [0.57, 1.15, -1.0], blend: 30},
      ],
    },
    {
      id: 'double',
      character: 'guard',
      position: [HALL[0], -2.0],
      heading: 180,
      actions: [
        {type: 'stand', start: 0, end: 450},
        {type: 'lookAt', start: -30, end: 480, target: CAM02, blend: 1},
        // While nobody is watching the screen (6.7 s), he is suddenly much closer.
        {type: 'walk', start: 200, end: 201, to: [HALL[0] + 0.35, -1.25]},
        {type: 'turn', start: 201, end: 202, heading: -164.9},
      ],
    },
  ],

  dialogue: [
    // The radio "speaks": caption only, the audio is garbled static (no voice).
    {speaker: 'radio', text: "Don't turn around.", start: 125, end: 228, y: 78},
  ],

  camera: {
    handheld: 0.008,
    shots: [
      // 0–4 s: medium-wide from the filing cabinet side: guard and the radio in one frame.
      {type: 'fixed', start: 0, end: 120, position: [1.25, 1.45, -0.45], lookAt: [-0.4, 0.95, -0.62], fov: 72},
      // 4–8 s: front-left on his face as the radio speaks; he freezes.
      {type: 'track', start: 120, end: 240, position: [-0.35, 1.32, -1.05], target: 'guard', fov: 52, offset: [0, -0.14, 0]},
      // 8–12 s: back on CAM 02. He is right under the camera now.
      {
        type: 'move',
        start: 240,
        end: 360,
        from: {position: [DOUBLE_SCREEN[0] + 0.01, DOUBLE_SCREEN[1] - 0.01, -0.72], lookAt: DOUBLE_SCREEN, fov: 42},
        to: {position: [DOUBLE_SCREEN[0], DOUBLE_SCREEN[1], -0.84], lookAt: DOUBLE_SCREEN, fov: 38},
        ease: 'linear',
      },
      // 12–13.8 s: slow drift towards him from behind, from the doorway.
      {
        type: 'move',
        start: 360,
        end: 414,
        from: {position: [0.85, 1.65, 1.95], lookAt: [0, 1.1, -0.4], fov: 55},
        to: {position: [0.35, 1.47, 0.9], lookAt: [0, 1.1, -0.4], fov: 55},
        ease: 'linear',
      },
      // 13.8–15 s: the door handle, turning by itself. Hard cut before it opens.
      {type: 'fixed', start: 414, end: 450, position: [0.72, 1.3, 1.0], lookAt: [0.83, 1.3, HANDLE[2]], fov: 50},
    ],
  },

  audio: {
    ambience: {src: 'audio/ambience-drone.wav', volume: 0.35, fadeIn: 1, fadeOut: 1},
    sfx: [
      // Room tone continues from Part 1.
      {src: 'audio/fluorescent-buzz.wav', start: 0, volume: 0.35},
      {src: 'audio/vent-hum.wav', start: 0, volume: 0.5},
      {src: 'audio/crt-static.wav', start: 0, volume: 0.18},
      // Slowly rising tension under everything.
      {src: 'audio/riser.wav', start: 0, volume: 0.5},
      // The radio.
      {src: 'audio/radio-crackle.wav', start: 12, volume: 0.85},
      {src: 'audio/radio-squelch.wav', start: 120, volume: 0.7},
      {src: 'audio/radio-transmission.wav', start: 123, volume: 0.75},
      {src: 'audio/radio-squelch.wav', start: 232, volume: 0.6},
      // CAM 02 interference.
      {src: 'audio/crt-burst.wav', start: 240, volume: 0.45},
      {src: 'audio/crt-burst.wav', start: 331, volume: 0.35},
      // Behind him: the handle.
      {src: 'audio/door-rattle.wav', start: 405, volume: 0.85},
    ],
  },

  // Continuous with Part 1: no fade in; hard cut out before the door opens.
  look: {fadeIn: 0, fadeOut: 0},
};
