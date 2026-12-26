#!/usr/bin/env python3
"""
009 The Last City: offline soundtrack (LostPolygon Studios).

    node_modules/.bin/esbuild scripts/city-dump.ts --bundle --platform=node --format=esm --outfile=out/city-dump.mjs --log-level=error
    node out/city-dump.mjs > public/audio/city/timeline.json
    python3 scripts/city-mix.py      # -> out/city-mix/{narration,dialogue,ambience,sfx,music}.wav, master.wav, master-nomusic.wav

Voices: the prepped ElevenLabs takes (public/audio/city/*.wav). Effects: the house library in
public/audio, ten generated effects (public/audio/city/sfx) and a few synthesised here (breaker
clunks, sub rumble). Score: a minimal original drone/piano score synthesised here.
Narration is dominant: music, ambience and effects are ducked under every voice. The low end at
the entity is kept restrained. The last line is heard in near silence; the black is silent.
Both masters are normalised to -14 LUFS integrated, true peak below -1 dBTP. Deterministic.
"""
import importlib.util, json, os, subprocess
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('mt', os.path.join(ROOT, 'scripts/mix-train.py'))
mt = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mt)  # reuse the 008 DSP toolkit (place, filters, reverbs, synth voices)
SR = mt.SR
place, load, write, fft_lp, fft_hp, wet, make_ir, env_follow = mt.place, mt.load, mt.write, mt.fft_lp, mt.fft_hp, mt.wet, mt.make_ir, mt.env_follow
drone, piano, thud, tvec, adsr, stereo, strings, saw_pad = mt.drone, mt.piano, mt.thud, mt.tvec, mt.adsr, mt.stereo, mt.strings, mt.saw_pad

A = os.path.join(ROOT, 'public/audio/city')
LIB = os.path.join(ROOT, 'public/audio')
OUT = os.path.join(ROOT, 'out/city-mix')
TL = json.load(open(os.path.join(A, 'timeline.json')))
T = TL['total']
N = int(T * SR) + SR
VO, C, EV = TL['VO'], TL['CUT'], TL['EV']
rng = np.random.default_rng(9)


def stem():
    return np.zeros((N, 2), np.float32)


def lib(name):
    return load(os.path.join(LIB, name))


def fx(name):
    return load(os.path.join(A, 'sfx', name + '.mp3'))


def bed(x, t0, t1, gain, fade=0.4, dst=None, lp=None, hp=None):
    """Loop x over [t0, t1] with short fades at the cuts."""
    n = int((t1 - t0) * SR)
    if n <= 0:
        return
    reps = n // len(x) + 2
    y = np.concatenate([x] * reps)[:n].copy()
    if lp:
        y = fft_lp(y, lp, 2)
    if hp:
        y = fft_hp(y, hp, 2)
    place(dst, y, t0, gain, fade_in=fade, fade_out=fade)


def auto(points):
    ts = np.array([p[0] for p in points]) * SR
    gs = np.array([p[1] for p in points])
    return np.interp(np.arange(N), ts, gs).astype(np.float32)


IR_ROOM = make_ir(0.35, bright=6500, seed=11)
IR_HALL = make_ir(1.6, pre=0.02, bright=4500, seed=12)
IR_CITY = make_ir(2.8, pre=0.05, bright=3000, seed=13)
IR_MUSIC = make_ir(4.5, pre=0.03, bright=5000, seed=14)


