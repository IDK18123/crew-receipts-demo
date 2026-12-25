import type {CameraShot, CharacterInstance, SceneSpec} from '../engine/types';

/** Look-development stills for 008 hi-fi faces (one setup per frame). Not part of the film. */
const N = 8;
const at = (i: number) => [i, i + 1] as [number, number];
const man: CharacterInstance = {
  id: 'man', character: 'trainMan', position: [0, 0], heading: 180,
  actions: [
    {type: 'gaze', start: 0.5, end: 1.5, target: [3, 1.7, 3]},
    {type: 'face', start: 1.5, end: 2.5, brow: 0.6, inner: 0.8, frown: 0.8, blend: 0.3},
    {type: 'face', start: 2.5, end: 3.5, brow: 0.9, wide: 1, blend: 0.3},
    {type: 'speak', start: 3.5, end: 4.5, envelope: [0.9], shape: [0.7]},
    {type: 'face', start: 4.5, end: 5.5, inner: -0.8, squint: 0.6, blend: 0.3},
    {type: 'grip', start: 5.5, end: 6.5, side: 'right', amount: 1, blend: 0.3},
    {type: 'reach', start: 5.5, end: 6.5, side: 'right', target: [0.2, 1.4, 0.6], ik: true, blend: 0.3},
    {type: 'reach', start: 6.5, end: 7.5, side: 'right', target: [-0.12, 1.62, 0.12], ik: true, blend: 0.3},
  ],
  props: [{item: 'phone', hand: 'right', active: [[7, 8]]}],
};
const girl: CharacterInstance = {id: 'girl', character: 'trainGirl', position: [0.75, 0.3], heading: 180, actions: [{type: 'smile', start: 3.5, end: 4.5, amount: 0.5, blend: 0.3}]};
const elder: CharacterInstance = {id: 'elder', character: 'trainElder', position: [-0.8, 0.3], heading: 180, actions: [{type: 'gaze', start: -0.5, end: 7.5, target: [0, 1.7, 0]}]};
const close: [number, number, number] = [0, 1.64, 1.6];
const shots: CameraShot[] = Array.from({length: N}, (_, i) => ({type: 'fixed', start: i, end: i + 1, position: i === 0 ? [0, 1.3, 3.4] : i >= 6 ? [0.9, 1.45, 1.3] : close, lookAt: i === 0 ? [0, 1.0, 0] : i >= 6 ? [0, 1.4, 0.1] : [0, 1.62, 0], fov: i === 0 ? 50 : i >= 6 ? 48 : 22, near: 0.05}));
void at;
export const trainLookdev: SceneSpec = {
  id: 'TrainLookdev', live: true, fps: 30, durationInFrames: N, width: 1080, height: 1920,
  environment: {type: 'hallway', ambient: '#7a7a80', ambientIntensity: 1, fog: {color: '#101418', near: 10, far: 40, sheets: 0},
    lights: [{id: 'key', position: [1.2, 2.6, 1.8], color: '#e8f0e0', intensity: 1.4, range: 8}, {id: 'rim', position: [-1.5, 2.4, -1.5], color: '#a0c8a8', intensity: 0.8, range: 6}]},
  characters: [man, girl, elder],
  camera: {shots},
  look: {pixelation: 4, exposure: 1.2, captions: 'pixel', fadeIn: 0, fadeOut: 0},
};

// ---- environment look-dev (carriage, cab, station)
import type {CameraKey, LightSpec} from '../engine/types';
const FL = (id: string, z: number, k = 0.95): LightSpec => ({id, position: [0, 2.12, z], color: '#c4e4b8', intensity: k, range: 6.5, flicker: 'fluorescent', seed: z});
const envLook = (id: string, views: CameraKey[], params: Record<string, unknown>, extra: LightSpec[] = []): SceneSpec => ({
  id, live: true, fps: 30, durationInFrames: views.length, width: 1080, height: 1920,
  environment: {type: 'subway', params: {strips: ['f0', 'f1', 'f2', 'f3'], dist: (f: number) => f * 7, ...params}, ambient: '#3c4640', ambientIntensity: 1,
    fog: {color: '#060807', near: 14, far: 60, sheets: 0},
    lights: [FL('f0', -6.75), FL('f1', -2.25), FL('f2', 2.25), FL('f3', 6.75), ...extra]},
  characters: [],
  camera: {far: 120, shots: views.map((v, i): CameraShot => ({type: 'fixed', start: i, end: i + 1, ...v, near: 0.05}))},
  look: {pixelation: 4, exposure: 1.2, captions: 'pixel', fadeIn: 0, fadeOut: 0},
});
export const trainLookdevCar = envLook('TrainLookdevCar', [
  {position: [0, 1.6, 8.6], lookAt: [0, 1.3, -9], fov: 55},
  {position: [0.9, 1.5, 1.0], lookAt: [-1.4, 1.2, -1.5], fov: 55},
  {position: [0, 1.5, -5.5], lookAt: [0, 1.7, -9], fov: 50},
  {position: [-0.3, 1.2, -1.5], lookAt: [1.4, 1.4, -2.6], fov: 45},
  {position: [0.5, 1.2, 3.0], lookAt: [-0.6, 2.15, 1.0], fov: 50},
  {position: [0, 0.5, 6.0], lookAt: [0, 1.4, -3], fov: 60},
], {ads: () => 0.4, figure: {z: 0, side: -1}}, [{id: 'tun', position: [-1.9, 1.5, -2.6], color: '#d8c890', intensity: 0.8, range: 4}]);
export const trainLookdevCab = envLook('TrainLookdevCab', [
  {position: [0, 1.6, -6], lookAt: [0, 1.3, -11.5], fov: 55},
  {position: [0.2, 1.65, -9.8], lookAt: [0, 1.2, -12], fov: 60},
  {position: [0.45, 1.35, -10.95], lookAt: [0.5, 1.02, -11.2], fov: 45},
  {position: [-0.5, 1.4, -10.3], lookAt: [-0.85, 1.1, -11.3], fov: 50},
], {cab: true, front: () => 1, lever: (f: number) => 0.6, ads: () => 0}, [{id: 'cab', position: [0, 1.5, -11], color: '#9ad8a0', intensity: 0.7, range: 2.5}]);
export const trainLookdevStation = envLook('TrainLookdevStation', [
  {position: [0, 1.55, 3], lookAt: [3, 1.3, -0.5], fov: 55},
  {position: [-1.0, 1.4, 2], lookAt: [1.4, 1.4, 0], fov: 50},
  {position: [1.2, 1.6, 0.6], lookAt: [6, 1.2, -4], fov: 60},
], {station: true, doors: () => 1}, [{id: 'plat', position: [3.2, 3.8, 0], color: '#b8d8a8', intensity: 0.8, range: 9}]);

