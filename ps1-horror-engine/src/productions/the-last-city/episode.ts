import type {CameraKey, CameraShot, CharacterAction, CharacterInstance, CharacterProp, DialogueLine, EpisodeSpec, LightSpec, SceneSpec, Vec2, Vec3} from '../../engine/types';
import {clamp, hash, lerp, noise1, smoothstep} from '../../engine/timeline';
import {CITY, roadY, type Bus, type CityModule, type CityParams, type Paper, TOWERS} from './world';
import type {CreatureState} from './creature';
import {cityTex as CT} from './textures';
import {TIMING} from './timing';

/**
 * 009 — THE LAST CITY. LostPolygon Studios.
 *
 * Built like 008: every time below is episode time (seconds, 30 fps). The world state (windows,
 * buses, the crowd, the entity) is a function of episode time; each shot is its own scene that
 * looks at that world through its own camera. One geography: District 6 (street x = -30), the
 * depot ramp (x = 0, z -232..-198), the gate (z -300), the field beyond, the old control tower
 * (observation room, 78 m up, x 25..43, z -261..-252). The apartment is floor 9 of a tower on
 * the street; the power station and the greenhouse are separate rooms far to the east.
 */

const FPS = 30;
const F = (s: number) => Math.round(s * FPS);

// ---------------------------------------------------------------- voices (start times, seconds)

export const VO: Record<string, number> = {
  s01: 0.1, s02: 7.8, s03: 24.8, s04: 39.2,
  p1: 52.2, d1: 56.5, p2: 58.5, s05: 61.4, d2: 65.8, p3: 72.3, d3: 74.0,
  s06: 77.8, s07: 88.6, p4: 105.4, d4: 107.2, s08: 109.6,
  s09: 124.0, s10: 142.6, s11: 149.8, s12: 162.5,
};
const at = (id: string) => VO[id];
const ph0 = (id: string, i = 0) => at(id) + TIMING[id].phrases![i].start;
const ph1 = (id: string, i = 0) => at(id) + TIMING[id].phrases![i].end;

/** Story events (seconds). */
export const EV = {
  midnight1: 6.0, // the hook: 00:00, siren, the city goes dark
  siren2: ph0('s06', 2) - 0.2, // "At midnight, the sirens sounded."
  dark2: ph0('s06', 3) - 0.15, // "The entire city went dark."
  tremble: ph0('s08', 1) - 0.1,
  emerge: ph0('s08', 2) - 0.6,
  screams: ph0('s08', 4) - 0.3,
  pull: ph0('s08', 5) + 0.2,
  knock: ph0('s11', 0) + 1.35,
  doorOpen: 153.4,
  black: 164.4,
  end: 166.5,
};

// ---------------------------------------------------------------- the cut list (seconds)

export const CUT = {
  a1: 0, a2: 2.55, a3: 4.5, a4: 6.3,
  b1: 7.8, b2: 11.6, b3: 13.4, b4: 17.6, b5: 21.7,
  c1: 24.6, c2: 28.1, c3: 31.4, c4: 35.0, c5: 37.5,
  d1: 39.2, d2: 42.4, d3: 44.6, d4: 48.6, d5: 49.6,
  e1: 52.0, e2: 56.3, e3: 58.3, e4: 61.2, e5: 65.6, e6: 72.2, e7: 73.8,
  f1: 77.4, f2: 81.5, f3: 83.4, f4: 85.9,
  g1: 88.6, g2: 91.7, g3: 93.8, g4: 97.2, g5: 100.6, g6: 103.4, g7: 105.2, g8: 107.0,
  h1: 109.4, h2: 111.4, h3: 113.8, h4: 116.8, h5: 119.0, h6: 121.4,
  i1: 123.6, i2: 128.0, i3: 132.0, i4: 136.6,
  j1: 141.8, j2: 145.4,
  k1: 149.4, k2: 152.9, k3: 155.3, k4: 157.3, k5: 160.8,
  black: EV.black, end: EV.end,
};
const C = CUT;

// ---------------------------------------------------------------- world state over time

/** Window light per tower: on, except the two midnight waves (outward from the street display). */
const windowLevel = (f: number, tower: number, x: number, z: number) => {
  const t = f / FPS;
  const wave = (T: number) => {
    const d = Math.hypot(x - CITY.display.x, z - CITY.display.z);
    const off = T + 0.12 + d / 170 + hash(tower * 1.37) * 0.35;
    if (t < off - 0.12) return 1;
    if (t > off) return 0;
    return hash(Math.floor(t * 30) + tower) > 0.5 ? 1 : 0.15; // a short stutter as each block's breaker trips
  };
  if (t < 60) return wave(EV.midnight1);
  return wave(EV.dark2);
};
const clockAt = (f: number) => (f / FPS >= EV.midnight1 - 0.05 ? '00:00' : '23:59');
const night = (t: number) => t < C.b1 || (t >= C.f1 && t < C.k1);

// ---- buses: three, out of the depot, up the ramp, through the gate, a stop in the field, away.

