# 006 The Snow Globe — voices and timing

All voices: ElevenLabs (eleven_v3), generated with `scripts/eleven.py public/audio/snowglobe/lines.json`, two takes per line (a/b), the better take chosen by ear and Whisper check. Processing: `scripts/prep-voice.py public/audio/snowglobe/prep.json` (silence tightening only — no speed or pitch change), which writes `src/scenes/snowglobe-timing.ts`.

Voices from beyond the sky (g01, w01, g02) are the same dry takes through a long multi-tap echo and low-shelf (g02 lighter, so the whisper stays intelligible).

| Clip | Who | Take | Starts (s) |
|---|---|---|---|
| n01 | Narrator (Danny, older) — "Mark" | b | 0.35 |
| n02 | Narrator (Danny, older) — "Mark" | b | 11.42 |
| n03 | Narrator (Danny, older) — "Mark" | a | 14.63 |
| s01 | Sister — "Tilly" (shared library) | a | 23.61 |
| n04 | Narrator (Danny, older) — "Mark" | b | 26.17 |
| n05 | Narrator (Danny, older) — "Mark" | a | 33.71 |
| n06 | Narrator (Danny, older) — "Mark" | a | 37.82 |
| n07 | Narrator (Danny, older) — "Mark" | a | 45.84 |
| n08 | Narrator (Danny, older) — "Mark" | b | 49.71 |
| n09 | Narrator (Danny, older) — "Mark" | b | 55.15 |
| n10 | Narrator (Danny, older) — "Mark" | a | 57.98 |
| n11 | Narrator (Danny, older) — "Mark" | a | 66.40 |
| n12 | Narrator (Danny, older) — "Mark" | b | 72.75 |
| n13 | Narrator (Danny, older) — "Mark" | a | 78.00 |
| g01 | Unknown girl — "Lola" (shared library) | a | 82.89 |
| w01 | Unknown woman — "Sarah" | a | 86.59 |
| n14 | Narrator (Danny, older) — "Mark" | a | 89.27 |
| g02 | Unknown girl — "Lola" (shared library) | a | 96.34 |

Film length 99.7 s (2990 frames at 30 fps). Cut to black 0.2 s after the whisper ends; 1.2 s of black.

Final-mix check: Whisper (small.en) on the full mix transcribes every line correctly; voice sits a median 17.8 dB above the effects (10th percentile 4.5 dB, at the edges of lines). No music track.

## v2 final polish (006-TheSnowGlobe-Final-v2-1080x1920)
- The voice, cue timing and mix are unchanged; no new ElevenLabs generations. The audio was re-mastered from the same lossless mix: -14.1 LUFS integrated, -1.4 dBFS peak, voice over bed median 17.7 dB.
- Fixed Z-fighting and flicker at the source: polygon-offset layers, real separation between coplanar surfaces, per-shot near/far, finer vertex snap, no handheld jitter, nearest-mipmap minification on snow-town textures. Alternating-pixel flicker in the final is down 50-60% on the town and blizzard shots; what remains is falling snow and twinkling lights.
- Giant fingers: lit and hazed instead of glowing, knuckle creases, fingertip pads pressed against the glass.
- Miniature Danny: a key light in the miniature room and tighter framing, so the face, hair and red sweater read clearly.
- Close-ups 39, 41 and 42 re-framed from above eye level, with a warm face glow from the window.
- The v1 render is kept as 006-TheSnowGlobe-Final-1080x1920-repo.mp4.
