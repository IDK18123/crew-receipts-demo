import {OFFICE, OFFICE_DOOR, type MonitorSpec} from '../engine/environments/SecurityOffice';
import type {FeedCam} from '../engine/environments/surveillance';
import type {CameraShot, CharacterAction, CharacterInstance, EnvironmentSpec, LightSpec, SoundCue, SceneSpec, Vec2, Vec3} from '../engine/types';
import {nightShiftPart1} from './night-shift-part1';

/**
 * THE NIGHT SHIFT — Part 4 of 4 (15 s)
 *
 * Continues from Part 3. The guard runs back into the office: the chair is
 * empty, still turning. Every monitor shows him, standing motionless in a
 * different hallway. The centre monitor cuts to the office camera: something
 * that looks like him stands right behind him. He doesn't turn around. Static.
 * Next morning a different guard sits down for his shift. On the centre
 * monitor, the first guard is trapped inside the feed, beating on the lens.
 *
 * World: office + service corridor at the origin (as in Part 3). Six CCTV
 * locations sit far away; each feed brings its own lights (FeedCam.lights), so
 * they don't use the scene's six light slots.
 */

const MORNING = 270;
const CENTRE = OFFICE.screen(0, 1);
const p1Env = nightShiftPart1.environment;
const office = (id: string) => p1Env.lights.find((l) => l.id === id)!;

// ---------------------------------------------------------------- CCTV locations

interface Location {
  label: string;
  col: -1 | 0 | 1;
  row: 0 | 1;
  extra: NonNullable<EnvironmentSpec['extras']>[number];
  cam: FeedCam;
  /** Where his copy stands (x, z), facing the camera. */
  double: Vec2;
  doubleHeading: number;
}

const bulbLight = (o: Vec3, color: string, flicker: LightSpec['flicker'], seed: number, z = -0.9): Omit<LightSpec, 'id'> => ({
  position: [o[0], 2.15, o[2] + z],
  color,
  intensity: 1.8,
  range: 4.4,
  flicker,
  seed,
});

/** A standard hallway location at offset `o`: camera high in the near corner, looking down the hall. */
const hallway = (label: string, col: -1 | 0 | 1, row: 0 | 1, o: Vec3, params: Record<string, unknown>, lights: Omit<LightSpec, 'id'>[]): Location => ({
  label,
  col,
  row,
  extra: {type: 'hallway', offset: o, params},
  cam: {position: [o[0] + 0.7, 2.3, o[2] + 0.8], lookAt: [o[0], 1.05, o[2] - 1.6], fov: 50, lights: [...lights, {position: [o[0] + 0.6, 2.2, o[2] + 0.6], color: '#b8c4c8', intensity: 0.7, range: 2.6}]},
  double: [o[0] + 0.08, o[2] - 0.95],
  doubleHeading: 180,
});

const HB: Vec3 = [50, 0, 0];
const H2: Vec3 = [50, 0, 30];
const H3: Vec3 = [80, 0, 0];
const H4: Vec3 = [80, 0, 30];
const H5: Vec3 = [-50, 0, 0];
const H6: Vec3 = [-50, 0, 30];

