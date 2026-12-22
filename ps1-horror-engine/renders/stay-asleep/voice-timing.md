# Stay Asleep: voice and caption timing

60.000 s, 1800 frames, 1080x1920 at 30 fps. Cut to black at frame 1793 (59.77 s), right after "Except you."

**Voices (ElevenLabs, from the user's account; cached in `public/audio/stay-asleep`):**

| Role | Voice | Model |
|---|---|---|
| Narrator | Mark | multilingual v2 |
| Emergency broadcaster | Daniel | multilingual v2, plus a phone-speaker EQ |
| Girlfriend | Arabella | v3, with whisper and soft delivery tags |

The final "Except you." is pitched down, layered and lightly distorted.

Captions use the LostPolygon cinematic style. They are timed from each clip's character alignment (episode seconds):

| In | Out | Tone | Text |
|---|---|---|---|
| 0.53 | 3.10 | narration | At midnight, everyone received the same warning. |
| 3.13 | 4.77 | narration | Do not wake the sleeping. |
| 5.60 | 6.97 | narration | Police were everywhere. |
| 7.00 | 8.93 | narration | But their sirens were silent. |
| 11.17 | 13.60 | alert | If a sleeping person begins speaking, |
| 13.63 | 15.10 | alert | do not respond. |
| 16.33 | 18.00 | disturbing | He knows you're awake. |
| 20.50 | 21.97 | narration | That wasn't her voice. |
| 25.50 | 27.63 | narration | The entire neighborhood was standing outside. |
| 27.67 | 29.97 | narration | Not a single person had their eyes open. |
| 35.77 | 37.93 | alert | If they identify you as awake, |
| 37.97 | 39.73 | alert | it is already too late. |
| 46.80 | 49.53 | narration | I closed my eyes and pretended to be one of them. |
| 52.67 | 55.13 | disturbing | You're not breathing like the others. |
| 58.97 | 59.73 | disturbing | Except you. |

A Whisper (small.en) transcript of the final MP4 found all 10 lines, in order, each within about 0.3 s of the plan.
