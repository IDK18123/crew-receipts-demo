import type {SceneSpec} from '../engine/types';
import {hallwayTest} from './hallway-test';
import {nightShiftPart1} from './night-shift-part1';
import {nightShiftPart2} from './night-shift-part2';

/** Every scene listed here becomes a Remotion composition (id = scene.id). */
export const scenes: SceneSpec[] = [hallwayTest, nightShiftPart1, nightShiftPart2];
