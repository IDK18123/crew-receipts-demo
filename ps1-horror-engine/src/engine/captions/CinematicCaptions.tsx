import React, {useEffect, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, interpolate, staticFile} from 'remotion';
import type {DialogueLine} from '../types';

/**
 * LOSTPOLYGON STANDARD CAPTIONS (look.captions = 'cinematic').
 *
 * Horror-film subtitles built for phones: IBM Plex Sans SemiBold 56 px, warm
 * off-white, dark outline + soft shadow, max two lines (write phrases of
 * ~55 characters or fewer), fixed in the lower-middle of the frame above the
 * Reels UI. Short fades only: no typing, bouncing or flicker.
 *
 *   tone 'narration'  (default) off-white
 *   tone 'disturbing' muted red, for the most unsettling lines
 *   tone 'alert'      emergency-broadcast voice: uppercase with a red label,
 *                     visually distinct from story captions
 */
export const CAPTION_STYLE = {
  font: 'LostPolygon Captions',
  fontFile: 'fonts/ibm-plex-sans-latin-600-normal.woff2',
  size: 56,
  color: '#f3e9d6',
  red: '#ec5a4c',
  outline: 'rgba(8,6,5,0.9)',
  top: 64, // % of frame height (top of the caption block)
  maxWidth: 88, // % of frame width
  fade: 4, // frames
};

let fontReady: Promise<void> | null = null;
const loadFont = () => {
  if (!fontReady) {
    const face = new FontFace(CAPTION_STYLE.font, `url(${staticFile(CAPTION_STYLE.fontFile)}) format('woff2')`, {weight: '600'});
    fontReady = face.load().then((f) => {
      document.fonts.add(f);
    });
  }
  return fontReady;
};

export const CinematicCaptions: React.FC<{lines: DialogueLine[]; frame: number; fps: number}> = ({lines, frame}) => {
  const [handle] = useState(() => delayRender('caption font'));
  useEffect(() => {
    loadFont()
      .then(() => continueRender(handle))
      .catch((e) => cancelRender(e));
  }, [handle]);

  const line = lines.find((l) => l.subtitle !== false && frame >= l.start && frame <= l.end);
  if (!line) return null;
  const S = CAPTION_STYLE;
  const opacity = Math.min(
    interpolate(frame, [line.start, line.start + S.fade], [0, 1], {extrapolateRight: 'clamp'}),
    interpolate(frame, [line.end - S.fade, line.end], [1, 0], {extrapolateLeft: 'clamp'}),
  );
  const tone = line.tone ?? 'narration';
  const alert = tone === 'alert';
  const text: React.CSSProperties = {
    fontFamily: `"${S.font}", "IBM Plex Sans", "Inter", sans-serif`,
    fontWeight: 600,
    fontSize: alert ? S.size - 6 : S.size,
    lineHeight: 1.22,
    letterSpacing: alert ? 2.5 : 0.3,
    textTransform: alert ? 'uppercase' : 'none',
    color: tone === 'disturbing' ? S.red : S.color,
    WebkitTextStroke: `7px ${S.outline}`,
    paintOrder: 'stroke fill',
    textShadow: '0 4px 16px rgba(0,0,0,0.85), 0 0 3px rgba(0,0,0,0.9)',
    textAlign: 'center',
    maxWidth: `${S.maxWidth}%`,
    padding: '0 24px',
  };
  return (
    <AbsoluteFill style={{top: `${line.y ?? S.top}%`, bottom: 'auto', alignItems: 'center', opacity}}>
      {alert && (
        <div
          style={{
            fontFamily: text.fontFamily,
            fontWeight: 600,
            fontSize: 30,
            letterSpacing: 6,
            color: S.red,
            WebkitTextStroke: `5px ${S.outline}`,
            paintOrder: 'stroke fill',
            marginBottom: 10,
          }}
        >
          ▲ EMERGENCY ALERT
        </div>
      )}
      <div style={text}>{line.text}</div>
    </AbsoluteFill>
  );
};
