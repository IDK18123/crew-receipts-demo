import * as THREE from 'three';
import {finishCanvasTexture, makeTexture as make, texSpeckle as speckle, texStain as stain} from './textures';

/**
 * Textures for domestic interiors and suburban streets (The Emergency
 * Broadcast). Same rules as textures.ts: tiny, procedural, nearest-filtered.
 */
export const houseTextures = {
  /** Horizontal clapboard siding. */
  siding: (base = '#8a8c84') =>
    make(`siding${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 4) {
        g.fillStyle = 'rgba(255,255,255,0.10)';
        g.fillRect(0, y, 32, 1);
        g.fillStyle = 'rgba(0,0,0,0.32)';
        g.fillRect(0, y + 3, 32, 1);
      }
      stain(g, r, 32, 32, 2, '30,30,20');
      speckle(g, r, 32, 32, 90, 0.18);
    }),

  /** Asphalt shingles in staggered rows. */
  shingles: (base = '#3a3230') =>
    make(`shingles${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let row = 0; row < 8; row++) {
        const y = row * 4;
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.fillRect(0, y + 3, 32, 1);
        for (let x = (row % 2) * 3; x < 32; x += 6) {
          g.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.2})`;
          g.fillRect(x, y, 6, 3);
          g.fillStyle = 'rgba(0,0,0,0.4)';
          g.fillRect(x, y, 1, 3);
        }
      }
      speckle(g, r, 32, 32, 160, 0.25, false);
    }),

  asphalt: () =>
    make('asphalt', 32, 32, (g, r) => {
      g.fillStyle = '#2c2c2e';
      g.fillRect(0, 0, 32, 32);
      speckle(g, r, 32, 32, 380, 0.35);
      speckle(g, r, 32, 32, 160, 0.18, false);
      stain(g, r, 32, 32, 3, '5,5,5');
      // A tar-sealed crack.
      g.fillStyle = 'rgba(0,0,0,0.5)';
      let x = r() * 32;
      for (let y = 0; y < 32; y++) {
        x += (r() - 0.5) * 2;
        g.fillRect(Math.floor(x) & 31, y, 1, 1);
      }
    }),

  /** Concrete paving slab with a joint line on one edge. */
  paving: (base = '#6a6862') =>
    make(`paving${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      speckle(g, r, 32, 32, 260, 0.25);
      speckle(g, r, 32, 32, 60, 0.15, false);
      stain(g, r, 32, 32, 2, '30,30,25');
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 0, 1, 32);
    }),

  grass: (base = '#2e3a22') =>
    make(`grass${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 420; i++) {
        const v = r();
        g.fillStyle = v > 0.5 ? `rgba(120,150,70,${r() * 0.25})` : `rgba(0,0,0,${r() * 0.35})`;
        g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 1, 1 + Math.floor(r() * 2));
      }
      stain(g, r, 32, 32, 2, '40,35,10');
    }),

  /** Leaf canopy blotches. */
  leaves: (base = '#2a3a20') =>
    make(`leaves${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = r() > 0.5 ? 'rgba(140,170,90,0.22)' : 'rgba(0,0,0,0.35)';
        const s = 1 + Math.floor(r() * 3);
        g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), s, s);
      }
    }),

  bark: () =>
    make('bark', 16, 32, (g, r) => {
      g.fillStyle = '#3a2c20';
      g.fillRect(0, 0, 16, 32);
      for (let x = 0; x < 16; x += 3) {
        g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.3})`;
        g.fillRect(x, 0, 1, 32);
      }
      speckle(g, r, 16, 32, 60, 0.3);
    }),

  /** Brick (chimneys, porch steps). */
  brick: (base = '#6a3a2c') =>
    make(`brick${base}`, 32, 32, (g, r) => {
      g.fillStyle = '#4a4a44';
      g.fillRect(0, 0, 32, 32);
      for (let row = 0; row < 8; row++)
        for (let x = (row % 2) * 4 - 4; x < 32; x += 8) {
          g.fillStyle = base;
          g.fillRect(x + 1, row * 4 + 1, 7, 3);
          g.fillStyle = `rgba(0,0,0,${r() * 0.25})`;
          g.fillRect(x + 1, row * 4 + 1, 7, 3);
        }
      speckle(g, r, 32, 32, 80, 0.2);
    }),

  /** Soft upholstery with seams. */
  upholstery: (base = '#4a4a5a') =>
    make(`uph${base}`, 16, 16, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 16);
      for (let y = 0; y < 16; y++) {
        g.fillStyle = `rgba(0,0,0,${(y % 2) * 0.06})`;
        g.fillRect(0, y, 16, 1);
      }
      speckle(g, r, 16, 16, 50, 0.2);
      speckle(g, r, 16, 16, 20, 0.1, false);
    }),

  /** Heavy curtain fabric with vertical folds baked in. */
  curtain: (base = '#5a2a26') =>
    make(`curtain${base}`, 16, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 32);
      for (let x = 0; x < 16; x++) {
        const v = Math.sin((x / 16) * Math.PI * 4);
        g.fillStyle = v > 0 ? `rgba(255,255,255,${v * 0.1})` : `rgba(0,0,0,${-v * 0.35})`;
        g.fillRect(x, 0, 1, 32);
      }
      speckle(g, r, 16, 32, 50, 0.15);
    }),

  /** Patterned area rug. */
  rug: () =>
    make('rug', 32, 32, (g, r) => {
      g.fillStyle = '#5a2e24';
      g.fillRect(0, 0, 32, 32);
      g.strokeStyle = '#a08050';
      g.strokeRect(2.5, 2.5, 27, 27);
      g.strokeStyle = '#2a1e30';
      g.strokeRect(5.5, 5.5, 21, 21);
      g.fillStyle = '#806040';
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.moveTo(16, 9 + i * 0);
        g.lineTo(23, 16);
        g.lineTo(16, 23);
        g.lineTo(9, 16);
        g.closePath();
      }
      g.fill();
      g.fillStyle = '#3a2030';
      g.fillRect(14, 14, 4, 4);
      speckle(g, r, 32, 32, 200, 0.25);
    }),

  /** Warm painted plaster for walls. */
  plaster: (base = '#6e6450') =>
    make(`plaster${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      speckle(g, r, 32, 32, 160, 0.12);
      speckle(g, r, 32, 32, 60, 0.08, false);
      stain(g, r, 32, 32, 1, '30,25,10');
    }),

  wood: (base = '#5a3e28') =>
    make(`wood${base}`, 32, 16, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 16);
      for (let y = 0; y < 16; y++) {
        g.fillStyle = `rgba(0,0,0,${0.05 + 0.12 * Math.abs(Math.sin(y * 1.7 + r()))})`;
        g.fillRect(0, y, 32, 1);
      }
      speckle(g, r, 32, 16, 40, 0.2);
    }),

  /** Rows of book spines. */
  books: () =>
    make('books', 32, 16, (g, r) => {
      g.fillStyle = '#140e0a';
      g.fillRect(0, 0, 32, 16);
      const cols = ['#5a2020', '#20384a', '#3a4a26', '#6a5a30', '#4a3050', '#2a2a2a', '#7a6a50'];
      let x = 0;
      while (x < 32) {
        const w = 1 + Math.floor(r() * 3);
        const h = 10 + Math.floor(r() * 6);
        g.fillStyle = cols[Math.floor(r() * cols.length)];
        g.fillRect(x, 16 - h, w, h);
        g.fillStyle = 'rgba(255,255,255,0.15)';
        g.fillRect(x, 16 - h + 2, w, 1);
        x += w;
      }
    }),

  /** Dark glass with a faint diagonal sheen. */
  glass: (tint = '#101820') =>
    make(`glass${tint}`, 16, 16, (g) => {
      g.fillStyle = tint;
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < 16; i++) g.fillRect(i, 15 - i, 3, 1);
    }, false),

  /** Lit window seen from outside: warm glow with a blind's slats. */
  litWindow: (tint = '#d8a860') =>
    make(`litwin${tint}`, 16, 16, (g) => {
      g.fillStyle = tint;
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      for (let y = 1; y < 16; y += 2) g.fillRect(0, y, 16, 1);
    }, false),

  /** Garage door panels. */
  garage: (base = '#9a9890') =>
    make(`garage${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 8) {
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(0, y, 32, 1);
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.fillRect(0, y + 1, 32, 1);
      }
      speckle(g, r, 32, 32, 80, 0.15);
    }),

  /** Car paint with a soft top highlight. */
  carPaint: (base: string) =>
    make(`car${base}`, 16, 16, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(0, 0, 16, 3);
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.fillRect(0, 13, 16, 3);
      speckle(g, r, 16, 16, 20, 0.1);
    }),

  tyre: () =>
    make('tyre', 16, 16, (g) => {
      g.fillStyle = '#111111';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#7a7a7a';
      g.beginPath();
      g.arc(8, 8, 4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#3a3a3a';
      g.beginPath();
      g.arc(8, 8, 1.5, 0, Math.PI * 2);
      g.fill();
    }, false),

  /** Bloodshot sclera. */
  sclera: () =>
    make('sclera', 64, 32, (g, r) => {
      g.fillStyle = '#d8ccbc';
      g.fillRect(0, 0, 64, 32);
      stain(g, r, 64, 32, 6, '150,60,50');
      g.strokeStyle = 'rgba(150,20,20,0.7)';
      for (let i = 0; i < 26; i++) {
        let x = r() * 64;
        let y = r() < 0.5 ? 0 : 32;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 6; k++) {
          x += (r() - 0.5) * 8;
          y += (y < 16 ? 1 : -1) * r() * 3;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      speckle(g, r, 64, 32, 120, 0.15);
    }),

  /** Iris + pupil, transparent outside the iris. */
  iris: () =>
    make('iris', 64, 64, (g, r) => {
      g.clearRect(0, 0, 64, 64);
      const gr = g.createRadialGradient(32, 32, 4, 32, 32, 31);
      gr.addColorStop(0, '#d8a020');
      gr.addColorStop(0.45, '#b04a10');
      gr.addColorStop(0.85, '#5a1408');
      gr.addColorStop(1, '#1a0404');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(32, 32, 31, 0, Math.PI * 2);
      g.fill();
      // Radial fibres.
      for (let i = 0; i < 90; i++) {
        const a = r() * Math.PI * 2;
        const r0 = 9 + r() * 6;
        const r1 = 20 + r() * 11;
        g.strokeStyle = r() > 0.5 ? 'rgba(255,200,80,0.35)' : 'rgba(40,0,0,0.45)';
        g.beginPath();
        g.moveTo(32 + Math.cos(a) * r0, 32 + Math.sin(a) * r0);
        g.lineTo(32 + Math.cos(a) * r1, 32 + Math.sin(a) * r1);
        g.stroke();
      }
      // Slit-ish pupil: wrong, not human.
      g.fillStyle = '#040202';
      g.beginPath();
      g.ellipse(32, 32, 5, 13, 0, 0, Math.PI * 2);
      g.fill();
      // Wet highlight.
      g.fillStyle = 'rgba(255,240,220,0.8)';
      g.fillRect(40, 18, 4, 3);
    }, false),

  /** Wrinkled lid flesh. */
  flesh: () =>
    make('flesh', 32, 32, (g, r) => {
      g.fillStyle = '#5a2a22';
      g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 3) {
        g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.25})`;
        g.fillRect(0, y, 32, 1);
      }
      stain(g, r, 32, 32, 3, '90,20,20');
      speckle(g, r, 32, 32, 120, 0.3);
    }),

  /** A framed portrait of an older woman, smiling (painted at 24x32). */
  portrait: () =>
    make('portrait-mother', 24, 32, (g) => {
      const bg = g.createLinearGradient(0, 0, 0, 32);
      bg.addColorStop(0, '#6a7a8a');
      bg.addColorStop(1, '#3a4450');
      g.fillStyle = bg;
      g.fillRect(0, 0, 24, 32);
      // Shoulders / cardigan.
      g.fillStyle = '#7a4a5a';
      g.beginPath();
      g.ellipse(12, 33, 11, 9, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#d8d0c0';
      g.fillRect(10, 24, 4, 3);
      // Neck + face.
      g.fillStyle = '#c49a80';
      g.fillRect(10, 20, 4, 5);
      g.beginPath();
      g.ellipse(12, 15, 5, 6.5, 0, 0, Math.PI * 2);
      g.fill();
      // Grey-brown hair, shoulder length.
      g.fillStyle = '#7a6a5e';
      g.beginPath();
      g.ellipse(12, 11, 6.5, 5, 0, Math.PI, 0);
      g.fill();
      g.fillRect(5, 11, 2, 9);
      g.fillRect(17, 11, 2, 9);
      // Eyes, smile.
      g.fillStyle = '#2a1a12';
      g.fillRect(9, 14, 2, 1);
      g.fillRect(13, 14, 2, 1);
      g.fillStyle = '#8a3a34';
      g.fillRect(10, 18, 4, 1);
      g.fillRect(9, 17, 1, 1);
      g.fillRect(14, 17, 1, 1);
      // Old photo: warm cast + vignette.
      g.fillStyle = 'rgba(160,110,40,0.12)';
      g.fillRect(0, 0, 24, 32);
      const v = g.createRadialGradient(12, 15, 6, 12, 15, 20);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, 'rgba(0,0,0,0.45)');
      g.fillStyle = v;
      g.fillRect(0, 0, 24, 32);
    }, false),
};

