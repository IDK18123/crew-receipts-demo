import type {CharacterAction, CharacterInstance, DialogueLine, Vec2, Vec3} from '../types';
import {DEG, clamp, ease, hash, lerp, lerpAngle, noise1, progress, smoothstep, windowBlend} from '../timeline';
import type {CharacterDef} from './registry';

/**
 * Pure, frame-addressable pose evaluation. Given a character instance and a
 * frame number, returns every joint angle. No state is carried between frames,
 * so Remotion can render frames in any order on any number of threads.
 *
 * Angle conventions (radians): limbs hang along -Y, so +X swings a limb
 * forward (towards the facing direction, -Z local). Upright joints (spine,
 * chest, neck, head) point along +Y, so +X tilts them BACK: head +X looks up.
 * +Y turns to the character's left.
 */
export interface Pose {
  position: Vec3;
  heading: number;
  hipsDrop: number;
  hips: Vec3;
  spine: Vec3;
  chest: Vec3;
  neck: Vec3;
  head: Vec3;
  shoulderL: Vec3;
  shoulderR: Vec3;
  elbowL: number;
  elbowR: number;
  hipL: Vec3;
  hipR: Vec3;
  kneeL: number;
  kneeR: number;
  ankleL: number;
  ankleR: number;
  mouth: number;
  blink: number;
  /** 0 standing .. 1 lying on the back (root pitched back 90°). */
  lie?: number;
  /** Wide closed-lip grin 0..1. */
  smile?: number;
  // ---- opt-in hi-fi face / hands (read only by def.face === 'hi' / def.hands === 'hi')
  /** Eye direction in the head's frame: x -1 (character's right) .. 1, y -1 down .. 1 up. */
  gaze?: [number, number];
  brow?: number;
  browIn?: number;
  frown?: number;
  squint?: number;
  wide?: number;
  /** Mouth width factor from visemes (1 neutral, <1 rounded, >1 wide). */
  mouthW?: number;
  gripL?: number;
  gripR?: number;
}

export interface Proportions {
  legLen: number;
  thigh: number;
  shin: number;
  foot: number;
  torso: number;
  neck: number;
  head: number;
  upperArm: number;
  forearm: number;
  shoulderW: number;
  hipW: number;
}

export const proportions = (def: CharacterDef): Proportions => {
  const H = def.height;
  const k = def.child ?? 0;
  const legLen = (0.5 - 0.06 * k) * H;
  const foot = 0.035 * H;
  const thigh = (0.245 - 0.03 * k) * H;
  return {
    legLen,
    thigh,
    foot,
    shin: legLen - thigh - foot,
    torso: (0.31 - 0.01 * k) * H,
    neck: (0.04 - 0.01 * k) * H,
    head: (0.125 + 0.055 * k) * H,
    upperArm: (0.18 - 0.02 * k) * H,
    forearm: (0.17 - 0.02 * k) * H,
    shoulderW: 0.115 * H * def.build,
    hipW: 0.06 * H * def.build,
  };
};

const v = (x = 0, y = 0, z = 0): Vec3 => [x, y, z];
const add = (a: Vec3, b: Vec3, s = 1): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];

/** heading such that local -Z points along (dx, dz). */
const headingOf = (dx: number, dz: number) => Math.atan2(-dx, -dz);

interface Root {
  pos: Vec2;
  heading: number;
  /** Distance walked (drives the gait phase). */
  stride: number;
  walkWeight: number;
  turnWeight: number;
  turnPhase: number;
  /** 0..1 how much of the current walk is a run. */
  run: number;
}

