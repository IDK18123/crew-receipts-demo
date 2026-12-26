"""Write the showcase's timestamped beat map from timeline.json (src/productions/showcase-001-008/BEATMAP.md)."""
import json
T = json.load(open('src/productions/showcase-001-008/timeline.json'))
F = T['fps']
ts = lambda f: f'{f / F:05.2f}s'
beat = lambda f: f'{f / 30:.2f}'
out = ['# Beat map: LostPolygon Studios 001–008 Showcase', '',
       f"{T['bpm']} BPM, {F} fps, {T['durationInFrames']} frames (20.00 s). One beat = 0.5 s = 30 frames; 8th = 15 frames; 16th = 7.5 frames (cut on 7/8 alternately).", '',
       '| Time | Frame | Beat | Section | Shot (clip) | Cut / transition | Impact | Action |', '|---|---|---|---|---|---|---|---|']
sec = lambda f: next(s['name'] for s in T['sections'] if s['start'] <= f < s['end'])
for s in T['segments']:
    imp = ', '.join(f'{ts(i)} (f{i})' for i in s.get('impacts', []))
    fx = s.get('in', 'hard cut') + (' · two-tone' if s.get('twoTone') else '')
    out.append(f"| {ts(s['start'])}–{ts(s['end'])} | {s['start']}–{s['end']} | {beat(s['start'])} | {sec(s['start'])} | {s['clip']} (from f{s['src']}{', rate ' + str(s['rate']) if s.get('rate') else ''}) | {fx} | {imp} | {s.get('note', '')} |")
out.append(f"| {ts(1072)}–{ts(1080)} | 1072–1080 | 35.73 | Climax montage | (black) | — | | A breath of black before the logo |")
L = T['logo']
for k, label in [('start', 'Logo section begins: dust, cold haze'), ('assembleFrom', 'Shards of the original logo start flying in'), ('impact', 'IMPACT on the beat: shards lock, flash, shock ring, particle burst, hand-over to the unaltered logo'), ('text', 'LOSTPOLYGON STUDIOS resolves (tracking closes, blur clears)'), ('glitch', 'CRT glitch'), ('cutToBlack', 'Deliberate hard cut to black (held to the end)')]:
    out.append(f"| {ts(L[k])} | {L[k]} | {beat(L[k])} | LostPolygon Studios logo | — | — | {'yes' if k == 'impact' else ''} | {label} |")
open('src/productions/showcase-001-008/BEATMAP.md', 'w').write('\n'.join(out) + '\n')
print('ok')
