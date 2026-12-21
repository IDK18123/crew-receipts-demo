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
};
