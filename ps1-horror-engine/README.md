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
- `eyes` (`closed` 0..1: sleepers, sleepwalkers)
- `speak` (`envelope`: per-frame loudness from the real voice clip, so the mouth follows the audio)
- `lie` (`at` = feet on the mattress, `heading` = the way the body faced before lying back, so the head ends up on the opposite side, `still` = no breathing or head motion)
- `smile` (a wide, closed-lip grin)

The `factory` environment has a few opt-in parameters, used by The Factory's final cut:
- `feed: {x}`: line A runs out of a hatch from the manufacturing room, with a feed belt inside and a "containers must remain sealed" sign.
- `clockKeys`: line A has its own clock, so it can stop while the plant keeps running.
- `shake.frames`: a crate shakes on frame windows, so it can shake on a stopped belt.
- `haze`: light shafts under the hall fixtures.
- Terminal modes `file2`, which shows name, face, date of birth and MANUFACTURED, and `defect`, which shows UNIT DEFECTIVE / REPLACEMENT AUTHORIZED.

Character defs can also set `hat` (hard hat), `glasses`, `stripes` (reflective band) and `missing` (unfinished bodies: limbs or head replaced by a metal armature). Props include `bundle`, a folded uniform carried flat.
- `lookAt` also takes `maxYaw` (degrees) to limit how far the head turns

Opt-in additions from 004: The Bunker (earlier films are unaffected):
- `walk` takes `run: true` for a running gait (longer stride, knee lift, arm pump, forward lean).
- `crouch` (`amount`) kneels low, e.g. to touch the grass.
- `reach` takes `local: true` (the target is in the character's own frame: x right, y up, z forward; good for holding a child's hand while walking), `tremble` (a shaking hand), and `ik: true` (a two-bone solve, so the hand lands on the target instead of the arm pointing at it: ears, a lock, a grille, a key).
- Character defs take `child` (0..1): child proportions (bigger head, shorter limbs) at the same height scale.
- Props `key`, `wrench` and `can` (a watering can with a stream; colour from `color`).
- The `suburb` environment takes `grass`, `leaves` and `wind` for daylight with trees swaying.
- New environment `sanctuary` (src/engine/environments/Bunker.tsx). Its `show` list picks modules:
  - Surface: `shelter` (civil-defence portal with sliding blast doors, `blastDoors` keys, beacons, siren pole), `tunnel`, `field`, `exit` (maintenance door in a grass berm, `exitDoor` keys, corridor behind it), `fence` (chain link with an open gate and the PROJECT SANCTUARY sign).
  - Underground rooms, each at its own spot: `dorm` (`night`, `emptyBed`), `cafeteria`, `greenhouse`, `classroom`, `medical` (heart monitor), `workshop` (vent shaft, storage aisle, old CCTV monitor with `monitorFeed`, `monitorStatic` and `monitorOpen`), `surveillance` (monitor wall fed by `feeds`).

