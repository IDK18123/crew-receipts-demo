/**
 * The showcase shot library: new camera work in the original films' worlds.
 * Every shot is a separate scene (SC-*), rendered caption-free and silent at 60 fps,
 * then cut together by the edit composition (edit.tsx). Lengths include a few frames of
 * handle either side of the cut.
 */
import type {CharacterInstance, SceneSpec} from '../../engine/types';
import {E, PAL, glow, impulse, keys, pipe, shake, shot, without} from './derive';

const ICE = PAL.ice;
const STEEL = PAL.steel;
const NAVY = PAL.navy;

/** A slow-motion ramp: real time, easing down to `slow` from frame f0 to f1. */
const ramp = (f0: number, f1: number, slow = 0.12, fast = 0.5) => (f: number) => (f <= f0 ? fast : f >= f1 ? slow : fast + (slow - fast) * E.inOut((f - f0) / (f1 - f0)));

// ================================================================ 001 EMERGENCY BROADCAST

/** Impact open: rushing over his shoulder into the emergency broadcast. */
const sc01a = shot({
  id: 'SC-01a', from: 'EB2a', at: 50, len: 54,
  cam: shake(keys(
    [0, {position: [-0.7, 1.32, 1.75], lookAt: [0.22, 0.92, -1.4], fov: 62}],
    [40, {position: [0.12, 1.02, -0.62], lookAt: [0.26, 0.93, -1.5], fov: 38}, E.outExpo],
    [54, {position: [0.15, 1.0, -0.7], lookAt: [0.26, 0.93, -1.5], fov: 36}, E.out],
  ), impulse(0, 0.02, 8), 11, 3),
  relight: {lights: {tv: {color: ICE, k: 1.5}, tvBounce: {color: STEEL, k: 1.2}, moon: {color: STEEL, k: 1.1}, candle: {off: true}}, ambient: '#0a1626'},
  exposure: 1.5,
});

/** The street outside: the whole neighbourhood under a sky that has changed colour. */
const sc01b = shot({
  id: 'SC-01b', from: 'EB3a', at: 70, len: 40, speed: 0.35,
  cam: keys(
    [0, {position: [-5.0, 1.05, 15.0], lookAt: [0.8, 3.6, 2.0], fov: 66, roll: -3}],
    [40, {position: [-4.3, 0.95, 13.2], lookAt: [0.8, 3.8, 2.0], fov: 58, roll: 0}, E.out],
  ),
  relight: {lights: {skyRed: {color: ICE, k: 1.7}, lampA: {color: STEEL, k: 1.2}, lampB: {color: STEEL, k: 1.2}, alarmA: {color: ICE, k: 0.6}, alarmC: {color: ICE, k: 0.6}, moonOut: {color: STEEL, k: 1.4}}, ambient: '#0e1a2c', fog: {color: '#16304e'}},
  exposure: 1.5,
});

/** Then he turns from the window: eyes burning white. */
const sc01c = shot({
  id: 'SC-01c', from: 'EB5', at: 290, len: 52,
  cam: keys(
    [0, {position: [0.52, 1.6, -0.2], lookAt: [0.62, 1.6, 0.42], fov: 52}],
    [16, {position: [0.58, 1.6, 0.0], lookAt: [0.62, 1.6, 0.42], fov: 40}, E.outExpo],
    [52, {position: [0.6, 1.6, 0.06], lookAt: [0.62, 1.6, 0.42], fov: 36}, E.out],
  ),
  relight: {lights: {windowRed: {color: ICE, k: 1.3}, gap: {color: ICE, k: 1.6}, redFill: {color: NAVY, k: 0.6}, candle: {off: true}, tv: {color: STEEL, k: 0.7}, phone: {color: ICE, k: 0.9}}, ambient: '#0a1422'},
  cast: glow(['man']),
  exposure: 1.4,
});

// ================================================================ 002 STAY ASLEEP

/** Match cut from the TV: the same warning glowing on her phone. */
const sc02a = shot({
  id: 'SC-02a', from: 'SA-1a', at: 40, len: 36,
  cam: keys(
    [0, {position: [-1.12, 0.92, -1.74], lookAt: [-1.07, 0.59, -1.89], fov: 44, roll: -8}],
    [36, {position: [-1.1, 0.84, -1.79], lookAt: [-1.07, 0.59, -1.89], fov: 40, roll: -3}, E.out],
  ),
  relight: {lights: {phoneHer: {color: ICE, k: 1.4}, winR: {color: STEEL}, winB: {color: STEEL}}, ambient: '#0c1828'},
  exposure: 1.4,
});

