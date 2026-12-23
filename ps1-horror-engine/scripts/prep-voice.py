#!/usr/bin/env python3
"""
Turns cached ElevenLabs clips into mix-ready WAVs + a timing file.

    python3 scripts/prep-voice.py public/audio/stay-asleep/prep.json

prep.json: {"fps": 30, "ts_out"?: path relative to prep.json, "clips": [{"id", "src", "gain_to"?, "fx"?, "phrases"?}]}
  gain_to  target mean level in dB (static gain + limiter, no pumping)
  fx       extra ffmpeg filter chain (radio EQ, reverb, distortion...)
  phrases  caption phrases; timed from the ElevenLabs character alignment
  tighten  optional {lead, tail, max_gap, keep_gap, thresh}: removes dead air (no speed or pitch
           change). Leading/trailing silence is cut to lead/tail seconds, and every inner pause
           longer than max_gap is shortened to keep_gap (breaths are louder than thresh dB below
           the clip's speech level, so they stay). Alignment times are remapped through the cuts.
           A spec-level "tighten" is the default for every clip; a clip can set "tighten": null.

Writes <id>.wav (48 kHz stereo) and timing.json:
  {id: {duration, speech: [start, end], phrases: [{text, start, end}], envelope: [per-frame 0..1]}}
The envelope drives mouth movement from the actual audio.
"""
import json, os, re, struct, subprocess, sys


def mean_db(path):
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', path, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.search(r'mean_volume: (-?[\d.]+) dB', e).group(1))


def duration(path):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout)


def envelope(path, fps):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout
    n = len(raw) // 2
    s = struct.unpack(f'<{n}h', raw[: n * 2])
    hop = 16000 // fps
    rms = []
    for i in range(0, n, hop):
        w = s[i:i + hop]
        rms.append((sum(x * x for x in w) / max(1, len(w))) ** 0.5)
    peak = sorted(rms)[int(len(rms) * 0.95)] or 1
    return [round(min(1.0, r / peak), 3) for r in rms]


def align_phrases(align, phrases, text_hint):
    chars = ''.join(align['characters'])
    st, en = align['character_start_times_seconds'], align['character_end_times_seconds']
    out, pos = [], 0
    for ph in phrases:
        # Match on letters only, so punctuation / tags / apostrophes don't matter.
        want = re.sub(r'[^a-z]', '', ph.lower())
        letters = [(i, c) for i, c in enumerate(chars.lower()) if c.isalpha() and i >= pos]
        seq = ''.join(c for _, c in letters)
        k = seq.find(want)
        if k < 0:
            sys.exit(f'phrase not found in alignment: {ph!r} in {chars!r}')
        i0, i1 = letters[k][0], letters[k + len(want) - 1][0]
        out.append({'text': ph, 'start': round(st[i0], 3), 'end': round(en[i1], 3)})
        pos = i1 + 1
    return out


