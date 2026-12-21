import type {SceneSpec} from '../engine/types';
import {hallwayTest} from './hallway-test';

/** Every scene listed here becomes a Remotion composition (id = scene.id). */
export const scenes: SceneSpec[] = [hallwayTest];
