#!/usr/bin/env bash
# Synthesises the starter sound library with FFmpeg (no downloads, no licences).
# Replace or add files in public/audio/ freely; scenes reference them by path.
set -euo pipefail
cd "$(dirname "$0")/../public/audio"
# Never overwrite an existing file (noise sources are random, so regenerating
# would change approved sounds). Set FORCE=1 to rebuild everything.
gen() {
  local out="${@: -1}"
  if [ -f "$out" ] && [ "${FORCE:-0}" != 1 ]; then return 0; fi
  ffmpeg -hide_banner -loglevel error -y "$@"
}
F=gen
SR=48000

# Low drone bed: brown noise through a low-pass + two detuned sub tones with slow tremolo. 12 s, loopable.
$F -f lavfi -i "anoisesrc=color=brown:amplitude=0.6:sample_rate=$SR:duration=12" \
   -f lavfi -i "sine=frequency=55:sample_rate=$SR:duration=12" \
   -f lavfi -i "sine=frequency=58.3:sample_rate=$SR:duration=12" \
   -filter_complex "[0]lowpass=f=260,volume=0.6[n];[1]volume=0.35[a];[2]volume=0.3[b];[n][a][b]amix=inputs=3:normalize=0,tremolo=f=0.15:d=0.5,afade=t=in:d=0.5,afade=t=out:st=11.5:d=0.5" \
   -ac 2 ambience-drone.wav

# Fluorescent / bulb buzz: 120 Hz harmonics, gated randomly to suggest flicker. 6 s.
$F -f lavfi -i "aevalsrc='0.25*sin(2*PI*120*t)+0.15*sin(2*PI*240*t)+0.08*sin(2*PI*360*t)+0.05*(random(0)-0.5)':s=$SR:d=6" \
   -af "highpass=f=90,volume='if(lt(mod(t*7,1),0.2),0.25,1)':eval=frame,afade=t=out:st=5.5:d=0.5" -ac 2 light-buzz.wav

# Footstep on old wood: a filtered thump + a short creak.
$F -f lavfi -i "anoisesrc=color=pink:amplitude=1:sample_rate=$SR:duration=0.35" \
   -f lavfi -i "sine=frequency=310:sample_rate=$SR:duration=0.35" \
   -filter_complex "[0]lowpass=f=600,afade=t=out:st=0.02:d=0.25,volume=1.6[th];[1]vibrato=f=18:d=0.6,afade=t=in:d=0.05,afade=t=out:st=0.1:d=0.2,volume=0.15[cr];[th][cr]amix=inputs=2:normalize=0" \
   -ac 2 footstep.wav

# Low cinematic sting: falling sub sweep + noise swell.
$F -f lavfi -i "aevalsrc='0.6*sin(2*PI*(90-40*t)*t)*exp(-t*0.9)':s=$SR:d=3" \
   -f lavfi -i "anoisesrc=color=brown:amplitude=0.5:sample_rate=$SR:duration=3" \
   -filter_complex "[1]lowpass=f=400,afade=t=in:d=0.3,afade=t=out:st=0.5:d=2.5[n];[0][n]amix=inputs=2:normalize=0,afade=t=out:st=2.4:d=0.6" \
   -ac 2 sting-low.wav

# Door creak (for future scenes).
$F -f lavfi -i "aevalsrc='0.3*sin(2*PI*(400+120*sin(2*PI*1.3*t))*t)*(0.6+0.4*sin(2*PI*23*t))':s=$SR:d=1.6" \
   -af "bandpass=f=700:w=600,afade=t=in:d=0.1,afade=t=out:st=1.2:d=0.4" -ac 2 door-creak.wav

# Tinnitus-like whine (psychological tension).
$F -f lavfi -i "sine=frequency=6200:sample_rate=$SR:duration=5" -af "volume=0.05,afade=t=in:d=2,afade=t=out:st=4:d=1" -ac 2 whine.wav

# ---------------------------------------------------------------- added for The Night Shift

# Fluorescent tube: steady 120 Hz mains hum + harmonics, faint crackle. 16 s.
[ -f fluorescent-buzz.wav ] || $F -f lavfi -i "aevalsrc='0.22*sin(2*PI*120*t)+0.12*sin(2*PI*240*t)+0.06*sin(2*PI*360*t)+0.03*sin(2*PI*480*t)':s=$SR:d=16" \
   -f lavfi -i "anoisesrc=color=white:amplitude=0.04:sample_rate=$SR:duration=16" \
   -filter_complex "[1]highpass=f=3000,volume='0.6+0.4*sin(2*PI*0.7*t)':eval=frame[c];[0][c]amix=inputs=2:normalize=0,highpass=f=80,afade=t=out:st=15.5:d=0.5" \
   -ac 2 fluorescent-buzz.wav

