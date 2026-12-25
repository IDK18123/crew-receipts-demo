import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, interpolate} from 'remotion';
import {hash} from '../timeline';
import type {LookSpec} from '../types';
import {TitleCard, type TitleCardSpec} from './TitleCard';

/** Full-frame TV static, drawn at 1/8 resolution and blown up with hard pixels. Deterministic per frame. */
const FullStatic: React.FC<{frame: number}> = ({frame}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const W = 135, H = 240;
  useLayoutEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    const img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      // Rolling bright bands, like a detuned set.
      const band = 0.75 + 0.25 * Math.sin((y / H) * 14 + frame * 2.3);
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const v = Math.floor(hash(x * 12.9898 + y * 78.233 + frame * 37.719) * 255 * band);
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }, [frame]);
  return <canvas ref={ref} width={W} height={H} style={{width: '100%', height: '100%', imageRendering: 'pixelated'}} />;
};

/** Full-resolution 2D finishing layer: vignette, faint scanlines, fades. All CSS, ~free to render. */
export const Overlay: React.FC<{
  look: Required<Omit<LookSpec, 'cutToBlack' | 'staticBurst' | 'captions' | 'debug' | 'saturation' | 'tint' | 'titleCard'>>;
  cutToBlack?: number;
  titleCard?: TitleCardSpec;
  staticBurst?: [number, number][];
  frame: number;
  durationInFrames: number;
}> = ({
  look,
  cutToBlack,
  staticBurst,
  titleCard,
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
      {staticBurst?.some(([a, b]) => frame >= a && frame < b) && (
        <AbsoluteFill>
          <FullStatic frame={frame} />
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{backgroundColor: 'black', opacity: fade}} />
      {titleCard && <TitleCard card={titleCard} frame={frame} />}
    </AbsoluteFill>
  );
};