/** She walks past the moonlit window, black against the light. */
const sc02b = shot({
  id: 'SC-02b', from: 'SA-6c', at: 34, len: 66, speed: 0.15,
  cam: keys(
    [0, {position: [-0.45, 0.72, -1.05], lookAt: [1.0, 1.42, 2.6], fov: 54}],
    [66, {position: [-0.3, 0.8, -0.85], lookAt: [1.05, 1.46, 2.6], fov: 50}, E.inOut],
  ),
  relight: {lights: {moon: {color: ICE, k: 1.8}, winR: {color: ICE, k: 1.4}, winB: {color: ICE, k: 1.6}, fill: {color: NAVY, k: 0.3}, phoneHim: {off: true}, phoneHer: {off: true}}, ambient: '#04080e', fog: {color: '#0a1628'}},
  cast: glow(['girlfriend']),
  exposure: 1.45,
});

/** Snap close-up: her face, eyes open and glowing. */
const sc02c = shot({
  id: 'SC-02c', from: 'SA-7c', at: 24, len: 40,
  cam: shake(keys(
    [0, {position: [0.4, 0.8, -1.82], lookAt: [0.55, 1.22, -1.75], fov: 62}],
    [10, {position: [0.42, 0.83, -1.81], lookAt: [0.55, 1.2, -1.75], fov: 42}, E.outExpo],
    [40, {position: [0.42, 0.83, -1.81], lookAt: [0.55, 1.2, -1.75], fov: 40}, E.out],
  ), impulse(10, 0.012, 7), 12, 5),
  relight: {lights: {moon: {color: ICE, k: 1.3}, pillow: {color: STEEL, k: 1.0}, phoneHim: {color: ICE, k: 0.6}, winR: {color: STEEL}, winB: {color: ICE}}, ambient: '#08121e'},
  cast: glow(['girlfriend']),
  exposure: 1.4,
});

// ================================================================ 003 THE FACTORY


/** Low and fast down the aisle of unfinished people, every pair of eyes lit. */
const sc03a = shot({
  id: 'SC-03a', from: 'TF-11', at: 40, len: 60, speed: 0.3,
  cam: shake(keys(
    [0, {position: [0.0, 0.45, -31.5], lookAt: [0.0, 1.9, -60], fov: 70, roll: -4}],
    [60, {position: [0.1, 0.6, -40.5], lookAt: [0.0, 1.8, -60], fov: 60, roll: 2}, E.inOut],
  ), () => 0.004, 9, 17),
  relight: {lights: {chL: {color: STEEL, k: 1.2}, chR: {color: STEEL, k: 1.2}, roomMid: {color: ICE, k: 1.1}, roomNear: {color: STEEL, k: 1.0}, spark: {color: ICE, k: 1.0}}, ambient: '#0c1624', fog: {color: '#0e1a2a'}},
  cast: pipe(glow('all'), without(['evan'])),
  exposure: 1.5,
});

/** The rows of unfinished people, eyes lit in the dark. */
const sc03b = shot({
  id: 'SC-03b', from: 'TF-11', at: 40, len: 40, speed: 0.3,
  cam: keys(
    [0, {position: [0.3, 1.52, -33.8], lookAt: [-2.45, 1.56, -36.0], fov: 46}],
    [40, {position: [0.2, 1.54, -36.6], lookAt: [-2.45, 1.56, -38.6], fov: 46}, E.linear],
  ),
  relight: {lights: {chL: {color: STEEL, k: 1.1}, chR: {color: STEEL, k: 1.1}, roomMid: {color: ICE, k: 0.9}, roomNear: {color: STEEL, k: 0.8}, spark: {color: ICE, k: 1.0}}, ambient: '#08101c', fog: {color: '#0a1626'}},
  cast: pipe(glow('all'), without(['evan'])),
  exposure: 1.45,
});