# Ventilation: low rumbling airflow. 16 s.
[ -f vent-hum.wav ] || $F -f lavfi -i "anoisesrc=color=pink:amplitude=0.5:sample_rate=$SR:duration=16" \
   -f lavfi -i "sine=frequency=48:sample_rate=$SR:duration=16" \
   -filter_complex "[0]lowpass=f=450,highpass=f=60,volume=0.7[a];[1]volume=0.18[b];[a][b]amix=inputs=2:normalize=0,tremolo=f=0.3:d=0.15,afade=t=out:st=15.5:d=0.5" \
   -ac 2 vent-hum.wav

# CRT: soft hiss + 15.7 kHz flyback whine (quiet). 16 s.
[ -f crt-static.wav ] || $F -f lavfi -i "anoisesrc=color=white:amplitude=0.25:sample_rate=$SR:duration=16" \
   -f lavfi -i "sine=frequency=15734:sample_rate=$SR:duration=16" \
   -filter_complex "[0]bandpass=f=4000:w=5000,volume='0.7+0.3*sin(2*PI*0.23*t)':eval=frame[n];[1]volume=0.025[w];[n][w]amix=inputs=2:normalize=0,afade=t=out:st=15.5:d=0.5" \
   -ac 2 crt-static.wav

# CRT interference burst: harsh crackle, 0.35 s.
[ -f crt-burst.wav ] || $F -f lavfi -i "anoisesrc=color=white:amplitude=0.9:sample_rate=$SR:duration=0.35" \
   -af "highpass=f=500,volume='if(lt(mod(t*40,1),0.5),1,0.3)':eval=frame,afade=t=in:d=0.01,afade=t=out:st=0.2:d=0.15" \
   -ac 2 crt-burst.wav

# ---------------------------------------------------------------- added for The Night Shift, Part 2

# Radio crackle: sudden burst of hiss with dropouts, 1.6 s.
$F -f lavfi -i "anoisesrc=color=white:amplitude=0.8:sample_rate=$SR:duration=1.6" \
   -af "bandpass=f=1800:w=2600,volume='if(gt(sin(2*PI*13*t)+sin(2*PI*7.3*t),0.3),1,0.15)':eval=frame,afade=t=in:d=0.01,afade=t=out:st=1.1:d=0.5" \
   -ac 2 radio-crackle.wav

# Radio squelch click (key-up / key-down), 0.18 s.
$F -f lavfi -i "anoisesrc=color=white:amplitude=1:sample_rate=$SR:duration=0.18" \
   -af "bandpass=f=2500:w=1500,afade=t=in:d=0.003,afade=t=out:st=0.03:d=0.15" -ac 2 radio-squelch.wav

# Garbled transmission: band-limited static with a speech-like syllable rhythm, 3.6 s. No voice.
$F -f lavfi -i "anoisesrc=color=pink:amplitude=0.9:sample_rate=$SR:duration=3.6" \
   -f lavfi -i "sine=frequency=170:sample_rate=$SR:duration=3.6" \
   -filter_complex "[1]volume=0.08,vibrato=f=5:d=0.4[t];[0][t]amix=inputs=2:normalize=0,bandpass=f=1400:w=1800,volume='0.25+0.75*pow(abs(sin(2*PI*2.6*t)*sin(2*PI*0.9*t)),0.6)':eval=frame,acrusher=bits=6:mix=0.5,afade=t=in:d=0.05,afade=t=out:st=3.2:d=0.4" \
   -ac 2 radio-transmission.wav

# Metallic door-handle rattle: clicks of a lever latch, 2.5 s.
$F -f lavfi -i "aevalsrc='0.9*exp(-mod(t,0.11)*90)*sin(2*PI*2300*t)*gt(sin(2*PI*3.1*t+1),-0.4)+0.5*exp(-mod(t+0.05,0.17)*70)*sin(2*PI*1450*t)':s=$SR:d=2.5" \
   -af "highpass=f=400,aecho=0.6:0.3:12:0.3,afade=t=in:d=0.02,afade=t=out:st=2.2:d=0.3" -ac 2 door-rattle.wav

# Rising tension bed: low tone whose pitch and brightness climb over 15 s.
$F -f lavfi -i "aevalsrc='0.35*sin(2*PI*(45*t+1.2*t*t))+0.2*sin(2*PI*(67*t+1.8*t*t))':s=$SR:d=15" \
   -f lavfi -i "anoisesrc=color=brown:amplitude=0.4:sample_rate=$SR:duration=15" \
   -filter_complex "[1]lowpass=f=300[n];[0][n]amix=inputs=2:normalize=0,volume='0.2+0.8*t/15':eval=frame,afade=t=in:d=2" \
   -ac 2 riser.wav

