# 005: The Lighthouse (revised): voices, timing and mix

Delivered file: `005-TheLighthouse-Final-1080x1920.mp4`
- 120.4 s, 3613 frames, 1080x1920, 30 fps CFR
- H.264 High at 14 Mbps, yuv420p, Rec.709; AAC LC 256 kbps 48 kHz; fast-start
- -14.1 LUFS integrated, true peak -1.2 dBFS
- Cut to black on the telephone click at 118.9 s, then 1.5 s of silence

The repo copy (`-repo.mp4`) is a 2-pass re-encode at 5.9 Mbps, to stay under GitHub's 100 MB limit.

## Pacing
Each voice clip had its dead air removed with prep-voice `tighten`: no speed or pitch change, breaths kept.
- Leading silence is cut to 0.06 s and trailing silence to 0.2 s.
- Inner pauses longer than 0.55 s are shortened to 0.42 s.
- n01, f01, n07 and n12 keep 0.6 s pauses, because those pauses carry weight.

Clips now follow each other 0.3–0.75 s apart. The longer gaps are kept where action plays: the knocks (3.8 s), the cough (1.9 s), the generator catching (3.0 s) and the phone ringing (4.4 s).

## Voices (start, s)
| Start | Clip | Voice | Line |
|---|---|---|---|
| 0.27 | n01 | Mark | My father drowned eleven years ago... |
| 9.20 | n02 | Mark | My father had been the lighthouse keeper... |
| 15.37 | f01 | Father | The three rules, and his cough |
| 27.17 | n03 | Mark | |
| 33.20 | n04 | Mark | |
| 37.07 | n05 | Mark | |
| 45.07 | n06 | Mark | |
| 52.57 | f02 | Father, through the door | |
| 57.40 | cough | Father's cough (the same recording) | |
| 59.00 | n07 | Mark | |
| 66.63 | h01 | Protagonist (Mark) | Dad? |
| 67.83 | f03 | Father, through the door | |
| 72.10 | n08 | Mark | |
| 77.53 | n09 | Mark (fog voices under it, cut dead at 88.0) | |
| 89.30 | n10 | Mark | When the light came back on... I thought I was safe. |
| 95.03 | n11r | Mark (new) | Then my daughter called. |
| 100.90 | d01 | Daughter (phone) | Dad? |
| 101.77 | h02r | Protagonist (new) | Hey, sweetheart. Is everything okay? |
| 104.47 | d02r | Daughter (new) | Why are you calling me? |
| 106.07 | h03r | Protagonist (new) | What do you mean? |
| 107.20 | d03r | Daughter (new) | You're sitting right next to me. |
| 110.47 | n12 | Mark (new) | That's when I understood why my father told me never to answer the voices. |
| 114.70 | h04 | Protagonist (new) | Sweetheart, listen to me. That's not me. |
| 117.33 | e01 | Entity: the same Mark voice, through the phone (new) | Who are you talking to, sweetheart? |
| 118.9 | click | Line disconnects, then cut to black | |

The new lines were generated twice each (stability 0.5 and 0.0). The takes were chosen by Whisper accuracy and pitch variation: n11r a, h02r a, d02r b, h03r b, d03r a, n12 a, h04 a, e01 b.

## Mix
- Beds relative to the first cut: waves -12 dB, rain -6 dB, wind -4.4 dB, thunder -10 dB.
- All beds are ducked about 6 dB under speech (gentle attack and release) and fade at bed changes.
- Footsteps, knocks, the generator and the phone are not ducked, apart from the generator catch's run-on tail.
- During the call the storm and machinery drop to a low bed. There is no stinger.
- Measured voice-over-bed level during speech: median 19 dB.
