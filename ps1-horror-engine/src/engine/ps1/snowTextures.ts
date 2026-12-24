import * as THREE from 'three';
import {makeTexture as baseMake, texSpeckle} from './textures';

/**
 * Snow-town textures keep nearest-neighbour magnification (the PS1 look up close) but sample
 * nearest-mipmap when minified, so distant snow, roads and wallpaper don't sparkle frame to frame.
 */
const makeTexture: typeof baseMake = (...args) => {
  const t = baseMake(...args);
  if (!t.generateMipmaps) {
    t.generateMipmaps = true;
    t.minFilter = THREE.NearestMipmapNearestFilter;
    t.needsUpdate = true;
  }
  return t;
};

/**
 * Procedural low-res textures for 006 The Snow Globe (Christmas Eve, 1998).
 * All cached by key; small sizes and nearest filtering keep the PS1 look.
 */

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

export const ST = {
  /** Fresh snow: blue-white with soft drifts and sparkle. */
  snow: (base = '#c9d3e2') =>
    makeTexture(`sg-snow${base}`, 64, 64, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 18; i++) {
        const x = r() * 64, y = r() * 64, w = 10 + r() * 30;
        const gr = g.createRadialGradient(x, y, 0, x, y, w);
        gr.addColorStop(0, `rgba(${r() > 0.5 ? '235,240,250' : '150,165,190'},${0.12 + r() * 0.12})`);
        gr.addColorStop(1, 'rgba(200,210,225,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
      }
      texSpeckle(g, r, 64, 64, 90, 0.5, false);
      texSpeckle(g, r, 64, 64, 60, 0.06);
    }),
  /** Snowy road: packed slush with two darker tyre tracks running along U. */
  road: () =>
    makeTexture('sg-road', 64, 64, (g, r) => {
      g.fillStyle = '#9aa4b4';
      g.fillRect(0, 0, 64, 64);
      for (const y of [10, 22, 42, 54]) {
        g.fillStyle = 'rgba(70,76,88,0.55)';
        g.fillRect(0, y, 64, 5);
        for (let x = 0; x < 64; x += 2) {
          g.fillStyle = `rgba(40,44,54,${r() * 0.25})`;
          g.fillRect(x, y + Math.floor(r() * 5), 2, 1);
        }
      }
      texSpeckle(g, r, 64, 64, 160, 0.35, false);
      texSpeckle(g, r, 64, 64, 120, 0.12);
    }),
  sidewalk: () =>
    makeTexture('sg-walk', 32, 32, (g, r) => {
      g.fillStyle = '#a7aebb';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = 'rgba(60,64,74,0.35)';
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 0, 1, 32);
      texSpeckle(g, r, 32, 32, 60, 0.4, false);
    }),
  /** Clapboard siding in a given paint colour. */
  siding: (base: string) =>
    makeTexture(`sg-siding${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 4) {
        g.fillStyle = 'rgba(0,0,0,0.22)';
        g.fillRect(0, y + 3, 32, 1);
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(0, y, 32, 1);
      }
      texSpeckle(g, r, 32, 32, 30, 0.08);
    }),
  brick: (base = '#7a3a2c') =>
    makeTexture(`sg-brick${base}`, 32, 32, (g, r) => {
      g.fillStyle = '#5a5048';
      g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 4) {
        const off = (y / 4) % 2 ? 4 : 0;
        for (let x = -off; x < 32; x += 8) {
          const s = 0.8 + r() * 0.35;
          const n = parseInt(base.slice(1), 16);
          g.fillStyle = `rgb(${Math.round(((n >> 16) & 255) * s)},${Math.round(((n >> 8) & 255) * s)},${Math.round((n & 255) * s)})`;
          g.fillRect(x + 1, y + 1, 7, 3);
        }
      }
    }),
  /** Snow-covered roof: white with a dark shingle edge showing at the bottom of each tile. */
  roofSnow: () =>
    makeTexture('sg-roofsnow', 32, 32, (g, r) => {
      g.fillStyle = '#d6dde9';
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 10; i++) {
        g.fillStyle = `rgba(70,64,70,${0.05 + r() * 0.12})`;
        g.fillRect(r() * 32, r() * 32, 3 + r() * 6, 1);
      }
      texSpeckle(g, r, 32, 32, 50, 0.4, false);
    }),
  shingles: (base = '#3a3236') =>
    makeTexture(`sg-shingle${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 4) {
        const off = (y / 4) % 2 ? 3 : 0;
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(0, y + 3, 32, 1);
        for (let x = off; x < 32; x += 6) g.fillRect(x, y, 1, 4);
      }
      texSpeckle(g, r, 32, 32, 40, 0.15, false);
    }),
  /** Warm lit window seen from outside: curtains, a lamp glow, sometimes a tree or people. */
  windowLit: (seed: number) =>
    makeTexture(`sg-winlit${seed}`, 32, 32, (g, r) => {
      const warm = ['#f2c27a', '#f0b468', '#f6d08e', '#eaa860'][seed % 4];
      const gr = g.createRadialGradient(16, 18, 2, 16, 16, 22);
      gr.addColorStop(0, '#fff1c8');
      gr.addColorStop(0.5, warm);
      gr.addColorStop(1, '#8a5a32');
      g.fillStyle = gr;
      g.fillRect(0, 0, 32, 32);
      // Room content silhouettes.
      const kind = seed % 5;
      if (kind === 1 || kind === 3) {
        // Christmas tree with coloured dots.
        g.fillStyle = 'rgba(30,60,36,0.85)';
        g.beginPath();
        g.moveTo(22, 6);
        g.lineTo(29, 28);
        g.lineTo(15, 28);
        g.fill();
        for (let i = 0; i < 9; i++) {
          g.fillStyle = ['#ff4a3a', '#3aa0ff', '#ffd84a', '#5aff7a'][Math.floor(r() * 4)];
          g.fillRect(17 + r() * 10, 10 + r() * 16, 1, 1);
        }
      }
      if (kind === 0 || kind === 3 || kind === 4) {
        // People: one or two shoulder/head silhouettes.
        const n = kind === 4 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const x = 6 + i * 9 + r() * 3;
          g.fillStyle = 'rgba(60,34,24,0.75)';
          g.fillRect(x, 20, 8, 12);
          g.beginPath();
          g.arc(x + 4, 17, 3, 0, Math.PI * 2);
          g.fill();
        }
      }
      // Curtains.
      g.fillStyle = rgba(['#a83a30', '#e8e0d0', '#4a6a4a', '#c8a060'][seed % 4], 0.85);
      g.fillRect(0, 0, 5, 32);
      g.fillRect(27, 0, 5, 32);
      g.fillStyle = 'rgba(0,0,0,0.2)';
      for (let y = 0; y < 32; y += 3) {
        g.fillRect(2, y, 1, 2);
        g.fillRect(29, y + 1, 1, 2);
      }
      // Mullions.
      g.fillStyle = '#e8e4da';
      g.fillRect(15, 0, 2, 32);
      g.fillRect(0, 15, 32, 2);
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 31, 32, 1);
    }, false),
  /** Unlit window: dark blue glass with a cold reflection streak. */
  windowDark: () =>
    makeTexture('sg-windark', 16, 16, (g) => {
      const gr = g.createLinearGradient(0, 0, 16, 16);
      gr.addColorStop(0, '#46546e');
      gr.addColorStop(0.45, '#1c2232');
      gr.addColorStop(0.55, '#2c3448');
      gr.addColorStop(1, '#141824');
      g.fillStyle = gr;
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#d8d4cc';
      g.fillRect(7, 0, 2, 16);
      g.fillRect(0, 7, 16, 2);
    }, false),
  /** Frost creeping in from the corners of a window pane (transparent). */
  frost: () =>
    makeTexture('sg-frost', 64, 64, (g, r) => {
      g.clearRect(0, 0, 64, 64);
      for (const [cx, cy] of [[0, 0], [64, 0], [0, 64], [64, 64]]) {
        const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 30);
        gr.addColorStop(0, 'rgba(235,242,255,0.75)');
        gr.addColorStop(1, 'rgba(235,242,255,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
      }
      for (let i = 0; i < 160; i++) {
        const a = r() * Math.PI * 2, d = r() * 22;
        const corner = [[0, 0], [64, 0], [0, 64], [64, 64]][i % 4];
        g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.4})`;
        g.fillRect(corner[0] + Math.cos(a) * d, corner[1] + Math.sin(a) * d, 1, 1);
      }
    }, false),
  stainedGlass: (seed: number) =>
    makeTexture(`sg-stained${seed}`, 16, 32, (g, r) => {
      g.fillStyle = '#2a2018';
      g.fillRect(0, 0, 16, 32);
      const cols = ['#d83a3a', '#3a6ad8', '#e8c84a', '#3aa85a', '#a84ad8'];
      for (let y = 1; y < 31; y += 4)
        for (let x = 1; x < 15; x += 4) {
          g.fillStyle = cols[Math.floor(r() * cols.length)];
          g.fillRect(x, y, 3, 3);
        }
      // Arched top.
      g.fillStyle = '#2a2018';
      g.fillRect(0, 0, 3, 4);
      g.fillRect(13, 0, 3, 4);
      g.fillRect(0, 0, 16, 1);
    }, false),
  /** Grocery storefront glass: lit aisles, shelves of goods, a "SALE" poster. */
  storefront: () =>
    makeTexture('sg-store', 64, 32, (g, r) => {
      g.fillStyle = '#f2f2e2';
      g.fillRect(0, 0, 64, 32);
      for (let x = 2; x < 64; x += 12) {
        g.fillStyle = '#8a8a90';
        g.fillRect(x, 8, 8, 22);
        for (let y = 9; y < 30; y += 4)
          for (let i = 0; i < 4; i++) {
            g.fillStyle = ['#d84a3a', '#e8c84a', '#3a7ad8', '#e8e8e8', '#5aa84a', '#d88a3a'][Math.floor(r() * 6)];
            g.fillRect(x + i * 2, y, 2, 3);
          }
      }
      g.fillStyle = '#d83a2a';
      g.fillRect(4, 2, 12, 5);
      g.fillStyle = '#fff';
      g.fillRect(6, 4, 8, 1);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 1, 32);
    }, false),
  /** Glowing pixel-text sign. */
  sign: (text: string, fg = '#ff5a3a', bg = '#1a1210') =>
    makeTexture(`sg-sign${text}${fg}`, 128, 16, (g) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, 128, 16);
      g.fillStyle = fg;
      g.font = 'bold 11px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 64, 8.5);
    }, false),
  /** A string of coloured bulbs (repeat along U). */
  bulbs: (palette: 'multi' | 'warm' | 'blue' = 'multi') =>
    makeTexture(`sg-bulbs${palette}`, 16, 4, (g) => {
      g.clearRect(0, 0, 16, 4);
      const cols = palette === 'multi' ? ['#ff3a2a', '#3a8aff', '#ffd02a', '#3aff6a'] : palette === 'warm' ? ['#ffe0a0', '#ffd080', '#fff0c8', '#ffc870'] : ['#8ac8ff', '#d8f0ff', '#6aa8ff', '#c8e0ff'];
      for (let i = 0; i < 4; i++) {
        g.fillStyle = cols[i];
        g.fillRect(i * 4 + 1, 1, 2, 2);
      }
    }),
  footprints: () =>
    makeTexture('sg-prints', 16, 64, (g) => {
      g.clearRect(0, 0, 16, 64);
      g.fillStyle = 'rgba(90,104,130,0.55)';
      for (let y = 2; y < 64; y += 16) {
        g.fillRect(3, y, 3, 6);
        g.fillRect(10, y + 8, 3, 6);
      }
    }),
  wood: (base = '#6a4a30') =>
    makeTexture(`sg-wood${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let x = 0; x < 32; x += 6) {
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(x, 0, 1, 32);
        g.fillRect(x, Math.floor(r() * 32), 6, 1);
      }
      for (let i = 0; i < 40; i++) {
        g.fillStyle = `rgba(${r() > 0.5 ? '255,220,170' : '30,16,8'},${r() * 0.12})`;
        g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 1, 3 + r() * 6);
      }
    }),
  /** Warm 90s wallpaper: cream with small sprigs. */
  wallpaper: (base = '#c8b48e', sprig = '#8a5a3a') =>
    makeTexture(`sg-wall${base}${sprig}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let y = 4; y < 32; y += 8)
        for (let x = (y / 8) % 2 ? 0 : 4; x < 32; x += 8) {
          g.fillStyle = rgba(sprig, 0.5);
          g.fillRect(x, y, 2, 1);
          g.fillRect(x + 1, y - 1, 1, 3);
        }
      texSpeckle(g, r, 32, 32, 30, 0.06);
    }),
  plaid: (a = '#6a3a2a', b = '#3a4a3a') =>
    makeTexture(`sg-plaid${a}${b}`, 16, 16, (g) => {
      g.fillStyle = a;
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = rgba(b, 0.7);
      g.fillRect(0, 5, 16, 4);
      g.fillRect(5, 0, 4, 16);
      g.fillStyle = 'rgba(230,210,160,0.35)';
      g.fillRect(0, 12, 16, 1);
      g.fillRect(12, 0, 1, 16);
    }),
  rug: () =>
    makeTexture('sg-rug', 32, 32, (g, r) => {
      g.fillStyle = '#7a2a26';
      g.fillRect(0, 0, 32, 32);
      g.strokeStyle = '#d8b878';
      g.strokeRect(2.5, 2.5, 27, 27);
      g.strokeStyle = '#2a3a5a';
      g.strokeRect(5.5, 5.5, 21, 21);
      g.fillStyle = '#d8b878';
      g.fillRect(14, 10, 4, 12);
      g.fillRect(10, 14, 12, 4);
      texSpeckle(g, r, 32, 32, 80, 0.15);
    }),
  /** Wrapping paper patterns. */
  paper: (kind: number) =>
    makeTexture(`sg-paper${kind}`, 16, 16, (g) => {
      const base = ['#b8302a', '#2a6a3a', '#2a4a8a', '#d8c8a0', '#8a2a6a'][kind % 5];
      const dot = ['#f0e0b0', '#e8d060', '#f0f0f0', '#c8302a', '#e8c84a'][kind % 5];
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = dot;
      if (kind % 2) for (let y = 0; y < 16; y += 4) g.fillRect(0, y, 16, 1);
      else for (let y = 1; y < 16; y += 5) for (let x = (y % 2) * 2; x < 16; x += 5) g.fillRect(x, y, 2, 2);
      // Ribbon cross.
      g.fillStyle = kind % 3 ? '#e8c84a' : '#f0f0f0';
      g.fillRect(7, 0, 2, 16);
      g.fillRect(0, 7, 16, 2);
    }),
  fireplaceBrick: () =>
    makeTexture('sg-firebrick', 32, 32, (g, r) => {
      g.fillStyle = '#4a3a34';
      g.fillRect(0, 0, 32, 32);
      for (let y = 0; y < 32; y += 4) {
        const off = (y / 4) % 2 ? 4 : 0;
        for (let x = -off; x < 32; x += 8) {
          const s = 0.75 + r() * 0.4;
          g.fillStyle = `rgb(${Math.round(150 * s)},${Math.round(80 * s)},${Math.round(60 * s)})`;
          g.fillRect(x + 1, y + 1, 7, 3);
        }
      }
    }),
  fire: (seed: number) =>
    makeTexture(`sg-fire${seed}`, 16, 16, (g, r) => {
      g.clearRect(0, 0, 16, 16);
      for (let i = 0; i < 6; i++) {
        const x = 2 + r() * 12, h = 6 + r() * 9;
        const gr = g.createLinearGradient(0, 16, 0, 16 - h);
        gr.addColorStop(0, 'rgba(255,240,170,1)');
        gr.addColorStop(0.4, 'rgba(255,150,40,0.95)');
        gr.addColorStop(1, 'rgba(200,40,10,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(x - 2.5, 16);
        g.quadraticCurveTo(x - 1, 16 - h * 0.6, x + (r() - 0.5) * 2, 16 - h);
        g.quadraticCurveTo(x + 1, 16 - h * 0.6, x + 2.5, 16);
        g.fill();
      }
    }, false),
  /** Family photo in a frame (tiny people). */
  photo: (seed: number) =>
    makeTexture(`sg-photo${seed}`, 16, 12, (g, r) => {
      g.fillStyle = '#c8b078';
      g.fillRect(0, 0, 16, 12);
      g.fillStyle = ['#7a9ab8', '#8aa87a', '#b89a7a', '#9a8ab8'][seed % 4];
      g.fillRect(1, 1, 14, 10);
      const n = 2 + (seed % 3);
      for (let i = 0; i < n; i++) {
        const x = 2 + i * (12 / n) + r();
        const tall = i < 2 ? 6 : 4;
        g.fillStyle = ['#a83a30', '#3a4a7a', '#e8d8b8', '#4a6a3a'][(i + seed) % 4];
        g.fillRect(x, 11 - tall, 2.5, tall);
        g.fillStyle = '#e0b898';
        g.fillRect(x + 0.5, 10 - tall - 1.5, 1.6, 1.6);
      }
    }, false),
  /** CRT showing a Yule-log broadcast. */
  yule: (seed: number) =>
    makeTexture(`sg-yule${seed}`, 32, 24, (g, r) => {
      g.fillStyle = '#1a0c06';
      g.fillRect(0, 0, 32, 24);
      g.fillStyle = '#5a3a2a';
      g.fillRect(4, 17, 24, 4);
      for (let i = 0; i < 7; i++) {
        const x = 6 + r() * 20, h = 5 + r() * 10;
        const gr = g.createLinearGradient(0, 18, 0, 18 - h);
        gr.addColorStop(0, '#fff0a0');
        gr.addColorStop(0.5, '#ff8a2a');
        gr.addColorStop(1, 'rgba(160,30,10,0)');
        g.fillStyle = gr;
        g.fillRect(x - 1.5, 18 - h, 3, h);
      }
      g.fillStyle = 'rgba(255,255,255,0.08)';
      for (let y = 0; y < 24; y += 2) g.fillRect(0, y, 32, 1);
    }, false),
  /** Teen bedroom posters (fictional): a planet, a race car, a starfield band logo shape. */
  poster: (kind: number) =>
    makeTexture(`sg-poster${kind}`, 16, 24, (g, r) => {
      const bg = ['#141a3a', '#d8c8a0', '#2a1a2a'][kind % 3];
      g.fillStyle = bg;
      g.fillRect(0, 0, 16, 24);
      if (kind % 3 === 0) {
        g.fillStyle = '#d88a4a';
        g.beginPath();
        g.arc(8, 12, 5, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#e8d8a8';
        g.beginPath();
        g.ellipse(8, 12, 8, 2, -0.3, 0, Math.PI * 2);
        g.stroke();
        texSpeckle(g, r, 16, 24, 14, 0.9, false);
      } else if (kind % 3 === 1) {
        g.fillStyle = '#c83a2a';
        g.fillRect(2, 14, 12, 4);
        g.fillRect(5, 11, 6, 3);
        g.fillStyle = '#141414';
        g.fillRect(3, 17, 3, 3);
        g.fillRect(10, 17, 3, 3);
        g.fillStyle = '#2a2a2a';
        g.fillRect(2, 3, 12, 2);
      } else {
        g.fillStyle = '#e8e8e8';
        g.fillRect(3, 3, 10, 2);
        g.fillStyle = '#8a3ac8';
        g.beginPath();
        g.moveTo(8, 7);
        g.lineTo(14, 20);
        g.lineTo(2, 20);
        g.fill();
      }
    }, false),
  needles: () =>
    makeTexture('sg-needles', 16, 16, (g, r) => {
      g.fillStyle = '#1e3a24';
      g.fillRect(0, 0, 16, 16);
      for (let i = 0; i < 70; i++) {
        g.fillStyle = `rgba(${r() > 0.5 ? '60,110,60' : '10,26,14'},${0.4 + r() * 0.4})`;
        g.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 1, 2);
      }
    }),
  /** Indoor tree: needles plus ornaments, tinsel and bulbs. */
  xmasTree: () =>
    makeTexture('sg-xmastree', 32, 32, (g, r) => {
      g.fillStyle = '#1c3a22';
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 200; i++) {
        g.fillStyle = `rgba(${r() > 0.5 ? '70,120,64' : '8,24,12'},${0.35 + r() * 0.4})`;
        g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 1, 2);
      }
      g.strokeStyle = 'rgba(230,210,150,0.55)';
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        for (let x = 0; x <= 32; x += 2) g.lineTo(x, 6 + k * 10 + Math.sin(x * 0.4) * 2 + x * 0.15);
        g.stroke();
      }
      for (let i = 0; i < 14; i++) {
        g.fillStyle = ['#e8302a', '#e8c84a', '#3a6ae8', '#e8e8f0', '#c83ac8'][Math.floor(r() * 5)];
        const x = Math.floor(r() * 30), y = Math.floor(r() * 30);
        g.fillRect(x, y, 2, 2);
      }
    }),
  /** Snow-dusted pine (outdoors). */
  pine: () =>
    makeTexture('sg-pine', 16, 16, (g, r) => {
      g.fillStyle = '#1a3424';
      g.fillRect(0, 0, 16, 16);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(${r() > 0.35 ? '10,30,18' : '210,222,236'},${0.4 + r() * 0.5})`;
        g.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 2, 1);
      }
    }),
  /** Night sky inside the dome (vertical gradient handled by vertex colour; this adds stars). */
  stars: () =>
    makeTexture('sg-stars', 128, 64, (g, r) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 128, 64);
      for (let i = 0; i < 220; i++) {
        const b = 0.55 + r() * 0.45;
        g.fillStyle = `rgba(${Math.round(255 * b)},${Math.round(255 * b)},255,1)`;
        g.fillRect(Math.floor(r() * 128), Math.floor(r() * 50), 1, 1);
      }
    }, false),
  /** Giant skin: soft warm with fine lines (finger pads). */
  giantSkin: () =>
    makeTexture('sg-giantskin', 32, 32, (g, r) => {
      g.fillStyle = '#d8a890';
      g.fillRect(0, 0, 32, 32);
      for (let y = 2; y < 32; y += 3) {
        g.strokeStyle = `rgba(150,90,70,${0.12 + r() * 0.12})`;
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= 32; x += 4) g.lineTo(x, y + Math.sin(x * 0.3 + y) * 1.2);
        g.stroke();
      }
      texSpeckle(g, r, 32, 32, 90, 0.1);
    }),
  /** A fingertip pressed flat against glass: pale, with whorled ridges. */
  fingerprint: () =>
    makeTexture('sg-print', 32, 32, (g, r) => {
      g.fillStyle = '#ead0c2';
      g.fillRect(0, 0, 32, 32);
      for (let k = 3; k < 16; k += 2) {
        g.strokeStyle = `rgba(170,120,104,${0.16 + r() * 0.08})`;
        g.beginPath();
        g.ellipse(16 + Math.sin(k) * 0.6, 17, k * 0.75, k, 0, 0, Math.PI * 2);
        g.stroke();
      }
      texSpeckle(g, r, 32, 32, 40, 0.06);
    }),
  nail: () =>
    makeTexture('sg-nail', 16, 16, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 16);
      gr.addColorStop(0, '#f4e0d8');
      gr.addColorStop(0.75, '#e8b8ac');
      gr.addColorStop(1, '#f8f0ea');
      g.fillStyle = gr;
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(4, 3, 2, 9);
    }, false),
  /** Glass highlight for the snow globe (transparent): a window-shaped specular and a rim. */
  glassHi: () =>
    makeTexture('sg-glasshi', 64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      const gr = g.createRadialGradient(32, 32, 20, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.8, 'rgba(220,235,255,0.06)');
      gr.addColorStop(1, 'rgba(230,240,255,0.5)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = 'rgba(255,250,235,0.7)';
      g.fillRect(16, 12, 6, 9);
      g.fillRect(23, 12, 6, 9);
      g.fillRect(16, 22, 6, 9);
      g.fillRect(23, 22, 6, 9);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath();
      g.ellipse(44, 46, 6, 2, -0.7, 0, Math.PI * 2);
      g.fill();
    }, false),
  /** Snowflake sprite. */
  flake: () =>
    makeTexture('sg-flake', 8, 8, (g) => {
      g.clearRect(0, 0, 8, 8);
      const gr = g.createRadialGradient(4, 4, 0, 4, 4, 4);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.5, 'rgba(240,246,255,0.8)');
      gr.addColorStop(1, 'rgba(240,246,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 8, 8);
    }, false),
  brass: () =>
    makeTexture('sg-brass', 16, 16, (g, r) => {
      const gr = g.createLinearGradient(0, 0, 0, 16);
      gr.addColorStop(0, '#f0d890');
      gr.addColorStop(0.5, '#a8803a');
      gr.addColorStop(1, '#6a4a1a');
      g.fillStyle = gr;
      g.fillRect(0, 0, 16, 16);
      texSpeckle(g, r, 16, 16, 20, 0.2, false);
    }),
  /** Quilt for the bedroom. */
  quilt: () =>
    makeTexture('sg-quilt', 16, 16, (g) => {
      const c = ['#2a4a7a', '#a8342a', '#d8c8a0', '#3a6a4a'];
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        g.fillStyle = c[(x + y * 3) % 4];
        g.fillRect(x * 4, y * 4, 4, 4);
      }
      g.fillStyle = 'rgba(0,0,0,0.2)';
      for (let i = 0; i < 16; i += 4) {
        g.fillRect(i, 0, 1, 16);
        g.fillRect(0, i, 16, 1);
      }
    }),
  carpet: (base = '#6a5a48') =>
    makeTexture(`sg-carpet${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      texSpeckle(g, r, 32, 32, 300, 0.12);
      texSpeckle(g, r, 32, 32, 120, 0.06, false);
    }),
};
