import * as THREE from 'three';
import {makeTexture, texSpeckle, texStain} from './textures';

/**
 * Procedural textures for 008 The Last Train (subway carriage, driver's cab, tunnel, station).
 * All canvas-drawn and cached like the rest of the engine. Text uses system fonts that the
 * render browser has (Liberation / DejaVu / Inter), so nothing loads asynchronously.
 * Every brand and place name here is fictional.
 */

const nearest = (t: THREE.Texture) => t;

/** Worn moquette: muted blue-grey with a small geometric repeat, shiny wear in the middle, stains. */
export const moquette = (base = '#2c3846', a = '#4a6470', b = '#5a2e34') =>
  makeTexture(`tr-moq${base}${a}${b}`, 32, 32, (g, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 8)
      for (let x = 0; x < 32; x += 8) {
        g.fillStyle = (x + y) % 16 === 0 ? a : b;
        g.fillRect(x + 2, y + 2, 2, 2);
        g.fillRect(x + 5, y + 5, 1, 1);
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(x + 4, y, 1, 8);
      }
    // Polished, flattened pile where people sit.
    const gr = g.createRadialGradient(16, 18, 2, 16, 18, 15);
    gr.addColorStop(0, 'rgba(200,210,210,0.14)');
    gr.addColorStop(1, 'rgba(200,210,210,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
    texStain(g, r, 32, 32, 2, '30,24,14');
    texSpeckle(g, r, 32, 32, 90, 0.3);
  });

export const rubberFloor = () =>
  makeTexture('tr-floor', 32, 32, (g, r) => {
    g.fillStyle = '#3a3d3b';
    g.fillRect(0, 0, 32, 32);
    for (let y = 2; y < 32; y += 4)
      for (let x = (y / 4) % 2 ? 0 : 2; x < 32; x += 4) {
        g.fillStyle = 'rgba(255,255,255,0.07)';
        g.fillRect(x, y, 2, 1);
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(x, y + 1, 2, 1);
      }
    texStain(g, r, 32, 32, 4, '20,18,12');
    // Scuffs and grit.
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.2})`;
      g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 2 + Math.floor(r() * 5), 1);
    }
    texSpeckle(g, r, 32, 32, 120, 0.35);
  });

/** Scratched off-white laminate wall panel with grime that collects low down. */
export const laminate = (base = '#9ea294') =>
  makeTexture(`tr-lam${base}`, 32, 64, (g, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 32, 64);
    const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(40,40,30,0)');
    gr.addColorStop(1, 'rgba(40,36,24,0.35)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 64);
    for (let i = 0; i < 18; i++) {
      g.fillStyle = `rgba(255,255,255,${0.08 + r() * 0.1})`;
      const x = Math.floor(r() * 32), y = Math.floor(r() * 64), l = 3 + Math.floor(r() * 9);
      for (let k = 0; k < l; k++) g.fillRect(x + k, y + Math.floor(k * (r() - 0.5)), 1, 1);
    }
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(0, 0, 32, 1);
    g.fillRect(0, 0, 1, 64);
    texStain(g, r, 32, 64, 3, '50,40,20');
    texSpeckle(g, r, 32, 64, 140, 0.25);
  });

/** Brushed stainless steel, scratched and fingerprinted. */
export const steel = (base = '#8c9290') =>
  makeTexture(`tr-steel${base}`, 16, 64, (g, r) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 16, 64);
    for (let y = 0; y < 64; y++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.12})`;
      g.fillRect(0, y, 16, 1);
    }
    for (let i = 0; i < 10; i++) {
      g.fillStyle = `rgba(30,30,20,${0.15 + r() * 0.2})`;
      g.fillRect(Math.floor(r() * 16), Math.floor(r() * 64), 1 + Math.floor(r() * 3), 2 + Math.floor(r() * 4));
    }
  });

export const ceiling = () =>
  makeTexture('tr-ceil', 32, 32, (g, r) => {
    g.fillStyle = '#9a9e92';
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(0, 0, 32, 1);
    for (let x = 6; x < 26; x += 3) g.fillRect(x, 12, 2, 8);
    texStain(g, r, 32, 32, 2, '60,50,20');
    texSpeckle(g, r, 32, 32, 60, 0.2);
  });

