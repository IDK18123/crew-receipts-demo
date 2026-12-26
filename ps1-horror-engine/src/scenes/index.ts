import type {EpisodeSpec, SceneSpec} from '../engine/types';
import {emergencyBroadcast, emergencyBroadcastScenes} from './emergency-broadcast';
import {stayAsleep, stayAsleepScenes} from './stay-asleep';
import {theFactory, theFactoryScenes} from './the-factory';
import {theBunker, theBunkerScenes} from './the-bunker';
import {theLighthouse, theLighthouseScenes} from './the-lighthouse';
import {lighthouseBTS} from './lighthouse-bts';
import {snowGlobeLookdev} from './snowglobe-lookdev';
import {theSnowGlobe, theSnowGlobeScenes} from './the-snow-globe';
import {communityMessage} from './community-message';
import {roofLookdev} from './roof-lookdev';
import {trainLookdev, trainLookdevCab, trainLookdevCar, trainLookdevStation, trainPhotoHeads, trainPhotoHome} from './train-lookdev';
import {theManOnTheRoof, theManOnTheRoofScenes} from './the-man-on-the-roof';
import {theManOnTheRoofV2, theManOnTheRoofV2Scenes} from './the-man-on-the-roof-v2';
import {cityLookdev} from '../productions/the-last-city/lookdev';
import {theLastCity, theLastCityClean, theLastCityScenes} from '../productions/the-last-city/episode';
import {theLastTrain, theLastTrainScenes, theLastTrainClassic, theLastTrainClassicScenes} from './the-last-train';
import {showcaseShots} from '../productions/showcase-001-008/shots';
import {hallwayTest} from './hallway-test';
import {nightShiftPart1} from './night-shift-part1';
import {nightShiftPart2} from './night-shift-part2';
import {nightShiftPart3} from './night-shift-part3';
import {nightShiftPart4} from './night-shift-part4';

/** Every scene listed here becomes a Remotion composition (id = scene.id). */
export const scenes: SceneSpec[] = [hallwayTest, nightShiftPart1, nightShiftPart2, nightShiftPart3, nightShiftPart4, ...emergencyBroadcastScenes, ...stayAsleepScenes, ...theFactoryScenes, ...theBunkerScenes, ...theLighthouseScenes, ...lighthouseBTS, snowGlobeLookdev, ...theSnowGlobeScenes, roofLookdev, trainLookdev, trainLookdevCar, trainLookdevCab, trainLookdevStation, trainPhotoHeads, trainPhotoHome, ...theManOnTheRoofScenes, ...theManOnTheRoofV2Scenes, ...theLastTrainScenes, ...theLastTrainClassicScenes, ...showcaseShots, ...cityLookdev, ...theLastCityScenes];

/** Multi-scene films, each rendered as one continuous composition. */
export const episodes: EpisodeSpec[] = [emergencyBroadcast, stayAsleep, theFactory, theBunker, theLighthouse, theSnowGlobe, communityMessage, theManOnTheRoof, theManOnTheRoofV2, theLastTrain, theLastTrainClassic, theLastCity, theLastCityClean];