type P3 = [number, number, number];
const OUT_PATH: P3[] = [[0, -4, -186], [0, -4, -198], [0, 0, -232], [0, 0, -305], [0, 0, -440], [6, 0, -462], [26, 0, -480], [70, 0, -500], [180, 0, -530], [420, 0, -580]];
const pathLen = (() => {
  const L = [0];
  for (let i = 1; i < OUT_PATH.length; i++) {
    const a = OUT_PATH[i - 1], b = OUT_PATH[i];
    L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[2] - a[2]));
  }
  return L;
})();
const pathAt = (s: number): {p: P3; dir: [number, number]} => {
  const L = pathLen;
  const ss = clamp(s, 0, L[L.length - 1]);
  let i = 1;
  while (i < L.length - 1 && L[i] < ss) i++;
  const a = OUT_PATH[i - 1], b = OUT_PATH[i];
  const u = (ss - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
  const p: P3 = [lerp(a[0], b[0], u), 0, lerp(a[2], b[2], u)];
  p[1] = roadY(p[2]);
  const dl = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
  return {p, dir: [(b[0] - a[0]) / dl, (b[2] - a[2]) / dl]};
};
const VMAX = 18;
interface BusPlan {t0: number; stopZ: number; depart: number}
export const BUSES: BusPlan[] = [
  {t0: 82.2, stopZ: -400, depart: 103.0},
  {t0: 85.1, stopZ: -386, depart: 103.7},
  {t0: 88.6, stopZ: -372, depart: 104.6},
];
const sStop = (b: BusPlan) => -186 - b.stopZ + 0; // the path is straight to the stop
/** Distance along the path at time t (accelerate 2 s, cruise, brake over the last 25 m, dwell, pull away). */
const busS = (b: BusPlan, t: number) => {
  const S = sStop(b);
  const ta = 2, sa = (VMAX * ta) / 2, sd = 25, td = (2 * sd) / VMAX;
  void sa;
  const tc = (S - sa - sd) / VMAX;
  const u = t - b.t0;
  if (u <= 0) return 0;
  if (u < ta) return (VMAX / ta) * u * u * 0.5;
  if (u < ta + tc) return sa + VMAX * (u - ta);
  if (u < ta + tc + td) {
    const w = u - ta - tc;
    return sa + VMAX * tc + VMAX * w - (VMAX / td) * w * w * 0.5;
  }
  if (t < b.depart) return S;
  const w = t - b.depart;
  const acc = 2.2, vm = 12;
  const tw = vm / acc;
  return S + (w < tw ? 0.5 * acc * w * w : 0.5 * acc * tw * tw + vm * (w - tw));
};
export const busArrive = (b: BusPlan) => {
  const S = sStop(b);
  return b.t0 + 2 + (S - VMAX - 25) / VMAX + (2 * 25) / VMAX;
};
const busesAt = (f: number): Bus[] => {
  const t = f / FPS;
  return BUSES.flatMap((b) => {
    if (t < b.t0 - 0.5 || t > b.depart + 40) return [];
    const s = busS(b, t);
    const {p, dir} = pathAt(s);
    const arr = busArrive(b);
    const door = t < arr + 0.3 ? 0 : t < b.depart - 0.7 ? smoothstep(arr + 0.3, arr + 1.0, t) : smoothstep(b.depart - 0.1, b.depart - 0.7, t);
    return [{x: p[0], y: p[1], z: p[2], rot: Math.atan2(-dir[0], -dir[1]), dist: s, lights: 1, door, sign: 'RELOCATION SERVICE'}];
  });
};
/** Where a bus's door is while it stands (world x, z). */
const doorAt = (b: BusPlan): Vec2 => [1.9, b.stopZ - 4.35];

// ---- the entity

const creatureAt = (f: number): CreatureState | null => {
  const t = f / FPS;
  if (t < EV.emerge - 0.5 || t > C.i1) return null;
  const u = t - EV.emerge;
  return {x: 60 - u * 0.8, z: -1010 + u * 9.5, rise: 0, rot: -0.05, phase: 0.4 + u * 0.55, bow: clamp(0.15 + u * 0.05, 0, 0.6), scale: 1.15, presence: smoothstep(0, 4.5, u)};
};
const trembleAt = (f: number) => {
  const t = f / FPS;
  if (t < EV.tremble) return 0;
  return lerp(0.0015, 0.0065, smoothstep(EV.tremble, EV.screams, t)) * (1 + 0.4 * Math.sin(t * 2.1));
};

const gateAt = (f: number) => {
  const t = f / FPS;
  return smoothstep(88.5, 91.5, t) * (1 - smoothstep(112, 116, t));
};
const terminalAt = (f: number) => {
  const t = f / FPS;
  return t < C.d2 + 0.7 ? 'grid' : t < ph0('s04', 3) - 0.6 ? 'query' : 'result';
};

// ---------------------------------------------------------------- the people in the field

interface Walker {id: string; c: string; bus: number; k: number; dest: Vec2; kid?: string; caseHand?: 'left' | 'right'}
/** Twenty-one passengers (three children holding a parent's hand). */
const FIELD: Walker[] = (() => {
  const out: Walker[] = [];
  const chars = ['citA', 'citB', 'citC', 'citD', 'citE', 'citF'];
  let n = 0;
  for (let b = 0; b < 3; b++) {
    const count = [7, 7, 4][b];
    for (let k = 0; k < count; k++) {
      const i = n++;
      const dx = 4 + (i % 5) * 2.1 + hash(i * 3.1) * 1.4;
      const dz = BUSES[b].stopZ - 6 + Math.floor(k / 2) * 2.6 - hash(i * 5.7) * 1.8;
      const w: Walker = {id: `fp${i}`, c: chars[i % chars.length], bus: b, k, dest: [dx, dz], caseHand: hash(i * 2.3) > 0.35 ? (hash(i * 9.1) > 0.5 ? 'right' : 'left') : undefined};
      if ((b === 0 && k === 2) || (b === 1 && k === 1) || (b === 2 && k === 1)) {
        w.kid = `fk${i}`;
        w.caseHand = 'right';
        w.c = ['citB', 'citA', 'citF'][b];
      }
      out.push(w);
    }
  }
  return out;
})();
const exitTime = (w: Walker) => busArrive(BUSES[w.bus]) + 0.8 + w.k * 0.36 + (w.kid ? 0.2 : 0);
const LOOK_UP: Vec3 = [55, 95, -930];

const fieldCast = (): CharacterInstance[] =>
  FIELD.flatMap((w) => {
    const te = exitTime(w);
    const door = doorAt(BUSES[w.bus]);
    const walkEnd = te + 2.6 + hash(w.k + w.bus * 7) * 1.4;
    const flee0 = EV.screams - 0.6 + hash(w.k * 3 + w.bus) * 0.8;
    const fleeTo: Vec2 = [w.dest[0] + 2 + hash(w.k) * 6, w.dest[1] + 22];
    const heading = 180 + (hash(w.k * 11 + w.bus) - 0.5) * 60;
    const acts: CharacterAction[] = [
      {type: 'stand', start: -9999, end: F(te)},
      {type: 'walk', start: F(te), end: F(walkEnd), to: w.dest, stride: w.kid ? 0.55 : 0.68},
      {type: 'turn', start: F(walkEnd), end: F(walkEnd + 0.8), heading: (heading + 180) % 360},
      {type: 'lookAround', start: F(C.g6), end: F(EV.tremble), amplitude: 0.6, speed: 0.4},
      {type: 'lookAround', start: F(EV.tremble), end: F(EV.emerge + 1.5), amplitude: 1, speed: 0.9},
      {type: 'lookAt', start: F(EV.emerge + 1.2), end: F(flee0), target: LOOK_UP, blend: 18, maxYaw: 120},
      {type: 'expression', start: F(EV.emerge + 1.5), end: F(C.i1), fear: 1, blend: 12},
      {type: 'walk', start: F(flee0), end: F(flee0 + 1.4), to: [w.dest[0] + (hash(w.k) - 0.5) * 1.2, w.dest[1] + 1.4], backward: true, stride: 0.5},
      {type: 'walk', start: F(flee0 + 1.4), end: F(flee0 + 5.4), to: fleeTo, run: true, stride: 1.1},
    ];
    if (w.kid) acts.push({type: 'reach', start: F(te), end: F(flee0 + 6), side: 'left', target: [-0.24, 0.74, 0.1], local: true, ik: true, blend: 8});
    const props: CharacterProp[] = w.caseHand ? [{item: 'suitcase', hand: w.caseHand, color: hash(w.k + w.bus * 5) > 0.5 ? '#5a4632' : '#3e4440', offset: [0, -0.03, -0.02]}] : [];
    const out: CharacterInstance[] = [{id: w.id, character: w.c, position: door, heading: 270, actions: acts, props, visible: [[F(te), 99999]]}];
    if (w.kid) {
      const kd: Vec2 = [w.dest[0] - 0.45, w.dest[1]];
      const kf: Vec2 = [fleeTo[0] - 0.45, fleeTo[1]];
      out.push({
        id: w.kid,
        character: w.bus === 1 ? 'citKidB' : 'citKidA',
        position: [door[0] - 0.45, door[1] + 0.1],
        heading: 270,
        actions: [
          {type: 'walk', start: F(te), end: F(walkEnd), to: kd, stride: 0.45},
          {type: 'turn', start: F(walkEnd), end: F(walkEnd + 0.8), heading: (heading + 180) % 360},
          {type: 'reach', start: F(te), end: F(flee0 + 6), side: 'right', target: [0.21, 0.74, 0.1], local: true, ik: true, blend: 8},
          {type: 'lookAround', start: F(C.g6), end: F(EV.emerge + 1.5), amplitude: 0.8, speed: 0.6},
          {type: 'lookAt', start: F(EV.emerge + 1.2), end: F(flee0), target: LOOK_UP, blend: 18, maxYaw: 120},
          {type: 'expression', start: F(EV.emerge + 1.5), end: F(C.i1), fear: 1, blend: 12},
          {type: 'walk', start: F(flee0), end: F(flee0 + 1.4), to: [kd[0], kd[1] + 1.4], backward: true, stride: 0.4},
          {type: 'walk', start: F(flee0 + 1.4), end: F(flee0 + 5.4), to: kf, run: true, stride: 0.9},
        ],
        visible: [[F(te), 99999]],
      });
    }
    return out;
  });
/** Suitcases left in the field afterwards (i3). */
const LEFT_CASES: [number, number, number][] = FIELD.filter((w) => w.caseHand).map((w, i) => [w.dest[0] + 1.2 + hash(i) * 2, w.dest[1] + 2 + hash(i * 3) * 3, hash(i * 7) * 3]);

// ---------------------------------------------------------------- street life

const streetWalkers = (t0: number, t1: number, n: number, seed: number, hurry: boolean): CharacterInstance[] => {
  const chars = ['citA', 'citB', 'citC', 'citD', 'citE', 'citF', 'citC', 'citA'];
  return Array.from({length: n}, (_, i) => {
    const side = hash(i * 3 + seed) > 0.5 ? 1 : -1;
    const x = -30 + side * (7.2 + (hash(i * 7 + seed) - 0.5) * 1.6);
    const dir = hash(i * 11 + seed) > 0.5 ? 1 : -1;
    const z0 = -70 - hash(i * 13 + seed) * 50;
    const v = hurry ? 1.7 + hash(i) * 0.5 : 1.1 + hash(i) * 0.4;
    const z1 = z0 + dir * v * (t1 - t0 + 1);
    return {
      id: `sw${seed}-${i}`,
      character: chars[(i + seed) % chars.length],
      position: [x, z0] as Vec2,
      heading: dir > 0 ? 180 : 0,
      actions: [{type: 'walk', start: F(t0 - 1), end: F(t1 + 0.2), to: [x, z1] as Vec2, stride: hurry ? 0.8 : 0.66, ease: 'linear'} as CharacterAction],
    };
  });
};

// ---------------------------------------------------------------- the protagonist and David

const speak = (id: string, gain = 0.6): CharacterAction => ({type: 'speak', start: F(at(id)), end: F(at(id) + TIMING[id].duration), envelope: TIMING[id].envelope!, gain});

// Station: David's office (glazed box in the south-east corner of the hall).
const ST = CITY.station;
const OFF: Vec3 = [ST[0] + 5.2, 0, ST[2] + 12];
const DAVID_SEAT: Vec2 = [OFF[0] + 0.8, OFF[2] + 1.45];
const TECH_OFF: Vec2 = [OFF[0] + 0.75, OFF[2] - 0.45];
const DAVID_HEAD: Vec3 = [DAVID_SEAT[0], 1.22, DAVID_SEAT[1]];
const TECH_HEAD: Vec3 = [TECH_OFF[0], 1.67, TECH_OFF[1]];
const TERMINAL: Vec3 = [ST[0], 1.13, ST[2] - 11.37];

const techStation: CharacterInstance = {
  id: 'tech',
  character: 'cityTech',
  position: [ST[0] - 1.6, ST[2] - 2],
  heading: 0,
  props: [{item: 'letter', hand: 'right', active: [[F(C.d5) - 10, F(C.e4)]], screen: () => CT.letterPage(9, ['GRID INTERCONNECT LOG', 'CITY 2  NO SIGNAL', 'CITY 3  NO SIGNAL', 'CITY 4  NO SIGNAL', 'LAST: 27 YRS'])}],
  actions: [
    // d1: walks up the aisle to the terminals.
    {type: 'walk', start: F(C.d1 - 0.5), end: F(C.d2 - 0.3), to: [ST[0] + 0.05, ST[2] - 10.55], stride: 0.66},
    {type: 'turn', start: F(C.d2 - 0.3), end: F(C.d2 + 0.2), heading: 0},
    {type: 'lean', start: F(C.d2), end: F(C.d5 - 0.4), amount: 0.32, blend: 12},
    {type: 'lookAt', start: F(C.d2 - 0.2), end: F(C.d5 - 0.3), target: TERMINAL, blend: 10},
    {type: 'reach', start: F(C.d2 + 0.4), end: F(C.d3 + 0.6), side: 'right', target: [TERMINAL[0] + 0.1, 0.92, TERMINAL[2] + 0.42], ik: true, blend: 10},
    {type: 'expression', start: F(ph0('s04', 3) - 0.3), end: F(C.d5), fear: 0.45, blend: 14},
    // d5: up the hall with the printout to the office.
    {type: 'walk', start: F(C.d5 - 0.2), end: F(C.d5 + 2.4), to: [ST[0] - 0.4, ST[2] + 9.2], stride: 0.78},
    {type: 'walk', start: F(C.d5 + 2.4), end: F(C.e1 + 0.3), to: TECH_OFF, stride: 0.6},
    {type: 'turn', start: F(C.e1 + 0.2), end: F(C.e1 + 0.7), heading: 180},
    {type: 'reach', start: F(C.d5), end: F(C.e4 - 0.4), side: 'right', target: [0.12, 1.05, 0.38], local: true, ik: true, blend: 10},
    // Confession: he holds David's eyes, then the floor, then David again.
    {type: 'lookAt', start: F(C.e1 + 0.3), end: F(C.e7 + 4), target: DAVID_HEAD, blend: 10},
    speak('p1'),
    speak('p2'),
    {type: 'lean', start: F(at('p1') + 0.2), end: F(at('p1') + 3.8), amount: 0.12, blend: 8},
    {type: 'lookAt', start: F(ph1('d2', 0) + 0.2), end: F(ph0('d2', 1) - 0.1), target: [DAVID_SEAT[0] - 0.3, 0.7, DAVID_SEAT[1] - 0.6], blend: 10},
    {type: 'expression', start: F(at('d2') + 2), end: F(C.f1), fear: 0.55, blend: 20},
    speak('p3', 0.5),
  ],
};
const davidStation: CharacterInstance = {
  id: 'david',
  character: 'cityDavid',
  position: DAVID_SEAT,
  heading: 0,
  actions: [
    {type: 'sit', start: -9999, end: 99999, transition: 1},
    {type: 'lean', start: -9999, end: F(C.e1 + 0.5), amount: 0.35, blend: 1},
    {type: 'lookAt', start: -9999, end: F(C.e1 + 0.2), target: [DAVID_SEAT[0] + 0.1, 0.78, DAVID_SEAT[1] - 0.8], blend: 1},
    {type: 'lookAt', start: F(C.e1), end: F(C.e4 + 0.3), target: TECH_HEAD, blend: 12},
    speak('d1'),
    // s05: he lowers his head; won't look at him.
    {type: 'lean', start: F(ph0('s05', 0) - 0.1), end: F(ph1('d2', 0) + 0.8), amount: 0.4, tilt: 14, blend: 22},
    {type: 'lookAt', start: F(ph0('s05', 0) - 0.1), end: F(ph1('s05', 1) + 0.3), target: [DAVID_SEAT[0] - 0.6, 0.6, DAVID_SEAT[1] - 0.4], blend: 24},
    speak('d2', 0.5),
    // d2: eyes up to him only for the second sentence.
    {type: 'lookAt', start: F(ph1('s05', 1) + 0.3), end: F(ph0('d2', 1) - 0.3), target: [DAVID_SEAT[0] + 0.2, 0.75, DAVID_SEAT[1] - 0.9], blend: 16},
    {type: 'lookAt', start: F(ph0('d2', 1) - 0.3), end: F(C.f1), target: TECH_HEAD, blend: 18},
    {type: 'expression', start: F(at('d2')), end: F(C.f1), fear: 0.3, blend: 20},
    speak('d3'),
  ],
};

// Observation room.
const O = CITY.obs;
const OY = O.y;
const T_WIN: Vec2 = [33.6, -260.55];
const D_WIN: Vec2 = [35.3, -260.6];
const FLASH: CharacterProp = {item: 'flashlight', hand: 'right', active: [[F(C.f1) - 30, F(C.f2 + 1.2)]], tilt: [-Math.PI / 2 + 0.25, 0, 0], offset: [0, -0.06, 0.01]};
const flashActs = (a: number, b: number): CharacterAction[] => [{type: 'reach', start: F(a), end: F(b), side: 'right', target: [0.18, 1.05, 0.55], local: true, ik: true, blend: 8}];
const FIELD_LOOK: Vec3 = [8, 2, -390];

const davidObs: CharacterInstance = {
  id: 'david',
  character: 'cityDavid',
  elevation: OY,
  position: [42.3, -250.6],
  heading: 90,
  props: [FLASH],
  actions: [
    ...flashActs(C.f1 - 1, C.f2 + 1.0),
    {type: 'walk', start: F(C.f1 - 0.6), end: F(C.f1 + 3.6), to: [30.4, -250.6], stride: 0.66, ease: 'linear'},
    {type: 'walk', start: F(C.f1 + 3.6), end: F(C.f2 - 0.2), to: [30.6, -254.0], stride: 0.62},
    {type: 'walk', start: F(C.f2 - 0.2), end: F(C.f2 + 1.6), to: D_WIN, stride: 0.6},
    {type: 'turn', start: F(C.f2 + 1.5), end: F(C.f2 + 2.1), heading: 0},
    {type: 'lookAt', start: F(C.f2 + 1.6), end: F(C.g7 + 0.3), target: FIELD_LOOK, blend: 14},
    {type: 'lookAt', start: F(at('p4') + 0.4), end: F(at('d4') + 1.6), target: [T_WIN[0], OY + 1.66, T_WIN[1]], blend: 10},
    speak('d4', 0.45),
    {type: 'lookAt', start: F(at('d4') + 1.6), end: F(EV.pull - 0.2), target: [55, OY - 20, -900], blend: 16},
    {type: 'expression', start: F(EV.emerge + 1), end: F(C.i1), fear: 0.7, blend: 14},
    // He pulls him away from the window.
    {type: 'turn', start: F(EV.pull - 0.3), end: F(EV.pull + 0.2), heading: 290},
    {type: 'reach', start: F(EV.pull - 0.2), end: F(C.i1), side: 'left', target: [-0.45, 1.25, 0.25], local: true, ik: true, blend: 5},
    {type: 'walk', start: F(EV.pull + 0.25), end: F(EV.pull + 1.9), to: [D_WIN[0] - 0.3, D_WIN[1] + 1.6], backward: true, stride: 0.5},
  ],
};
const techObs: CharacterInstance = {
  id: 'tech',
  character: 'cityTech',
  elevation: OY,
  position: [43.6, -250.7],
  heading: 90,
  actions: [
    {type: 'walk', start: F(C.f1 + 0.4), end: F(C.f1 + 4.6), to: [31.6, -250.7], stride: 0.66, ease: 'linear'},
    {type: 'walk', start: F(C.f1 + 4.6), end: F(C.f2 + 0.6), to: [32.0, -255.0], stride: 0.62},
    {type: 'walk', start: F(C.f2 + 0.6), end: F(C.f2 + 2.1), to: T_WIN, stride: 0.6},
    {type: 'turn', start: F(C.f2 + 2.0), end: F(C.f2 + 2.6), heading: 0},
    {type: 'lookAround', start: F(C.f1), end: F(C.f2), amplitude: 0.5, speed: 0.5},
    {type: 'lookAt', start: F(C.f2 + 2.1), end: F(EV.pull), target: FIELD_LOOK, blend: 14},
    speak('p4', 0.45),
    {type: 'lookAt', start: F(at('p4') - 0.1), end: F(at('p4') + 1.4), target: [D_WIN[0], OY + 1.6, D_WIN[1]], blend: 8},
    {type: 'lookAt', start: F(EV.emerge + 0.5), end: F(EV.pull + 0.5), target: [55, OY - 10, -930], blend: 20},
    {type: 'expression', start: F(EV.tremble), end: F(C.i1), fear: 0.95, blend: 18},
    {type: 'lean', start: F(EV.emerge), end: F(EV.pull), amount: 0.15, blend: 20},
    {type: 'flinch', start: F(EV.pull - 0.05), end: F(EV.pull + 0.6), strength: 0.5},
    {type: 'turn', start: F(EV.pull + 0.1), end: F(EV.pull + 0.6), heading: 20},
    {type: 'walk', start: F(EV.pull + 0.3), end: F(EV.pull + 1.9), to: [T_WIN[0] + 0.2, T_WIN[1] + 1.7], backward: true, stride: 0.5},
    {type: 'lookAt', start: F(EV.pull + 0.5), end: F(C.i1), target: [D_WIN[0], OY + 1.6, D_WIN[1] + 1.2], blend: 10},
  ],
};
/** i1: afterwards, he sits on the floor against the wall of the observation room. */
const techSlumped: CharacterInstance = {
  id: 'tech',
  character: 'cityTech',
  elevation: OY,
  position: [25.42, -253.4],
  heading: -90,
  actions: [
    {type: 'sit', start: -9999, end: 99999, transition: 1, seatHeight: 0.12},
    {type: 'lean', start: -9999, end: 99999, amount: 0.35, tilt: 22, blend: 1},
    {type: 'lookAt', start: -9999, end: 99999, target: [26.4, OY + 0.15, -253.2], blend: 1},
    {type: 'still', start: -9999, end: 99999, amount: 0.6, blend: 1},
  ],
};

// Apartment.
const A = CITY.apt;
const AY = A.y;
const DESK: Vec3 = [-47.05, AY + 0.77, -126.45];
const CHAIR: Vec2 = [-47.05, -125.78];
/** The letter he reads (c4, c5): held in both hands, tilted up toward his face. */
const LET: Paper = {p: [-47.05, AY + 0.98, -126.1], r: [-0.95, 0, 0], w: 0.15, h: 0.21, tex: 'letter'};
const LETTER_LINES = (i: number) =>
  [
    ['My dearest,', 'The new apartment has', 'two windows and a', 'balcony. I grow tomatoes', 'there. You would love it.', 'All my love, Mum'],
    ['My dearest,', 'The city here is so', 'bright at night. Nobody', 'turns the lights off.', 'I miss you every day.', 'All my love, Mum'],
    ['My dearest,', 'The garden is blooming.', 'They gave me a job in', 'the orchards. Write soon.', 'Keep warm this winter.', 'All my love, Mum'],
  ][i % 3];

const techDeskMemory: CharacterInstance = {
  id: 'tech',
  character: 'cityTechYoung',
  elevation: AY,
  position: CHAIR,
  heading: 0,
  actions: [
    {type: 'sit', start: -9999, end: 99999, transition: 1},
    {type: 'reach', start: F(C.c4 - 0.6), end: F(C.d1), side: 'right', target: [LET.p[0] + 0.085, LET.p[1] - 0.02, LET.p[2] + 0.02], ik: true, blend: 1},
    {type: 'reach', start: F(C.c4 - 0.6), end: F(C.d1), side: 'left', target: [LET.p[0] - 0.085, LET.p[1] - 0.02, LET.p[2] + 0.02], ik: true, blend: 1},
    {type: 'lookAt', start: -9999, end: F(C.c5 + 0.4), target: [DESK[0] + 0.05, AY + 0.95, DESK[2] + 0.2], blend: 10},
    {type: 'lookAt', start: F(C.c5 + 0.4), end: F(C.d1), target: [DESK[0] + 0.37, AY + 0.84, DESK[2] - 0.15], blend: 16},
    {type: 'smile', start: F(C.c5 - 0.2), end: F(C.d1), amount: 0.7, blend: 16},
  ],
};
const techDeskGrief: CharacterInstance = {
  id: 'tech',
  character: 'cityTech',
  elevation: AY,
  position: CHAIR,
  heading: 0,
  actions: [
    {type: 'sit', start: -9999, end: 99999, transition: 1},
    {type: 'lean', start: -9999, end: 99999, amount: 0.55, tilt: 12, blend: 1},
    {type: 'reach', start: -9999, end: 99999, side: 'right', target: [DESK[0] - 0.12, DESK[1] + 0.12, DESK[2] + 0.02], ik: true, blend: 1},
    {type: 'lookAt', start: -9999, end: 99999, target: [DESK[0] - 0.15, DESK[1], DESK[2]], blend: 1},
    {type: 'still', start: -9999, end: 99999, amount: 0.5, blend: 1},
  ],
};
/** The morning: at the desk; the knock; the door; the envelope; the card. */
const DOOR_SPOT: Vec2 = [-45.55, -122.75];
/** The envelope and the card in his hands (k3-k5), by episode frame. */
const ENV0: Vec3 = [-45.6, AY + 1.02, -123.68];
const CARD1: Vec3 = [-45.6, AY + 1.2, -123.7];
/** k3-k5: he has stepped back into the room with the envelope (staged facing the window). */
const READ_SPOT: Vec2 = [-45.6, -123.25];
const morningPapers = (f: number): Paper[] => {
  const t = f / FPS;
  const ra = -0.7;
  const up: Vec3 = [0, Math.cos(ra), Math.sin(ra)];
  const nrm: Vec3 = [0, -Math.sin(ra), Math.cos(ra)];
  const u1 = smoothstep(C.k4 + 0.4, C.k4 + 1.6, t); // card slides out
  const u2 = smoothstep(C.k4 + 1.9, C.k4 + 3.0, t); // card up to read, envelope lowered
  const env: Paper = {p: [ENV0[0] - 0.12 * u2, ENV0[1] - 0.3 * u2, ENV0[2] + 0.12 * u2], r: [ra - 0.5 * u2, 0, 0.5 * u2], w: 0.22, h: 0.12, tex: 'envelope'};
  if (t < C.k4 + 0.3) return [env];
  const slide = 0.02 + 0.14 * u1;
  const c0: Vec3 = [ENV0[0] + 0.01, ENV0[1] + up[1] * slide + nrm[1] * 0.004, ENV0[2] + up[2] * slide + nrm[2] * 0.004];
  const card: Paper = {p: [lerp(c0[0], CARD1[0], u2), lerp(c0[1], CARD1[1], u2), lerp(c0[2], CARD1[2], u2)], r: [lerp(ra, -0.35, u2), 0, 0], w: 0.15, h: 0.21, tex: 'selected'};
  return [env, card];
};
const down = (v: Vec3): Vec3 => [v[0], v[1] - AY, v[2]];
/** A hand target on a paper's left (-1) or right (+1) edge, `dy` along its height (0 = centre). */
const edgeOf = (q: Paper, side: -1 | 1, dy = 0): Vec3 => {
  const ra = q.r[0];
  const x = q.p[0] + side * (q.w / 2 + 0.01) * Math.cos(q.r[2]);
  return [x, q.p[1] + Math.cos(ra) * dy * q.h * 0.5 + side * (q.w / 2) * Math.sin(q.r[2]), q.p[2] + Math.sin(ra) * dy * q.h * 0.5 + 0.015];
};
const techMorning: CharacterInstance = {
  id: 'tech',
  character: 'cityTech',
  elevation: AY,
  position: CHAIR,
  heading: 0,
  actions: [
    {type: 'sit', start: -9999, end: F(EV.knock + 0.9), transition: 14},
    {type: 'lookAt', start: -9999, end: F(EV.knock + 0.1), target: [DESK[0] - 0.2, DESK[1] + 0.05, DESK[2]], blend: 1},
    {type: 'lean', start: -9999, end: F(EV.knock), amount: 0.3, blend: 1},
    {type: 'flinch', start: F(EV.knock), end: F(EV.knock + 0.5), strength: 0.35},
    {type: 'lookAt', start: F(EV.knock + 0.1), end: F(C.k2 + 0.8), target: [A.door, AY + 1.5, A.z1], blend: 10, maxYaw: 120},
    {type: 'walk', start: F(EV.knock + 1.0), end: F(EV.doorOpen - 0.6), to: DOOR_SPOT, stride: 0.6},
    {type: 'turn', start: F(EV.doorOpen - 0.7), end: F(EV.doorOpen - 0.2), heading: 180},
    {type: 'reach', start: F(EV.doorOpen - 0.7), end: F(EV.doorOpen + 0.5), side: 'right', target: [A.door + 0.34, AY + 1.0, A.z1 - 0.1], ik: true, blend: 8},
    {type: 'lookAt', start: F(EV.doorOpen + 0.2), end: F(EV.doorOpen + 1.3), target: [A.door - 1, AY + 1.5, A.z1 + 3], blend: 10, maxYaw: 100},
    {type: 'lookAt', start: F(EV.doorOpen + 1.3), end: F(C.k3), target: [A.door + 0.05, AY, A.z1 + 0.45], blend: 12},
    {type: 'expression', start: F(C.k4 + 1.4), end: F(EV.black), fear: 0.8, blend: 20},
    {type: 'tremor', start: F(C.k4 + 1.0), end: F(EV.black), amount: 0.5, blend: 20},
  ],
};

const techReading: CharacterInstance = {
  id: 'tech',
  character: 'cityTech',
  elevation: AY,
  position: READ_SPOT,
  heading: 0,
  actions: [
    // k3..: back into the room with the envelope; he opens it; the card.
    // follow() targets are not lowered by the engine for elevated characters: give them in floor space.
    {type: 'reach', start: F(C.k3 - 0.2), end: F(EV.black), side: 'left', follow: (f) => down(edgeOf(morningPapers(f)[0], -1)), target: [0, 0, 0], ik: true, blend: 2},
    {type: 'reach', start: F(C.k3 - 0.2), end: F(EV.black), side: 'right', follow: (f) => {
      const ps = morningPapers(f);
      return down(edgeOf(ps[ps.length - 1], 1, f / FPS > C.k4 + 0.3 ? 0.4 : 0));
    }, target: [0, 0, 0], ik: true, blend: 2},
    {type: 'lookAt', start: F(C.k3), end: F(EV.black), target: [-45.55, AY + 1.15, -123.15], blend: 8},
    {type: 'expression', start: F(C.k4 + 1.4), end: F(EV.black), fear: 0.8, blend: 20},
    {type: 'tremor', start: F(C.k4 + 1.0), end: F(EV.black), amount: 0.5, blend: 20},
  ],
};

// Memories (warm): father at the switchgear with the boy; mother in the greenhouse; the farewell.
const GH = CITY.greenhouse;
const fatherMem: CharacterInstance = {
  id: 'father',
  character: 'cityFather',
  position: [ST[0] - 3.1, ST[2] - 4.2],
  heading: 90,
  props: [{item: 'wrench', hand: 'right'}],
  actions: [
    {type: 'reach', start: -9999, end: 99999, side: 'right', target: [ST[0] - 3.95, 1.35, ST[2] - 4.15], ik: true, blend: 1},
    {type: 'lookAt', start: -9999, end: F(C.b3 + 2.4), target: [ST[0] - 4.0, 1.3, ST[2] - 4.2], blend: 1},
    {type: 'lookAt', start: F(C.b3 + 2.4), end: 99999, target: [ST[0] - 2.4, 1.0, ST[2] - 3.4], blend: 14},
    {type: 'smile', start: F(C.b3 + 2.4), end: 99999, amount: 0.8, blend: 14},
  ],
};
const boyMem: CharacterInstance = {
  id: 'boy',
  character: 'cityBoy',
  position: [ST[0] - 2.4, ST[2] - 3.4],
  heading: 60,
  actions: [{type: 'lookAt', start: -9999, end: 99999, target: [ST[0] - 3.4, 1.6, ST[2] - 4.2], blend: 1}],
};
const motherGH: CharacterInstance = {
  id: 'mother',
  character: 'cityMother',
  position: [GH[0] - 1.25, GH[2] - 1.2],
  heading: 90,
  actions: [
    {type: 'crouch', start: -9999, end: F(C.b4 + 2.2), amount: 0.6, blend: 1},
    {type: 'reach', start: -9999, end: F(C.b4 + 2.0), side: 'right', target: [GH[0] - 2.1, 0.62, GH[2] - 1.3], ik: true, blend: 1},
    {type: 'lookAt', start: -9999, end: F(C.b4 + 2.2), target: [GH[0] - 2.2, 0.6, GH[2] - 1.3], blend: 1},
    {type: 'lookAt', start: F(C.b4 + 2.2), end: 99999, target: [GH[0] + 0.4, 1.2, GH[2] + 3.0], blend: 14},
    {type: 'smile', start: F(C.b4 + 2.2), end: 99999, amount: 0.9, blend: 14},
  ],
};
const boyGH: CharacterInstance = {
  id: 'boy',
  character: 'cityBoy',
  position: [GH[0] + 0.3, GH[2] + 2.6],
  heading: 190,
  actions: [{type: 'lookAt', start: -9999, end: 99999, target: [GH[0] - 1.2, 0.9, GH[2] - 1.2], blend: 1}],
};

// The farewell on the street (six years ago): relocation bus at the kerb, east side, facing north.
const FB: Bus = {x: -25.4, z: -112, rot: 0, dist: 0, lights: 0.3, door: 1, sign: 'RELOCATION SERVICE'};
const FB_DOOR: Vec2 = [FB.x + 1.9, FB.z - 4.35];
const MOTHER_START: Vec2 = [-27.6, -104.4];
const SON_SPOT: Vec2 = [-28.4, -103.2];
const motherFarewell: CharacterInstance = {
  id: 'mother',
  character: 'cityMother',
  position: MOTHER_START,
  heading: 300,
  props: [{item: 'suitcase', hand: 'left', color: '#6a5038', offset: [0, -0.03, -0.02]}],
  actions: [
    {type: 'lookAt', start: -9999, end: F(C.c2 + 1.6), target: [SON_SPOT[0], 1.68, SON_SPOT[1]], blend: 1},
    {type: 'smile', start: -9999, end: F(C.c3), amount: 0.6, blend: 1},
    {type: 'reach', start: F(C.c2 + 0.1), end: F(C.c2 + 1.4), side: 'right', target: [SON_SPOT[0] + 0.15, 1.35, SON_SPOT[1] - 0.15], ik: true, blend: 8},
    {type: 'walk', start: F(C.c2 + 1.6), end: F(C.c2 + 4.8), to: [FB.x - 1.1, FB.z - 3.2], stride: 0.6},
    {type: 'turn', start: F(C.c2 + 4.7), end: F(C.c2 + 5.3), heading: 120},
    // She waves back at him from the bus.
    ...[0, 1, 2, 3].map((i) => ({type: 'reach', start: F(C.c2 + 5.0 + i * 0.32), end: F(C.c2 + 5.34 + i * 0.32), side: 'right', target: [0.32 + (i % 2) * 0.16, 1.9, 0.1], local: true, ik: true, blend: 5}) as CharacterAction),
    {type: 'lookAt', start: F(C.c2 + 4.8), end: 99999, target: [SON_SPOT[0], 1.68, SON_SPOT[1]], blend: 10, maxYaw: 120},
  ],
};
const sonFarewell: CharacterInstance = {
  id: 'tech',
  character: 'cityTechYoung',
  position: SON_SPOT,
  heading: 120,
  actions: [
    {type: 'lookAt', start: -9999, end: F(C.c2 + 1.6), target: [MOTHER_START[0], 1.58, MOTHER_START[1]], blend: 1},
    {type: 'lookAt', start: F(C.c2 + 1.6), end: 99999, target: [FB.x - 1.1, 1.58, FB.z - 3.2], blend: 18, maxYaw: 120},
    {type: 'smile', start: -9999, end: 99999, amount: 0.4, blend: 1},
  ],
};

// Street (day): an eighteen-year-old reads his assignment; a crowd reads the relocation list.
const DISP = CITY.display;
const readers = (n: number, seed: number): CharacterInstance[] =>
  Array.from({length: n}, (_, i) => {
    const x = DISP.x + (hash(i * 3 + seed) - 0.5) * 7;
    const z = DISP.z + 5 + hash(i * 7 + seed) * 6;
    return {
      id: `rd${seed}-${i}`,
      character: ['citA', 'citB', 'citC', 'citD', 'citE', 'citF', 'citKidA'][(i + seed) % 7],
      position: [x, z] as Vec2,
      heading: (hash(i + seed) - 0.5) * 30,
      actions: [{type: 'lookAt', start: -9999, end: 99999, target: [DISP.x, DISP.y, DISP.z], blend: 1, maxYaw: 80} as CharacterAction, {type: 'still', start: -9999, end: 99999, amount: 0.4, blend: 1} as CharacterAction],
    };
  });

// ---------------------------------------------------------------- captions (all narration and dialogue)

const CAP_LINES = Object.keys(VO).flatMap((id) => {
  const ph = TIMING[id].phrases!;
  return ph.map((p, i) => {
    const s = at(id) + p.start;
    const next = i + 1 < ph.length ? at(id) + ph[i + 1].start - 0.05 : at(id) + p.end + 0.45;
    return {text: p.text, a: s - 0.03, b: Math.max(Math.min(next, at(id) + p.end + 0.7), s + 0.85)};
  });
});

// ---------------------------------------------------------------- camera helpers

type Cam = (f: number) => CameraKey;
const fix = (k: CameraKey): Cam => () => k;
const glide = (a: CameraKey, b: CameraKey, t0: number, t1: number): Cam => (f) => {
  const u = smoothstep(0, 1, clamp((f / FPS - t0) / Math.max(0.01, t1 - t0)));
  return {
    position: [lerp(a.position[0], b.position[0], u), lerp(a.position[1], b.position[1], u), lerp(a.position[2], b.position[2], u)],
    lookAt: [lerp(a.lookAt[0], b.lookAt[0], u), lerp(a.lookAt[1], b.lookAt[1], u), lerp(a.lookAt[2], b.lookAt[2], u)],
    fov: lerp(a.fov ?? 50, b.fov ?? 50, u),
    near: a.near,
  };
};
const hand = (cam: Cam, k: number, seed = 0): Cam => (f) => {
  const c = cam(f);
  const t = f / FPS + seed * 17;
  const n = (o: number, s: number) => (noise1(t * s + o) - 0.5) * 2;
  const d: Vec3 = [n(1, 0.5) * 0.02 * k, n(2, 0.45) * 0.015 * k, n(3, 0.4) * 0.012 * k];
  return {...c, position: [c.position[0] + d[0], c.position[1] + d[1], c.position[2] + d[2]], lookAt: [c.lookAt[0] + d[0] * 0.5, c.lookAt[1] + d[1] * 0.5, c.lookAt[2] + d[2] * 0.5], roll: n(4, 0.6) * 0.5 * k};
};
/** Ground tremor on the camera (observation room). */
const quake = (cam: Cam, k = 1): Cam => (f) => {
  const c = cam(f);
  const a = trembleAt(f) * 3.5 * k;
  if (a <= 0) return c;
  const t = f / FPS;
  const d: Vec3 = [Math.sin(t * 37) * a, Math.sin(t * 43 + 1) * a, Math.sin(t * 31 + 2) * a * 0.5];
  return {...c, position: [c.position[0] + d[0], c.position[1] + d[1], c.position[2] + d[2]], lookAt: [c.lookAt[0] + d[0], c.lookAt[1] + d[1], c.lookAt[2] + d[2]]};
};
const K = (position: Vec3, lookAt: Vec3, fov = 50, near?: number): CameraKey => ({position, lookAt, fov, near});

// ---------------------------------------------------------------- looks per set

type Grade = {ambient: string; amb: number; fog: [string, number, number]; sat: number; tint: string; exposure: number};
const G_NIGHT: Grade = {ambient: '#5a6474', amb: 0.6, fog: ['#161c24', 50, 1100], sat: 0.6, tint: '#dfe6ee', exposure: 1.45};
const G_DARK: Grade = {ambient: '#4a5464', amb: 0.55, fog: ['#141a22', 60, 1300], sat: 0.55, tint: '#d8e0ec', exposure: 1.55};
const G_DAY: Grade = {ambient: '#a4a8a8', amb: 0.95, fog: ['#8e9698', 50, 520], sat: 0.55, tint: '#e6ebe6', exposure: 1.3};
const G_STATION: Grade = {ambient: '#6a7464', amb: 0.7, fog: ['#141812', 14, 70], sat: 0.6, tint: '#e2ecdc', exposure: 1.45};
const G_WARM: Grade = {ambient: '#c8b490', amb: 0.85, fog: ['#b8a07a', 10, 60], sat: 0.85, tint: '#ffecd0', exposure: 1.35};
const G_APT_N: Grade = {ambient: '#4a4e5a', amb: 0.6, fog: ['#141820', 40, 700], sat: 0.6, tint: '#ece6dc', exposure: 1.5};
const G_MORN: Grade = {ambient: '#8a94a4', amb: 0.85, fog: ['#9aa4b0', 40, 500], sat: 0.45, tint: '#dfe6f0', exposure: 1.35};
const G_FIELD: Grade = {ambient: '#7a88a0', amb: 0.95, fog: ['#202832', 60, 1350], sat: 0.5, tint: '#d4dcea', exposure: 1.65};
const G_OBS: Grade = {ambient: '#3e4858', amb: 0.6, fog: ['#161c24', 40, 1250], sat: 0.5, tint: '#d4dcea', exposure: 1.6};

// ---------------------------------------------------------------- lights

const sl = (id: string, p: Vec3, color: string, intensity: number, range: number, extra: Partial<LightSpec> = {}): LightSpec => ({id, position: p, color, intensity, range, ...extra});
const STREET_LAMPS = (lv = 1): LightSpec[] => [
  sl('l1', [-23.2, 7.6, -72], '#ffd9a0', 1.3 * lv, 16),
  sl('l2', [-36.8, 7.6, -94], '#ffd9a0', 1.3 * lv, 16),
  sl('disp', [-30, 6.5, -94.5], '#d8e0d0', 1.1, 9),
  sl('l3', [-23.2, 7.6, -116], '#ffd9a0', 1.3 * lv, 16),
];
const GATE_LIGHTS: LightSpec[] = [
  sl('fl1', [-11, 16, -298], '#d8e4ec', 1.6, 34),
  sl('fl2', [11, 16, -298], '#d8e4ec', 1.6, 34),
  sl('fo', [6, 16, -385], '#c8d4dc', 1.3, 55),
];
const busLights = (t0: number, t1: number): LightSpec[] =>
  BUSES.map((b, i) => {
    const keys: [number, number, number, number][] = [];
    for (let t = t0 - 0.2; t <= t1 + 0.2; t += 0.2) {
      const s = busS(b, t);
      const {p, dir} = pathAt(s);
      keys.push([F(t), p[0] + dir[0] * 9, p[1] + 1.4, p[2] + dir[1] * 9]);
    }
    return sl(`bus${i}`, [0, 0, 0], '#ffe8c0', 1.6, 22, {path: keys});
  });
const OBS_MOON = sl('moon', [34, OY + 3, -263], '#a8b8d0', 1.0, 11);
const OBS_IN = sl('obsin', [33, OY + 2.6, -256], '#7a8aa4', 0.5, 9);

// ---------------------------------------------------------------- shots

interface Shot {
  id: string;
  a: number;
  b: number;
  show: CityModule[];
  p?: Partial<CityParams>;
  cast?: CharacterInstance[];
  cam: Cam;
  lights?: LightSpec[];
  g: Grade;
  capY?: number;
  pix?: number;
}

const base = (t: number): Omit<CityParams, 'show'> => ({
  night: night(t),
  windows: windowLevel,
  clock: clockAt,
  displayMode: () => 'blackout',
  gate: gateAt,
  buses: busesAt,
  creature: creatureAt,
  tremble: trembleAt,
  terminal: terminalAt,
  letters: 0,
  wallLights: () => 1,
});

const FCAST = fieldCast();
const crowd = (t: number) => FCAST.filter((c) => (c.visible?.[0]?.[0] ?? 0) <= F(t));

const OBS_CAM = K([34.4, OY + 1.7, -257.4], [24, OY - 40, -340], 54);

const SHOTS: Shot[] = [
  // ===== A — the hook: the city before midnight; the notice; 00:00; the dark.
  {id: 'a1', a: C.a1, b: C.a2, show: ['city', 'street'], g: G_NIGHT, lights: STREET_LAMPS(), cast: streetWalkers(C.a1, C.a3, 6, 1, true),
    cam: glide(K([-30, 46, 8], [-24, 20, -170], 60), K([-30, 40, -8], [-24, 18, -180], 58), C.a1, C.a2 + 0.6)},
  {id: 'a2', a: C.a2, b: C.a3, show: ['city', 'street'], g: G_NIGHT, lights: STREET_LAMPS(), cast: streetWalkers(C.a1, C.a4, 8, 2, true),
    cam: glide(K([-27.2, 0.6, -74], [-30, 7.6, -96], 56), K([-27.6, 0.7, -77], [-30, 7.4, -96], 52), C.a2, C.a3)},
  {id: 'a3', a: C.a3, b: C.a4, show: ['street'], g: G_NIGHT, lights: STREET_LAMPS(), capY: 76,
    cam: glide(K([-30.4, 6.4, -89.5], [-30, 7.05, -96], 38), K([-30.3, 6.6, -90.6], [-30, 7.05, -96], 34), C.a3, C.a4)},
  {id: 'a4', a: C.a4, b: C.b1, show: ['city', 'street'], g: G_NIGHT, lights: STREET_LAMPS(0.25),
    cam: glide(K([-60, 30, -40], [-10, 16, -170], 62), K([-58, 30, -46], [-10, 15, -172], 62), C.a4, C.b1)},

  // ===== B — District 6, his father, his mother, the relocations.
  {id: 'b1', a: C.b1, b: C.b2, show: ['city', 'street'], g: G_DAY, cast: streetWalkers(C.b1, C.b2, 10, 3, false), p: {displayMode: () => 'assignment'},
    cam: glide(K([-35, 1.6, -60], [-28, 4, -110], 58), K([-34, 1.6, -66], [-28, 4, -114], 58), C.b1, C.b2)},
  {id: 'b2', a: C.b2, b: C.b3, show: ['street'], g: G_DAY, p: {displayMode: () => 'assignment'},
    cast: [...readers(5, 4), {id: 'young', character: 'cityTechYoung', position: [-30.6, -89.2], heading: 0, actions: [{type: 'lookAt', start: -9999, end: 99999, target: [DISP.x, DISP.y, DISP.z], blend: 1}]}],
    cam: glide(K([-31.6, 1.5, -86.4], [-30, 6.2, -96], 50), K([-31.4, 1.55, -87.0], [-30, 6.3, -96], 46), C.b2, C.b3)},
  {id: 'b3', a: C.b3, b: C.b4, show: ['station'], g: G_WARM, cast: [fatherMem, boyMem], lights: [sl('w1', [ST[0] - 2, 5, ST[2] - 3], '#ffd8a0', 1.6, 12), sl('w2', [ST[0] + 1, 4, ST[2] - 1], '#ffe0b0', 0.8, 9)],
    cam: glide(K([ST[0] - 0.4, 1.35, ST[2] - 1.0], [ST[0] - 3.2, 1.2, ST[2] - 4.0], 46), K([ST[0] - 0.7, 1.32, ST[2] - 1.4], [ST[0] - 3.3, 1.22, ST[2] - 4.0], 42), C.b3, C.b4)},
  {id: 'b4', a: C.b4, b: C.b5, show: ['greenhouse'], g: G_WARM, cast: [motherGH, boyGH], lights: [sl('s', [GH[0] + 1, 3.8, GH[2]], '#ffe0a8', 1.4, 14)],
    cam: glide(K([GH[0] + 1.6, 1.3, GH[2] + 1.4], [GH[0] - 1.4, 0.8, GH[2] - 1.3], 50), K([GH[0] + 1.2, 1.25, GH[2] + 0.9], [GH[0] - 1.4, 0.85, GH[2] - 1.3], 46), C.b4, C.b5)},
  {id: 'b5', a: C.b5, b: C.c1, show: ['city', 'street'], g: G_DAY, p: {displayMode: () => 'relocation'}, cast: readers(12, 5),
    cam: glide(K([-27, 0.7, -82], [-30, 6.8, -96], 56), K([-27.6, 0.8, -84], [-30, 6.9, -96], 52), C.b5, C.c1)},

  // ===== C — the farewell; the letters.
  {id: 'c1', a: C.c1, b: C.c2, show: ['city', 'street'], g: {...G_DAY, sat: 0.65, tint: '#f2ead8'}, p: {buses: () => [FB]}, cast: [motherFarewell, sonFarewell, ...streetWalkers(C.c1, C.c2, 4, 6, false)],
    cam: glide(K([-34.5, 1.7, -96], [-26, 1.3, -108], 54), K([-34, 1.7, -97.5], [-26, 1.3, -109], 52), C.c1, C.c2)},
  {id: 'c2', a: C.c2, b: C.c3, show: ['city', 'street'], g: {...G_DAY, sat: 0.65, tint: '#f2ead8'}, p: {buses: () => [FB]}, cast: [motherFarewell, sonFarewell],
    cam: glide(K([-29.6, 1.62, -101.2], [-27.6, 1.5, -104.6], 44), K([-30.4, 1.62, -100.6], [-26.2, 1.6, -108], 50), C.c2 + 1.4, C.c3)},
  {id: 'c3', a: C.c3, b: C.c4, show: ['apartment'], g: G_APT_N, p: {letters: 0}, lights: [sl('lamp', [DESK[0] + 0.7, DESK[1] + 0.5, DESK[2]], '#ffdca0', 1.4, 3)],
    cam: fix(K([DESK[0] - 0.05, DESK[1] + 0.9, DESK[2] + 0.42], [DESK[0] - 0.2, DESK[1], DESK[2] - 0.02], 40, 0.02))},
  {id: 'c4', a: C.c4, b: C.c5, show: ['apartment'], g: G_APT_N, p: {letters: 18}, cast: [techDeskMemory], lights: [sl('lamp', [DESK[0] + 0.7, DESK[1] + 0.5, DESK[2]], '#ffdca0', 1.5, 3)],
    cam: glide(K([-47.25, AY + 1.25, -125.6], [-46.95, AY + 0.95, -126.15], 40, 0.02), K([-47.22, AY + 1.22, -125.68], [-46.97, AY + 0.96, -126.15], 36, 0.02), C.c4, C.c5)},
  {id: 'c5', a: C.c5, b: C.d1, show: ['apartment'], g: G_APT_N, p: {letters: 18}, cast: [techDeskMemory], lights: [sl('lamp', [DESK[0] + 0.7, DESK[1] + 0.5, DESK[2]], '#ffdca0', 1.5, 3), sl('fill', [-46.4, AY + 1.6, -124.6], '#8a90a0', 0.5, 4)],
    cam: fix(K([-46.4, AY + 1.25, -126.35], [-47.05, AY + 1.12, -125.75], 46, 0.03))},

  // ===== D — the power station.
  {id: 'd1', a: C.d1, b: C.d2, show: ['station'], g: G_STATION, cast: [techStation],
    cam: glide(K([ST[0] + 0.6, 2.4, ST[2] + 8], [ST[0], 1.2, ST[2] - 8], 54), K([ST[0] + 0.5, 2.2, ST[2] + 3], [ST[0], 1.2, ST[2] - 10], 52), C.d1, C.d2)},
  {id: 'd2', a: C.d2, b: C.d3, show: ['station'], g: G_STATION, cast: [techStation], lights: [sl('t', [ST[0], 1.4, ST[2] - 10.8], '#9ad49a', 0.6, 2.5)],
    cam: glide(K([ST[0] + 0.55, 1.78, ST[2] - 9.75], [ST[0] - 0.05, 1.1, ST[2] - 11.4], 44), K([ST[0] + 0.45, 1.75, ST[2] - 10.0], [ST[0] - 0.02, 1.12, ST[2] - 11.4], 40), C.d2, C.d3)},
  {id: 'd3', a: C.d3, b: C.d4, show: ['station'], g: G_STATION, cast: [techStation], capY: 80,
    cam: glide(K([ST[0] + 0.02, 1.16, ST[2] - 10.75], [ST[0], 1.13, ST[2] - 11.37], 42, 0.02), K([ST[0] + 0.0, 1.15, ST[2] - 10.88], [ST[0], 1.12, ST[2] - 11.37], 36, 0.02), C.d3, C.d4)},
  {id: 'd4', a: C.d4, b: C.d5, show: ['station'], g: G_STATION, cast: [techStation], lights: [sl('t', [ST[0], 1.3, ST[2] - 11.2], '#9ad49a', 0.9, 2.2)],
    cam: fix(K([ST[0] - 0.35, 1.55, ST[2] - 11.3], [ST[0] + 0.05, 1.55, ST[2] - 10.5], 40, 0.03))},
  {id: 'd5', a: C.d5, b: C.e1, show: ['station'], g: G_STATION, cast: [techStation, davidStation],
    cam: glide(K([ST[0] - 3.6, 1.7, ST[2] + 5.4], [ST[0] - 1, 1.3, ST[2] + 10], 54), K([ST[0] - 3.2, 1.7, ST[2] + 6.4], [ST[0] + 3, 1.3, ST[2] + 12], 54), C.d5, C.e1)},

  // ===== E — the confession (David's office).
  {id: 'e1', a: C.e1, b: C.e2, show: ['station'], g: G_STATION, cast: [techStation, davidStation],
    cam: fix(K([DAVID_SEAT[0] + 0.35, 1.32, DAVID_SEAT[1] - 0.2], [TECH_OFF[0], 1.6, TECH_OFF[1]], 40))},
  {id: 'e2', a: C.e2, b: C.e3, show: ['station'], g: G_STATION, cast: [techStation, davidStation],
    cam: fix(K([TECH_OFF[0] - 0.3, 1.5, TECH_OFF[1] + 0.35], [DAVID_SEAT[0], 1.18, DAVID_SEAT[1]], 38))},
  {id: 'e3', a: C.e3, b: C.e4, show: ['station'], g: G_STATION, cast: [techStation, davidStation],
    cam: fix(K([DAVID_SEAT[0] + 0.3, 1.36, DAVID_SEAT[1] - 0.25], [TECH_OFF[0], 1.62, TECH_OFF[1]], 34))},
  {id: 'e4', a: C.e4, b: C.e5, show: ['station'], g: G_STATION, cast: [techStation, davidStation],
    cam: glide(K([OFF[0] - 1.6, 1.45, OFF[2] + 0.5], [OFF[0] + 0.8, 1.2, OFF[2] + 0.5], 50), K([OFF[0] - 1.45, 1.42, OFF[2] + 0.5], [OFF[0] + 0.8, 1.18, OFF[2] + 0.6], 48), C.e4, C.e5)},
  {id: 'e5', a: C.e5, b: C.e6, show: ['station'], g: {...G_STATION, sat: 0.5, tint: '#dce4ec'}, cast: [techStation, davidStation],
    cam: glide(K([TECH_OFF[0] - 0.25, 1.4, TECH_OFF[1] + 0.55], [DAVID_SEAT[0], 1.14, DAVID_SEAT[1]], 40), K([TECH_OFF[0] - 0.12, 1.32, TECH_OFF[1] + 0.95], [DAVID_SEAT[0], 1.16, DAVID_SEAT[1]], 30), C.e5, C.e6 + 0.3)},
  {id: 'e6', a: C.e6, b: C.e7, show: ['station'], g: {...G_STATION, sat: 0.5, tint: '#dce4ec'}, cast: [techStation, davidStation],
    cam: fix(K([DAVID_SEAT[0] + 0.28, 1.4, DAVID_SEAT[1] - 0.45], [TECH_OFF[0], 1.64, TECH_OFF[1]], 30))},
  {id: 'e7', a: C.e7, b: C.f1, show: ['station'], g: {...G_STATION, sat: 0.5, tint: '#dce4ec'}, cast: [techStation, davidStation],
    cam: glide(K([TECH_OFF[0] - 0.3, 1.48, TECH_OFF[1] + 0.5], [DAVID_SEAT[0], 1.2, DAVID_SEAT[1]], 36), K([TECH_OFF[0] - 0.24, 1.44, TECH_OFF[1] + 0.7], [DAVID_SEAT[0], 1.2, DAVID_SEAT[1]], 32), C.e7, C.f1)},

  // ===== F — that night: the corridor, the room, the sirens, the dark.
  {id: 'f1', a: C.f1, b: C.f2, show: ['obs'], g: {...G_OBS, amb: 0.4}, cast: [davidObs, techObs],
    lights: [sl('fd', [0, 0, 0], '#ffe8c0', 1.4, 7, {path: Array.from({length: 13}, (_, i) => {
      const t = C.f1 + i * 0.35;
      const x = t < C.f1 + 4 ? lerp(41.6, 30.0, clamp((t - C.f1 + 0.4) / 4.2)) : 30.4;
      return [F(t), x, OY + 1.2, -250.6] as [number, number, number, number];
    })}), OBS_IN],
    cam: glide(K([29.2, OY + 1.55, -250.3], [40, OY + 1.25, -250.8], 56), K([29.4, OY + 1.55, -250.4], [36, OY + 1.3, -250.8], 56), C.f1, C.f2)},
  {id: 'f2', a: C.f2, b: C.f3, show: ['obs', 'wall', 'city'], g: G_OBS, cast: [davidObs, techObs], lights: [OBS_MOON, OBS_IN, sl('fd2', [32, OY + 1.2, -256], '#ffe8c0', 0.8, 5)],
    cam: glide(K([39.5, OY + 1.6, -253.0], [32, OY + 1.4, -260.5], 54), K([39.0, OY + 1.6, -253.6], [32, OY + 1.4, -260.5], 52), C.f2, C.f3)},
  {id: 'f3', a: C.f3, b: C.f4, show: ['city', 'street', 'wall'], g: G_NIGHT, lights: STREET_LAMPS(),
    cam: glide(K([-36, 3.4, -128], [-29, 9.4, -129.6], 60), K([-35.6, 3.2, -128.4], [-29, 9.2, -129.6], 56), C.f3, C.f4)},
  {id: 'f4', a: C.f4, b: C.g1, show: ['city', 'street', 'wall'], g: G_NIGHT, lights: STREET_LAMPS(0.3),
    cam: glide(K([33.4, OY + 1.7, -253], [-30, 30, -100], 66), K([33.2, OY + 1.7, -253.4], [-30, 26, -104], 64), C.f4, C.g1)},

  // ===== G — the buses.
  {id: 'g1', a: C.g1, b: C.g2, show: ['city', 'wall'], g: G_FIELD, lights: [...busLights(C.g1, C.g2), sl('portal', [0, 2, -200], '#e8f0f4', 0.8, 10)],
    cam: glide(K([7.2, 1.2, -238], [0, -0.5, -200], 52), K([7.0, 1.3, -240], [0, 0.5, -210], 52), C.g1, C.g2)},
  {id: 'g2', a: C.g2, b: C.g3, show: ['city', 'wall'], g: G_FIELD, lights: [...busLights(C.g2, C.g3), ...GATE_LIGHTS.slice(0, 2)],
    cam: glide(K([-10, 1.4, -282], [0, 5, -304], 54), K([-10.5, 1.5, -283], [0, 5, -306], 52), C.g2, C.g3)},
  {id: 'g3', a: C.g3, b: C.g4, show: ['obs', 'wall', 'city'], g: G_OBS, cast: [davidObs, techObs], lights: [...busLights(C.g3, C.g4), OBS_MOON, ...GATE_LIGHTS.slice(2)],
    cam: glide(K([33.0, OY + 1.95, -256.6], [14, OY - 50, -350], 56), K([33.1, OY + 1.95, -257.2], [13, OY - 52, -350], 54), C.g3, C.g4)},
  {id: 'g4', a: C.g4, b: C.g5, show: ['wall', 'city'], g: G_FIELD, cast: crowd(C.g5), lights: [...busLights(C.g4, C.g5), ...GATE_LIGHTS.slice(2)],
    cam: glide(K([33.2, OY + 1.7, -260.8], [6, 1.5, -330], 9), K([33.2, OY + 1.7, -260.8], [6.5, 1.4, -328], 8), C.g4, C.g5)},
  {id: 'g5', a: C.g5, b: C.g6, show: ['wall', 'city'], g: G_FIELD, cast: crowd(C.g6), lights: [...busLights(C.g5, C.g6), ...GATE_LIGHTS.slice(2)],
    cam: (f) => {
      // Telephoto: follow the parent and child from bus 0.
      const t = f / FPS;
      const w = FIELD.find((x) => x.kid && x.bus === 0)!;
      const door = doorAt(BUSES[0]);
      const te = exitTime(w);
      const u = clamp((t - te) / 3.2);
      const p: Vec3 = [lerp(door[0], w.dest[0], u) - 0.2, 0.9, lerp(door[1], w.dest[1], u)];
      return K([33.2, OY + 1.7, -260.8], p, 4.2);
    }},
  {id: 'g6', a: C.g6, b: C.g7, show: ['obs', 'wall', 'city'], g: G_OBS, cast: crowd(C.g7), lights: [...busLights(C.g6, C.g7), OBS_MOON, ...GATE_LIGHTS.slice(2)],
    cam: glide(K([32.6, OY + 1.7, -260.6], [24, 10, -400], 52), K([32.7, OY + 1.7, -260.7], [30, 10, -410], 52), C.g6, C.g7)},
  {id: 'g7', a: C.g7, b: C.g8, show: ['obs', 'wall', 'city'], g: G_OBS, cast: [davidObs, techObs], lights: [OBS_MOON, sl('face', [33.4, OY + 1.8, -260.9], '#9aaac4', 0.35, 2.2)],
    cam: fix(K([32.8, OY + 1.62, -260.75], [T_WIN[0], OY + 1.62, T_WIN[1]], 38))},
  {id: 'g8', a: C.g8, b: C.h1, show: ['obs', 'wall', 'city'], g: G_OBS, cast: [davidObs, techObs], lights: [OBS_MOON, sl('face', [35.6, OY + 1.8, -261.0], '#9aaac4', 0.35, 2.2)],
    cam: fix(K([34.7, OY + 1.58, -260.8], [D_WIN[0], OY + 1.6, D_WIN[1]], 38))},

  // ===== H — the entity.
  {id: 'h1', a: C.h1, b: C.h2, show: ['wall', 'city'], g: G_FIELD, cast: crowd(C.h2), lights: [...GATE_LIGHTS.slice(2)],
    cam: glide(K([33.2, OY + 1.7, -260.8], [8, 1.4, -328], 12), K([33.2, OY + 1.7, -260.8], [8, 1.4, -328], 10), C.h1, C.h2)},
  {id: 'h2', a: C.h2, b: C.h3, show: ['obs', 'wall', 'city'], g: G_OBS, lights: [OBS_MOON, OBS_IN],
    cam: quake(fix(K([33.2, OY + 1.25, -259.6], [33.9, OY + 0.9, -260.7], 44, 0.03)))},
  {id: 'h3', a: C.h3, b: C.h4, show: ['obs', 'wall', 'city'], g: {...G_OBS, fog: ['#1a2028', 60, 1450]}, cast: [davidObs, techObs, ...crowd(C.h4)], lights: [OBS_MOON, ...GATE_LIGHTS.slice(2)],
    cam: quake(glide(K([34.4, OY + 1.9, -256.4], [44, OY - 20, -900], 58), K([34.4, OY + 1.85, -256.9], [44, OY - 10, -900], 56), C.h3, C.h4), 0.6)},
  {id: 'h4', a: C.h4, b: C.h5, show: ['wall', 'city'], g: {...G_FIELD, fog: ['#1a2028', 60, 1450]}, cast: crowd(C.h5), lights: [...GATE_LIGHTS],
    cam: quake(glide(K([2, 0.9, -306], [30, 60, -900], 64), K([2, 0.85, -305.5], [32, 70, -900], 62), C.h4, C.h5), 0.4)},
  {id: 'h5', a: C.h5, b: C.h6, show: ['obs', 'wall', 'city'], g: G_OBS, cast: [davidObs, techObs], lights: [OBS_MOON, sl('face', [34.4, OY + 1.7, -261.0], '#9aaac4', 1.0, 3)],
    cam: quake(glide(K([34.4, OY + 1.66, -260.85], [34.4, OY + 1.64, -259.5], 46), K([34.4, OY + 1.66, -260.9], [34.4, OY + 1.64, -259.5], 40), C.h5, C.h6), 0.5)},
  {id: 'h6', a: C.h6, b: C.i1, show: ['obs', 'wall', 'city'], g: G_OBS, cast: [davidObs, techObs], lights: [OBS_MOON, OBS_IN],
    cam: quake(fix(K([31.0, OY + 1.7, -255.6], [34.4, OY + 1.4, -259.4], 54)), 0.5)},

  // ===== I — grief.
  {id: 'i1', a: C.i1, b: C.i2, show: ['obs', 'wall', 'city'], g: {...G_OBS, sat: 0.35, exposure: 1.5}, cast: [techSlumped], lights: [OBS_MOON, sl('in', [28, OY + 2.4, -255], '#6a7a94', 0.6, 6)],
    cam: glide(K([29.6, OY + 1.0, -255.6], [27.0, OY + 0.6, -253.2], 46), K([29.2, OY + 0.95, -255.2], [27.0, OY + 0.6, -253.2], 40), C.i1, C.i2)},
  {id: 'i2', a: C.i2, b: C.i3, show: ['city', 'street'], g: {...G_DAY, sat: 0.15, tint: '#e8e4dc', exposure: 1.2}, p: {buses: () => [FB]}, cast: [motherFarewell, sonFarewell],
    cam: glide(K([-30.4, 1.62, -100.6], [-26.2, 1.6, -108], 50), K([-30.2, 1.62, -101.4], [-26.2, 1.7, -108.6], 46), C.i2, C.i3)},
  {id: 'i3', a: C.i3, b: C.i4, show: ['wall', 'city'], g: {...G_FIELD, sat: 0.4}, p: {leftCases: LEFT_CASES, creature: () => null, buses: () => []}, lights: [...GATE_LIGHTS],
    cam: glide(K([6, 1.0, -318], [10, 0.4, -345], 50), K([6.2, 1.0, -319.5], [10, 0.4, -345], 48), C.i3, C.i4)},
  {id: 'i4', a: C.i4, b: C.j1, show: ['apartment'], g: {...G_APT_N, sat: 0.45}, p: {letters: 40}, cast: [techDeskGrief], lights: [sl('lamp', [DESK[0] + 0.7, DESK[1] + 0.5, DESK[2]], '#e8d0a0', 1.2, 3)],
    cam: glide(K([-47.6, AY + 1.5, -125.0], [DESK[0], DESK[1] + 0.1, DESK[2]], 44), K([-47.5, AY + 1.35, -125.45], [DESK[0], DESK[1] + 0.08, DESK[2]], 38), C.i4, C.j1)},

  // ===== J — the government knew.
  {id: 'j1', a: C.j1, b: C.j2, show: ['city', 'wall'], g: G_FIELD, p: {creature: () => null, buses: () => []}, lights: [...GATE_LIGHTS],
    cam: glide(K([-18, 1.0, -262], [0, 26, -300], 62), K([-16, 1.0, -264], [0, 24, -300], 60), C.j1, C.j2)},
  {id: 'j2', a: C.j2, b: C.k1, show: ['city', 'street'], g: G_DARK, p: {displayMode: () => 'relocation', creature: () => null, buses: () => []}, lights: [sl('disp', [-30, 6.5, -94.5], '#d8e0d0', 1.3, 10)],
    cam: glide(K([-29.4, 4.6, -86], [-30, 7.0, -96], 48), K([-29.6, 5.2, -88.5], [-30, 7.1, -96], 44), C.j2, C.k1)},

  // ===== K — the morning; the knock; the envelope; four words.
  {id: 'k1', a: C.k1, b: C.k2, show: ['apartment'], g: G_MORN, p: {letters: 40, night: false, morning: true}, cast: [techMorning], lights: [sl('win', [-47.25, AY + 1.8, -127.4], '#c8d4e4', 1.5, 6)],
    cam: fix(K([-48.7, AY + 1.45, -126.3], [-46.6, AY + 1.15, -123.0], 52))},
  {id: 'k2', a: C.k2, b: C.k3, show: ['apartment'], g: G_MORN, p: {letters: 40, night: false, morning: true, aptDoor: (f) => smoothstep(F(EV.doorOpen), F(EV.doorOpen + 0.9), f), envelopeOnFloor: () => true}, cast: [techMorning], lights: [sl('win', [-47.25, AY + 1.8, -127.4], '#c8d4e4', 1.4, 6), sl('corr', [-44.7, AY + 2.5, -120.9], '#d8dcc8', 0.7, 4)],
    cam: (f) => (f / FPS < EV.doorOpen + 1.3 ? K([-47.6, AY + 1.55, -124.6], [-45.9, AY + 1.2, -122.0], 54) : K([-45.6, AY + 1.62, -122.65], [-46.15, AY + 0.0, -121.55], 50))},
  {id: 'k3', a: C.k3, b: C.k4, show: ['apartment'], g: G_MORN, p: {letters: 40, night: false, morning: true, aptDoor: () => 1}, cast: [techReading], lights: [sl('corr', [-44.7, AY + 2.5, -120.9], '#d8dcc8', 0.9, 4), sl('k', [-45.9, AY + 1.6, -123.6], '#c8d4e4', 0.7, 2)],
    cam: fix(K([-45.5, AY + 1.5, -123.25], [-45.62, AY + 1.12, -122.4], 40, 0.02))},
  {id: 'k4', a: C.k4, b: C.k5, show: ['apartment'], g: G_MORN, p: {letters: 40, night: false, morning: true, aptDoor: () => 1}, cast: [techReading], lights: [sl('corr', [-44.7, AY + 2.5, -120.9], '#d8dcc8', 0.9, 4), sl('k', [-45.9, AY + 1.6, -123.6], '#c8d4e4', 0.7, 2)],
    cam: fix(K([-45.35, AY + 1.6, -123.45], [-45.58, AY + 1.18, -122.4], 44, 0.02))},
  {id: 'k5', a: C.k5, b: C.black, show: ['apartment'], g: G_MORN, capY: 84, p: {letters: 40, night: false, morning: true, aptDoor: () => 1}, cast: [techReading], lights: [sl('k', [-45.6, AY + 1.6, -123.5], '#d4dce8', 1.1, 2), sl('corr', [-44.7, AY + 2.5, -120.9], '#d8dcc8', 0.9, 4)],
    cam: glide(K([-45.5, AY + 1.5, -123.25], [-45.5, AY + 1.26, -122.42], 34, 0.02), K([-45.5, AY + 1.46, -123.0], [-45.5, AY + 1.26, -122.42], 30, 0.02), C.k5, C.black)},
];

// ---------------------------------------------------------------- framing fixes (from the first contact sheet)

const TELE: Vec3 = [33.2, OY + 1.7, -262.3]; // just outside the glass: the sill blocks steep views from inside
const LET_CAM_LAMP = 0;
const CAM_FIX: Record<string, Cam> = {
  a3: glide(K([-30.1, 5.4, -80], [-30, 7.1, -96], 40), K([-30.1, 5.8, -84.5], [-30, 7.1, -96], 40), C.a3, C.a4),
  a4: glide(K([-92, 50, -18], [-25, 12, -170], 62), K([-90, 49, -24], [-25, 12, -172], 62), C.a4, C.b1),
  c3: fix(K([-47.4, AY + 1.55, -126.0], [-47.45, AY + 0.78, -126.43], 44, 0.02)),
  c4: glide(K([-46.86, AY + 1.36, -125.5], [LET.p[0], LET.p[1], LET.p[2]], 40, 0.02), K([-46.9, AY + 1.33, -125.6], [LET.p[0], LET.p[1], LET.p[2]], 34, 0.02), C.c4, C.c5),
  e4: glide(K([OFF[0] - 1.9, 1.6, OFF[2] - 1.9], [OFF[0] + 0.8, 1.25, OFF[2] + 0.5], 50), K([OFF[0] - 1.75, 1.55, OFF[2] - 1.75], [OFF[0] + 0.8, 1.2, OFF[2] + 0.6], 46), C.e4, C.e5),
  f4: glide(K([24, 72, -236], [-30, 15, -110], 62), K([23, 71, -234], [-30, 14, -112], 62), C.f4, C.g1),
  g3: glide(K([33.0, OY + 1.95, -259.6], [4, 2, -392], 44), K([33.1, OY + 1.93, -259.9], [4, 1, -392], 40), C.g3, C.g4),
  g4: glide(K(TELE, [6, 1.5, -390], 8), K(TELE, [6.5, 1.4, -388], 7), C.g4, C.g5),
  g7: fix(K([34.8, OY + 1.64, -261.05], [33.6, OY + 1.6, -260.55], 40)),
  g8: fix(K([32.2, OY + 1.62, -261.05], [35.3, OY + 1.58, -260.6], 40)),
  h1: glide(K(TELE, [8, 1.4, -388], 11), K(TELE, [8, 1.4, -388], 9), C.h1, C.h2),
  h5: quake(glide(K([34.15, OY + 1.7, -261.2], [33.6, OY + 1.64, -260.55], 50), K([34.1, OY + 1.69, -261.22], [33.6, OY + 1.64, -260.55], 42), C.h5, C.h6), 0.5),
  g1: glide(K([4.6, 5.2, -238], [0, -2.6, -201], 50), K([4.4, 5.0, -239], [0, -1.6, -206], 50), C.g1, C.g2),
  g6: (f) => {
    const b = busesAt(f)[0];
    return K(TELE, b ? [b.x, 2, b.z] : [30, 2, -480], 16);
  },
  i1: glide(K([27.8, OY + 0.95, -254.8], [25.4, OY + 0.6, -253.4], 46), K([27.5, OY + 0.9, -254.5], [25.4, OY + 0.6, -253.4], 40), C.i1, C.i2),
  i3: glide(K([4, 0.7, -366], [9, 0.3, -382], 50), K([4.2, 0.7, -367], [9, 0.3, -382], 48), C.i3, C.i4),
  i4: glide(K([-47.95, AY + 1.32, -125.4], [-47.45, AY + 0.82, -126.43], 46), K([-47.85, AY + 1.25, -125.65], [-47.45, AY + 0.82, -126.43], 40), C.i4, C.j1),
  j1: glide(K([10, 5, -226], [0, 18, -300], 56), K([9.5, 5.2, -229], [0, 18, -300], 54), C.j1, C.j2),
  d5: fix(K([ST[0] - 1.6, 1.6, ST[2] + 13.6], [ST[0] - 0.2, 1.4, ST[2] + 2], 54)),
  k1: fix(K([-45.2, AY + 1.5, -124.0], [-47.1, AY + 1.05, -125.9], 54)),
  k3: fix(K([-45.1, AY + 2.05, -123.1], [ENV0[0], ENV0[1], ENV0[2]], 32, 0.02)),
  k4: fix(K([-45.1, AY + 2.05, -123.1], [ENV0[0], ENV0[1] + 0.07, ENV0[2]], 38, 0.02)),
  k5: glide(K([-45.15, AY + 2.0, -123.15], [CARD1[0], CARD1[1], CARD1[2]], 30, 0.02), K([-45.17, AY + 1.96, -123.2], [CARD1[0], CARD1[1], CARD1[2]], 24, 0.02), C.k5, C.black),
};
const P_FIX: Record<string, Partial<CityParams>> = {
  c3: {lettersAt: (f) => Math.round(lerp(2, 30, clamp((f / FPS - C.c3) / (C.c4 - C.c3 - 0.4))))},
  c4: {papers: () => [LET]},
  c5: {papers: () => [LET]},
  k3: {papers: morningPapers},
  k4: {papers: morningPapers},
  k5: {papers: morningPapers},
};
export const _lc = LET_CAM_LAMP;

// ---------------------------------------------------------------- scenes

const shiftInst = (c: CharacterInstance, o: number): CharacterInstance => ({
  ...c,
  actions: c.actions.map((a) => {
    const b = {...a, start: a.start - o, end: a.end - o} as CharacterAction;
    if (b.type === 'reach' && b.follow) {
      const g = b.follow;
      return {...b, follow: (f: number) => g(f + o)};
    }
    return b;
  }),
  props: c.props?.map((p) => ({...p, active: p.active?.map(([a, b]) => [a - o, b - o] as [number, number]), screen: p.screen ? (f: number) => p.screen!(f + o) : undefined, place: p.place ? (f: number) => p.place!(f + o) : undefined})),
  visible: c.visible?.map(([a, b]) => [a - o, b - o] as [number, number]),
  space: c.space ? (f: number) => c.space!(f + o) : undefined,
});
const shiftParams = (p: CityParams, o: number): CityParams => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p)) out[k] = typeof v === 'function' ? (f: number, ...r: unknown[]) => (v as (...x: unknown[]) => unknown)(f + o, ...r) : v;
  return out as unknown as CityParams;
};
const shiftLight = (l: LightSpec, o: number): LightSpec => ({
  ...l,
  path: l.path?.map(([f, x, y, z]) => [f - o, x, y, z] as [number, number, number, number]),
  keys: l.keys?.map(([f, v]) => [f - o, v] as [number, number]),
});