/** Window grime as alpha: streaks, a rubbed band at shoulder height, dirty corners. */
export const dirtyGlass = () =>
  makeTexture('tr-glass', 64, 32, (g, r) => {
    g.clearRect(0, 0, 64, 32);
    g.fillStyle = 'rgba(120,130,120,0.18)';
    g.fillRect(0, 0, 64, 32);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(150,160,140,${0.08 + r() * 0.2})`;
      const x = Math.floor(r() * 64), y = Math.floor(r() * 10);
      g.fillRect(x, y, 1, 6 + Math.floor(r() * 22));
    }
    const gr = g.createLinearGradient(0, 0, 0, 32);
    gr.addColorStop(0, 'rgba(90,90,70,0.35)');
    gr.addColorStop(0.15, 'rgba(90,90,70,0)');
    gr.addColorStop(0.85, 'rgba(90,90,70,0)');
    gr.addColorStop(1, 'rgba(70,70,50,0.45)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 32);
    // A greasy smear where heads rest.
    g.fillStyle = 'rgba(170,170,150,0.16)';
    g.fillRect(8, 14, 14, 5);
    g.fillRect(40, 13, 12, 6);
  });

/** Sliding door leaf: steel with a yellow edge strip and a warning sticker. */
export const doorLeaf = () =>
  makeTexture('tr-door', 32, 64, (g, r) => {
    g.fillStyle = '#7a807c';
    g.fillRect(0, 0, 32, 64);
    for (let y = 0; y < 64; y++) {
      g.fillStyle = `rgba(255,255,255,${r() * 0.06})`;
      g.fillRect(0, y, 32, 1);
    }
    g.fillStyle = '#a8923a';
    g.fillRect(29, 0, 3, 64);
    g.fillStyle = '#c8c0a0';
    g.fillRect(8, 40, 14, 5);
    g.fillStyle = '#8a2a20';
    g.fillRect(9, 41, 3, 3);
    g.fillStyle = 'rgba(30,30,30,0.6)';
    g.fillRect(13, 42, 8, 1);
    texStain(g, r, 32, 64, 2, '40,36,20');
  });

/** Concrete tunnel lining with soot streaks running down; scrolls past the windows. */
export const tunnelWall = () =>
  makeTexture('tr-tunnel', 64, 64, (g, r) => {
    g.fillStyle = '#2a2a28';
    g.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 16) {
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(x, 0, 1, 64);
    }
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(0,0,0,${0.1 + r() * 0.3})`;
      g.fillRect(Math.floor(r() * 64), Math.floor(r() * 30), 1 + Math.floor(r() * 2), 10 + Math.floor(r() * 34));
    }
    texStain(g, r, 64, 64, 4, '10,10,8');
    texSpeckle(g, r, 64, 64, 200, 0.4);
    texSpeckle(g, r, 64, 64, 60, 0.12, false);
  });

/** Old ceramic station tiles, crazed and stained. */
export const stationTiles = () =>
  makeTexture('tr-tiles', 32, 32, (g, r) => {
    g.fillStyle = '#7e8a80';
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = 'rgba(20,24,20,0.55)';
    for (let i = 0; i < 32; i += 8) {
      g.fillRect(i, 0, 1, 32);
      g.fillRect(0, i, 32, 1);
    }
    texStain(g, r, 32, 32, 4, '50,46,24');
    texSpeckle(g, r, 32, 32, 80, 0.25);
  });

export const ballast = () =>
  makeTexture('tr-ballast', 32, 32, (g, r) => {
    g.fillStyle = '#1e1d1a';
    g.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 260; i++) {
      const v = 30 + Math.floor(r() * 50);
      g.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
      g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 1 + Math.floor(r() * 2), 1);
    }
  });

// ---------------------------------------------------------------- printed things (ads, map, clock)

const canvasTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) =>
  makeTexture(key, w, h, (g) => draw(g), false);

