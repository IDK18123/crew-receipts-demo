# PS1 Horror Engine

A reusable engine for PS1-style survival-horror shorts, built with **Three.js, React Three Fiber, Remotion and FFmpeg**. It uses no Blender and no external assets: every texture, model and sound is generated procedurally.

Output defaults to **1080x1920 vertical (Instagram Reels)**.

```
npm install
npm run studio      # browser preview: scrub, live-edit, hot reload (Remotion Studio)
npm run preview     # fast draft MP4, 540x960     → out/<Scene>-preview.mp4
npm run final       # 1080x1920 + FFmpeg master   → out/<Scene>-reels-1080x1920.mp4
npm run still -- --frame 60                     # single PNG for checking a frame
node scripts/render.mjs --mode final --all       # every registered scene
node scripts/render.mjs --mode preview --frames 0-60
npm run sfx         # regenerate the procedural sound library (FFmpeg)
```

Measured on a 4-core cloud VM with **software** WebGL: preview 5 s ≈ 6 s; final 5 s ≈ 25 s (incl. mastering). A GPU (`REMOTION_GL=angle`) is faster.

## Making a new video

You only write a **scene file**. Copy `src/scenes/_template.ts`, edit it, and add it to `src/scenes/index.ts`. Each scene becomes a Remotion composition with the same id.

A scene is four things:

| What | Field | Example |
|---|---|---|
| Scene description | `environment` | `{type: 'hallway', params: {...}, lights: [...], fog: {...}}` |
| Dialogue | `dialogue` | `{speaker: 'man', text: '...hello?', start: 66, end: 90}` |
| Character actions | `characters[].actions` | `{type: 'walk', start: 98, end: 140, to: [0, -0.4], ease: 'hesitant'}` |
| Camera instructions | `camera.shots` | `{type: 'fixed', start: 0, end: 56, position, lookAt, fov}` |

Units: **frames** (30 fps) and **metres**. Heading `0` = facing −Z.

### Character actions
- `stand`
- `walk` (`to`, `stride`, `ease`). The stride is snapped so feet always end together.
- `turn` (`heading` in degrees, with small shuffle steps)
- `sit` (`seatHeight`, `transition`)
- `lookAt` (`target` world point: head, neck and chest share the twist)
- `lookAround` (nervous darting glances)

These layer together. Idle breathing, weight shift, blinking and slouch are always on.

### Dialogue
- `speaker: 'id'` drives the mouth from the text: vowels open wide, consonants half, gaps close.
- `speaker: null` is narration: italic subtitle, no mouth.
- `audio: 'audio/line.wav'` plays a voice clip. Put the file in `public/`.

Subtitles type on and sit at 66% height, clear of the Reels UI.

### Camera
- `fixed`: classic survival-horror angle.
- `move`: slow cinematic dolly or push between two keys, eased.
- `track`: fixed position, follows a character's head.

Shots hard-cut. `handheld` adds subtle drift.

> Portrait is narrow. A 60° vertical FOV is only about 36° wide, so keep subjects within about 15° of the look direction.

### Audio
- `audio.ambience`: a looped bed with fades.
- `audio.sfx`: one-shots at given frames.

The starter library is in `public/audio/`, synthesised by `scripts/gen-audio.sh`: drone, light buzz, footstep, low sting, door creak and whine. Drop real WAV or MP3 files in the same folder.

### Look (`look`)
- `pixelation`: 4 → the 3D renders at 270x480.
- `vertexSnap`: polygon wobble.
- `affine`: texture warping, 0..1.
- `colorDepth`: 31 = 15-bit colour.
- `exposure` and `gamma`.
- `vignette`, `grain`, `fadeIn`, `fadeOut`.

## Architecture

```
src/
  scenes/                 ← the only place future videos touch
    hallway-test.ts       5 s test scene
    _template.ts          every feature, copy me
    index.ts              registry → compositions
  engine/
    types.ts              SceneSpec format
    SceneRenderer.tsx     spec → frame (3D layer + overlays + audio)
    timeline.ts           easing, deterministic noise, light flicker patterns
    ps1/material.ts       the one PS1 shader (see below)
    ps1/textures.ts       procedural 8–64 px textures (or loadPixelTexture(png))
    characters/
      registry.ts         character definitions (proportions, colours, hair, slouch)
      pose.ts             pure pose evaluation: actions → joint angles, mouth, blink
      Character.tsx       ~250-triangle segmented rig
    environments/
      registry.tsx        type → component
      blocks.tsx          Panel, Block, GlowingDoorway, HangingBulb, WallDoor, WallFrame
      Hallway.tsx         interior corridor
      Exterior.tsx        foggy woods / roads
      FogSheets.tsx       drifting fog quads
    camera/               evaluate.ts (pure), CameraRig.tsx
    captions/Subtitles.tsx
    audio/SceneAudio.tsx
    overlay/Overlay.tsx   vignette, scanlines, fades (CSS)
scripts/
  render.mjs              bundle → Remotion render → FFmpeg master
  gen-audio.sh            FFmpeg sound synthesis
```

**Everything is a pure function of the frame number.** Poses, camera, light flicker and fog drift carry no state between frames. Remotion can therefore render frames in parallel and in any order, and Studio scrubbing is exact.

### Why it's fast
- The 3D layer renders at **¼ resolution** (270x480) and is upscaled with nearest-neighbour CSS. That's 16× fewer pixels, and it is also the PS1 look.
- One cheap shader, no post-processing passes and no three.js lights or shadows. Lighting is **fake per-vertex** point lights (max 6) computed in the vertex shader.
- Shadows are blob decals, light pools and shafts are additive quads, and the lit room behind a door is three self-lit planes.
- Textures are tiny and generated in memory (no loading), with nearest filtering and no mipmaps.
- Fog is per-vertex linear fog plus a few billboarded alpha quads.
- Captions, vignette and fades are DOM/CSS at full resolution, so text stays crisp.

### PS1 shader features
- Vertex snapping to a coarse screen grid (polygon wobble).
- Affine texture mapping, blendable.
- Gouraud lighting with wrapped diffuse.
- Per-vertex fog.
- 4x4 Bayer dither and 5-bit/channel quantisation, with per-frame grain jitter.

### Extending
- **New character:** add an entry to `characters/registry.ts` (height, build, colours, hair style, slouch).
- **New location:** write a component composed from `blocks.tsx` and register it in `environments/registry.tsx`. Remember that surfaces need subdivision for per-vertex light to show; `Panel` does this.
- **New action:** add a variant to `CharacterAction` in `types.ts` and a layer in `evaluatePose`.
- **New flicker pattern:** add it in `timeline.ts → flicker()`.

### FFmpeg mastering (final mode)
- H.264 High profile at level 4.1, CRF 17, yuv420p, 30 fps constant frame rate.
- Loudness normalised to −14 LUFS / −1.5 dBTP.
- AAC 192k at 48 kHz.
- `+faststart`.

These match Instagram's recommended upload settings.

### Rendering environment
- `REMOTION_GL`: `swangle` (default, CPU) or `angle` (GPU).
- `REMOTION_BROWSER`: path to Chrome or chrome-headless-shell. If unset, `render.mjs` auto-detects a Playwright headless shell, else Remotion downloads one.