/** Locomotion: integrate walk / turn actions up to `frame` (closed form, no stepping). */
export function evaluateRoot(inst: CharacterInstance, frame: number): Root {
  let pos: Vec2 = [...inst.position];
  let heading = inst.heading * DEG;
  let stride = 0;
  let walkWeight = 0;
  let turnWeight = 0;
  let turnPhase = 0;
  let run = 0;
  const acts = [...inst.actions].sort((a, b) => a.start - b.start);
  for (const a of acts) {
    if (frame < a.start) break;
    if (a.type === 'walk') {
      const from = pos;
      const dx = a.to[0] - from[0], dz = a.to[1] - from[1];
      const dist = Math.hypot(dx, dz);
      // Snap the stride so the walk always ends with feet together.
      const nominal = a.stride ?? 0.7;
      const steps = Math.max(1, Math.round(dist / nominal));
      const p = ease(a.ease ?? 'easeInOut', progress(frame, a.start, a.end));
      pos = [from[0] + dx * p, from[1] + dz * p];
      stride = (dist * p) / (dist / steps || 1);
      if (dist > 0.05) {
        const target = a.backward ? headingOf(-dx, -dz) : headingOf(dx, dz);
        heading = lerpAngle(heading, target, smoothstep(a.start, a.start + 8, frame));
      }
      if (frame <= a.end) {
        walkWeight = windowBlend(frame, a.start, a.end, Math.min(6, (a.end - a.start) / 3));
        run = a.run ? 1 : 0;
      }
    } else if (a.type === 'turn') {
      const p = ease(a.ease ?? 'easeInOut', progress(frame, a.start, a.end));
      const startHeading = heading;
      heading = lerpAngle(startHeading, a.heading * DEG, p);
      if (frame <= a.end) {
        const delta = Math.abs(lerpAngle(0, a.heading * DEG - startHeading, 1));
        turnWeight = Math.sin(progress(frame, a.start, a.end) * Math.PI) * clamp(delta / (60 * DEG));
        turnPhase = progress(frame, a.start, a.end) * Math.max(1, Math.round(delta / (45 * DEG)));
      }
    }
  }
  return {pos, heading, stride, walkWeight, turnWeight, turnPhase, run};
}

const active = <T extends CharacterAction['type']>(inst: CharacterInstance, type: T, frame: number) =>
  inst.actions.filter((a): a is Extract<CharacterAction, {type: T}> => a.type === type && frame >= a.start - 30 && frame <= a.end + 30);

/** Mouth openness 0..1 from dialogue text: vowels open wide, consonants half, gaps close. */
export function mouthFromDialogue(lines: DialogueLine[], speaker: string, frame: number): number {
  for (const l of lines) {
    if (l.speaker !== speaker || frame < l.start || frame > l.end) continue;
    const text = l.text.replace(/\s+/g, ' ');
    const p = (frame - l.start) / Math.max(1, l.end - l.start);
    const idx = Math.min(text.length - 1, Math.floor(p * text.length));
    const ch = text[idx].toLowerCase();
    const base = 'aeiouy'.includes(ch) ? 1 : /[a-z0-9]/.test(ch) ? 0.45 : 0.05;
    const jitter = 0.75 + noise1(frame * 0.9 + idx) * 0.25;
    // Soften the very start/end of the line.
    return base * jitter * windowBlend(frame, l.start, l.end, 3);
  }
  return 0;
}

