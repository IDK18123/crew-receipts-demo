# 009: The Last City — QC report

## Delivery specs (measured on the masters)

| Version | Duration | Video | Audio | Loudness |
| --- | --- | --- | --- | --- |
| `009-TheLastCity-Final-1080x1920.mp4` | 166.5 s | 1080×1920, 30 fps CFR, H.264 High 4.1, yuv420p | AAC stereo 48 kHz 256k | −14.0 LUFS integrated, −2.3 dBFS peak |
| `009-TheLastCity-NoMusic-1080x1920.mp4` | 166.5 s | same picture | narration, dialogue, ambience, SFX | −14.0 LUFS |
| `009-TheLastCity-NoCaptions-1080x1920.mp4` | 166.5 s | no captions | full mix | −14.0 LUFS |

## Checks

- **Script:** every line is used as approved, in order. Speaker labels are not spoken. The audio was checked against the script with a local whisper transcription. Narration runs at natural speed; after "My wife was selected eight years ago. I still get letters from her." there is a 1.3 s silence while David lowers his head, before the next line.
- **Hook:** the city is lit at 0.0 s and the first line starts at 0.1 s. There is no logo, title or fade-in. The blackout notice is readable on the display. The clocks reach 00:00 at 6.0 s and the blocks go dark outward from the display.
- **Ending:** the "YOU HAVE BEEN SELECTED." card fills the frame for about 3.5 s before the cut. The cut to black at 164.4 s is hard, then 2.1 s of silent black.
- **Framing:** all 56 shots were reviewed on contact sheets over three rounds. Fixed: cameras inside walls (a4, d5, e4, f4, j1); the window band blocking the field (observation window lowered, middle consoles removed, telephoto from outside the glass); a dark field (field grade); hands not on the envelope (reach targets corrected for the raised apartment floor); and an unreadable envelope and card (staging and camera moved).
- **Intersections and z-fighting:** coplanar floors, ceilings and hollow tower storeys have 3–4 cm gaps. The ramp and garage are cut into the ground (no overlap). No flicker was seen in the review frames.
- **Floating objects:** chairs, the mug, the clipboard, the suitcases and the letter stack rest on surfaces. The apartment chair height was corrected.
- **Hands and props:** the letter and card are held at their edges by both hands (IK). The suitcases hang from the fist. David's flashlight is in his hand with its beam.
- **Lip sync:** mouths move only on each speaker's words, from measured audio envelopes, and are still otherwise. Characters face and look at each other in the office and observation scenes.
- **Buses:** wheels turn with distance travelled; headlights and taillights are on. Buses are spaced on a shared path (no overlap), stop in the field, open their doors and drive away.
- **Entity:** original design, never fully lit, emerging from fog at long range. No violence is shown; it is heard, not seen. Its origin is not explained.
- **Captions:** LostPolygon pixel font, bone white with a shadow, at most two lines. They sit at 72% of the height (76–84% where a face or the card would be covered). They are absent in the caption-free version.
- **Sound:** narration is dominant. Music, ambience and SFX duck under every voice (−60% music, −40% ambience, −50% SFX). The entity's low end is restrained (high-passed at 32–38 Hz). The last line plays in near silence and the black is silent.
- **Easter egg:** a binder labelled for Facility 004 sits in the station archive. It is never spoken.

## Regression

Passed. Stills of 557 earlier compositions (two frames each, 1,114 frames) were rendered at this commit and at the pre-009 commit cd1eb3e and compared byte for byte: all identical, none differing. One was skipped: `LostPolygonShowcase`, the showcase edit, which only plays back pre-rendered clips that aren't stored in the repo. Its source shots (`SC-*`) were among those checked. Earlier films and their assets are unchanged.

## Known limitations (faster production path)

- Classic engine characters (no finger articulation, no eye or brow acting); the performance comes from body, head and hands.
- The siren shot (f3) and the bus emergence (g1) are wide establishing shots.
- The score is minimal and synthesised (drone, strings, piano).
