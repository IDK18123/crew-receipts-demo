/**
 * LostPolygon Studios 001–008 showcase: derive new shots from the original films.
 *
 * A shot takes a scene from one of the films as its *base* (environment, set dressing,
 * cast and their animation), then replaces everything that makes it a story beat:
 * the camera (authored here, in output frames at 60 fps), the timing (retimed with
 * speed ramps), the lighting (relit in midnight blue), captions, audio and fades
 * (removed). The original films are imported read-only and never modified.
 */
import * as THREE from 'three';
import type {CameraKey, CameraShot, CharacterInstance, EnvironmentSpec, LightSpec, SceneSpec, Vec3} from '../../engine/types';
import {emergencyBroadcastScenes} from '../../scenes/emergency-broadcast';
import {stayAsleepScenes} from '../../scenes/stay-asleep';
import {theFactoryScenes} from '../../scenes/the-factory';
import {theBunkerScenes} from '../../scenes/the-bunker';
import {theLighthouseScenes} from '../../scenes/the-lighthouse';
import {theSnowGlobeScenes} from '../../scenes/the-snow-globe';
import {theManOnTheRoofV2Scenes} from '../../scenes/the-man-on-the-roof-v2';
import {theLastTrainClassicScenes} from '../../scenes/the-last-train';

export const OUT_FPS = 60;
/** 120 BPM: one beat = 0.5 s = 30 output frames. */
export const BEAT = 30;
/**
 * Warm-up frames at the head of every shot composition. The first frame a render tab draws is
 * brighter than steady state, so clips are rendered with LEAD extra frames (a frozen copy of
 * frame 0) that scripts/showcase-render.mjs discards.
 */
export const LEAD = 8;

/** The studio palette. */
export const PAL = {
  black: '#020408',
  midnight: '#081424',
  navy: '#142C49',
  steel: '#548DA8',
  ice: '#D1E4EC',
};

const BASES = new Map<string, SceneSpec>(
  [
    ...emergencyBroadcastScenes,
    ...stayAsleepScenes,
    ...theFactoryScenes,
    ...theBunkerScenes,
    ...theLighthouseScenes,
    ...theSnowGlobeScenes,
    ...theManOnTheRoofV2Scenes,
    ...theLastTrainClassicScenes,
  ].map((s) => [s.id, s]),
);
export const base = (id: string): SceneSpec => {
  const s = BASES.get(id);
  if (!s) throw new Error(`showcase: unknown base scene ${id}`);
  return s;
};

// ---------------------------------------------------------------- easing + camera helpers

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const E = {
  linear: (t: number) => t,
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inExpo: (t: number) => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
  in: (t: number) => t * t * t,
  /** Fast start that settles with weight (a push that lands). */
  land: (t: number) => 1 - Math.pow(1 - t, 4),
};

export type Cam = (f: number) => CameraKey;

/** Keyframed camera: keys at output frames, each segment with its own easing. */
export function keys(...ks: [number, CameraKey, ((t: number) => number)?][]): Cam {
  return (f) => {
    if (f <= ks[0][0]) return ks[0][1];
    for (let i = 1; i < ks.length; i++) {
      if (f <= ks[i][0]) {
        const [f0, a] = ks[i - 1];
        const [f1, b, ease] = ks[i];
        const t = (ease ?? E.inOut)(clamp01((f - f0) / Math.max(1, f1 - f0)));
        return {
          position: lerp3(a.position, b.position, t),
          lookAt: lerp3(a.lookAt, b.lookAt, t),
          fov: lerp(a.fov ?? 45, b.fov ?? 45, t),
          near: a.near ?? b.near,
          roll: lerp(a.roll ?? 0, b.roll ?? 0, t),
        };
      }
    }
    return ks[ks.length - 1][1];
  };
}