const skyCache = new Map<string, THREE.Texture>();
/** Vertical sky gradient (top → horizon → below), with stars fading by `stars` 0..1. */
export function skyTexture(top: string, horizon: string, stars: number) {
  const key = `${top}${horizon}${stars.toFixed(2)}`;
  const hit = skyCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  const W = 512;
  const H = 256;
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, top);
  gr.addColorStop(0.42, horizon);
  gr.addColorStop(0.5, horizon);
  gr.addColorStop(1, horizon);
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  if (stars > 0) {
    // Fine stars, kept away from the pole (where the dome pinches texels into big blocks).
    let s = 7;
    const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 420; i++) {
      const x = Math.floor(r() * W);
      const y = Math.floor(H * (0.14 + r() * 0.24));
      g.fillStyle = `rgba(220,225,255,${stars * (0.25 + r() * 0.5)})`;
      g.fillRect(x, y, 1, 1);
    }
  }
  const t = finishCanvasTexture(c, true);
  t.wrapT = THREE.ClampToEdgeWrapping;
  skyCache.set(key, t);
  return t;
}

const tvCache = new Map<string, THREE.Texture>();
/**
 * Emergency broadcast screen (4:3). `mode` picks the card; `flash` alternates
 * the banner. Fictional and generic: no real network or alert-system branding.
 */