# ---------------------------------------------------------------- added for The Night Shift, Part 3

# Footstep with a long concrete-corridor echo (derived from the approved footstep.wav).
$F -i footstep.wav -af "apad=pad_dur=1.2,aecho=0.8:0.7:90|180|320:0.45|0.3|0.18,lowpass=f=5000" -ac 2 footstep-echo.wav

# Heavy electrical clunk of a lighting contactor + ballast tick.
$F -f lavfi -i "anoisesrc=color=brown:amplitude=1:sample_rate=$SR:duration=0.5" \
   -f lavfi -i "aevalsrc='0.6*exp(-t*60)*sin(2*PI*900*t)':s=$SR:d=0.5" \
   -filter_complex "[0]lowpass=f=900,afade=t=out:st=0.01:d=0.2,volume=1.4[a];[a][1]amix=inputs=2:normalize=0,aecho=0.7:0.5:120:0.3" \
   -ac 2 light-click.wav

# ---------------------------------------------------------------- added for The Night Shift, Part 4

# Office chair swivel: squeaky bearing, squeaks slowing down as the spin dies. 4 s.
$F -f lavfi -i "aevalsrc='0.5*sin(2*PI*(820+260*sin(2*PI*9*t))*t)*exp(-mod(t,0.42+0.18*t)*7)*(1-t/4.2)':s=$SR:d=4" \
   -af "bandpass=f=1100:w=900,aecho=0.6:0.3:25:0.25,afade=t=in:d=0.02,afade=t=out:st=3.5:d=0.5" -ac 2 chair-creak.wav

# Someone sitting down heavily in the chair: thump + one creak. 1.2 s.
$F -f lavfi -i "anoisesrc=color=brown:amplitude=1:sample_rate=$SR:duration=1.2" \
   -f lavfi -i "aevalsrc='0.35*sin(2*PI*(600+150*sin(2*PI*5*t))*t)*exp(-abs(t-0.35)*9)':s=$SR:d=1.2" \
   -filter_complex "[0]lowpass=f=300,afade=t=out:st=0.02:d=0.25,volume=1.6[a];[1]bandpass=f=900:w=700[b];[a][b]amix=inputs=2:normalize=0,afade=t=out:st=0.9:d=0.3" \
   -ac 2 chair-sit.wav

# Fist on a camera housing, heard through the monitor speaker: dull, boxy thump. 0.5 s.
$F -f lavfi -i "aevalsrc='0.9*sin(2*PI*(95-50*t)*t)*exp(-t*14)':s=$SR:d=0.5" \
   -f lavfi -i "anoisesrc=color=pink:amplitude=0.9:sample_rate=$SR:duration=0.5" \
   -filter_complex "[1]lowpass=f=700,afade=t=out:st=0.005:d=0.08[n];[0][n]amix=inputs=2:normalize=0,lowpass=f=900,highpass=f=60,acrusher=bits=8:mix=0.3,aecho=0.5:0.4:18:0.3" \
   -ac 2 bang-muffled.wav

# Morning room tone: brighter HVAC airflow + faint building rumble. 16 s.
$F -f lavfi -i "anoisesrc=color=pink:amplitude=0.4:sample_rate=$SR:duration=16" \
   -f lavfi -i "anoisesrc=color=brown:amplitude=0.4:sample_rate=$SR:duration=16" \
   -filter_complex "[0]bandpass=f=1200:w=1800,volume=0.5[a];[1]lowpass=f=120,volume=0.6[b];[a][b]amix=inputs=2:normalize=0,afade=t=out:st=15.5:d=0.5" \
   -ac 2 room-tone.wav

# Hard TV static hit (cut to black). 0.25 s, full band.
$F -f lavfi -i "anoisesrc=color=white:amplitude=1:sample_rate=$SR:duration=0.25" \
   -af "highpass=f=200,afade=t=in:d=0.003,afade=t=out:st=0.15:d=0.1" -ac 2 static-hit.wav

# ---------------------------------------------------------------- added for The Emergency Broadcast

# Broadcast alert through a small TV speaker: a pulsed, beating minor-second drone (deliberately
# NOT the real attention signal). 5 s = 6 pulses at 1.2 Hz, loops seamlessly.
$F -f lavfi -i "aevalsrc='(0.32*sin(2*PI*311*t)+0.32*sin(2*PI*330*t)+0.12*sin(2*PI*622*t))*(0.25+0.75*pow(0.5+0.5*sin(2*PI*1.2*t-PI/2),2))':s=$SR:d=5" \
   -af "highpass=f=250,lowpass=f=3200,acrusher=bits=10:mix=0.25" -ac 2 tv-alert.wav

