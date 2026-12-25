#!/usr/bin/env python3
"""
008 The Last Train: offline soundtrack. Builds six stems and a master from the timeline the
scene file exports (public/audio/train/timeline.json), the prepped voices, the generated SFX and
an original score synthesised here (no samples, no loops).

    node_modules/.bin/esbuild scripts/dump-train.ts --bundle --platform=node --format=esm --outfile=out/dump-train.mjs --log-level=error
    node out/dump-train.mjs > public/audio/train/timeline.json
    python3 scripts/mix-train.py            # -> out/train-mix/{dialogue,narration,music,ambience,sfx,psych}.wav + master.wav

Stems are written at the master's gain (pre-limiter), so they sum to the master. The master is
then normalised to -14 LUFS integrated with a -1 dBTP ceiling by scripts/... (ffmpeg loudnorm, two
passes, linear mode) in finish().

Everything is deterministic (fixed seeds).
"""
import json, os, subprocess, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, 'public/audio/train')
OUT = os.path.join(ROOT, 'out/train-mix')
SR = 48000
TL = json.load(open(os.path.join(A, 'timeline.json')))
T = TL['total']
N = int(T * SR) + SR
VO, CUT = TL['VO'], TL['CUT']
SIL, IMPACT, BRAKE, STOP, DOORS, BUZZ = TL['SILENCE'], TL['IMPACT'], TL['BRAKE'], TL['STOP'], TL['DOORS_OPEN'], TL['BUZZ']
rng = np.random.default_rng(8)

# ---------------------------------------------------------------- io + dsp


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()


def sfx(name):
    return load(os.path.join(A, 'sfx', name + '.mp3'))


def voice(name):
    return load(os.path.join(A, name + '.wav'))


def write(path, x):
    x = np.clip(x, -1, 1)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-c:a', 'pcm_s24le', path], input=x.astype(np.float32).tobytes(), check=True)


def stem():
    return np.zeros((N, 2), np.float32)