const sceneOf = (s0: Shot): SceneSpec => {
  let s = s0;
  const a = F(s.a);
  const b = F(s.b);
  const n = b - a;
  if (CAM_FIX[s.id]) s = {...s, cam: CAM_FIX[s.id]};
  if (P_FIX[s.id]) s = {...s, p: {...s.p, ...P_FIX[s.id]}};
  const params = shiftParams({...base(s.a), ...s.p, show: s.show} as CityParams, a);
  const caps: DialogueLine[] = CAP_LINES.filter((c) => F(c.b) > a && F(c.a) < b).map((c) => ({speaker: null, text: c.text, start: Math.max(0, F(c.a) - a), end: Math.min(n, F(c.b) - a), y: s.capY ?? 72}));
  return {
    id: `LC-${s.id}`,
    title: `The Last City — ${s.id}`,
    live: true,
    fps: FPS,
    durationInFrames: n,
    width: 1080,
    height: 1920,
    environment: {
      type: 'lastCity',
      params: params as unknown as Record<string, unknown>,
      ambient: s.g.ambient,
      ambientIntensity: s.g.amb,
      fog: {color: s.g.fog[0], near: s.g.fog[1], far: s.g.fog[2], sheets: 0},
      background: s.g.fog[0],
      lights: (s.lights ?? []).slice(0, 6).map((l) => shiftLight(l, a)),
    },
    characters: (s.cast ?? []).map((c) => shiftInst(c, a)),
    camera: {far: 2600, shots: Array.from({length: n}, (_, i) => ({type: 'fixed', start: i, end: i + 1, ...s.cam(i + a), near: s.cam(i + a).near ?? 0.06}) as CameraShot)},
    dialogue: caps,
    look: {pixelation: s.pix ?? 4, vertexSnap: 1.0, affine: 0.4, fadeIn: 0, fadeOut: 0, captions: 'pixel', exposure: s.g.exposure, saturation: s.g.sat, tint: s.g.tint, vignette: 0.45, grain: 0.06},
  };
};