def build():
    NARR, DLG, AMB, FX, MUS = stem(), stem(), stem(), stem(), stem()

    # ---------------------------------------------------------------- voices
    for k, t in VO.items():
        x = load(os.path.join(A, k + '.wav'))
        if k[0] == 's':
            place(NARR, x, t, 1.0)
        else:
            # Dialogue sits in its room: a little of the office / the observation room.
            ir = IR_HALL if k in ('p4', 'd4') else IR_ROOM
            y = wet(np.concatenate([x, np.zeros((SR, 2), np.float32)]), ir, 0.14)
            place(DLG, y, t, 0.95, pan=(-0.12 if k[0] == 'p' else 0.12))

    # ---------------------------------------------------------------- ambience beds
    wind = lib('wind-low.wav')
    room = lib('room-tone.wav')
    hum = fx('hum')
    street = fx('street')
    vent = lib('vent-hum.wav')
    drn = lib('ambience-drone.wav')
    # A: the city at night, a low electrical hum that dies at midnight.
    bed(wind, C['a1'], C['b1'], 0.35, dst=AMB)
    citym = np.concatenate([vent] * 4)
    bed(citym, C['a1'], EV['midnight1'] + 1.6, 0.22, dst=AMB, lp=900)
    # B/C: day street; warm memory rooms.
    bed(street, C['b1'], C['b3'], 0.55, dst=AMB)
    bed(hum, C['b3'], C['b4'], 0.25, dst=AMB, lp=2500)
    bed(room, C['b4'], C['b5'], 0.4, dst=AMB)
    bed(street, C['b5'], C['c3'], 0.55, dst=AMB)
    bed(room, C['c3'], C['d1'], 0.45, dst=AMB)
    # D/E: the power station.
    bed(hum, C['d1'], C['f1'], 1.0, dst=AMB)
    # F: the abandoned floor; the city before and after midnight.
    bed(room, C['f1'], C['f3'], 0.5, dst=AMB, lp=3000)
    bed(wind, C['f2'], C['k1'], 0.4, dst=AMB)
    bed(citym, C['f3'], EV['dark2'] + 1.2, 0.25, dst=AMB, lp=900)
    # I: grief, almost nothing; the memory heard as if through a wall.
    bed(street, C['i2'], C['i3'], 0.18, dst=AMB, lp=700)
    bed(room, C['i4'], C['j1'], 0.4, dst=AMB)
    # K: a cold morning room.
    bed(room, C['k1'], EV['black'], 0.5, dst=AMB)
    bed(wind, C['k1'], EV['black'], 0.12, dst=AMB, lp=1200)

    # ---------------------------------------------------------------- effects
    siren = fx('siren')
    # Midnight (hook): the siren, the blocks' breakers tripping outward from the street.
    place(FX, wet(siren, IR_CITY, 0.35), EV['midnight1'] - 0.15, 0.35, fade_out=1.2, dur=C['b1'] - EV['midnight1'] + 0.1)
    for i in range(9):
        t = EV['midnight1'] + 0.15 + i * 0.16 + rng.uniform(0, 0.08)
        place(FX, wet(thud(0.5, 90, 45, 0.8), IR_CITY, 0.6), t, 0.22 * (1 - i / 12), pan=rng.uniform(-0.6, 0.6))
    # Station: footsteps (d1 walk, d5 walk), the terminal keys.
    step = lib('footstep.wav')
    for t0, t1, g in [(C['d1'] - 0.3, C['d2'] - 0.3, 0.3), (C['d5'] - 0.1, C['e1'] + 0.3, 0.3)]:
        t = t0
        while t < t1:
            place(FX, wet(step, IR_HALL, 0.3), t, g, pan=rng.uniform(-0.2, 0.2))
            t += 0.52
    # Observation floor: two people's footsteps in the corridor (echo), the flashlight click.
    echo = lib('footstep-echo.wav')
    t = C['f1'] - 0.4
    while t < C['f2'] + 1.6:
        place(FX, echo, t, 0.3, pan=-0.2)
        place(FX, echo, t + 0.27, 0.24, pan=0.2)
        t += 0.56
    # Midnight (the night of the buses): the siren from the towers, the breakers, then the dark.
    place(FX, wet(siren, IR_CITY, 0.4), EV['siren2'], 0.2, fade_out=2.5, dur=EV['dark2'] - EV['siren2'] + 3.5)
    place(FX, wet(siren, IR_CITY, 0.5), EV['siren2'] + 1.3, 0.15, pan=0.5, fade_out=2.5, dur=EV['dark2'] - EV['siren2'] + 2.0)
    for i in range(8):
        place(FX, wet(thud(0.5, 90, 45, 0.8), IR_CITY, 0.6), EV['dark2'] + 0.12 + i * 0.18, 0.1 * (1 - i / 10), pan=rng.uniform(-0.6, 0.6))
    # The gate, the buses (each engine as it comes up the ramp and through the gate; departures).
    gate = fx('gate')
    place(FX, wet(gate, IR_CITY, 0.3), 88.4, 0.3, fade_out=0.8)
    place(FX, wet(gate, IR_CITY, 0.4), 112.0, 0.28, fade_out=1.0)
    bus = fx('bus')
    for i, b in enumerate(TL['buses']):
        near = 0.42 if C['g1'] <= b['t0'] + 2 <= C['g3'] else 0.3
        place(FX, wet(bus, IR_CITY, 0.3), b['t0'] + 0.5, near, pan=-0.3 + i * 0.3, fade_in=0.6, fade_out=1.5)
        place(FX, wet(bus[int(3.0 * SR):], IR_CITY, 0.5), b['depart'] - 0.4, 0.22, pan=0.3, fade_out=2.0, dur=6.0)
    # Doors of the buses (air brakes): a soft hiss as each stops.
    for b in TL['buses']:
        n = int(0.8 * SR)
        hiss = fft_hp(rng.standard_normal((n, 2)).astype(np.float32), 2500, 2) * np.exp(-np.arange(n) / (0.25 * SR))[:, None]
        place(FX, wet(hiss, IR_CITY, 0.5), b['arrive'] + 0.2, 0.06)
    # The tremor: objects rattle, dust; colossal footfalls, a restrained low rumble (no sub boom).
    rattle = fx('rattle')
    place(FX, rattle, EV['tremble'], 0.5, fade_in=0.6, fade_out=1.0, dur=C['i1'] - EV['tremble'] + 0.4, loop=True)
    steps = fx('steps')
    place(FX, fft_hp(steps, 38, 2), EV['tremble'] - 0.2, 0.4, fade_in=1.0, fade_out=1.5, dur=C['i1'] - EV['tremble'] + 1.0, loop=True)
    rum = fft_lp(rng.standard_normal((int(14 * SR), 2)).astype(np.float32), 80, 3)
    rum = fft_hp(rum, 32, 2)
    rum *= adsr(len(rum), 3.0, 2.5)[:, None]
    place(FX, rum, EV['tremble'], 0.8, fade_out=1.5)
    # The screams, far away across the field (never close).
    scr = fx('screams')
    scr = scr / (np.abs(scr).max() + 1e-6)
    place(FX, wet(fft_lp(scr, 3500, 2), IR_CITY, 0.55), EV['screams'], 0.22, fade_in=0.4, fade_out=2.0, dur=C['i1'] - EV['screams'] + 0.2)
    # He is pulled away: a scuff of shoes.
    place(FX, step, EV['pull'] + 0.25, 0.3, pan=-0.1)
    place(FX, step, EV['pull'] + 0.55, 0.3, pan=0.1)
    place(FX, step, EV['pull'] + 0.9, 0.25)
    # The morning: the knock (quiet), the door, the envelope.
    place(FX, wet(fx('knock'), IR_ROOM, 0.2), EV['knock'] - 0.15, 0.45)
    place(FX, step, EV['knock'] + 1.1, 0.18)
    place(FX, step, EV['knock'] + 1.65, 0.18)
    place(FX, lib('door-creak.wav'), EV['doorOpen'] - 0.1, 0.3, fade_out=0.6, dur=2.0)
    env = fx('envelope')
    env = env / (np.abs(env).max() + 1e-6)
    place(FX, env, C['k4'] + 0.2, 0.35)

    # ---------------------------------------------------------------- score (minimal, original)
    def at(x, t, g, fade_in=0.0, fade_out=0.0):
        place(MUS, x, t, g, fade_in=fade_in, fade_out=fade_out)

    # Childhood and the letters: a warm, quiet pad and a few piano notes (D major colour).
    warm = saw_pad([50, 57, 62, 66], C['c3'] - C['b3'], a=2.5, r=2.0, cutoff=0.45)
    at(warm, C['b3'], 0.12)
    for tn, m in [(C['b3'] + 0.6, 74), (C['b4'] + 0.4, 78), (C['b4'] + 2.0, 76), (C['c1'] + 0.5, 69), (C['c2'] + 1.0, 71)]:
        at(wet(np.concatenate([piano(m, 3.5, 0.35), np.zeros((SR * 2, 2), np.float32)]), IR_MUSIC, 0.5), tn, 0.3)
    letters = strings([62, 66, 69], C['d1'] - C['c3'], a=2.0, r=1.5, bright=0.6)
    at(letters, C['c3'], 0.12)
    # The discovery: the warmth goes; one cold low tone under the station and the confession.
    at(drone(36.7, C['f1'] - C['d2'], a=4, r=3, detune=0.12), C['d2'], 0.07)
    at(strings([45, 52], C['e6'] - C['e5'], a=1.6, r=1.2, bright=0.5), C['e5'] + 0.4, 0.12)
    # That night: a slow pulse of low strings toward midnight; silence after the dark falls.
    at(strings([38, 45], EV['dark2'] - C['f1'], a=3.0, r=1.0, bright=0.45), C['f1'], 0.12)
    # The buses: a single held low note; the field: nothing but the wind.
    at(drone(41.2, C['h1'] - C['g1'], a=3, r=3, detune=0.1), C['g1'] + 0.5, 0.06)
    # The entity: no music. Grief: a slow descending piano phrase over a dark pad.
    at(saw_pad([38, 45, 50], C['j2'] - C['i1'], a=3.0, r=3.0, cutoff=0.35), C['i1'] + 0.5, 0.1)
    for tn, m in [(C['i1'] + 1.0, 69), (C['i1'] + 3.2, 66), (C['i2'] + 1.0, 64), (C['i3'] + 0.5, 62), (C['i4'] + 0.8, 57), (C['i4'] + 3.5, 54)]:
        at(wet(np.concatenate([piano(m, 4.0, 0.4), np.zeros((SR * 2, 2), np.float32)]), IR_MUSIC, 0.55), tn, 0.3)
    # The government: the cold tone returns; the morning: a thin high string, then out before the last line.
    at(drone(36.7, C['k1'] - C['j1'], a=2, r=2, detune=0.12), C['j1'], 0.07)
    at(strings([74], VO['s12'] - 0.4 - C['k3'], a=3.0, r=0.6, bright=0.5), C['k3'], 0.12)

    # ---------------------------------------------------------------- ducking + the ending
    v = env_follow(NARR + DLG)
    k = np.clip(v / 0.05, 0, 1)
    MUS *= (1 - 0.6 * k)[:, None]
    AMB *= (1 - 0.4 * k)[:, None]
    FX *= (1 - 0.5 * k)[:, None]
    # The last line in near silence; the black is silent.
    quiet = auto([(0, 1), (VO['s12'] - 0.5, 1), (VO['s12'] - 0.1, 0.15), (EV['black'] - 0.02, 0.15), (EV['black'], 0.0), (T + 1, 0.0)])
    for s in (AMB, FX, MUS):
        s *= quiet[:, None]
    blk = int(EV['black'] * SR)
    NARR[blk:] = 0
    DLG[blk:] = 0
    return {'narration': NARR, 'dialogue': DLG, 'ambience': AMB, 'sfx': FX, 'music': MUS}