const grainy = (g: CanvasRenderingContext2D, w: number, h: number, seed: number, a = 0.12) => {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < (w * h) / 6; i++) {
    g.fillStyle = `rgba(0,0,0,${r() * a})`;
    g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1);
  }
  // Water stain and a torn corner.
  g.fillStyle = 'rgba(60,50,20,0.12)';
  g.beginPath();
  g.arc(w * (0.2 + r() * 0.6), h * (0.3 + r() * 0.4), h * 0.4, 0, Math.PI * 2);
  g.fill();
};

/** Carriage advertisements (fictional). index picks the design. */
export const adCard = (i: number) =>
  canvasTex(`tr-ad${i}`, 192, 64, (g) => {
    const W = 192, H = 64;
    const designs = [
      () => {
        g.fillStyle = '#1e2a3a';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#c8c0a0';
        g.font = 'bold 22px "Liberation Serif"';
        g.fillText('SLEEP DEEPER.', 10, 28);
        g.font = '12px "Liberation Sans"';
        g.fillText('Nocturne mattresses. Rest, at last.', 10, 46);
        g.fillStyle = '#6a7a9a';
        g.fillRect(150, 10, 32, 44);
      },
      () => {
        g.fillStyle = '#d8d0b8';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#2a2a2a';
        g.font = 'bold 18px "Liberation Sans"';
        g.fillText('MISS SOMEONE?', 10, 24);
        g.font = '12px "Liberation Sans"';
        g.fillText('Call them tonight.  Linea Mobile', 10, 44);
        g.fillStyle = '#3a6a8a';
        g.fillRect(156, 8, 26, 48);
      },
      () => {
        g.fillStyle = '#5a2a24';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#e8d8b0';
        g.font = 'bold 20px "Liberation Serif"';
        g.fillText('Hale & Sons Dental', 10, 26);
        g.font = '12px "Liberation Sans"';
        g.fillText('Smile like you mean it.  Est. 1961', 10, 46);
      },
      () => {
        g.fillStyle = '#2a3a2a';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#c8d8a8';
        g.font = 'bold 16px "Liberation Sans"';
        g.fillText('MIND THE GAP', 10, 22);
        g.font = '12px "Liberation Sans"';
        g.fillText('Stand behind the yellow line.', 10, 40);
        g.fillText('Metro Transit Authority', 10, 56);
      },
      () => {
        g.fillStyle = '#e0d8c8';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#8a1e1e';
        g.font = 'bold 20px "Liberation Sans"';
        g.fillText('HOME BY 6?', 10, 26);
        g.fillStyle = '#2a2a2a';
        g.font = '12px "Liberation Sans"';
        g.fillText('Weekday express, every 4 minutes.', 10, 46);
      },
    ];
    designs[i % designs.length]();
    grainy(g, W, H, 7 + i * 13);
  });

/** Funeral notices that replace the ads as the ride goes on (same size as an ad card). */
export const funeralCard = (i: number) =>
  canvasTex(`tr-fun${i}`, 192, 64, (g) => {
    const W = 192, H = 64;
    g.fillStyle = '#d4ccb8';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = 2;
    g.strokeRect(4, 4, W - 8, H - 8);
    g.fillStyle = '#1a1a1a';
    g.font = 'italic 12px "Liberation Serif"';
    g.textAlign = 'center';
    g.fillText('In loving memory', W / 2, 20);
    const names = ['ARTHUR P. VOSS', 'MARGARET ELLIS', 'D. OKAFOR', 'THE PASSENGERS OF TRAIN 317', 'RUTH CALDWELL'];
    g.font = 'bold 15px "Liberation Serif"';
    g.fillText(names[i % names.length], W / 2, 38);
    g.font = '11px "Liberation Serif"';
    g.fillText('Services at Greyfield Chapel', W / 2, 54);
    g.textAlign = 'left';
    grainy(g, W, H, 31 + i * 7, 0.1);
  });

/** LED clock over the end door. It never changes. */
export const ledClock = (text = '03:17') =>
  canvasTex(`tr-clock${text}`, 64, 20, (g) => {
    g.fillStyle = '#080606';
    g.fillRect(0, 0, 64, 20);
    g.fillStyle = '#3a0a08';
    for (let x = 1; x < 64; x += 2) for (let y = 1; y < 20; y += 2) g.fillRect(x, y, 1, 1);
    g.fillStyle = '#ff4a30';
    g.font = 'bold 17px "DejaVu Sans Mono"';
    g.textAlign = 'center';
    g.fillText(text, 32, 16);
  });