export function broadcastTexture(mode: string, flash: boolean) {
  const key = `${mode}${flash}`;
  const hit = tvCache.get(key);
  if (hit) return hit;
  const W = 160, H = 120;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const red = flash ? '#b01010' : '#7a0808';
  g.fillStyle = '#0a0000';
  g.fillRect(0, 0, W, H);
  const card = (title: string, lines: string[], size: number) => {
    g.fillStyle = red;
    g.fillRect(0, 0, W, 22);
    g.fillStyle = '#ffffff';
    g.font = 'bold 11px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(title, W / 2, 12);
    g.fillStyle = '#e8e0d8';
    g.font = `bold ${size}px monospace`;
    const top = 22 + (H - 22 - 16 - lines.length * (size + 4)) / 2 + size / 2;
    lines.forEach((l, i) => g.fillText(l, W / 2, top + i * (size + 4)));
    g.fillStyle = red;
    g.fillRect(0, H - 16, W, 16);
    g.fillStyle = '#ffd8d0';
    g.font = 'bold 8px monospace';
    g.fillText('STAY TUNED FOR FURTHER INSTRUCTIONS', W / 2, H - 8);
  };
  if (mode === 'alert') card('EMERGENCY BROADCAST', ['DO NOT', 'LOOK AT THE', 'SUNRISE.'], 16);
  else if (mode === 'warning') card('EMERGENCY BROADCAST', ['CLOSE ALL CURTAINS', 'REMAIN INDOORS', 'DO NOT LOOK', 'AT THE SKY'], 11);
  else if (mode === 'correction') card('CORRECTION', ['THE OBJECT IN THE', 'SKY IS NOT THE SUN', '', 'DO NOT ACKNOWLEDGE', 'ITS PRESENCE'], 10);
  // Scanline darkening.
  g.fillStyle = 'rgba(0,0,0,0.25)';
  for (let y = 0; y < H; y += 2) g.fillRect(0, y, W, 1);
  const t = finishCanvasTexture(c, false);
  tvCache.set(key, t);
  return t;
}