/** His own face, wearing someone else: impact push. */
const sc03c = shot({
  id: 'SC-03c', from: 'TF-20', at: 34, len: 40,
  cam: shake(keys(
    [0, {position: [7.96, 1.64, 8.45], lookAt: [8.0, 1.62, 9.95], fov: 44}],
    [12, {position: [7.99, 1.62, 9.1], lookAt: [8.0, 1.62, 9.95], fov: 34}, E.outExpo],
    [40, {position: [7.99, 1.62, 9.16], lookAt: [8.0, 1.62, 9.95], fov: 32}, E.out],
  ), impulse(12, 0.01, 8), 12, 7),
  relight: {lights: {entrance: {color: ICE, k: 1.2}, amberEntr: {color: STEEL, k: 0.8}, key: {color: STEEL, k: 0.8}, mid: {color: STEEL, k: 0.6}, right: {color: STEEL, k: 0.6}, far: {color: STEEL, k: 0.6}}, ambient: '#0a1420'},
  cast: glow(['clone']),
  exposure: 1.35,
});

// ================================================================ 004 THE BUNKER

/** Civil Defense Shelter 7: the crowd walks into the open blast doors. Monumental, from the ground. */
const sc04a = shot({
  id: 'SC-04a', from: 'TB-66', at: 10, len: 84, speed: 0.4,
  cam: keys(
    [0, {position: [19.4, 0.28, 12.4], lookAt: [30, 3.6, 12.5], fov: 62, roll: -3}],
    [84, {position: [21.6, 0.95, 12.45], lookAt: [30, 3.8, 12.5], fov: 50, roll: 0}, E.inOut],
  ),
  relight: {lights: {beacon: {color: ICE, k: 1.0}, redFlood: {color: STEEL, k: 1.2}, redFlood2: {color: NAVY, k: 1.0}, moon: {color: ICE, k: 1.3}, lamp: {color: STEEL, k: 0.8}, faceN: {color: ICE, k: 0.6}}, ambient: '#0a1626', fog: {color: '#10223a', near: 6, far: 48}},
  exposure: 1.45,
});

/** The outsider: the one who came from the surface, eyes lit. */
const sc04b = shot({
  id: 'SC-04b', from: 'TB-67', at: 30, len: 40,
  cam: keys(
    [0, {position: [23.55, 1.5, 9.4], lookAt: [24.0, 1.62, 8.6], fov: 44}],
    [40, {position: [23.7, 1.56, 9.15], lookAt: [24.0, 1.62, 8.6], fov: 38}, E.out],
  ),
  relight: {lights: {beacon: {color: ICE, k: 1.0}, redFlood: {color: STEEL, k: 1.0}, redFlood2: {color: NAVY}, moon: {color: ICE, k: 1.2}, lamp: {color: STEEL, k: 0.6}, faceN: {color: ICE, k: 0.9}}, ambient: '#0a1626', fog: {color: '#10223a'}},
  cast: glow(['outsider']),
  exposure: 1.4,
});

// ================================================================ 005 THE LIGHTHOUSE

/** The lighthouse in the storm, from the rocks: the beam sweeps over the lens. */
const sc05a = shot({
  id: 'SC-05a', from: 'LH-01', at: 30, len: 70,
  cam: keys(
    [0, {position: [11.5, -0.6, -17.5], lookAt: [0, 14.5, 0], fov: 64, roll: 6}],
    [70, {position: [9.8, 0.2, -14.8], lookAt: [0, 16.5, 0], fov: 56, roll: 2}, E.inOut],
  ),
  relight: {lights: {moon: {color: STEEL, k: 1.2}, lantern: {color: ICE, k: 1.6}, flash: {color: ICE, k: 1.0}, fill: {color: NAVY, k: 1.0}}, ambient: '#142a40', fog: {color: '#16304a', near: 8, far: 150}, background: '#0c1c30'},
  exposure: 1.4,
});

/** The keeper, drowned eleven years ago, standing on the gallery in the rain. */
const keeperOnGallery: CharacterInstance = {id: 'keeperG', character: 'keeper', position: [0.0, -2.25], heading: 180, actions: [{type: 'lookAt', start: -9999, end: 99999, target: [0, 17.5, -12], blend: 1}], elevation: 19.02, eyeGlow: {color: ICE, size: 1.2}};
const sc05b = shot({
  id: 'SC-05b', from: 'LH-38', at: 30, len: 46,
  cam: keys(
    [0, {position: [1.2, 17.2, -9.2], lookAt: [0.0, 20.3, -2.25], fov: 44}],
    [46, {position: [1.0, 17.5, -8.0], lookAt: [0.0, 20.4, -2.25], fov: 38}, E.out],
  ),
  relight: {lights: {moon: {color: STEEL, k: 1.2}, lantern: {color: ICE, k: 1.8}, flash: {color: ICE, k: 1.0}, fill: {color: NAVY, k: 1.0}}, ambient: '#142a40', fog: {color: '#16304a', near: 8, far: 150}, background: '#0c1c30'},
  cast: (c) => [...c, keeperOnGallery],
  exposure: 1.4,
});