/** Line map strip over the windows: station dots on a single line (fictional names). */
export const routeMap = () =>
  canvasTex('tr-route', 256, 40, (g) => {
    const W = 256, H = 40;
    g.fillStyle = '#d8d4c4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#7a1e2a';
    g.fillRect(10, 18, W - 20, 4);
    const st = ['Ash St', 'Holloway', 'St Agnes', 'Mercy Gen.', 'Greyfield', 'Lowmoor', 'TERMINUS'];
    g.font = '8px "Liberation Sans"';
    st.forEach((s, i) => {
      const x = 14 + (i * (W - 28)) / (st.length - 1);
      g.fillStyle = i === st.length - 1 ? '#1a1a1a' : '#ffffff';
      g.beginPath();
      g.arc(x, 20, 4, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#7a1e2a';
      g.stroke();
      g.fillStyle = '#1a1a1a';
      g.save();
      g.translate(x - 2, 14);
      g.rotate(-0.6);
      g.fillText(s, 0, 0);
      g.restore();
    });
    g.font = 'bold 8px "Liberation Sans"';
    g.fillText('LINE 3  ·  ALL STATIONS', 12, 36);
    grainy(g, W, H, 99, 0.08);
  });

/** Notice by the end door. */
export const doorNotice = () =>
  canvasTex('tr-notice', 64, 48, (g) => {
    g.fillStyle = '#c8c0a4';
    g.fillRect(0, 0, 64, 48);
    g.fillStyle = '#8a2a20';
    g.fillRect(0, 0, 64, 10);
    g.fillStyle = '#e8e0c8';
    g.font = 'bold 8px "Liberation Sans"';
    g.fillText('EMERGENCY', 6, 8);
    g.fillStyle = '#1a1a1a';
    g.font = '7px "Liberation Sans"';
    ['Do not pass between', 'carriages while the', 'train is in motion.', 'Remain seated.'].forEach((l, i) => g.fillText(l, 4, 20 + i * 8));
    grainy(g, 64, 48, 5, 0.1);
  });

/** Cab dials and the driverless control screen. */
export const gauge = (label: string) =>
  canvasTex(`tr-gauge${label}`, 32, 32, (g) => {
    g.fillStyle = '#0a0c0a';
    g.fillRect(0, 0, 32, 32);
    g.strokeStyle = '#9ad88a';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(16, 18, 12, Math.PI * 0.8, Math.PI * 2.2);
    g.stroke();
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI * 0.8 + (k / 8) * Math.PI * 1.4;
      g.fillStyle = '#9ad88a';
      g.fillRect(16 + Math.cos(a) * 10, 18 + Math.sin(a) * 10, 1, 1);
    }
    g.font = '6px "DejaVu Sans Mono"';
    g.fillStyle = '#6a9a5a';
    g.textAlign = 'center';
    g.fillText(label, 16, 30);
  });

export const cabScreen = (line2 = 'NO DRIVER') =>
  canvasTex(`tr-cabscr${line2}`, 96, 48, (g) => {
    g.fillStyle = '#041008';
    g.fillRect(0, 0, 96, 48);
    g.fillStyle = '#7af07a';
    g.font = 'bold 11px "DejaVu Sans Mono"';
    g.fillText('MODE: AUTO', 6, 14);
    g.font = '9px "DejaVu Sans Mono"';
    g.fillText(line2, 6, 28);
    g.fillText('DEST: TERMINUS', 6, 40);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (let y = 0; y < 48; y += 2) g.fillRect(0, y, 96, 1);
  });

/** Platform sign with the name painted out. */
export const blankSign = () =>
  canvasTex('tr-sign', 128, 32, (g) => {
    g.fillStyle = '#1a2a4a';
    g.fillRect(0, 0, 128, 32);
    g.fillStyle = '#d8d4c8';
    g.fillRect(3, 3, 122, 26);
    g.fillStyle = '#2a2a2a';
    g.fillRect(14, 10, 100, 12);
    grainy(g, 128, 32, 77, 0.2);
  });

void nearest;
