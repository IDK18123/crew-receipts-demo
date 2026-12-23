import * as THREE from 'three';

/**
 * Procedural low-resolution textures (16–64 px, nearest filtering, no mipmaps).
 * Generated once per tab and cached, so there are no texture files to load and
 * renders start instantly. Swap any of these for a real 64x64 PNG via
 * `loadPixelTexture` if you want hand-painted art.
 */

const cache = new Map<string, THREE.Texture>();

const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const finish = (canvas: HTMLCanvasElement, wrap = true) => {
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
};

const make = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, wrap = true) => {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  let s = 0;
  for (const ch of key) s = (s * 31 + ch.charCodeAt(0)) % 2147483647;
  draw(g, rng(s || 1));
  const t = finish(c, wrap);
  cache.set(key, t);
  return t;
};

const speckle = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, n: number, alpha: number, dark = true) => {
  for (let i = 0; i < n; i++) {
    const v = dark ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${r() * alpha})`;
    g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1);
  }
};

const stain = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, count: number, color = '40,30,10') => {
  for (let i = 0; i < count; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = 2 + r() * w * 0.25;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(${color},${0.25 + r() * 0.3})`);
    gr.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }
};

/** Procedural texture helpers for other modules (cached by key). */
export const makeTexture = make;
export const texSpeckle = speckle;
export const texStain = stain;
export const finishCanvasTexture = finish;