// ================================================================ 006 THE SNOW GLOBE

/** Five enormous fingers through the clouds over the town. */
const sc06a = shot({
  id: 'SC-06a', from: 'SG-29-wide-fingers', at: 20, len: 66, speed: 0.3,
  cam: keys(
    [0, {position: [-3.6, 0.45, -5.2], lookAt: [6, 28, 40], fov: 84, roll: -5}],
    [66, {position: [-3.9, 0.7, -4.0], lookAt: [6, 30, 40], fov: 74, roll: -1}, E.inOut],
  ),
  relight: {lights: {moon: {color: ICE, k: 1.3}, lp2: {color: STEEL, k: 0.8}, giant: {color: ICE, k: 1.0}}, ambient: '#3a4e6a', fog: {color: '#1a304c'}, background: '#0c1a2c'},
  exposure: 1.35,
});

/** Danny, in bed, staring at the window: his eyes catch the light. */
const sc06b = shot({
  id: 'SC-06b', from: 'SG-42-eyes', at: 20, len: 40,
  cam: shake(keys(
    [0, {position: [0.73, 4.24, -9.75], lookAt: [0.12, 3.98, -10.52], fov: 44}],
    [10, {position: [0.6, 4.3, -9.93], lookAt: [0.12, 4.0, -10.52], fov: 28}, E.outExpo],
    [40, {position: [0.58, 4.3, -9.95], lookAt: [0.12, 4.0, -10.52], fov: 26}, E.out],
  ), impulse(10, 0.008, 8), 12, 13),
  relight: {lights: {bed: {color: STEEL, k: 0.8}, desk: {color: STEEL, k: 0.5}, hall: {color: NAVY, k: 0.5}, moon: {color: ICE, k: 1.0}, giant: {color: ICE, k: 0.8}, faceGlow: {color: ICE, k: 1.3}}, ambient: '#1e2a40'},
  cast: glow(['dannyBed']),
  exposure: 1.3,
});

/** The globe in his hands: their whole town inside the glass. */
const sc06c = shot({
  id: 'SC-06c', from: 'SG-17-grab', at: 24, len: 40, speed: 0.25,
  cam: keys(
    [0, {position: [0.55, 0.95, -12.25], lookAt: [-0.27, 0.72, -11.52], fov: 40}],
    [40, {position: [0.36, 0.9, -12.08], lookAt: [-0.27, 0.72, -11.52], fov: 36}, E.out],
  ),
  relight: {lights: {fire: {color: STEEL, k: 1.0}, lamp: {color: ICE, k: 0.9}, tree: {color: STEEL, k: 0.8}, ceil: {color: STEEL, k: 0.6}, moon: {color: ICE, k: 1.0}}, ambient: '#1c2638'},
  cast: glow(['danny']),
  exposure: 1.3,
});

// ================================================================ 007 THE MAN ON THE ROOF

const roofLight = {moon: {color: ICE, k: 1.25}, lp10: {color: STEEL, k: 0.6}, rim: {color: ICE, k: 1.8}, fill4: {color: STEEL, k: 0.8}};

/** Low-angle reveal: it crouches on the neighbour's roof, against the sky. */
const sc07a = shot({
  id: 'SC-07a', from: 'MR2-25-low', at: 30, len: 80, speed: 0.3,
  cam: keys(
    [0, {position: [2.3, 0.35, 4.9], lookAt: [4.3, 8.9, 11.2], fov: 34, roll: 5}],
    [80, {position: [2.55, 0.5, 5.4], lookAt: [4.3, 9.0, 11.2], fov: 26, roll: 1}, E.inOut],
  ),
  relight: {lights: roofLight, ambient: '#34465e', fog: {color: '#16283e'}, background: '#0a1626'},
  params: {creatureGlow: ICE},
  exposure: 1.35,
});

