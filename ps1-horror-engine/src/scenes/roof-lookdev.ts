import {SnowTown} from '../engine/environments/SnowTown';
import type {CameraKey, CameraShot, SceneSpec, Vec3} from '../engine/types';
import {crawlPose, crawlPrints, NB, NB_GRIP, type Crawl} from './roof-creature';
import {makeWorld} from './roof-world';

/** Look-development stills for 007 (one camera per frame). Not part of the film. */
void SnowTown;
const crawl: Crawl = {roof: NB, x0: 0.2, z: 11.1, stride: 1.1, progress: (f) => (f < 6 ? 1.37 : 1.37), look: (f, c) => ({look: [c[0] + 3, c[1] + 0.6, c[2] - 1.2], tilt: 0}), t: (f) => f / 30};
const HERO_WIN: Vec3 = [-1.25, 1.5, -9.5];
const views: (CameraKey & {label: string; grip?: boolean})[] = [
  {label: 'crawl street', position: [0.5, 1.7, 2.5], lookAt: [2.2, 8.2, 11.2], fov: 50},
  {label: 'crawl side', position: [9, 9.4, 6.5], lookAt: [2.0, 8.0, 11.2], fov: 50},
  {label: 'crawl close', position: [4.4, 8.6, 9.0], lookAt: [2.2, 8.3, 11.0], fov: 55},
  {label: 'grip street', position: [2.5, 1.7, 1.5], lookAt: [4.8, 8.8, 11.5], fov: 48, grip: true},
  {label: 'grip low', position: [2.6, 0.45, 5.4], lookAt: [4.9, 8.9, 11.4], fov: 64, grip: true},
  {label: 'grip fingers', position: [5.0, 9.9, 9.9], lookAt: [6.1, 9.35, 11.5], fov: 40, grip: true},
  {label: 'grip face', position: [3.6, 8.3, 7.4], lookAt: [5.0, 9.9, 11.4], fov: 32, grip: true},
  {label: 'from window', position: [-1.25, 1.6, -9.9], lookAt: [4.5, 8.4, 11.5], fov: 50, grip: true},
];
const W = makeWorld({
  o: 0,
  creature: (f) => ({pose: views[f]?.grip ? NB_GRIP(HERO_WIN, 0.15) : crawlPose(crawl, f)}),
  prints: (f) => (views[f]?.grip ? [] : crawlPrints(crawl, 1.37)),
});
export const roofLookdev: SceneSpec = {
  id: 'RoofLookdev',
  live: true,
  fps: 30,
  durationInFrames: views.length,
  width: 1080,
  height: 1920,
  environment: {
    type: 'snowTown',
    params: {extra: W, lightsOn: (f: number, id: number) => (id === 200 ? 0.4 : 0), livingCurtains: () => 1},
    ambient: '#7a86a8',
    ambientIntensity: 1,
    fog: {color: '#141c2e', near: 25, far: 140, sheets: 0},
    lights: [
      {id: 'moon', position: [-20, 60, 30], color: '#9ab0d8', intensity: 1.0, range: 200},
      {id: 'lp', position: [10, 5.4, 5.6], color: '#ffcf80', intensity: 0.5, range: 12},
    ],
  },
  characters: [],
  camera: {far: 300, shots: views.map((v, i): CameraShot => ({type: 'fixed', start: i, end: i + 1, position: v.position, lookAt: v.lookAt, fov: v.fov, near: 0.05}))},
  look: {pixelation: 4, exposure: 1.3, captions: 'pixel', fadeIn: 0, fadeOut: 0},
};
