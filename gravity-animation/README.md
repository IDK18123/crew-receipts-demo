# Weightless: a 10-second Three.js short

A fully procedural, deterministic 3D animation: a man walks through the city
with a coffee, the coffee floats out of the cup, then cars, trash cans and
street furniture lift off, and the camera pulls back as he floats above the street.

* **Format:** 1080 × 1920 (9:16 vertical), 30 fps, exactly 10.00 s (300 frames)
* **Rendered film:** `out/weightless-1080x1920.mp4` (H.264 High + AAC 48 kHz stereo). Contact sheet: `docs_sheet.jpg`
* **Everything is procedural:** city, characters, cars, props, textures (canvas), sky and soundtrack.
  No external assets. Three.js r170 and mp4-muxer are vendored in `vendor/`, so it works offline.

## Story / timeline

| Time | Picture | Sound |
|---|---|---|
| 0–2 s | Tracking shot. The man walks toward camera down a late-afternoon street, coffee in hand | City bed, traffic, birds, distant horn, footsteps on each heel strike |
| 2.0 s | Lid pops off; the coffee rises out as a wobbling liquid sphere with orbiting droplets | Lid pop, liquid "bloop", bubbly blips |
| 2–4 s | Push-in close-up. He raises the cup, stares, tilts his head, gives a palm-up "what?" gesture | Shimmer and bell tones |
| 4.0 s | **Cut on the gravity pulse** to an over-the-shoulder shot | Reverse swell into a sub "whomp" |
| 4–7 s | Trash can, cars, cones, taxi, van, newsbox, mailbox, debris, leaves and dust lift off one by one. Car A's alarm flashes | Per-object lift-off sounds (suspension clunk and groan, can clang, cone tok, bench creak), car alarm, rising riser |
| 7.0 s | **Big hit:** the camera punches back on a curved crane path and tilts up | Sub boom, crash and brass "braam" |
| 7.2–10 s | The man's heels lift, he floats up about 4 m and drifts over the street. Bystanders float too | Wind build, awe pad, final glint, fade |

All motion is a **pure function of time** (`renderAt(t)`): no physics state, no
`Math.random`, seeded PRNGs only. Any frame renders identically in any order,
which is what makes scrubbing and offline export exact. Lift-off uses uniform
"anti-gravity" acceleration from rest (h = ½at²), with heavier objects
accelerating less. Angular acceleration eases off with drag, car wheels droop as
the suspension unloads, and there is a small rattle before each lift-off.

## Preview (mobile-friendly)

ES modules need http, not `file://`:

```bash
cd gravity-animation
node tools/serve.mjs          # → http://localhost:8080/
```

Controls: play/pause (tap or Space), scrub bar with beat markers, frame step
(← / →), mute, loop, and preview resolution (540p, 720p or full 1080×1920). The
audio clock drives the picture, so sound stays in sync.

## MP4 export (with audio)

**1. Node + headless Chromium + ffmpeg (recommended, gives the reference file)**

```bash
npm i -D playwright && npx playwright install chromium   # if Playwright is not already installed
node tools/export-mp4.mjs out/weightless-1080x1920.mp4
```

This renders all 300 frames at 1080×1920 with a 4096² shadow map, synthesizes the
soundtrack in Node with the same `src/audio.js` the browser uses, and muxes
H.264 (CRF 15, yuv420p, BT.709, faststart) with AAC 256 kb/s. Set `GPU=1` to use
a hardware GPU instead of SwiftShader.

**2. In the browser ("Export MP4" button)**

The page renders every frame offline at 1080×1920 and encodes with
**WebCodecs** (H.264) plus **mp4-muxer**. Audio is encoded as AAC where the browser
has an AAC encoder (Chrome or Edge on macOS and Windows, Safari). Where it does
not, the audio goes into the MP4 as Opus, which plays in browsers and VLC but
not in QuickTime. If WebCodecs is missing entirely, the page falls back to
real-time `MediaRecorder` MP4 capture. The **WAV** button downloads the soundtrack.

Test the browser path headlessly with `node tools/test-browser-export.mjs out/browser-export.mp4`.
On Linux Chromium this gives H.264 with Opus audio, because that build has no AAC encoder.

## Verification

```bash
node tools/verify.mjs        # stills + per-frame probe → out/verify/
```

`probe(t)` projects the subjects into the camera at every one of the 300 frames
and checks:

* The man's head is fully in frame and away from the edges in every frame. His
  full body is in frame in the wide shots.
* He is large enough to read before the pull-back.
* The coffee sphere is fully visible from 2.1 to 7 s.
* At least 2 lifted objects are on screen during 4.6–7 s.
* No floating object comes within 1.5 m of the lens.
* He is more than 2.5 m above the street by 9.5 s.

It also writes key stills and the full probe report to `out/verify/`.

## Files

```
index.html          preview player + export UI (also ?render=1 headless mode)
src/timeline.js     constants, story beats, walk integrator, float schedule (shared by picture & sound)
src/film.js         scene setup, lighting, camera (two shots + crane), posing, post (grade/vignette/grain)
src/human.js        procedural low-poly humans: joint hierarchy, walk cycle, look-at, float pose, face
src/props.js        cars (extruded profiles), trash cans, cones, bench, lamps, trees, cup...
src/city.js         street, sidewalks, instanced buildings/windows, storefront interiors, skyline, sky
src/audio.js        deterministic synth (footsteps, pops, impacts, alarm, riser, braam, pad, reverb) + WAV
src/exporter.js     WebCodecs/mp4-muxer exporter and MediaRecorder fallback
tools/*.mjs         static server, headless MP4 exporter, verifier
```
