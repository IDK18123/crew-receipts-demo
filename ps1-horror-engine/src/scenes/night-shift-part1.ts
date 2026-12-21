import {OFFICE} from '../engine/environments/SecurityOffice';
import type {SceneSpec, Vec3} from '../engine/types';

/**
 * THE NIGHT SHIFT — Part 1 of 4 (15 s)
 *
 * A security guard watches his CCTV bank. On one monitor, a man who looks
 * exactly like him stands motionless in an empty hallway. The guard leans in.
 * On the screen, the double slowly raises his head and stares into the camera.
 *
 * World layout
 *  - Office at the origin (see SecurityOffice.tsx). Guard seated at (0, -0.2).
 *  - "Hall B" (the CCTV location) is a hallway placed 50 m away at x = +50.
 *  - "Lot" (exterior CCTV) placed at x = -50.
 * The monitors show live renders of those locations.
 */

const HALL: Vec3 = [50, 0, 0];
const LOT: Vec3 = [-50, 0, 0];

/** CAM 02 — the camera the double stares into. */
const CAM02 = {position: [HALL[0] + 0.85, 2.45, 0.6] as Vec3, lookAt: [HALL[0], 0.95, -2.0] as Vec3, fov: 48};

/** The monitor showing CAM 02: top row, centre. */
const DOUBLE_SCREEN = OFFICE.screen(0, 1);

