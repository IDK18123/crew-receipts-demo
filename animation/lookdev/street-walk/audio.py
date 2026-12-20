# Street walk shot: sound (numpy only). usage: audio.py info.json out.wav
import sys, json, wave, numpy as np
SR = 48000
info = json.load(open(sys.argv[1])); names = sorted(info)
DUR = len(names) / 30.0; N = int(SR * DUR); t = np.arange(N) / SR
rng = np.random.default_rng(842)
def fftfilt(x, lo=None, hi=None):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); g = np.ones_like(f)
    if hi: g *= 1 / np.sqrt(1 + (f / hi) ** 4)
    if lo: g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4)
    return np.fft.irfft(X * g, len(x)).astype(np.float32)
def place(buf, x, at, gain=1.0):
    i = int(at * SR); j = min(N, i + len(x))
    if j > i: buf[i:j] += x[:j - i] * gain
env = lambda pts: np.interp(t, *zip(*pts)).astype(np.float32)

# footfalls from the actor's foot plants (lift → 0); distance attenuation from his depth
plants = []; prev = None
for k in names:
    f = info[k]['feet']
    if prev:
        for i in (0, 1):
            if prev[i] > .02 and f[i] <= .02: plants.append((info[k]['t'], info[k]['pos'][1]))
    prev = f
steps = np.zeros(N, np.float32)
for (a, z) in plants:
    n = int(SR * .12); tt = np.arange(n) / SR
    s = rng.standard_normal(n) * np.exp(-tt / .018) * .55 + np.sin(2 * np.pi * 110 * tt) * np.exp(-tt / .03) * .4   # soft rubber sole
    s = fftfilt(s.astype(np.float32), lo=120, hi=3200)
    scuff = fftfilt((rng.standard_normal(n) * np.exp(-tt / .05)).astype(np.float32), lo=1500, hi=6000) * .08
    d = max(1.0, (z + 160) / 400.0)            # metres-ish from camera
    place(steps, (s + scuff) * rng.uniform(.85, 1.0), a - .01, .9 / d)
# city bed: low rumble + air, a few distant birds, two traffic passes
amb = fftfilt(rng.standard_normal(N).astype(np.float32), lo=50, hi=800) * .55 + fftfilt(rng.standard_normal(N).astype(np.float32), lo=1500, hi=6000) * .05
for k in range(4):
    a = rng.uniform(.5, DUR - 1); f0 = rng.uniform(2800, 3900)
    for c in range(3):
        n = int(SR * .07); tt = np.arange(n) / SR
        place(amb, (np.sin(2 * np.pi * (f0 + 1700 * tt / .07) * tt) * np.hanning(n)).astype(np.float32), a + c * .11, .02)
amb /= np.abs(amb).max()
car = np.zeros(N, np.float32); base = fftfilt(rng.standard_normal(N).astype(np.float32), lo=45, hi=650)
for tc, w in [(2.2, 1.6), (7.4, 2.2)]:
    car += base * np.exp(-((t - tc) / w) ** 2) * .9
# unease: a low tone that blooms when he glances at the street, and a faint high shimmer
tone = (np.sin(2 * np.pi * 55 * t) * .6 + np.sin(2 * np.pi * 82.4 * t + .4) * .4) * env([(0, 0), (6.0, 0), (6.6, .16), (8.4, .2), (DUR, .05)])
shim = np.sin(2 * np.pi * 1318.5 * t) * (.5 + .5 * np.sin(2 * np.pi * .7 * t)) * env([(0, 0), (6.1, 0), (6.8, .025), (DUR, .03)])
mix = amb * .2 + car * .16 + steps * .55 + fftfilt((tone + shim).astype(np.float32), hi=2400)
mix *= env([(0, 0), (.3, 1), (DUR - .5, 1), (DUR, 0)])
mix = np.tanh(mix / np.abs(mix).max() * 1.2) * .89
w = wave.open(sys.argv[2], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.stack([mix, mix], 1) * 32767).astype(np.int16).tobytes()); w.close(); print('wrote', sys.argv[2], len(plants), 'steps')
