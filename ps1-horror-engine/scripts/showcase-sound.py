"""
Procedural sound design for the LostPolygon 001-008 showcase (optional version).
Everything is synthesised here with numpy/scipy, timed from timeline.json: no samples,
no external services, no generation credits.

  python3 scripts/showcase-sound.py            -> out/showcase-sound.wav (48 kHz stereo)
  python3 scripts/showcase-sound.py --mux      -> also out/LostPolygon-Studios-Showcase-001-008-SoundDesign.mp4

Layers: wind bed, sub drone, a soft pulse on the 120 BPM grid, bass impacts on every impact
frame, whooshes on whips and wipes, light-sweep shimmer, glitch ticks on the montage's 16ths,
a riser into the logo, the logo impact with a cold shimmer tail, and silence at the cut to black.
"""
import json, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
T = json.load(open('src/productions/showcase-001-008/timeline.json'))
FPS = T['fps']
N = int(T['durationInFrames'] / FPS * SR)
t = np.arange(N) / SR
rng = np.random.default_rng(1208)
L = np.zeros(N); R = np.zeros(N)
fs = lambda f: int(round(f / FPS * SR))  # frame -> sample


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), x)


def lp(x, hi, order=2):
    return sosfilt(butter(order, hi, 'lowpass', fs=SR, output='sos'), x)


def hp(x, lo, order=2):
    return sosfilt(butter(order, lo, 'highpass', fs=SR, output='sos'), x)


def add(sig, at, gain=1.0, pan=0.0):
    """Add a mono signal at sample `at`, equal-power pan -1..1."""
    a = max(0, at); s = sig[a - at:]
    n = min(len(s), N - a)
    if n <= 0: return
    gl, gr = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    L[a:a + n] += s[:n] * gain * gl * 1.414
    R[a:a + n] += s[:n] * gain * gr * 1.414


def env(n, a, d):
    """Attack (samples) then exponential decay with time constant d (samples)."""
    e = np.exp(-np.arange(n) / d)
    if a > 0: e[:a] *= np.linspace(0, 1, a)
    return e


logo = T['logo']
END = fs(logo['cutToBlack'])

# ---- wind bed: two decorrelated filtered noises, slow gusts; swells in the montage, gone at the logo.
for ch, seed in ((L, 1), (R, 2)):
    n = np.random.default_rng(seed).standard_normal(N)
    w = bp(n, 180, 1400) * 0.6 + lp(n, 160) * 1.2
    gust = 0.55 + 0.45 * np.sin(2 * np.pi * 0.11 * t + seed) * np.sin(2 * np.pi * 0.047 * t + 2 * seed)
    shape = np.interp(t, [0, 0.3, 16, 17.9, 18.05, 20], [0, 1, 1, 1.6, 0.15, 0.1])
    ch += w * gust * shape * 0.05

# ---- sub drone (41 Hz with a slow beat), and an octave above.
drone = np.sin(2 * np.pi * 41 * t) + 0.5 * np.sin(2 * np.pi * 41.6 * t) + 0.25 * np.sin(2 * np.pi * 82.3 * t)
drone *= np.interp(t, [0, 1, 16, 18, 18.02, 19, 19.9], [0, 1, 1, 1.4, 0.3, 0.8, 0.6]) * 0.05
L += drone; R += drone

# ---- pulse on every beat (soft, low), doubled to 8ths in the montage.
def kick(n=int(0.35 * SR), f0=90, f1=42, k=0.5):
    tt = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-tt / 0.03)) / SR
    return np.sin(ph) * np.exp(-tt / 0.11) * k
for b in range(0, 36):
    add(kick(k=0.32 if b % 2 else 0.4), fs(b * 30))
for f in range(960, 1080, 15):
    if f % 30: add(kick(k=0.26), fs(f))

# ---- impacts: sub drop + noise crack.
def impact(big=1.0):
    n = int(1.4 * SR); tt = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(34 + 110 * np.exp(-tt / 0.07)) / SR
    sub = np.sin(ph) * np.exp(-tt / (0.35 * big))
    crack = hp(rng.standard_normal(n), 900) * np.exp(-tt / 0.03) * 0.5
    body = bp(rng.standard_normal(n), 60, 400) * np.exp(-tt / 0.12) * 0.6
    return (sub + crack + body) * big
for s in T['segments']:
    for i, f in enumerate(s.get('impacts', [])):
        add(impact(1.0 if f < 960 else 0.7), fs(f), 0.55 if f < 960 else 0.45, pan=(rng.random() - 0.5) * 0.3)

