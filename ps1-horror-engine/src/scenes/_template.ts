import type {SceneSpec} from '../engine/types';

/**
 * TEMPLATE: copy this file, rename the id, then add it to scenes/index.ts.
 * Not registered by default. Shows every action type, dialogue with
 * lip-sync, narration, all camera shot types, and an exterior location.
 *
 * Tips
 *  - 30 fps: 30 frames = 1 s. Keep Reels scenes 5–20 s.
 *  - Portrait 9:16 is narrow: a 60° vertical FOV is only ~36° wide.
 *    Keep subjects within ~15° of the camera's look direction.
 *  - Heading: 0 = facing -Z (away from a camera placed at +Z). 90 = facing -X.
 *  - Lights: max 6 per scene. Use `flicker` patterns for unease.
 */
export const templateScene: SceneSpec = {
  id: 'TemplateExterior',
  fps: 30,
  durationInFrames: 300,

  environment: {
    type: 'exterior',
    params: {size: 40, trees: 50, clearing: 2.5, lamps: [{x: 1.8, z: -4, light: 'lamp'}]},
    ambient: '#30343a',
    lights: [
      {id: 'lamp', position: [1.8, 3.8, -4], color: '#d8c890', intensity: 1.6, range: 9, flicker: 'dying', seed: 4},
      {id: 'moon', position: [-6, 12, 6], color: '#5a6a88', intensity: 0.8, range: 40},
    ],
    // Silent-Hill style: fog colour = background, lighter than the scene.
    fog: {color: '#5a5e62', near: 2, far: 16, sheets: 12, sheetOpacity: 0.45, drift: [0.3, 0.05], volume: [[-6, 0, -14], [6, 3, 4]]},
  },

  characters: [
    {
      id: 'her',
      character: 'woman',
      position: [0, 2],
      heading: 0,
      actions: [
        {type: 'walk', start: 0, end: 90, to: [0.3, -2], stride: 0.7},
        {type: 'lookAround', start: 90, end: 160, amplitude: 60, speed: 0.6},
        {type: 'turn', start: 160, end: 190, heading: 180},
        {type: 'sit', start: 200, end: 300, transition: 20, seatHeight: 0.45},
      ],
    },
    {
      id: 'it',
      character: 'stranger',
      position: [2.5, -9],
      heading: -20,
      actions: [{type: 'lookAt', start: 0, end: 300, target: [0, 1.5, -2]}],
    },
  ],

  dialogue: [
    {speaker: null, text: 'The road out of town was gone.', start: 10, end: 80},
    {speaker: 'her', text: 'Is anyone out there?', start: 110, end: 150},
    // Add `audio: 'audio/vo-line1.wav'` to play a voice clip with the line.
  ],

  camera: {
    handheld: 0.02,
    shots: [
      {type: 'move', start: 0, end: 90, from: {position: [0, 1.6, 6], lookAt: [0, 1.2, 0]}, to: {position: [0, 1.7, 3.5], lookAt: [0, 1.3, -2]}},
      {type: 'track', start: 90, end: 190, position: [1.2, 1.5, -3.2], target: 'her', fov: 40},
      {type: 'fixed', start: 190, end: 300, position: [-2.5, 3.2, 1], lookAt: [0.3, 0.6, -2], fov: 55},
    ],
  },

  audio: {
    ambience: {src: 'audio/ambience-drone.wav', volume: 0.6},
    sfx: [{src: 'audio/whine.wav', start: 150, volume: 0.4}],
  },

  look: {exposure: 1.2},
};