// ---- photos baked into the newspaper and the phone wallpaper (scripts/bake-photos.py)
export const PHOTO_HEADS = ['elder', 'nurse', 'suit', 'man', 'widow', 'worker', 'teen', 'student'] as const;
const HEAD_CHAR: Record<string, string> = {elder: 'trainElder', nurse: 'trainNurse', suit: 'trainSuit', man: 'trainMan', widow: 'trainWidow', worker: 'trainWorker', teen: 'trainTeen', student: 'trainStudent'};
export const trainPhotoHeads: SceneSpec = {
  id: 'TrainPhotoHeads', live: true, fps: 30, durationInFrames: PHOTO_HEADS.length, width: 1080, height: 1920,
  environment: {type: 'hallway', params: {endDoor: null}, ambient: '#8a8a88', ambientIntensity: 1, fog: {color: '#3a3a38', near: 3, far: 9, sheets: 0},
    lights: [{id: 'key', position: [0.9, 2.2, 1.6], color: '#f0ece0', intensity: 1.3, range: 6}, {id: 'fill', position: [-1.2, 1.6, 1.4], color: '#c8ccd0', intensity: 0.6, range: 5}]},
  characters: PHOTO_HEADS.map((k, i): CharacterInstance => ({
    id: `h${k}`, character: HEAD_CHAR[k], position: [0, -2], heading: 180, visible: [[i, i + 1]],
    actions: k === 'man' ? [{type: 'smile', start: -10, end: 20, amount: 0.45, blend: 1}, {type: 'gaze', start: -10, end: 20, target: [0, 1.6, 3]}] : [{type: 'gaze', start: -10, end: 20, target: [0, 1.6, 3]}],
  })),
  camera: {shots: PHOTO_HEADS.map((k, i): CameraShot => {
    const h = HEAD_CHAR[k] === 'trainElder' ? 1.52 : HEAD_CHAR[k] === 'trainSuit' ? 1.66 : HEAD_CHAR[k] === 'trainWidow' ? 1.42 : HEAD_CHAR[k] === 'trainNurse' || HEAD_CHAR[k] === 'trainStudent' ? 1.5 : 1.6;
    return {type: 'fixed', start: i, end: i + 1, position: [0, h, -0.75], lookAt: [0, h - 0.02, -2], fov: 15, near: 0.05};
  })},
  look: {pixelation: 2, exposure: 1.15, captions: 'pixel', fadeIn: 0, fadeOut: 0, vignette: 0},
};
export const trainPhotoHome: SceneSpec = {
  id: 'TrainPhotoHome', live: true, fps: 30, durationInFrames: 1, width: 1080, height: 1920,
  environment: {type: 'livingRoom', params: {curtains: [[0, 1.4]]}, ambient: '#9a8a78', ambientIntensity: 1, fog: {color: '#2a2420', near: 6, far: 20, sheets: 0},
    lights: [{id: 'sun', position: [1.5, 2.4, 1.5], color: '#ffe0b0', intensity: 1.4, range: 7}, {id: 'fill', position: [-1.5, 1.8, 1.0], color: '#d0c8c0', intensity: 0.6, range: 6}]},
  characters: [
    {id: 'dad', character: 'trainMan', position: [-0.12, -0.1], heading: 190, actions: [{type: 'crouch', start: -20, end: 20, amount: 1, blend: 1}, {type: 'smile', start: -20, end: 20, amount: 0.9, blend: 1}, {type: 'lookAt', start: -20, end: 20, target: [0.1, 1.0, 1.2], blend: 1}, {type: 'gaze', start: -20, end: 20, target: [0.04, 1.1, 1.25]}]},
    {id: 'kid', character: 'trainGirl', position: [0.16, 0.12], heading: 168, actions: [{type: 'smile', start: -20, end: 20, amount: 0.55, blend: 1}, {type: 'lookAt', start: -20, end: 20, target: [0.0, 1.15, 1.2], blend: 1}, {type: 'gaze', start: -20, end: 20, target: [0.04, 1.1, 1.25]}]},
  ],
  camera: {shots: [{type: 'fixed', start: 0, end: 1, position: [0.03, 1.15, 1.55], lookAt: [0.03, 1.05, 0], fov: 30, near: 0.05}]},
  look: {pixelation: 2, exposure: 1.2, captions: 'pixel', fadeIn: 0, fadeOut: 0, vignette: 0.3},
};
