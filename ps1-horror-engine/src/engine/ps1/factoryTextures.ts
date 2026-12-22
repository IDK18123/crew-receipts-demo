import type * as THREE from 'three';
import {finishCanvasTexture, makeTexture as make} from './textures';

/**
 * Textures for the factory (003: The Factory): terminal screens, signage,
 * hazard stripes, belt rubber. Fictional company, no real branding.
 */

const cache = new Map<string, THREE.Texture>();

/** A tiny ID photo (passport style) drawn at pixel scale. */
const photo = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, skin: string, hair: string, bg = '#4a5a52') => {
  g.fillStyle = bg;
  g.fillRect(x, y, w, h);
  // shoulders (uniform)
  g.fillStyle = '#3a463e';
  g.fillRect(x + w * 0.12, y + h * 0.78, w * 0.76, h * 0.22);
  // neck + head
  g.fillStyle = skin;
  g.fillRect(x + w * 0.42, y + h * 0.62, w * 0.16, h * 0.18);
  g.fillRect(x + w * 0.27, y + h * 0.2, w * 0.46, h * 0.48);
  // hair
  g.fillStyle = hair;
  g.fillRect(x + w * 0.25, y + h * 0.14, w * 0.5, h * 0.12);
  g.fillRect(x + w * 0.25, y + h * 0.14, w * 0.06, h * 0.22);
  g.fillRect(x + w * 0.69, y + h * 0.14, w * 0.06, h * 0.22);
  // eyes, mouth
  g.fillStyle = '#141008';
  g.fillRect(x + w * 0.35, y + h * 0.38, w * 0.08, h * 0.05);
  g.fillRect(x + w * 0.57, y + h * 0.38, w * 0.08, h * 0.05);
  g.fillRect(x + w * 0.42, y + h * 0.55, w * 0.16, h * 0.03);
};

const FACES: [string, string][] = [
  ['#b08a70', '#241a12'],
  ['#8a6a54', '#141010'],
  ['#c8a890', '#6a4a2a'],
  ['#a07a60', '#1a1410'],
  ['#d0b098', '#b8b0a0'],
  ['#9a7258', '#2a1a10'],
];

/**
 * Terminal screen (192x144, 4:3). Modes:
 *  'login'  company banner
 *  'list'   grid of employee photos with IDs
 *  'file'   the hero's file; `stage` 0..3 reveals lines (3 = MANUFACTURED shown)
 */
export function terminalTexture(mode: 'login' | 'list' | 'file' | 'file2' | 'defect', stage = 3, blink = false) {
  const key = `${mode}${stage}${blink}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const W = 192, H = 144;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#06100a';
  g.fillRect(0, 0, W, H);
  g.textBaseline = 'top';
  const green = '#9adcae';
  const dim = '#5a8a6a';
  g.fillStyle = '#1c3a26';
  g.fillRect(0, 0, W, 14);
  g.fillStyle = green;
  g.font = 'bold 10px monospace';
  g.fillText('HALCYON WORKS  //  PERSONNEL', 5, 2);
  if (mode === 'login') {
    g.font = 'bold 14px monospace';
    g.fillText('ACCESS GRANTED', 40, 60);
  } else if (mode === 'list') {
    g.font = 'bold 9px monospace';
    for (let i = 0; i < 6; i++) {
      const cx = 8 + (i % 3) * 62, cy = 20 + Math.floor(i / 3) * 62;
      photo(g, cx, cy, 40, 44, FACES[i][0], FACES[i][1]);
      g.fillStyle = dim;
      g.fillText(`#44${71 + i * 7}`, cx, cy + 47);
      g.fillStyle = green;
      g.fillText(i === 0 ? 'MEM:A12' : `MEM:B${10 + i}`, cx, cy + 55);
    }
  } else if (mode === 'file2') {
    // The hero's file, revision 2: name + face, then the birth date that isn't there,
    // then the manufacturing date. stage 0 name/face, 1 + date of birth, 2 + MANUFACTURED.
    photo(g, 6, 20, 52, 60, FACES[0][0], FACES[0][1], '#5a6a62');
    g.fillStyle = green;
    g.font = 'bold 12px monospace';
    g.fillText('EVAN MERCER', 64, 21);
    g.font = 'bold 9px monospace';
    g.fillStyle = dim;
    g.fillText('ID #4471', 64, 37);
    g.fillText('LINE 3 / NIGHT', 64, 48);
    if (stage >= 1) {
      g.fillStyle = dim;
      g.fillText('DATE OF BIRTH', 64, 63);
      g.fillStyle = green;
      g.fillText('-- NONE --', 64, 73);
    }
    if (stage >= 2) {
      g.fillStyle = blink ? '#ff5a4a' : '#d23a2c';
      g.fillRect(4, 90, W - 8, 46);
      g.fillStyle = '#ffffff';
      g.font = 'bold 15px monospace';
      g.textAlign = 'center';
      g.fillText('MANUFACTURED:', W / 2, 95);
      g.fillText('SIX MONTHS AGO', W / 2, 116);
      g.textAlign = 'left';
    }
  } else if (mode === 'defect') {
    photo(g, 70, 18, 52, 58, FACES[0][0], FACES[0][1], '#5a6a62');
    // Red X over the photo.
    g.strokeStyle = '#ff4a3a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(72, 20);
    g.lineTo(120, 74);
    g.moveTo(120, 20);
    g.lineTo(72, 74);
    g.stroke();
    g.fillStyle = blink ? '#ff5a4a' : '#c42c20';
    g.fillRect(4, 82, W - 8, 56);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = 'bold 17px monospace';
    g.fillText('UNIT DEFECTIVE', W / 2, 88);
    g.font = 'bold 12px monospace';
    g.fillText('REPLACEMENT', W / 2, 110);
    g.fillText('AUTHORIZED', W / 2, 123);
    g.textAlign = 'left';
  } else {
    photo(g, 6, 20, 52, 60, FACES[0][0], FACES[0][1], '#5a6a62');
    g.fillStyle = green;
    g.font = 'bold 11px monospace';
    g.fillText('EVAN MERCER', 64, 20);
    g.font = 'bold 9px monospace';
    g.fillStyle = dim;
    g.fillText('ID #4471  LINE 3', 64, 34);
    const rows: [string, string][] = [
      ['CHILDHOOD', 'IMPLANTED'],
      ['PARENTS', 'IMPLANTED'],
      ['MEMORIES', '2,114 FILES'],
    ];
    rows.slice(0, stage).forEach(([k, v], i) => {
      g.fillStyle = dim;
      g.fillText(k, 64, 48 + i * 11);
      g.fillStyle = green;
      g.fillText(v, 126, 48 + i * 11);
    });
    if (stage >= 3) {
      g.fillStyle = blink ? '#ff5a4a' : '#d23a2c';
      g.fillRect(4, 92, W - 8, 44);
      g.fillStyle = '#ffffff';
      g.font = 'bold 15px monospace';
      g.textAlign = 'center';
      g.fillText('MANUFACTURED:', W / 2, 96);
      g.fillText('SIX MONTHS AGO', W / 2, 116);
      g.textAlign = 'left';
    }
  }
  // Scanlines.
  g.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < H; y += 2) g.fillRect(0, y, W, 1);
  const t = finishCanvasTexture(c, false);
  cache.set(key, t);
  return t;
}

