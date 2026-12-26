/**
 * Scene description format.
 *
 * A future video only needs a new `SceneSpec`: environment + characters +
 * actions + dialogue + camera + audio. Everything is expressed in frames
 * (at `fps`) and metres. All animation is evaluated as a pure function of the
 * frame number, so any frame can be rendered in isolation (required by Remotion
 * for parallel rendering and scrubbing in the Studio).
 */

export type Vec3 = [number, number, number];
export type Vec2 = [number, number];

export type Easing = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'hesitant';

// ---------------------------------------------------------------- lights

/** Named flicker patterns, all deterministic per frame. */
export type FlickerPattern = 'steady' | 'flicker' | 'dying' | 'strobe' | 'pulse' | 'fluorescent' | 'alarm' | 'hazard' | 'candle' | 'tv' | 'police';

export interface LightSpec {
  id: string;
  position: Vec3;
  /** Moving light: [frame, x, y, z] keys (overrides position while set). */
  path?: [number, number, number, number][];
  color: string;
  intensity: number;
  /** Distance at which the light fades to zero. */
  range: number;
  flicker?: FlickerPattern;
  /** Seed so two flickering lights don't flicker in sync. */
  seed?: number;
  /** Frame at which the light shuts off (stutters for a few frames first). */
  offAt?: number;
  /** Frame at which a switched-off light comes back on. */
  onAt?: number;
  /** Intensity multiplier keyframes [frame, level], linearly interpolated (e.g. a sunrise). */
  keys?: [number, number][];
}

// ---------------------------------------------------------------- environment

export interface FogSpec {
  color: string;
  near: number;
  far: number;
  /** Drifting fog sheets that move through the space. 0 disables them. */
  sheets?: number;
  sheetOpacity?: number;
  /** Drift velocity of the sheets in m/s (x, z). */
  drift?: Vec2;
  /** Axis-aligned volume the sheets are spawned in: [min, max]. */
  volume?: [Vec3, Vec3];
}

export interface EnvironmentSpec {
  /** Key into the environment registry (src/engine/environments/registry.ts). */
  type: string;
  /** Free-form params consumed by the environment builder. */
  params?: Record<string, unknown>;
  ambient: string;
  ambientIntensity?: number;
  fog: FogSpec;
  lights: LightSpec[];
  /** Colour behind everything (should usually match the fog colour). */
  background?: string;
  /**
   * Additional locations placed elsewhere in the world (e.g. 50 m away), out of
   * sight of the main camera. Used for surveillance feeds, windows, cutaways.
   */
  extras?: {type: string; offset: Vec3; params?: Record<string, unknown>}[];
  /** Colour keyframes (ambient / fog / background), interpolated between keys, e.g. night to dawn. */
  keys?: {at: number; ambient?: string; fog?: string; background?: string}[];
}

// ---------------------------------------------------------------- characters

export type CharacterAction =
  | {type: 'stand'; start: number; end: number}
  /** Walk from the current position to `to` (x, z). */
  | {type: 'walk'; start: number; end: number; to: Vec2; stride?: number; ease?: Easing; backward?: boolean; run?: boolean}
  /** Rotate the body to a heading in degrees (0 = facing -Z, i.e. away from a default camera). */
  | {type: 'turn'; start: number; end: number; heading: number; ease?: Easing}
  | {type: 'sit'; start: number; end: number; transition?: number; seatHeight?: number}
  /** Turn the head (and slightly the torso) towards a world point. */
  | {type: 'lookAt'; start: number; end: number; target: Vec3; blend?: number; maxYaw?: number}
  /** Nervous scanning of the surroundings. */
  | {type: 'lookAround'; start: number; end: number; amplitude?: number; speed?: number}
  /** Lean the upper body forward (0..1), arms come forward; optional head tilt in degrees. */
  | {type: 'lean'; start: number; end: number; amount?: number; tilt?: number; blend?: number}
  /** Aim an arm at a world point (reaching for an object). `amount` 0..1 = how far it extends. */
  | {type: 'reach'; start: number; end: number; side: 'left' | 'right'; target: Vec3; amount?: number; blend?: number; elbow?: number; local?: boolean; tremble?: number; ik?: boolean; follow?: (frame: number) => Vec3; twist?: number}
  /** Startle jolt: sharp attack at `start`, settles over `decay` frames. */
  | {type: 'flinch'; start: number; end: number; strength?: number; decay?: number}
  /** Facial / body emotion layer. fear: mouth falls open, no blinking, shallow breaths, tremble. */
  | {type: 'expression'; start: number; end: number; fear?: number; blend?: number}
  /** Laughter: shoulders and chest bounce, head tips back, mouth open. Builds over `build` frames. */
  | {type: 'laugh'; start: number; end: number; intensity?: number; build?: number}
  /** Eyelids: closed 0..1 (1 = shut) for the whole window, e.g. sleepers. */
  | {type: 'eyes'; start: number; end: number; closed?: number; blend?: number}
  /** Mouth driven by an audio loudness envelope (one value per frame from `start`). */
  | {type: 'speak'; start: number; end: number; envelope: number[]; gain?: number; shape?: number[]}
  /** Opt-in (hi-fi faces): eyes only, toward a world point; the head does not move. */
  | {type: 'gaze'; start: number; end: number; target: Vec3; blend?: number; amount?: number}
  /** Opt-in (hi-fi faces): brows (raise 0..1, inner -1 angry .. +1 grief), frown 0..1, squint 0..1, wide 0..1 (eyes open wide). */
  | {type: 'face'; start: number; end: number; brow?: number; inner?: number; frown?: number; squint?: number; wide?: number; blend?: number}
  /** Opt-in (hi-fi hands): finger curl 0 open .. 1 fist. */
  | {type: 'grip'; start: number; end: number; side: 'left' | 'right'; amount: number; blend?: number}
  /** Opt-in: fine involuntary tremor of hands and head (grief, shock), 0..1. */
  | {type: 'tremor'; start: number; end: number; amount?: number; blend?: number}
  /** Opt-in: unnaturally still: idle breathing, sway, micro head motion and blinking scaled down (amount 0..1). */
  | {type: 'still'; start: number; end: number; amount?: number; blend?: number}
  /** Opt-in: explicit arm pose (shoulder Euler YXZ in the chest frame, elbow bend), e.g. a phone held to the ear. */
  | {type: 'arm'; start: number; end: number; side: 'left' | 'right'; shoulder: Vec3; elbow: number; blend?: number}
  /** Lie on the back: `at` = where the feet rest (y = mattress + ~0.11), head toward `heading` (deg, head direction). */
  | {type: 'lie'; start: number; end: number; at: Vec3; heading: number; transition?: number; still?: boolean}
  /** A wide, closed-lip grin (0..1). */
  | {type: 'smile'; start: number; end: number; amount?: number; blend?: number}
  /** Crouch/kneel low (e.g. to touch the ground). */
  | {type: 'crouch'; start: number; end: number; amount?: number; blend?: number};