Opt-in additions from 005: The Lighthouse (earlier films are unaffected):
- `elevation` on a character instance raises it (the lantern gallery 19 m up, the harbour 5.5 m down). Its `reach` and `lookAt` targets stay in world coordinates.
- Character defs take `beard`, `weathered` (wrinkles, 0..1), `cap` (knit cap colour) and `knit` (cable-knit sweater). New defs: `keeper`, `keeperSon`, `keeperSonYoung`, `keeperBoy`, `keeperGirl`, `fisherA`, `fisherB`.
- Props `handset` (a telephone handset; `offset` and `tilt` adjust it) and `rag`.
- New environment `coast` (src/engine/environments/Coast.tsx). Its `show` list picks modules: `sea` (animated storm swell), `spray`, `headland` (cliff, rocks, path, stairs, an optional `wreck`), `tower` (lighthouse with spiral stair and entrance door with a drop bar), `interior` (keeper's cottage with telephone and photos, generator room with panel and lever), `lantern` (gallery, glazing, rotating lens, beam cones), `rain`, `town` (fishing harbour, houses, pier, boats, poles). Timed by `lamp`, `beamAngle`, `generator`, `knocks`, `ringing` and `handsetOff`.
- `look.debug`: `'clay' | 'wire' | 'xray' | 'rig'` development viewports (untextured, wireframe, skeleton, rig over the final image) for behind-the-scenes renders. See `src/scenes/lighthouse-bts.ts`.
- `scripts/eleven.py` takes an optional per-line `seed` for reproducible ElevenLabs takes.
- `scripts/prep-voice.py` takes an optional `tighten` (spec-wide or per clip) that removes dead air: leading and trailing silence, and long pauses shortened to `keep_gap`. It never changes speed or pitch, and breaths stay. Caption and mouth timings are remapped through the cuts.
- Sound cues take `fadeIn`/`fadeOut` (frames) and `duck` (0..1); `audio.duck` is a voice-activity curve `[frame, 0..1]`. The 005 scene builds it from the voice clips, so the storm beds dip under speech.
- `node scripts/render.mjs --mode audio --scene <Id>` renders only the mix (`out/<Id>-mix.wav`, about 30 s) for balancing levels.

These layer together. Idle breathing, weight shift, blinking and slouch are always on.

### Dialogue
- `speaker: 'id'` drives the mouth from the text: vowels open wide, consonants half, gaps close.
- `speaker: null` is narration: italic subtitle, no mouth.
- `audio: 'audio/line.wav'` plays a voice clip. Put the file in `public/`.

Subtitles type on and sit at 66% height, clear of the Reels UI.

#### LostPolygon default captions (`look.captions: 'pixel'`)
This is the default for every LostPolygon production from 003: The Factory onwards (`src/engine/captions/PixelCaptions.tsx`).
- **Font:** VT323, a pixel monospace font under the OFL licence, bundled in `public/fonts`. It stands in for Pixel Operator, which wasn't available to download.
- **Rendering:** the text is drawn at half resolution with hard alpha, then upscaled 2x nearest-neighbour. Every glyph pixel is a crisp 2x2 block, with no anti-aliasing or blur.
- **Size and colour:** 66 px, because VT323 draws small within its em box; that matches a ~60 px caption. Warm ivory `#F2E6CF`, with a subtle black drop shadow (4 px) and no outline.
- **Layout:** at most two centred lines. The top of the block sits at 68% of the height, below faces and above the Reels UI.
- **Motion:** lines cut in and out. No fades, typing or bouncing.
- **Tone:** `tone: 'disturbing'` gives a faint warm red, for voices that shouldn't exist.
- **Timing:** phrases are timed from the voice clips' alignment, as for Stay Asleep.

#### Stay Asleep captions (`look.captions: 'cinematic'`)
This was the house style for Stay Asleep (`src/engine/captions/CinematicCaptions.tsx`):
- **Font:** IBM Plex Sans SemiBold, 56 px (alerts 50 px), warm off-white `#f3e9d6`, 7 px dark outline plus a soft shadow. The font is bundled in `public/fonts`.
- **Layout:** at most two lines (write phrases of about 55 characters or fewer). The top of the block sits at 64% of the height (lower middle, above the Instagram UI). The position is the same in every shot.
- **Motion:** a 4-frame fade in and out. No typing, bouncing, flicker or blur.
- **Tone (`DialogueLine.tone`):**
  - `narration`: off-white.
  - `disturbing`: muted red `#ec5a4c`, for the most unsettling lines only.
  - `alert`: an uppercase line with a red "EMERGENCY ALERT" label, visually distinct from story captions.
- **Timing:** from the voice clip's alignment. Each phrase shows from its first spoken letter to the next phrase, for at least 1.1 s (see `src/scenes/stay-asleep.ts` and `scripts/prep-voice.py`).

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

### ElevenLabs voices and sound effects
1. List the lines and sound effects in a `lines.json`, for example `public/audio/stay-asleep/lines.json`.
2. Run `python3 scripts/eleven.py <lines.json>`.
   - It generates through the account key the environment's network proxy injects; the key never appears in code.
   - Results are cached by content hash, so re-running costs nothing. It prints credits before and after.
3. Run `python3 scripts/prep-voice.py <prep.json>` to:
   - level every clip into a WAV, adding any effect chain (radio EQ, distortion);
   - write `timing.json`, with each clip's duration, phrase timings from the character alignment, and a per-frame mouth envelope.
4. Build the film from those measurements. Don't guess the timing.

Speaker names, labels and directions stay in metadata; only the spoken words go to the voice.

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

### Opt-in additions (006 The Snow Globe)
All are optional fields; specs that don't use them render exactly as before.
- **Camera:** `near`, `roll` (degrees, Dutch tilt) on fixed/move keys and track shots; `camera.far` on the scene.
- **Characters:** `space: (frame) => {position, rotation, scale}` places a whole character in a moving or scaled frame (the miniature people inside the snow globe; climbing stairs). `reach.follow: (frame) => Vec3` makes a hand track a moving object (holding the globe).
- **Live specs:** `live: true` on a SceneSpec / EpisodeSpec means it holds functions (environment params, `space`, `follow`); Root renders the in-bundle object instead of Remotion's serialised props.
- **Environment `snowTown`:** the town, hero house, globe with its 1/810 miniature, the sky dome and fingers (`src/engine/environments/SnowTown.tsx`, layout in `SG`).
- **Material `layer`** (`PS1MaterialOptions.layer`): polygon offset for surfaces that lie on or near another (snow ground under roads and sidewalks, rugs on floors, roof snow on shingles, windows on walls). Positive pushes a surface back, negative pulls a decal forward. It fixes Z-fighting at its source; combine it with a few centimetres of real separation and sensible per-shot `near`/`far`.
- **Per-film look:** `look.vertexSnap` / `look.affine` can be set per scene. 006 uses 1.0 / 0.4 (3.0 on macro shots) instead of the engine's 0.5 / 0.65, because the coarser default makes thin layered geometry swim.
- **Snow-town textures** sample nearest-mipmap when minified (still nearest up close), so distant snow, roads and wallpaper don't sparkle. This applies only to `snowTextures.ts`.

### Opt-in additions (007 The Man on the Roof)
All are optional; 006, the Christmas vlog and every earlier film render byte-identical (checked frame by frame).
- **`snowTown` params:** `lightsOn(f, id)` (houses 0..10, hero exterior 100, hero interior 101, street-lamp dim 200), `livingCurtains(f, side)`, `frontDoor(f)`, `quake(f)` (photos and stockings shake), `fire(f)`, `extra` (a component rendered inside the town's context).
- **Characters:** `CharacterDef.flannel` (plaid shirt); new cast `roofMan`, `roofManIn`, `roofDad`, `roofDadYoung`, `roofBoy`.
- **`Creature.tsx`:** a procedural world-posed creature (variants `santa`, `him`) with IK limbs that reach exact contacts, three-joint fingers that grip edges, a hanging beard and coat, and `noHead` for first person. Poses, crawl gait and roofs are in `src/scenes/roof-creature.ts`; the basement, last present, flue hands and suburbs are in `src/scenes/roof-world.tsx`.
- **Film:** `src/scenes/the-man-on-the-roof.ts` (61 shots, episode `TheManOnTheRoof`, 2:54, no music). Repo copy: `renders/roof/TheManOnTheRoof-1080x1920-repo.mp4`.

### 007 v2 — final production revision (opt-in, v1 untouched)

- **Film:** `src/scenes/the-man-on-the-roof-v2.ts` (episode `TheManOnTheRoofV2`, scene ids `MR2-*`, about 2:59). Repo copy: `renders/roof/TheManOnTheRoof-v2-1080x1920-repo.mp4`.
- New hook voice line `h01`. New opening: a long skeletal hand gripping the eave, then close childhood memories (lights, presents, the boy, the window, lights off, curtains, the fire, the father peeking out, an empty street).
- Traffic: the car keeps the centre lane and pulls in at the end (`world.car.y` lifts the wheels off the road), with a leading camera kept clear of parked cars and props.
- Grade: `look.saturation` / `look.tint` (shader opt-ins, default off), cooler and greyer ambient light and moon, `snowSize` / `snowNear`, `quietSky`, ground fog via `fogV`.
- Creature: `variant: 'ancient'` (paler, sunken eyes, darker weathered coat, longer fingers); `world.ancient` applies it to the flue hands.
- Export note: the first 4 frames are covered with black at encode time, because the video renderer is briefly brighter than steady state at frame 0.

### Opt-in additions (008 The Last Train)
All are optional fields; every earlier film renders byte-identical (checked frame by frame against the pre-008 commit).
- **Hi-fi faces and hands** (`CharacterDef.hiFi`): `HiFace` (brows with inner/outer lift, eyelids, irises that move independently of the head, cheeks, a jaw-driven mouth with shape), `HiHand` (palm and finger blocks that curl with `grip`), `Collar`, `HemSkirt`. Cast in `registry`: `trainMan`, `trainGirl`, `trainElder`, `trainNurse`, `trainSuit`, `trainWorker`, `trainTeen`, `trainWidow`, `trainStudent`, `trainBald`, `trainMother`.
- **New actions:** `gaze` (eyes only), `face` (brow / inner / wide / smile / grief blend), `grip`, `tremor`, `still` (damps idle breath, sway, head noise and blink for dead-still passengers), and `arm` (explicit shoulder Euler + elbow per side, for poses IK can't reach cleanly: phone at the ear, phone held up to read). `speak.shape` widens or rounds the mouth. `reach.twist` (default 0) sets the shoulder roll.
- **Props:** `CharacterProp.screen(frame)` puts a live canvas on a prop (the phone call, call failed, lock screen, the text message); `place(frame) => {tilt, offset}` positions it per pose in the hand.
- **Title card** (`look.titleCard`): centred VT323 lines over black, used for the end card.
- **Environment `subway`** (`src/engine/environments/Subway.tsx`, layout in `SUB`): carriage shell, seats, rails, straps, glazed doors (real openings), end doors, a mirrored interior for window reflections, the tunnel with lamps and a silhouette, a driver's cab (desk, gauges, lever, newspaper, track ahead), gangway, and the station platform. Params drive motion (`dist`, `sway`), doors, lights, ads/funeral notices, reflections and the figure per frame.
- **Textures:** `trainTextures.ts` (moquette, laminate, steel, tiles, the 03:17 clock, route map, ad and funeral cards), `trainPaper.ts` (newspaper and phone screens, seeded), `trainPhotos.ts` (portraits baked from engine stills by `scripts/bake-photos.py`).
- **Sound:** `scripts/mix-train.py` builds the soundtrack offline: an original score synthesised in numpy (detuned saw pads, a bowed-string ensemble, additive piano, metal and sub percussion), ElevenLabs SFX beds and spot effects, convolution rooms (carriage, PA, station), ducking under the voices, six stems and a master normalised to -14 LUFS / -1 dBTP. `scripts/dump-train.ts` exports the scene's timeline for it.
- **Film:** `src/scenes/the-last-train.ts` (episode `TheLastTrain`, scene ids `LT-*`, 1:40.6). Repo copy and stems: `renders/train/`.
- **Classic-cast version:** episode `TheLastTrainClassic` (scene ids `LTC-*`) is the same film with the engine's original faces and hands. Classic copies of every train character are generated as `<name>C` in the registry (no `face`/`hands`/`collar`/`hem`/`lips`). Same soundtrack. Repo copy: `renders/train/TheLastTrain-classic-1080x1920-repo.mp4`. The hi-fi version stays as `TheLastTrain`.

### LostPolygon Studios 001–008 Showcase (separate production)

`src/productions/showcase-001-008/` is a 20 s, 60 fps vertical showcase cut on a 120 BPM grid.
It has 22 new shots filmed inside the eight films' worlds (read-only), a midnight-blue relight
and grade, and the original logo assembling from its own facets. There is no external
generation.

Opt-in engine additions: `SceneSpec.timeMap` / `outputFps` / `cameraAtOutput`,
`CharacterInstance.eyeGlow`, environment param `creatureGlow`.

See that folder's `README.md` for rendering and `BEATMAP.md` for the beat map. Masters are
delivered outside the repo; a compressed copy is in `renders/showcase/`.
