import {evaluateRoot} from '../engine/characters/pose';
import type {CHand, CreaturePose} from '../engine/characters/Creature';
import {SG} from '../engine/environments/SnowTown';
import type {CameraKey, CameraShot, CharacterAction, CharacterInstance, DialogueLine, EpisodeSpec, LightSpec, SceneSpec, SoundCue, Vec2, Vec3} from '../engine/types';
import {TIMING} from './roof-timing';
import {add, alive, blendPose, crawlPose, crawlPrints, HERO, HERO_CHIMNEY, lerpV, mul, NB, NB_GRIP, norm, onRoof, roofN, roofY, sub, type Crawl} from './roof-creature';
import {gripReach} from '../engine/characters/Creature';
import {BBOX, BTABLE, bStairY, BST, HEARTH, makeWorld, type World} from './roof-world';

/**
 * 007 v2 (final production revision): new hook and opening (the hand on the eave,
 * intimate childhood memories, no aerial town), corrected traffic, a colder
 * desaturated grade with ground fog and smaller snow, the 'ancient' creature look.
 * v1 (the-man-on-the-roof.ts) is kept unchanged.
 *
 * LOSTPOLYGON 007: THE MAN ON THE ROOF — Christmas Day special (about 3 min).
 *
 * The 006 town (environment 'snowTown') with opt-in 007 additions: houses that
 * go dark one by one, the living-room curtains, the fire, the front door, a
 * tremor for the steps above; and through SnowTown's `extra` slot (roof-world):
 * the thing on the roof (a procedural, world-posed creature), the basement,
 * the last present, the dark town beyond.
 *
 *   S1 Childhood     — warm Christmas; then sundown: lights off, curtains, the fire.
 *   S2 Return        — twelve years later; the car; the door; "I haven't called you in months."
 *   S3 Christmas Eve — the street goes dark; the footsteps; the curtain.
 *   S4 Reveal        — across the street, on the neighbour's roof; dragged away; "You've grown."
 *   S5 Basement      — the boxes, the years, the coats.
 *   S6 Final present — the fire goes out; something comes down the chimney.
 *   S7 Replacement   — a rooftop; his hands; the dark town; the children still awake. Black.
 *
 * Written in EPISODE frames (30 fps) and sliced into shots; each shot is its own SceneSpec.
 */

const FPS = 30;
const fn = (s: number) => Math.round(s * FPS);
const DEG = Math.PI / 180;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a || 1));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- voices (episode seconds)

type Who = 'narr' | 'dad' | 'son' | 'santa';
const whoOf = (id: string): Who => (id[0] === 'n' ? 'narr' : id[0] === 'f' ? 'dad' : id[0] === 'p' ? 'son' : 'santa');
/** [clip, gap after the previous speech (s)] — natural pauses; the long ones are the story's breaths. */
const PLAN: [string, number][] = [
  ['h01', 2.4], ['n02', 1.0], ['n03', 0.6], ['n04', 0.45], ['n05', 0.5],
  ['n06', 2.9], ['n07', 0.45], ['n08', 0.5], ['f01', 0.4], ['p01', 0.35], ['f02', 0.35],
  ['n09', 1.7], ['n10', 1.0], ['n11', 0.5], ['n12', 2.5],
  ['n13', 0.9], ['n14', 0.5], ['n15', 1.8], ['f03', 0.3], ['n16', 0.6], ['n17', 0.9], ['s01', 1.1],
  ['n18', 2.1], ['p02', 0.5], ['f04', 0.45],
  ['n19', 1.1], ['n20', 0.4], ['n21', 0.45], ['n22', 0.45], ['n23', 0.5], ['f05', 0.5],
  ['n24', 1.3], ['n25', 0.5], ['n26', 0.45], ['n27', 0.3], ['n28', 0.6], ['f06', 0.3], ['s02', 1.1],
  ['n29', 1.7], ['n30', 0.9], ['n31', 0.6], ['n32', 0.7], ['n33', 1.0], ['n34', 0.85],
];
const VOICE: {id: string; at: number; who: Who}[] = [];
{
  let end = 0;
  for (const [id, gap] of PLAN) {
    const sp = TIMING[id].speech ?? [0, TIMING[id].duration];
    const at = Math.max(0, end + gap - sp[0]);
    VOICE.push({id, at, who: whoOf(id)});
    end = at + sp[1];
  }
}
const at = (id: string) => VOICE.find((v) => v.id === id)!.at;
const spEnd = (id: string) => at(id) + (TIMING[id].speech ?? [0, TIMING[id].duration])[1];
const ph0 = (id: string, i = 0) => fn(at(id) + TIMING[id].phrases![i].start);
const ph1 = (id: string, i = 0) => fn(at(id) + TIMING[id].phrases![i].end);
const AT = (id: string) => fn(at(id));
const END_OF = (id: string) => fn(spEnd(id));

const CAPTIONS: DialogueLine[] = VOICE.flatMap((v) => {
  const ph = TIMING[v.id].phrases!;
  return ph.map((p, i) => {
    const start = fn(v.at + p.start) - 1;
    const next = i + 1 < ph.length ? fn(v.at + ph[i + 1].start) - 2 : fn(v.at + p.end + 0.45);
    return {speaker: null, text: p.text, start, end: Math.max(Math.min(next, fn(v.at + p.end + 0.75)), start + fn(0.85))};
  });
});

/** The last word; then black. */
const CUT = END_OF('n34') + 4;
const END = CUT + fn(1.0);

// ---------------------------------------------------------------- story beats (episode frames)

// S1
const S1_TREE_OFF = ph0('n04', 0) + 30;
const S1_CURTAIN: [number, number] = [ph0('n04', 1) - 2, ph0('n04', 1) + 34];
const S1_STREET_OFF = ph0('n04', 0) + 6;
// S2
const S2 = AT('n06') - 10;
const DOOR_OPEN = AT('n08') + 8;
// S3
const S3 = END_OF('f02') + fn(1.7) - 24; // the realisation hold ends here
const DARK0 = AT('n09') - 18; // houses go dark one by one
const DARK = (i: number) => DARK0 + i * 9;
const STEP0 = AT('n10') - 10; // first heavy step above
const RISE = END_OF('n11') + 6; // he gets up
const WIN_AT = AT('n12') - 4; // he is at the window
const PULL: [number, number] = [AT('n12') + 4, AT('n12') + 30];
// S4
const GRIP: [number, number] = [ph0('n14', 0) + 20, ph0('n14', 1) + 6]; // reaches the chimney and rises
const LISTEN = END_OF('n14') + 2; // it stops; the head turns toward the window
const DRAG: [number, number] = [AT('n15') - 6, AT('n15') + 40];
const ABOVE = ph1('n16', 1) - 4; // the footsteps stop directly above
const BREATHE = END_OF('s01');
// S5
const BSM0 = AT('n19') - 12;
// S6
const FIRE_OUT = ph0('n24', 1) + 10;
const DROP = AT('n25') + 14;
const KNEEL = AT('n28') + 6;
const HANDS = AT('s02') - 8;
// S7
const ROOF0 = AT('n30') - 6;

// ---------------------------------------------------------------- places

const headingTo = (from: Vec2, to: Vec2) => (Math.atan2(-(to[0] - from[0]), -(to[1] - from[1])) * 180) / Math.PI;
const LW = SG.livingWindow;
const WINDOW_IN = -9.5 - 0.55;
const FIRE: Vec3 = [-4.4, 0.5, -12.0];
const CEIL = SG.hero.h1;
const COUCH_DAD: Vec2 = [-1.75, -13.72];
const COUCH_SON: Vec2 = [-0.68, -13.72];
const AT_WIN: Vec2 = [-1.9, -10.32];
const NB_ROOF_LOOK: Vec3 = [3.5, 8.4, 11.5];
const HERO_WIN_OUT: Vec3 = [LW.x, 1.5, -9.5];

// ---------------------------------------------------------------- the creature: crawl, grip, listen; the family's chimney

const crawlProgress = (f: number) => {
  // Starts already on the roof (it climbed up the back); slow, deliberate; one short stop to listen mid-roof.
  const v = 0.0145; // cycles per frame (about 2.3 s per cycle)
  const t0 = AT('n13') - 60;
  const stop0 = ph0('n13', 1) + 10, stop1 = stop0 + 34;
  if (f < t0) return 0;
  const a = Math.min(f, stop0) - t0;
  const b = Math.max(0, Math.min(f, GRIP[0]) - stop1);
  return (a + b) * v;
};
const CRAWL: Crawl = {
  roof: NB,
  x0: -1.4,
  z: 11.05,
  stride: 1.05,
  progress: crawlProgress,
  look: (f, chest) => {
    const stop0 = ph0('n13', 1) + 10;
    const listen = smooth(stop0, stop0 + 10, f) * (1 - smooth(stop0 + 26, stop0 + 40, f));
    const ahead: Vec3 = [chest[0] + 3, chest[1] + 0.5, chest[2] - 0.6];
    return {look: lerpV(ahead, [chest[0] + 0.4, chest[1] + 0.2, chest[2] - 4], listen), tilt: listen * 0.35};
  },
  t: (f) => f / FPS,
};
const GRIP_LOOK_A: Vec3 = [8, 9.2, 10.4]; // looking along the roof
const creatureNB = (f: number): CreaturePose => {
  const t = f / FPS;
  const crawlEnd = crawlPose(CRAWL, GRIP[0]);
  if (f < GRIP[0]) return crawlPose(CRAWL, f);
  // Reaching the chimney, it rises: hands to the stack one at a time, then the feet.
  const look = (() => {
    // Listening: still, then the head turns toward the family's window.
    const turn = smooth(LISTEN + 8, LISTEN + 40, f);
    return lerpV(GRIP_LOOK_A, HERO_WIN_OUT, turn);
  })();
  const tilt = 0.12 + 0.18 * smooth(LISTEN, LISTEN + 12, f) - 0.2 * smooth(LISTEN + 20, LISTEN + 40, f);
  const grip = alive(NB_GRIP(look, tilt), t, f > LISTEN ? 0.35 : 1);
  if (f < GRIP[1] + 20) return blendPose(crawlEnd, grip, smooth(GRIP[0], GRIP[1] + 20, f), ['handL', 'handR', 'footL', 'footR']);
  return grip;
};

/** Hunched over the family's chimney, its face down at the flue. */
const HERO_PERCH = (f: number): CreaturePose => {
  const t = f / FPS;
  const c = HERO_CHIMNEY;
  const n = roofN(HERO);
  const top = c.top;
  const p: CreaturePose = {
    pelvis: onRoof(HERO, -3.0, -12.9, 1.7),
    chest: [-4.35, 9.75, -12.15],
    fwd: norm([-0.6, -0.8, 0.1]),
    look: [(c.x0 + c.x1) / 2, top - 0.6, (c.z0 + c.z1) / 2],
    tilt: 0.25,
    handL: {p: [c.x1 + 0.004, top - 0.62, c.z1 - 0.25], dir: [0, 1, 0], n: [-1, 0, 0], joints: [0.05, 1.5, 0.35], spread: 0.3},
    handR: {p: [c.x1 + 0.004, top - 0.6, c.z0 + 0.25], dir: [0, 1, 0], n: [-1, 0, 0], joints: [0.05, 1.5, 0.35], spread: 0.3},
    footL: {p: onRoof(HERO, -2.3, -11.4, 0.004), dir: norm([-1, 0, 0.3]), up: n},
    footR: {p: [-2.2, 8.4 + 0.118, -14.0], dir: norm([-1, 0, -0.2]), up: [0, 1, 0]},
    elbowL: [0.3, -0.5, 1],
    elbowR: [0.3, -0.5, -1],
    kneeL: add(mul(n, 0.8), [-0.4, 0, 0.6]),
    kneeR: [-0.4, 0.8, -0.6],
    wind: 0.5,
  };
  return alive(p, t, 0.5);
};