const LOCATIONS: Location[] = [
  // Centre monitor: Hall B from Part 1, where it all started.
  hallway(
    'CAM 02  HALL B',
    0,
    1,
    HB,
    (p1Env.extras ?? []).find((x) => x.type === 'hallway')!.params!,
    [bulbLight(HB, '#c4bc9a', 'pulse', 5), {position: [HB[0], 1.4, -8.4], color: '#ffcf96', intensity: 2.0, range: 8, flicker: 'flicker', seed: 7}],
  ),
  hallway(
    'CAM 04  WING C',
    -1,
    1,
    H3,
    {length: 8, width: 2.3, height: 2.8, wallpaper: ['#454c52', '#3a4046'], floor: 'concrete', endDoor: {light: 'x', width: 0.9, open: 1.0}, sideDoors: [{side: -1, z: -5}], radiators: [{side: -1, z: -3}], bulbs: [{z: -1.8}]},
    [bulbLight(H3, '#c8ccc4', 'pulse', 11), {position: [H3[0], 1.4, -7.4], color: '#b8c8d0', intensity: 1.4, range: 7, flicker: 'steady'}],
  ),
  hallway(
    'CAM 06  STAIR 2',
    1,
    1,
    H2,
    {length: 7, width: 2.0, height: 2.6, wallpaper: ['#5a4a3e', '#4a3c32'], floor: 'boards', endDoor: null, sideDoors: [{side: 1, z: -3.5}], frames: [{side: -1, z: -2.8}], bulbs: [{z: -1.8}]},
    [bulbLight(H2, '#d0b890', 'flicker', 13)],
  ),
  hallway(
    'CAM 03  HALL B-2',
    -1,
    0,
    H5,
    {length: 9, width: 2.2, height: 2.7, wallpaper: ['#6a6250', '#585040'], floor: 'tiles', endDoor: {light: 'x', width: 1, open: 0.4}, frames: [{side: -1, z: -3}, {side: 1, z: -4.5}], bulbs: [{z: -1.8}]},
    [bulbLight(H5, '#c4bc9a', 'pulse', 17), {position: [H5[0], 1.4, -8.4], color: '#ffcf96', intensity: 1.6, range: 7, flicker: 'pulse', seed: 3}],
  ),
  {
    // Service corridor (same build as the one outside the office). Runs +Z.
    label: 'CAM 07  SERVICE',
    col: 0,
    row: 0,
    extra: {type: 'industrialCorridor', offset: H4, params: {x: 0, width: 2.4, height: 3.0, start: 0, end: 12, fixtures: [{z: 2.4}, {z: 6}, {z: 9.6}], sideDoors: [{side: 1, z: 5}]}},
    cam: {
      position: [H4[0] + 0.85, 2.45, H4[2] + 0.4],
      lookAt: [H4[0], 1.0, H4[2] + 3.0],
      fov: 50,
      lights: [
        {position: [H4[0], 2.8, H4[2] + 2.4], color: '#d4dcc4', intensity: 1.2, range: 4.5, flicker: 'fluorescent', seed: 21},
        {position: [H4[0], 2.8, H4[2] + 6], color: '#d4dcc4', intensity: 1.0, range: 4.5, flicker: 'fluorescent', seed: 22},
      ],
    },
    double: [H4[0] + 0.1, H4[2] + 1.85],
    doubleHeading: 0,
  },
  hallway(
    'CAM 05  ARCHIVE',
    1,
    0,
    H6,
    {length: 7, width: 1.7, height: 2.5, wallpaper: ['#5a3430', '#4a2a26'], floor: 'boards', endDoor: null, sideDoors: [{side: -1, z: -3.2}], bulbs: [{z: -1.8}]},
    [bulbLight(H6, '#d4b080', 'flicker', 19)],
  ),
];

const monitorFor = (l: Location): MonitorSpec => ({col: l.col, row: l.row, label: l.label, feed: l.cam});

// ---------------------------------------------------------------- the office camera and the trapped feed

/** CAM 01: high on the wall above the monitor bank, looking back into the office. */
const OFFICE_CAM: FeedCam = {
  position: [0.12, 2.42, -1.78],
  lookAt: [0.6, 1.5, 0.2],
  fov: 38,
  lights: [
    {position: [0, 2.5, -0.35], color: '#d4dcc4', intensity: 1.1, range: 4.8, flicker: 'fluorescent', seed: 1},
    {position: [0.3, 1.3, -1.0], color: '#86a4b4', intensity: 1.0, range: 2.4, flicker: 'pulse', seed: 2},
    {position: [0.7, 2.4, 1.1], color: '#8a96a8', intensity: 0.7, range: 2.4},
  ],
};

