// Shared, deterministic timeline for picture and sound.
// Everything here is a pure function of time t (seconds), no Date/Math.random.

export const DURATION = 10;
export const FPS = 30;
export const FRAMES = DURATION * FPS; // 300
export const WIDTH = 1080;
export const HEIGHT = 1920;

// ---------------------------------------------------------------- math utils
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smoothstep = (e0, e1, x) => {
  const k = clamp((x - e0) / (e1 - e0));
  return k * k * (3 - 2 * k);
};
export const smootherstep = (e0, e1, x) => {
  const k = clamp((x - e0) / (e1 - e0));
  return k * k * k * (k * (k * 6 - 15) + 10);
};
export const easeOutCubic = (k) => 1 - Math.pow(1 - clamp(k), 3);
export const easeInOutCubic = (k) => {
  k = clamp(k);
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};
export const easeInOutSine = (k) => -(Math.cos(Math.PI * clamp(k)) - 1) / 2;

// Small deterministic PRNG.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth, deterministic 1D value noise built from sines (no state).
export function wobble(t, seed = 0) {
  return (
    Math.sin(t * 1.31 + seed * 12.9898) * 0.5 +
    Math.sin(t * 2.17 + seed * 78.233) * 0.3 +
    Math.sin(t * 3.73 + seed * 37.719) * 0.2
  );
}

// ------------------------------------------------------------- story beats
export const BEATS = {
  walkEnd: 2.0, // man is walking 0–2 s
  lidPop: 2.0, // coffee lid pops, liquid floats out
  confused: 2.35, // reaction starts
  shrug: 2.95,
  gravityPulse: 4.0, // the world lets go
  bigHit: 7.0, // camera pulls back
  manLift: 7.2, // man leaves the ground
  end: 10.0,
};

// --------------------------------------------------------------- walk model
// Integrates a speed profile numerically with a fixed step, so the result is
// identical on every machine and independent of frame rate.
export function makeWalk({ x0, z, speed, cadence, slowStart, slowEnd, dir = 1 }) {
  const STEP = 1 / 1200;
  const n = Math.ceil(DURATION / STEP) + 2;
  const xs = new Float64Array(n);
  const ph = new Float64Array(n);
  const amps = new Float64Array(n);
  let x = x0;
  let p = 0;
  for (let i = 0; i < n; i++) {
    const t = i * STEP;
    const ratio = 1 - smoothstep(slowStart, slowEnd, t);
    xs[i] = x;
    ph[i] = p;
    amps[i] = Math.pow(ratio, 0.8);
    x += dir * speed * ratio * STEP;
    p += 2 * Math.PI * cadence * Math.sqrt(ratio) * STEP;
  }
  const sample = (arr, t) => {
    const f = clamp(t, 0, DURATION) / STEP;
    const i = Math.floor(f);
    const k = f - i;
    return arr[i] + (arr[Math.min(i + 1, n - 1)] - arr[i]) * k;
  };
  const walk = (t) => ({ x: sample(xs, t), z, phase: sample(ph, t), amp: sample(amps, t), dir });
  // Heel strikes happen when sin(phase) = ±1 (one foot fully forward).
  walk.footsteps = [];
  for (let i = 1; i < n; i++) {
    const a = Math.floor((ph[i - 1] - Math.PI / 2) / Math.PI);
    const b = Math.floor((ph[i] - Math.PI / 2) / Math.PI);
    if (b > a && amps[i] > 0.22) {
      walk.footsteps.push({ t: i * STEP, foot: b % 2 === 0 ? 'L' : 'R', amp: amps[i], x: xs[i] });
    }
  }
  return walk;
}

// The protagonist: walks along the north sidewalk toward +X, stops ~2.4 s.
export const MAN_Z = 7.0;
export const manWalk = makeWalk({
  x0: -2.65,
  z: MAN_Z,
  speed: 1.3,
  cadence: 0.93,
  slowStart: 1.75,
  slowEnd: 2.45,
});

