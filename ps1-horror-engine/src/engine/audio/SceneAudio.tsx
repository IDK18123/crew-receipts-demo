import React from 'react';
import {Audio, Sequence, interpolate, staticFile} from 'remotion';
import type {AudioSpec, DialogueLine} from '../types';

const src = (s: string) => (/^https?:/.test(s) ? s : staticFile(s));

/** Ambience bed (looped, with fades), one-shot SFX cues, and per-line voice clips. */
export const SceneAudio: React.FC<{audio?: AudioSpec; dialogue: DialogueLine[]; durationInFrames: number}> = ({
  audio,
  dialogue,
  durationInFrames,
}) => {
  const amb = audio?.ambience;
  return (
    <>
      {amb && (
        <Audio
          src={src(amb.src)}
          loop
          volume={(f) => {
            const v = amb.volume ?? 0.6;
            const fi = amb.fadeIn ?? 15;
            const fo = amb.fadeOut ?? 15;
            return (
              v *
              Math.min(
                interpolate(f, [0, fi], [0, 1], {extrapolateRight: 'clamp'}),
                interpolate(f, [durationInFrames - fo, durationInFrames], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
              )
            );
          }}
        />
      )}
      {audio?.sfx?.map((c, i) => (
        <Sequence key={`sfx${i}`} from={c.start} durationInFrames={c.duration} layout="none">
          <Audio src={src(c.src)} volume={c.volume ?? 1} {...(c.loop ? {loop: true} : {})} />
        </Sequence>
      ))}
      {dialogue
        .filter((l) => l.audio)
        .map((l, i) => (
          <Sequence key={`vo${i}`} from={l.start} layout="none">
            <Audio src={src(l.audio!)} />
          </Sequence>
        ))}
    </>
  );
};
