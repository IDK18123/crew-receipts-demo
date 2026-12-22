import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, staticFile} from 'remotion';
import type {DialogueLine} from '../types';

/**
 * LOSTPOLYGON DEFAULT CAPTIONS (look.captions = 'pixel'), from 003: The Factory on.
 *
 * Authentic PS1-style subtitles: a pixel monospace font (VT323, OFL, bundled in
 * public/fonts) rasterised at half resolution with hard alpha (no
 * anti-aliasing), then shown at 2x with nearest-neighbour scaling, so every
 * glyph pixel is a crisp 2x2 block. Warm ivory #F2E6CF, a subtle black drop
 * shadow and no outline. At most two centred lines, fixed below faces and
 * above the Reels UI. Lines cut in and out cleanly: no fades, typing or motion.
 */
export const PIXEL_CAPTION_STYLE = {
  font: 'LostPolygon Pixel',
  fontFile: 'fonts/VT323-Regular.ttf',
  /** Final pixel size at 1080x1920. */
  /** VT323's glyphs sit small in the em box: 66 px here matches a ~60 px sans caption. */
  size: 66,
  color: '#F2E6CF',
  shadow: 'rgba(0,0,0,0.78)',
  /** Shadow offset in final pixels (one 2x2 pixel down-right... doubled for mobile). */
  shadowOffset: 4,
  /** Top of the caption block, % of frame height. */
  top: 68,
  /** Max line width, final pixels. */
  maxWidth: 900,
  scale: 2,
};

let ready: Promise<void> | null = null;
const load = () => {
  if (!ready) {
    const f = new FontFace(PIXEL_CAPTION_STYLE.font, `url(${staticFile(PIXEL_CAPTION_STYLE.fontFile)}) format('truetype')`);
    ready = f.load().then((ff) => {
      document.fonts.add(ff);
    });
  }
  return ready;
};

/** Greedy word wrap into at most two lines. */
const wrap = (ctx: CanvasRenderingContext2D, text: string, max: number) => {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  if (lines.length > 2) return [lines.slice(0, lines.length - 1).join(' '), lines[lines.length - 1]];
  return lines;
};

const PixelText: React.FC<{text: string; color: string}> = ({text, color}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const S = PIXEL_CAPTION_STYLE;
  const W = Math.round(1080 / S.scale);
  const size = Math.round(S.size / S.scale);
  const lh = Math.round(size * 1.0);
  const H = lh * 2 + 8;
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, W, H);
    g.font = `${size}px "${S.font}"`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    // Break the font's fi/fl ligatures (a zero-width non-joiner keeps the letters apart).
    const lines = wrap(g, text.replace(/f(?=[ilf])/g, 'f\u200C'), S.maxWidth / S.scale);
    const y0 = lines.length === 1 ? lh / 2 : 0;
    // Draw text into an offscreen mask, harden the alpha, then composite shadow + text.
    const m = document.createElement('canvas');
    m.width = W;
    m.height = H;
    const mg = m.getContext('2d')!;
    mg.font = g.font;
    mg.textAlign = 'center';
    mg.textBaseline = 'top';
    mg.fillStyle = '#ffffff';
    lines.forEach((l, i) => mg.fillText(l, W / 2, 2 + y0 + i * lh));
    const img = mg.getImageData(0, 0, W, H);
    const d = img.data;
    for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 110 ? 255 : 0;
    mg.putImageData(img, 0, 0);
    const tint = (col: string) => {
      const t = document.createElement('canvas');
      t.width = W;
      t.height = H;
      const tg = t.getContext('2d')!;
      tg.drawImage(m, 0, 0);
      tg.globalCompositeOperation = 'source-in';
      tg.fillStyle = col;
      tg.fillRect(0, 0, W, H);
      return t;
    };
    const off = S.shadowOffset / S.scale;
    g.drawImage(tint(S.shadow), off, off);
    g.drawImage(tint(color), 0, 0);
  }, [text, color, W, H, size, lh, S]);
  return <canvas ref={ref} width={W} height={H} style={{width: W * S.scale, height: H * S.scale, imageRendering: 'pixelated'}} />;
};

export const PixelCaptions: React.FC<{lines: DialogueLine[]; frame: number}> = ({lines, frame}) => {
  const [handle] = useState(() => delayRender('pixel caption font'));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    load()
      .then(() => {
        setOk(true);
        continueRender(handle);
      })
      .catch((e) => cancelRender(e));
  }, [handle]);
  if (!ok) return null;
  const line = lines.find((l) => l.subtitle !== false && frame >= l.start && frame <= l.end);
  if (!line) return null;
  const S = PIXEL_CAPTION_STYLE;
  return (
    <AbsoluteFill style={{top: `${line.y ?? S.top}%`, bottom: 'auto', alignItems: 'center'}}>
      <PixelText text={line.text} color={line.tone === 'disturbing' ? '#E8A090' : S.color} />
    </AbsoluteFill>
  );
};
