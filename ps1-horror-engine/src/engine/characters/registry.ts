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
};