export function evaluatePose(
  inst: CharacterInstance,
  def: CharacterDef,
  frame: number,
  fps: number,
  dialogue: DialogueLine[] = [],
): Pose {
  const P = proportions(def);
  const t = frame / fps;
  const seed = hash(inst.id.length * 7.13 + inst.id.charCodeAt(0));
  const root = evaluateRoot(inst, frame);
  const slouch = def.slouch ?? 0;

  const pose: Pose = {
    position: [root.pos[0], 0, root.pos[1]],
    heading: root.heading,
    hipsDrop: 0,
    hips: v(),
    // Upright joints: -X leans forward. Hunch the torso, keep the face level.
    spine: v(-0.05 * slouch),
    chest: v(-0.1 * slouch),
    neck: v(-0.06 * slouch),
    head: v(0.16 * slouch),
    shoulderL: v(0, 0, -0.06),
    shoulderR: v(0, 0, 0.06),
    elbowL: 0.12,
    elbowR: 0.12,
    hipL: v(),
    hipR: v(),
    kneeL: 0,
    kneeR: 0,
    ankleL: 0,
    ankleR: 0,
    mouth: 0,
    blink: 0,
  };

  // ---- idle layer: breathing, weight shift, micro head motion (always on; opt-in 'still' damps it)
  let still = 0;
  for (const a of inst.actions) if (a.type === 'still' && frame >= a.start - 30 && frame <= a.end + 30) still = Math.max(still, windowBlend(frame, a.start, a.end, a.blend ?? 10) * (a.amount ?? 1));
  const idleK = 1 - still;
  const breath = Math.sin(t * 1.6 + seed * 6) * idleK;
  pose.chest = add(pose.chest, v(breath * 0.015));
  pose.shoulderL = add(pose.shoulderL, v(0, 0, -breath * 0.01));
  pose.shoulderR = add(pose.shoulderR, v(0, 0, breath * 0.01));
  const sway = (noise1(t * 0.35 + seed * 10) - 0.5) * 2 * idleK;
  pose.hips = add(pose.hips, v(0, 0, sway * 0.025));
  pose.spine = add(pose.spine, v(0, 0, -sway * 0.02));
  pose.head = add(pose.head, v((noise1(t * 0.6 + 3) - 0.5) * 0.05 * idleK, (noise1(t * 0.4 + 9) - 0.5) * 0.08 * idleK));

  // ---- walk layer
  const w = root.walkWeight;
  if (w > 0) {
    const ph = root.stride * Math.PI; // one step = half a cycle
    const s = Math.sin(ph);
    const c = Math.cos(ph);
    const r = root.run;
    const legAmp = (0.42 + 0.3 * r) * w;
    pose.hipL = add(pose.hipL, v(s * legAmp));
    pose.hipR = add(pose.hipR, v(-s * legAmp));
    // Knee bends while each leg swings forward (hip angle increasing).
    pose.kneeL -= Math.max(0, c) * (0.65 + 0.75 * r) * w;
    pose.kneeR -= Math.max(0, -c) * (0.65 + 0.75 * r) * w;
    if (r > 0) {
      // Running: lean in, pump bent arms, bounce.
      pose.spine = add(pose.spine, v(-0.16 * r * w));
      pose.neck = add(pose.neck, v(0.1 * r * w));
      pose.shoulderL = add(pose.shoulderL, v(-s * 0.45 * r * w));
      pose.shoulderR = add(pose.shoulderR, v(s * 0.45 * r * w));
      pose.elbowL += 1.0 * r * w;
      pose.elbowR += 1.0 * r * w;
      pose.hipsDrop += (0.05 + Math.abs(s) * 0.04) * r * w;
    }
    pose.ankleL += -s * 0.15 * w;
    pose.ankleR += s * 0.15 * w;
    pose.shoulderL = add(pose.shoulderL, v(-s * 0.3 * w));
    pose.shoulderR = add(pose.shoulderR, v(s * 0.3 * w));
    pose.elbowL += 0.2 * w;
    pose.elbowR += 0.2 * w;
    pose.hipsDrop += Math.abs(s) * 0.03 * w;
    pose.hips = add(pose.hips, v(0, s * 0.08 * w));
    pose.chest = add(pose.chest, v(-0.05 * w, -s * 0.1 * w));
  }

  // ---- turn layer: small shuffling steps
  if (root.turnWeight > 0) {
    const s = Math.sin(root.turnPhase * Math.PI * 2);
    const tw = root.turnWeight;
    pose.hipL = add(pose.hipL, v(Math.max(0, s) * 0.25 * tw));
    pose.kneeL -= Math.max(0, s) * 0.45 * tw;
    pose.hipR = add(pose.hipR, v(Math.max(0, -s) * 0.25 * tw));
    pose.kneeR -= Math.max(0, -s) * 0.45 * tw;
  }

  // ---- sit layer
  for (const a of active(inst, 'sit', frame)) {
    const tr = a.transition ?? 20;
    const sw = smoothstep(a.start, a.start + tr, frame) * (1 - smoothstep(a.end - tr, a.end, frame));
    if (sw <= 0) continue;
    const seat = a.seatHeight ?? 0.45;
    pose.hipsDrop = lerp(pose.hipsDrop, P.legLen - seat, sw);
    pose.hipL = add(pose.hipL, v(1.5 * sw, 0, -0.08 * sw));
    pose.hipR = add(pose.hipR, v(1.5 * sw, 0, 0.08 * sw));
    pose.kneeL -= 1.5 * sw;
    pose.kneeR -= 1.5 * sw;
    pose.spine = add(pose.spine, v(0.06 * sw));
    pose.shoulderL = add(pose.shoulderL, v(0.45 * sw));
    pose.shoulderR = add(pose.shoulderR, v(0.45 * sw));
    pose.elbowL += 0.7 * sw;
    pose.elbowR += 0.7 * sw;
  }

  // ---- crouch layer (kneel low, e.g. to touch the ground)
  for (const a of active(inst, 'crouch', frame)) {
    const cw = windowBlend(frame, a.start, a.end, a.blend ?? 18) * (a.amount ?? 1);
    if (cw <= 0) continue;
    pose.hipsDrop = lerp(pose.hipsDrop, P.legLen * 0.5, cw);
    pose.hipL = add(pose.hipL, v(1.55 * cw, 0, -0.1 * cw));
    pose.hipR = add(pose.hipR, v(0.6 * cw, 0, 0.1 * cw));
    pose.kneeL -= 2.1 * cw;
    pose.kneeR -= 1.9 * cw;
    pose.ankleL += 0.5 * cw;
    pose.ankleR += 1.3 * cw;
    pose.spine = add(pose.spine, v(-0.32 * cw));
    pose.neck = add(pose.neck, v(0.12 * cw));
  }

  // ---- lean layer (e.g. leaning in towards a monitor)
  for (const a of active(inst, 'lean', frame)) {
    const bw = windowBlend(frame, a.start, a.end, a.blend ?? 20);
    if (bw <= 0) continue;
    const amt = (a.amount ?? 1) * bw;
    pose.spine = add(pose.spine, v(-0.24 * amt));
    pose.chest = add(pose.chest, v(-0.12 * amt));
    // Counter-rotate so the eyes stay on target.
    pose.neck = add(pose.neck, v(0.14 * amt));
    pose.head = add(pose.head, v(0.16 * amt, 0, (a.tilt ?? 0) * DEG * bw));
    pose.shoulderL = add(pose.shoulderL, v(0.35 * amt, 0, 0.08 * amt));
    pose.shoulderR = add(pose.shoulderR, v(0.35 * amt, 0, -0.08 * amt));
    pose.elbowL += 0.5 * amt;
    pose.elbowR += 0.5 * amt;
  }

  // ---- head layers: lookAt and lookAround
  let yaw = 0;
  let pitch = 0;
  for (const a of active(inst, 'lookAt', frame)) {
    const bw = windowBlend(frame, a.start, a.end, a.blend ?? 15);
    if (bw <= 0) continue;
    const headY = P.legLen - pose.hipsDrop + P.torso + P.neck * 0.6 + P.head * 0.5;
    const dx = a.target[0] - pose.position[0];
    const dz = a.target[2] - pose.position[2];
    const dy = a.target[1] - headY;
    const rel = lerpAngle(0, headingOf(dx, dz) - root.heading, 1);
    const maxYaw = (a.maxYaw ?? 85) * DEG;
    yaw += clamp(rel, -maxYaw, maxYaw) * bw;
    pitch += clamp(Math.atan2(dy, Math.hypot(dx, dz)), -40 * DEG, 40 * DEG) * bw;
  }
  for (const a of active(inst, 'lookAround', frame)) {
    const bw = windowBlend(frame, a.start, a.end, 12);
    if (bw <= 0) continue;
    const amp = (a.amplitude ?? 55) * DEG;
    const sp = a.speed ?? 0.5;
    const lt = (frame - a.start) / fps;
    // Darting glances: smooth noise sharpened into holds-and-snaps.
    const n = noise1(lt * sp * 2 + seed * 5) * 2 - 1;
    const sharp = Math.sign(n) * Math.pow(Math.abs(n), 0.6);
    yaw += sharp * amp * bw;
    pitch += (noise1(lt * sp + 20) - 0.5) * 0.4 * bw;
  }
  // Distribute the twist down the spine so it reads as a body, not a turret.
  pose.head = add(pose.head, v(pitch * 0.6, yaw * 0.55));
  pose.neck = add(pose.neck, v(pitch * 0.3, yaw * 0.2));
  pose.chest = add(pose.chest, v(pitch * 0.1, yaw * 0.15));
  pose.spine = add(pose.spine, v(0, yaw * 0.1));

  // ---- flinch layer (startle)
  for (const a of active(inst, 'flinch', frame)) {
    if (frame < a.start || frame > a.end) continue;
    const k = frame - a.start;
    const decay = a.decay ?? 18;
    const e = (k < 3 ? k / 3 : Math.exp(-(k - 3) / (decay / 3))) * (a.strength ?? 1);
    pose.spine = add(pose.spine, v(0.1 * e));
    pose.chest = add(pose.chest, v(0.06 * e));
    pose.head = add(pose.head, v(0.14 * e));
    pose.shoulderL = add(pose.shoulderL, v(0.15 * e, 0, -0.18 * e));
    pose.shoulderR = add(pose.shoulderR, v(0.15 * e, 0, 0.18 * e));
    pose.elbowL += 0.45 * e;
    pose.elbowR += 0.45 * e;
  }

  // ---- reach layer (after the twist layers so the arm compensates for them)
  for (const a of active(inst, 'reach', frame)) {
    const w = windowBlend(frame, a.start, a.end, a.blend ?? 30) * (a.amount ?? 1);
    if (w <= 0) continue;
    const side = a.side === 'left' ? -1 : 1;
    const h = root.heading + pose.hips[1] + pose.spine[1] + pose.chest[1];
    const sy = P.legLen - pose.hipsDrop + P.torso;
    const sx = side * P.shoulderW;
    const shoulder: Vec3 = [
      pose.position[0] + sx * Math.cos(root.heading),
      sy,
      pose.position[2] - sx * Math.sin(root.heading),
    ];
    let target = a.follow ? a.follow(frame) : a.target;
    if (a.local) {
      // Target in the character's own frame: x right, y up, z forward.
      const ch = Math.cos(root.heading), sh = Math.sin(root.heading);
      target = [pose.position[0] + a.target[0] * ch - a.target[2] * sh, a.target[1] - pose.hipsDrop, pose.position[2] - a.target[0] * sh - a.target[2] * ch];
    }
    if (a.tremble) {
      const tq = a.tremble * 0.012;
      target = [target[0] + (noise1(t * 14 + 1) - 0.5) * tq * 2, target[1] + (noise1(t * 17 + 5) - 0.5) * tq * 2, target[2] + (noise1(t * 15 + 9) - 0.5) * tq * 2];
    }
    const wx = target[0] - shoulder[0], wy = target[1] - shoulder[1], wz = target[2] - shoulder[2];
    let lx = wx * Math.cos(h) - wz * Math.sin(h);
    let lz = wx * Math.sin(h) + wz * Math.cos(h);
    let ly = wy;
    const len = Math.hypot(lx, ly, lz) || 1;
    lx /= len; ly /= len; lz /= len;
    const c = Math.asin(clamp(lx, -1, 1));
    let ax = Math.atan2(-lz, -ly) - (pose.hips[0] + pose.spine[0] + pose.chest[0]);
    let elbow = a.elbow ?? 0.12;
    if (a.ik) {
      // Two-bone solve in the arm's swing plane: the hand lands on the target (ear, face, a near hand).
      const ua = P.upperArm, fa = P.forearm;
      const d = clamp(len, Math.abs(ua - fa) + 0.01, ua + fa - 0.002);
      const alpha = Math.acos(clamp((ua * ua + d * d - fa * fa) / (2 * ua * d), -1, 1));
      const gamma = Math.acos(clamp((ua * ua + fa * fa - d * d) / (2 * ua * fa), -1, 1));
      ax -= alpha;
      elbow = Math.PI - gamma;
    }
    const cur = side < 0 ? pose.shoulderL : pose.shoulderR;
    const next: Vec3 = [lerp(cur[0], ax, w), lerp(cur[1], a.twist ?? 0, w), lerp(cur[2], c, w)];
    if (side < 0) {
      pose.shoulderL = next;
      pose.elbowL = lerp(pose.elbowL, elbow, w);
    } else {
      pose.shoulderR = next;
      pose.elbowR = lerp(pose.elbowR, elbow, w);
    }
  }

  // ---- explicit arm poses (opt-in)
  for (const a of active(inst, 'arm', frame)) {
    const w = windowBlend(frame, a.start, a.end, a.blend ?? 12);
    if (w <= 0) continue;
    if (a.side === 'left') {
      pose.shoulderL = [lerp(pose.shoulderL[0], a.shoulder[0], w), lerp(pose.shoulderL[1], a.shoulder[1], w), lerp(pose.shoulderL[2], a.shoulder[2], w)];
      pose.elbowL = lerp(pose.elbowL, a.elbow, w);
    } else {
      pose.shoulderR = [lerp(pose.shoulderR[0], a.shoulder[0], w), lerp(pose.shoulderR[1], a.shoulder[1], w), lerp(pose.shoulderR[2], a.shoulder[2], w)];
      pose.elbowR = lerp(pose.elbowR, a.elbow, w);
    }
  }

  // ---- expression layer
  let fear = 0;
  for (const a of active(inst, 'expression', frame)) {
    fear = Math.max(fear, windowBlend(frame, a.start, a.end, a.blend ?? 15) * (a.fear ?? 1));
  }
  if (fear > 0) {
    // Shallow, quick breathing and a fine tremble.
    pose.chest = add(pose.chest, v(Math.sin(t * 7.5) * 0.012 * fear));
    pose.head = add(pose.head, v((noise1(t * 22) - 0.5) * 0.03 * fear, (noise1(t * 19 + 4) - 0.5) * 0.03 * fear));
  }

  // ---- laugh layer
  let laughMouth = 0;
  for (const a of active(inst, 'laugh', frame)) {
    if (frame < a.start || frame > a.end) continue;
    const k = smoothstep(a.start, a.start + (a.build ?? 60), frame) * (1 - smoothstep(a.end - 8, a.end, frame)) * (a.intensity ?? 1);
    // Bursts of 'ha's (~5 per second), grouped into breaths.
    const ha = Math.abs(Math.sin(t * Math.PI * 5.2));
    const breath = 0.6 + 0.4 * Math.sin(t * 1.9);
    const b = ha * breath * k;
    pose.chest = add(pose.chest, v(0.05 * b - 0.02 * k));
    pose.spine = add(pose.spine, v(0.03 * k));
    pose.head = add(pose.head, v(0.12 * k + 0.05 * b));
    pose.shoulderL = add(pose.shoulderL, v(0, 0, -0.06 * b));
    pose.shoulderR = add(pose.shoulderR, v(0, 0, 0.06 * b));
    laughMouth = Math.max(laughMouth, (0.35 + 0.6 * ha) * k);
  }

  // ---- lying down (bed): pitch the whole body back about the feet
  for (const a of active(inst, 'lie', frame)) {
    const lw = windowBlend(frame, a.start, a.end, a.transition ?? 12);
    if (lw <= 0) continue;
    pose.lie = Math.max(pose.lie ?? 0, lw);
    pose.position = [lerp(pose.position[0], a.at[0], lw), lerp(pose.position[1], a.at[1], lw), lerp(pose.position[2], a.at[2], lw)];
    pose.heading = lerpAngle(pose.heading, a.heading * DEG, lw);
    pose.hipsDrop = lerp(pose.hipsDrop, 0, lw);
    pose.hipL = pose.hipL.map((x) => x * (1 - lw)) as Vec3;
    pose.hipR = pose.hipR.map((x) => x * (1 - lw)) as Vec3;
    pose.kneeL *= 1 - lw;
    pose.kneeR *= 1 - lw;
    pose.ankleL = lerp(pose.ankleL, -0.5, lw);
    pose.ankleR = lerp(pose.ankleR, -0.5, lw);
    pose.spine = pose.spine.map((x) => x * (1 - lw)) as Vec3;
    pose.chest = pose.chest.map((x, i) => (i === 0 ? x * (1 - lw) : x)) as Vec3;
    if (a.still) {
      // Unnaturally still: no breathing, no micro head motion.
      pose.chest = v();
      pose.head = v();
      pose.neck = v();
      pose.hips = v();
      pose.shoulderL = v(0, 0, -0.06);
      pose.shoulderR = v(0, 0, 0.06);
    }
  }

  // ---- opt-in tremor (applied to the head here; hands via reach targets below would be too late, so arms shake at the shoulder)
  for (const a of active(inst, 'tremor', frame)) {
    const k = windowBlend(frame, a.start, a.end, a.blend ?? 12) * (a.amount ?? 1);
    if (k <= 0) continue;
    pose.head = add(pose.head, v((noise1(t * 21 + 2) - 0.5) * 0.035 * k, (noise1(t * 18 + 7) - 0.5) * 0.03 * k));
    pose.shoulderL = add(pose.shoulderL, v((noise1(t * 16 + 11) - 0.5) * 0.05 * k, 0, (noise1(t * 13 + 3) - 0.5) * 0.03 * k));
    pose.shoulderR = add(pose.shoulderR, v((noise1(t * 17 + 5) - 0.5) * 0.05 * k, 0, (noise1(t * 14 + 8) - 0.5) * 0.03 * k));
    pose.elbowL += (noise1(t * 19 + 1) - 0.5) * 0.06 * k;
    pose.elbowR += (noise1(t * 20 + 4) - 0.5) * 0.06 * k;
    pose.chest = add(pose.chest, v(Math.sin(t * 6.5) * 0.008 * k));
  }

  // ---- opt-in hi-fi face: gaze (eyes lead the head), brows, frown, grip
  if (def.face === 'hi' || def.hands === 'hi') {
    let gx = 0, gy = 0;
    // Micro-saccades: tiny held offsets that change every ~0.6-1.2 s.
    const slot = Math.floor((t + seed * 3) / (0.6 + seed * 0.6));
    gx += (hash(slot * 3.7 + seed) - 0.5) * 0.22;
    gy += (hash(slot * 5.3 + seed) - 0.5) * 0.12;
    const eyeYaw = (target: Vec3) => {
      const headY = P.legLen - pose.hipsDrop + P.torso + P.neck * 0.6 + P.head * 0.58;
      const dx = target[0] - pose.position[0], dz = target[2] - pose.position[2];
      const rel = lerpAngle(0, headingOf(dx, dz) - root.heading, 1);
      const pit = Math.atan2(target[1] - headY, Math.hypot(dx, dz));
      return [rel, pit] as const;
    };
    // While looking at something, the eyes reach the target before the head does.
    for (const a of active(inst, 'lookAt', frame)) {
      const bw = windowBlend(frame, a.start, a.end, a.blend ?? 15);
      const lead = windowBlend(frame, a.start, a.end, Math.max(2, (a.blend ?? 15) * 0.3));
      if (lead <= 0) continue;
      const [rel, pit] = eyeYaw(a.target);
      const maxYaw = (a.maxYaw ?? 85) * DEG;
      gx += ((clamp(rel, -maxYaw, maxYaw) * (lead - bw)) / (35 * DEG)) * -1;
      gy += (clamp(pit, -40 * DEG, 40 * DEG) * (lead - bw)) / (25 * DEG);
    }
    for (const a of active(inst, 'gaze', frame)) {
      const bw = windowBlend(frame, a.start, a.end, a.blend ?? 4) * (a.amount ?? 1);
      if (bw <= 0) continue;
      const [rel, pit] = eyeYaw(a.target);
      const hy = pose.head[1] + pose.neck[1] + pose.chest[1] + pose.spine[1] + pose.hips[1];
      const hp = pose.head[0] + pose.neck[0];
      gx = lerp(gx, clamp(-(rel - hy) / (35 * DEG), -1, 1), bw);
      gy = lerp(gy, clamp((pit - hp) / (25 * DEG), -1, 1), bw);
    }
    pose.gaze = [clamp(gx, -1, 1), clamp(gy, -1, 1)];
    let brow = 0, browIn = 0, frown = 0, squint = 0, wide = 0;
    for (const a of active(inst, 'face', frame)) {
      const bw = windowBlend(frame, a.start, a.end, a.blend ?? 12);
      if (bw <= 0) continue;
      brow += (a.brow ?? 0) * bw;
      browIn += (a.inner ?? 0) * bw;
      frown += (a.frown ?? 0) * bw;
      squint += (a.squint ?? 0) * bw;
      wide += (a.wide ?? 0) * bw;
    }
    pose.brow = brow + 0.35 * fear;
    pose.browIn = browIn + 0.5 * fear;
    pose.frown = frown;
    pose.squint = squint;
    pose.wide = Math.max(wide, 0.6 * fear);
    let gl = 0.22, gr = 0.22;
    for (const a of active(inst, 'grip', frame)) {
      const bw = windowBlend(frame, a.start, a.end, a.blend ?? 6);
      if (a.side === 'left') gl = lerp(gl, a.amount, bw);
      else gr = lerp(gr, a.amount, bw);
    }
    pose.gripL = gl;
    pose.gripR = gr;
  }

  // ---- face
  let speakMouth = 0;
  for (const a of active(inst, 'speak', frame)) {
    const i = frame - a.start;
    if (i < 0 || i >= a.envelope.length || frame > a.end) continue;
    // Peak-hold over 2 frames so syllables read at 30 fps.
    const e = Math.max(a.envelope[i] ?? 0, (a.envelope[i - 1] ?? 0) * 0.7);
    speakMouth = Math.max(speakMouth, Math.min(1, e * (a.gain ?? 1.15)));
    if (a.shape && a.shape[i] !== undefined) pose.mouthW = a.shape[i];
  }
  pose.mouth = Math.max(mouthFromDialogue(dialogue, inst.id, frame), 0.32 * fear, laughMouth, speakMouth);
  if (pose.mouth > 0) pose.head = add(pose.head, v(pose.mouth * 0.03));
  // Blink every ~3-5 s for ~4 frames.
  const bt = t + seed * 4;
  const period = 3.5 + seed * 1.5;
  const into = bt % period;
  pose.blink = (into < 0.13 ? Math.sin((into / 0.13) * Math.PI) : 0) * (1 - fear) * idleK;
  for (const a of active(inst, 'eyes', frame)) {
    pose.blink = Math.max(pose.blink, (a.closed ?? 1) * windowBlend(frame, a.start, a.end, a.blend ?? 4));
  }
  for (const a of active(inst, 'smile', frame)) {
    pose.smile = Math.max(pose.smile ?? 0, (a.amount ?? 1) * windowBlend(frame, a.start, a.end, a.blend ?? 10));
  }

  return pose;
}