// A pedestrian on the south sidewalk walking toward -X, stops when it starts.
export const walkerWalk = makeWalk({
  x0: 9.5,
  z: -7.2,
  speed: 1.15,
  cadence: 0.9,
  slowStart: 4.25,
  slowEnd: 5.0,
  dir: -1,
});

// Man rises with gentle uniform "anti-gravity" acceleration from rest.
export function manLift(t) {
  const dt = Math.max(0, t - BEATS.manLift);
  return 0.5 * 1.05 * dt * dt + 0.1 * smoothstep(BEATS.manLift, BEATS.manLift + 0.6, t);
}

// While weightless he drifts gently out over the street (toward the road).
export function manDrift(t) {
  const k = smoothstep(BEATS.manLift + 0.1, 10.6, t);
  return { dx: 0.35 * k, dz: -1.55 * k };
}

// ------------------------------------------------------- floating schedule
// Shared by the scene (motion) and the audio (sync). t0 = lift-off time.
// accel: upward acceleration (m/s²); heavier things accelerate less.
export const FLOATERS = [
  { id: 'trash1', kind: 'trash', x: 2.7, z: 5.95, rotY: 0.3, t0: 4.05, accel: 1.6 },
  { id: 'carA', kind: 'car', type: 'sedan', color: '#b5302a', x: 6.4, z: 3.75, rotY: 0, t0: 4.2, accel: 0.95 },
  { id: 'cone1', kind: 'cone', x: 9.2, z: 1.3, rotY: 0, t0: 4.35, accel: 2.0 },
  { id: 'cone2', kind: 'cone', x: 10.1, z: 1.05, rotY: 0.4, t0: 4.48, accel: 2.1 },
  { id: 'carB', kind: 'car', type: 'taxi', color: '#e0a82e', x: 13.2, z: 3.75, rotY: 0, t0: 4.6, accel: 0.9 },
  { id: 'trash2', kind: 'trash', x: -4.4, z: 5.95, rotY: -0.2, t0: 4.7, accel: 1.5 },
  { id: 'newsbox', kind: 'newsbox', x: 4.6, z: 9.0, rotY: Math.PI, t0: 4.85, accel: 1.3 },
  { id: 'carC', kind: 'car', type: 'hatch', color: '#2f6f7a', x: 0.5, z: -3.75, rotY: Math.PI, t0: 4.95, accel: 0.9 },
  { id: 'bench', kind: 'bench', x: -6.0, z: 9.1, rotY: Math.PI, t0: 5.25, accel: 1.1 },
  { id: 'carD', kind: 'car', type: 'van', color: '#e8e6df', x: 4.0, z: -1.3, rotY: Math.PI, t0: 5.4, accel: 0.8 },
  { id: 'trash3', kind: 'trash', x: 8.6, z: -5.95, rotY: 0.1, t0: 5.55, accel: 1.5 },
  { id: 'carE', kind: 'car', type: 'sedan', color: '#283d63', x: -15.5, z: 3.75, rotY: 0, t0: 5.8, accel: 0.95 },
  { id: 'mailbox', kind: 'mailbox', x: 16.5, z: 5.85, rotY: 0, t0: 6.05, accel: 1.2 },
  { id: 'carF', kind: 'car', type: 'hatch', color: '#6d7f3a', x: 21.5, z: -3.75, rotY: Math.PI, t0: 6.25, accel: 0.9 },
  { id: 'carG', kind: 'car', type: 'sedan', color: '#d8d8d4', x: -22.0, z: -3.75, rotY: Math.PI, t0: 6.6, accel: 0.95 },
];

// Bystanders (also detailed humans).
export const BYSTANDERS = {
  phoneWoman: { x: -7.6, z: 8.7, rotY: Math.PI * 0.92, lift: 7.55 },
  oldMan: { x: 7.9, z: 8.9, rotY: -Math.PI * 0.62, lift: 8.25 },
  walker: { lift: 7.75 },
};

// Car alarm on carA once it starts drifting up.
export const CAR_ALARM = { start: 4.75, end: 6.9, carId: 'carA' };
