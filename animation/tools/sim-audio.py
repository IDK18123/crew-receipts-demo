#!/usr/bin/env python3
"""The Simulation Error, part 1: sound mix (numpy only).
usage: sim-audio.py out.wav   (reads episodes/simulation-error/audio/*.wav)
Layers: narration (light room reverb), city ambience (open outside, muffled behind
glass inside), traffic passes synced to the cars on screen, heel steps synced to the
walks, the cup impact + scream (identical on the replay), a distant apology, and a
low drone/glass tone that rises under the hook and dips at the end."""
import sys, wave, os, numpy as np
SR = 48000; DUR = 15.0; N = int(SR * DUR)
HERE = os.path.join(os.path.dirname(__file__), '..', 'episodes', 'simulation-error', 'audio')
rng = np.random.default_rng(842)
t = np.arange(N) / SR

def load(name):
    w = wave.open(os.path.join(HERE, name)); sr = w.getframerate()
    x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    if w.getnchannels() == 2: x = x.reshape(-1, 2).mean(1)
    return np.interp(np.arange(int(len(x) * SR / sr)) / SR, np.arange(len(x)) / sr, x).astype(np.float32)
def fftfilt(x, lo=None, hi=None):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); g = np.ones_like(f)
    if hi: g *= 1 / np.sqrt(1 + (f / hi) ** 4)
    if lo: g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4)
    return np.fft.irfft(X * g, len(x)).astype(np.float32)
def conv(x, ir):
    n = len(x) + len(ir); n2 = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, n2) * np.fft.rfft(ir, n2), n2)[:len(x)].astype(np.float32)
def place(buf, x, at, gain=1.0):
    i = int(at * SR); j = min(N, i + len(x))
    if j > i: buf[i:j] += x[:j - i] * gain
def env(points):           # piecewise-linear envelope [(t, v), ...]
    ts, vs = zip(*points); return np.interp(t, ts, vs).astype(np.float32)

# exterior / interior map (1 = street, 0 = inside the apartment)
OUT = env([(0, 1), (2.73, 1), (2.77, 0), (7.33, 0), (7.37, 1), (12.38, 1), (12.42, 0), (15, 0)])

# ---------- narration ----------
nar = np.zeros(N, np.float32)
for i, a in enumerate([0.45, 2.75, 5.0, 6.0, 7.85, 9.75, 11.35, 12.4, 13.55]):
    place(nar, load(f'p{i + 1}.wav'), a)
nar = fftfilt(nar, lo=70)
ir = (rng.standard_normal(int(SR * .9)) * np.exp(-np.arange(int(SR * .9)) / (SR * .16))).astype(np.float32); ir[0] = 0
nar = nar + conv(nar, ir) * .035
nar /= np.abs(nar).max() + 1e-9

# ---------- city ambience ----------
amb = fftfilt(rng.standard_normal(N).astype(np.float32), lo=60, hi=900) * .5
amb += fftfilt(rng.standard_normal(N).astype(np.float32), lo=1500, hi=6000) * .05          # air / distant hiss
for k in range(5):                                                                         # far-off birds, sparse
    a = rng.uniform(0.5, 14); f0 = rng.uniform(2800, 3800)
    for c in range(3):
        n = int(SR * .07); tt = np.arange(n) / SR
        chirp = np.sin(2 * np.pi * (f0 + 1800 * tt / .07) * tt) * np.hanning(n)
        place(amb, chirp.astype(np.float32), a + c * .11, .025)
amb /= np.abs(amb).max()
amb_in = fftfilt(amb, hi=350)
amb_in /= np.abs(amb_in).max()

# traffic: car x(t) from the same loop as the picture (assets/city.js TRAFFIC)
TRAFFIC = [(820, 7.0, .4), (760, 9.0, 2.1), (900, 8.0, 4.6), (840, 7.0, 6.3)]
car = np.zeros(N, np.float32)
base = fftfilt(rng.standard_normal(N).astype(np.float32), lo=50, hi=700)
for v, per, ph in TRAFFIC:
    span = v * per; u = ((t + ph) % per) / per; x = -span / 2 + u * span
    d = np.sqrt(x ** 2 + 700 ** 2)                                     # cm from the kerb listener
    car += base * (700 / d) ** 2 * .9
car = car / np.abs(car).max()
car_in = fftfilt(car, hi=300)

