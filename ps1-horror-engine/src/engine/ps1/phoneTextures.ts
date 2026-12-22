import type * as THREE from 'three';
import {finishCanvasTexture} from './textures';

const cache = new Map<string, THREE.Texture>();

/**
 * Phone lock screen with an emergency notification (128x272, phone aspect).
 * Big bold uppercase so it stays readable at the engine's 1/4 resolution when
 * the phone fills the frame. Fictional, generic alert styling (no real branding).
 * `lines` null = plain lock screen (time only).
 */
export function phoneNotifyTexture(lines: string[] | null, time = '12:00', header = 'EMERGENCY ALERT') {
  const key = `${time}|${header}|${lines?.join('/') ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const W = 128, H = 272;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#141a26');
  bg.addColorStop(1, '#06080c');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#d8dce4';
  g.font = 'bold 26px sans-serif';
  g.fillText(time, W / 2, 34);
  if (lines) {
    const size = lines.length > 4 ? 13 : 15;
    const top = 70;
    const cardH = 34 + lines.length * (size + 5) + 10;
    g.fillStyle = '#e8e4dc';
    g.fillRect(6, top, W - 12, cardH);
    g.fillStyle = '#c01414';
    g.fillRect(6, top, W - 12, 24);
    g.fillStyle = '#ffffff';
    g.font = 'bold 11px sans-serif';
    g.fillText(`\u26A0 ${header}`, W / 2, top + 12.5);
    g.fillStyle = '#101010';
    g.font = `bold ${size}px sans-serif`;
    lines.forEach((l, i) => {
      // Shrink any line that would overflow the card.
      let s = size;
      g.font = `bold ${s}px sans-serif`;
      while (s > 9 && g.measureText(l).width > W - 20) g.font = `bold ${--s}px sans-serif`;
      g.fillText(l, W / 2, top + 34 + size / 2 + i * (size + 5));
    });
  }
  const t = finishCanvasTexture(c, false);
  cache.set(key, t);
  return t;
}