/** Morning: Hall B camera, with him right up against the lens. */
const TRAP_CAM: FeedCam = {
  position: [HB[0] + 0.12, 1.9, 1.15],
  lookAt: [HB[0] + 0.12, 1.48, -0.6],
  fov: 55,
  lights: [
    bulbLight(HB, '#c4bc9a', 'pulse', 5),
    {position: [HB[0], 1.4, -8.4], color: '#ffcf96', intensity: 2.0, range: 8, flicker: 'flicker', seed: 7},
    // The camera's own IR lamp, lighting his face.
    {position: [HB[0] + 0.12, 2.15, 1.3], color: '#b8c4c8', intensity: 1.1, range: 2.4},
  ],
};
/** Where his fists land: on the glass in front of the lens, either side of his face. */
const LENS: Vec3 = [HB[0] + 0.12, 1.86, 0.78];

const nightMonitors = LOCATIONS.map(monitorFor);
const officeCutMonitors = LOCATIONS.map((l) =>
  l.col === 0 && l.row === 1 ? {col: 0 as const, row: 1 as const, label: 'CAM 01  SECURITY', feed: OFFICE_CAM, fullStatic: [[246, 270]] as [number, number][]} : monitorFor(l),
);
const morningMonitors = LOCATIONS.map((l) => (l.col === 0 && l.row === 1 ? {...monitorFor(l), feed: TRAP_CAM} : monitorFor(l)));

// ---------------------------------------------------------------- lights

// Six real lights. Night: tube + CRT + blue fill + corridor emergency light.
// Morning: the tube stays, the fill and emergency light go, the second tube and
// daylight down the corridor come on. One extra zero-intensity light times the
// corridor tubes (dead at night, on in the morning).
const lights: LightSpec[] = [
  office('tube'),
  office('crt'),
  {...office('fill'), offAt: MORNING},
  {id: 'emergency', position: [2.0, 2.15, 4.5], color: '#c8ccd0', intensity: 0.85, range: 3.6, offAt: MORNING},
  {id: 'mFront', position: [0, 2.5, 1.2], color: '#e0e6d8', intensity: 1.0, range: 4.6, flicker: 'fluorescent', seed: 9, offAt: -1000, onAt: MORNING},
  {id: 'mDay', position: [1.0, 2.6, 3.4], color: '#dfe2dc', intensity: 1.5, range: 5.5, offAt: -1000, onAt: MORNING},
  {id: 'corrTubes', position: [1.0, 2.9, 6], color: '#000000', intensity: 0, range: 1, offAt: -1000, onAt: MORNING},
];

// ---------------------------------------------------------------- characters

const doubles: CharacterInstance[] = LOCATIONS.map((l, i) => ({
  id: `copy${i}`,
  character: 'guard',
  position: l.double,
  heading: l.doubleHeading,
  visible: [[0, MORNING]],
  actions: [
    {type: 'stand', start: 0, end: 450},
    {type: 'lookAt', start: -30, end: 480, target: l.cam.position, blend: 1},
  ],
}));

/** Morning: fists beating on the lens, alternating, while he screams. */
const hits: number[] = Array.from({length: 11}, (_, k) => 352 + k * 7);
const beating: CharacterAction[] = hits.map((s, k) => ({
  type: 'reach',
  start: s,
  end: s + 6,
  side: k % 2 ? 'left' : 'right',
  target: [LENS[0] + (k % 2 ? 0.17 : -0.17), LENS[1], LENS[2]],
  elbow: 0.3,
  blend: 3,
}));