/** Signage: text on a plate, auto-fitted. */
export function signTexture(lines: string[], bg = '#c8a020', fg = '#141210', w = 128, h = 48) {
  const key = `sign${lines.join('/')}${bg}${fg}${w}x${h}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = fg;
  g.lineWidth = 2;
  g.strokeRect(3, 3, w - 6, h - 6);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const size = Math.floor((h - 10) / lines.length) - 2;
  lines.forEach((l, i) => {
    let s = size;
    g.font = `bold ${s}px sans-serif`;
    while (s > 6 && g.measureText(l).width > w - 12) g.font = `bold ${--s}px sans-serif`;
    g.fillText(l, w / 2, 5 + (i + 0.5) * ((h - 10) / lines.length));
  });
  const t = finishCanvasTexture(c, false);
  cache.set(key, t);
  return t;
}

export const factoryTextures = {
  /** Light shaft: bright at the top (v = 1), fading to nothing at the floor. Used additively. */
  beam: () =>
    make('beam', 8, 64, (g) => {
      for (let y = 0; y < 64; y++) {
        const k = Math.pow(1 - y / 63, 1.6);
        const v = Math.round(255 * k);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(0, y, 8, 1);
      }
    }),
  /** Diagonal yellow/black hazard stripes. */
  hazard: () =>
    make('hazard', 32, 32, (g) => {
      g.fillStyle = '#b89a2a';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#141210';
      for (let i = -32; i < 64; i += 16) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + 8, 0);
        g.lineTo(i + 8 - 32, 32);
        g.lineTo(i - 32, 32);
        g.fill();
      }
    }),
  /** Dark ribbed belt rubber. */
  belt: () =>
    make('belt', 16, 16, (g) => {
      g.fillStyle = '#1c1e1c';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#2a2c2a';
      for (let y = 0; y < 16; y += 4) g.fillRect(0, y, 16, 1);
    }),
  /** Sealed black shipping container: riveted panels. */
  crate: () =>
    make('crate', 32, 32, (g) => {
      g.fillStyle = '#121414';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#262a2a';
      g.fillRect(0, 0, 32, 2);
      g.fillRect(0, 30, 32, 2);
      g.fillRect(0, 0, 2, 32);
      g.fillRect(30, 0, 2, 32);
      g.fillStyle = '#3a3e3e';
      for (const [x, y] of [[4, 4], [27, 4], [4, 27], [27, 27]]) g.fillRect(x, y, 1, 1);
      g.fillStyle = '#1a1c1c';
      for (let y = 8; y < 26; y += 6) g.fillRect(4, y, 24, 1);
    }),
  /** Green-grey painted steel. */
  steel: (base = '#4a524c') =>
    make(`fsteel${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(0,0,0,${r() * 0.12})`;
        g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 2, 1);
      }
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(0, 0, 32, 1);
    }),
  /** Electrical cabinet front: vents, label, indicator holes. */
  cabinet: () =>
    make('fcabinet', 32, 64, (g) => {
      g.fillStyle = '#8a8e86';
      g.fillRect(0, 0, 32, 64);
      g.fillStyle = '#6a6e66';
      g.fillRect(1, 1, 30, 62);
      g.fillStyle = '#9a9e96';
      g.fillRect(2, 2, 28, 60);
      g.fillStyle = '#4a4e48';
      for (let y = 44; y < 58; y += 3) g.fillRect(6, y, 20, 1);
      g.fillStyle = '#d8d4c8';
      g.fillRect(8, 8, 16, 6);
      g.fillStyle = '#b89a2a';
      g.fillRect(12, 20, 8, 7);
      g.fillStyle = '#3a3a38';
      g.fillRect(26, 28, 2, 8);
    }),
};