/** S7: him, on the family's roof ridge, crouched over the dark town. */
const RIDGE_Y = 8.4 + 0.118;
const HIM_S = 0.62;
const himPose = (f: number, headTurn: number): CreaturePose => {
  const t = f / FPS;
  const n = roofN(HERO);
  const x = 0.6;
  const look: Vec3 = lerpV([x - 2, 6, 20], [x + 14, 4, 34], headTurn);
  const p: CreaturePose = {
    pelvis: [x, RIDGE_Y + 0.42, -14.2],
    chest: [x + 0.04, RIDGE_Y + 1.02, -13.78],
    fwd: norm([0, -0.35, 1]),
    look,
    tilt: 0.1 * headTurn,
    handL: {p: onRoof(HERO, x + 0.6, -12.95, 0.004), dir: norm([0.2, 0, 1]), n: mul(n, -1), curl: 0.3, spread: 0.5},
    handR: {p: onRoof(HERO, x - 0.55, -13.0, 0.004), dir: norm([-0.2, 0, 1]), n: mul(n, -1), curl: 0.3, spread: 0.5},
    footL: {p: onRoof(HERO, x + 0.45, -13.35, 0.004), dir: norm([0.1, 0, 1]), up: n},
    footR: {p: onRoof(HERO, x - 0.45, -13.4, 0.004), dir: norm([-0.1, 0, 1]), up: n},
    elbowL: [1, 0.2, -0.3],
    elbowR: [-1, 0.2, -0.3],
    kneeL: [0.35, 0.7, 1],
    kneeR: [-0.35, 0.7, 1],
    wind: 0.6,
  };
  return alive(p, t, 0.6);
};

// ---------------------------------------------------------------- first-person hands (S7)

const FP_EYE: Vec3 = [0.64, RIDGE_Y + 1.5, -13.72];
const FP_LOOK = (f: number): Vec3 => {
  const a = smooth(AT('n31') - 10, ph0('n31', 0) + 20, f); // hands up: look a little down at them
  const b = smooth(ph0('n31', 1) - 6, ph0('n31', 1) + 22, f); // look down at the coat
  return [FP_EYE[0] + 0.1 * a, FP_EYE[1] - 0.25 - 0.35 * a - 1.6 * b, FP_EYE[2] + 3 - 2.95 * b];
};
const fpPose = (f: number): CreaturePose => {
  const p = himPose(f, 0);
  const a = fpArms(f);
  if (!a) return p;
  const up = smooth(AT('n31') - 14, ph0('n31', 0) + 18, f) * (1 - smooth(ph0('n31', 1) - 4, ph0('n31', 1) + 18, f));
  const mix = (h0: CHand, h1: CHand): CHand => ({...h1, p: lerpV(h0.p, h1.p, up), dir: norm(lerpV(h0.dir, h1.dir, up)), n: norm(lerpV(h0.n, h1.n, up))});
  return {...p, handL: mix(p.handL, a.handL), handR: mix(p.handR, a.handR), elbowL: [1, -0.5, -0.2], elbowR: [-1, -0.5, -0.2]};
};
const fpArms = (f: number) => {
  const up = smooth(AT('n31') - 14, ph0('n31', 0) + 18, f) * (1 - smooth(ph0('n31', 1) - 4, ph0('n31', 1) + 18, f));
  if (up <= 0.001) return null;
  const t = f / FPS;
  const curl = 0.15 + 0.5 * Math.max(0, Math.sin(t * 1.4)) * smooth(ph0('n31', 0) + 10, ph0('n31', 0) + 40, f);
  const hand = (sd: -1 | 1): {elbow: Vec3; hand: CHand} => {
    const y = FP_EYE[1] - 1.15 + up * 0.85;
    const w: Vec3 = [FP_EYE[0] + sd * (0.32 - 0.06 * up), y, FP_EYE[2] + 0.55 + 0.1 * up];
    const turn = Math.sin(t * 0.8 + sd) * 0.25;
    return {
      elbow: [w[0] + sd * 0.25, w[1] - 0.45, w[2] - 0.25],
      hand: {p: w, dir: norm([sd * -0.15 + turn * 0.3, 1, 0.12]), n: norm([sd * 0.2, 0, -1]), curl, spread: 0.55 + 0.2 * Math.sin(t + sd)},
    };
  };
  const L = hand(1), R = hand(-1);
  return {elbowL: L.elbow, handL: L.hand, elbowR: R.elbow, handR: R.hand};
};

// ---------------------------------------------------------------- helpers

const speak = (id: string, gain = 0.65): CharacterAction => ({type: 'speak', start: AT(id), end: fn(at(id) + TIMING[id].duration), envelope: TIMING[id].envelope!, gain});
const fear = (start: number, end: number, k: number, blend = 14): CharacterAction => ({type: 'expression', start, end, fear: k, blend});
const smile = (start: number, end: number, amount = 0.6, blend = 14): CharacterAction => ({type: 'smile', start, end, amount, blend});
const look = (start: number, end: number, target: Vec3, blend = 10, maxYaw?: number): CharacterAction => ({type: 'lookAt', start, end, target, blend, ...(maxYaw ? {maxYaw} : {})});
const walk = (start: number, end: number, to: Vec2, extra: Partial<Extract<CharacterAction, {type: 'walk'}>> = {}): CharacterAction => ({type: 'walk', start, end, to, stride: 0.6, ease: 'easeInOut', ...extra});
const turn = (start: number, end: number, heading: number): CharacterAction => ({type: 'turn', start, end, heading, ease: 'easeInOut'});
const reach = (start: number, end: number, side: 'left' | 'right', target: Vec3, extra: Partial<Extract<CharacterAction, {type: 'reach'}>> = {}): CharacterAction => ({type: 'reach', start, end, side, target, blend: 10, ik: true, elbow: 0.4, ...extra});
const sit = (start: number, end: number): CharacterAction => ({type: 'sit', start, end, seatHeight: 0.44, transition: 20});
const rootOf = (inst: CharacterInstance, f: number) => evaluateRoot(inst, f);
/** A point on a character, in its own frame (x right, y up, z forward) at frame f. */
const onBody = (inst: () => CharacterInstance, f: number, local: Vec3): Vec3 => {
  const r = rootOf(inst(), f);
  const c = Math.cos(r.heading), s = Math.sin(r.heading);
  const ey = inst().space ? inst().space!(f).position[1] : (inst().elevation ?? 0);
  return [r.pos[0] + local[0] * c - local[2] * s, ey + local[1], r.pos[1] - local[0] * s - local[2] * c];
};

// ---------------------------------------------------------------- cast (episode frames)

// ---- S1 (twenty-four years ago)
const PEEK0 = END_OF('n05') + 6;
const S1_END = S2;
const DAD_Y: CharacterInstance = {
  id: 'dadY',
  character: 'roofDadYoung',
  position: [-2.0, -8.15],
  heading: 0,
  visible: [[0, S1_END]],
  actions: [
    // Outside: crouched at the bushes, stringing the lights.
    {type: 'crouch', start: -30, end: ph0('n02', 1) - 2, amount: 0.9, blend: 1},
    reach(-30, ph0('n02', 1) - 2, 'right', [-1.6, 0.48, -8.84], {blend: 1}),
    reach(-30, ph0('n02', 1) - 2, 'left', [-2.35, 0.5, -8.84], {blend: 1, tremble: 0.3}),
    look(-30, ph0('n02', 1), [-2.0, 0.5, -8.86], 1),
    smile(-30, AT('n03'), 0.5),
  ],
};
const BOY: CharacterInstance = {
  id: 'boy',
  character: 'roofBoy',
  position: [-0.75, -7.75],
  heading: 120,
  visible: [[0, S1_END]],
  actions: [
    look(-30, ph0('n02', 1), [-2.0, 0.5, -8.85], 1),
    smile(-30, AT('n03'), 0.8),
  ],
};
// Inside (from ph0 n02 1): the tree, presents; Christmas Eve; sundown.
const TREE_SPOT: Vec2 = [0.85, -11.05];
const DAD_IN: CharacterInstance = {
  id: 'dadIn',
  character: 'roofDadYoung',
  position: [0.35, -11.9],
  heading: headingTo([0.35, -11.9], [1.55, -10.6]),
  visible: [[ph0('n02', 1) - 4, S1_END]],
  actions: [
    // Sets a present under the tree.
    {type: 'crouch', start: ph0('n02', 1), end: AT('n03') - 30, amount: 0.75, blend: 14},
    reach(ph0('n02', 1) + 4, AT('n03') - 36, 'right', [1.0, 0.18, -10.95], {blend: 12}),
    look(ph0('n02', 1), AT('n03') - 20, [1.1, 0.4, -10.9], 10),
    smile(ph0('n02', 1), AT('n03'), 0.55),
    // Christmas Eve: to the window; he looks out at the last light.
    walk(AT('n03') - 26, AT('n03') + 34, [-1.25, -10.25]),
    turn(AT('n03') + 30, AT('n03') + 40, 180),
    look(AT('n03') + 30, AT('n04') - 4, [-1.25, 2.4, 0], 14),
    fear(AT('n03') + 20, S1_END, 0.25, 30),
    // The tree: unplugs it (reaches low behind it).
    walk(AT('n04') - 4, S1_TREE_OFF - 6, [1.0, -11.35]),
    turn(S1_TREE_OFF - 14, S1_TREE_OFF - 4, headingTo([1.0, -11.35], [1.55, -10.6])),
    {type: 'crouch', start: S1_TREE_OFF - 14, end: S1_TREE_OFF + 8, amount: 0.6, blend: 8},
    reach(S1_TREE_OFF - 12, S1_TREE_OFF + 4, 'right', [1.35, 0.25, -10.55], {blend: 6}),
    // The curtains: both hands, drawn together.
    walk(S1_TREE_OFF + 6, S1_CURTAIN[0] + 4, [-1.25, -9.95]),
    turn(S1_CURTAIN[0] - 6, S1_CURTAIN[0] + 4, 180),
    reach(S1_CURTAIN[0], S1_CURTAIN[1] + 4, 'left', [0, 0, 0], {blend: 6, follow: (f) => [curtainEdge(1, s1Curtain(f)) + 0.02, 1.5, -9.72]}),
    reach(S1_CURTAIN[0], S1_CURTAIN[1] + 4, 'right', [0, 0, 0], {blend: 6, follow: (f) => [curtainEdge(-1, s1Curtain(f)) - 0.02, 1.5, -9.72]}),
    // The fire: kneels, feeds it.
    walk(S1_CURTAIN[1] + 4, ph0('n04', 2) + 24, [-3.35, -12.05]),
    turn(ph0('n04', 2) + 18, ph0('n04', 2) + 28, 90),
    {type: 'crouch', start: ph0('n04', 2) + 24, end: AT('n05') - 6, amount: 0.85, blend: 10},
    reach(ph0('n04', 2) + 28, AT('n05') - 10, 'right', [-4.25, 0.32, -11.95], {blend: 8}),
    look(ph0('n04', 2) + 20, AT('n05'), FIRE, 10),
    // He gets up and checks the window: a finger's width between the curtains.
    look(AT('n05') - 2, AT('n05') + 20, [-3.0, CEIL, -12.5], 14),
    walk(AT('n05') - 2, PEEK0, [-1.0, -10.08], {stride: 0.62}),
    turn(PEEK0 - 10, PEEK0 + 2, 180),
    reach(PEEK0 - 6, S1_END + 10, 'left', [0, 0, 0], {blend: 6, follow: (f) => [curtainEdge(1, curtains(f, 1)) + 0.03, 1.55, -9.72]}),
    look(PEEK0, S1_END, [-0.7, 1.5, 0], 10),
    fear(PEEK0, S1_END, 0.6, 16),
  ],
};
const BOY_IN: CharacterInstance = {
  id: 'boyIn',
  character: 'roofBoy',
  position: TREE_SPOT,
  heading: headingTo(TREE_SPOT, [1.55, -10.6]),
  visible: [[ph0('n02', 1) - 4, S1_END]],
  actions: [
    reach(ph0('n02', 1), AT('n03') - 30, 'right', [1.25, 1.05, -10.75], {blend: 12, elbow: 0.3}),
    look(ph0('n02', 1), AT('n03') - 24, [1.4, 1.0, -10.7], 10),
    smile(ph0('n02', 1), AT('n03') - 10, 0.85),
    // On the couch for the evening, under a blanket; he watches his father.
    walk(AT('n03') - 20, AT('n03') + 30, [-0.7, -13.72]),
    turn(AT('n03') + 24, AT('n03') + 34, 180),
    sit(AT('n03') + 34, S1_END + 30),
    look(AT('n03') + 40, S1_TREE_OFF, [-1.25, 1.6, -9.8], 12),
    look(S1_TREE_OFF, ph0('n04', 2) + 10, [1.3, 1.0, -10.7], 12),
    look(ph0('n04', 2) + 10, AT('n05') + 10, [-3.4, 1.0, -12.0], 14),
    look(AT('n05') + 10, S1_END, [-1.0, 1.6, -10.1], 14),
    fear(AT('n05'), S1_END, 0.35, 30),
  ],
};
// The flashback: the boy at the front door, the present in the snow (f04).
const FB0 = ph0('f04', 1) - 8;
const FB1 = ph0('f04', 2) - 2;
const BOY_FB: CharacterInstance = {
  id: 'boyFb',
  character: 'roofBoy',
  position: [3.75, -9.2],
  heading: 180,
  visible: [[FB0 - 10, FB1 + 10]],
  actions: [
    {type: 'crouch', start: FB0 + 14, end: FB1 + 20, amount: 0.9, blend: 12},
    reach(FB0 + 18, FB1 + 20, 'right', [3.68, 0.42, -8.45], {blend: 10}),
    reach(FB0 + 18, FB1 + 20, 'left', [3.88, 0.42, -8.45], {blend: 10}),
    look(FB0 - 10, FB1 + 10, [3.78, 0.32, -8.4], 8),
  ],
  space: (f) => ({position: [0, 0, 0], rotation: [0, 0, 0], scale: 1}),
};

