# LOSTPOLYGON STUDIOS — 001–008 Cinematic Showcase

A 20-second vertical showcase (1080×1920, 60 fps, H.264 yuv420p) of the first eight
LostPolygon films. It is built entirely with the original engine (Three.js / React Three
Fiber / Remotion / FFmpeg). There is **no external AI image, video or music generation, no
generation credits were used, and no assets were uploaded anywhere.**

The eight films are left untouched. This production only *reads* their scene definitions and
films new camera work inside their worlds. Every engine addition is opt-in, and frames of all
earlier films were verified byte-identical before and after.

## What's here

| File | What it is |
|---|---|
| `derive.ts` | Turns a film's scene into a new shot: new keyframed camera (60 fps), speed ramps / slow motion, per-shot midnight-blue relight, no captions, no audio. |
| `shots.ts` | The 22 new shots (`SC-01a` … `SC-08c`), with notes. |
| `timeline.json` | The edit: every cut, source frame, transition and impact on the 120 BPM grid, plus the logo timings. Single source of truth for the picture, the sound and the beat map. |
| `edit.tsx` | The composition `LostPolygonShowcase`: grade (palette gradient map per shot), bloom, impact zooms + chromatic aberration, whips with directional blur, glow match cut, black-shape wipes, light sweeps, two-tone montage frames, grain, CRT scanlines, vignette. |
| `logo.tsx` | The logo resolve: the original logo, cut along its own facets, flies together, locks on the beat at 19.0 s and hands over to the unaltered image; blue rim, silver light sweep, particles, studio name, glitch, cut to black. |
| `logo-shards.json` | The 195 shard polygons (generated). |
| `BEATMAP.md` | Timestamped beat map (generated from `timeline.json`). |

New assets: `public/showcase/logo-alpha.png` (the original logo with an alpha channel added;
RGB unchanged).

Opt-in engine additions (no effect unless used):
- `SceneSpec.timeMap` / `outputFps` / `cameraAtOutput`;
- `CharacterInstance.eyeGlow` (glowing eyes, with fit offsets);
- environment param `creatureGlow` (the 007 creature's eyes).

## Palette

Pitch black `#020408` · midnight blue `#081424` · deep navy `#142C49` · cold steel blue
`#548DA8` · icy white `#D1E4EC`.

Each shot is relit in the 3D scene (light colours, intensities, ambient and fog chosen per
shot), then graded in the edit with its own gradient-map amount and lift, tuned to stay
readable on a phone.

## Rendering

```bash
cd ps1-horror-engine
# 1. Render the 22 shot clips from the engine (~4 min; build outputs, gitignored)
node scripts/showcase-render.mjs --all            # or: ... SC-03a SC-07c  (individual shots)
# 2. (Only if the logo PNG changes) re-cut the shards and the alpha copy
python3 scripts/showcase-logo-shards.py --preview /tmp/shards.png
# 3. Render the edit
node scripts/showcase-edit-render.mjs --preview   # 540x960 check (~3-6 min)
node scripts/showcase-edit-render.mjs             # final -> out/LostPolygon-Studios-Showcase-001-008-Final.mp4
# 4. Optional sound-designed version (procedural, numpy/scipy)
python3 scripts/showcase-sound.py --mux           # -> out/LostPolygon-Studios-Showcase-001-008-SoundDesign.mp4
# 5. Beat map
python3 scripts/showcase-beatmap.py
```

Preview in Remotion Studio: `npx remotion studio`, then open `LostPolygonShowcase` (or any
`SC-*` shot).

To change the edit, edit `timeline.json`. To change a shot, edit `shots.ts`, then re-render
that clip.

The final master is delivered outside the repo because of GitHub's file size limit. The repo
holds a compressed copy under `renders/showcase/`.

## Notes

- The first frame a render tab draws comes out brighter than the rest. Each shot renders
  8 warm-up frames that are thrown away (`LEAD` in `derive.ts`), so every clip frame is at
  steady-state brightness.
- The logo's shard flight uses hand-projected 2D transforms. Chrome's 3D compositor dropped
  occasional frames with 195 shards in flight.
- Sound version: wind bed, sub drone, beat pulse, bass impacts, whooshes, shimmer, glitch
  ticks, riser, logo impact. Loudness-normalised to −14 LUFS, true peak ≤ −2 dBTP. Silence
  after the cut to black.
