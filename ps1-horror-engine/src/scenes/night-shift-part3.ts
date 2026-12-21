import {OFFICE, OFFICE_DOOR} from '../engine/environments/SecurityOffice';
import type {LightSpec, SceneSpec, Vec3} from '../engine/types';
import {nightShiftPart1} from './night-shift-part1';

/**
 * THE NIGHT SHIFT — Part 3 of 4 (15 s)
 *
 * Continues from Part 2. The guard opens the office door onto an empty
 * service corridor and steps out. The ceiling lights die one by one from the
 * far end towards him. His radio crackles: "Why did you leave the room?"
 * He turns back... and through the doorway sees himself, sitting in his chair,
 * watching the monitors. Cut to black.
 *
 * World: office at origin (same as Parts 1–2); the corridor attaches to the
 * outside of the office door (doorway x 0.54–1.46 at z = 2.2) and runs +Z to
 * fire doors at z = 15. Hall B / lot remain far away for the CCTV feeds.
 */

const DOUBLE_SCREEN = OFFICE.screen(0, 1);
const HANDLE: Vec3 = [0.64, 1.0, 2.14];
const STAND: [number, number] = [0.95, 1.65]; // inside the office, at the door
const OUT: [number, number] = [1.0, 3.65]; // a few steps into the corridor

const p1Env = nightShiftPart1.environment;
const p1Params = p1Env.params as {monitors: {label: string; glitches?: [number, number][]}[]};
const office = (id: string) => p1Env.lights.find((l) => l.id === id)!;

/** Corridor tube positions, and the frame each one dies (far end first). */
const TUBES: {z: number; off: number}[] = [
  {z: 13.5, off: 150},
  {z: 11, off: 168},
  {z: 8.5, off: 186},
  {z: 6, off: 204},
  {z: 3.5, off: 222},
];

// Six real lights (the shader limit). The office keeps its tube and CRT glow.
// Corridor lighting is three real lights that die with the tubes, plus four
// zero-intensity "virtual" lights that just time the individual tube glows.
const lights: LightSpec[] = [
  office('tube'),
  office('crt'),
  {id: 'emergency', position: [2.0, 2.15, 4.5], color: '#c8ccd0', intensity: 0.85, range: 3.6},
  {id: 'cA', position: [1.0, 2.8, 3.6], color: '#d4dcc4', intensity: 1.1, range: 4.5, flicker: 'fluorescent', seed: 3, offAt: 222},
  {id: 'cB', position: [1.0, 2.8, 7.3], color: '#d4dcc4', intensity: 1.1, range: 4.5, flicker: 'fluorescent', seed: 4, offAt: 195},
  {id: 'cC', position: [1.0, 2.8, 12.2], color: '#d4dcc4', intensity: 1.1, range: 4.5, flicker: 'fluorescent', seed: 5, offAt: 159},
  ...TUBES.slice(0, 4).map(
    (t, i): LightSpec => ({id: `tube${i}`, position: [1.0, 2.9, t.z], color: '#000000', intensity: 0, range: 1, flicker: 'fluorescent', seed: 6 + i, offAt: t.off}),
  ),
];
const tubeLight = (i: number) => (i === 4 ? 'cA' : `tube${i}`);

