import type {CameraKey, LightSpec, SceneSpec} from '../../engine/types';
import {CITY, type CityParams} from './world';

/** 009 look development: one still-friendly scene per set (City009Look*). */
const look = (id: string, params: CityParams, cam: CameraKey, o: {ambient?: string; amb?: number; fog?: [string, number, number]; lights?: LightSpec[]; exposure?: number} = {}): SceneSpec => ({
  id,
  live: true,
  fps: 30,
  durationInFrames: 90,
  environment: {
    type: 'lastCity',
    params: params as unknown as Record<string, unknown>,
    ambient: o.ambient ?? '#4a5260',
    ambientIntensity: o.amb ?? 0.5,
    fog: {color: o.fog?.[0] ?? '#141a22', near: o.fog?.[1] ?? 60, far: o.fog?.[2] ?? 900},
    background: o.fog?.[0] ?? '#141a22',
    lights: o.lights ?? [],
  },
  characters: [],
  camera: {shots: [{type: 'fixed', start: 0, end: 90, ...cam}], far: 2400},
  look: {pixelation: 4, exposure: o.exposure ?? 1.25, grain: 0.05, vignette: 0.3, captions: 'pixel'},
});

export const cityLookdev: SceneSpec[] = [
  look('City009LookHook', {show: ['city', 'street'], night: true, clock: () => '23:59'}, {position: [-30, 34, 20], lookAt: [-20, 18, -160], fov: 58}),
  look('City009LookStreet', {show: ['street'], night: true, clock: () => '23:59'}, {position: [-31, 1.7, -78], lookAt: [-30, 6.5, -96], fov: 55}, {
    lights: [{id: 'l1', position: [-30, 7.5, -94], color: '#dfe8e0', intensity: 1.6, range: 14}, {id: 'l2', position: [-24, 7.5, -72], color: '#ffd9a0', intensity: 1.4, range: 16}],
  }),
  look('City009LookWall', {show: ['wall'], night: true, gate: () => 0.6, buses: () => [
    {x: 0, z: -330, rot: 0, dist: 0, lights: 1},
    {x: 4, z: -350, rot: 0.1, dist: 0, lights: 1, door: 1},
  ], creature: () => ({x: 40, z: -980, rise: 0, rot: 0.2, phase: 0.6, bow: 0.3})}, {position: [0, 6, -200], lookAt: [0, 14, -300], fov: 62}, {ambient: '#3a4250', fog: ['#1a2028', 40, 1300]}),
  look('City009LookObsView', {show: ['obs', 'wall'], night: true, windows: () => 0, gate: () => 0.6, buses: () => [
    {x: 0, z: -330, rot: 0, dist: 0, lights: 1},
    {x: 4, z: -350, rot: 0.1, dist: 0, lights: 1, door: 1},
  ], creature: () => ({x: 40, z: -980, rise: 0, rot: 0.2, phase: 0.6, bow: 0.3})}, {position: [33, 79.6, -260.6], lookAt: [14, 30, -420], fov: 58}, {ambient: '#3a4250', fog: ['#1a2028', 40, 1300]}),
  look('City009LookApt', {show: ['apartment'], night: false, morning: true, letters: 24, aptDoor: () => 0}, {position: [-45, 25.5, -122.6], lookAt: [-48, 24.6, -126], fov: 62}, {
    ambient: '#8a90a0', amb: 0.75, fog: ['#9aa4b0', 40, 600],
    lights: [{id: 'win', position: [-47.25, 26, -127.5], color: '#c8d4e4', intensity: 1.8, range: 7}],
  }),
  look('City009LookObs', {show: ['obs', 'city'], night: true, windows: () => 0}, {position: [36, 79.4, -254], lookAt: [33, 78.8, -262], fov: 62}, {
    ambient: '#36404e', amb: 0.55, lights: [{id: 'm', position: [34, 80, -263], color: '#9aaac0', intensity: 1.2, range: 12}],
  }),
  look('City009LookStation', {show: ['station'], terminal: () => 'result'}, {position: [1000, 1.7, -4], lookAt: [1000, 1.3, -11.5], fov: 60}, {
    ambient: '#7a8476', amb: 0.6, fog: ['#1a1e1a', 10, 60],
    lights: [{id: 't1', position: [1000, 6, -6], color: '#e4ecd8', intensity: 1.6, range: 14}, {id: 't2', position: [1000, 6, 6], color: '#e4ecd8', intensity: 1.4, range: 14}],
  }),
  look('City009LookGreenhouse', {show: ['greenhouse'], memory: true}, {position: [3000, 1.6, 9], lookAt: [3000, 1.0, -4], fov: 60}, {
    ambient: '#d8c8a0', amb: 0.8, fog: ['#c8b890', 8, 50], lights: [{id: 's', position: [3001, 4, 0], color: '#ffe0a8', intensity: 1.6, range: 18}],
  }),
];
