import type {CameraSpec, Vec3} from '../types';
import {ease, lerp, lerp3, noise1, progress} from '../timeline';

export interface CameraState {
  position: Vec3;
  lookAt: Vec3;
  fov: number;
  shotIndex: number;
  near?: number;
  roll?: number;
}

/**
 * Evaluate the camera for a frame. Shots are hard cuts (classic fixed angles);
 * inside a shot the camera can hold, move slowly, or track a character.
 * `heads` maps character ids to their current head positions for 'track' shots.
 */
export function evaluateCamera(spec: CameraSpec, frame: number, fps: number, heads: Record<string, Vec3>): CameraState {
  const shots = spec.shots;
  let idx = shots.findIndex((s) => frame >= s.start && frame < s.end);
  if (idx < 0) idx = frame < shots[0].start ? 0 : shots.length - 1;
  const s = shots[idx];
  let st: CameraState;
  if (s.type === 'fixed') {
    st = {position: s.position, lookAt: s.lookAt, fov: s.fov ?? 50, shotIndex: idx, near: s.near, roll: s.roll};
  } else if (s.type === 'move') {
    const p = ease(s.ease ?? 'easeInOut', progress(frame, s.start, s.end));
    st = {
      position: lerp3(s.from.position, s.to.position, p),
      lookAt: lerp3(s.from.lookAt, s.to.lookAt, p),
      fov: lerp(s.from.fov ?? 50, s.to.fov ?? 50, p),
      shotIndex: idx,
      near: s.from.near === undefined && s.to.near === undefined ? undefined : lerp(s.from.near ?? 0.05, s.to.near ?? 0.05, p),
      roll: s.from.roll === undefined && s.to.roll === undefined ? undefined : lerp(s.from.roll ?? 0, s.to.roll ?? 0, p),
    };
  } else {
    const h = heads[s.target] ?? [0, 1.6, 0];
    const o = s.offset ?? [0, 0, 0];
    st = {position: s.position, lookAt: [h[0] + o[0], h[1] + o[1], h[2] + o[2]], fov: s.fov ?? 50, shotIndex: idx, near: s.near, roll: s.roll};
  }

  const hh = spec.handheld ?? 0;
  if (hh > 0) {
    const t = frame / fps;
    const n = (k: number) => (noise1(t * 0.7 + k * 17.3) - 0.5) * 2 * hh;
    st = {
      ...st,
      position: [st.position[0] + n(1), st.position[1] + n(2) * 0.6, st.position[2] + n(3) * 0.5],
      lookAt: [st.lookAt[0] + n(4) * 1.5, st.lookAt[1] + n(5), st.lookAt[2]],
    };
  }
  return st;
}