const characters: CharacterInstance[] = [
  {
    // Him. Runs in from the corridor (frames 0–24 are his POV, so he is hidden).
    id: 'guard',
    character: 'guard',
    position: [1.0, 3.0],
    heading: 0,
    visible: [[24, MORNING]],
    props: [{item: 'radio', hand: 'left'}],
    actions: [
      {type: 'stand', start: 0, end: 450},
      {type: 'walk', start: 10, end: 62, to: [0.62, 0.42], stride: 0.85, ease: 'easeInOut'},
      {type: 'expression', start: -30, end: 480, fear: 1, blend: 1},
      // The empty, turning chair.
      {type: 'lookAt', start: 18, end: 100, target: [0, 0.75, -0.2], blend: 10},
      {type: 'flinch', start: 48, end: 80, strength: 0.6, decay: 20},
      {type: 'lookAround', start: 62, end: 96, amplitude: 30, speed: 1.3},
      // Steps up to the monitors and looks across them.
      {type: 'walk', start: 92, end: 124, to: [0.55, -0.15], stride: 0.5, ease: 'easeInOut'},
      {type: 'lookAt', start: 96, end: 178, target: [0, 1.2, -1.42], blend: 14},
      {type: 'lookAround', start: 128, end: 176, amplitude: 14, speed: 0.5},
      {type: 'lean', start: 118, end: 480, amount: 0.22, blend: 25},
      // Frozen, eyes on the centre monitor. He does not turn around.
      {type: 'lookAt', start: 176, end: 480, target: CENTRE, blend: 6},
    ],
  },
  {
    // The wrong one: same model, stretched, crooked, black-eyed. Only ever on CAM 01.
    id: 'wrong',
    character: 'guardWrong',
    position: [0.62, 0.48],
    heading: 0,
    visible: [[180, MORNING]],
    distort: {stretch: 1.15, tilt: 24, twitch: 1},
    actions: [
      {type: 'stand', start: 0, end: 450},
      {type: 'lookAt', start: 150, end: 236, target: [0.55, 1.55, -0.15], blend: 1},
      // Snaps its head up into the office camera, just before the picture goes.
      {type: 'lookAt', start: 232, end: 480, target: OFFICE_CAM.position, blend: 3},
      {type: 'lean', start: 150, end: 480, amount: 0.35, blend: 1},
    ],
  },
  {
    // The morning guard: comes in, sits, reads the log. Never looks up.
    id: 'dayGuard',
    character: 'dayGuard',
    position: [0.95, 1.9],
    heading: 15,
    visible: [[MORNING, 450]],
    actions: [
      {type: 'stand', start: MORNING, end: 450},
      {type: 'walk', start: MORNING, end: 322, to: [0.48, -0.34], stride: 0.68, ease: 'easeOut'},
      {type: 'walk', start: 322, end: 338, to: [0.03, -0.22], stride: 0.45, ease: 'easeInOut'},
      {type: 'turn', start: 332, end: 350, heading: 0},
      {type: 'sit', start: 340, end: 480, transition: 18, seatHeight: 0.47},
      {type: 'lookAt', start: MORNING, end: 330, target: [0.2, 1.3, -1.4], blend: 10},
      {type: 'lookAt', start: 345, end: 480, target: [0.62, 0.76, -1.04], blend: 20},
      {type: 'lean', start: 352, end: 480, amount: 0.28, blend: 20},
    ],
  },
  {
    // Him, inside the Hall B feed, pressed up against the camera.
    id: 'trapped',
    character: 'guard',
    position: [HB[0] + 0.12, 0.42],
    heading: 180,
    visible: [[MORNING, 450]],
    actions: [
      {type: 'stand', start: 0, end: 480},
      {type: 'expression', start: 0, end: 480, fear: 1, blend: 1},
      {type: 'lookAt', start: 0, end: 480, target: TRAP_CAM.position, blend: 1},
      {type: 'lean', start: 0, end: 480, amount: 0.35, blend: 1},
      {type: 'reach', start: 0, end: 480, side: 'left', target: [LENS[0] + 0.2, LENS[1] - 0.1, LENS[2] - 0.16], elbow: 1.0, blend: 1},
      {type: 'reach', start: 0, end: 480, side: 'right', target: [LENS[0] - 0.2, LENS[1] - 0.1, LENS[2] - 0.16], elbow: 1.0, blend: 1},
      ...beating,
    ],
  },
  ...doubles,
];

// ---------------------------------------------------------------- camera

/** Running POV: a few short linear segments so the camera bobs with each stride. */
const povRun = (): CameraShot[] => {
  const keys: Vec3[] = [
    [1.0, 1.63, 3.6],
    [0.97, 1.56, 3.32],
    [1.02, 1.64, 3.05],
    [0.96, 1.56, 2.78],
    [0.99, 1.62, 2.5],
  ];
  const look = (i: number): Vec3 => [0.1 + (i % 2) * 0.06, 0.8, -0.3];
  return keys.slice(1).map((to, i) => ({
    type: 'move',
    start: i * 6,
    end: (i + 1) * 6,
    from: {position: keys[i], lookAt: look(i), fov: 56},
    to: {position: to, lookAt: look(i + 1), fov: 56},
    ease: 'linear',
  }));
};