def lufs(path):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'loudnorm=I=-14:TP=-1:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True)
    return json.loads(r.stderr[r.stderr.rindex('{'):])


def finish(stems, keys, name):
    mix = sum(stems[k] for k in keys)
    pre = os.path.join(OUT, f'{name}-pre.wav')
    write(pre, mix * 0.5)
    m = lufs(pre)
    g = 0.5 * 10 ** ((-14.0 - float(m['input_i']) + 0.5) / 20)
    s = os.path.join(OUT, f'{name}-sum.wav')
    write(s, mix * g)
    m2 = lufs(s)
    af = (f"alimiter=limit=0.6:level=false:attack=4:release=80,"
          f"loudnorm=I=-14:TP=-2.0:LRA=11:measured_I={m2['input_i']}:measured_TP={m2['input_tp']}:measured_LRA={m2['input_lra']}:measured_thresh={m2['input_thresh']}:offset={m2['target_offset']}:linear=true,aresample={SR}")
    out = os.path.join(OUT, f'{name}.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', s, '-af', af, '-c:a', 'pcm_s24le', out], check=True)
    os.remove(pre)
    os.remove(s)
    fin = lufs(out)
    print(name, json.dumps({'I': fin['input_i'], 'TP': fin['input_tp'], 'LRA': fin['input_lra']}))
    return g


def main():
    os.makedirs(OUT, exist_ok=True)
    stems = build()
    g = finish(stems, list(stems), 'master')
    finish(stems, ['narration', 'dialogue', 'ambience', 'sfx'], 'master-nomusic')
    for k, x in stems.items():
        write(os.path.join(OUT, f'{k}.wav'), x * g)


if __name__ == '__main__':
    main()