const blackScene = (id: string, a: number, b: number): SceneSpec => ({
  id: `LC-${id}`,
  title: `The Last City — ${id}`,
  live: true,
  fps: FPS,
  durationInFrames: F(b) - F(a),
  width: 1080,
  height: 1920,
  environment: {type: 'lastCity', params: {show: []}, ambient: '#000000', ambientIntensity: 1, fog: {color: '#000', near: 1, far: 2, sheets: 0}, lights: []},
  characters: [],
  camera: {shots: [{type: 'fixed', start: 0, end: F(b) - F(a), position: [0, -50, 0], lookAt: [0, -60, 0], fov: 50}]},
  dialogue: [],
  look: {pixelation: 4, fadeIn: 0, fadeOut: 0, captions: 'pixel', cutToBlack: 0},
});

export const theLastCityScenes: SceneSpec[] = [...SHOTS.map(sceneOf), blackScene('black', C.black, C.end)];
/** Caption-free version (same shots). */
export const theLastCityCleanScenes: SceneSpec[] = theLastCityScenes.map((s) => ({...s, id: s.id.replace(/^LC-/, 'LCN-'), dialogue: []}));

export const theLastCity: EpisodeSpec = {id: 'TheLastCity', title: '009: The Last City', fps: FPS, live: true, scenes: theLastCityScenes, audio: {sfx: []}};
export const theLastCityClean: EpisodeSpec = {...theLastCity, id: 'TheLastCityNoCaptions', title: '009: The Last City (no captions)', scenes: theLastCityCleanScenes};

/** For the offline mixer (scripts/city-dump.ts writes it to JSON). */
export const CITY_TIMELINE = {
  fps: FPS,
  VO,
  CUT,
  EV,
  buses: BUSES.map((b) => ({...b, arrive: busArrive(b)})),
  shots: SHOTS.map((s) => ({id: s.id, a: s.a, b: s.b, show: s.show})),
  total: C.end,
};
export const _towers = TOWERS.length;
