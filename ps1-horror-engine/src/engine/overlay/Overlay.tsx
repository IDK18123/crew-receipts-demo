import React from 'react';
import {AbsoluteFill, interpolate} from 'remotion';
import type {LookSpec} from '../types';

/** Full-resolution 2D finishing layer: vignette, faint scanlines, fades. All CSS, ~free to render. */
export const Overlay: React.FC<{look: Required<Omit<LookSpec, 'cutToBlack'>>; cutToBlack?: number; frame: number; durationInFrames: number}> = ({
  look,
  cutToBlack,
  frame,
  durationInFrames,
}) => {
  const fade = Math.max(
    cutToBlack !== undefined && frame >= cutToBlack ? 1 : 0,
    look.fadeIn > 0 ? interpolate(frame, [0, look.fadeIn], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 0,
    look.fadeOut > 0
      ? interpolate(frame, [durationInFrames - look.fadeOut, durationInFrames - 1], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
      : 0,
  );
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill
        style={{background: `radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 35%, rgba(0,0,0,${look.vignette}) 100%)`}}
      />
      {look.grain > 0 && (
        <AbsoluteFill
          style={{
            opacity: look.grain,
            background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.9) 0px, rgba(0,0,0,0.9) 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 4px)',
          }}
        />
      )}
      <AbsoluteFill style={{backgroundColor: 'black', opacity: fade}} />
    </AbsoluteFill>
  );
};