/** Its fingers on the eave. */
const sc07b = shot({
  id: 'SC-07b', from: 'MR2-00-hand', at: 110, len: 34, speed: 0.4,
  cam: keys(
    [0, {position: [1.55, 4.3, -8.3], lookAt: [1.15, 5.12, -9.05], fov: 40}],
    [34, {position: [1.45, 4.5, -8.5], lookAt: [1.15, 5.12, -9.05], fov: 34}, E.out],
  ),
  relight: {lights: {moon: {color: ICE, k: 1.1}, 'fill1.9': {color: STEEL, k: 0.7}, rimH: {color: ICE, k: 1.2}}, ambient: '#34465e', fog: {color: '#16283e'}, background: '#0a1626'},
  exposure: 1.35,
});

/** Its face: nearly featureless, two white points. */
const sc07c = shot({
  id: 'SC-07c', from: 'MR2-27-face', at: 50, len: 44,
  cam: shake(keys(
    [0, {position: [3.6, 8.75, 7.5], lookAt: [4.93, 10.03, 11.3], fov: 34}],
    [12, {position: [4.0, 9.2, 8.6], lookAt: [4.93, 10.03, 11.3], fov: 26}, E.outExpo],
    [44, {position: [4.05, 9.25, 8.7], lookAt: [4.93, 10.03, 11.3], fov: 24}, E.out],
  ), impulse(12, 0.015, 9), 10, 9),
  relight: {lights: {...roofLight}, ambient: '#34465e', fog: {color: '#16283e'}, background: '#0a1626'},
  params: {creatureGlow: ICE},
  exposure: 1.35,
});

// ================================================================ 008 THE LAST TRAIN

const trainLight = {f0: {color: ICE, k: 1.0}, f1: {color: ICE, k: 1.0}, f2: {color: ICE, k: 1.0}, f3: {color: ICE, k: 1.0}, rim: {color: STEEL, k: 0.8}};
const passengers = ['elder', 'suit', 'nurse', 'teen', 'student', 'widow', 'mother', 'bald', 'worker'];

/** Racing down the carriage while every head turns. */
const sc08a = shot({
  id: 'SC-08a', from: 'LTC-3f', at: 60, len: 64, speed: 0.45,
  cam: keys(
    [0, {position: [0.0, 1.5, 7.9], lookAt: [0.0, 1.3, -6], fov: 62}],
    [64, {position: [0.0, 1.42, 1.9], lookAt: [0.0, 1.25, -6], fov: 54}, E.inOut],
  ),
  relight: {lights: trainLight, ambient: '#142234', fog: {color: '#0a1626', near: 10, far: 40}},
  cast: pipe(without(['man']), glow(passengers, ICE, 0.9)),
  exposure: 1.4,
});

/** All of them, staring. */
const sc08b = shot({
  id: 'SC-08b', from: 'LTC-1f', at: 60, len: 40, speed: 0.2,
  cam: keys(
    [0, {position: [-0.1, 1.6, 4.2], lookAt: [0.0, 1.05, -2.5], fov: 50}],
    [40, {position: [-0.1, 1.58, 3.7], lookAt: [0.0, 1.05, -2.5], fov: 46}, E.out],
  ),
  relight: {lights: trainLight, ambient: '#142234', fog: {color: '#0a1626', near: 10, far: 40}},
  cast: pipe(without(['man']), glow(passengers, ICE, 0.9)),
  exposure: 1.4,
});

/** The old man: "Somewhere you don't come back from." */
const sc08c = shot({
  id: 'SC-08c', from: 'LTC-2f', at: 70, len: 40,
  cam: shake(keys(
    [0, {position: [0.42, 1.12, 0.9], lookAt: [1.08, 1.12, 1.4], fov: 40}],
    [10, {position: [0.66, 1.13, 1.08], lookAt: [1.08, 1.13, 1.4], fov: 30}, E.outExpo],
    [40, {position: [0.68, 1.13, 1.09], lookAt: [1.08, 1.13, 1.4], fov: 28}, E.out],
  ), impulse(10, 0.008, 8), 12, 11),
  relight: {lights: trainLight, ambient: '#142234', fog: {color: '#0a1626', near: 10, far: 40}},
  cast: pipe(without(['man']), glow(['elder'], ICE, 0.85, {dy: -0.12, spread: 0.8})),
  exposure: 1.35,
});

export const showcaseShots: SceneSpec[] = [
  sc01a, sc01b, sc01c,
  sc02a, sc02b, sc02c,
  sc03a, sc03b, sc03c,
  sc04a, sc04b,
  sc05a, sc05b,
  sc06a, sc06b, sc06c,
  sc07a, sc07b, sc07c,
  sc08a, sc08b, sc08c,
];
void ramp;
