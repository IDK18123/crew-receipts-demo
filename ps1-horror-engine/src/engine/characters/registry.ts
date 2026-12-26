/**
 * Character definitions. Add a new character by adding an entry here and
 * referencing its key from a scene's `characters[].character`.
 */
export interface CharacterDef {
  name: string;
  /** Total height in metres. */
  height: number;
  /** Shoulder/hip width multiplier. */
  build: number;
  skin: string;
  hair: string;
  hairStyle: 'short' | 'long' | 'bald';
  shirt: string;
  /** Optional jacket over the shirt (adds a slightly wider torso shell). */
  jacket?: string;
  pants: string;
  shoes: string;
  eyes?: string;
  /** Posture: 0 upright, 1 very hunched. */
  slouch?: number;
  /** Hard hat colour (industrial workers). */
  hat?: string;
  /** Thin dark-framed glasses. */
  glasses?: boolean;
  /** Unfinished body: these parts are replaced by a bare metal armature rod. */
  missing?: ('armL' | 'armR' | 'legL' | 'legR' | 'head')[];
  /** Reflective safety stripes on the jacket/shirt, colour. */
  stripes?: string;
  /** Child proportions 0..1 (bigger head, shorter legs and arms). */
  child?: number;
  /** Beard colour (painted on the jaw). */
  beard?: string;
  /** Weathered face: wrinkles, deeper lines 0..1. */
  weathered?: number;
  /** Knit watch cap colour. */
  cap?: string;
  /** Cable-knit sweater texture on the shirt (and jacket if none). */
  knit?: boolean;
  /** Opt-in: name of a baked chest print (src/engine/characters/prints), painted on the front face of the chest. */
  chestPrint?: string;
  /** Opt-in: short sleeves (forearms bare). */
  shortSleeves?: boolean;
  /** Opt-in: flannel shirt, plaid with this line colour over `shirt`. */
  flannel?: string;
  /** Opt-in (008): hi-fi face: modelled eyes with gaze, brows, lips, nose, ears, hair volume. */
  face?: 'hi';
  /** Opt-in (008): hands with jointed fingers and grip. */
  hands?: 'hi';
  /** Opt-in (008): coat collar and hem over the jacket. */
  collar?: boolean;
  /** Opt-in (008): skirt / long coat hem below the waist, colour. */
  hem?: string;
  /** Opt-in (008): lip colour for hi-fi faces. */
  lips?: string;
}

