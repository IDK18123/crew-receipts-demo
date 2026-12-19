// Deterministic procedural sound design. Pure JS (no WebAudio needed), so the
// exact same samples are produced in the browser preview, the in-browser MP4
// exporter and the Node exporter. Events are derived from timeline.js.
import { DURATION, BEATS, FLOATERS, CAR_ALARM, manWalk, walkerWalk, mulberry32, clamp, smoothstep } from './timeline.js';

export const SAMPLE_RATE = 48000;

export function synthesizeAudio(sampleRate = SAMPLE_RATE) {
  const N = Math.round(DURATION * sampleRate);
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const sendL = new Float32Array(N); // reverb send
  const sendR = new Float32Array(N);
  const rand = mulberry32(2024);
  const sr = sampleRate;
  const TAU = Math.PI * 2;

  const put = (i, v, pan = 0, rev = 0.15) => {
    if (i < 0 || i >= N) return;
    const gl = Math.cos((pan + 1) * Math.PI / 4);
    const gr = Math.sin((pan + 1) * Math.PI / 4);
    L[i] += v * gl;
    R[i] += v * gr;
    sendL[i] += v * gl * rev;
    sendR[i] += v * gr * rev;
  };

  // Simple state-variable filter (Chamberlin) factory.
  const svf = () => {
    let low = 0, band = 0;
    return (x, fc, q = 0.7) => {
      const f = 2 * Math.sin(Math.PI * Math.min(fc, sr * 0.2) / sr);
      low += f * band;
      const high = x - low - band / q;
      band += f * high;
      return { low, band, high };
    };
  };
  const noise = () => rand() * 2 - 1;

  // --------------------------------------------------------- city ambience
  {
    const f1 = svf(), f2 = svf(), f3 = svf();
    let brown = 0;
    for (let i = 0; i < N; i++) {
      const t = i / sr;
      brown = brown * 0.985 + noise() * 0.06;
      const quiet = 1 - 0.55 * smoothstep(4.0, 5.5, t); // the world holds its breath
      const fc = 500 - 280 * smoothstep(4.0, 6.0, t);
      const rumble = f1(brown, fc).low * 0.3 * quiet;
      // distant traffic swells
      const sw = 0.5 + 0.5 * Math.sin(t * 0.7 + 1.3) * Math.sin(t * 0.31);
      const traffic = f2(noise(), 380 + 160 * Math.sin(t * 0.4), 1.2).band * 0.032 * sw * (1 - smoothstep(3.8, 5.0, t));
      // wind builds in the final act
      const wAmp = 0.01 + 0.11 * smoothstep(6.6, 9.6, t);
      const wind = f3(noise(), 500 + 1400 * smoothstep(6.8, 9.8, t) + 300 * Math.sin(t * 1.7), 0.9).band * wAmp;
      const fadeIn = smoothstep(0, 0.25, t);
      const fadeOut = 1 - smoothstep(9.55, 10.0, t);
      put(i, (rumble + traffic) * fadeIn * fadeOut, 0.15 * Math.sin(t * 0.5), 0.1);
      put(i, wind * fadeOut, 0.5 * Math.sin(t * 0.9), 0.3);
    }
  }

  // ------------------------------------------------------------------ birds
  for (const [t0, pan] of [[0.35, -0.6], [0.6, -0.55], [1.25, 0.5], [1.5, 0.55], [2.9, -0.3], [3.15, -0.35]]) {
    const s0 = Math.floor(t0 * sr);
    const len = Math.floor(0.11 * sr);
    let ph = 0;
    const base = 3200 + rand() * 1400;
    for (let k = 0; k < len; k++) {
      const u = k / len;
      const f = base * (1 + 0.35 * Math.sin(u * Math.PI)) + 600 * Math.sin(u * TAU * 3);
      ph += TAU * f / sr;
      put(s0 + k, Math.sin(ph) * Math.sin(Math.PI * u) ** 2 * 0.025, pan, 0.5);
    }
  }

  // ------------------------------------------------------- distant car horn
  {
    const s0 = Math.floor(1.15 * sr), len = Math.floor(0.35 * sr);
    const flt = svf();
    for (let k = 0; k < len; k++) {
      const t = k / sr;
      const v = (Math.sign(Math.sin(TAU * 415 * t)) + Math.sign(Math.sin(TAU * 523 * t))) * 0.5;
      const env = smoothstep(0, 0.02, t) * (1 - smoothstep(0.28, 0.35, t));
      put(s0 + k, flt(v, 900).low * env * 0.022, 0.7, 0.6);
    }
  }

  // -------------------------------------------------------------- footsteps
  const footstep = (t0, amp, pan, bright = 1) => {
    const s0 = Math.floor(t0 * sr);
    const len = Math.floor(0.16 * sr);
    const hp = svf();
    let ph = 0;
    for (let k = 0; k < len; k++) {
      const t = k / sr;
      const f = 95 * Math.exp(-t * 18) + 48;
      ph += TAU * f / sr;
      const thump = Math.sin(ph) * Math.exp(-t * 38);
      const click = hp(noise(), 2400 * bright, 0.8).high * Math.exp(-t * 90);
      const scuff = hp(noise(), 900, 0.6).band * Math.exp(-t * 22) * 0.25;
      put(s0 + k, (thump * 0.75 + click * 0.45 + scuff) * amp, pan, 0.12);
    }
  };
  for (const s of manWalk.footsteps) footstep(s.t, 0.5 * s.amp, s.foot === 'L' ? -0.12 : 0.12);
  for (const s of walkerWalk.footsteps) footstep(s.t, 0.06 * s.amp, -0.4, 1.3);

  // ----------------------------------------------------- lid pop + liquid
  {
    const s0 = Math.floor(BEATS.lidPop * sr);
    const flt = svf();
    let ph = 0;
    for (let k = 0; k < Math.floor(0.09 * sr); k++) {
      const t = k / sr;
      ph += TAU * (500 + 1400 * (t / 0.09)) / sr;
      const pop = Math.sin(ph) * Math.exp(-t * 55) * 0.6;
      const snap = flt(noise(), 2600, 2).band * Math.exp(-t * 120) * 0.9;
      put(s0 + k, pop + snap, 0.1, 0.3);
    }
    // the bloop: liquid leaves the cup, pitch rises with a wobble
    const b0 = Math.floor((BEATS.lidPop + 0.04) * sr);
    ph = 0;
    const blen = Math.floor(0.55 * sr);
    for (let k = 0; k < blen; k++) {
      const t = k / sr;
      const f = 170 + 380 * (1 - Math.exp(-t * 6)) + 30 * Math.sin(t * TAU * 9);
      ph += TAU * f / sr;
      const env = smoothstep(0, 0.03, t) * Math.exp(-t * 5);
      put(b0 + k, (Math.sin(ph) + 0.25 * Math.sin(ph * 2.01)) * env * 0.24, 0.05, 0.35);
    }
    // little liquid blips while it wobbles in the air
    for (let n = 0; n < 16; n++) {
      const t0 = BEATS.lidPop + 0.25 + n * 0.11 + rand() * 0.05;
      const s1 = Math.floor(t0 * sr);
      const f0 = 380 + rand() * 520;
      let p = 0;
      for (let k = 0; k < Math.floor(0.05 * sr); k++) {
        const t = k / sr;
        p += TAU * f0 * (1 + 2.2 * t / 0.05) / sr;
        put(s1 + k, Math.sin(p) * Math.exp(-t * 70) * 0.05 * (1 - n / 20), (rand() - 0.5) * 0.4, 0.4);
      }
    }
  }

  // ---------------------------------------------- mystery shimmer + bells
  {
    const s0 = Math.floor(2.05 * sr), s1 = Math.floor(4.2 * sr);
    const freqs = [1318.5, 1975.5, 2637.0, 3135.9];
    for (let i = s0; i < s1; i++) {
      const t = i / sr;
      const env = smoothstep(2.05, 2.6, t) * (1 - smoothstep(3.7, 4.2, t));
      let v = 0;
      freqs.forEach((f, n) => { v += Math.sin(TAU * f * t + n) * (0.5 + 0.5 * Math.sin(t * (3 + n * 1.3))); });
      put(i, v * env * 0.006, Math.sin(t * 2.0) * 0.6, 0.8);
    }
    for (const [t0, f] of [[2.55, 659.3], [2.85, 987.8], [3.3, 932.3]]) {
      const b = Math.floor(t0 * sr);
      for (let k = 0; k < Math.floor(1.2 * sr); k++) {
        const t = k / sr;
        const env = Math.exp(-t * 3.2) * smoothstep(0, 0.004, t);
        const v = Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 6) + 0.2 * Math.sin(TAU * f * 5.4 * t) * Math.exp(-t * 10);
        put(b + k, v * env * 0.035, 0.25, 0.7);
      }
    }
  }

  // -------------------------------------------------- gravity pulse at 4 s
  {
    // reverse-swell into the pulse
    const flt = svf();
    for (let i = Math.floor(3.35 * sr); i < Math.floor(4.0 * sr); i++) {
      const t = i / sr;
      const k = smoothstep(3.35, 4.0, t);
      put(i, flt(noise(), 300 + 2500 * k, 1.2).band * k * k * 0.12, 0, 0.4);
    }
    const s0 = Math.floor(BEATS.gravityPulse * sr);
    let ph = 0;
    const len = Math.floor(2.2 * sr);
    const f2 = svf();
    for (let k = 0; k < len; k++) {
      const t = k / sr;
      ph += TAU * (30 + 40 * Math.exp(-t * 3)) / sr;
      const sub = Math.sin(ph) * Math.exp(-t * 1.6) * smoothstep(0, 0.01, t);
      const whomp = f2(noise(), 180 + 400 * Math.exp(-t * 4), 1.5).low * Math.exp(-t * 2.5);
      put(s0 + k, sub * 0.55 + whomp * 0.35, 0, 0.35);
    }
  }

  // ------------------------------------------------------- riser 4 → 7 s
  {
    const f1 = svf();
    let p1 = 0, p2 = 0, p3 = 0;
    for (let i = Math.floor(4.0 * sr); i < Math.floor(7.0 * sr); i++) {
      const t = i / sr;
      const k = (t - 4.0) / 3.0;
      const f = 55 * Math.pow(2, k * 1.2);
      p1 += TAU * f / sr;
      p2 += TAU * f * 1.006 / sr;
      p3 += TAU * f * 1.5 / sr;
      const saw = (p) => ((p / TAU) % 1) * 2 - 1;
      const tone = f1(saw(p1) + saw(p2) + 0.6 * saw(p3), 300 + 2200 * k * k, 0.9).low;
      const env = smoothstep(4.0, 5.0, t) * (0.25 + 0.75 * k * k) * (1 - smoothstep(6.93, 7.0, t));
      put(i, tone * env * 0.06, 0.2 * Math.sin(t * 3), 0.45);
    }
  }

  // ---------------------------------------------- per-object lift-off sfx
  const pans = (x) => clamp(x / 12, -0.8, 0.8);
  for (const f of FLOATERS) {
    const s0 = Math.floor(f.t0 * sr);
    const pan = pans(f.x - 0.5);
    const dist = Math.hypot(f.x - 0.5, f.z - 4);
    const g = clamp(1.6 / (0.6 + dist * 0.18), 0.12, 1);
    if (f.kind === 'car') {
      // suspension releases: thunk + metal groan + spring ring
      const flt = svf(), bp = svf();
      let ph = 0;
      const len = Math.floor(1.1 * sr);
      const groanF = 70 + rand() * 30;
      for (let k = 0; k < len; k++) {
        const t = k / sr;
        ph += TAU * (groanF + 25 * Math.sin(t * 7) + 15 * t) / sr;
        const saw = ((ph / TAU) % 1) * 2 - 1;
        const groan = bp(saw, 700 + 300 * Math.sin(t * 5), 3).band * smoothstep(0, 0.1, t) * Math.exp(-t * 2.4);
        const thunk = flt(noise(), 220, 1).low * Math.exp(-t * 18) * 2.2;
        const ring = (Math.sin(TAU * 223 * t) + 0.6 * Math.sin(TAU * 561 * t) + 0.4 * Math.sin(TAU * 893 * t)) * Math.exp(-t * 7);
        put(s0 + k, (groan * 0.12 + thunk * 0.25 + ring * 0.045) * g, pan, 0.4);
      }
    } else if (f.kind === 'trash') {
      const partials = [523, 1187, 1843, 2651, 3420];
      const len = Math.floor(1.0 * sr);
      const flt = svf();
      for (let k = 0; k < len; k++) {
        const t = k / sr;
        let v = 0;
        partials.forEach((p, n) => { v += Math.sin(TAU * p * t * (1 + 0.002 * n)) * Math.exp(-t * (4 + n * 2.5)) / (n + 1); });
        const rattle = flt(noise(), 3000, 1.5).band * Math.exp(-t * 14) * (0.6 + 0.4 * Math.sin(t * 90));
        put(s0 + Math.floor(0.08 * sr) + k, (v * 0.16 + rattle * 0.2) * g, pan, 0.45);
      }
    } else if (f.kind === 'cone') {
      const flt = svf();
      for (let k = 0; k < Math.floor(0.12 * sr); k++) {
        const t = k / sr;
        put(s0 + k, flt(noise(), 850, 4).band * Math.exp(-t * 45) * 0.5 * g, pan, 0.3);
      }
    } else if (f.kind === 'bench') {
      const bp = svf();
      let ph = 0;
      for (let k = 0; k < Math.floor(0.7 * sr); k++) {
        const t = k / sr;
        ph += TAU * (110 + 40 * Math.sin(t * 13)) / sr;
        const saw = ((ph / TAU) % 1) * 2 - 1;
        const creak = bp(saw * (0.6 + 0.4 * Math.sin(t * 60)), 750, 4).band;
        put(s0 + k, creak * Math.sin(Math.PI * k / (0.7 * sr)) * 0.12 * g, pan, 0.4);
      }
    } else {
      // metal box clank
      for (let k = 0; k < Math.floor(0.6 * sr); k++) {
        const t = k / sr;
        const v = Math.sin(TAU * 410 * t) * Math.exp(-t * 9) + 0.6 * Math.sin(TAU * 977 * t) * Math.exp(-t * 14) + 0.3 * noise() * Math.exp(-t * 60);
        put(s0 + k, v * 0.12 * g, pan, 0.4);
      }
    }
  }

  // ---------------------------------------------------------------- alarm
  {
    const car = FLOATERS.find((f) => f.id === CAR_ALARM.carId);
    const flt = svf();
    let ph = 0;
    for (let i = Math.floor(CAR_ALARM.start * sr); i < Math.floor(CAR_ALARM.end * sr); i++) {
      const t = i / sr;
      const dt = t - CAR_ALARM.start;
      const hi = Math.floor(dt / 0.26) % 2 === 0;
      const f = (hi ? 1480 : 1110) * (1 - 0.015 * dt); // slight doppler as it rises away
      ph += TAU * f / sr;
      const sq = Math.sign(Math.sin(ph)) * 0.6 + Math.sin(ph) * 0.4;
      const rise = car.t0 < t ? 0.5 * car.accel * (t - car.t0) ** 2 : 0;
      const env = smoothstep(CAR_ALARM.start, CAR_ALARM.start + 0.05, t) * (1 - smoothstep(CAR_ALARM.end - 0.3, CAR_ALARM.end, t)) / (1 + rise * 0.25);
      put(i, flt(sq, 2200).low * env * 0.03, 0.45, 0.6);
    }
  }

  // ------------------------------------------------------- big hit at 7 s
  {
    const s0 = Math.floor(BEATS.bigHit * sr);
    const len = Math.floor(3.0 * sr);
    let ph = 0;
    const crash = svf(), brass = svf();
    const chord = [73.42, 110.0, 146.83, 174.61];
    const ps = chord.map(() => 0);
    for (let k = 0; k < len; k++) {
      const t = k / sr;
      ph += TAU * (36 + 30 * Math.exp(-t * 5)) / sr;
      const sub = Math.sin(ph) * Math.exp(-t * 1.1) * smoothstep(0, 0.008, t);
      const cr = crash(noise(), 3500 * Math.exp(-t * 1.2) + 300, 0.7).low * Math.exp(-t * 2.2);
      let b = 0;
      chord.forEach((f, n) => {
        ps[n] += TAU * f * (1 + 0.003 * (n - 1.5)) / sr;
        b += ((ps[n] / TAU) % 1) * 2 - 1;
      });
      const braam = brass(b, 300 + 900 * Math.exp(-t * 1.5), 0.8).low * smoothstep(0, 0.06, t) * Math.exp(-t * 1.3);
      put(s0 + k, sub * 0.7 + cr * 0.22 + braam * 0.1, 0, 0.55);
    }
  }

  // --------------------------------------------- awe pad + pullback whoosh
  {
    const chord = [146.83, 220.0, 349.23, 440.0, 659.25];
    const ps = chord.map(() => [0, 0]);
    const flt = [svf(), svf()];
    const wh = svf();
    for (let i = Math.floor(7.0 * sr); i < N; i++) {
      const t = i / sr;
      const env = smoothstep(7.1, 8.6, t) * (1 - smoothstep(9.4, 10.0, t));
      const out = [0, 0];
      chord.forEach((f, n) => {
        for (const c of [0, 1]) {
          ps[n][c] += TAU * f * (1 + (c ? 0.004 : -0.004) + 0.0015 * Math.sin(t * 4 + n)) / sr;
          out[c] += ((ps[n][c] / TAU) % 1) * 2 - 1;
        }
      });
      const fc = 600 + 900 * smoothstep(7.5, 9.5, t);
      const l = flt[0](out[0], fc, 0.7).low * env * 0.035;
      const r = flt[1](out[1], fc, 0.7).low * env * 0.035;
      L[i] += l; R[i] += r; sendL[i] += l * 0.6; sendR[i] += r * 0.6;
      const wk = smoothstep(7.0, 7.4, t) * (1 - smoothstep(8.2, 9.4, t));
      put(i, wh(noise(), 300 + 1800 * smoothstep(7.0, 8.6, t), 1.4).band * wk * 0.14, -0.3 + 0.6 * smoothstep(7, 9, t), 0.3);
    }
    // final glint
    const g0 = Math.floor(9.15 * sr);
    for (let k = 0; k < Math.floor(0.85 * sr); k++) {
      const t = k / sr;
      const env = smoothstep(0, 0.01, t) * Math.exp(-t * 3.5);
      put(g0 + k, (Math.sin(TAU * 1760 * t) + 0.5 * Math.sin(TAU * 2637 * t)) * env * 0.02, 0.3, 0.9);
    }
  }

  // ------------------------------------------------- reverb (Schroeder/Freeverb-lite)
  const reverb = (input, out, spread) => {
    const combs = [1557, 1617, 1491, 1422, 1277, 1356].map((d) => ({ buf: new Float32Array(Math.round((d + spread) * sr / 44100)), idx: 0, store: 0 }));
    const aps = [556, 441, 341].map((d) => ({ buf: new Float32Array(Math.round((d + spread) * sr / 44100)), idx: 0 }));
    const fb = 0.84, damp = 0.25;
    for (let i = 0; i < N; i++) {
      const x = input[i] * 0.3;
      let y = 0;
      for (const c of combs) {
        const o = c.buf[c.idx];
        c.store = o * (1 - damp) + c.store * damp;
        c.buf[c.idx] = x + c.store * fb;
        c.idx = (c.idx + 1) % c.buf.length;
        y += o;
      }
      for (const a of aps) {
        const o = a.buf[a.idx];
        const v = -y + o;
        a.buf[a.idx] = y + o * 0.5;
        a.idx = (a.idx + 1) % a.buf.length;
        y = v;
      }
      out[i] += y * 0.55;
    }
  };
  reverb(sendL, L, 0);
  reverb(sendR, R, 23);

  // ---------------------------------------------------------------- master
  let peak = 0;
  for (let i = 0; i < N; i++) {
    const t = i / sr;
    const fade = smoothstep(0, 0.02, t) * (1 - smoothstep(9.9, 10.0, t));
    L[i] = Math.tanh(L[i] * 1.2) * fade;
    R[i] = Math.tanh(R[i] * 1.2) * fade;
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const norm = peak > 0 ? 0.79 / peak : 1; // -2 dBFS sample peak (headroom for AAC overshoot)
  for (let i = 0; i < N; i++) { L[i] *= norm; R[i] *= norm; }
  return { sampleRate: sr, left: L, right: R, length: N };
}

// 16-bit PCM WAV encoder (used by the Node exporter and the "download audio" button).
export function encodeWav({ sampleRate, left, right }) {
  const n = left.length;
  const buf = new ArrayBuffer(44 + n * 4);
  const dv = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); w(8, 'WAVE');
  w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, sampleRate, true); dv.setUint32(28, sampleRate * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
  w(36, 'data'); dv.setUint32(40, n * 4, true);
  let o = 44;
  for (let i = 0; i < n; i++) {
    dv.setInt16(o, Math.max(-1, Math.min(1, left[i])) * 32767, true);
    dv.setInt16(o + 2, Math.max(-1, Math.min(1, right[i])) * 32767, true);
    o += 4;
  }
  return buf;
}