// ---- The hook: a hand on the eave. Only the fingers and a little sleeve show past the edge.
const EAVE_X = 1.15;
const EAVE_Z = HERO.eaveZ;
const HAND_END = AT('n02') - 4;
const handGrip = (f: number) => smooth(18, fn(3.2), f) * 0.75 + smooth(ph0('h01', 2) - 10, ph0('h01', 2) + 30, f) * 0.25;
const SLOPE_DIR = norm([0, -HERO.slope, 1]);
const eaveHand = (f: number): CHand => {
  // Palm over the lip of the eave, down the front of the fascia; the fingers close under it.
  const k = handGrip(f);
  const top = roofY(HERO, EAVE_Z);
  return {
    p: [EAVE_X, top + 0.05 + (1 - k) * 0.12, EAVE_Z + 0.045],
    dir: norm([0, -1, 0.12 * (1 - k)]),
    n: [0, 0, -1],
    joints: [0.05 + 0.25 * k, 0.2 + 0.95 * k, 0.15 + 0.45 * k],
    spread: 0.5 - 0.2 * k,
    twitch: [0, 1, 2, 3].map((i) => Math.max(0, Math.sin(f * 0.05 + i * 1.9) - 0.75) * 0.4) as [number, number, number, number],
  };
};
const HAND_POSE = (f: number): CreaturePose => {
  const n = roofN(HERO);
  const p: CreaturePose = {
    pelvis: onRoof(HERO, -0.5, -13.0, 0.45),
    chest: onRoof(HERO, 0.3, -11.55, 0.32),
    fwd: SLOPE_DIR,
    look: onRoof(HERO, 0.9, -9.6, 0.1),
    tilt: 0.1,
    handR: eaveHand(f),
    handL: {p: onRoof(HERO, -0.9, -10.7, 0.004), dir: SLOPE_DIR, n: mul(n, -1), curl: 0.3, spread: 0.4},
    footL: {p: onRoof(HERO, -1.4, -13.4, 0.004), dir: SLOPE_DIR, up: n},
    footR: {p: onRoof(HERO, 0.2, -13.6, 0.004), dir: SLOPE_DIR, up: n},
    elbowR: [0.7, 0.15, -0.6],
    elbowL: [-0.7, 0.15, -0.6],
    kneeL: [-0.5, 1, 0.3],
    kneeR: [0.5, 1, 0.3],
    wind: 0.3,
  };
  return p;
};

// ---- S2: the return. The car, the walk, the door.
const CAR_STOP_X = 3.1;
const CAR_Z = -2.45;
const CAR0 = S2;
const CAR_PARK = ph0('n06', 2) + 26;
const carX = (f: number) => {
  // Constant speed through town, easing to a stop at the curb by the house.
  const v = 0.3; // m per frame (~32 km/h)
  const brake = 40;
  const tStop = CAR_PARK;
  if (f >= tStop) return CAR_STOP_X;
  const dt = tStop - f;
  if (dt < brake) return CAR_STOP_X - (v * dt * dt) / (2 * brake);
  return CAR_STOP_X - (v * brake) / 2 - v * (dt - brake);
};
/** The car keeps its lane (clear of the parked cars at the kerbs) and pulls in only for the last stretch. */
const LANE_Z = -0.35;
const PULL_IN = 66;
const carZ = (f: number) => lerp(LANE_Z, CAR_Z, smooth(CAR_PARK - PULL_IN, CAR_PARK - 6, f));
const carRot = (f: number) => {
  const dx = carX(f + 1) - carX(f - 1), dz = carZ(f + 1) - carZ(f - 1);
  return dx < 1e-4 ? 0 : Math.atan2(-dz, dx);
};
const OUT_OF_CAR = CAR_PARK + 24;
const SON_PORCH: Vec2 = [3.75, -8.75];
const SON_ARR: CharacterInstance = {
  id: 'sonArr',
  character: 'roofMan',
  position: [CAR_STOP_X + 0.4, -3.55],
  heading: 180,
  visible: [[OUT_OF_CAR - 4, S3]],
  actions: [
    turn(OUT_OF_CAR - 4, OUT_OF_CAR + 6, 0),
    walk(OUT_OF_CAR + 4, OUT_OF_CAR + 22, [3.75, -4.6], {stride: 0.62}),
    walk(OUT_OF_CAR + 22, AT('n08') - 6, SON_PORCH, {stride: 0.62}),
    look(OUT_OF_CAR + 4, AT('n08'), [3.75, 2.0, -9.5], 14),
    look(AT('n08'), END_OF('f02') + 10, [3.75, 1.62, -9.85], 8),
    speak('p01'),
    fear(END_OF('f01'), S3, 0.25, 20),
    // The realisation: he slowly looks up toward the roofline.
    fear(END_OF('f02'), S3, 0.6, 24),
    look(END_OF('f02') + 10, S3, [2.5, 8.6, -12.5], 30),
  ],
  // The porch is a step up (the snow-covered stoop is 0.3 m).
  space: (f) => {
    const z = evaluateRoot(SON_ARR, f).pos[1];
    return {position: [0, 0.3 * smooth(-8.0, -8.45, z), 0], rotation: [0, 0, 0], scale: 1};
  },
};
const DAD_DOOR: CharacterInstance = {
  id: 'dadDoor',
  character: 'roofDad',
  position: [3.72, -9.85],
  heading: 180,
  visible: [[DOOR_OPEN - 6, S3]],
  actions: [
    fear(DOOR_OPEN, S3, 0.75, 10),
    look(DOOR_OPEN, S3, [3.75, 1.85, -8.75], 8),
    {type: 'flinch', start: DOOR_OPEN + 2, end: DOOR_OPEN + 20, strength: 0.4},
    reach(DOOR_OPEN, S3, 'left', [3.27, 1.15, -9.62], {blend: 8}),
    speak('f01'),
    speak('f02'),
  ],
};

// ---- S3/S4/S6: the living room, Christmas Eve.
const sonIn = (): CharacterInstance => SON_LR;
const dadIn = (): CharacterInstance => DAD_LR;
const SON_LR: CharacterInstance = {
  id: 'sonLR',
  character: 'roofManIn',
  position: COUCH_SON,
  heading: 180,
  visible: [[S3, BSM0]],
  actions: [
    sit(S3 - 30, RISE + 8),
    look(S3, STEP0, [-4.2, 0.6, -12.0], 16),
    {type: 'flinch', start: STEP0, end: STEP0 + 16, strength: 0.5},
    look(STEP0 + 2, ph0('n11', 1) + 10, [-0.6, CEIL, -12.4], 10),
    look(ph0('n11', 1) + 10, RISE, [-1.25, 1.4, -9.5], 14),
    fear(STEP0, BSM0, 0.55, 20),
    // To the window, slowly.
    walk(RISE + 10, WIN_AT, AT_WIN, {stride: 0.5}),
    look(RISE + 10, DRAG[0] + 6, [-1.3, 1.55, -9.4], 12),
    // He pulls the left curtain back with his right hand.
    reach(PULL[0] - 8, DRAG[0] + 4, 'right', [0, 0, 0], {blend: 8, follow: (f) => [curtainEdge(-1, curtainL(f)) - 0.04, 1.5, -9.74]}),
    look(PULL[1] - 6, DRAG[0] + 4, NB_ROOF_LOOK, 10),
    fear(PULL[1], BSM0, 0.95, 16),
    {type: 'flinch', start: LISTEN + 30, end: LISTEN + 46, strength: 0.6},
    // Dragged back from the window.
    walk(DRAG[0] + 6, DRAG[1], [-1.35, -11.85], {backward: true, stride: 0.45}),
    turn(DRAG[1] - 6, DRAG[1] + 10, headingTo([-1.35, -11.85], [-1.6, -12.5])),
    look(DRAG[0] + 6, AT('f03'), [-1.3, 1.5, -9.4], 8),
    look(AT('f03'), AT('n16'), [-1.6, 1.62, -12.25], 8),
    look(AT('n16') + 4, AT('n17'), [-1.2, CEIL, -12.2], 14),
    look(AT('n17'), BREATHE + 30, FIRE, 10),
    look(BREATHE + 30, BSM0, [-1.6, 1.4, -12.3], 12),
    speak('p02'),
  ],
};
const DAD_LR: CharacterInstance = {
  id: 'dadLR',
  character: 'roofDad',
  position: COUCH_DAD,
  heading: 180,
  visible: [[S3, BSM0]],
  actions: [
    sit(S3 - 30, DRAG[0] - 34),
    look(S3, STEP0, FIRE, 16),
    fear(S3, BSM0, 0.7, 20),
    {type: 'flinch', start: STEP0 - 1, end: STEP0 + 14, strength: 0.35},
    look(STEP0 + 2, RISE + 10, [-1.6, CEIL, -12.6], 10),
    look(RISE + 10, DRAG[0] - 20, [-1.9, 1.5, -10.3], 12),
    // He sees it on his son's face; gets up; drags him from the window.
    walk(DRAG[0] - 30, DRAG[0] + 4, [-1.62, -10.98], {stride: 0.55}),
    reach(DRAG[0] - 2, AT('f03') - 4, 'right', [0, 0, 0], {blend: 6, follow: (f) => onBody(sonIn, f, [0.2, 1.42, 0.05])}),
    reach(DRAG[0] + 2, AT('f03') - 4, 'left', [0, 0, 0], {blend: 6, follow: (f) => onBody(sonIn, f, [-0.12, 1.12, 0.02])}),
    walk(DRAG[0] + 6, DRAG[1], [-1.6, -12.5], {backward: true, stride: 0.45}),
    turn(DRAG[1] - 4, DRAG[1] + 8, headingTo([-1.6, -12.5], [-1.35, -11.85])),
    // Whispering, both hands on his shoulders.
    reach(AT('f03') - 4, END_OF('f03') + 14, 'right', [0, 0, 0], {blend: 8, follow: (f) => onBody(sonIn, f, [0.2, 1.42, -0.02])}),
    reach(AT('f03') - 4, END_OF('f03') + 14, 'left', [0, 0, 0], {blend: 8, follow: (f) => onBody(sonIn, f, [-0.2, 1.42, -0.02])}),
    look(DRAG[1], AT('n16'), [-1.35, 1.62, -11.85], 8),
    speak('f03', 0.35),
    look(AT('n16') + 2, AT('n17'), [-1.4, CEIL, -12.0], 12),
    look(AT('n17'), END_OF('s01') + 20, FIRE, 10),
    // He cries: head down, a hand to his face.
    look(END_OF('s01') + 20, AT('p02') + 10, [-1.6, 0.2, -12.0], 20),
    reach(AT('n18') - 10, AT('p02') + 6, 'left', [-0.04, 1.56, 0.16], {local: true, blend: 14}),
    {type: 'expression', start: AT('n18') - 10, end: BSM0, fear: 1, blend: 16},
    look(AT('p02') + 10, BSM0, [-1.35, 1.62, -11.85], 10),
    speak('f04', 0.55),
  ],
};
// S6: they have come up from the basement; before the hearth.
const S6_IN = AT('n24') - 14;
const DAD_F: CharacterInstance = {
  id: 'dadF',
  character: 'roofDad',
  position: [-2.6, -11.3],
  heading: headingTo([-2.6, -11.3], [-3.05, -12.0]),
  visible: [[S6_IN, END]],
  actions: [
    walk(S6_IN, KNEEL - 4, [-3.0, -12.0], {stride: 0.45}),
    turn(KNEEL - 14, KNEEL, 90),
    look(S6_IN, AT('f06') - 8, [HEARTH.x, 0.15, HEARTH.z], 12),
    look(AT('f06') - 8, END, [-4.45, 1.5, -12.0], 14),
    {type: 'crouch', start: KNEEL, end: END + 40, amount: 1, blend: 12},
    {type: 'flinch', start: KNEEL + 8, end: KNEEL + 24, strength: 0.5},
    reach(AT('f06') - 6, END + 30, 'right', [-3.7, 0.75, -11.9], {blend: 16, tremble: 0.6}),
    speak('f06', 0.6),
    {type: 'expression', start: S6_IN, end: END, fear: 1, blend: 10},
  ],
};
const SON_F: CharacterInstance = {
  id: 'sonF',
  character: 'roofManIn',
  position: [-1.7, -10.9],
  heading: headingTo([-1.7, -10.9], [HEARTH.x, HEARTH.z]),
  visible: [[S6_IN, END]],
  actions: [
    walk(S6_IN + 6, KNEEL + 10, [-2.25, -11.2], {stride: 0.45}),
    turn(KNEEL, KNEEL + 14, headingTo([-2.25, -11.2], [HEARTH.x, HEARTH.z])),
    look(S6_IN, END, [HEARTH.x, 0.2, HEARTH.z], 12),
    fear(S6_IN, END, 0.85, 10),
  ],
};