def place(dst, x, t, gain=1.0, pan=0.0, fade_in=0.0, fade_out=0.0, dur=None, loop=False):
    """Add x at time t (s), constant-power pan (-1 L .. 1 R), optional trim/loop and fades."""
    s0 = int(round(t * SR))
    if dur is not None:
        n = int(dur * SR)
        if loop and len(x) < n:
            x = np.concatenate([x] * (n // len(x) + 1))
        x = x[:n]
    x = x.copy()
    n = len(x)
    if fade_in > 0:
        k = min(n, int(fade_in * SR))
        x[:k] *= np.linspace(0, 1, k)[:, None] ** 2
    if fade_out > 0:
        k = min(n, int(fade_out * SR))
        x[n - k:] *= np.linspace(1, 0, k)[:, None] ** 2
    a = (pan + 1) * np.pi / 4
    x[:, 0] *= np.cos(a) * 1.4142
    x[:, 1] *= np.sin(a) * 1.4142
    if s0 < 0:
        x = x[-s0:]
        s0 = 0
    e = min(len(dst), s0 + len(x))
    if e > s0:
        dst[s0:e] += gain * x[:e - s0]


def loop_bed(x, t0, t1, gain, fade=1.0, xfade=1.5):
    """A seamless bed: the file crossfaded with itself, trimmed to [t0, t1]."""
    n = int((t1 - t0) * SR)
    xf = int(xfade * SR)
    seg = x[: len(x) - xf]
    out = np.zeros((n + len(x), 2), np.float32)
    pos = 0
    ramp = np.linspace(0, 1, xf)[:, None]
    while pos < n:
        y = x.copy()
        y[:xf] *= ramp if pos > 0 else 1
        y[-xf:] *= 1 - ramp
        out[pos:pos + len(y)] += y
        pos += len(seg)
    return out[:n]


def onepole_lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x)
    acc = np.zeros(x.shape[1], np.float32)
    # Vectorised enough for our lengths via cumulative trick is overkill; plain loop on blocks.
    for i in range(len(x)):
        acc = (1 - a) * x[i] + a * acc
        y[i] = acc
    return y


def fft_lp(x, fc, order=2):
    """Zero-phase low-pass in the frequency domain (smooth Butterworth-like magnitude)."""
    n = len(x)
    X = np.fft.rfft(x, axis=0)
    f = np.fft.rfftfreq(n, 1 / SR)
    H = 1 / np.sqrt(1 + (f / fc) ** (2 * order))
    return np.fft.irfft(X * H[:, None], n=n, axis=0).astype(np.float32)


def fft_hp(x, fc, order=2):
    n = len(x)
    X = np.fft.rfft(x, axis=0)
    f = np.fft.rfftfreq(n, 1 / SR) + 1e-9
    H = 1 / np.sqrt(1 + (fc / f) ** (2 * order))
    return np.fft.irfft(X * H[:, None], n=n, axis=0).astype(np.float32)


def conv(x, ir):
    n = len(x) + len(ir) - 1
    m = 1 << (n - 1).bit_length()
    out = np.empty((n, 2), np.float32)
    for c in range(2):
        out[:, c] = np.fft.irfft(np.fft.rfft(x[:, c], m) * np.fft.rfft(ir[:, c], m), m)[:n]
    return out


def make_ir(rt60, pre=0.012, bright=6000, seed=1, metal=0.0):
    r = np.random.default_rng(seed)
    n = int(rt60 * 1.2 * SR)
    t = np.arange(n) / SR
    env = 10 ** (-3 * t / rt60)
    ir = r.standard_normal((n, 2)).astype(np.float32) * env[:, None]
    ir = fft_lp(ir, bright, 1)
    if metal > 0:
        # A few strong early reflections, like a metal carriage.
        for d, g in [(0.0043, 0.6), (0.0071, 0.45), (0.0113, 0.35), (0.0167, 0.25)]:
            k = int(d * SR)
            ir[k, 0] += g * metal
            ir[k + 7, 1] += g * metal
    k = int(pre * SR)
    ir = np.concatenate([np.zeros((k, 2), np.float32), ir])
    ir /= np.sqrt(np.sum(ir ** 2) / 2) + 1e-9
    return ir


IR_CAR = make_ir(0.55, bright=4500, seed=2, metal=1.0)
IR_PA = make_ir(1.3, pre=0.02, bright=5000, seed=3, metal=0.6)
IR_STATION = make_ir(3.2, pre=0.035, bright=3500, seed=4)
IR_MUSIC = make_ir(4.5, pre=0.03, bright=5500, seed=5)
IR_SMALL = make_ir(0.3, bright=7000, seed=6)


def wet(x, ir, mix):
    y = conv(x, ir)[: len(x)]
    return x * (1 - mix) + y * mix


def env_follow(x, attack=0.01, release=0.25):
    """Smoothed mono level of a stem (for ducking)."""
    m = np.abs(x).mean(axis=1)
    hop = 240
    blocks = m[: len(m) // hop * hop].reshape(-1, hop).max(axis=1)
    out = np.zeros_like(blocks)
    a_at = np.exp(-hop / (attack * SR))
    a_re = np.exp(-hop / (release * SR))
    acc = 0.0
    for i, v in enumerate(blocks):
        acc = a_at * acc + (1 - a_at) * v if v > acc else a_re * acc + (1 - a_re) * v
        out[i] = acc
    full = np.repeat(out, hop)
    return np.pad(full, (0, len(m) - len(full)), mode='edge')


def automation(points, n=N):
    """Piecewise-linear gain curve from [(t, g), ...]."""
    ts = np.array([p[0] for p in points]) * SR
    gs = np.array([p[1] for p in points])
    return np.interp(np.arange(n), ts, gs).astype(np.float32)


# ---------------------------------------------------------------- synthesis (the score)

def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def tvec(dur):
    return np.arange(int(dur * SR)) / SR


def adsr(n, a, r, sus=1.0):
    e = np.ones(n, np.float32) * sus
    ka, kr = min(n, int(a * SR)), min(n, int(r * SR))
    e[:ka] = np.linspace(0, sus, ka) ** 1.5 if ka else e[:ka]
    if kr:
        e[n - kr:] *= np.linspace(1, 0, kr) ** 1.5
    return e


def stereo(m, width=0.0, seed=0):
    """Mono -> stereo with a little decorrelation (tiny delay on one side)."""
    d = int(0.0007 * SR * (1 + seed % 3)) if width else 0
    l = m
    r = np.concatenate([np.zeros(d, np.float32), m[: len(m) - d]]) if d else m
    return np.stack([l * (1 + width * 0.1), r * (1 - width * 0.1)], axis=1).astype(np.float32)


def drone(freq, dur, a=2.0, r=2.0, detune=0.15, harm=(1, 2, 3), amps=(1, 0.35, 0.12), lfo=0.07, seed=0):
    t = tvec(dur)
    out = np.zeros(len(t), np.float32)
    for h, am in zip(harm, amps):
        for d in (-detune, detune):
            ph = rng.uniform(0, 2 * np.pi)
            out += am * np.sin(2 * np.pi * (freq * h + d) * t + ph + 0.3 * np.sin(2 * np.pi * lfo * t))
    out *= adsr(len(t), a, r) / (2 * sum(amps))
    return stereo(out, 1, seed)


def saw_pad(notes, dur, a=3.0, r=3.0, detune=0.25, nh=14, cutoff=1.0, seed=0):
    """Detuned band-limited saws, harmonics rolled off (dark synth pad)."""
    t = tvec(dur)
    out = np.zeros(len(t), np.float32)
    for m in notes:
        f0 = mtof(m)
        for v in range(3):
            f = f0 * 2 ** ((v - 1) * detune / 12)
            ph = rng.uniform(0, 2 * np.pi, nh)
            for h in range(1, nh + 1):
                if f * h > 6000:
                    break
                out += (1 / h) * np.exp(-h / (4 * cutoff)) * np.sin(2 * np.pi * f * h * t + ph[h - 1])
    out *= adsr(len(t), a, r) / (len(notes) * 3 * 1.5)
    return stereo(out, 1, seed)


def strings(notes, dur, a=1.8, r=2.5, vib=5.2, depth=0.0035, nh=10, bright=1.0, seed=0, trem=0.0):
    """Bowed ensemble: 4 slightly detuned players per note, vibrato, bow noise."""
    t = tvec(dur)
    out = np.zeros(len(t), np.float32)
    for m in notes:
        f0 = mtof(m)
        for p in range(4):
            det = 2 ** (rng.uniform(-0.12, 0.12) / 12)
            vr = vib * rng.uniform(0.9, 1.1)
            ph_v = rng.uniform(0, 2 * np.pi)
            inst = f0 * det * (1 + depth * np.sin(2 * np.pi * vr * t + ph_v) * np.clip(t / 1.2, 0, 1))
            phase = 2 * np.pi * np.cumsum(inst) / SR
            for h in range(1, nh + 1):
                if f0 * h > 7000:
                    break
                out += (1 / h ** (1.15 / bright)) * np.sin(h * phase + rng.uniform(0, 6.28))
    n = rng.standard_normal(len(t)).astype(np.float32)
    out += fft_lp(n[:, None], 2500, 1)[:, 0] * 0.15 * len(notes)
    if trem:
        out *= 0.65 + 0.35 * np.sin(2 * np.pi * trem * t) ** 2
    out *= adsr(len(t), a, r) / (len(notes) * 4 * 2.2)
    return stereo(out, 1, seed)


def piano(m, dur=6.0, vel=1.0, seed=0):
    """Additive piano: inharmonic partials, per-partial decay, hammer thump."""
    t = tvec(dur)
    f0 = mtof(m)
    B = 0.0004
    out = np.zeros(len(t), np.float32)
    for k in range(1, 16):
        fk = f0 * k * np.sqrt(1 + B * k * k)
        if fk > 9000:
            break
        dec = 1.2 + 6.0 * (k - 1) / 15 + (m - 50) * 0.04
        amp = vel * (1 / k ** 1.1) * (0.6 + 0.4 * vel)
        out += amp * np.exp(-t * dec) * np.sin(2 * np.pi * fk * t + rng.uniform(0, 6.28)) * (1 - np.exp(-t * 900))
        out += amp * 0.35 * np.exp(-t * dec * 0.35) * np.sin(2 * np.pi * fk * 1.0008 * t)  # double-decay (second string)
    hammer = rng.standard_normal(int(0.03 * SR)).astype(np.float32) * np.exp(-np.arange(int(0.03 * SR)) / (0.004 * SR))
    out[: len(hammer)] += hammer * 0.08 * vel
    out *= adsr(len(t), 0.002, 0.4) * 0.35
    return stereo(out, 1, seed)


def metal_hit(dur=1.2, f=180, vel=1.0, seed=0):
    t = tvec(dur)
    out = np.zeros(len(t), np.float32)
    for ratio, am, dec in [(1, 1, 6), (2.76, 0.6, 9), (5.4, 0.4, 14), (8.93, 0.25, 20), (13.3, 0.15, 28)]:
        out += am * np.exp(-t * dec) * np.sin(2 * np.pi * f * ratio * t + rng.uniform(0, 6.28))
    n = rng.standard_normal(len(t)).astype(np.float32) * np.exp(-t * 40)
    out += fft_hp(n[:, None], 1500, 1)[:, 0] * 0.5
    return stereo(out * vel * 0.3, 1, seed)


def thud(dur=0.8, f0=70, f1=38, vel=1.0):
    t = tvec(dur)
    f = f1 + (f0 - f1) * np.exp(-t * 18)
    ph = 2 * np.pi * np.cumsum(f) / SR
    out = np.sin(ph) * np.exp(-t * 6) * vel * 0.6
    return stereo(out.astype(np.float32))


def heartbeat(t0, t1, bpm0, bpm1, gain, dst, pan=0.0):
    t = t0
    while t < t1:
        u = (t - t0) / max(0.01, t1 - t0)
        bpm = bpm0 + (bpm1 - bpm0) * u
        place(dst, thud(0.5, 62, 34, 1.0), t, gain, pan)
        place(dst, thud(0.4, 55, 32, 0.6), t + 0.28 * 60 / bpm, gain, pan)
        t += 60 / bpm


def sub_swell(t0, t1, f=31.0, gain=0.3):
    d = t1 - t0
    tt = tvec(d)
    x = np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(2 * np.pi * f * 1.5 * tt)
    e = np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 1.5
    return stereo((x * e * gain).astype(np.float32))


def reverse_swell(x, ir=IR_MUSIC, mix=0.9):
    y = wet(np.concatenate([x, np.zeros((int(3 * SR), 2), np.float32)]), ir, mix)
    return y[::-1].copy()


# ---------------------------------------------------------------- the mix


def build():
    D, NARR, MUS, AMB, FX, PSY = stem(), stem(), stem(), stem(), stem(), stem()

    # ---- dialogue (positions from the scene file), narration
    pans = {'w1': 0.22, 'w2': 0.22, 'p1': 0.0, 'i1': 0.0, 'p2': 0.05, 'e1': 0.12, 'i2': 0.0, 'p3': 0.0, 'i3': 0.0, 'p4': -0.05, 'g1': 0.1, 'g2': 0.05}
    gains = {'w1': 0.95, 'w2': 0.95, 'p1': 1.0, 'i1': 0.85, 'p2': 1.0, 'e1': 1.0, 'i2': 0.85, 'p3': 1.0, 'i3': 0.9, 'p4': 0.95, 'g1': 0.95, 'g2': 1.0}
    for k, g in gains.items():
        x = voice(k)
        if k.startswith('i'):
            x = wet(np.concatenate([x, np.zeros((int(1.6 * SR), 2), np.float32)]), IR_PA, 0.32)
        elif k in ('p4', 'g1'):
            x = wet(np.concatenate([x, np.zeros((int(1.0 * SR), 2), np.float32)]), IR_STATION, 0.1)
        elif k == 'g2':
            x = wet(np.concatenate([x, np.zeros((int(0.4 * SR), 2), np.float32)]), IR_SMALL, 0.05)
        elif not k.startswith('w'):
            x = wet(np.concatenate([x, np.zeros((int(0.6 * SR), 2), np.float32)]), IR_CAR, 0.08)
        place(D, x, VO[k], g, pans[k])
    for k in ('n1', 'n2'):
        place(NARR, voice(k), VO[k], 1.0, 0.0)

    # ---- ambience: carriage, cab, station; perspective and psychological dips
    car, hum, rattle, wind, cab, station = sfx('x-car'), sfx('x-hum'), sfx('x-rattle'), sfx('x-wind'), sfx('x-cab'), sfx('x-station')
    CAB0 = CUT['s4b']
    bedA = loop_bed(car, 0, BRAKE + 4.6, 1.0)
    place(AMB, bedA, 0, 0.42, fade_out=4.4)
    place(AMB, loop_bed(wind, 0, BRAKE + 3, 1.0), 0, 0.1, fade_out=3)
    place(AMB, loop_bed(rattle, 0, STOP, 1.0), 0, 0.55, fade_out=4)
    place(AMB, loop_bed(hum, 0, SIL, 1.0), 0, 0.075)
    # The cab: a different room (motor whine, the windscreen) while we are inside it.
    place(AMB, loop_bed(cab, CAB0, STOP + 0.3, 1.0), CAB0, 0.5, fade_in=0.15, fade_out=3.5)
    # Station: cold, vast, dripping. Dies with everything else at the silence.
    place(AMB, loop_bed(station, STOP - 0.5, SIL, 1.0), STOP - 0.5, 2.6, fade_in=2.5)
    amb_auto = automation([
        (0, 1), (CUT['s1g'] - 0.05, 1), (CUT['s1g'] + 0.25, 0.38), (CUT['s2a'], 0.38), (CUT['s2a'] + 0.6, 1),
        (CUT['s3e'], 1), (VO['i2'], 0.55), (CUT['s3f'], 0.5), (CUT['s3g'], 0.5), (CUT['s3g'] + 0.3, 1.1),
        # In the cab the carriage roar drops (we hear the cab bed instead).
        (CUT['s4b'] - 0.05, 1.1), (CUT['s4b'] + 0.2, 0.45), (CUT['s4f'], 0.45), (CUT['s4f'] + 0.2, 0.75),
        (STOP, 1), (CUT['s6a'], 1), (CUT['s6a'] + 0.4, 0.65), (SIL - 0.03, 0.65), (SIL, 0), (T + 1, 0)])
    AMB *= amb_auto[:, None]
    # Distorted ambience while every head turns: the train, slowed and darkened.
    a, b = CUT['s3f'], CUT['s3g']
    seg = bedA[int(a * SR * 0.85): int(a * SR * 0.85) + int((b - a) / 0.8 * SR) + SR]
    slow = np.stack([np.interp(np.arange(0, len(seg) - 1, 0.8), np.arange(len(seg)), seg[:, c]) for c in range(2)], axis=1).astype(np.float32)
    slow = fft_lp(slow, 700, 2)
    place(PSY, slow, a, 0.45, fade_in=1.0, fade_out=0.25, dur=b - a + 0.1)

    # ---- physical SFX
    def beep(t0):
        tt = tvec(0.14)
        tone = (np.sin(2 * np.pi * 480 * tt) + np.sin(2 * np.pi * 620 * tt)) * 0.18
        x = stereo(tone.astype(np.float32))
        x = fft_hp(fft_lp(x, 3000), 400)
        for i in range(3):
            place(FX, x, t0 + i * 0.3, 0.6, 0.22, 0.005, 0.01)
    beep(VO['w2'] + 4.8)
    place(FX, sfx('x-impact'), IMPACT, 0.9)
    place(FX, sfx('x-flicker'), IMPACT + 0.02, 0.55, 0.0)
    place(FX, sfx('x-chime'), CUT['s1f'] - 0.1, 0.42, 0, dur=1.6, fade_out=0.3)
    place(FX, sfx('x-cloth'), CUT['s1f'] + 0.35, 0.3, -0.1)
    place(FX, sfx('x-cloth'), CUT['s2a'] - 0.15, 0.25, -0.1)
    S2 = TL['s2']
    place(FX, sfx('x-cloth'), S2['S2_STAND'] / 30 - 0.1, 0.5)
    place(FX, sfx('x-sit'), S2['S2_STAND'] / 30, 0.8)
    place(FX, sfx('x-walk'), S2['walk0'] / 30, 0.55, 0.0, fade_out=0.5, dur=(S2['walk1'] - S2['walk0']) / 30 + 0.8)
    place(FX, sfx('x-pass'), 25.75, 0.55, -0.6, fade_in=0.1)
    place(FX, sfx('x-walk'), S2['turn'] / 30 + 0.2, 0.5, 0.1, fade_out=0.4, dur=1.0)
    S3 = TL['s3']
    place(FX, sfx('x-door'), CUT['s3a'] + 1.05, 0.65, 0)
    place(FX, sfx('x-walk'), CUT['s3a'], 0.45, 0, dur=1.1, fade_out=0.3)
    place(FX, sfx('x-door'), CUT['s3b'] + 0.85, 0.35, 0, dur=1.2, fade_out=0.4)
    place(FX, sfx('x-walk'), S3['S3_ENTER'] / 30, 0.5, 0, dur=CUT['s3d'] - S3['S3_ENTER'] / 30, fade_out=0.3, loop=True)
    place(FX, sfx('x-run'), CUT['s3d'], 0.5, 0, dur=1.5, fade_out=0.3)
    place(FX, sfx('x-door'), CUT['s3d'] + 0.95, 0.6, 0)
    place(FX, sfx('x-door'), CUT['s3d2'] + 0.55, 0.35, 0, dur=1.2, fade_out=0.4)
    place(FX, sfx('x-run'), S3['S3_ENTER2'] / 30, 0.45, 0, dur=(S3['S3_STOP'] - S3['S3_ENTER2']) / 30, fade_out=0.25)
    place(FX, sfx('x-chime'), VO['i2'] - 0.75, 0.42, 0, dur=1.6, fade_out=0.3)
    place(FX, sfx('x-walk'), S3['BACK0'] / 30, 0.6, 0, dur=1.0, fade_out=0.2)
    place(FX, sfx('x-run'), S3['RUN0'] / 30, 0.75, 0, fade_out=0.3)
    place(FX, sfx('x-stuck'), CUT['s4a'] + 0.25, 0.75, -0.05)
    place(FX, sfx('x-door'), CUT['s4a'] + 1.25, 0.6, -0.05)
    place(FX, sfx('x-walk'), CUT['s4b'] + 0.3, 0.45, 0, dur=1.9, fade_out=0.3)
    place(FX, sfx('x-relay'), CUT['s4b'] + 0.6, 0.45, 0.3)
    place(FX, sfx('x-lever'), CUT['s4c'] + 0.5, 0.45, -0.3)
    place(FX, sfx('x-relay'), CUT['s4d'] + 0.2, 0.3, 0.3)
    place(FX, sfx('x-paper'), CUT['s4d'] + 0.85, 0.7, 0.1)
    place(FX, sfx('x-brake'), BRAKE, 0.75, 0.0, fade_out=2.5)
    place(FX, sfx('x-impact'), BRAKE, 0.5)
    place(FX, sfx('x-flicker'), BRAKE + 0.05, 0.5)
    place(FX, sfx('x-lever'), BRAKE + 0.1, 0.4, -0.3)
    place(FX, sfx('x-chime'), VO['i3'] - 0.75, 0.4, 0, dur=1.6, fade_out=0.3)
    place(FX, sfx('x-impact'), STOP - 0.05, 0.28)
    place(FX, sfx('x-pneu'), DOORS - 0.1, 0.65, 0.35)
    leave = sfx('x-leave')
    place(FX, leave, 71.7, 1.8, 0.35, fade_out=1.5)
    place(FX, leave, 73.0, 1.4, 0.55, fade_out=2.0)
    place(FX, sfx('x-sit'), TL['s5']['MAN_SIT_S5'] / 30 + 0.25, 1.0, -0.2)
    place(FX, sfx('x-cloth'), TL['s5']['MAN_SIT_S5'] / 30, 0.35, -0.2)
    place(FX, sfx('x-buzz'), BUZZ, 0.2, -0.1)
    place(FX, sfx('x-cloth'), BUZZ + 0.3, 0.25, -0.1)
    place(FX, sfx('x-cloth'), CUT['s6b'] + 0.1, 0.22, -0.1, fade_out=0.3, dur=0.85)
    FX[int(SIL * SR):] = 0

    # ---- psychological layers
    heartbeat(CUT['s1g'] + 0.1, CUT['s2a'] + 0.4, 56, 60, 0.3, PSY)
    heartbeat(CUT['s2g'], CUT['s3a'] + 0.8, 72, 84, 0.45, PSY)
    heartbeat(CUT['s3f'], CUT['s4a'], 88, 132, 0.32, PSY)
    heartbeat(VO['p3'] - 0.3, BRAKE, 96, 104, 0.3, PSY)
    heartbeat(CUT['s6a'] + 0.3, SIL - 0.4, 58, 48, 0.4, PSY)
    wh = sfx('x-whisper')
    place(PSY, wh, CUT['s2f'] + 0.3, 1.6, 0.35, fade_in=1.2, fade_out=1.4, dur=4.4)
    place(PSY, wh, CUT['s3f'], 1.9, -0.5, fade_in=1.5, fade_out=0.15, dur=CUT['s3g'] - CUT['s3f'] + 0.15)
    place(PSY, wh[::-1].copy(), CUT['s3f'] + 0.5, 1.6, 0.5, fade_in=1.5, fade_out=0.15, dur=CUT['s3g'] - CUT['s3f'] - 0.35)
    place(PSY, wh, CUT['s5c'], 0.5, 0.4, fade_in=1.0, fade_out=1.0, dur=2.0)
    place(PSY, sub_swell(VO['i1'], CUT['s2a'] + 0.5, 31, 0.18), VO['i1'], 1.0)
    place(PSY, sub_swell(VO['i2'], CUT['s4a'] + 0.2, 29, 0.36), VO['i2'], 1.0)
    place(PSY, sub_swell(VO['i3'] - 0.4, STOP + 1.5, 33, 0.3), VO['i3'] - 0.4, 1.0)
    br = sfx('x-breath')
    place(PSY, br, CUT['s3g'], 0.7, 0, fade_out=0.4, dur=CUT['s4a'] - CUT['s3g'] + 0.6)
    place(PSY, br, CUT['s4d'] + 0.2, 0.55, 0, fade_in=0.3, fade_out=0.4, dur=VO['p3'] - CUT['s4d'] - 0.1)
    # Reversed swells into the hard cuts.
    for tc, src, g in [(CUT['s1g'], 'x-impact', 0.35), (CUT['s3a'], 'x-pneu', 0.25), (CUT['s4a'], 'x-impact', 0.3), (CUT['s5a'], 'x-pass', 0.22)]:
        rv = reverse_swell(sfx(src)[: int(1.5 * SR)])
        place(PSY, rv, tc - len(rv) / SR, g, fade_in=0.5)
    PSY[int(SIL * SR):] = 0

    # ---- music (original score)
    def at(x, t, g, pan=0.0, **kw):
        place(MUS, x, t, g, pan, **kw)
    # S1: sub pressure under the call, a thin high dissonance at "bury you", the impact cluster, the freeze.
    at(drone(mtof(26), 10.2, a=3.0, r=0.4, harm=(1, 2), amps=(1, 0.4)), 0.0, 0.22)
    at(strings([69, 70], 5.2, a=2.5, r=0.6, bright=0.8), 4.9, 0.05)
    hit = piano(26, 8, 1.0)[:, :] + piano(27, 8, 0.8) + piano(33, 8, 0.7)
    at(wet(np.concatenate([hit, np.zeros((SR * 3, 2), np.float32)]), IR_MUSIC, 0.45), IMPACT, 0.55)
    at(strings([50, 51, 56, 57], CUT['s1g'] - IMPACT, a=3.4, r=0.08, bright=1.2, trem=0.0), IMPACT + 0.05, 0.42)
    tt = tvec(CUT['s2a'] - CUT['s1g'] + 1.2)
    thin = stereo((np.sin(2 * np.pi * mtof(93) * tt) * 0.05 * adsr(len(tt), 0.05, 1.2)).astype(np.float32))
    at(thin, CUT['s1g'], 0.7)
    # S2: the carriage. A detuned pad, sparse piano, the old man's cluster, a reversed swell to the door.
    s2a, s3a = CUT['s2a'], CUT['s3a']
    at(saw_pad([38, 45], s3a - s2a + 1.5, a=4, r=1.5, cutoff=0.6), s2a, 0.32)
    for tn, m, v in [(18.6, 62, 0.55), (20.65, 57, 0.45), (22.4, 65, 0.5), (24.4, 64, 0.42), (26.1, 62, 0.5), (27.35, 61, 0.3)]:
        at(wet(np.concatenate([piano(m, 5, v), np.zeros((SR * 2, 2), np.float32)]), IR_MUSIC, 0.4), tn, 0.5, (m - 62) * 0.04)
    at(strings([37, 38, 44], s3a - CUT['s2f'] + 0.3, a=2.5, r=0.3, bright=0.7), CUT['s2f'], 0.35)
    rv = reverse_swell(piano(50, 3, 0.9) + piano(51, 3, 0.7))
    at(rv, s3a - len(rv) / SR + 0.02, 0.35, fade_in=0.5)
    # S3: the repeating train. Percussion on the rail joints, an ostinato, strings that climb;
    # everything stops for the voice; the turn; panic.
    joint = 13 / 15.5
    t = s3a + 0.3
    k = 0
    while t < VO['i2'] - 0.05:
        u = (t - s3a) / (VO['i2'] - s3a)
        at(metal_hit(0.9, 160 + 25 * (k % 3), 0.5 + 0.5 * u), t, 0.32 + 0.25 * u, -0.3 if k % 2 else 0.3)
        at(thud(0.5, 66, 36, 0.7 + 0.3 * u), t, 0.5)
        if u > 0.45:
            at(metal_hit(0.5, 240, 0.4 * u), t + joint / 2, 0.22 * u, 0.4)
        t += joint
        k += 1
    ost = [50, 53, 52, 45]
    t = CUT['s3b']
    k = 0
    while t < VO['i2'] - 0.1:
        u = (t - CUT['s3b']) / (VO['i2'] - CUT['s3b'])
        note = saw_pad([ost[k % 4] + 12], joint * 0.9, a=0.02, r=0.25, nh=8, cutoff=0.8, detune=0.12)
        at(note, t, 0.1 + 0.14 * u)
        t += joint / 2
        k += 1
    at(strings([50, 57], VO['i2'] - CUT['s3c'], a=4.0, r=0.06, bright=1.1), CUT['s3c'], 0.3)
    at(strings([51, 62], VO['i2'] - CUT['s3d'], a=1.6, r=0.06, bright=1.3), CUT['s3d'], 0.26)
    turn = strings([50, 51, 56, 57, 62, 63], CUT['s3g'] - CUT['s3f'] + 0.2, a=3.0, r=0.05, bright=1.4, trem=6.5)
    at(turn, CUT['s3f'], 0.5)
    t = CUT['s3g']
    while t < CUT['s4a'] - 0.05:
        at(metal_hit(0.4, 210, 0.9), t, 0.45, rng.uniform(-0.5, 0.5))
        at(thud(0.3, 80, 40, 0.9), t, 0.55)
        t += 0.21
    at(strings([38, 39, 50], CUT['s4a'] - CUT['s3g'], a=0.3, r=0.03, bright=1.5, trem=9), CUT['s3g'], 0.4)
    # S4: the cab. A cold drone at the door; glassy beating tones in the empty cab; the piano motif,
    # now with a minor second, over the paper; strings swell under "this isn't real"; the brakes.
    at(drone(mtof(26), CUT['s4b'] - CUT['s4a'] + 1, a=0.3, r=0.8, harm=(1, 2, 3), amps=(1, 0.5, 0.3)), CUT['s4a'], 0.28)
    tt = tvec(BRAKE - CUT['s4b'])
    glass = (np.sin(2 * np.pi * mtof(81) * tt) + np.sin(2 * np.pi * (mtof(81) + 3.1) * tt) + 0.6 * np.sin(2 * np.pi * mtof(82) * tt)) * 0.04
    at(stereo((glass * adsr(len(tt), 1.5, 0.3)).astype(np.float32), 1), CUT['s4b'], 0.6)
    for tn, ms, v in [(CUT['s4d'] + 0.1, [62, 63], 0.5), (CUT['s4d'] + 1.1, [57], 0.4), (CUT['s4d'] + 1.9, [65, 64], 0.45)]:
        x = sum(piano(m, 5, v) for m in ms)
        at(wet(np.concatenate([x, np.zeros((SR * 2, 2), np.float32)]), IR_MUSIC, 0.4), tn, 0.5)
    at(strings([38, 45, 50, 51], BRAKE - VO['p3'] + 0.3, a=2.2, r=0.4, bright=1.0), VO['p3'], 0.45)
    at(drone(mtof(21), STOP + 1 - BRAKE, a=0.2, r=2.5, harm=(1, 2), amps=(1, 0.3)), BRAKE, 0.3)
    low = piano(26, 7, 1.0)
    at(wet(np.concatenate([low, np.zeros((SR * 3, 2), np.float32)]), IR_MUSIC, 0.5), VO['i3'] + 2.0, 0.5)
    # S5: the station. A soft pad; a few reversed piano notes as they leave; the girl: a tender,
    # slightly wrong chord and music-box notes. The buzz cuts it.
    s5a = CUT['s5a']
    at(saw_pad([50, 53, 57], CUT['s5c'] - s5a + 1.5, a=4.0, r=1.5, cutoff=0.5), s5a, 0.24)
    for tn, m in [(72.4, 69), (73.9, 65), (75.2, 62)]:
        rv = reverse_swell(piano(m, 2.5, 0.6))
        at(rv, tn - len(rv) / SR + 1.0, 0.2, 0.2, fade_in=0.6)
    girl = strings([53, 57, 60, 67], BUZZ - CUT['s5c'], a=3.0, r=0.06, bright=0.7) * 0.8 + saw_pad([41, 48], BUZZ - CUT['s5c'], a=3, r=0.06, cutoff=0.5)
    at(girl, CUT['s5c'], 0.32)
    for tn, m in [(CUT['s5c'] + 0.6, 81), (CUT['s5c'] + 1.9, 77), (VO['g1'] + 1.6, 74)]:
        at(wet(np.concatenate([piano(m, 3.5, 0.35), np.zeros((SR * 2, 2), np.float32)]), IR_MUSIC, 0.5), tn, 0.35, 0.25)
    # S6: the message. One low string, three falling notes. Then nothing.
    at(strings([38], SIL - CUT['s6a'], a=1.5, r=0.05, bright=0.6), CUT['s6a'], 0.4)
    for tn, m in [(84.6, 69), (86.1, 65), (87.6, 62)]:
        at(wet(np.concatenate([piano(m, 3, 0.45), np.zeros((SR * 2, 2), np.float32)]), IR_MUSIC, 0.4), tn, 0.45)
    # Hard stops: the buzz cuts the girl's music; the silence cuts everything.
    k0, k1 = int((BUZZ - 0.02) * SR), int(CUT['s6a'] * SR)
    tail = MUS[k0:k1].copy()
    MUS[k0:k1] = tail * np.linspace(1, 0, len(tail))[:, None] ** 8
    MUS[int(SIL * SR):] = 0
    # Title: a single low note, after the black.
    at(wet(np.concatenate([piano(26, 6, 0.7), np.zeros((SR * 4, 2), np.float32)]), IR_MUSIC, 0.55), CUT['title'] + 0.05, 0.45)

    # ---- ducking: music and ambience under every voice
    voice_env = env_follow(D + NARR)
    duck = 1 - 0.5 * np.clip(voice_env / 0.06, 0, 1)
    duck_amb = 1 - 0.3 * np.clip(voice_env / 0.06, 0, 1)
    MUS *= duck[:, None]
    AMB *= duck_amb[:, None]
    duck_fx = 1 - 0.45 * np.clip(voice_env / 0.06, 0, 1)
    FX *= duck_fx[:, None]
    PSY *= duck_fx[:, None]
    D *= 1.19
    NARR *= 1.19
    return {'dialogue': D, 'narration': NARR, 'music': MUS, 'ambience': AMB, 'sfx': FX, 'psych': PSY}


def lufs(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True)
    j = r.stderr[r.stderr.rindex('{'):]
    return json.loads(j)


def main():
    os.makedirs(OUT, exist_ok=True)
    stems = build()
    master = sum(stems.values())
    pre = os.path.join(OUT, 'premaster.wav')
    write(pre, master * 0.5)
    m = lufs(pre)
    gain_db = -14.0 - float(m['input_i']) + 0.6  # headroom for the limiter to keep -1 dBTP
    g = 0.5 * 10 ** (gain_db / 20)
    for k, x in stems.items():
        write(os.path.join(OUT, f'{k}.wav'), x * g)
    write(os.path.join(OUT, 'sum.wav'), master * g)
    # Final: gentle limiter, then linear loudnorm to -14 LUFS / -1 dBTP (measured first).
    s = os.path.join(OUT, 'sum.wav')
    m2 = lufs(s)
    af = (f"alimiter=limit=0.63:level=false:attack=4:release=80,"
          f"loudnorm=I=-14:TP=-2.4:LRA=11:measured_I={m2['input_i']}:measured_TP={m2['input_tp']}:measured_LRA={m2['input_lra']}:measured_thresh={m2['input_thresh']}:offset={m2['target_offset']}:linear=true,aresample={SR}")
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', s, '-af', af, '-c:a', 'pcm_s24le', os.path.join(OUT, 'master.wav')], check=True)
    fin = lufs(os.path.join(OUT, 'master.wav'))
    print(json.dumps({'master_I': fin['input_i'], 'master_TP': fin['input_tp'], 'LRA': fin['input_lra']}))


if __name__ == '__main__':
    main()