export const nightShiftPart3: SceneSpec = {
  id: 'NightShiftPart3',
  title: 'The Night Shift — Part 3',
  fps: 30,
  durationInFrames: 450,

  environment: {
    ...p1Env,
    lights,
    params: {
      ...p1Env.params,
      clock: '03:07:44',
      monitors: p1Params.monitors.map((m) => ({...m, glitches: undefined})),
      radioOnDesk: false, // he took it with him
      doorOpen: {start: 8, end: 72, angle: 1.55},
    },
    extras: [
      ...(p1Env.extras ?? []),
      {
        type: 'industrialCorridor',
        offset: [0, 0, 0],
        params: {
          x: 1.0,
          width: 2.4,
          height: 3.0,
          start: OFFICE_DOOR.z,
          end: 15,
          doorway: [OFFICE_DOOR.x0 - 0.06, OFFICE_DOOR.x1 + 0.06, OFFICE_DOOR.h + 0.06],
          fixtures: TUBES.map((t, i) => ({z: t.z, light: tubeLight(i)})),
          emergency: {side: 1, z: 4.5, light: 'emergency'},
          sideDoors: [
            {side: -1, z: 9.2},
            {side: 1, z: 12.4},
          ],
        },
      },
    ],
    // Same fog colour/near as Parts 1–2; pushed further so he reads at the far end of the corridor.
    fog: {
      color: '#0b0c0d',
      near: 2.5,
      far: 22,
      sheets: 6,
      sheetOpacity: 0.14,
      drift: [0.02, -0.08],
      volume: [[0, 0.4, 2.6], [2.1, 2.7, 14]],
    },
  },

  characters: [
    {
      id: 'guard',
      character: 'guard',
      position: STAND,
      heading: 180, // facing the door (+Z)
      props: [{item: 'radio', hand: 'left', active: [[240, 250], [252, 336]]}],
      actions: [
        {type: 'stand', start: 0, end: 450},
        // 0–4 s: hand on the handle, eases the door open, peers out.
        {type: 'reach', start: -20, end: 75, side: 'right', target: HANDLE, elbow: 0.5, blend: 12},
        {type: 'lean', start: 55, end: 135, amount: 0.3, blend: 20},
        {type: 'lookAt', start: -20, end: 140, target: [1.0, 1.5, 12], blend: 15},
        {type: 'lookAround', start: 75, end: 125, amplitude: 25, speed: 0.6},
        // 4–8 s: three slow steps out into the corridor...
        {type: 'walk', start: 125, end: 235, to: OUT, stride: 0.62, ease: 'easeInOut'},
        // ...watching the darkness come down the corridor towards him.
        {type: 'lookAt', start: 145, end: 248, target: [1.0, 2.5, 9], blend: 18},
        // 8 s: the radio crackles; he jumps, raises it, stares at it.
        {type: 'flinch', start: 240, end: 275, strength: 0.5, decay: 18},
        {type: 'reach', start: 238, end: 345, side: 'left', target: [1.12, 0.9, 4.0], elbow: 1.35, blend: 22},
        {type: 'lookAt', start: 240, end: 318, target: [1.1, 1.15, 3.95], blend: 14},
        {type: 'expression', start: 240, end: 480, fear: 0.7, blend: 20},
        // 10–11.7 s: slowly turns back towards the office.
        {type: 'turn', start: 300, end: 350, heading: 0},
        {type: 'lookAt', start: 302, end: 480, target: [0, 1.15, -0.2], blend: 30},
      ],
    },
    {
      // The other him: in his chair, motionless, watching the monitors.
      id: 'double',
      character: 'guard',
      position: [0, -0.2],
      heading: 0,
      actions: [
        {type: 'sit', start: -30, end: 480, transition: 1, seatHeight: 0.47},
        {type: 'lookAt', start: -30, end: 480, target: DOUBLE_SCREEN, blend: 1},
      ],
    },
  ],

  dialogue: [
    // Radio line, caption only (voice to be added externally).
    {speaker: 'radio', text: 'Why did you leave the room?', start: 252, end: 334, y: 78},
  ],

  camera: {
    handheld: 0.008,
    shots: [
      // 0–4 s: over his shoulder as the door opens onto an empty corridor.
      {type: 'fixed', start: 0, end: 120, position: [1.28, 1.75, 0.9], lookAt: [0.92, 1.45, 6], fov: 62},
      // 4–8 s: wide from down the corridor; he steps out, the lights die towards him.
      {
        type: 'move',
        start: 120,
        end: 240,
        from: {position: [0.7, 1.5, 14.3], lookAt: [1.0, 1.35, 3.0], fov: 46},
        to: {position: [0.72, 1.48, 13.5], lookAt: [1.0, 1.35, 3.0], fov: 44},
        ease: 'linear',
      },
      // 8–12 s: medium on him with the radio; he turns back to the office.
      {type: 'track', start: 240, end: 360, position: [1.55, 1.5, 5.2], target: 'guard', fov: 50, offset: [0, -0.15, 0]},
      // 12–15 s: his POV through the doorway. Hold. Cut to black.
      {
        type: 'move',
        start: 360,
        end: 450,
        from: {position: [1.0, 1.66, 3.42], lookAt: [0.05, 1.1, -0.3], fov: 50},
        to: {position: [0.98, 1.64, 3.28], lookAt: [0.05, 1.1, -0.3], fov: 48},
        ease: 'linear',
      },
    ],
  },

  audio: {
    ambience: {src: 'audio/ambience-drone.wav', volume: 0.3, fadeIn: 1, fadeOut: 1},
    sfx: [
      {src: 'audio/vent-hum.wav', start: 0, volume: 0.3},
      // Corridor tubes hum until the last one dies; then near silence.
      {src: 'audio/fluorescent-buzz.wav', start: 0, volume: 0.3, duration: 222},
      {src: 'audio/riser.wav', start: 120, volume: 0.35},
      {src: 'audio/door-creak.wav', start: 10, volume: 0.7},
      // Echoing footsteps on the three steps out (heel strikes), and the turn.
      {src: 'audio/footstep-echo.wav', start: 161, volume: 0.8},
      {src: 'audio/footstep-echo.wav', start: 199, volume: 0.85},
      {src: 'audio/footstep-echo.wav', start: 235, volume: 0.85},
      {src: 'audio/footstep-echo.wav', start: 318, volume: 0.45},
      {src: 'audio/footstep-echo.wav', start: 340, volume: 0.45},
      // Lights dying, far to near.
      ...TUBES.map((t, i) => ({src: 'audio/light-click.wav', start: t.off, volume: 0.5 + i * 0.12})),
      // Radio.
      {src: 'audio/radio-crackle.wav', start: 240, volume: 0.8},
      {src: 'audio/radio-squelch.wav', start: 248, volume: 0.6},
      {src: 'audio/radio-transmission.wav', start: 252, volume: 0.7},
      {src: 'audio/radio-squelch.wav', start: 338, volume: 0.5},
      // The reveal.
      {src: 'audio/whine.wav', start: 360, volume: 0.25},
      {src: 'audio/sting-low.wav', start: 362, volume: 0.4},
    ],
  },

  look: {fadeIn: 0, fadeOut: 0, cutToBlack: 438},
};