// ---------------------------------------------------------------- audio

const run: SoundCue[] = [
  // Running down the corridor (echo), then into the office.
  ...[2, 9, 16].map((s) => ({src: 'audio/footstep-echo.wav', start: s, volume: 0.9})),
  ...[24, 31, 38, 46, 55].map((s, i) => ({src: 'audio/footstep.wav', start: s, volume: 0.9 - i * 0.08})),
  ...[100, 116].map((s) => ({src: 'audio/footstep.wav', start: s, volume: 0.4})),
];

export const nightShiftPart4: SceneSpec = {
  id: 'NightShiftPart4',
  title: 'The Night Shift — Part 4',
  fps: 30,
  durationInFrames: 450,

  environment: {
    ...p1Env,
    lights,
    params: {
      ...p1Env.params,
      clock: '03:08:02',
      monitors: nightMonitors,
      radioOnDesk: false,
      doorOpen: {start: -100, end: -99, angle: 1.55},
      chairSpin: {start: -40, end: 240, turns: 1},
      phases: [
        {at: 180, params: {monitors: officeCutMonitors}},
        {
          at: MORNING,
          params: {
            clock: '07:42:18',
            monitors: morningMonitors,
            chairSpin: undefined,
            radioOnDesk: true,
            frontTubeLight: 'mFront',
          },
        },
      ],
    },
    extras: [
      ...LOCATIONS.map((l) => l.extra),
      {
        type: 'industrialCorridor',
        offset: [0, 0, 0],
        params: {
          x: 1.0,
          width: 2.4,
          height: 3.0,
          start: OFFICE_DOOR.z,
          end: 15,
          doorway: [OFFICE_DOOR.x0 - 0.06, OFFICE_DOOR.x1 + 0.06, OFFICE_DOOR.h + 0.06],
          fixtures: [13.5, 11, 8.5, 6, 3.5].map((z) => ({z, light: 'corrTubes'})),
          emergency: {side: 1, z: 4.5, light: 'emergency'},
          sideDoors: [
            {side: -1, z: 9.2},
            {side: 1, z: 12.4},
          ],
        },
      },
    ],
    fog: {...p1Env.fog, far: 14},
  },

  characters,

  dialogue: [
    // Screamed silently through the monitor: caption + mouth only, voice added externally.
    {speaker: 'trapped', text: 'HELP! PLEASE!', start: 380, end: 428, y: 74},
  ],

  camera: {
    handheld: 0.008,
    shots: [
      // 0–0.8 s: his POV, running back to the office door. The chair is empty, turning.
      ...povRun(),
      // 0.8–3.2 s: from inside the office. He bursts in past the empty chair.
      {
        type: 'move',
        start: 24,
        end: 96,
        from: {position: [-1.05, 1.3, -0.95], lookAt: [0.6, 1.1, 1.3], fov: 62},
        to: {position: [-1.0, 1.32, -0.9], lookAt: [0.45, 1.15, 0.6], fov: 62},
        ease: 'linear',
      },
      // 3.2–4.4 s: from the monitor bank, on his face as he looks up at the screens.
      {type: 'track', start: 96, end: 132, position: [0.25, 1.5, -1.05], target: 'guard', fov: 55, offset: [0, -0.1, 0]},
      // 4.4–6 s: across the monitors. Him, in every one.
      {
        type: 'move',
        start: 132,
        end: 180,
        from: {position: [-0.6, 1.2, -0.5], lookAt: [-0.6, 1.19, -1.42], fov: 58},
        to: {position: [0.6, 1.2, -0.5], lookAt: [0.6, 1.19, -1.42], fov: 58},
        ease: 'linear',
      },
      // 6–9 s: the centre monitor, now CAM 01 (this room). Slow push. Static.
      {
        type: 'move',
        start: 180,
        end: MORNING,
        from: {position: [0.0, 1.43, -0.4], lookAt: CENTRE, fov: 50},
        to: {position: [0.0, 1.425, -0.62], lookAt: CENTRE, fov: 46},
        ease: 'linear',
      },
      // 9–12 s: next morning. The day guard comes in and sits down.
      {
        type: 'move',
        start: MORNING,
        end: 360,
        from: {position: [-1.55, 1.55, -1.3], lookAt: [0.45, 0.95, 0.7], fov: 60},
        to: {position: [-1.5, 1.52, -1.22], lookAt: [0.4, 0.92, 0.6], fov: 58},
        ease: 'linear',
      },
      // 12–15 s: slow push past him into the centre monitor.
      {
        type: 'move',
        start: 360,
        end: 430,
        from: {position: [0.62, 1.52, 0.7], lookAt: CENTRE, fov: 50},
        to: {position: [0.03, 1.43, -0.45], lookAt: CENTRE, fov: 44},
        ease: 'easeInOut',
      },
      {type: 'fixed', start: 430, end: 450, position: [0.03, 1.43, -0.45], lookAt: CENTRE, fov: 44},
    ],
  },

  audio: {
    sfx: [
      // Night: drone, building dread, until the static cuts it all off.
      {src: 'audio/ambience-drone.wav', start: 0, volume: 0.4, duration: MORNING},
      {src: 'audio/vent-hum.wav', start: 0, volume: 0.35, duration: MORNING},
      {src: 'audio/fluorescent-buzz.wav', start: 0, volume: 0.25, duration: MORNING},
      {src: 'audio/riser.wav', start: 40, volume: 0.7, duration: MORNING - 40},
      ...run,
      {src: 'audio/chair-creak.wav', start: 0, volume: 0.6},
      {src: 'audio/sting-low.wav', start: 26, volume: 0.35},
      {src: 'audio/crt-static.wav', start: 132, volume: 0.3, duration: 48},
      {src: 'audio/whine.wav', start: 150, volume: 0.3},
      {src: 'audio/crt-static.wav', start: 180, volume: 0.35, duration: 66},
      {src: 'audio/sting-low.wav', start: 232, volume: 0.45},
      {src: 'audio/crt-burst.wav', start: 232, volume: 0.6},
      // The picture goes: hard static until the cut.
      {src: 'audio/crt-static.wav', start: 246, volume: 1.0, duration: 24},
      {src: 'audio/crt-burst.wav', start: 246, volume: 0.9},
      {src: 'audio/static-hit.wav', start: 264, volume: 0.8},
      // Morning: room tone and ventilation, footsteps, a chair.
      {src: 'audio/room-tone.wav', start: MORNING, volume: 0.45, duration: 440 - MORNING},
      {src: 'audio/vent-hum.wav', start: MORNING, volume: 0.4, duration: 440 - MORNING},
      {src: 'audio/fluorescent-buzz.wav', start: MORNING, volume: 0.15, duration: 440 - MORNING},
      ...[276, 294, 312, 326, 334].map((s) => ({src: 'audio/footstep.wav', start: s, volume: 0.45})),
      {src: 'audio/chair-sit.wav', start: 350, volume: 0.6},
      // The monitor: faint hiss, then muffled fists on the lens.
      {src: 'audio/crt-static.wav', start: 360, volume: 0.2, duration: 80},
      ...hits.map((s, k) => ({src: 'audio/bang-muffled.wav', start: s + 3, volume: 0.55 + (k % 3) * 0.1})),
      {src: 'audio/whine.wav', start: 380, volume: 0.15, duration: 60},
      // Cut to black.
      {src: 'audio/static-hit.wav', start: 434, volume: 1.0},
      {src: 'audio/crt-burst.wav', start: 434, volume: 0.9},
    ],
  },

  look: {fadeIn: 0, fadeOut: 0, cutToBlack: 440, staticBurst: [[264, MORNING], [434, 440]]},
};
