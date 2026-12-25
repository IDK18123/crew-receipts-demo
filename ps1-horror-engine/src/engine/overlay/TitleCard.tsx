import React, {useEffect, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, staticFile} from 'remotion';
import {PIXEL_CAPTION_STYLE} from '../captions/PixelCaptions';

/**
 * Opt-in (008): end title card. Centred lines in the LostPolygon pixel font over black, drawn
 * at half resolution with nearest-neighbour upscaling like the captions. Lines cut in, no fades.
 */
export type TitleCardSpec = {lines: {text: string; size: number; color?: string; gap?: number; spacing?: number}[]; from?: number};

let ready: Promise<void> | null = null;
export const TitleCard: React.FC<{card: TitleCardSpec; frame: number}> = ({card, frame}) => {
  const [ok, setOk] = useState(false);
  const [handle] = useState(() => delayRender('title font'));
  useEffect(() => {
    if (!ready) {
      const f = new FontFace(PIXEL_CAPTION_STYLE.font, `url(${staticFile(PIXEL_CAPTION_STYLE.fontFile)}) format('truetype')`);
      ready = f.load().then((ff) => void document.fonts.add(ff));
    }
    ready.then(() => {
      setOk(true);
      continueRender(handle);
    }, cancelRender);
  }, [handle]);
  if (frame < (card.from ?? 0)) return null;
  return (
    <AbsoluteFill style={{background: 'black', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', opacity: ok ? 1 : 0}}>
      {card.lines.map((l, i) => (
        <div
          key={i}
          style={{
            fontFamily: PIXEL_CAPTION_STYLE.font,
            fontSize: l.size,
            color: l.color ?? PIXEL_CAPTION_STYLE.color,
            letterSpacing: l.spacing ?? 0,
            marginTop: l.gap ?? 0,
            lineHeight: 1,
            WebkitFontSmoothing: 'none',
            fontSmooth: 'never',
            textShadow: `0 4px 0 rgba(0,0,0,0.78)`,
          } as React.CSSProperties}
        >
          {l.text}
        </div>
      ))}
    </AbsoluteFill>
  );
};