export interface CharacterInstance {
  id: string;
  /** Key into the character registry (src/engine/characters/registry.ts). */
  character: string;
  position: Vec2;
  /** Degrees. 0 = facing -Z. */
  heading: number;
  actions: CharacterAction[];
  /** Hand-held props, e.g. a radio. */
  props?: CharacterProp[];
  /** Frame ranges in which the character exists. Default: always. */
  visible?: [number, number][];
  /** Height of the floor the character stands on (e.g. an upper storey). Default 0. */
  elevation?: number;
  /** Opt-in: per-frame transform of the whole character (e.g. a miniature figure inside a moving object). Euler XYZ radians. */
  space?: (frame: number) => {position: Vec3; rotation: Vec3; scale: number | Vec3};
  /** Uncanny distortion: stretched body, crooked head, nervous twitching. */
  distort?: {stretch?: number; tilt?: number; twitch?: number};
  /** Opt-in: glowing eyes (unlit emissive), e.g. '#d1e4ec'. size scales the glow (default 1). */
  eyeGlow?: {color: string; size?: number; dy?: number; spread?: number};
}

export interface CharacterProp {
  /** bundle = a folded uniform carried flat in the hand (shown only while `active`, if given). */
  item: 'radio' | 'phone' | 'bundle' | 'key' | 'can' | 'wrench' | 'handset' | 'rag' | 'letter' | 'envelope' | 'suitcase' | 'flashlight';
  /** Bundle: cloth colour. */
  color?: string;
  hand: 'left' | 'right';
  /** Frame ranges where the prop's LED is lit (radio) or its screen is on (phone). */
  active?: [number, number][];
  /** Phone: show a live front-camera feed on the screen while active. */
  frontCamera?: boolean;
  /** Phone: front camera vertical field of view (degrees). */
  fov?: number;
  /** Phone: extra rotation of the phone in the hand [x, y, z] radians, to angle the screen. */
  tilt?: Vec3;
  /** Phone: position in the hand's frame (default slightly past the palm). */
  offset?: Vec3;
  /** Phone: lock-screen notification states while active ({at, lines}; lines null = time only). */
  notify?: {at: number; lines: string[] | null}[];
  /** Opt-in: custom screen content per frame (a canvas texture); null = screen off. Overrides notify/frontCamera. */
  screen?: (frame: number) => import('three').Texture | null;
  /** Opt-in: per-frame placement in the hand (overrides tilt / offset). */
  place?: (frame: number) => {tilt?: Vec3; offset?: Vec3};
}

// ---------------------------------------------------------------- dialogue

export interface DialogueLine {
  /** Character instance id, or null for narration (subtitle only, no mouth). */
  speaker: string | null;
  text: string;
  start: number;
  end: number;
  /** Optional voice-over clip in /public. */
  audio?: string;
  /** Show as subtitle (default true). */
  subtitle?: boolean;
  /** Cinematic captions: how the line is styled (narration, emergency alert, disturbing). */
  tone?: 'narration' | 'alert' | 'disturbing';
  /** Caption vertical position as % of frame height (default 66). Keep <= 80 for Reels UI. */
  y?: number;
}