// ---- S5: the basement.
const B_TOP: Vec2 = [1.97, -11.3];
const B_FOOT: Vec2 = [1.97, -14.75];
const stairSpace = (inst: () => CharacterInstance) => (f: number) => {
  const r = evaluateRoot(inst(), f).pos;
  const onStair = r[0] > BST.x0 - 0.1 && r[0] < BST.x1 + 0.1 ? bStairY(r[1]) : -2.5;
  return {position: [0, onStair, 0] as Vec3, rotation: [0, 0, 0] as Vec3, scale: 1};
};
const B_DAD_SPOT: Vec2 = [-1.0, -14.12];
const B_SON_SPOT: Vec2 = [0.15, -13.85];
const OPEN1: [number, number] = [AT('n21') - 6, AT('n21') + 18];
const LIFT1: [number, number] = [ph0('n21', 1) - 4, ph0('n21', 1) + 26];
const OPEN2: [number, number] = [AT('n22') - 4, AT('n22') + 16];
const LIFT2: [number, number] = [ph0('n22', 1) - 10, ph0('n22', 1) + 16];
const COAT1_REST: Vec3 = [-1.62, BTABLE.top + 0.01, -14.7];
const coatHeld = (f: number, which: 0 | 1): {pos: Vec3; rot: Vec3} | null => {
  const b = BBOX[which];
  const [l0, l1] = which ? LIFT2 : LIFT1;
  const inBox: Vec3 = [b.x, BTABLE.top + b.h + 0.02, b.z];
  const up: Vec3 = [which ? -0.75 : -1.05, BTABLE.top + 0.95, -14.5];
  if (f < l0) return which === 1 && f < OPEN2[1] ? null : {pos: inBox, rot: [0, 0, 0]};
  if (which === 1 && f > AT('n23') + 16) {
    const k = smooth(AT('n23') + 16, AT('n23') + 36, f);
    return {pos: lerpV(up, [-0.3, BTABLE.top + 0.06, -14.72], k), rot: [-1.45 * k, -0.25 * k, 0]};
  }
  if (which === 0 && f > LIFT2[0] - 12) {
    // He lays the first coat on the table.
    const k = smooth(LIFT2[0] - 12, LIFT2[0] + 6, f);
    return {pos: lerpV(up, [COAT1_REST[0], COAT1_REST[1] + 0.05, COAT1_REST[2]], k), rot: [-1.45 * k, 0.2 * k, 0]};
  }
  const k = smooth(l0, l1, f);
  return {pos: lerpV(inBox, up, k), rot: [0, 0, 0]};
};
const DAD_B: CharacterInstance = {
  id: 'dadB',
  character: 'roofDad',
  position: B_TOP,
  heading: 180,
  visible: [[BSM0, FIRE_OUT - 40]],
  actions: [
    turn(BSM0 - 10, BSM0, 180),
    walk(BSM0, AT('n20') + 10, B_FOOT, {stride: 0.4, ease: 'linear'}),
    walk(AT('n20') + 10, AT('n21') - 10, B_DAD_SPOT, {stride: 0.5}),
    turn(AT('n21') - 16, AT('n21') - 6, 0),
    look(BSM0, AT('n21') - 10, [1.97, -2.4, -16], 14),
    look(AT('n21') - 10, LIFT1[0], [BBOX[0].x, BTABLE.top + 0.3, BBOX[0].z], 8),
    // Opens 2002: both hands to the flaps.
    reach(OPEN1[0], OPEN1[1], 'left', [BBOX[0].x - 0.12, BTABLE.top + 0.32, BBOX[0].z + 0.15], {blend: 6}),
    reach(OPEN1[0], OPEN1[1], 'right', [BBOX[0].x + 0.12, BTABLE.top + 0.32, BBOX[0].z + 0.15], {blend: 6}),
    // Lifts the child's coat out by the shoulders.
    reach(LIFT1[0] - 4, LIFT2[0] + 4, 'left', [0, 0, 0], {blend: 6, follow: (f) => add(coatHeld(f, 0)!.pos, [-0.08, 0.0, 0.03])}),
    reach(LIFT1[0] - 4, LIFT2[0] + 4, 'right', [0, 0, 0], {blend: 6, follow: (f) => add(coatHeld(f, 0)!.pos, [0.08, 0.0, 0.03])}),
    look(LIFT1[0], OPEN2[0], [-1.05, BTABLE.top + 0.75, -14.5], 8),
    // Then the next.
    reach(OPEN2[0] + 6, OPEN2[1] + 4, 'right', [BBOX[1].x, BTABLE.top + 0.34, BBOX[1].z + 0.15], {blend: 6}),
    reach(LIFT2[0], AT('n23') + 34, 'left', [0, 0, 0], {blend: 6, follow: (f) => add(coatHeld(f, 1)!.pos, [-0.09, 0.0, 0.03])}),
    reach(LIFT2[0], AT('n23') + 34, 'right', [0, 0, 0], {blend: 6, follow: (f) => add(coatHeld(f, 1)!.pos, [0.09, 0.0, 0.03])}),
    look(OPEN2[0], AT('n23'), [-0.75, BTABLE.top + 0.75, -14.5], 8),
    // The coats on the wall; then his son.
    turn(AT('n23') + 20, AT('n23') + 40, 60),
    look(AT('n23') + 10, AT('f05') - 6, [-4.2, -1.2, -15.0], 14),
    turn(AT('f05') - 14, AT('f05') + 8, headingTo(B_DAD_SPOT, B_SON_SPOT)),
    look(AT('f05') - 6, FIRE_OUT, [0.15, -0.9, -13.85], 12),
    {type: 'expression', start: AT('n19'), end: FIRE_OUT, fear: 0.9, blend: 20},
    speak('f05', 0.5),
  ],
};
DAD_B.space = stairSpace(() => DAD_B);
const SON_B: CharacterInstance = {
  id: 'sonB',
  character: 'roofManIn',
  position: [1.97, -10.6],
  heading: 180,
  visible: [[BSM0, FIRE_OUT - 40]],
  actions: [
    walk(BSM0 + 20, AT('n20') + 34, B_FOOT, {stride: 0.4, ease: 'linear'}),
    walk(AT('n20') + 34, AT('n21') + 6, B_SON_SPOT, {stride: 0.5}),
    turn(AT('n21'), AT('n21') + 14, -20),
    look(BSM0 + 20, AT('n20') + 34, [-1.0, -1.6, -17.6], 14),
    look(AT('n20') + 34, AT('n23'), [-1.1, BTABLE.top + 0.5, -14.6], 10),
    look(AT('n23'), AT('f05'), [-4.2, -1.1, -15.5], 14),
    look(AT('f05'), FIRE_OUT, [-1.0, -0.85, -14.12], 12),
    fear(BSM0, FIRE_OUT, 0.8, 20),
  ],
};
SON_B.space = stairSpace(() => SON_B);

// ---------------------------------------------------------------- world controls (episode frames)

/** Curtain inner-edge x for a side at an `open` value (SnowTown Curtain geometry). */
const curtainEdge = (side: -1 | 1, open: number) => {
  const x = side < 0 ? LW.x - LW.w / 2 - 0.1 : LW.x + LW.w / 2 + 0.1;
  return x - side * (0.12 + (1 - open) * 0.62);
};
const CLOSED = -1.06;
const s1Curtain = (f: number) => lerp(0.3, CLOSED, smooth(S1_CURTAIN[0] + 4, S1_CURTAIN[1], f));
const curtainL = (f: number) => {
  if (f < S2) return s1Curtain(f);
  if (f < S3) return 1;
  const open = smooth(PULL[0], PULL[1], f) * 1.05;
  const close = smooth(DRAG[0] + 10, DRAG[0] + 30, f);
  return lerp(lerp(CLOSED, 0.55, open), CLOSED, close);
};
const curtains = (f: number, side: -1 | 1): number =>
  f >= S3 && side > 0 ? CLOSED : side < 0 ? curtainL(f) : f < S2 ? (f >= PEEK0 - 6 ? lerp(CLOSED, -0.72, smooth(PEEK0 - 6, PEEK0 + 10, f)) : s1Curtain(f)) : f < S3 ? 1 : CLOSED;

/** House index → the frame its lights go out (S3: one by one along the street). */
const DARK_ORDER = [5, 6, 7, 8, 9, 10, 4, 3, 2, 1, 0];
const lightsOn = (f: number, id: number) => {
  if (f < HAND_END) return id === 200 ? 0.35 : 0;
  if (f < S2) {
    // Childhood: everything on; at sundown the street (and then the tree) go dark.
    if (id === 101) return f < S1_TREE_OFF ? 1 : 0;
    if (id === 100) return f < S1_TREE_OFF + 4 ? 1 : 0;
    if (id === 200) return lerp(1, 0.55, smooth(S1_STREET_OFF, S1_STREET_OFF + 60, f));
    return f < S1_STREET_OFF + ((id * 7) % 11) * 4 ? 1 : 0;
  }
  if (f < S3) return 1;
  if (id === 100 || id === 101) return 0;
  if (id === 200) return lerp(1, 0.3, smooth(DARK(4), DARK(11), f));
  const k = DARK_ORDER.indexOf(id);
  return f < DARK(k < 0 ? 0 : k) ? 1 : 0;
};
const fire = (f: number) => (f < FIRE_OUT ? 1 : 1 - smooth(FIRE_OUT, FIRE_OUT + 14, f));
const frontDoor = (f: number) => {
  if (f >= FB0 - 20 && f < FB1 + 20) return 0.85;
  if (f >= S2 && f < S3) return smooth(DOOR_OPEN, DOOR_OPEN + 16, f) * 0.95;
  return 0;
};

// Heavy steps on the roof: slow, uneven, crossing toward the chimney. Each one shakes the room.
const STEPS: number[] = (() => {
  const out: number[] = [];
  let t = STEP0;
  const gaps = [26, 31, 24, 35, 28, 30, 25];
  let i = 0;
  while (t < RISE + 40) {
    out.push(t);
    t += gaps[i++ % gaps.length];
  }
  // n16: crossing to directly above (closer, heavier), then nothing.
  let u = AT('n16') - 30;
  i = 0;
  while (u < ABOVE) {
    out.push(u);
    u += [22, 26, 20, 24][i++ % 4];
  }
  return out;
})();
const quake = (f: number) => {
  let q = 0;
  for (const s of STEPS) if (f >= s && f < s + 22) q = Math.max(q, Math.exp(-(f - s) / 6));
  return q;
};
const snow = (f: number) => (f < HAND_END ? 0.45 : f < S2 ? 0.9 : f < S3 ? 1.1 : f < ROOF0 ? 0.8 : 1.0);

// ---------------------------------------------------------------- lights

