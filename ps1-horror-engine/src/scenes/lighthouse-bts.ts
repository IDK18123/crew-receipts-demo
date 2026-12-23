import type {CharacterInstance, LookSpec, SceneSpec, Vec3} from '../engine/types';
import {theLighthouseScenes} from './the-lighthouse';

/**
 * Behind-the-scenes renders for 005: The Lighthouse, made with the production
 * engine and the film's real models (look.debug swaps materials / draws the
 * rig after the scene is built). Render a frame with scripts/stills.mjs.
 */

type Mode = NonNullable<LookSpec['debug']> | 'final';
const BG: Record<Mode, string> = {wire: '#14171b', clay: '#565a60', xray: '#3a3e44', rig: '#2a2e34', final: '#c49a78'};
const look = (mode: Mode, sharp = true): LookSpec => ({
  ...(mode === 'final' ? {} : {debug: mode}),
  ...(sharp ? {pixelation: 1} : {}),
  vignette: mode === 'final' ? 0.35 : 0,
  grain: mode === 'final' ? 0.06 : 0,
  fadeIn: 0,
  fadeOut: 0,
  captions: 'pixel',
});

const CAST = ['keeper', 'keeperSon', 'keeperSonYoung', 'keeperBoy', 'keeperGirl', 'fisherA', 'fisherB'];

const studio = (mode: Mode, cast: CharacterInstance[], camPos: Vec3, lookAt: Vec3, fov: number, id: string): SceneSpec => ({
  id,
  fps: 30,
  durationInFrames: 30,
  environment: {
    type: 'coast',
    params: {show: ['headland', 'sea', 'tower'], storm: 0.12, day: true, lamp: [[-100, 0]], wind: 0},
    ambient: mode === 'final' ? '#8a7462' : '#6a6a6a',
    lights: [
      {id: 'sun', position: [-140, 30, 60], color: '#ffb070', intensity: 1.6, range: 320},
      {id: 'fill', position: [60, 50, 80], color: '#6a7ca0', intensity: 0.5, range: 260},
      {id: 'key', position: [-6, 4, 10], color: '#fff0d8', intensity: 0.8, range: 14},
    ],
    fog: {color: BG[mode], near: 60, far: 260, sheets: 0},
    background: BG[mode],
    extras: mode === 'final' ? [{type: 'sky', offset: [0, 0, 0], params: {radius: 230, keys: [{at: 0, top: '#4a5a7a', horizon: '#e8a46a', clouds: '#e0b090', stars: 0, glow: 0.8}]}}] : [],
  },
  characters: cast,
  camera: {handheld: 0, shots: [{type: 'fixed', start: 0, end: 30, position: camPos, lookAt, fov}]},
  dialogue: [],
  look: look(mode, mode !== 'final'),
});

const MODES: Mode[] = ['clay', 'wire', 'xray', 'final'];
const out: SceneSpec[] = [];
// Turnaround: one character, front, three-quarter and side, standing on the headland.
const turnaround = (c: string, aPose: boolean): CharacterInstance[] =>
  [180, 135, 90].map((h, i) => ({
    id: `t${i}`,
    character: c,
    position: [-1.1 + i * 1.1, -11],
    heading: h,
    actions: aPose
      ? [
          {type: 'reach', ik: true, start: -10, end: 100, side: 'left', target: [-0.6, 1.0, 0.05], local: true, elbow: 0.1, blend: 1},
          {type: 'reach', ik: true, start: -10, end: 100, side: 'right', target: [0.6, 1.0, 0.05], local: true, elbow: 0.1, blend: 1},
        ]
      : [],
  }));
for (const m of MODES) {
  for (const c of CAST) {
    const child = c.includes('Boy') || c.includes('Girl');
    out.push(studio(m, turnaround(c, m === 'xray'), [0, child ? 0.75 : 1.0, -3.7], [0, child ? 0.62 : 0.9, -11], child ? 30 : 39, `BTS-char-${c}-${m}`));
  }
  for (const c of ['keeper', 'keeperSon', 'keeperGirl']) {
    const y = c === 'keeperGirl' ? 1.08 : 1.6;
    out.push(studio(m, turnaround(c, false).slice(0, 1).map((x) => ({...x, position: [0, -11] as [number, number], heading: 165})), [0, y + 0.03, -9.45], [0, y - 0.05, -11], 30, `BTS-face-${c}-${m}`));
  }
}

/** A shot of the film, re-rendered in a viewport mode (same frame, same pose, optional new camera). */
const fromFilm = (shot: string, mode: Mode, id: string, cam?: {position: Vec3; lookAt: Vec3; fov: number}): SceneSpec => {
  const s = theLighthouseScenes.find((x) => x.id === `LH-${shot}`)!;
  return {
    ...s,
    id,
    dialogue: [],
    environment: mode === 'final' ? s.environment : {...s.environment, background: BG[mode], fog: {...s.environment.fog, color: BG[mode], sheets: 0}, keys: undefined},
    camera: cam ? {handheld: 0, shots: [{type: 'fixed', start: 0, end: s.durationInFrames, ...cam}]} : {...s.camera, handheld: 0},
    look: {...s.look, ...look(mode, mode !== 'final'), exposure: s.look?.exposure},
  };
};
const WIDE_EXT = {position: [34, 9, 30] as Vec3, lookAt: [0, 8, 0] as Vec3, fov: 46};
const CUTAWAY = {position: [1.0, 9.5, 7.5] as Vec3, lookAt: [0, 0.5, -0.5] as Vec3, fov: 62};
const LANTERN_WIDE = {position: [-3.4, 19 + 2.7, -4.6] as Vec3, lookAt: [-0.3, 19 + 0.95, -0.7] as Vec3, fov: 40};
/** Behind-the-scenes shots: [film shot, name, frame within the shot, camera override]. */
export const BTS_SHOTS: [string, string, number, {position: Vec3; lookAt: Vec3; fov: number} | undefined][] = [
  ['01', 'ext', 40, WIDE_EXT],
  ['23', 'cutaway', 40, CUTAWAY],
  ['10', 'lantern', 95, LANTERN_WIDE],
  ['14', 'harbour', 20, undefined],
  ['27', 'reach', 70, undefined],
  ['32', 'run', 40, undefined],
  ['37', 'panel', 30, undefined],
  ['40', 'walk', 60, undefined],
];
for (const [shot, name, , c] of BTS_SHOTS) {
  for (const m of MODES) out.push(fromFilm(shot, m, `BTS-${name}-${m}`, c));
  out.push(fromFilm(shot, 'rig', `BTS-${name}-rig`, c));
}

export const lighthouseBTS: SceneSpec[] = out;