/**
 * Uncanny layer for a "wrong" copy of a character: crooked head, shoulders
 * hitched up, and sudden small twitches held for a few frames.
 */
export function distortPose(pose: Pose, d: {tilt?: number; twitch?: number}, frame: number) {
  const tilt = (d.tilt ?? 28) * DEG;
  const tw = d.twitch ?? 1;
  const slot = Math.floor(frame / 3);
  const jerk = hash(slot * 1.93) > 0.72 ? 1 : 0;
  pose.head = add(pose.head, v((hash(slot * 2.7) - 0.5) * 0.5 * tw * jerk, (hash(slot * 3.1) - 0.5) * 0.6 * tw * jerk, tilt));
  pose.neck = add(pose.neck, v(-0.25, 0, tilt * 0.4));
  pose.shoulderL = add(pose.shoulderL, v(0, 0, -0.12));
  pose.shoulderR = add(pose.shoulderR, v(0, 0, 0.12));
  pose.elbowL += 0.15;
  pose.elbowR += 0.15;
}

/** World-space head position (approx.), used by tracking cameras. */
export function headPosition(pose: Pose, def: CharacterDef): Vec3 {
  const P = proportions(def);
  return [pose.position[0], P.legLen - pose.hipsDrop + P.torso + P.neck * 0.6 + P.head * 0.5, pose.position[2]];
}
