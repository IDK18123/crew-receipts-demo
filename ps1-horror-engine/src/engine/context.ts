import {createContext, useContext, useMemo} from 'react';
import type {PS1MaterialOptions, PS1Shared} from './ps1/material';
import {createPS1Material} from './ps1/material';
import type {SceneSpec} from './types';
import type {CameraState} from './camera/evaluate';

export interface SceneRuntime {
  spec: SceneSpec;
  frame: number;
  fps: number;
  /** Seconds since scene start. */
  t: number;
  shared: PS1Shared;
  /** Current (flickered) intensity multiplier of a scene light by id, 0..1+. */
  lightLevel: (id: string) => number;
  camera: CameraState;
}

export const SceneContext = createContext<SceneRuntime | null>(null);

export const useScene = () => {
  const s = useContext(SceneContext);
  if (!s) throw new Error('useScene must be used inside <SceneRenderer>');
  return s;
};

/** Memoised PS1 material bound to the scene's shared uniforms. */
export const usePS1Material = (opts: PS1MaterialOptions, deps: unknown[] = []) => {
  const {shared} = useScene();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => createPS1Material(shared, opts), [shared, ...deps]);
};