export const textures = {
  /** Faded striped wallpaper with water stains. */
  wallpaper: (base = '#5c5a44', stripe = '#4a4835') =>
    make(`wallpaper${base}${stripe}`, 32, 64, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 64);
      g.fillStyle = stripe;
      for (let x = 0; x < 32; x += 8) g.fillRect(x, 0, 3, 64);
      // Small damask dots.
      g.fillStyle = 'rgba(0,0,0,0.18)';
      for (let y = 4; y < 64; y += 10) for (let x = 5; x < 32; x += 8) g.fillRect(x, y, 2, 2);
      stain(g, r, 32, 64, 3);
      // Darker skirting band at the bottom.
      g.fillStyle = 'rgba(20,15,10,0.6)';
      g.fillRect(0, 58, 32, 6);
      speckle(g, r, 32, 64, 160, 0.35);
    }),

  concrete: (base = '#55534e') =>
    make(`concrete${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      speckle(g, r, 32, 32, 300, 0.3);
      speckle(g, r, 32, 32, 80, 0.15, false);
      stain(g, r, 32, 32, 2, '20,20,20');
    }),

  /** Worn wooden floor boards. */
  floorboards: (base = '#4a3524') =>
    make(`boards${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      for (let x = 0; x < 32; x += 8) {
        g.fillStyle = `rgba(0,0,0,${0.1 + r() * 0.2})`;
        g.fillRect(x, 0, 8, 32);
        g.fillStyle = 'rgba(0,0,0,0.55)';
        g.fillRect(x, 0, 1, 32);
        g.fillRect(x, Math.floor(r() * 32), 8, 1);
      }
      for (let i = 0; i < 40; i++) {
        g.fillStyle = 'rgba(0,0,0,0.2)';
        g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 1, 3 + Math.floor(r() * 6));
      }
      stain(g, r, 32, 32, 2, '10,5,0');
    }),

  /** Dirty checkerboard tiles (bathrooms, hospitals). */
  tiles: (a = '#7a7a70', b = '#3e3e38') =>
    make(`tiles${a}${b}`, 32, 32, (g, r) => {
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          g.fillStyle = (x + y) % 2 ? a : b;
          g.fillRect(x * 8, y * 8, 8, 8);
        }
      g.fillStyle = 'rgba(0,0,0,0.4)';
      for (let i = 0; i < 32; i += 8) {
        g.fillRect(i, 0, 1, 32);
        g.fillRect(0, i, 32, 1);
      }
      stain(g, r, 32, 32, 3);
      speckle(g, r, 32, 32, 120, 0.3);
    }),

  ceiling: (base = '#3d3b36') =>
    make(`ceiling${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 0, 1, 32);
      speckle(g, r, 32, 32, 200, 0.4);
      stain(g, r, 32, 32, 2, '30,25,5');
    }),

  door: (base = '#3b2a1e') =>
    make(`door${base}`, 16, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 32);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.strokeRect(2.5, 2.5, 11, 11);
      g.strokeRect(2.5, 16.5, 11, 13);
      g.fillStyle = '#8a7a50';
      g.fillRect(12, 16, 2, 2);
      speckle(g, r, 16, 32, 60, 0.3);
    }),

  /** Generic cloth with a faint weave. */
  cloth: (base: string) =>
    make(`cloth${base}`, 16, 16, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 16);
      for (let y = 0; y < 16; y += 2) {
        g.fillStyle = 'rgba(0,0,0,0.12)';
        g.fillRect(0, y, 16, 1);
      }
      speckle(g, r, 16, 16, 40, 0.25);
    }),

  /** Cable-knit wool (fisherman's sweater): ribbed columns with twisted cables. */
  knit: (base: string) =>
    make(`knit${base}`, 16, 16, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 16);
      for (let x = 0; x < 16; x += 4) {
        g.fillStyle = 'rgba(0,0,0,0.16)';
        g.fillRect(x, 0, 1, 16);
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(x + 2, 0, 1, 16);
      }
      for (let y = 0; y < 16; y += 4) {
        g.fillStyle = 'rgba(0,0,0,0.12)';
        g.fillRect(1, y, 2, 1);
        g.fillRect(9, y + 2, 2, 1);
      }
      speckle(g, r, 16, 16, 30, 0.2);
    }),

  /** `head` plus optional beard and weathering (opt-in; the plain head texture is unchanged). */
  headPlus: (skin: string, hair: string | null, eye: string | undefined, long: boolean, beard: string | undefined, weathered: number) =>
    make(`headp${skin}${hair}${eye}${long}${beard}${weathered}`, 64, 32, (g, r) => {
      g.drawImage(textures.head(skin, hair, eye, long).image as CanvasImageSource, 0, 0);
      const cx = 48;
      if (weathered > 0) {
        g.fillStyle = `rgba(40,20,15,${0.28 * weathered})`;
        // Forehead lines, crow's feet, nasolabial folds.
        g.fillRect(cx - 5, 9, 10, 1);
        g.fillRect(cx - 4, 11, 8, 1);
        g.fillRect(cx - 8, 14, 1, 2);
        g.fillRect(cx + 7, 14, 1, 2);
        g.fillRect(cx - 3, 18, 1, 4);
        g.fillRect(cx + 3, 18, 1, 4);
        g.fillStyle = `rgba(60,30,40,${0.25 * weathered})`;
        g.fillRect(cx - 5, 17, 3, 1);
        g.fillRect(cx + 2, 17, 3, 1);
      }
      if (beard) {
        g.fillStyle = beard;
        // Jaw and chin, moustache; the mouth itself is a separate mesh in front.
        g.fillRect(cx - 8, 22, 16, 8);
        g.fillRect(cx - 9, 18, 2, 6);
        g.fillRect(cx + 7, 18, 2, 6);
        g.fillRect(cx - 4, 20, 8, 2);
        for (let i = 0; i < 50; i++) {
          g.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.12)';
          g.fillRect(cx - 9 + Math.floor(r() * 18), 18 + Math.floor(r() * 12), 1, 1);
        }
      }
    }),

  skin: (base: string) =>
    make(`skin${base}`, 8, 8, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 8, 8);
      speckle(g, r, 8, 8, 10, 0.12);
    }),

  /**
   * 64x32 wrap-around head texture for the low-poly sphere head.
   * The face is centred at u = 0.75 (x = 48px), hair wraps the crown and back.
   * The mouth is geometry (for lip-sync), so it is not painted here.
   */
  head: (skin: string, hair: string | null, eye = '#0e0a08', long = false) =>
    make(`head${skin}${hair}${eye}${long}`, 64, 32, (g, r) => {
      g.fillStyle = skin;
      g.fillRect(0, 0, 64, 32);
      speckle(g, r, 64, 32, 60, 0.1);
      const cx = 48;
      // Cheek / jaw shading on the sides of the face.
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(cx - 9, 14, 3, 10);
      g.fillRect(cx + 6, 14, 3, 10);
      // Deep eye sockets.
      g.fillStyle = 'rgba(50,25,25,0.55)';
      g.fillRect(cx - 6, 13, 5, 3);
      g.fillRect(cx + 1, 13, 5, 3);
      // Brows.
      g.fillStyle = hair ?? 'rgba(40,30,20,0.6)';
      g.fillRect(cx - 6, 12, 5, 1);
      g.fillRect(cx + 1, 12, 5, 1);
      // Small, tired eyes.
      g.fillStyle = '#a89c88';
      g.fillRect(cx - 5, 14, 3, 1);
      g.fillRect(cx + 2, 14, 3, 1);
      g.fillStyle = eye;
      g.fillRect(cx - 4, 14, 1, 1);
      g.fillRect(cx + 3, 14, 1, 1);
      // Bags under the eyes.
      g.fillStyle = 'rgba(60,30,40,0.3)';
      g.fillRect(cx - 5, 16, 3, 1);
      g.fillRect(cx + 2, 16, 3, 1);
      // Nose.
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(cx, 16, 1, 4);
      g.fillRect(cx - 1, 19, 3, 1);
      // Stubble around the mouth area.
      g.fillStyle = 'rgba(30,25,20,0.22)';
      g.fillRect(cx - 5, 21, 10, 6);
      // Ears.
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.fillRect(cx - 16, 14, 2, 5);
      g.fillRect(cx + 14, 14, 2, 5);
      if (hair) {
        g.fillStyle = hair;
        // Crown all the way round.
        g.fillRect(0, 0, 64, 9);
        // Back of the head (u 0..0.5 → x 0..32 is the back/sides).
        const backDepth = long ? 32 : 18;
        g.fillRect(4, 0, 28, backDepth);
        g.fillRect(0, 0, 4, backDepth - 4);
        g.fillRect(32, 0, 4, backDepth - 4);
        for (let i = 0; i < 40; i++) {
          g.fillStyle = 'rgba(0,0,0,0.25)';
          g.fillRect(Math.floor(r() * 64), Math.floor(r() * 9), 1, 2);
        }
      }
    }),

  hair: (base: string) =>
    make(`hair${base}`, 8, 8, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 8, 8);
      for (let i = 0; i < 16; i++) {
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(Math.floor(r() * 8), 0, 1, 8);
      }
    }),

  /** Soft, wispy alpha noise used by the fog sheets. */
  fog: () =>
    make('fog', 64, 64, (g, r) => {
      const img = g.createImageData(64, 64);
      // Sum of a few blurred random blobs, tileable-ish.
      const field = new Float32Array(64 * 64);
      for (let i = 0; i < 26; i++) {
        const cx = r() * 64, cy = r() * 64, rad = 6 + r() * 16, s = 0.4 + r() * 0.6;
        for (let y = 0; y < 64; y++)
          for (let x = 0; x < 64; x++) {
            const dx = Math.min(Math.abs(x - cx), 64 - Math.abs(x - cx));
            const dy = Math.min(Math.abs(y - cy), 64 - Math.abs(y - cy));
            field[y * 64 + x] += Math.max(0, 1 - Math.hypot(dx, dy) / rad) * s;
          }
      }
      for (let y = 0; y < 64; y++)
        for (let x = 0; x < 64; x++) {
          // Fade the edges so a single sheet never shows a hard border.
          const ex = Math.sin((x / 63) * Math.PI), ey = Math.sin((y / 63) * Math.PI);
          const a = Math.min(1, field[y * 64 + x] * 0.6) * ex * ey;
          const i = (y * 64 + x) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
          img.data[i + 3] = Math.floor(a * 255);
        }
      g.putImageData(img, 0, 0);
    }, false),

  /** Radial glow (fake light pools / halos). */
  glow: () =>
    make('glow', 32, 32, (g) => {
      const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.4, 'rgba(255,255,255,0.35)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 32, 32);
    }, false),

  /** Vertical gradient for light spilling out of a doorway. */
  doorGlow: () =>
    make('doorGlow', 16, 32, (g, r) => {
      const gr = g.createLinearGradient(0, 0, 0, 32);
      gr.addColorStop(0, '#a89a78');
      gr.addColorStop(0.6, '#e8dcb8');
      gr.addColorStop(1, '#fff6d8');
      g.fillStyle = gr;
      g.fillRect(0, 0, 16, 32);
      speckle(g, r, 16, 32, 40, 0.2);
    }, false),

  // ------------------------------------------------------------ office / surveillance

  /** Painted cinder-block wall. */
  blockWall: (base = '#464a44') =>
    make(`block${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = 'rgba(0,0,0,0.28)';
      for (let y = 0; y < 32; y += 8) {
        g.fillRect(0, y, 32, 1);
        const off = (y / 8) % 2 ? 8 : 0;
        for (let x = off; x < 32; x += 16) g.fillRect(x, y, 1, 8);
      }
      speckle(g, r, 32, 32, 180, 0.22);
      stain(g, r, 32, 32, 2, '30,30,20');
    }),

  /** Grimy linoleum floor tiles. */
  linoleum: (a = '#4c4a42', b = '#44423b') =>
    make(`lino${a}${b}`, 32, 32, (g, r) => {
      for (let y = 0; y < 2; y++)
        for (let x = 0; x < 2; x++) {
          g.fillStyle = (x + y) % 2 ? a : b;
          g.fillRect(x * 16, y * 16, 16, 16);
        }
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 16, 32, 1);
      g.fillRect(0, 0, 1, 32);
      g.fillRect(16, 0, 1, 32);
      speckle(g, r, 32, 32, 220, 0.25);
      speckle(g, r, 32, 32, 40, 0.12, false);
      stain(g, r, 32, 32, 2, '20,15,5');
    }),

  /** Drop-ceiling tiles. */
  ceilingTiles: (base = '#6a6860') =>
    make(`ctile${base}`, 32, 32, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 32);
      speckle(g, r, 32, 32, 260, 0.3);
      g.fillStyle = '#3a3a36';
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 0, 1, 32);
      stain(g, r, 32, 32, 1, '60,45,10');
    }),

  /** Scratched sheet metal / painted steel. */
  metal: (base = '#5a5c5e') =>
    make(`metal${base}`, 16, 16, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 16);
      for (let i = 0; i < 14; i++) {
        g.fillStyle = `rgba(255,255,255,${r() * 0.08})`;
        g.fillRect(Math.floor(r() * 16), Math.floor(r() * 16), 1 + Math.floor(r() * 5), 1);
      }
      speckle(g, r, 16, 16, 40, 0.25);
    }),

  /** Beige CRT / equipment plastic. */
  plastic: (base = '#8a8676') =>
    make(`plastic${base}`, 16, 16, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 16);
      speckle(g, r, 16, 16, 30, 0.15);
      g.fillStyle = 'rgba(0,0,0,0.15)';
      g.fillRect(0, 15, 16, 1);
    }),

  /** Desk laminate (fake wood). */
  laminate: (base = '#5e4a36') =>
    make(`laminate${base}`, 32, 16, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 32, 16);
      for (let i = 0; i < 18; i++) {
        g.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.1})`;
        g.fillRect(0, Math.floor(r() * 16), 32, 1);
      }
      stain(g, r, 32, 16, 2, '20,10,0');
    }),

  /** Typed form with lines of text. */
  paper: (seed = 0) =>
    make(`paper${seed}`, 16, 20, (g, r) => {
      g.fillStyle = '#c8c4b0';
      g.fillRect(0, 0, 16, 20);
      g.fillStyle = 'rgba(30,30,40,0.55)';
      g.fillRect(2, 2, 8, 1);
      for (let y = 5; y < 18; y += 2) g.fillRect(2, y, 6 + Math.floor(r() * 7), 1);
      stain(g, r, 16, 20, 1, '90,70,30');
    }, false),

  /** Cork board. */
  cork: () =>
    make('cork', 16, 16, (g, r) => {
      g.fillStyle = '#7a5a36';
      g.fillRect(0, 0, 16, 16);
      speckle(g, r, 16, 16, 90, 0.35);
      speckle(g, r, 16, 16, 30, 0.2, false);
    }),

  /** Analogue wall-clock face (hands are geometry). */
  clockFace: () =>
    make('clockFace', 32, 32, (g) => {
      g.fillStyle = 'rgba(0,0,0,0)';
      g.clearRect(0, 0, 32, 32);
      g.fillStyle = '#d8d4c4';
      g.beginPath();
      g.arc(16, 16, 15, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1a1a1a';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const len = i % 3 === 0 ? 3 : 1.5;
        for (let k = 0; k < len; k++) g.fillRect(Math.round(16 + Math.sin(a) * (13 - k)), Math.round(16 - Math.cos(a) * (13 - k)), 1, 1);
      }
      g.strokeStyle = '#2a2a2a';
      g.beginPath();
      g.arc(16, 16, 15, 0, Math.PI * 2);
      g.stroke();
    }, false),

  /** Grey TV static; animate by offsetting UVs per frame. */
  tvStatic: () =>
    make('tvStatic', 64, 64, (g, r) => {
      const img = g.createImageData(64, 64);
      for (let i = 0; i < 64 * 64; i++) {
        const v = Math.floor(r() * 255);
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
        img.data[i * 4 + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }),

  /** CRT scanline / shadow-mask overlay (tiled). */
  scanlines: () =>
    make('scanlines', 4, 4, (g) => {
      g.clearRect(0, 0, 4, 4);
      g.fillStyle = 'rgba(255,255,255,1)';
      g.fillRect(0, 0, 4, 2);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(0, 2, 4, 2);
    }),
};

/** Load a hand-made texture with PS1 sampling settings. */
export function loadPixelTexture(url: string) {
  const t = new THREE.TextureLoader().load(url);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const osdCache = new Map<string, THREE.Texture>();
/**
 * Surveillance on-screen display (camera name, timestamp, REC dot) as a small
 * transparent texture. Cached per distinct text, so a ticking clock creates
 * only one texture per second of footage.
 */
export function osdTexture(lines: string[], rec: boolean, w = 128, h = 96) {
  const key = `${lines.join('|')}${rec}${w}x${h}`;
  const hit = osdCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.font = 'bold 9px monospace';
  g.textBaseline = 'top';
  lines.forEach((l, i) => {
    const y = i === 0 ? 4 : h - 13 * (lines.length - i);
    g.fillStyle = 'rgba(0,0,0,0.8)';
    g.fillText(l, 5, y + 1);
    g.fillStyle = '#e8e8e0';
    g.fillText(l, 4, y);
  });
  if (rec) {
    g.fillStyle = '#e02020';
    g.beginPath();
    g.arc(w - 26, 9, 3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e8e8e0';
    g.fillText('REC', w - 20, 4);
  }
  const t = finish(c, false);
  osdCache.set(key, t);
  return t;
}