export const nightShiftPart1: SceneSpec = {
  id: 'NightShiftPart1',
  title: 'The Night Shift — Part 1',
  fps: 30,
  durationInFrames: 450,

  environment: {
    type: 'securityOffice',
    params: {
      clock: '03:07:12',
      tubeLight: 'tube',
      chair: {x: 0, z: -0.2},
      monitors: [
        {col: -1, row: 0, label: 'CAM 03  HALL B-2', feed: {position: [HALL[0] - 0.85, 2.4, -3.2], lookAt: [HALL[0] + 0.1, 0.9, -9], fov: 50}},
        {col: 0, row: 0, label: 'CAM 07  LOT A', feed: {position: [LOT[0] + 1.5, 3.4, 4], lookAt: [LOT[0], 0.5, -3], fov: 55}, noise: 0.12},
        {col: 1, row: 0, label: 'CAM 05  LOT B', feed: {position: [LOT[0] - 2.5, 3, -7], lookAt: [LOT[0], 0.4, 0], fov: 60}, noise: 0.14},
        {col: -1, row: 1, label: 'CAM 04'},
        {col: 0, row: 1, label: 'CAM 02  HALL B', feed: CAM02, glitches: [[298, 302], [326, 329]]},
        {col: 1, row: 1, label: 'CAM 06'},
      ],
    },
    extras: [
      {
        type: 'hallway',
        offset: HALL,
        params: {
          length: 9,
          start: 2.5,
          width: 2.2,
          height: 2.7,
          wallpaper: ['#4f5140', '#3f4133'],
          floor: 'tiles',
          endDoor: {light: 'feedDoor', width: 1, open: 1.3},
          sideDoors: [
            {side: -1, z: -4.5},
            {side: 1, z: -6.5},
          ],
          bulbs: [{z: -2.0, light: 'feedBulb'}],
        },
      },
      {type: 'exterior', offset: LOT, params: {size: 30, trees: 24, clearing: 3, lamps: [{x: 0.5, z: -2, light: 'lotLamp'}], seed: 3}},
    ],
    ambient: '#15171b',
    lights: [
      // Office
      {id: 'tube', position: [0, 2.5, -0.35], color: '#d4dcc4', intensity: 0.85, range: 4.8, flicker: 'fluorescent', seed: 1},
      {id: 'crt', position: [0, 1.2, -1.05], color: '#86a4b4', intensity: 1.0, range: 2.2, flicker: 'pulse', seed: 2},
      {id: 'fill', position: [-1.5, 2.2, 1.8], color: '#2a3448', intensity: 0.6, range: 6},
      // Remote CCTV locations
      {id: 'feedBulb', position: [HALL[0], 2.15, -2.0], color: '#c4bc9a', intensity: 1.5, range: 4.2, flicker: 'pulse', seed: 5},
      {id: 'feedDoor', position: [HALL[0], 1.4, -8.4], color: '#ffcf96', intensity: 2.0, range: 8, flicker: 'flicker', seed: 7},
      {id: 'lotLamp', position: [LOT[0] + 0.5, 3.8, -2], color: '#d8c890', intensity: 1.8, range: 9, flicker: 'steady'},
    ],
    fog: {
      color: '#0b0c0d',
      near: 2.5,
      far: 12,
      // A faint haze hanging in the office air.
      sheets: 4,
      sheetOpacity: 0.1,
      drift: [0.04, 0.02],
      volume: [[-1.8, 0.6, -0.9], [1.8, 2.4, 2]],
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
        {type: 'lookAt', start: -30, end: 480, target: DOUBLE_SCREEN, blend: 1},
        // 3–7 s: leans in, head tilting, confused.
        {type: 'lean', start: 100, end: 480, amount: 0.7, tilt: 9, blend: 45},
        // 11–15 s: a little closer still.
        {type: 'lean', start: 335, end: 480, amount: 0.25, tilt: 3, blend: 30},
      ],
    },
    {
      // The double: same character model, standing under the bulb in Hall B.
      id: 'double',
      character: 'guard',
      position: [HALL[0], -2.0],
      heading: 180,
      actions: [
        {type: 'stand', start: 0, end: 450},
        // Head bowed towards the floor...
        {type: 'lookAt', start: -30, end: 300, target: [HALL[0], 0, -1.35], blend: 75},
        // ...7.5–10 s: slowly raises it and stares straight into CAM 02.
        {type: 'lookAt', start: 225, end: 480, target: CAM02.position, blend: 75},
      ],
    },
  ],

  dialogue: [
    // Mouthed, not voiced: caption only, no audio.
    {speaker: 'guard', text: 'What the fuck?', start: 362, end: 404},
  ],

  camera: {
    handheld: 0.008,
    shots: [
      // 0–3 s: over the shoulder, CRT bank above his head, the double on the top-centre monitor.
      {type: 'fixed', start: 0, end: 90, position: [0.15, 1.48, 0.42], lookAt: [0.02, 1.1, -1.42], fov: 60},
      // 3–7 s: medium front shot from beside the monitor bank.
      {type: 'track', start: 90, end: 210, position: [0.33, 1.36, -1.05], target: 'guard', fov: 68, offset: [0, -0.16, 0]},
      // 7–11 s: close on the CAM 02 monitor, slow push-in.
      {
        type: 'move',
        start: 210,
        end: 330,
        from: {position: [DOUBLE_SCREEN[0] + 0.03, DOUBLE_SCREEN[1] - 0.02, -0.55], lookAt: DOUBLE_SCREEN, fov: 50},
        to: {position: [DOUBLE_SCREEN[0] + 0.01, DOUBLE_SCREEN[1] - 0.01, -0.76], lookAt: DOUBLE_SCREEN, fov: 40},
        ease: 'linear',
      },
      // 11–15 s: back to the guard, closer.
      {type: 'track', start: 330, end: 450, position: [-0.3, 1.3, -0.95], target: 'guard', fov: 48, offset: [0, -0.22, 0]},
    ],
  },

  audio: {
    ambience: {src: 'audio/ambience-drone.wav', volume: 0.45, fadeIn: 20, fadeOut: 10},
    sfx: [
      {src: 'audio/fluorescent-buzz.wav', start: 0, volume: 0.35},
      {src: 'audio/vent-hum.wav', start: 0, volume: 0.5},
      {src: 'audio/crt-static.wav', start: 0, volume: 0.22},
      // Static swells on the monitor close-up.
      {src: 'audio/crt-static.wav', start: 210, volume: 0.35, duration: 120},
      {src: 'audio/whine.wav', start: 225, volume: 0.25},
      {src: 'audio/crt-burst.wav', start: 298, volume: 0.6},
      {src: 'audio/crt-burst.wav', start: 326, volume: 0.5},
      {src: 'audio/sting-low.wav', start: 300, volume: 0.3},
    ],
  },

  look: {fadeIn: 10, fadeOut: 6},
};