// ---------------------------------------------------------------- camera

export interface CameraKey {
  position: Vec3;
  lookAt: Vec3;
  fov?: number;
  /** Opt-in: near clip plane in metres (default 0.05); small for macro shots. */
  near?: number;
  /** Opt-in: roll around the view axis in degrees (positive = image rotates clockwise). */
  roll?: number;
}

export type CameraShot =
  /** Classic survival-horror fixed angle. */
  | ({type: 'fixed'; start: number; end: number} & CameraKey)
  /** Slow cinematic move between two keys. */
  | {type: 'move'; start: number; end: number; from: CameraKey; to: CameraKey; ease?: Easing}
  /** Keep a fixed position but track a character's head. */
  | {type: 'track'; start: number; end: number; position: Vec3; target: string; fov?: number; offset?: Vec3; near?: number; roll?: number};

export interface CameraSpec {
  shots: CameraShot[];
  /** Subtle handheld drift, in metres. 0 = locked off. */
  handheld?: number;
  /** Opt-in: far clip plane (default fog.far + 2). */
  far?: number;
}

// ---------------------------------------------------------------- audio

export interface SoundCue {
  src: string;
  start: number;
  volume?: number;
  /** Trim length in frames. */
  duration?: number;
  /** Loop the file for the whole duration (beds). */
  loop?: boolean;
  /** Fade in / out over this many frames (avoids hard bed changes at cuts). */
  fadeIn?: number;
  fadeOut?: number;
  /** Ducking depth 0..1 under AudioSpec.duck (e.g. 0.5 = down to half while a voice speaks). */
  duck?: number;
}

export interface AudioSpec {
  ambience?: {src: string; volume?: number; fadeIn?: number; fadeOut?: number};
  sfx?: SoundCue[];
  /** Voice-activity curve [frame, 0..1] (linear between keys) for cues with `duck`. */
  duck?: [number, number][];
}

// ---------------------------------------------------------------- render look

export interface LookSpec {
  /** Internal 3D render resolution divisor relative to the output (4 → 270x480). */
  pixelation?: number;
  /** Vertex snapping grid (lower = more wobble). */
  vertexSnap?: number;
  /** 0..1 affine (non-perspective) texture warping. */
  affine?: number;
  /** Colour depth per channel (PS1 = 32 levels). */
  colorDepth?: number;
  /** Brightness multiplier before quantisation (phones are viewed bright: ~1.2–1.5). */
  exposure?: number;
  /** <1 lifts shadows, >1 crushes them. */
  gamma?: number;
  vignette?: number;
  grain?: number;
  /** Opt-in grade: 1 = untouched, 0 = greyscale. */
  saturation?: number;
  /** Opt-in multiplicative tint (CSS colour), applied after saturation. */
  tint?: string;
  /** Fade from / to black, frames. */
  fadeIn?: number;
  fadeOut?: number;
  /** Hard cut to black from this frame to the end. */
  cutToBlack?: number;
  /** Caption style: 'retro' (engine default, typewriter), 'cinematic' (Stay Asleep) or 'pixel' (LostPolygon default from 003 on). */
  captions?: 'retro' | 'cinematic' | 'pixel';
  /** Development viewport (behind-the-scenes renders): wireframe, clay, x-ray skeleton, or textured with the rig on top. */
  debug?: 'wire' | 'clay' | 'xray' | 'rig';
  /** Frame ranges where the whole frame is filled with TV static. */
  staticBurst?: [number, number][];
  /** Opt-in (008): a centred title card in the pixel caption font over black. */
  titleCard?: {lines: {text: string; size: number; color?: string; gap?: number; spacing?: number}[]; from?: number};
}

// ---------------------------------------------------------------- scene

/** Several scenes played back to back as one continuous video, with an optional score/bed spanning all of them. */
export interface EpisodeSpec {
  id: string;
  /** Opt-in: the spec holds functions (per-frame params), so render the in-bundle object, not Remotion's JSON copy of the props. */
  live?: boolean;
  title?: string;
  fps: number;
  width?: number;
  height?: number;
  scenes: SceneSpec[];
  audio?: AudioSpec;
}

export interface SceneSpec {
  id: string;
  /** Opt-in: the spec holds functions (per-frame params), so render the in-bundle object, not Remotion's JSON copy of the props. */
  live?: boolean;
  title?: string;
  fps: number;
  durationInFrames: number;
  width?: number;
  height?: number;
  environment: EnvironmentSpec;
  characters: CharacterInstance[];
  dialogue?: DialogueLine[];
  camera: CameraSpec;
  audio?: AudioSpec;
  look?: LookSpec;
  /** Opt-in (live specs): output frame -> the frame the scene is evaluated at (retiming, speed ramps; may be fractional). */
  timeMap?: (frame: number) => number;
  /** Opt-in: composition frame rate when it differs from `fps` (with timeMap; `fps` stays the evaluation rate). */
  outputFps?: number;
  /** Opt-in (with timeMap): evaluate the camera at the output frame instead of the retimed frame. */
  cameraAtOutput?: boolean;
}