const L = {
  moon: (k = 0.9): LightSpec => ({id: 'moon', position: [-20, 60, 30], color: '#a4acbc', intensity: k, range: 200}),
  fire: (k = 1.4, out = false): LightSpec => ({id: 'fire', position: [-4.0, 0.6, -12], color: '#ff8a3a', intensity: k, range: 5.5, flicker: 'candle', ...(out ? {keys: [[-1e5, 1], [FIRE_OUT, 1], [FIRE_OUT + 14, 0], [1e5, 0]] as [number, number][]} : {})}),
  lamp: (k = 1.0): LightSpec => ({id: 'lamp', position: [0.4, 1.2, -13.9], color: '#ffc890', intensity: k, range: 5}),
  tree: (k = 0.8): LightSpec => ({id: 'tree', position: [1.4, 1.3, -10.9], color: '#ffb080', intensity: k, range: 3.8, keys: [[-1e5, 1], [S1_TREE_OFF, 1], [S1_TREE_OFF + 1, 0], [1e5, 0]]}),
  ceil: (k = 0.6): LightSpec => ({id: 'ceil', position: [-1.2, 2.5, -12], color: '#ffd8b0', intensity: k, range: 5}),
  /** Cold moonlight through the curtain gap / window. */
  winMoon: (k = 0.6): LightSpec => ({id: 'winMoon', position: [-1.25, 1.8, -8.6], color: '#98a2b4', intensity: k, range: 5}),
  lampPost: (p: Vec3, k = 1.0, dim = false): LightSpec => ({id: `lp${p[0]}`, position: p, color: '#ffcf80', intensity: k, range: 12, ...(dim ? {keys: [[-1e5, 1], [DARK(4), 1], [DARK(11), 0.3], [1e5, 0.3]] as [number, number][]} : {})}),
  window: (p: Vec3, k = 0.8, c = '#ffc890', off?: number): LightSpec => ({id: `w${p[0]}_${p[2]}`, position: p, color: c, intensity: k, range: 7, ...(off !== undefined ? {keys: [[-1e5, 1], [off, 1], [off + 1, 0], [1e5, 0]] as [number, number][]} : {})}),
  porch: (k = 0.9): LightSpec => ({id: 'porch', position: [4.55, 2.0, -8.9], color: '#ffd890', intensity: k, range: 5}),
  hall: (k = 0.8): LightSpec => ({id: 'hall', position: [3.9, 2.3, -11.2], color: '#ffd8a0', intensity: k, range: 5.5}),
  head: (p: Vec3, k = 1.2): LightSpec => ({id: 'head', position: p, color: '#fff0d0', intensity: k, range: 14}),
  carHead: (): LightSpec => ({
    id: 'carHead',
    position: [0, 0.9, CAR_Z],
    color: '#fff0d0',
    intensity: 1.3,
    range: 11,
    path: Array.from({length: 40}, (_, i) => {
      const f = CAR0 + i * 8;
      return [f, carX(f) + 4.2, 0.9, carZ(f)] as [number, number, number, number];
    }),
  }),
  bulb: (k = 1.1): LightSpec => ({id: 'bulb', position: [BTABLE.x, -0.65, BTABLE.z + 0.1], color: '#ffd8a0', intensity: k, range: 7}),
  stairTop: (k = 0.5): LightSpec => ({id: 'stairTop', position: [1.97, 0.6, -11.6], color: '#c8b8a0', intensity: k, range: 4.5}),
  bWindow: (k = 0.35): LightSpec => ({id: 'bwin', position: [-2.6, -0.6, -11.2], color: '#7a90b8', intensity: k, range: 4}),
  hearthCold: (k = 0.45): LightSpec => ({id: 'hcold', position: [-3.4, 1.2, -11.0], color: '#6a7ca8', intensity: k, range: 4.5}),
  fill: (p: Vec3, k = 0.3, c = '#8a9ac0'): LightSpec => ({id: `fill${p[0]}`, position: p, color: c, intensity: k, range: 6}),
};

// ---------------------------------------------------------------- shots

type Kind = 'ext' | 'int' | 'intDark' | 'bsm' | 'roof' | 'black';
type Show = 'town' | 'interior' | 'sky' | 'snow';
interface Seg {
  id: string;
  a: number;
  b: number;
  kind: Kind;
  shots?: CameraShot[];
  /** Per-frame camera (episode frame → key). */
  camAt?: (f: number) => CameraKey;
  cast: CharacterInstance[];
  lights: LightSpec[];
  world?: Partial<World>;
  show?: Show[];
  far?: number;
  handheld?: number;
  exposure?: number;
  /** Ground fog: drifting low sheets in this volume. */
  fogV?: [Vec3, Vec3];
  sat?: number;
}
const cam = (position: Vec3, lookAt: Vec3, fov: number, extra: Partial<CameraKey> = {}): CameraKey => ({position, lookAt, fov, ...extra});
const fix = (c: CameraKey): CameraShot => ({type: 'fixed', start: 0, end: 1, ...c});
const mv = (from: CameraKey, to: CameraKey, ease: 'linear' | 'easeOut' | 'easeInOut' | 'easeIn' = 'easeInOut'): CameraShot => ({type: 'move', start: 0, end: 1, from, to, ease});

const MOOD: Record<Exclude<Kind, 'black'>, {ambient: string; fog: {color: string; near: number; far: number}; exposure: number; show: Show[]}> = {
  ext: {ambient: '#4c525e', fog: {color: '#15181f', near: 18, far: 110}, exposure: 1.32, show: ['town', 'interior', 'sky', 'snow']},
  int: {ambient: '#463e40', fog: {color: '#15181f', near: 30, far: 150}, exposure: 1.25, show: ['town', 'interior', 'sky', 'snow']},
  intDark: {ambient: '#2e2c34', fog: {color: '#12141a', near: 30, far: 150}, exposure: 1.35, show: ['town', 'interior', 'sky', 'snow']},
  bsm: {ambient: '#2e2a2a', fog: {color: '#0e0c0c', near: 6, far: 22}, exposure: 1.35, show: ['interior']},
  roof: {ambient: '#465060', fog: {color: '#14171e', near: 24, far: 120}, exposure: 1.32, show: ['town', 'interior', 'sky', 'snow']},
};

/** The v2 grade: desaturated winter, faded crimson; warm interiors keep a little more colour. */
const GRADE: Record<Exclude<Kind, 'black'>, {saturation: number; tint: string}> = {
  ext: {saturation: 0.58, tint: '#f2eeee'},
  int: {saturation: 0.8, tint: '#fff6ee'},
  intDark: {saturation: 0.66, tint: '#f4eeee'},
  bsm: {saturation: 0.72, tint: '#fff4ec'},
  roof: {saturation: 0.55, tint: '#f0eef0'},
};

const WORLD_BASE: Omit<World, 'o'> = {
  creature: undefined,
  ancient: true,
};

const segWorld = (s: Seg) => makeWorld({...WORLD_BASE, ...s.world, o: s.a});

const shiftInst = (c: CharacterInstance, o: number): CharacterInstance => ({
  ...c,
  actions: c.actions.map((a) => {
    const b = {...a, start: a.start - o, end: a.end - o};
    if (b.type === 'reach' && b.follow) {
      const g = b.follow;
      return {...b, follow: (f: number) => g(f + o)};
    }
    return b;
  }),
  visible: c.visible?.map(([a, b]) => [a - o, b - o] as [number, number]),
  space: c.space ? (f: number) => c.space!(f + o) : undefined,
});

const withNear = (c: CameraShot, near: number): CameraShot => {
  if (c.type === 'fixed') return {...c, near: c.near ?? near};
  if (c.type === 'move') return {...c, from: {...c.from, near: c.from.near ?? near}, to: {...c.to, near: c.to.near ?? near}};
  return {...c, near: c.near ?? near};
};

const seg = (s: Seg): SceneSpec => {
  const o = s.a;
  const n = s.b - s.a;
  const m = s.kind === 'black' ? MOOD.int : MOOD[s.kind];
  const w = <T,>(g: (f: number) => T) => (f: number) => g(f + o);
  const shots: CameraShot[] =
    s.kind === 'black'
      ? [{type: 'fixed', start: 0, end: n, position: [0, -50, 0], lookAt: [0, -60, 0], fov: 50}]
      : s.camAt
        ? Array.from({length: n}, (_, i) => ({type: 'fixed', start: i, end: i + 1, ...s.camAt!(i + o), near: s.camAt!(i + o).near ?? 0.05}) as CameraShot)
        : s.shots!.map((c) => withNear({...c, start: 0, end: n} as CameraShot, 0.05));
  return {
    id: `MR2-${s.id}`,
    title: `The Man on the Roof — ${s.id}`,
    live: true,
    fps: FPS,
    durationInFrames: n,
    width: 1080,
    height: 1920,
    environment: {
      type: 'snowTown',
      params:
        s.kind === 'black'
          ? {show: []}
          : {
              show: s.show ?? m.show,
              snow: w(snow),
              snowTime: (f: number) => (f + o) / FPS,
              snowSize: 0.48,
              quietSky: true,
              snowNear: 2.4,
              lightsOn: (f: number, id: number) => lightsOn(f + o, id),
              livingCurtains: (f: number, side: -1 | 1) => curtains(f + o, side),
              fire: w(fire),
              frontDoor: w(frontDoor),
              quake: w(quake),
              curtains: () => 1,
              extra: segWorld(s),
            },
      ambient: s.kind === 'black' ? '#000000' : m.ambient,
      ambientIntensity: 1,
      fog: (s.fogV ? {...m.fog, sheets: 9, volume: s.fogV, sheetOpacity: 0.2, drift: [0.12, 0.05]} : {...m.fog, sheets: 0}) as never,
      background: '#0b0d12',
      lights: s.kind === 'black' ? [] : s.lights.slice(0, 6),
    },
    characters: s.kind === 'black' ? [] : s.cast.map((c) => shiftInst(c, o)),
    camera: {far: s.far ?? 160, handheld: s.handheld ?? 0, shots},
    dialogue: s.kind === 'black' ? [] : CAPTIONS.map((c) => ({...c, start: c.start - s.a, end: c.end - s.a})).filter((c) => c.end > 0 && c.start < n),
    look: {pixelation: 4, vertexSnap: 1.0, affine: 0.4, fadeIn: 0, fadeOut: 0, captions: 'pixel', exposure: s.exposure ?? m.exposure, ...(s.kind === 'black' ? {cutToBlack: 0} : {saturation: s.sat ?? GRADE[s.kind].saturation, tint: GRADE[s.kind].tint})},
  };
};

// ---------------------------------------------------------------- light sets

const S1_EXT = () => [L.moon(0.85), L.lampPost([2, 4.6, 4.6], 1.0), L.window([LW.x, 1.6, -8.6], 0.9), L.porch(0.9), L.lampPost([-12, 4.6, 4.6], 0.9)];
const S1_INT = () => [L.fire(1.4), L.lamp(1.0), L.tree(0.85), L.ceil(0.55), L.moon(0.6)];
const S1_INT_EVE = () => [L.fire(1.5), {...L.lamp(0.8), keys: [[-1e5, 1], [S1_TREE_OFF + 4, 1], [S1_TREE_OFF + 5, 0], [1e5, 0]] as [number, number][]}, L.tree(0.85), L.ceil(0.25), L.winMoon(0.45), L.fill([0.5, 1.6, -12.5], 0.18)];
const S2_EXT = () => [L.moon(0.9), L.lampPost([2, 4.6, 4.6], 1.0), L.lampPost([-12, 4.6, 4.6], 1.0), L.porch(1.0), L.window([LW.x, 1.6, -8.6], 0.8), L.carHead()];
const S3_EXT = () => [L.moon(0.95), L.lampPost([2, 4.6, 4.6], 1.0, true), L.lampPost([10, 4.6, 5.6], 0.9, true), L.lampPost([-12, 4.6, 4.6], 0.9, true), L.window([4, 1.6, 8.6], 0.7, '#ffc890', DARK(DARK_ORDER.indexOf(7))), L.window([-10, 1.6, 8.6], 0.7, '#ffc890', DARK(DARK_ORDER.indexOf(6)))];
const NIGHT_INT = (fireK = 1.4, out = false) => [L.fire(fireK, out), L.winMoon(0.35), L.fill([0.5, 1.8, -12.0], 0.22), L.hearthCold(out ? 0.5 : 0.15), L.moon(0.5)];
const REVEAL_EXT = (extra: LightSpec[] = []) => [L.moon(0.85), L.lampPost([10, 4.6, 5.6], 0.35), ({id: 'rim', position: [6.5, 13.5, 15.5], color: '#b4bccc', intensity: 1.1, range: 9} as LightSpec), L.fill([4.0, 9.8, 8.0], 0.32, '#8a92a8'), ...extra].slice(0, 6);
const BSM_L = () => [L.bulb(1.3), L.stairTop(0.8), L.bWindow(0.35), L.fill([1.2, -1.0, -13.2], 0.4, '#9a8a76')];
const ROOF_L = () => [L.moon(1.0), L.lampPost([2, 4.6, 4.6], 0.3), L.lampPost([-12, 4.6, 4.6], 0.3), L.fill([0.6, 11.5, -10.5], 0.5, '#7a8cb8')];

// ---------------------------------------------------------------- the creature in each shot

const CR_NB: Partial<World> = {creature: (f) => ({pose: creatureNB(f), variant: 'ancient'}), prints: (f) => crawlPrints(CRAWL, crawlProgress(Math.min(f, GRIP[0])))};
const CR_HERO: Partial<World> = {creature: (f) => ({pose: HERO_PERCH(f), variant: 'ancient'})};
const HIM = (turnAt: (f: number) => number): Partial<World> => ({creature: (f) => ({pose: himPose(f, turnAt(f)), variant: 'him', scale: HIM_S}), suburbs: true, awake: (f) => smooth(AT('n33'), AT('n34') + 40, f)});
const headTurn = (f: number) => smooth(AT('n33') - 4, AT('n33') + 40, f);