export const characters: Record<string, CharacterDef> = {
  man: {
    name: 'Man',
    height: 1.78,
    build: 1,
    skin: '#b08a70',
    hair: '#241a12',
    hairStyle: 'short',
    shirt: '#7a7462',
    jacket: '#4a4234',
    pants: '#2c2e33',
    shoes: '#1a1612',
    slouch: 0.35,
  },
  /** Night-shift security guard (The Night Shift). Also used for his double. */
  guard: {
    name: 'Guard',
    height: 1.8,
    build: 1.02,
    skin: '#ae8a72',
    hair: '#2a1e14',
    hairStyle: 'short',
    shirt: '#5a6476',
    jacket: '#3e4656',
    pants: '#23252b',
    shoes: '#121212',
    slouch: 0.3,
  },
  /** The Night Shift, Part 4: the wrong copy of the guard (same model, black eyes). */
  guardWrong: {
    name: 'Guard (wrong)',
    height: 1.8,
    build: 1.02,
    skin: '#ae8a72',
    hair: '#2a1e14',
    hairStyle: 'short',
    shirt: '#5a6476',
    jacket: '#3e4656',
    pants: '#23252b',
    shoes: '#121212',
    eyes: '#000000',
    slouch: 0.3,
  },
  /** The Night Shift, Part 4: the morning-shift guard. Same uniform, different man. */
  dayGuard: {
    name: 'Day guard',
    height: 1.75,
    build: 1.12,
    skin: '#7e5c46',
    hair: '#8a8884',
    hairStyle: 'short',
    shirt: '#5a6476',
    jacket: '#3e4656',
    pants: '#23252b',
    shoes: '#121212',
    slouch: 0.15,
  },
  /** The Emergency Broadcast: the neighbour across the street (older, cardigan). */
  neighbor: {
    name: 'Neighbour',
    height: 1.76,
    build: 1.08,
    skin: '#b89478',
    hair: '#9a948a',
    hairStyle: 'short',
    shirt: '#d8d4c8',
    jacket: '#5a4a3a',
    pants: '#3a3a34',
    shoes: '#1a1612',
    slouch: 0.25,
  },
  woman: {
    name: 'Woman',
    height: 1.66,
    build: 0.88,
    skin: '#c09a80',
    hair: '#3a2214',
    hairStyle: 'long',
    shirt: '#5a2a2a',
    pants: '#2a2622',
    shoes: '#141210',
    slouch: 0.2,
  },
  stranger: {
    name: 'Stranger',
    height: 1.9,
    build: 1.05,
    skin: '#8c8478',
    hair: '#101010',
    hairStyle: 'bald',
    shirt: '#1e1e1e',
    jacket: '#121212',
    pants: '#151515',
    shoes: '#0a0a0a',
    eyes: '#000000',
    slouch: 0.6,
  },
  /** Stay Asleep: the girlfriend (pajamas, long dark hair, barefoot). */
  girlfriend: {
    name: 'Girlfriend',
    height: 1.66,
    build: 0.86,
    skin: '#c8a48a',
    hair: '#1e140e',
    hairStyle: 'long',
    shirt: '#9aa4b4',
    pants: '#7a8494',
    shoes: '#b8967c',
    slouch: 0.05,
  },
  /** Stay Asleep: the boyfriend (t-shirt, sweatpants, barefoot). */
  boyfriend: {
    name: 'Boyfriend',
    height: 1.78,
    build: 1,
    skin: '#b08a70',
    hair: '#241a12',
    hairStyle: 'short',
    shirt: '#5a5e66',
    pants: '#2e3036',
    shoes: '#a07e66',
    slouch: 0.2,
  },
  /** Stay Asleep: sleepwalking neighbour in pajamas. */
  sleeperA: {name: 'Sleeper', height: 1.8, build: 1.05, skin: '#a89080', hair: '#2a2018', hairStyle: 'short', shirt: '#5a6a8a', pants: '#3a4a6a', shoes: '#a89080', slouch: 0.1},
  /** Stay Asleep: sleepwalking neighbour in pajamas. */
  sleeperB: {name: 'Sleeper', height: 1.65, build: 0.9, skin: '#c8a890', hair: '#6a4a2a', hairStyle: 'long', shirt: '#c8b0b8', pants: '#a890a0', shoes: '#c8a890', slouch: 0.1},
  /** Stay Asleep: sleepwalking neighbour in pajamas. */
  sleeperC: {name: 'Sleeper', height: 1.74, build: 1.1, skin: '#8a6a54', hair: '#141010', hairStyle: 'short', shirt: '#7a7a6a', pants: '#4a4a3e', shoes: '#8a6a54', slouch: 0.1},
  /** Stay Asleep: sleepwalking neighbour in pajamas. */
  sleeperD: {name: 'Sleeper', height: 1.7, build: 1.0, skin: '#d0b098', hair: '#b8b0a0', hairStyle: 'short', shirt: '#8a5a5a', pants: '#5a3a3a', shoes: '#d0b098', slouch: 0.1},
  /** Stay Asleep: sleepwalking neighbour in pajamas. */
  sleeperE: {name: 'Sleeper', height: 1.62, build: 0.88, skin: '#b89478', hair: '#1a120c', hairStyle: 'long', shirt: '#6a8a7a', pants: '#4a6a5a', shoes: '#b89478', slouch: 0.1},
  /** Stay Asleep: sleepwalking neighbour in pajamas. */
  sleeperF: {name: 'Sleeper', height: 1.4, build: 0.85, skin: '#c0a088', hair: '#5a3a22', hairStyle: 'short', shirt: '#b8b4a0', pants: '#8a8678', shoes: '#c0a088', slouch: 0.1},
  /** 003 The Factory: Evan, the worker (green-grey coverall, no hat). His double uses the same def. */
  evan: {name: 'Evan', height: 1.78, build: 1, skin: '#b08a70', hair: '#241a12', hairStyle: 'short', shirt: '#4e5a50', jacket: '#4e5a50', pants: '#46524a', shoes: '#1a1a18', slouch: 0.15, stripes: '#b8b8a0'},
  /** Evan's double arriving for his first shift (street clothes). Same face. */
  evanStreet: {name: 'Evan', height: 1.78, build: 1, skin: '#b08a70', hair: '#241a12', hairStyle: 'short', shirt: '#6a6a60', jacket: '#4a3a2c', pants: '#2c3440', shoes: '#1a1612', slouch: 0.1},
  /** The supervisor: pale shirt, dark grey suit, glasses, grey hair. */
  supervisor: {name: 'Supervisor', height: 1.84, build: 1.02, skin: '#c0a490', hair: '#8a8a84', hairStyle: 'short', shirt: '#d0d4cc', jacket: '#2e3232', pants: '#2a2e2e', shoes: '#0e0e0e', glasses: true, slouch: 0},
  workerA: {name: 'Worker', height: 1.8, build: 1.05, skin: '#a8846a', hair: '#1a1410', hairStyle: 'short', shirt: '#4e5a50', jacket: '#4e5a50', pants: '#46524a', shoes: '#1a1a18', hat: '#b89a3a', stripes: '#b8b8a0', slouch: 0.1},
  workerB: {name: 'Worker', height: 1.74, build: 1.0, skin: '#8a6a54', hair: '#141010', hairStyle: 'short', shirt: '#4e5a50', jacket: '#4e5a50', pants: '#46524a', shoes: '#1a1a18', hat: '#b89a3a', stripes: '#b8b8a0', slouch: 0.1},
  workerC: {name: 'Worker', height: 1.77, build: 0.96, skin: '#c8a890', hair: '#6a4a2a', hairStyle: 'short', shirt: '#4e5a50', jacket: '#4e5a50', pants: '#46524a', shoes: '#1a1a18', hat: '#b89a3a', stripes: '#b8b8a0', slouch: 0.1},
  workerD: {name: 'Worker', height: 1.82, build: 1.08, skin: '#9a7258', hair: '#2a1a10', hairStyle: 'short', shirt: '#4e5a50', jacket: '#4e5a50', pants: '#46524a', shoes: '#1a1a18', hat: '#b89a3a', stripes: '#b8b8a0', slouch: 0.1},
  /** Unfinished body in a chamber. */
  blankA: {name: 'Body', height: 1.76, build: 0.95, skin: '#9a9a8e', hair: '#9a9a8e', hairStyle: 'bald', shirt: '#929286', pants: '#8a8a7e', shoes: '#8a8a7e', eyes: '#3a3a34', slouch: 0, missing: []},
  /** Unfinished body in a chamber. */
  blankB: {name: 'Body', height: 1.76, build: 0.95, skin: '#9a9a8e', hair: '#9a9a8e', hairStyle: 'bald', shirt: '#929286', pants: '#8a8a7e', shoes: '#8a8a7e', eyes: '#3a3a34', slouch: 0, missing: ['armL', 'armR']},
  /** Unfinished body in a chamber. */
  blankC: {name: 'Body', height: 1.76, build: 0.95, skin: '#9a9a8e', hair: '#9a9a8e', hairStyle: 'bald', shirt: '#929286', pants: '#8a8a7e', shoes: '#8a8a7e', eyes: '#3a3a34', slouch: 0, missing: ['legL', 'legR']},
  /** Unfinished body in a chamber. */
  blankD: {name: 'Body', height: 1.76, build: 0.95, skin: '#9a9a8e', hair: '#9a9a8e', hairStyle: 'bald', shirt: '#929286', pants: '#8a8a7e', shoes: '#8a8a7e', eyes: '#3a3a34', slouch: 0, missing: ['head', 'armR']},
  /** Unfinished body in a chamber. */
  blankE: {name: 'Body', height: 1.76, build: 0.95, skin: '#9a9a8e', hair: '#9a9a8e', hairStyle: 'bald', shirt: '#929286', pants: '#8a8a7e', shoes: '#8a8a7e', eyes: '#3a3a34', slouch: 0, missing: ['armR', 'legL']},
  /** Unfinished body in a chamber. */
  blankF: {name: 'Body', height: 1.76, build: 0.95, skin: '#9a9a8e', hair: '#9a9a8e', hairStyle: 'bald', shirt: '#929286', pants: '#8a8a7e', shoes: '#8a8a7e', eyes: '#3a3a34', slouch: 0, missing: ['head']},
  // ---------------- 004 The Bunker
  /** The boy at seven (evacuation night): red jacket. */
  boy: {name: 'Boy', height: 1.2, build: 0.82, skin: '#c8a084', hair: '#4a3020', hairStyle: 'short', shirt: '#6a7a9a', jacket: '#9a3a2a', pants: '#3a4a6a', shoes: '#2a2420', slouch: 0, child: 1},
  /** The boy, a few years underground: assigned greys. */
  boyBunker: {name: 'Boy', height: 1.32, build: 0.82, skin: '#c4a08a', hair: '#4a3020', hairStyle: 'short', shirt: '#8a8676', jacket: '#7a7666', pants: '#5a5a50', shoes: '#2a2824', slouch: 0.05, child: 0.8},
  /** The protagonist at 27: tired, pale from twenty years underground, worn maintenance coverall. Same face as the boy. */
  hero: {name: 'Hero', height: 1.78, build: 0.95, skin: '#c4a08a', hair: '#4a3020', hairStyle: 'short', shirt: '#5e5a4e', jacket: '#5c5642', pants: '#4e4a3c', shoes: '#26221c', slouch: 0.3},
  /** His mother on evacuation night (early thirties). */
  mom: {name: 'Mother', height: 1.66, build: 0.86, skin: '#c8a084', hair: '#5a3a22', hairStyle: 'long', shirt: '#c8b89a', jacket: '#5a3a4a', pants: '#34364a', shoes: '#1e1a18', slouch: 0},
  /** His mother in maintenance, years underground: greying, assigned coverall. */
  momMid: {name: 'Mother', height: 1.65, build: 0.86, skin: '#c4a08a', hair: '#6e6052', hairStyle: 'long', shirt: '#6a6450', jacket: '#5c5642', pants: '#4e4a3c', shoes: '#26221c', slouch: 0.2},
  /** His mother at the end: grey hair, hospital gown. */
  momOld: {name: 'Mother', height: 1.62, build: 0.82, skin: '#c8ac98', hair: '#a8a49c', hairStyle: 'long', shirt: '#a8b8b4', pants: '#a8b8b4', shoes: '#c8ac98', slouch: 0.35},
  /** Walter: late fifties, grey, tired, worn maintenance coverall. */
  walter: {name: 'Walter', height: 1.76, build: 1.06, skin: '#b48c72', hair: '#a8a49a', hairStyle: 'short', shirt: '#6a6450', jacket: '#5c5642', pants: '#4e4a3c', shoes: '#26221c', slouch: 0.5},
  /** Walter six years earlier (flashback). */
  walterMid: {name: 'Walter', height: 1.76, build: 1.06, skin: '#b48c72', hair: '#7e786c', hairStyle: 'short', shirt: '#6a6450', jacket: '#5c5642', pants: '#4e4a3c', shoes: '#26221c', slouch: 0.35},
  /** The scientist: lab coat, glasses, neat. */
  scientist: {name: 'Scientist', height: 1.8, build: 0.95, skin: '#d0b098', hair: '#2a2622', hairStyle: 'short', shirt: '#c8ccd0', jacket: '#e4e4dc', pants: '#34343a', shoes: '#101010', glasses: true, slouch: 0},
  /** The man outside the shelter, twenty years ago: the same kind of worn coverall. */
  outsider: {name: 'Outsider', height: 1.79, build: 0.97, skin: '#b89478', hair: '#2a1e14', hairStyle: 'short', shirt: '#5e5a4e', jacket: '#5c5642', pants: '#4e4a3c', shoes: '#26221c', slouch: 0.15},
  /** Evacuating civilians (night, twenty years ago). */
  civA: {name: 'Civilian', height: 1.8, build: 1.05, skin: '#b08a70', hair: '#2a2018', hairStyle: 'short', shirt: '#8a8a7a', jacket: '#3a4a5a', pants: '#2c2e33', shoes: '#1a1612', slouch: 0.1},
  civB: {name: 'Civilian', height: 1.64, build: 0.88, skin: '#c8a890', hair: '#8a6a3a', hairStyle: 'long', shirt: '#b8a8a0', jacket: '#6a5a3a', pants: '#3a3a3a', shoes: '#1a1612', slouch: 0.05},
  civC: {name: 'Civilian', height: 1.76, build: 1.0, skin: '#8a6a54', hair: '#141010', hairStyle: 'short', shirt: '#9a9a8a', jacket: '#5a2e2a', pants: '#34322e', shoes: '#141210', slouch: 0.1},
  civD: {name: 'Civilian', height: 1.7, build: 0.92, skin: '#d0b098', hair: '#c8b080', hairStyle: 'long', shirt: '#7a8aa0', jacket: '#2e3a2e', pants: '#2a2a34', shoes: '#141210', slouch: 0.05},
  civE: {name: 'Civilian', height: 1.84, build: 1.1, skin: '#a07a60', hair: '#6a6a64', hairStyle: 'short', shirt: '#7a6a5a', jacket: '#4a4a42', pants: '#2e2e2a', shoes: '#141210', slouch: 0.25},
  civKid: {name: 'Child', height: 1.12, build: 0.8, skin: '#c8a890', hair: '#8a6a3a', hairStyle: 'long', shirt: '#c8a0b0', jacket: '#3a6a8a', pants: '#3a3a4a', shoes: '#2a2420', slouch: 0, child: 1},
  /** Bunker residents in assigned clothing. */
  resA: {name: 'Resident', height: 1.78, build: 1.02, skin: '#c0a08a', hair: '#3a2a1a', hairStyle: 'short', shirt: '#7a7666', jacket: '#6e6a5a', pants: '#5a5a50', shoes: '#26221c', slouch: 0.3},
  resB: {name: 'Resident', height: 1.63, build: 0.86, skin: '#c8ac98', hair: '#5a4a3a', hairStyle: 'long', shirt: '#7a7666', jacket: '#6e6a5a', pants: '#5a5a50', shoes: '#26221c', slouch: 0.3},
  resC: {name: 'Resident', height: 1.74, build: 0.98, skin: '#9a7a64', hair: '#1a1410', hairStyle: 'short', shirt: '#6e6e66', jacket: '#62625a', pants: '#56564e', shoes: '#26221c', slouch: 0.35},
  resD: {name: 'Resident', height: 1.68, build: 0.9, skin: '#b8987e', hair: '#8a8478', hairStyle: 'long', shirt: '#6e6e66', jacket: '#62625a', pants: '#56564e', shoes: '#26221c', slouch: 0.4},
  resE: {name: 'Resident', height: 1.82, build: 1.08, skin: '#b08a70', hair: '#5a5650', hairStyle: 'short', shirt: '#7a7666', jacket: '#6e6a5a', pants: '#5a5a50', shoes: '#26221c', slouch: 0.3},
  resKid: {name: 'Child', height: 1.25, build: 0.8, skin: '#c4a08a', hair: '#2a1e14', hairStyle: 'short', shirt: '#8a8676', jacket: '#7a7666', pants: '#5a5a50', shoes: '#2a2824', slouch: 0.05, child: 0.9},
  resKidB: {name: 'Child', height: 1.22, build: 0.8, skin: '#c8ac98', hair: '#6a4a2a', hairStyle: 'long', shirt: '#8a8676', jacket: '#7a7666', pants: '#5a5a50', shoes: '#2a2824', slouch: 0.05, child: 0.9},
  /** Townspeople today. */
  dayA: {name: 'Townsperson', height: 1.8, build: 1.02, skin: '#b08a70', hair: '#2a2018', hairStyle: 'short', shirt: '#d8d0c0', jacket: '#4a6a8a', pants: '#3a4a6a', shoes: '#e8e4dc', slouch: 0.05},
  dayB: {name: 'Townsperson', height: 1.66, build: 0.88, skin: '#c8a890', hair: '#c8a060', hairStyle: 'long', shirt: '#e8c8c8', jacket: '#c87a6a', pants: '#3a3a4a', shoes: '#e8e4dc', slouch: 0},
  dayC: {name: 'Townsperson', height: 1.76, build: 1.04, skin: '#7a5a44', hair: '#141010', hairStyle: 'short', shirt: '#e8e4d8', jacket: '#6a8a5a', pants: '#8a7a5a', shoes: '#3a2e24', slouch: 0.05},
  dayD: {name: 'Townsperson', height: 1.7, build: 0.9, skin: '#d0b098', hair: '#5a3a22', hairStyle: 'long', shirt: '#9ab8d8', jacket: '#d8c890', pants: '#4a5a7a', shoes: '#e8e4dc', slouch: 0},
  dayE: {name: 'Townsperson', height: 1.83, build: 1.08, skin: '#c0a08a', hair: '#6a5a4a', hairStyle: 'short', shirt: '#c8c0a8', jacket: '#7a4a3a', pants: '#2e3440', shoes: '#3a2e24', slouch: 0.1},
  dayF: {name: 'Townsperson', height: 1.62, build: 0.86, skin: '#8a6a54', hair: '#141010', hairStyle: 'long', shirt: '#f0e8d8', jacket: '#5a8aa8', pants: '#5a4a3a', shoes: '#e8e4dc', slouch: 0},
  dayG: {name: 'Townsperson', height: 1.74, build: 0.98, skin: '#d0b098', hair: '#3a2a1a', hairStyle: 'short', shirt: '#a8c8a0', jacket: '#3a3a3e', pants: '#8a8070', shoes: '#e8e4dc', slouch: 0.05},
  /** The woman watering her garden. */
  gardener: {name: 'Gardener', height: 1.64, build: 0.9, skin: '#c8a890', hair: '#8a7a6a', hairStyle: 'long', shirt: '#e8dcc8', jacket: '#c88a9a', pants: '#6a7a8a', shoes: '#e8e4dc', slouch: 0.1},
  /** Today's mother and little boy (mirrors the opening). */
  momDay: {name: 'Mother', height: 1.67, build: 0.86, skin: '#d0b098', hair: '#c8a060', hairStyle: 'long', shirt: '#e8e0d0', jacket: '#3a5a7a', pants: '#2e3440', shoes: '#1e1a18', slouch: 0},
  boyDay: {name: 'Boy', height: 1.18, build: 0.82, skin: '#d0b098', hair: '#8a6a3a', hairStyle: 'short', shirt: '#e8e4d8', jacket: '#c8a030', pants: '#3a4a6a', shoes: '#e8e4dc', slouch: 0, child: 1},
  kidA: {name: 'Child', height: 1.15, build: 0.8, skin: '#c8a890', hair: '#2a2018', hairStyle: 'short', shirt: '#c84a3a', pants: '#3a4a6a', shoes: '#e8e4dc', slouch: 0, child: 1},
  kidB: {name: 'Child', height: 1.2, build: 0.8, skin: '#8a6a54', hair: '#141010', hairStyle: 'long', shirt: '#e8c84a', pants: '#4a6a4a', shoes: '#e8e4dc', slouch: 0, child: 1},
  kidC: {name: 'Child', height: 1.1, build: 0.78, skin: '#d0b098', hair: '#c8a060', hairStyle: 'short', shirt: '#4a8ac8', pants: '#3a3a4a', shoes: '#e8e4dc', slouch: 0, child: 1},
  // ---- 005: The Lighthouse
  /** The old lighthouse keeper (the father). */
  /** 006 The Snow Globe: Danny, 17 — deep red cable-knit sweater, jeans, white sneakers (reads even in miniature). */
  /** Danny from 006 in a black LostPolygon Studios T-shirt (community message). */
  lpTee: {name: 'Danny', height: 1.76, build: 0.96, skin: '#c8a088', hair: '#3a2416', hairStyle: 'short', shirt: '#18181b', pants: '#33415c', shoes: '#e4e0d8', slouch: 0.05, chestPrint: 'lostpolygonTee', shortSleeves: true},
  sgTeen: {name: 'Danny', height: 1.76, build: 0.96, skin: '#c8a088', hair: '#3a2416', hairStyle: 'short', shirt: '#9a2622', knit: true, pants: '#33415c', shoes: '#e4e0d8', slouch: 0.15},
  /** His little sister (6): pale pink pyjamas, light brown hair. */
  sgSister: {name: 'Sister', height: 1.12, build: 0.8, skin: '#d2ae96', hair: '#8a5a32', hairStyle: 'long', shirt: '#e8bcc8', pants: '#e8bcc8', shoes: '#f0ece4', slouch: 0, child: 1},
  /** Dad: flannel shirt, beard, glasses. */
  sgDad: {name: 'Dad', height: 1.83, build: 1.06, skin: '#c09a80', hair: '#4a3424', hairStyle: 'short', beard: '#4a3424', glasses: true, shirt: '#3a5a7a', knit: false, jacket: undefined, pants: '#4a463e', shoes: '#2a2018', slouch: 0.1, weathered: 0.25},
  /** Townspeople in winter coats and knit caps. */
  sgTownA: {name: 'Neighbour', height: 1.8, build: 1.04, skin: '#b08a70', hair: '#2a2018', hairStyle: 'short', cap: '#a8302a', shirt: '#7a7a72', jacket: '#2a3a5a', pants: '#2e2e34', shoes: '#1a1612', slouch: 0.1},
  sgTownB: {name: 'Neighbour', height: 1.66, build: 0.88, skin: '#d0b098', hair: '#c8a060', hairStyle: 'long', cap: '#e8e4d8', shirt: '#c8b8a8', jacket: '#6a2a3a', pants: '#2e2e3a', shoes: '#1a1612', slouch: 0.05},
  sgTownC: {name: 'Neighbour', height: 1.75, build: 1.0, skin: '#7a5a44', hair: '#141010', hairStyle: 'short', shirt: '#d8d0c0', jacket: '#4a5a3a', pants: '#5a4a3a', shoes: '#2a2018', slouch: 0.15},
  sgTownD: {name: 'Neighbour', height: 1.62, build: 0.86, skin: '#c8a890', hair: '#5a3a22', hairStyle: 'long', cap: '#2a6a4a', shirt: '#e8d8c8', jacket: '#c87a3a', pants: '#3a3a4a', shoes: '#1a1612', slouch: 0.05},
  sgTownE: {name: 'Neighbour', height: 1.84, build: 1.1, skin: '#c0a08a', hair: '#8a8478', hairStyle: 'short', beard: '#8a8478', shirt: '#a8a090', jacket: '#3a3a3e', pants: '#2e3440', shoes: '#1a1612', slouch: 0.25, weathered: 0.6},
  sgKid: {name: 'Child', height: 1.2, build: 0.8, skin: '#c8a890', hair: '#2a2018', hairStyle: 'short', cap: '#3a6ac8', shirt: '#c8302a', jacket: '#e8c84a', pants: '#3a4a6a', shoes: '#2a2420', slouch: 0, child: 1},
  sgGran: {name: 'Grandmother', height: 1.6, build: 0.9, skin: '#d0b098', hair: '#d8d4cc', hairStyle: 'long', shirt: '#7a2a3a', knit: true, pants: '#3a3a44', shoes: '#2a2420', slouch: 0.35, weathered: 0.8, glasses: true},
  keeper: {name: 'Keeper', height: 1.8, build: 1.06, skin: '#b4866c', hair: '#aeaca6', hairStyle: 'short', beard: '#b4b0a8', weathered: 1, cap: '#2c3a4e', shirt: '#c8bc9c', knit: true, pants: '#34363a', shoes: '#1e1a16', slouch: 0.15},
  /** The protagonist, 35: dark hair, tired, navy knit under an olive canvas work jacket. */
  keeperSon: {name: 'Son', height: 1.8, build: 0.98, skin: '#c29c86', hair: '#17120e', hairStyle: 'short', weathered: 0.45, shirt: '#2c384a', knit: true, jacket: '#4a5240', pants: '#383834', shoes: '#2a2018', slouch: 0.3},
  /** The same man in his first years as keeper (no jacket). */
  keeperSonYoung: {name: 'Son', height: 1.8, build: 0.98, skin: '#c29c86', hair: '#17120e', hairStyle: 'short', weathered: 0.15, shirt: '#2c384a', knit: true, pants: '#383834', shoes: '#2a2018', slouch: 0.2},
  /** The protagonist aged eight, in a yellow raincoat. */
  keeperBoy: {name: 'Boy', height: 1.26, build: 0.82, skin: '#c29c86', hair: '#17120e', hairStyle: 'short', shirt: '#3a4a6a', jacket: '#d4aa2a', pants: '#34405a', shoes: '#2a2420', slouch: 0, child: 1},
  /** His daughter, eight. */
  keeperGirl: {name: 'Daughter', height: 1.24, build: 0.8, skin: '#c8a08a', hair: '#3a2416', hairStyle: 'long', shirt: '#d8ccb0', jacket: '#a8342a', pants: '#3a4a6a', shoes: '#2a2420', slouch: 0, child: 1},
  fisherA: {name: 'Fisherman', height: 1.76, build: 1.08, skin: '#b08068', hair: '#5a4a3a', hairStyle: 'short', beard: '#5a4a3a', weathered: 0.6, cap: '#7a2a22', shirt: '#3a3a3e', jacket: '#c8a02a', pants: '#3a3a3e', shoes: '#1a1a1a', slouch: 0.25},
  fisherB: {name: 'Fisherman', height: 1.72, build: 1.0, skin: '#a87a62', hair: '#2a221a', hairStyle: 'short', weathered: 0.5, cap: '#2a3a3a', shirt: '#5a5446', knit: true, jacket: '#2e4a5a', pants: '#2e2e30', shoes: '#1a1a1a', slouch: 0.3},
  // ---- 007 The Man on the Roof
  /** The son at 30, home after twelve years: winter jacket over a red flannel shirt. */
  roofMan: {name: 'Son', height: 1.8, build: 0.97, skin: '#c49c84', hair: '#2e1f14', hairStyle: 'short', beard: '#3a2a1e', weathered: 0.12, shirt: '#8a2c24', flannel: '#1c1a20', jacket: '#3c4a44', pants: '#343a46', shoes: '#2a2018', slouch: 0.12},
  /** The son indoors: flannel only. */
  roofManIn: {name: 'Son', height: 1.8, build: 0.97, skin: '#c49c84', hair: '#2e1f14', hairStyle: 'short', beard: '#3a2a1e', weathered: 0.12, shirt: '#8a2c24', flannel: '#1c1a20', pants: '#343a46', shoes: '#2a2018', slouch: 0.12},
  /** His father now (about 60): grey, tired, a worn cardigan. */
  roofDad: {name: 'Father', height: 1.78, build: 1.02, skin: '#c0a08a', hair: '#a6a29a', hairStyle: 'short', beard: '#b0aca4', weathered: 0.85, shirt: '#6a5a48', knit: true, pants: '#3a3a36', shoes: '#241e18', slouch: 0.42},
  /** His father 24 years earlier. */
  roofDadYoung: {name: 'Father', height: 1.8, build: 1.04, skin: '#c4a08a', hair: '#3e2e20', hairStyle: 'short', beard: '#3e2e20', weathered: 0.25, shirt: '#3e5a46', flannel: '#1a1e1a', pants: '#3a3a40', shoes: '#241e18', slouch: 0.1},
  /** The son at six: blue pyjama top, same dark hair. */
  roofBoy: {name: 'Boy', height: 1.16, build: 0.8, skin: '#caa48c', hair: '#2e1f14', hairStyle: 'short', shirt: '#4a6a9a', knit: true, pants: '#3a4a6a', shoes: '#d8d0c4', slouch: 0, child: 1},
  // ---- 008 The Last Train (hi-fi faces and hands are opt-in; nothing above changes)
  /** The protagonist: same face and flannel as Mark in 007, a charcoal wool coat over it. */
  trainMan: {name: 'Father', height: 1.8, build: 0.97, skin: '#c29a82', hair: '#2e1f14', hairStyle: 'short', beard: '#3a2a1e', weathered: 0.22, shirt: '#7a2a24', flannel: '#1c1a20', jacket: '#34373c', pants: '#2e323a', shoes: '#1e1a16', slouch: 0.1, face: 'hi', hands: 'hi', collar: true},
  /** His daughter, about seven: faded yellow raincoat, red shoes. */
  trainGirl: {name: 'Daughter', height: 1.2, build: 0.8, skin: '#d4b29c', hair: '#4e3220', hairStyle: 'long', shirt: '#e4dcc4', jacket: '#c4a44a', pants: '#3a4660', shoes: '#8a2e26', slouch: 0, child: 1, face: 'hi', hands: 'hi', hem: '#c4a44a', lips: '#b47a70'},
  /** The elderly passenger: long tweed coat, white hair, very still. */
  trainElder: {name: 'Elder', height: 1.72, build: 0.95, skin: '#c4b0a0', hair: '#d4d0c8', hairStyle: 'short', weathered: 1, shirt: '#a8a294', jacket: '#4c4638', pants: '#3a3630', shoes: '#1a1612', slouch: 0.45, face: 'hi', hands: 'hi', collar: true, hem: '#4c4638', lips: '#8a6a62'},
  trainNurse: {name: 'Passenger', height: 1.66, build: 0.88, skin: '#c8ac9c', hair: '#2a1e16', hairStyle: 'long', shirt: '#5a7e7a', jacket: '#3a3a44', pants: '#5a7e7a', shoes: '#d8d4cc', slouch: 0.05, face: 'hi'},
  trainSuit: {name: 'Passenger', height: 1.82, build: 1.02, skin: '#bca08c', hair: '#3a3632', hairStyle: 'short', shirt: '#c8c8c0', jacket: '#262a32', pants: '#262a32', shoes: '#0e0e0e', glasses: true, slouch: 0, face: 'hi', collar: true},
  trainWorker: {name: 'Passenger', height: 1.78, build: 1.08, skin: '#9c7c66', hair: '#1a1410', hairStyle: 'short', cap: '#2e2e30', shirt: '#4e5248', jacket: '#7e7440', stripes: '#a8a890', pants: '#3a3e44', shoes: '#2a2420', slouch: 0.2, face: 'hi'},
  trainTeen: {name: 'Passenger', height: 1.74, build: 0.9, skin: '#c4a48e', hair: '#1e1612', hairStyle: 'short', shirt: '#2c2c30', jacket: '#4a2c36', pants: '#34405a', shoes: '#c8c4bc', slouch: 0.35, face: 'hi'},
  trainWidow: {name: 'Passenger', height: 1.62, build: 0.9, skin: '#ccb4a4', hair: '#9a948a', hairStyle: 'long', shirt: '#6a5a5a', knit: true, jacket: '#5a2e30', pants: '#2e2c30', shoes: '#1a1614', slouch: 0.3, weathered: 0.6, face: 'hi', hem: '#5a2e30', glasses: true},
  trainStudent: {name: 'Passenger', height: 1.68, build: 0.86, skin: '#d0b4a0', hair: '#a88a5a', hairStyle: 'long', shirt: '#8a8478', jacket: '#3a4c44', pants: '#2e3440', shoes: '#3a2e24', slouch: 0.1, face: 'hi'},
  trainBald: {name: 'Passenger', height: 1.76, build: 1.04, skin: '#b4947e', hair: '#b4947e', hairStyle: 'bald', shirt: '#7a7468', jacket: '#56584a', pants: '#3a3a36', shoes: '#1e1a16', slouch: 0.25, weathered: 0.5, face: 'hi', collar: true, hem: '#56584a'},
  trainMother: {name: 'Passenger', height: 1.64, build: 0.9, skin: '#a8846c', hair: '#141010', hairStyle: 'long', shirt: '#b8a890', jacket: '#3e3a52', pants: '#2a2a30', shoes: '#141210', slouch: 0.1, face: 'hi'},
};