# ---- transitions.
def whoosh(dur=0.32, lo=300, hi=5000):
    n = int(dur * SR); x = rng.standard_normal(n)
    out = np.zeros(n); k = 8
    for j in range(k):  # a band sweeping up, in steps
        a, b = j * n // k, (j + 1) * n // k
        c = lo * (hi / lo) ** (j / (k - 1))
        out[a:b] = bp(x, c * 0.7, min(c * 1.4, 20000))[a:b]
    return out * np.sin(np.linspace(0, np.pi, n)) ** 2
def shimmer(dur=1.2, base=880):
    n = int(dur * SR); tt = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * base * r * tt + r) for r in (1, 1.5, 2.01, 2.99, 4.02)) / 5
    return s * np.exp(-tt / (dur / 3)) * np.minimum(1, tt / 0.04)
for s in T['segments']:
    kind = s.get('in')
    at = fs(s['start'])
    if kind and kind.startswith('whip'):
        w = whoosh(0.28); add(w, at - len(w) * 3 // 4, 0.5, pan=-0.6 if kind == 'whipLeft' else 0.6 if kind == 'whipRight' else 0)
    elif kind == 'shapeWipe':
        w = whoosh(0.4, 120, 1800); add(w, at - len(w) // 2, 0.55)
    elif kind in ('lightSweep', 'beam'):
        add(shimmer(1.0, 660 if kind == 'beam' else 990), at - fs(4), 0.22, pan=0.4)
        w = whoosh(0.5, 500, 9000); add(w, at - len(w) // 2, 0.3, pan=-0.4)
    elif kind == 'glowMatch':
        add(shimmer(0.7, 1320), at - fs(4), 0.2)
    elif kind == 'fromBlack':
        add(lp(rng.standard_normal(fs(8)), 2000) * np.linspace(0, 1, fs(8)) ** 2, at - fs(8), 0.25)

# ---- montage: glitch ticks on the 16ths.
for s in T['segments']:
    if 1020 <= s['start'] < 1072:
        n = int(0.05 * SR)
        tick = hp(rng.standard_normal(n), 2500) * np.exp(-np.arange(n) / (0.006 * SR))
        tone = np.sign(np.sin(2 * np.pi * (1800 + rng.random() * 900) * np.arange(n) / SR)) * np.exp(-np.arange(n) / (0.012 * SR)) * 0.25
        add(tick + tone, fs(s['start']), 0.35, pan=(rng.random() - 0.5))

# ---- riser into the logo impact, a breath of silence, then the impact and a cold tail.
r0, r1 = fs(1000), fs(logo['impact'])
n = r1 - r0; tt = np.arange(n) / SR
rise = np.zeros(n); x = rng.standard_normal(n); k = 12
for j in range(k):
    a, b = j * n // k, (j + 1) * n // k
    c = 200 * (6000 / 200) ** (j / (k - 1))
    rise[a:b] = bp(x, c * 0.6, c * 1.5)[a:b]
rise *= (tt / tt[-1]) ** 2.2
tone = np.sin(2 * np.pi * np.cumsum(55 * 2 ** (2.5 * tt / tt[-1])) / SR) * (tt / tt[-1]) ** 2
riser = rise * 0.6 + tone * 0.25
riser[fs(1072) - r0:fs(1080) - r0] *= np.linspace(1, 0.25, fs(1080) - fs(1072))  # the black beat
add(riser, r0, 0.5)
add(impact(1.8), fs(logo['impact']), 0.75)
add(shimmer(2.4, 523.25), fs(logo['impact']), 0.3, pan=-0.2)
add(shimmer(2.4, 784.0), fs(logo['impact'] + 4), 0.22, pan=0.25)
# Glitch before the cut.
g0 = fs(logo['glitch']); n = END - g0
gl = np.sign(np.sin(2 * np.pi * 220 * np.arange(n) / SR)) * (rng.random(n) > 0.6) * 0.3 + hp(rng.standard_normal(n), 3000) * 0.3
add(gl, g0, 0.4)

# ---- master: hard silence at the cut to black, soft clip, level.
mix = np.stack([L, R], 1)
mix[END:] = 0
mix[END - 64:END] *= np.linspace(1, 0, 64)[:, None]
mix = np.tanh(mix * 1.6) / 1.6
mix /= np.abs(mix).max() / 0.7
import wave
pcm = (mix * 32767).astype('<i2')
with wave.open('out/showcase-sound.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('wrote out/showcase-sound.wav')

if '--mux' in sys.argv:
    v = 'out/LostPolygon-Studios-Showcase-001-008-Final.mp4'
    o = 'out/LostPolygon-Studios-Showcase-001-008-SoundDesign.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', v, '-i', 'out/showcase-sound.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
                    '-af', 'loudnorm=I=-13.5:TP=-2:LRA=11,alimiter=limit=0.6:attack=1:release=60:level=disabled', '-ar', '48000', '-c:a', 'aac', '-b:a', '320k', '-shortest', '-movflags', '+faststart', o], check=True)
    print('wrote', o)
