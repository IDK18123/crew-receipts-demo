# 008 — THE LAST TRAIN · production summary

**Delivery:** 1080×1920, 9:16, 30 fps, H.264 High, AAC 48 kHz stereo, 1:40.6 (3018 frames, about 94.6 s of story plus a 6 s title card).
**Loudness (measured on the delivered MP4, after AAC):** −13.9 LUFS integrated, −1.9 dBTP true peak, LRA 7.8 LU. WAV master: −14.06 LUFS, −2.3 dBTP.

## Files
- `TheLastTrain-1080x1920-repo.mp4`: repo copy (2-pass, about 4 Mbps). The full-bitrate master was delivered separately (too large for GitHub).
- `stems/`: dialogue, narration, music, ambience, sfx, psych, plus the master, as lossless FLAC (24-bit, 48 kHz). The stems are pre-limiter at master gain and sum to the master.
- Sources: `src/scenes/the-last-train.ts` (41 shots, episode `TheLastTrain`), `src/scenes/train-lookdev.ts`, `src/engine/environments/Subway.tsx`, `src/engine/ps1/train*.ts`, `public/audio/train/` (voices and SFX with prompts in `lines.json`), `scripts/mix-train.py`, `scripts/dump-train.ts`, `scripts/bake-photos.py`.
- Engine improvements are documented in the README under "Opt-in additions (008 The Last Train)".

## Voices (ElevenLabs)
- Daniel (protagonist and narrator): Mark.
- Claire (wife, phone): Arabella.
- The elder: Bill.
- Intercom: Daniel. It is processed through a PA convolution.
- The girl: Tilly.
- All 14 lines were generated from the account, timed from the character alignment, and checked with an automatic transcription of the final master.

## Sound
- **SFX:** 25 effects generated with ElevenLabs sound generation, about 1,500 credits. They cover:
  - beds: carriage rumble with rail joints, tunnel wind, fluorescent hum, rattle, cab and station;
  - spot effects: impact, flicker, chime, gangway doors, the stuck door, brakes, pneumatic doors, footsteps, cloth, seat, paper, relay, lever, passing train and phone buzz;
  - psychological textures: whispers and breath.
- **Score:** original and synthesised in code. It uses sub drones, detuned saw pads, a bowed-string ensemble with vibrato, an additive piano with inharmonic partials, and metal and sub percussion locked to the rail-joint rhythm in S3. It ends at 89.0 s, when everything cuts to silence except "Hi, Daddy". One low note plays under the title.
- **Psychological layer:**
  - heartbeats that track the arc;
  - sub swells under each announcement;
  - layered forward and reversed whispers under the synchronized head turn;
  - the train itself, slowed and darkened, during the turn;
  - reversed swells into the hard cuts.
- **Mix:** convolution rooms for the carriage, the PA and the station; ambience perspective changes in the cab and during the freeze; music, ambience, SFX and psych duck under every voice.

## Hidden details (where they appear)
- **Clock stuck at 03:17:** the carriage LED clocks, the cab door clock and the phone lock screen.
- **Eyes move without the head:** the teenager in S2.
- **Reflection out of sync and facing him:** S2 at the door glass. His reflection looks at him while he looks into the tunnel.
- **Ads become funeral notices:** they change gradually from S2 to the station ("In loving memory…").
- **Same elder in every carriage:** S3.
- **A head behind a pole turns first:** S3, shot 3d.
- **Silhouette outside a window:** the tunnel in S2.
- **The girl visible early:** in the background of S3, shot 3b.
- **An empty seat occupied when revisited:** the bald passenger appears in S3.

## QC performed
- Stills and contact sheets reviewed for every shot, and a full preview video reviewed at 6–9 frame steps for motion.
- Fixes made during QC:
  - framing: 1f, 3e, 3f, 4g, 5b and 5e;
  - phone screens corrected to be legible and the right way up;
  - door glass made real so reflections read;
  - grade raised to match the video renderer, which plays darker than stills.
- Captions sit at 72% of the height (clear of the Reels/TikTok bottom UI), and close-ups were framed so captions sit below the mouths.
- Automatic transcription of the master recovers every line; the intercom lines were verified separately.
- Every earlier film is byte-identical against the pre-008 commit, checked on 31 sampled frames across 10 films, including both versions of 007.

## Limitations and blockers
- **ElevenLabs music generation is blocked:** the API key lacks the `music_generation` permission (HTTP 401 `missing_permissions`). The score is therefore an original procedural composition rather than AI-generated music. Enabling that permission on the key would allow an ElevenLabs score in a future revision.
- **Lip-sync** is jaw and shape driven from the voice envelope, not full visemes.
- **Motion:**
  - The deliberately low-poly hands are block hands.
  - Some walk turns pivot on the spot.
  - The elder briefly stands in front of the bench edge as he leaves.
- **First frames:** the first 4 frames are black, because the video renderer is briefly brighter at frame 0.

## Classic-cast version
`TheLastTrain-classic-1080x1920-repo.mp4` (episode `TheLastTrainClassic`): the same cut, timing and soundtrack, with the engine's original block faces and hands instead of the hi-fi ones. Measured −13.9 LUFS and −1.9 dBTP, 3018 frames.

Two differences:
- The "eyes move without the head" detail is weaker, because classic eyes don't have separately moving irises.
- The newspaper and lock-screen photos are still the portraits baked from the hi-fi faces.
