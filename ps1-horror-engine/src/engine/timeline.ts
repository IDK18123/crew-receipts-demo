import type {Easing, FlickerPattern, Vec3} from './types';

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const DEG = Math.PI / 180;

/** Shortest-path angle interpolation (radians). */
export const lerpAngle = (a: number, b: number, t: number) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

export function ease(kind: Easing | undefined, t: number): number {
  t = clamp(t);
  switch (kind) {
    case 'easeIn':
      return t * t;
    case 'easeOut':
      return 1 - (1 - t) * (1 - t);
    case 'linear':
      return t;
    case 'hesitant': {
      // Slow start, a small stall in the middle, then commit.
      const s = t * t * (3 - 2 * t);
      return clamp(s - Math.sin(t * Math.PI * 2) * 0.06);
    }
    case 'easeInOut':
    default:
      return t * t * (3 - 2 * t);
  }
}

/** Normalised progress of `frame` through [start, end]. */
export const progress = (frame: number, start: number, end: number) => clamp((frame - start) / Math.max(1, end - start));

/** Fade-in / fade-out window, 0..1. */
export const windowBlend = (frame: number, start: number, end: number, blend: number) =>
  smoothstep(start, start + blend, frame) * (1 - smoothstep(end - blend, end, frame));

// ---------------------------------------------------------------- noise

/** Deterministic hash → [0, 1). */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
};

/** 1D value noise, smooth, [0, 1). */
export const noise1 = (x: number) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash(i), hash(i + 1), u);
};

/** Scheduled switching (frames): stutters for 8 frames before `offAt`, dark until `onAt`. */
export function switchLevel(frame: number, offAt?: number, onAt?: number): number {
  if (offAt === undefined) return 1;
  if (onAt !== undefined && frame >= onAt) return 1;
  if (frame >= offAt) return 0;
  if (frame >= offAt - 8) return hash(frame * 4.7 + offAt) > 0.45 ? 1 : 0.1;
  return 1;
}

/** Light intensity multiplier for a flicker pattern at a time in seconds. */
export function flicker(pattern: FlickerPattern | undefined, t: number, seed = 0): number {
  switch (pattern) {
    case 'flicker': {
      // Mostly on, with fast random dropouts.
      const slot = Math.floor(t * 18 + seed * 13);
      const drop = hash(slot + seed) < 0.22 ? 0.15 + hash(slot * 3.1) * 0.35 : 1;
      return drop * (0.85 + noise1(t * 9 + seed) * 0.15);
    }
    case 'dying': {
      // Long dark gaps with bursts of buzzing light.
      const slot = Math.floor(t * 10 + seed * 7);
      const burst = noise1(t * 0.9 + seed * 3) > 0.45;
      const on = burst && hash(slot) > 0.3;
      return on ? 0.7 + hash(slot * 1.7) * 0.3 : 0.04;
    }
    case 'strobe':
      return Math.floor(t * 8 + seed) % 2 === 0 ? 1 : 0.05;
    case 'fluorescent': {
      // Steady tube with a faint 'breathing' and rare, quick stutters.
      const slot = Math.floor(t * 24 + seed * 11);
      const stutter = hash(Math.floor(t * 1.3 + seed)) > 0.8 && hash(slot) < 0.35;
      return stutter ? 0.45 + hash(slot * 2.3) * 0.2 : 0.95 + noise1(t * 3 + seed) * 0.05;
    }
    case 'pulse':
      return 0.82 + 0.18 * Math.sin(t * 2 + seed);
    case 'steady':
    default:
      return 1;
  }
}