/** Smooth value noise in [-1, 1]. */
function vnoise(x: number, seed: number) {
  const h = (n: number) => {
    const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const i = Math.floor(x);
  const u = x - i;
  const k = u * u * (3 - 2 * u);
  return (h(i) * (1 - k) + h(i + 1) * k) * 2 - 1;
}

/** Controlled shake: amplitude envelope in metres (and degrees of roll), frequency in Hz at 60 fps. */
export function shake(cam: Cam, amp: (f: number) => number, hz = 9, seed = 1): Cam {
  return (f) => {
    const c = cam(f);
    const a = amp(f);
    if (a <= 0) return c;
    const t = (f / OUT_FPS) * hz;
    const d: Vec3 = [vnoise(t, seed) * a, vnoise(t, seed + 7) * a, vnoise(t, seed + 13) * a * 0.5];
    return {...c, position: [c.position[0] + d[0], c.position[1] + d[1], c.position[2] + d[2]], lookAt: [c.lookAt[0] + d[0] * 0.6, c.lookAt[1] + d[1] * 0.6, c.lookAt[2]], roll: (c.roll ?? 0) + vnoise(t * 0.7, seed + 21) * a * 40};
  };
}

/** A decaying impulse starting at frame f0 (for impact shakes). */
export const impulse = (f0: number, amp: number, decay = 10) => (f: number) => (f < f0 ? 0 : amp * Math.exp(-(f - f0) / decay));

// ---------------------------------------------------------------- relight

const C = (h: string) => new THREE.Color(h);
const hex = (c: THREE.Color) => '#' + c.getHexString();

/**
 * Midnight-blue relight of a light: keeps its role (intensity, range, position) but moves its
 * colour into the cold palette by brightness: dim lights become navy/steel, bright lights icy.
 */
export function coldColor(color: string, warmth = 0): string {
  const c = C(color);
  const l = Math.min(1, 0.299 * c.r + 0.587 * c.g + 0.114 * c.b + Math.max(c.r, c.g, c.b) * 0.35);
  const cold = l < 0.5 ? C(PAL.navy).lerp(C(PAL.steel), l * 2) : C(PAL.steel).lerp(C(PAL.ice), (l - 0.5) * 2);
  if (warmth) cold.lerp(C('#e8e0d4'), warmth);
  return hex(cold);
}

export interface Relight {
  /** Per-light override by id: colour, intensity multiplier, or drop the light. */
  lights?: Record<string, {color?: string; k?: number; off?: boolean; position?: Vec3; range?: number}>;
  /** Extra lights appended (the total is capped at the engine's 6). */
  add?: LightSpec[];
  /** Global multiplier on every light. */
  k?: number;
  ambient?: string;
  ambientIntensity?: number;
  fog?: {color?: string; near?: number; far?: number};
  background?: string;
}

export function relight(env: EnvironmentSpec, r: Relight = {}): EnvironmentSpec {
  const lights: LightSpec[] = env.lights
    .filter((l) => !r.lights?.[l.id]?.off)
    .map((l) => {
      const o = r.lights?.[l.id] ?? {};
      return {...l, color: o.color ?? coldColor(l.color), intensity: l.intensity * (o.k ?? 1) * (r.k ?? 1), position: o.position ?? l.position, range: o.range ?? l.range};
    });
  const all = [...(r.add ?? []), ...lights].slice(0, 6);
  return {
    ...env,
    keys: undefined,
    lights: all,
    ambient: r.ambient ?? hex(C(coldColor(env.ambient)).multiplyScalar(0.35)),
    ambientIntensity: r.ambientIntensity ?? env.ambientIntensity ?? 1,
    fog: {...env.fog, color: r.fog?.color ?? PAL.midnight, near: r.fog?.near ?? env.fog.near, far: r.fog?.far ?? env.fog.far},
    background: r.background ?? '#040a14',
  };
}

// ---------------------------------------------------------------- shot definition

export interface ShotDef {
  /** Scene id (composition id) of the new shot, e.g. SC-01a. */
  id: string;
  /** Base scene from one of the films. */
  from: string;
  /** Source frame (in the base scene's own 30 fps frames) at output frame 0. */
  at: number;
  /** Length in output frames (60 fps). Include a few frames of handle for transitions. */
  len: number;
  /** Source frames advanced per output frame: 0.5 = real time, smaller = slow motion. Number or a per-frame function. */
  speed?: number | ((f: number) => number);
  cam: Cam;
  relight?: Relight;
  /** Edit the cast (glowing eyes, remove people, add figures). */
  cast?: (c: CharacterInstance[]) => CharacterInstance[];
  /** Environment param overrides (merged over the base's params). */
  params?: Record<string, unknown>;
  pixelation?: number;
  exposure?: number;
  saturation?: number;
  tint?: string;
  gamma?: number;
  far?: number;
}

/** Glow the eyes of these cast ids (or all). */
export const glow = (ids: string[] | 'all', color = PAL.ice, size = 1, fit: {dy?: number; spread?: number} = {}) => (c: CharacterInstance[]) =>
  c.map((i) => (ids === 'all' || ids.includes(i.id) ? {...i, eyeGlow: {color, size, ...fit}} : i));
export const only = (ids: string[]) => (c: CharacterInstance[]) => c.filter((i) => ids.includes(i.id));
export const without = (ids: string[]) => (c: CharacterInstance[]) => c.filter((i) => !ids.includes(i.id));
export const pipe = (...fs: ((c: CharacterInstance[]) => CharacterInstance[])[]) => (c: CharacterInstance[]) => fs.reduce((a, f) => f(a), c);
/** Characters keep their animation but lose lip-sync (no dialogue in the montage). */
const mute = (i: CharacterInstance): CharacterInstance => ({...i, actions: i.actions.filter((a) => a.type !== 'speak')});

export function shot(d: ShotDef): SceneSpec {
  const b = base(d.from);
  // Retime: integrate the speed curve once.
  const sp = d.speed ?? 0.5;
  const map: number[] = [d.at];
  for (let f = 1; f <= d.len + 2; f++) map.push(map[f - 1] + (typeof sp === 'number' ? sp : sp(f - 1)));
  const timeMap = (g: number) => {
    const f = Math.max(0, g - LEAD);
    const i = Math.max(0, Math.min(map.length - 2, Math.floor(f)));
    return map[i] + (map[i + 1] - map[i]) * (f - i);
  };
  const env = relight(b.environment, d.relight);
  if (d.params) env.params = {...(env.params as Record<string, unknown>), ...d.params};
  const shots: CameraShot[] = Array.from({length: d.len}, (_, i) => {
    const k = d.cam(i);
    return {type: 'fixed', start: i + LEAD, end: i + LEAD + 1, ...k, near: k.near ?? 0.05};
  });
  const k0 = d.cam(0);
  shots.unshift({type: 'fixed', start: -1, end: LEAD, ...k0, near: k0.near ?? 0.05});
  return {
    ...b,
    id: d.id,
    title: `Showcase ${d.id} (from ${d.from})`,
    live: true,
    durationInFrames: d.len + LEAD,
    outputFps: OUT_FPS,
    timeMap,
    cameraAtOutput: true,
    environment: env,
    characters: (d.cast ? d.cast(b.characters) : b.characters).map(mute),
    camera: {shots, far: d.far ?? Math.max(60, env.fog.far + 2)},
    dialogue: [],
    audio: undefined,
    look: {
      ...b.look,
      pixelation: d.pixelation ?? 4,
      exposure: d.exposure ?? 1.35,
      gamma: d.gamma ?? b.look?.gamma ?? 0.85,
      saturation: d.saturation ?? 0.32,
      tint: d.tint ?? '#c8dcec',
      vignette: 0.3,
      grain: 0,
      fadeIn: 0,
      fadeOut: 0,
      cutToBlack: undefined,
      titleCard: undefined,
      captions: 'pixel',
    },
  };
}