// ---------------------------------------------------------------- cuts (episode frames)

const C = {
  open: 0,
  hand2: ph0('h01', 2) - 4,
  lights: AT('n02') - 4,
  tree: ph0('n02', 1) - 2,
  celebrate: ph0('n02', 2) - 4,
  eve: AT('n03') - 4,
  off: AT('n04') + 8,
  curt: S1_CURTAIN[0] - 10,
  fire: ph0('n04', 2) + 10,
  why: AT('n05') - 6,
  peek: END_OF('n05') + 4,
  street: END_OF('n05') + 46,
  drive: S2,
  arrive: ph0('n06', 2) - 6,
  walk: AT('n07') + 30,
  door: AT('n08') - 2,
  f01: AT('f01') - 4,
  p01: AT('p01') - 4,
  f02: AT('f02') - 4,
  realize: END_OF('f02') + 6,
  dark: S3,
  room: AT('n10') - 16,
  photos: AT('n11') - 2,
  stand: RISE - 6,
  curtain: AT('n12') - 14,
  pov: AT('n13') - 4,
  wide: ph0('n13', 1) - 6,
  low: AT('n14') - 2,
  fingers: ph0('n14', 1) - 4,
  face: ph0('n14', 2) - 6,
  react: END_OF('n14') + 2,
  turnHead: END_OF('n14') + 18,
  drag: AT('n15') - 8,
  whisper: AT('f03') - 6,
  above: AT('n16') - 4,
  hearth: AT('n17') - 8,
  perch: AT('s01') - 6,
  silence: END_OF('s01') + 22,
  cry: AT('n18') - 8,
  know: AT('p02') - 6,
  six: AT('f04') - 6,
  fb: FB0,
  dontRemember: FB1,
  stairs: BSM0,
  boxes: AT('n20') - 6,
  open1: AT('n21') - 10,
  another: AT('n22') - 6,
  coats: AT('n23') - 6,
  kept: AT('f05') - 6,
  presents: ph0('f05', 1) - 4,
  out: AT('n24') - 10,
  drop: AT('n25') - 6,
  present: AT('n26') - 6,
  tag: AT('n27') - 4,
  knees: AT('n28') - 6,
  plead: AT('f06') - 4,
  hands: HANDS,
  last: AT('n29') - 10,
  roofFp: ROOF0,
  above2: AT('n32') - 8,
  sense: AT('n33') - 6,
  awake: AT('n34') - 6,
  faceEnd: ph0('n34', 1) - 6,
  cut: CUT,
  end: END,
};

// Car tracking camera.
/** Leads the car from above the centre line: clear of parked cars, lamps and kerbside props. */
const carCam = (f: number): CameraKey => {
  const x = carX(f);
  return cam([x + 6.8, 2.6, 0.55], [x + 0.2, 0.85, carZ(f)], 52);
};

