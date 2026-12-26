# LostPolygon Studios — 009: The Last City

A separate production: 2:46.5, 1080×1920, 30 fps, H.264 High, AAC stereo 48 kHz, −14 LUFS.
It uses the existing engine and look. The cast is the classic engine characters. Everything is
built in code; no external image or video generation was used.

## Files

| What | Where |
| --- | --- |
| Sets (District 6, wall, gate, ramp/garage, field, apartment, observation room, power station, archive, greenhouse, buses) | `world.tsx` |
| Procedural textures (notices, boards, seal, envelope, card, terminals, archive) | `textures.ts` |
| The entity (original, never fully lit) | `creature.tsx` |
| Timeline, cast, performance, cameras, grades, captions | `episode.ts` |
| Measured voice timing | `timing.ts` |
| Look-development scenes | `lookdev.ts` |
| Hand props: letter, envelope, suitcase, flashlight (opt-in) | `src/engine/characters/propsCity.tsx` |
| Voices (Mark: narrator/protagonist; Bill: David), prepped WAVs | `public/audio/city/` |
| Generated sound effects (ElevenLabs, 10 clips) | `public/audio/city/sfx/` |
| Offline mix (stems, master, no-music master) | `scripts/city-mix.py`, `scripts/city-dump.ts` |
| Contact-sheet stills | `scripts/city-shot-stills.mjs`, `scripts/city-stills.mjs` |
| Repo copies (540×960) and MP3 stems | `renders/city/` |

Compositions: `TheLastCity` (with captions) and `TheLastCityNoCaptions`. Per-shot scenes are `LC-*` and `LCN-*`.

## Rebuild

```sh
node_modules/.bin/esbuild scripts/city-dump.ts --bundle --platform=node --format=esm --outfile=out/city-dump.mjs --log-level=error
node out/city-dump.mjs > public/audio/city/timeline.json
python3 scripts/city-mix.py                                   # out/city-mix/: stems, master.wav, master-nomusic.wav
node scripts/render.mjs --mode final --scene TheLastCity      # out/TheLastCity-raw.mp4 (picture)
node scripts/render.mjs --mode final --scene TheLastCityNoCaptions
# mux: picture + out/city-mix/master.wav (or master-nomusic.wav), libx264 crf 17, AAC 256k
```

Masters (about 200 MB each) are delivered outside the repo, because GitHub limits files to 100 MB:
`009-TheLastCity-Final-1080x1920.mp4`, `009-TheLastCity-NoMusic-1080x1920.mp4`, `009-TheLastCity-NoCaptions-1080x1920.mp4`.

## Notes

- The script is used as approved: nothing rewritten or shortened, and speaker labels are not spoken. Narration is not sped up.
- The hook opens on the city before midnight with the first line from 0.1 s. The notice shows MANDATORY BLACKOUT / 00:00 / FAILURE TO COMPLY IS PUNISHABLE BY DEATH. At midnight the blocks go dark outward from the display. The film ends on a hard cut to black.
- Easter egg: an archive binder on the station shelves carries a Facility 004 reference. It is never spoken.
- Engine changes are opt-in only: the new prop items, the `lastCity` environment and the classic `city*` character defs. Earlier films are unchanged (see QC).