/**
 * 008 classic cast: the same people built with the engine's original face and hands
 * (no hi-fi face, hands, collar, coat hem or lips). Used by the episode TheLastTrainClassic.
 */
for (const k of Object.keys(characters).filter((n) => n.startsWith('train'))) {
  const {face: _f, hands: _h, collar: _c, hem: _m, lips: _l, ...rest} = characters[k];
  characters[`${k}C`] = rest;
}

/**
 * 009 The Last City cast (classic engine faces and hands, the house style the user prefers).
 * Uniforms: municipal technicians in desaturated industrial green with reflective bands.
 */
Object.assign(characters, {
  /** The protagonist: late twenties, grid technician, tired. */
  cityTech: {name: 'Technician', height: 1.79, build: 0.96, skin: '#c4a08a', hair: '#2a1e16', hairStyle: 'short', beard: '#3a2a20', weathered: 0.15, shirt: '#8a8e80', jacket: '#4a5648', stripes: '#9c9e88', pants: '#3e4640', shoes: '#1c1a16', slouch: 0.22},
  /** The same man six years younger (no stubble, cleaner uniform). */
  cityTechYoung: {name: 'Technician', height: 1.79, build: 0.94, skin: '#caa690', hair: '#2a1e16', hairStyle: 'short', shirt: '#a8a89a', jacket: '#56604e', pants: '#424a42', shoes: '#1c1a16', slouch: 0.08},
  /** As a boy, in the memories. */
  cityBoy: {name: 'Boy', height: 1.25, build: 0.8, skin: '#d0ae98', hair: '#2a1e16', hairStyle: 'short', shirt: '#8a6a4a', pants: '#3a3e4a', shoes: '#2a2018', slouch: 0, child: 1},
  /** David: the supervisor. Older, heavier, grey, deeply weathered, glasses, a different face entirely. */
  cityDavid: {name: 'David', height: 1.74, build: 1.1, skin: '#b4907a', hair: '#a8a49c', hairStyle: 'short', beard: '#9a968e', weathered: 1, glasses: true, shirt: '#a09c8c', jacket: '#3a4038', pants: '#34383a', shoes: '#16140f', slouch: 0.32},
  /** The mother: agriculture unit, work smock, hair tied back. */
  cityMother: {name: 'Mother', height: 1.64, build: 0.88, skin: '#c8a48c', hair: '#4a3020', hairStyle: 'long', shirt: '#d0c4a4', jacket: '#6a6a40', pants: '#4a4232', shoes: '#2a2018', slouch: 0.05},
  /** The father: grid lineman, hard hat. */
  cityFather: {name: 'Father', height: 1.83, build: 1.04, skin: '#b89078', hair: '#2a1e16', hairStyle: 'short', beard: '#2e2018', weathered: 0.4, hat: '#b8963a', shirt: '#7a7a6a', jacket: '#5a5e4a', stripes: '#b8b8a0', pants: '#3e423a', shoes: '#1a1814', slouch: 0.05},
  /** Citizens: drab state clothing, varied. */
  citA: {name: 'Citizen', height: 1.76, build: 1.0, skin: '#a88470', hair: '#1a1410', hairStyle: 'short', shirt: '#7a7a70', jacket: '#4a4a46', pants: '#3a3a36', shoes: '#1a1814', slouch: 0.2},
  citB: {name: 'Citizen', height: 1.66, build: 0.9, skin: '#c8ac98', hair: '#3a2a1e', hairStyle: 'long', shirt: '#8a8478', jacket: '#5a4a44', pants: '#3a3632', shoes: '#1a1612', slouch: 0.15},
  citC: {name: 'Citizen', height: 1.8, build: 1.06, skin: '#8a6a56', hair: '#141010', hairStyle: 'short', cap: '#3a3c3a', shirt: '#6a6e64', jacket: '#4e5a4c', stripes: '#8a8c7a', pants: '#3a403a', shoes: '#1e1a16', slouch: 0.25},
  citD: {name: 'Citizen', height: 1.6, build: 0.92, skin: '#d0b4a0', hair: '#8a8478', hairStyle: 'long', knit: true, shirt: '#6a5a50', jacket: '#4a3e3a', pants: '#34302c', shoes: '#16120e', slouch: 0.35, weathered: 0.6},
  citE: {name: 'Citizen', height: 1.72, build: 0.96, skin: '#b8947c', hair: '#5a4030', hairStyle: 'short', shirt: '#9a968a', jacket: '#3e4a52', pants: '#2e343a', shoes: '#141210', slouch: 0.1, glasses: true},
  citF: {name: 'Citizen', height: 1.7, build: 0.88, skin: '#9c7860', hair: '#1a1410', hairStyle: 'long', shirt: '#7a6e5a', jacket: '#5a5a3e', pants: '#3e3a2e', shoes: '#1a1612', slouch: 0.1},
  citKidA: {name: 'Child', height: 1.1, build: 0.78, skin: '#d0b098', hair: '#3a2a1e', hairStyle: 'short', shirt: '#6a7a8a', pants: '#3a3a44', shoes: '#2a2420', slouch: 0, child: 1},
  citKidB: {name: 'Child', height: 1.2, build: 0.8, skin: '#c4a08a', hair: '#4a3020', hairStyle: 'long', shirt: '#8a5a4a', jacket: '#7a6a5a', pants: '#3a3a40', shoes: '#3a2a20', slouch: 0, child: 1},
} satisfies Record<string, CharacterDef>);