# Night crickets: high chirps in irregular trains. 10 s loop.
$F -f lavfi -i "aevalsrc='0.18*sin(2*PI*4400*t)*pow(0.5+0.5*sin(2*PI*28*t),6)*gt(sin(2*PI*0.9*t)+0.3*sin(2*PI*2.3*t),0.2)+0.1*sin(2*PI*4900*t)*pow(0.5+0.5*sin(2*PI*31*t),6)*gt(sin(2*PI*0.6*t+1),0.4)':s=$SR:d=10" \
   -af "highpass=f=2500,aecho=0.6:0.4:60:0.25" -ac 2 crickets.wav

# Curtains pulled along a rail: cloth swish + rings rattling. 1.3 s.
$F -f lavfi -i "anoisesrc=color=pink:amplitude=0.8:sample_rate=$SR:duration=1.3" \
   -f lavfi -i "aevalsrc='0.25*sin(2*PI*2600*t)*exp(-mod(t,0.11)*45)*lt(t,1.0)':s=$SR:d=1.3" \
   -filter_complex "[0]bandpass=f=1800:w=2400,volume='0.2+0.8*sin(PI*t/1.3)':eval=frame[a];[1]highpass=f=1500,volume=0.5[b];[a][b]amix=inputs=2:normalize=0,afade=t=in:d=0.05,afade=t=out:st=1.05:d=0.25" \
   -ac 2 curtain.wav

# Low wind outside: brown noise, slowly breathing. 10 s loop.
$F -f lavfi -i "anoisesrc=color=brown:amplitude=0.7:sample_rate=$SR:duration=10" \
   -af "lowpass=f=420,highpass=f=40,volume='0.6+0.4*sin(2*PI*0.2*t)':eval=frame" -ac 2 wind-low.wav

# Heartbeat: lub-dub at ~78 bpm. 5 s.
$F -f lavfi -i "aevalsrc='0.9*sin(2*PI*52*t)*(exp(-mod(t,0.77)*22)+0.7*exp(-abs(mod(t,0.77)-0.2)*30)*gt(mod(t,0.77),0.2))':s=$SR:d=5" \
   -af "lowpass=f=160,afade=t=out:st=4.2:d=0.8" -ac 2 heartbeat.wav

# Memorial: a soft, sad low chord swelling under the photograph. 4 s.
$F -f lavfi -i "aevalsrc='0.22*sin(2*PI*110*t)+0.16*sin(2*PI*130.8*t)+0.12*sin(2*PI*164.8*t)+0.05*sin(2*PI*220*t)':s=$SR:d=4" \
   -af "tremolo=f=4:d=0.15,afade=t=in:d=1.2,afade=t=out:st=2.2:d=1.8,aecho=0.7:0.6:180:0.3" -ac 2 memorial-tone.wav

# Old TV switching itself on: relay click, degauss thunk, rising flyback whine. 1.2 s.
$F -f lavfi -i "aevalsrc='0.9*exp(-t*400)*sin(2*PI*1800*t)+0.7*sin(2*PI*60*t)*exp(-t*5)*gt(t,0.03)+0.05*sin(2*PI*15700*t)*min(1,t*3)':s=$SR:d=1.2" \
   -af "afade=t=out:st=0.9:d=0.3" -ac 2 tv-on.wav

# Phone waking on its own: tiny haptic buzz + soft click. 0.6 s.
$F -f lavfi -i "aevalsrc='0.5*sin(2*PI*170*t)*lt(t,0.18)+0.4*exp(-abs(t-0.28)*300)*sin(2*PI*3000*t)':s=$SR:d=0.6" \
   -af "afade=t=out:st=0.4:d=0.2" -ac 2 phone-wake.wav

# Distant car alarm A: slow rising/falling siren, muffled by distance. 8 s loop (period 2 s).
$F -f lavfi -i "aevalsrc='0.4*sin(2*PI*(900*t+(300/(2*PI*0.5))*sin(2*PI*0.5*t)))':s=$SR:d=8" \
   -af "lowpass=f=1800,aecho=0.7:0.5:220|410:0.35|0.2" -ac 2 car-alarm-a.wav

# Distant car alarm B: two-tone beeping. 6 s loop.
$F -f lavfi -i "aevalsrc='0.35*sin(2*PI*if(lt(mod(t,0.5),0.25),1150,880)*t)*lt(mod(t,0.25),0.18)':s=$SR:d=6" \
   -af "lowpass=f=1600,aecho=0.7:0.5:300|520:0.3|0.18" -ac 2 car-alarm-b.wav

ls -1 *.wav
