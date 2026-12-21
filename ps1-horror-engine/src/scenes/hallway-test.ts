import type {SceneSpec} from '../engine/types';

/**
 * TEST SCENE (5 s): A man stands in a dim hallway, looks toward a flickering
 * doorway, and slowly takes one step forward while fog moves through the room.
 *
 * Coordinates: metres. The hallway runs down -Z; the doorway is at z = -9.
 * Frames at 30 fps (150 frames = 5 s).
 */
export const hallwayTest: SceneSpec = {
  id: 'HallwayTest',
  title: 'Hallway – test',
  fps: 30,
  durationInFrames: 150,

  environment: {
    type: 'hallway',
    params: {
      length: 9,
      start: 2.5,
      width: 2.2,
      height: 2.7,
      wallpaper: ['#4f5140', '#3f4133'],
      floor: 'boards',
      endDoor: {light: 'door', width: 1, open: 1.45},
      sideDoors: [
        {side: -1, z: -3.2},
        {side: 1, z: -6},
      ],
      frames: [
        {side: 1, z: -1.8},
        {side: -1, z: -5.4, y: 1.45},
      ],
      radiators: [{side: 1, z: 0.6}],
      bulbs: [{z: 0.05, light: 'bulb'}],
    },
    ambient: '#2a2c34',
    lights: [
      {id: 'door', position: [0, 1.4, -8.4], color: '#ffcf96', intensity: 2.4, range: 8.5, flicker: 'flicker', seed: 2},
      {id: 'bulb', position: [0, 2.15, 0.05], color: '#c4bc9a', intensity: 1.45, range: 4.4, flicker: 'pulse', seed: 1},
      {id: 'fill', position: [0.4, 2.2, 2.3], color: '#3a4a66', intensity: 0.7, range: 6},
    ],
    fog: {
      color: '#0a0b0d',
      near: 1.2,
      far: 11,
      sheets: 10,
      sheetOpacity: 0.5,
      drift: [0.05, 0.32],
      volume: [[-1.1, 0.15, -8.6], [1.1, 2.2, 2.3]],
    },
  },

  characters: [
    {
      id: 'man',
      character: 'man',
      position: [-0.1, 0.25],
      heading: 35, // angled towards the left wall at the start
      actions: [
        {type: 'stand', start: 0, end: 150},
        // Something catches his attention: head turns to the doorway first...
        {type: 'lookAt', start: 18, end: 150, target: [0, 1.4, -9], blend: 18},
        // ...then the body follows.
        {type: 'turn', start: 48, end: 80, heading: 0},
        // One slow, hesitant step towards the light.
        {type: 'walk', start: 98, end: 140, to: [-0.05, -0.4], stride: 0.65, ease: 'hesitant'},
      ],
    },
  ],

  dialogue: [
    // Delete this line for a silent version; it exercises lip-sync + subtitles.
    {speaker: 'man', text: '...hello?', start: 66, end: 90},
  ],

  camera: {
    handheld: 0.012,
    shots: [
      // 1. Classic fixed high corner angle: man in foreground, doorway far behind the fog.
      {type: 'fixed', start: 0, end: 56, position: [0.45, 2.5, 2.4], lookAt: [-0.25, 0.85, -2.6], fov: 66},
      // 2. Close-up from the doorway side; the flicker plays across his face.
      {type: 'track', start: 56, end: 98, position: [0.38, 1.62, -0.8], target: 'man', fov: 42, offset: [0, -0.05, 0]},
      // 3. Slow push in over his shoulder as he steps towards the light.
      {
        type: 'move',
        start: 98,
        end: 150,
        from: {position: [0.4, 1.65, 2.35], lookAt: [-0.45, 1.3, -6], fov: 56},
        to: {position: [0.35, 1.6, 1.75], lookAt: [-0.45, 1.3, -6], fov: 52},
        ease: 'easeOut',
      },
    ],
  },

  audio: {
    ambience: {src: 'audio/ambience-drone.wav', volume: 0.7, fadeIn: 20, fadeOut: 15},
    sfx: [
      {src: 'audio/light-buzz.wav', start: 0, volume: 0.35},
      {src: 'audio/sting-low.wav', start: 56, volume: 0.55},
      {src: 'audio/footstep.wav', start: 128, volume: 0.9},
    ],
  },

  look: {pixelation: 4, affine: 0.65, vignette: 0.8, fadeIn: 12, fadeOut: 10},
};