# ---------- footsteps (heel clicks on pavement) ----------
def step(gain=1.0, bright=1.0):
    n = int(SR * .09); tt = np.arange(n) / SR
    s = rng.standard_normal(n) * np.exp(-tt / .012) * .7 + np.sin(2 * np.pi * 180 * tt) * np.exp(-tt / .02) * .5
    return fftfilt(s.astype(np.float32), lo=300 * bright, hi=7000) * gain
steps = np.zeros(N, np.float32)
WALK0 = 8.85 - (600 / 100 + .42)
def walk_steps(t0, t1, iv, offset=0, gain=1.0, bright=1.0, ev=lambda x: x):
    k = t0
    while k < t1: place(steps, step(gain * rng.uniform(.8, 1), bright), ev(k) + offset); k += iv
walk_steps(WALK0 + .3, 8.85, .46, gain=.6, bright=1.4)                 # her heels
walk_steps(10.45, 11.9, .5, gain=.45, bright=.8)                        # his shoes
steps *= env([(0, 0), (7.3, 0), (7.4, 1), (11.33, 1), (11.37, 0), (15, 0)])   # only heard on the street shots

# ---------- the event: cup impact + scream (identical on the replay) ----------
def impact():
    n = int(SR * .5); tt = np.arange(n) / SR
    thud = np.sin(2 * np.pi * 95 * tt) * np.exp(-tt / .04) * .8
    crack = rng.standard_normal(n) * np.exp(-tt / .015) * .6
    splash = fftfilt((rng.standard_normal(n) * np.exp(-tt / .12)).astype(np.float32), lo=600, hi=5000) * .55
    return (thud + crack + splash).astype(np.float32)
IMP = impact(); SCR = load('scream.wav'); SORRY = load('sorry.wav')
fx = np.zeros(N, np.float32)
for a, g in [(9.55, 1.0), (11.88, 1.0)]: place(fx, IMP, a, .55 * g)
for a in [9.62, 11.95]: place(fx, SCR, a, .42)
sorry = fftfilt(SORRY, hi=1200)                                         # heard through the glass
place(fx, sorry, 12.62, .16)
place(fx, fftfilt(IMP, hi=900), 0, 0)

# ---------- tension: drone + glassy tone, swelling under the repetition ----------
dr = (np.sin(2 * np.pi * 55 * t) * .6 + np.sin(2 * np.pi * 82.4 * t + .3) * .4) * (1 + .15 * np.sin(2 * np.pi * .23 * t))
glass = np.sin(2 * np.pi * 1318.5 * t) * .25 + np.sin(2 * np.pi * 1975.5 * t + 1) * .12
glass *= .5 + .5 * np.sin(2 * np.pi * .7 * t)
tens = (dr * env([(0, .06), (5, .08), (9.5, .12), (11.3, .2), (13.5, .32), (14.5, .36), (15, .2)]) +
        glass * env([(0, 0), (6.6, 0), (7.0, .03), (11.3, .05), (13.5, .09), (15, .08)])).astype(np.float32)
tens = fftfilt(tens, hi=2600)
# hit on the clock flip (8:41 → 8:42): soft low pulse
n = int(SR * 1.2); tt = np.arange(n) / SR
place(tens, (np.sin(2 * np.pi * 41 * tt) * np.exp(-tt / .35) * .35).astype(np.float32), 6.8)

# ---------- mix ----------
ambient = (amb * OUT + amb_in * (1 - OUT) * .55) * .16 + (car * OUT + car_in * (1 - OUT) * .5) * .2
# the world drops out under the last line: the city ambience dips, only the drone remains
ambient *= env([(0, 0), (.3, 1), (13.4, 1), (14.4, .35), (15, .25)])
mix = nar * .78 + ambient + steps * .5 + fx + tens
duck = np.convolve((np.abs(nar) > .02).astype(np.float32), np.ones(int(SR * .12)) / int(SR * .12), 'same')
mix = nar * .78 + (mix - nar * .78) * (1 - .25 * np.clip(duck * 3, 0, 1))
mix *= env([(0, 0), (.25, 1), (14.7, 1), (15, 0)])
mix = np.tanh(mix / np.abs(mix).max() * 1.3) * .89
st = np.stack([mix, mix], 1)
w = wave.open(sys.argv[1], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((st * 32767).astype(np.int16).tobytes()); w.close()
print('wrote', sys.argv[1])