const SEGS: Seg[] = [
  // ======== S1: childhood.
  {id: '00-hand', a: C.open, b: C.hand2, kind: 'ext', cast: [], sat: 0.5, lights: [L.moon(0.7), L.fill([1.9, 0.9, -7.7], 0.45, '#8a92a6'), ({id: 'rimH', position: [0.6, 9.5, -12.5], color: '#a8b0c2', intensity: 0.7, range: 7} as LightSpec)], world: {creature: (f) => ({pose: HAND_POSE(f), variant: 'ancient', noHead: true})}, fogV: [[-4, 0, -9], [6, 0.55, -4]], shots: [mv(cam([1.8, 3.7, -7.75], [EAVE_X, 5.15, -9.05], 48, {roll: -7}), cam([1.72, 3.85, -7.9], [EAVE_X, 5.15, -9.05], 42, {roll: -7}), 'linear')]},
  {id: '00b-fingers', a: C.hand2, b: C.lights, kind: 'ext', cast: [], sat: 0.5, lights: [L.moon(0.7), L.fill([2.0, 4.2, -8.0], 0.5, '#8a92a6'), ({id: 'rimH', position: [0.6, 9.5, -12.5], color: '#a8b0c2', intensity: 0.7, range: 7} as LightSpec)], world: {creature: (f) => ({pose: HAND_POSE(f), variant: 'ancient', noHead: true})}, shots: [mv(cam([2.15, 4.7, -8.15], [EAVE_X, 5.22, -9.05], 40, {roll: -4}), cam([2.0, 4.78, -8.32], [EAVE_X, 5.24, -9.05], 33, {roll: -4}), 'linear')]},
  {id: '03-lights', a: C.lights, b: C.tree, kind: 'ext', cast: [DAD_Y, BOY], lights: S1_EXT(), shots: [mv(cam([-0.9, 1.05, -7.0], [-2.0, 0.55, -8.85], 48), cam([-1.0, 1.0, -7.2], [-2.0, 0.55, -8.85], 44))]},
  {id: '04a-presents', a: C.tree, b: C.celebrate, kind: 'int', cast: [DAD_IN, BOY_IN], lights: S1_INT(), shots: [mv(cam([0.05, 0.34, -11.3], [1.3, 0.3, -10.6], 50), cam([0.2, 0.32, -11.2], [1.3, 0.3, -10.6], 46))]},
  {id: '04b-boy', a: C.celebrate, b: C.eve, kind: 'int', cast: [DAD_IN, BOY_IN], lights: S1_INT(), shots: [fix(cam([1.45, 1.0, -11.55], [0.85, 0.98, -11.05], 40))]},
  {id: '05-eve', a: C.eve, b: C.off, kind: 'int', cast: [DAD_IN, BOY_IN], lights: [...S1_INT().slice(0, 4), L.fill([-1.0, 1.7, -8.9], 0.35, '#ffd0a0')], shots: [mv(cam([-0.95, 1.6, -8.75], [-1.25, 1.58, -10.25], 42), cam([-1.0, 1.6, -8.85], [-1.25, 1.58, -10.25], 36))]},
  {id: '06-off', a: C.off, b: C.curt, kind: 'int', cast: [DAD_IN, BOY_IN], lights: S1_INT_EVE(), shots: [fix(cam([-0.9, 1.05, -12.4], [1.3, 0.75, -10.8], 50))]},
  {id: '07-curtains', a: C.curt, b: C.fire, kind: 'ext', cast: [DAD_IN, BOY_IN], sat: 0.55, lights: [L.moon(0.75), L.window([LW.x, 1.6, -9.2], 0.9), L.fill([-0.8, 1.4, -7.5], 0.3, '#8a92a6')], fogV: [[-4, 0, -9], [3, 0.5, -5]], shots: [mv(cam([-0.75, 1.45, -7.35], [-1.25, 1.45, -9.5], 42), cam([-0.8, 1.45, -7.6], [-1.25, 1.45, -9.5], 38))]},
  {id: '08-fire', a: C.fire, b: C.why, kind: 'int', cast: [DAD_IN, BOY_IN], lights: S1_INT_EVE(), shots: [fix(cam([-2.95, 0.62, -11.1], [-4.2, 0.45, -12.0], 46))]},
  {id: '09-why', a: C.why, b: C.peek, kind: 'int', cast: [DAD_IN, BOY_IN], lights: S1_INT_EVE(), shots: [mv(cam([0.2, 0.95, -12.6], [-1.6, 1.25, -11.4], 46), cam([-0.1, 0.95, -12.8], [-1.6, 1.4, -11.0], 42))]},
  {id: '09b-peek', a: C.peek, b: C.street, kind: 'intDark', cast: [DAD_IN, BOY_IN], lights: [L.winMoon(0.55), L.fire(1.3), L.fill([-0.4, 1.7, -10.6], 0.2, '#ffc8a0')], shots: [mv(cam([-0.2, 1.66, -9.78], [-1.0, 1.6, -10.1], 44), cam([-0.28, 1.66, -9.8], [-1.0, 1.6, -10.1], 38))]},
  {id: '09c-street', a: C.street, b: C.drive, kind: 'ext', cast: [], sat: 0.45, lights: [L.moon(0.7), L.lampPost([2, 4.6, 4.6], 0.5), L.lampPost([-12, 4.6, 4.6], 0.45)], fogV: [[-20, 0, -6], [6, 0.7, 6]], shots: [mv(cam([2.6, 1.5, -6.6], [-12, 1.1, 2.5], 50), cam([2.4, 1.45, -6.4], [-12, 1.1, 2.5], 48))]},
  // ======== S2: the return.
  {id: '10-drive', a: C.drive, b: C.arrive, kind: 'ext', cast: [], lights: S2_EXT(), world: {car: (f) => ({x: carX(f), z: carZ(f), rot: carRot(f), lights: true, y: 0.04})}, camAt: carCam, fogV: [[-40, 0, -4], [10, 0.7, 4]]},
  {id: '11-arrive', a: C.arrive, b: C.walk, kind: 'ext', cast: [SON_ARR], lights: S2_EXT(), world: {car: (f) => ({x: carX(f), z: carZ(f), rot: carRot(f), lights: f < OUT_OF_CAR, y: 0.04})}, shots: [mv(cam([7.8, 1.6, 0.9], [2.5, 1.4, -6.5], 54), cam([7.4, 1.6, 0.6], [3.5, 1.7, -7.5], 52))]},
  {id: '12-walk', a: C.walk, b: C.door, kind: 'ext', cast: [SON_ARR], lights: S2_EXT(), world: {car: () => ({x: CAR_STOP_X, z: CAR_Z, rot: 0, lights: false, y: 0.04})}, shots: [mv(cam([6.4, 1.8, -0.9], [3.75, 1.4, -9.5], 50), cam([6.1, 1.8, -3.9], [3.75, 1.55, -9.5], 50))]},
  {id: '13-door', a: C.door, b: C.f01, kind: 'ext', cast: [SON_ARR, DAD_DOOR], lights: [...S2_EXT().slice(0, 5), L.hall(0.9)], world: {car: () => ({x: CAR_STOP_X, z: CAR_Z, rot: 0, lights: false, y: 0.04})}, shots: [fix(cam([4.6, 1.95, -7.7], [3.55, 1.55, -9.9], 46))]},
  {id: '14-f01', a: C.f01, b: C.p01, kind: 'ext', cast: [SON_ARR, DAD_DOOR], lights: [L.moon(0.8), L.porch(1.1), L.hall(1.0), L.fill([3.9, 1.8, -8.6], 0.4, '#ffd8b0')], shots: [fix(cam([3.95, 1.72, -8.85], [3.7, 1.62, -9.9], 40))]},
  {id: '15-p01', a: C.p01, b: C.f02, kind: 'ext', cast: [SON_ARR, DAD_DOOR], lights: [L.moon(0.9), L.porch(1.1), L.hall(1.0), L.fill([3.6, 1.8, -9.6], 0.4, '#ffd8b0')], shots: [fix(cam([3.55, 1.82, -9.75], [3.78, 1.82, -8.75], 40))]},
  {id: '16-f02', a: C.f02, b: C.realize, kind: 'ext', cast: [SON_ARR, DAD_DOOR], lights: [L.moon(0.8), L.porch(1.1), L.hall(1.0), L.fill([3.9, 1.8, -8.6], 0.4, '#ffd8b0')], shots: [mv(cam([3.95, 1.72, -8.85], [3.7, 1.62, -9.9], 40), cam([3.9, 1.7, -9.05], [3.7, 1.62, -9.9], 36))]},
  {id: '17-realize', a: C.realize, b: C.dark, kind: 'ext', cast: [SON_ARR, DAD_DOOR], lights: [L.moon(0.9), L.porch(1.1), L.hall(1.0), L.fill([3.6, 1.8, -9.6], 0.4, '#ffd8b0')], shots: [mv(cam([3.5, 1.8, -9.7], [3.8, 1.85, -8.75], 40), cam([3.58, 1.8, -9.45], [3.78, 1.9, -8.75], 30))]},
  // ======== S3: Christmas Eve.
  {id: '18-dark', a: C.dark, b: C.room, kind: 'ext', cast: [], lights: S3_EXT(), fogV: [[-14, 0, -6], [10, 0.7, 12]], shots: [mv(cam([-4, 7.2, -8.0], [4, 3.0, 9.5], 60), cam([-3.4, 6.8, -7.0], [4.5, 2.8, 9.5], 58))]},
  {id: '19-room', a: C.room, b: C.photos, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: NIGHT_INT(), shots: [fix(cam([-1.2, 1.15, -10.6], [-1.2, 0.95, -13.9], 52))], handheld: 0.002},
  {id: '20-photos', a: C.photos, b: C.stand, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: NIGHT_INT(), shots: [mv(cam([-1.2, 1.7, -13.1], [-1.2, 1.78, -14.4], 46), cam([-1.2, 1.35, -12.3], [-1.2, 1.3, -14.4], 54))], handheld: 0.003},
  {id: '21-stand', a: C.stand, b: C.curtain, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: NIGHT_INT(), shots: [fix(cam([2.3, 1.75, -14.35], [-1.6, 1.1, -12.0], 64))]},
  {id: '22-curtain', a: C.curtain, b: C.pov, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: NIGHT_INT(), shots: [mv(cam([-1.15, 1.78, -11.1], [-2.0, 1.45, -9.5], 48), cam([-1.2, 1.76, -10.95], [-2.0, 1.5, -9.5], 46))]},
  // ======== S4: the reveal.
  {id: '23-pov', a: C.pov, b: C.wide, kind: 'intDark', cast: [SON_LR], lights: [...REVEAL_EXT(), L.winMoon(0.4)], world: CR_NB, shots: [mv(cam([-1.9, 1.7, -9.98], [2.2, 7.4, 11.0], 34), cam([-1.9, 1.7, -9.98], [3.2, 7.8, 11.0], 30))]},
  {id: '24-wide', a: C.wide, b: C.low, kind: 'ext', cast: [], lights: REVEAL_EXT(), world: CR_NB, sat: 0.5, fogV: [[-6, 0, -5], [8, 0.6, 7]], shots: [mv(cam([-5.5, 1.6, -4.4], [1.5, 7.0, 11.0], 46), cam([-4.8, 1.6, -4.0], [2.8, 7.2, 11.0], 44))]},
  {id: '25-low', a: C.low, b: C.fingers, kind: 'ext', cast: [], lights: REVEAL_EXT(), world: CR_NB, sat: 0.5, fogV: [[-2, 0, 2], [8, 0.5, 9]], shots: [mv(cam([2.2, 0.4, 5.0], [3.6, 8.6, 11.0], 66), cam([2.6, 0.4, 5.2], [4.6, 8.9, 11.2], 62))]},
  {id: '26-fingers', a: C.fingers, b: C.face, kind: 'ext', cast: [], lights: REVEAL_EXT([L.fill([5.2, 10.2, 10.0], 0.4, '#8a9cc8')]), world: CR_NB, shots: [mv(cam([5.0, 9.95, 9.85], [6.15, 9.4, 11.5], 40), cam([5.15, 9.9, 10.05], [6.2, 9.4, 11.5], 36))]},
  {id: '27-face', a: C.face, b: C.react, kind: 'ext', cast: [], lights: REVEAL_EXT([L.fill([4.0, 10.4, 9.5], 0.45, '#8a9cc8')]), world: CR_NB, shots: [mv(cam([3.4, 8.6, 6.9], [4.9, 10.0, 11.3], 30), cam([3.5, 8.65, 7.2], [4.95, 10.05, 11.3], 26))]},
  {id: '28-react', a: C.react, b: C.turnHead, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: [L.winMoon(0.7), L.fire(1.0), L.fill([-1.0, 1.7, -10.6], 0.3)], shots: [mv(cam([-1.55, 1.64, -9.62], [-1.9, 1.62, -10.35], 42), cam([-1.6, 1.64, -9.66], [-1.9, 1.62, -10.35], 36))]},
  {id: '29-turn', a: C.turnHead, b: C.drag, kind: 'intDark', cast: [SON_LR], lights: [...REVEAL_EXT(), L.winMoon(0.4)], world: CR_NB, shots: [mv(cam([-1.9, 1.7, -9.98], [5.0, 9.6, 11.4], 22), cam([-1.9, 1.7, -9.98], [5.0, 9.8, 11.4], 18))]},
  {id: '30-drag', a: C.drag, b: C.whisper, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: NIGHT_INT(), shots: [fix(cam([0.4, 1.6, -10.3], [-1.43, 1.2, -11.11], 70))], handheld: 0.003},
  {id: '31-whisper', a: C.whisper, b: C.above, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: NIGHT_INT(), shots: [fix(cam([-1.15, 1.66, -12.05], [-1.6, 1.6, -12.5], 40))]},
  {id: '32-above', a: C.above, b: C.hearth, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: NIGHT_INT(), shots: [mv(cam([-2.6, 0.8, -10.6], [-1.45, 1.6, -12.3], 60), cam([-2.5, 0.78, -10.75], [-1.45, 1.8, -12.3], 58))], handheld: 0.002},
  {id: '33-hearth', a: C.hearth, b: C.perch, kind: 'intDark', cast: [], lights: NIGHT_INT(), shots: [mv(cam([-2.9, 0.7, -12.0], [-4.4, 0.75, -12.0], 50), cam([-3.25, 0.68, -12.0], [-4.4, 0.75, -12.0], 46))]},
  {id: '34-perch', a: C.perch, b: C.silence, kind: 'ext', cast: [], lights: ROOF_L(), world: CR_HERO, shots: [mv(cam([-9.5, 6.2, -3.5], [-4.6, 9.3, -12.2], 44), cam([-9.3, 6.3, -3.9], [-4.6, 9.4, -12.2], 40))]},
  {id: '35-silence', a: C.silence, b: C.cry, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: NIGHT_INT(), shots: [fix(cam([-3.1, 1.3, -10.6], [-1.5, 1.4, -12.1], 50))]},
  {id: '36-cry', a: C.cry, b: C.know, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: NIGHT_INT(), shots: [fix(cam([-2.35, 1.5, -11.65], [-1.6, 1.42, -12.5], 44))]},
  {id: '37-know', a: C.know, b: C.six, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: NIGHT_INT(), shots: [fix(cam([-1.9, 1.74, -12.95], [-1.35, 1.6, -11.85], 40))]},
  {id: '38-six', a: C.six, b: C.fb, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: NIGHT_INT(), shots: [mv(cam([-2.35, 1.5, -11.65], [-1.6, 1.45, -12.5], 42), cam([-2.25, 1.5, -11.75], [-1.6, 1.45, -12.5], 38))]},
  {id: '39-flashback', a: C.fb, b: C.dontRemember, kind: 'ext', cast: [BOY_FB], lights: [L.moon(1.1), L.fill([3.75, 1.6, -7.2], 0.4, '#8a9cc8'), L.hall(0.4)], world: {doorstepGift: (f) => (f < FB0 + 30 ? {pos: [3.78, 0.3, -8.4], held: false} : {pos: [3.78, 0.3 + 0.35 * smooth(FB0 + 30, FB1, f), -8.4 - 0.2 * smooth(FB0 + 30, FB1, f)], held: true})}, shots: [mv(cam([3.1, 1.2, -6.2], [3.75, 0.7, -9.0], 46), cam([3.2, 1.1, -6.6], [3.75, 0.65, -9.0], 42))], exposure: 1.2},
  {id: '40-dont', a: C.dontRemember, b: C.stairs, kind: 'intDark', cast: [SON_LR, DAD_LR], lights: NIGHT_INT(), shots: [mv(cam([-2.25, 1.5, -11.75], [-1.6, 1.45, -12.5], 38), cam([-2.15, 1.5, -11.85], [-1.6, 1.45, -12.5], 33))]},
  // ======== S5: the basement.
  {id: '41-stairs', a: C.stairs, b: C.boxes, kind: 'bsm', exposure: 1.6, cast: [DAD_B, SON_B], lights: BSM_L(), world: {basement: true}, shots: [mv(cam([0.6, -1.7, -16.4], [1.97, -0.9, -12.5], 58), cam([0.7, -1.75, -16.2], [1.9, -1.3, -13.6], 56))]},
  {id: '42-boxes', a: C.boxes, b: C.open1, kind: 'bsm', cast: [DAD_B, SON_B], lights: BSM_L(), world: {basement: true}, shots: [mv(cam([-2.8, -1.2, -15.3], [-2.8, -1.35, -18.2], 52), cam([-1.2, -1.2, -15.4], [-1.2, -1.4, -18.2], 52), 'easeInOut')]},
  {id: '43-open', a: C.open1, b: C.another, kind: 'bsm', cast: [DAD_B, SON_B], lights: BSM_L(), world: {basement: true, boxes: (f) => ({open: [smooth(OPEN1[0] + 4, OPEN1[1], f), 0], held: [coatHeld(f, 0)!]})}, shots: [mv(cam([-0.6, -0.75, -16.1], [-1.15, -1.2, -14.4], 50), cam([-0.55, -0.8, -16.0], [-1.1, -1.0, -14.4], 48))]},
  {id: '44-another', a: C.another, b: C.coats, kind: 'bsm', cast: [DAD_B, SON_B], lights: BSM_L(), world: {basement: true, boxes: (f) => ({open: [1, smooth(OPEN2[0] + 6, OPEN2[1], f)], held: [coatHeld(f, 0)!, ...(coatHeld(f, 1) ? [coatHeld(f, 1)!] : [])]})}, shots: [mv(cam([-0.2, -1.05, -15.75], [-0.75, -1.3, -14.6], 44), cam([-0.15, -1.0, -15.7], [-0.75, -1.1, -14.6], 42))]},
  {id: '45-coats', a: C.coats, b: C.kept, kind: 'bsm', cast: [DAD_B, SON_B], lights: [...BSM_L(), L.fill([-3.2, -0.8, -14.5], 0.35, '#a89078')], world: {basement: true, boxes: (f) => ({open: [1, 1], held: [coatHeld(f, 0)!, coatHeld(f, 1)!]})}, shots: [mv(cam([-2.6, -1.25, -12.4], [-4.4, -1.1, -13.2], 50), cam([-2.65, -1.3, -14.2], [-4.4, -1.05, -15.6], 52), 'easeInOut')]},
  {id: '46-kept', a: C.kept, b: C.presents, kind: 'bsm', cast: [DAD_B, SON_B], lights: BSM_L(), world: {basement: true, boxes: (f) => ({open: [1, 1], held: [coatHeld(f, 0)!, coatHeld(f, 1)!]})}, shots: [fix(cam([0.7, -0.75, -15.3], [-1.0, -0.95, -14.12], 44))]},
  {id: '47-presents', a: C.presents, b: C.out, kind: 'bsm', cast: [], lights: [...BSM_L(), L.fill([1.6, -1.6, -16.5], 0.4, '#a89078')], world: {basement: true, boxes: (f) => ({open: [1, 1], held: [coatHeld(f, 0)!, coatHeld(f, 1)!]})}, shots: [mv(cam([0.6, -1.65, -15.6], [1.6, -2.2, -17.4], 50), cam([0.95, -1.7, -15.9], [1.6, -2.2, -17.4], 46))]},
  // ======== S6: the final present.
  {id: '48-out', a: C.out, b: C.drop, kind: 'intDark', cast: [SON_F, DAD_F], lights: NIGHT_INT(1.4, true), shots: [fix(cam([0.6, 1.4, -10.6], [-3.6, 0.8, -12.2], 54))]},
  {id: '49-drop', a: C.drop, b: C.present, kind: 'intDark', cast: [], lights: NIGHT_INT(1.4, true), world: {sootFall: (f) => (f < DROP ? null : clamp((f - DROP) / 50)), present: (f) => (f < DROP + 3 ? null : {pos: [HEARTH.x, HEARTH.y + Math.max(0, 0.7 - (f - DROP) * 0.25), HEARTH.z], rot: [0, 0.35, 0], soot: 0.6})}, shots: [fix(cam([-3.0, 0.62, -12.0], [-4.4, 0.5, -12.0], 50))], handheld: 0.002},
  {id: '50-present', a: C.present, b: C.tag, kind: 'intDark', cast: [], lights: NIGHT_INT(1.4, true), world: {present: () => ({pos: [HEARTH.x, HEARTH.y, HEARTH.z], rot: [0, 0.35, 0], soot: 0.6})}, shots: [mv(cam([-3.3, 0.55, -11.7], [-4.15, 0.18, -12.0], 44), cam([-3.5, 0.5, -11.8], [-4.15, 0.18, -12.0], 40))]},
  {id: '51-tag', a: C.tag, b: C.knees, kind: 'intDark', cast: [], lights: [...NIGHT_INT(1.4, true), L.fill([-3.6, 0.5, -11.7], 0.35, '#8a9ac0')], world: {present: () => ({pos: [HEARTH.x, HEARTH.y, HEARTH.z], rot: [0, 0.35, 0], soot: 0.6})}, shots: [mv(cam([-3.42, 0.22, -12.2], [-3.927, 0.18, -12.01], 62), cam([-3.5, 0.21, -12.17], [-3.927, 0.18, -12.01], 56))]},
  {id: '52-knees', a: C.knees, b: C.plead, kind: 'intDark', cast: [SON_F, DAD_F], lights: NIGHT_INT(1.4, true), world: {present: () => ({pos: [HEARTH.x, HEARTH.y, HEARTH.z], rot: [0, 0.35, 0], soot: 0.6})}, shots: [fix(cam([-1.0, 1.4, -13.4], [-3.4, 0.7, -11.6], 54))]},
  {id: '53-plead', a: C.plead, b: C.hands, kind: 'intDark', cast: [SON_F, DAD_F], lights: [...NIGHT_INT(1.4, true), L.fill([-3.6, 1.2, -12.6], 0.3, '#8a9ac0')], world: {present: () => ({pos: [HEARTH.x, HEARTH.y, HEARTH.z], rot: [0, 0.35, 0], soot: 0.6})}, shots: [fix(cam([-3.85, 1.0, -12.55], [-3.0, 1.0, -12.0], 44))]},
  {id: '54-hands', a: C.hands, b: C.last, kind: 'intDark', cast: [], lights: [...NIGHT_INT(1.4, true), L.fill([-3.6, 0.8, -12.0], 0.6, '#8a9ac0')], world: {present: () => ({pos: [HEARTH.x, HEARTH.y, HEARTH.z], rot: [0, 0.35, 0], soot: 0.6}), flueHand: (f) => smooth(HANDS + 6, AT('s02') + 50, f)}, shots: [mv(cam([-2.3, 0.7, -12.0], [-4.4, 0.5, -12.0], 58), cam([-3.0, 0.62, -12.0], [-4.4, 0.5, -12.0], 52))]},
  // ======== S7: the replacement.
  {id: '55-last', a: C.last, b: C.roofFp, kind: 'intDark', cast: [], lights: [L.fill([-3.6, 0.6, -11.8], 0.3, '#8a9ac0'), {...L.hearthCold(0.4), keys: [[-1e5, 1], [AT('n29'), 1], [END_OF('n29') + 10, 0], [1e5, 0]] as [number, number][]}], world: {present: () => ({pos: [HEARTH.x, HEARTH.y, HEARTH.z], rot: [0, 0.35, 0], soot: 0.6})}, shots: [mv(cam([-3.3, 0.55, -11.7], [-4.15, 0.18, -12.0], 44), cam([-3.75, 0.36, -11.85], [-4.15, 0.18, -12.0], 36), 'easeIn')], exposure: 1.2},
  {id: '56-roof-fp', a: C.roofFp, b: C.above2, kind: 'roof', cast: [], lights: ROOF_L(), world: {...HIM(headTurn), creature: (f) => ({pose: fpPose(f), variant: 'him', scale: HIM_S, noHead: true})}, camAt: (f) => cam(FP_EYE, FP_LOOK(f), 70, {near: 0.03})},
  {id: '57-above', a: C.above2, b: C.sense, kind: 'roof', cast: [], lights: ROOF_L(), world: HIM(headTurn), shots: [mv(cam([-2.2, 13.5, -19.5], [1.0, 6.0, 8.0], 62), cam([-2.0, 13.2, -19.0], [1.6, 5.8, 9.0], 60))]},
  {id: '58-sense', a: C.sense, b: C.awake, kind: 'roof', cast: [], lights: ROOF_L(), world: HIM(headTurn), shots: [mv(cam([3.8, 9.5, -12.6], [0.6, 9.2, -13.8], 46), cam([3.6, 9.5, -12.7], [0.6, 9.25, -13.8], 42))]},
  {id: '59-awake', a: C.awake, b: C.faceEnd, kind: 'roof', cast: [], lights: ROOF_L(), world: HIM(headTurn), shots: [mv(cam([0.75, 10.4, -13.2], [9.0, 4.0, 28.0], 34), cam([0.75, 10.4, -13.2], [10.0, 3.8, 30.0], 28))]},
  {id: '60-face', a: C.faceEnd, b: C.cut, kind: 'roof', cast: [], lights: [...ROOF_L(), L.fill([1.6, 10.6, -12.2], 0.5, '#8a9cc8')], world: HIM(headTurn), shots: [mv(cam([1.55, 10.15, -12.7], [0.7, 10.05, -13.6], 36), cam([1.45, 10.12, -12.85], [0.7, 10.05, -13.6], 30))]},
  {id: '61-black', a: C.cut, b: C.end, kind: 'black', cast: [], lights: []},
];