def tighten_audio(src, out, opt):
    """Cut dead air from src (dry voice) into out (48 kHz mono wav). Returns a time map old->new."""
    import numpy as np
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).copy()
    sr, hop = 48000, 480
    n = len(x) // hop
    rms = np.sqrt(np.mean(x[: n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
    db = 20 * np.log10(rms)
    ref = np.percentile(db, 98)
    loud = db > ref + opt.get('thresh', -38)
    idx = np.flatnonzero(loud)
    if len(idx) == 0:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '48000', out], check=True)
        return lambda t: t
    lead, tail = opt.get('lead', 0.06), opt.get('tail', 0.18)
    max_gap, keep_gap = opt.get('max_gap', 0.45), opt.get('keep_gap', 0.32)
    # Runs of speech (in hops), merged across gaps up to max_gap.
    runs = []
    s0 = idx[0]
    prev = idx[0]
    for i in idx[1:]:
        if (i - prev) * hop / sr > max_gap:
            runs.append((s0, prev + 1))
            s0 = i
        prev = i
    runs.append((s0, prev + 1))
    # Keep each run plus padding; long gaps between runs become keep_gap (half on each side).
    segs = []
    for k, (a, b) in enumerate(runs):
        pa = lead if k == 0 else keep_gap / 2
        pb = tail if k == len(runs) - 1 else keep_gap / 2
        segs.append((max(0, a * hop - int(pa * sr)), min(len(x), b * hop + int(pb * sr))))
    fade = int(0.012 * sr)
    parts, cmap, t_new = [], [], 0
    for a, b in segs:
        seg = x[a:b].copy()
        f = min(fade, len(seg) // 2)
        seg[:f] *= np.linspace(0, 1, f)
        seg[-f:] *= np.linspace(1, 0, f)
        parts.append(seg)
        cmap.append((a / sr, b / sr, t_new))
        t_new += (b - a) / sr
    y = np.concatenate(parts)
    import wave
    with wave.open(out, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())

    def remap(t):
        for a, b, tn in cmap:
            if t < a:
                return tn
            if t <= b:
                return tn + (t - a)
        return t_new
    return remap


def main(spec_path):
    d = os.path.dirname(os.path.abspath(spec_path))
    spec = json.load(open(spec_path))
    fps = spec.get('fps', 30)
    timing = {}
    for c in spec['clips']:
        src = os.path.join(d, c['src'])
        wav = os.path.join(d, c['id'] + '.wav')
        chain = c.get('fx', 'anull')
        tmp = wav + '.tmp.wav'
        topt = c['tighten'] if 'tighten' in c else spec.get('tighten')
        remap = None
        if topt:
            dry = wav + '.dry.wav'
            remap = tighten_audio(src, dry, topt)
            src = dry
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af', chain, '-ar', '48000', '-ac', '2', tmp], check=True)
        if remap:
            os.remove(src)
        g = c.get('gain_to')
        post = f'volume={g - mean_db(tmp):.2f}dB,alimiter=limit=0.89:level=false' if g is not None else 'anull'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', post, '-ar', '48000', '-ac', '2', wav], check=True)
        os.remove(tmp)
        t = {'duration': round(duration(wav), 3)}
        al = os.path.join(d, os.path.splitext(c['src'])[0] + '.align.json')
        if os.path.exists(al):
            a = json.load(open(al))
            if remap:
                a = dict(a, character_start_times_seconds=[remap(t) for t in a['character_start_times_seconds']], character_end_times_seconds=[remap(t) for t in a['character_end_times_seconds']])
            letters = [i for i, ch in enumerate(a['characters']) if ch.isalpha()]
            t['speech'] = [round(float(a['character_start_times_seconds'][letters[0]]), 3), round(float(a['character_end_times_seconds'][letters[-1]]), 3)]
            if c.get('phrases'):
                t['phrases'] = align_phrases(a, c['phrases'], c.get('text'))
            t['envelope'] = envelope(wav, fps)
        timing[c['id']] = t
        print(f"{c['id']:16s} {t['duration']:.2f}s speech {t.get('speech')}  {[p['text'][:18] + '@' + str(p['start']) for p in t.get('phrases', [])]}")
    json.dump(timing, open(os.path.join(d, 'timing.json'), 'w'))
    if spec.get('ts_out'):
        # Also as a TypeScript module the scene imports (keeps the bundle free of JSON config).
        ts = os.path.join(os.path.dirname(os.path.abspath(spec_path)), spec['ts_out'])
        with open(ts, 'w') as fh:
            fh.write('// Generated by scripts/prep-voice.py output (prep.json timing). Measured, not guessed.\n')
            fh.write('export interface ClipTiming {duration: number; speech?: [number, number]; phrases?: {text: string; start: number; end: number}[]; envelope?: number[]}\n')
            fh.write('export const TIMING: Record<string, ClipTiming> = ' + json.dumps(timing, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    main(sys.argv[1])
