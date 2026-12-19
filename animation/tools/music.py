import numpy as np, wave, sys
SR = 44100; DUR = 29.0
out = np.zeros(int(SR * DUR))
def note(f, t0, d, amp, kind='pluck'):
    n = int(d * SR); tt = np.arange(n) / SR
    if kind == 'pluck':
        env = np.exp(-tt * 3.2) * np.minimum(1, tt * 200)
        w = np.sin(2*np.pi*f*tt) + .35*np.sin(4*np.pi*f*tt) + .12*np.sin(6*np.pi*f*tt)
    elif kind == 'pad':
        env = np.minimum(1, tt / .6) * np.minimum(1, (d - tt) / .8)
        w = sum(np.sin(2*np.pi*f*(1+dt)*tt) for dt in (-.003, 0, .003)) / 3
    else:  # bell
        env = np.exp(-tt * 2.0)
        w = np.sin(2*np.pi*f*tt) + .5*np.sin(2*np.pi*f*2.76*tt) + .25*np.sin(2*np.pi*f*5.4*tt)
    i = int(t0 * SR); seg = out[i:i+n]; seg += (w * env * amp)[:len(seg)]
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
BEAT = 60 / 92
chords = [[60,64,67],[57,60,64],[53,57,60],[55,59,62]]  # C Am F G
t, k = 0.3, 0
while t < 27.5:
    ch = chords[k % 4]
    for m in ch: note(hz(m - 12), t, BEAT * 4 + .6, .05, 'pad')
    arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2] + 12, ch[1] + 12, ch[2], ch[1]]
    for j, m in enumerate(arp):
        note(hz(m + 12), t + j * BEAT / 2, 1.2, .09 if j % 2 == 0 else .06)
    t += BEAT * 4; k += 1
note(hz(93), 4.66, 1.2, .07, 'bell')             # door chime (spring bell over the door)
note(hz(96), 4.70, 1.2, .05, 'bell')
note(hz(93), 10.72, 1.2, .06, 'bell')            # door chime: he leaves
note(hz(96), 10.76, 1.2, .045, 'bell')
note(hz(88), 7.72, 2.5, .25, 'bell')             # counter bell: his finger tap
note(hz(84), 23.7 + 1.9, 2.5, .12, 'bell')     # final sparkle
note(hz(91), 23.7 + 2.2, 2.5, .10, 'bell')
fade = np.minimum(1, np.minimum(np.arange(len(out)) / (SR * .4), (len(out) - np.arange(len(out))) / (SR * 1.5)))
out *= fade
out = out / np.max(np.abs(out)) * .8
# simple stereo widening via short delay
L = out; R = np.concatenate([np.zeros(300), out[:-300]])
pcm = (np.stack([L, R], 1) * 32767).astype(np.int16)
with wave.open(sys.argv[1], 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(pcm.tobytes())