export const theManOnTheRoofV2Scenes: SceneSpec[] = SEGS.map(seg);

// ---------------------------------------------------------------- sound (episode frames)

const DUCK: [number, number][] = [[-10, 0]];
for (const v of VOICE) {
  const sp = TIMING[v.id].speech ?? [0, TIMING[v.id].duration];
  const a = fn(v.at + sp[0]);
  const b = fn(v.at + sp[1]);
  const last = DUCK[DUCK.length - 1][0];
  if (a - 8 <= last + 1) DUCK.pop();
  else DUCK.push([a - 8, 0]);
  DUCK.push([a, 1], [b + 4, 1], [b + 18, 0]);
}

const fx = (id: string, start: number, volume = 1, duration?: number, loop = false): SoundCue => ({src: `audio/roof/${id}.wav`, start, volume, duration, ...(loop ? {loop: true} : {})});
const bed = (c: SoundCue, duck = 0.5, fade = 12): SoundCue => ({...c, duck, fadeIn: fade, fadeOut: fade});
const spot = (c: SoundCue, duck = 0.6): SoundCue => ({...c, duck});
const span = (a: number, b: number) => Math.max(1, b - a);

export const theManOnTheRoofV2: EpisodeSpec = {
  id: 'TheManOnTheRoofV2',
  title: '007: The Man on the Roof (v2)',
  fps: FPS,
  live: true,
  scenes: theManOnTheRoofV2Scenes,
  audio: {
    duck: DUCK,
    sfx: [
      ...VOICE.map((v) => fx(v.id, AT(v.id), 1)),
      // ---- S1: warm.
      bed(fx('x-wind', 0, 0.34, span(0, C.tree) + 6, true), 0.55),
      spot(fx('x-grip', 20, 0.32), 0.7),
      spot(fx('x-groan', 70, 0.28), 0.7),
      spot(fx('x-grip', C.hand2 + 8, 0.25), 0.7),
      spot(fx('x-curtain', PEEK0 - 6, 0.3), 0.8),
      spot(fx('x-floor', AT('n05') + 6, 0.3), 0.8),
      spot(fx('x-crunch', C.lights + 10, 0.25), 0.7),
      bed(fx('x-room', C.tree, 0.22, span(C.tree, C.drive), true), 0.5),
      bed(fx('x-fire', C.tree, 0.38, span(C.tree, C.drive), true), 0.55, 20),
      bed(fx('x-wind-in', C.tree, 0.16, span(C.tree, C.drive), true), 0.5),
      spot(fx('x-click', S1_TREE_OFF - 1, 0.5), 0.8),
      spot(fx('x-curtain', S1_CURTAIN[0] + 2, 0.5), 0.7),
      spot(fx('x-log', ph0('n04', 2) + 34, 0.45), 0.7),
      spot(fx('x-creak', AT('n05') + 30, 0.35), 0.8),
      // ---- S2: the return.
      bed(fx('x-wind', C.drive, 0.34, span(C.drive, C.dark), true), 0.55),
      {...fx('x-car', C.drive, 0.55, span(C.drive, CAR_PARK + 20)), duck: 0.55, fadeIn: 10, fadeOut: 16},
      spot(fx('x-cardoor', OUT_OF_CAR - 6, 0.6), 0.75),
      {...fx('x-steps-snow', OUT_OF_CAR + 6, 0.5, span(OUT_OF_CAR + 6, AT('n08') - 2), true), duck: 0.6, fadeOut: 6},
      spot(fx('x-door', DOOR_OPEN - 2, 0.6), 0.75),
      // ---- S3: dark.
      bed(fx('x-wind', C.dark, 0.36, span(C.dark, C.room) + 8, true), 0.55),
      ...Array.from({length: 11}, (_, i) => spot(fx('x-clunk', DARK(i), 0.18 + 0.02 * (i % 3)), 0.8)),
      bed(fx('x-room-night', C.room, 0.2, span(C.room, C.pov), true), 0.5),
      bed(fx('x-fire', C.room, 0.3, span(C.room, C.pov), true), 0.55, 20),
      ...STEPS.filter((s) => s < RISE + 40).map((s, i) => spot(fx(i % 2 ? 'x-step-a' : 'x-step-b', s - 2, 0.5 + 0.04 * (i % 3)), 0.75)),
      ...STEPS.filter((s) => s < RISE + 40).map((s) => spot(fx('x-rattle', s, 0.22), 0.8)),
      spot(fx('x-groan', STEP0 + 50, 0.32), 0.75),
      spot(fx('x-floor', RISE + 12, 0.35), 0.8),
      spot(fx('x-floor', RISE + 40, 0.3), 0.8),
      spot(fx('x-curtain', PULL[0], 0.55), 0.75),
      // ---- S4: the reveal (outside sound through the glass, distant).
      bed(fx('x-wind', C.pov, 0.4, span(C.pov, C.drag), true), 0.55),
      ...Array.from({length: 7}, (_, i) => spot(fx('x-roof-far', AT('n13') - 50 + i * 38, 0.28), 0.7)),
      spot(fx('x-grip', GRIP[0] + 10, 0.4), 0.7),
      spot(fx('x-groan', GRIP[1], 0.3), 0.7),
      bed(fx('x-room-night', C.drag, 0.2, span(C.drag, C.stairs), true), 0.5),
      bed(fx('x-fire', C.drag, 0.28, span(C.drag, C.stairs), true), 0.55, 20),
      spot(fx('x-floor', DRAG[0] + 8, 0.45), 0.75),
      spot(fx('x-curtain', DRAG[0] + 10, 0.45), 0.75),
      ...STEPS.filter((s) => s >= AT('n16') - 40).map((s, i, arr) => spot(fx(i % 2 ? 'x-step-a' : 'x-step-b', s - 2, 0.45 + 0.4 * (i / Math.max(1, arr.length - 1))), 0.7)),
      ...STEPS.filter((s) => s >= AT('n16') - 40).map((s) => spot(fx('x-rattle', s, 0.25), 0.8)),
      {...fx('x-chimney-air', AT('n17') - 10, 0.3, span(AT('n17') - 10, BREATHE + 50)), duck: 0.35, fadeIn: 20, fadeOut: 30},
      bed(fx('x-wind', C.perch, 0.35, span(C.perch, C.silence), true), 0.4),
      // ---- S5: the basement.
      spot(fx('x-stairs-wood', BSM0 + 4, 0.5), 0.75),
      bed(fx('x-basement', BSM0, 0.3, span(BSM0, C.out), true), 0.45, 16),
      bed(fx('x-bulb', BSM0, 0.08, span(BSM0, C.out), true), 0.4, 16),
      spot(fx('x-cardboard', OPEN1[0] + 2, 0.55), 0.75),
      spot(fx('x-fabric', LIFT1[0], 0.5), 0.75),
      spot(fx('x-cardboard', OPEN2[0] + 4, 0.5), 0.75),
      spot(fx('x-fabric', LIFT2[0], 0.45), 0.75),
      spot(fx('x-fabric', LIFT2[0] - 12, 0.3), 0.8),
      // ---- S6: the final present.
      bed(fx('x-room-night', C.out, 0.18, span(C.out, C.roofFp), true), 0.5),
      bed(fx('x-fire', C.out, 0.3, span(C.out, FIRE_OUT + 6)), 0.55, 6),
      spot(fx('x-fire-out', FIRE_OUT - 4, 0.6), 0.75),
      spot(fx('x-soot', DROP - 30, 0.4), 0.7),
      spot(fx('x-drop', DROP, 0.75), 0.85),
      spot(fx('x-knees', KNEEL + 4, 0.55), 0.8),
      {...fx('x-chimney-air', HANDS - 20, 0.28, span(HANDS - 20, C.last + 20)), duck: 0.35, fadeIn: 20, fadeOut: 20},
      spot(fx('x-scrape', HANDS + 14, 0.38), 0.6),
      // ---- S7: the rooftop.
      {...fx('x-ribbon', AT('n29') + 20, 0.3), duck: 0.7},
      bed(fx('x-wind-high', C.roofFp, 0.42, span(C.roofFp, C.cut), true), 0.5, 20),
      spot(fx('x-fabric', AT('n31') - 10, 0.4), 0.75),
      spot(fx('x-coat', ph0('n31', 1) - 4, 0.4), 0.75),
    ],
  },
};

export const ROOF2_DEBUG = {VOICE, C, CUT, END, FPS, STEPS, GRIP, LISTEN, DRAG};
void sub;
void DEG;
