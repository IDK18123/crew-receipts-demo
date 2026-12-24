import {SG} from '../engine/environments/SnowTown';
import type {CameraKey, CameraShot, SceneSpec, Vec3} from '../engine/types';

/** Look-development stills for 006 (one camera per frame). Not part of the film. */
const G: Vec3 = [SG.coffeeTable[0], 0.45 + 0.1 + 0.002, SG.coffeeTable[2]];
const S = SG.globe.scale;
/** Town point → world point inside the globe resting on the coffee table. */
const mini = (p: Vec3): Vec3 => [G[0] + p[0] * S, G[1] - SG.globe.ground + p[1] * S, G[2] + p[2] * S];

const views: (CameraKey & {label: string})[] = [
  {label: 'town wide', position: [-14, 9, 18], lookAt: [6, 3, -10], fov: 55},
  {label: 'hero house', position: [3, 2.2, 3], lookAt: [0, 3.2, -11], fov: 55},
  {label: 'living room', position: [2.2, 1.55, -12.2], lookAt: [-3.5, 0.9, -11.5], fov: 62},
  {label: 'living to tree', position: [-3.8, 1.4, -13.6], lookAt: [1.2, 1.0, -10.5], fov: 60},
  {label: 'globe close', position: [G[0] + 0.25, G[1] + 0.12, G[2] + 0.3], lookAt: G, fov: 40, near: 0.01},
  {label: 'globe macro house', position: mini([2, 3, 6]), lookAt: mini([0, 2.5, -10]), fov: 50, near: 0.0008},
  {label: 'bedroom', position: [2.1, 4.5, -10.2], lookAt: [-0.5, 3.6, -13.5], fov: 62},
  {label: 'window up', position: [0.75, 4.4, -9.45], lookAt: [3, 42, 30], fov: 66, near: 0.01},
  {label: 'street fingers', position: [6, 1.4, -2.5], lookAt: [8, 40, 40], fov: 78},
  {label: 'church', position: [34, 2, 3], lookAt: [44, 8, -10], fov: 60},
  {label: 'grocery', position: [-34, 1.8, 0], lookAt: [-40, 3, 12], fov: 60},
  {label: 'stairs', position: [4.3, 1.1, -9.9], lookAt: [4.3, 2.7, -15], fov: 62},
];

export const snowGlobeLookdev: SceneSpec = {
  id: 'SnowGlobeLookdev',
  live: true,
  fps: 30,
  durationInFrames: views.length,
  width: 1080,
  height: 1920,
  environment: {
    type: 'snowTown',
    params: {fingers: 0, skyGlass: () => 0.8, globe: {pose: () => ({position: G, rotation: [0, 0.5, 0]}), agitation: () => 0.3}, unwrap: () => 1, curtains: () => 1},
    ambient: '#8a96b4',
    ambientIntensity: 1,
    fog: {color: '#1a2438', near: 30, far: 160, sheets: 0},
    lights: [
      {id: 'fire', position: [-4.2, 0.6, -12], color: '#ff8a3a', intensity: 1.4, range: 5, flicker: 'candle'},
      {id: 'lamp', position: [0.4, 1.2, -13.9], color: '#ffc890', intensity: 1.0, range: 5},
      {id: 'tree', position: [1.4, 1.3, -10.9], color: '#ffb080', intensity: 0.7, range: 3.5},
      {id: 'bed', position: [0.85, 3.8, -13.6], color: '#ffd8a0', intensity: 0.9, range: 4.5},
      {id: 'moon', position: [-20, 60, 30], color: '#9ab0d8', intensity: 0.9, range: 200},
    ],
  },
  characters: [],
  camera: {far: 420, shots: views.map((v, i): CameraShot => ({type: 'fixed', start: i, end: i + 1, position: v.position, lookAt: v.lookAt, fov: v.fov, near: v.near}))},
  look: {pixelation: 4, exposure: 1.3, captions: 'pixel', fadeIn: 0, fadeOut: 0},
};
