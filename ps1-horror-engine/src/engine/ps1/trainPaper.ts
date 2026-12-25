import * as THREE from 'three';
import {TRAIN_PHOTOS} from './trainPhotos';

/**
 * 008: the newspaper on the cab desk and the protagonist's phone screens. Drawn on canvases at
 * a resolution that stays readable in close-up (nearest filtering keeps the PS1 look). The
 * portraits are engine renders baked into trainPhotos.ts, so the victims in the paper are the
 * passengers on the train, and the phone wallpaper is a real "photo" of the father and daughter.
 * All names, places and publications are fictional.
 */

const cache = new Map<string, THREE.Texture>();
const tex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  t.needsUpdate = true;
  cache.set(key, t);
  return t;
};

/** Draw a baked photo (or a grey placeholder) into a rectangle, optionally desaturated like newsprint. */
export const drawPhoto = (g: CanvasRenderingContext2D, name: string, x: number, y: number, w: number, h: number, mono = false) => {
  const p = TRAIN_PHOTOS[name];
  if (!p) {
    g.fillStyle = '#6a6a66';
    g.fillRect(x, y, w, h);
    return;
  }
  const c = document.createElement('canvas');
  c.width = p.w;
  c.height = p.h;
  const cg = c.getContext('2d')!;
  const img = cg.createImageData(p.w, p.h);
  const bytes = atob(p.rgb);
  for (let i = 0, j = 0; i < p.w * p.h; i++, j += 3) {
    let r = bytes.charCodeAt(j), gg = bytes.charCodeAt(j + 1), b = bytes.charCodeAt(j + 2);
    if (mono) {
      const l = Math.min(255, (0.3 * r + 0.59 * gg + 0.11 * b) * 1.15 + 10);
      r = gg = b = l;
    }
    img.data[i * 4] = r;
    img.data[i * 4 + 1] = gg;
    img.data[i * 4 + 2] = b;
    img.data[i * 4 + 3] = 255;
  }
  cg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(c, x, y, w, h);
  g.imageSmoothingEnabled = false;
};

export const VICTIMS: {photo: string; name: string}[] = [
  {photo: 'elder', name: 'Arthur P. Voss, 81'},
  {photo: 'nurse', name: 'Margaret Ellis, 44'},
  {photo: 'suit', name: 'David Okafor, 39'},
  {photo: 'man', name: 'Daniel Hart, 36'},
  {photo: 'widow', name: 'Ruth Caldwell, 67'},
  {photo: 'worker', name: 'Tomas Rivera, 52'},
  {photo: 'teen', name: 'Kyle Benton, 19'},
  {photo: 'student', name: 'Emma Lindqvist, 22'},
];

const body = [
  'Nine people were killed when the overnight Line 3',
  'service left the rails inside the Greyfield tunnel',
  'shortly after 3 a.m. on Saturday. Emergency crews',
  'worked through the night to reach the front car.',
  'Transit officials said the train, number 317, was',
  'running on time and had passed its last inspection.',
  '"There was nothing we could do," one firefighter',
  'said. The line will remain closed while the cause',
  'is investigated. A memorial service is planned at',
  'Greyfield Chapel for the families of the victims.',
];

/** Front page (384 x 528). The protagonist is fourth in the row of portraits. */
export const newspaperTexture = () =>
  tex('tr-paper', 384, 528, (g) => {
    const W = 384, H = 528;
    g.fillStyle = '#d6d0bc';
    g.fillRect(0, 0, W, H);
    // Yellowed edges, fold line.
    const gr = g.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 320);
    gr.addColorStop(0, 'rgba(120,100,50,0)');
    gr.addColorStop(1, 'rgba(120,100,50,0.25)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(0,0,0,0.08)';
    g.fillRect(0, H / 2, W, 2);
    g.fillStyle = '#141414';
    g.textAlign = 'center';
    g.font = 'bold 34px "Liberation Serif"';
    g.fillText('The Metro Courier', W / 2, 40);
    g.fillRect(12, 50, W - 24, 2);
    g.font = '11px "Liberation Serif"';
    g.fillText('TUESDAY, OCTOBER 21          LATE EDITION          75¢', W / 2, 64);
    g.fillRect(12, 70, W - 24, 1);
    g.font = 'bold 40px "Liberation Serif"';
    g.fillText('TUNNEL CRASH', W / 2, 110);
    g.fillText('KILLS NINE', W / 2, 150);
    g.font = 'italic 15px "Liberation Serif"';
    g.fillText('Overnight Line 3 train derails near Greyfield at 3:17 a.m.', W / 2, 174);
    g.font = 'bold 12px "Liberation Sans"';
    g.fillText('THE VICTIMS', W / 2, 196);
    // Portrait grid: 4 x 2.
    const pw = 78, ph = 92, gx = 14, x0 = (W - (pw * 4 + gx * 3)) / 2, y0 = 204;
    VICTIMS.forEach((v, i) => {
      const x = x0 + (i % 4) * (pw + gx), y = y0 + Math.floor(i / 4) * (ph + 30);
      g.fillStyle = '#141414';
      g.fillRect(x - 1, y - 1, pw + 2, ph + 2);
      drawPhoto(g, v.photo, x, y, pw, ph, true);
      g.fillStyle = '#141414';
      g.font = '10px "Liberation Sans"';
      g.fillText(v.name, x + pw / 2, y + ph + 13);
    });
    g.textAlign = 'left';
    g.font = '10px "Liberation Serif"';
    const ty = y0 + 2 * (ph + 30) + 8;
    body.forEach((l, i) => g.fillText(l, 16, ty + i * 12));
    // Newsprint grain.
    let sd = 4242;
    const rnd = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(0,0,0,${rnd() * 0.06})`;
      g.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * H), 1, 1);
    }
  });

// ---------------------------------------------------------------- phone screens (144 x 304, portrait)

const PW = 144, PH = 304;
const statusBar = (g: CanvasRenderingContext2D, signal: boolean, time = '3:17') => {
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(0, 0, PW, 16);
  g.fillStyle = '#e8e8e8';
  g.font = '600 10px "Inter"';
  g.textAlign = 'left';
  g.fillText(signal ? '●●●●' : 'No Service', 6, 12);
  g.textAlign = 'right';
  g.fillText(`${time}   ▮ 23%`, PW - 6, 12);
  g.textAlign = 'left';
};

/** In-call screen: wife's name, timer. */
export const callScreen = (seconds: number) =>
  tex(`ph-call${seconds}`, PW, PH, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, PH);
    gr.addColorStop(0, '#2a3440');
    gr.addColorStop(1, '#101418');
    g.fillStyle = gr;
    g.fillRect(0, 0, PW, PH);
    statusBar(g, true);
    g.fillStyle = '#5a6a7a';
    g.beginPath();
    g.arc(PW / 2, 80, 30, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e8e8e8';
    g.textAlign = 'center';
    g.font = '600 22px "Inter"';
    g.fillText('C', PW / 2, 88);
    g.font = '600 18px "Inter"';
    g.fillText('Claire', PW / 2, 140);
    g.font = '12px "Inter"';
    const mm = String(Math.floor(seconds / 60)).padStart(2, '0'), ss = String(seconds % 60).padStart(2, '0');
    g.fillText(`${mm}:${ss}`, PW / 2, 160);
    g.fillStyle = '#c83030';
    g.beginPath();
    g.arc(PW / 2, 262, 20, 0, Math.PI * 2);
    g.fill();
  });

export const callEndedScreen = () =>
  tex('ph-ended', PW, PH, (g) => {
    g.fillStyle = '#101418';
    g.fillRect(0, 0, PW, PH);
    statusBar(g, false);
    g.fillStyle = '#c8c8c8';
    g.textAlign = 'center';
    g.font = '600 18px "Inter"';
    g.fillText('Claire', PW / 2, 140);
    g.fillStyle = '#c84040';
    g.font = '13px "Inter"';
    g.fillText('Call Failed', PW / 2, 162);
  });

/** Lock screen: the photo of him and his daughter, the time, No Service. */
export const lockScreen = () =>
  tex('ph-lock', PW, PH, (g) => {
    drawPhoto(g, 'wallpaper', 0, 0, PW, PH);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, 0, PW, PH);
    statusBar(g, false);
    g.fillStyle = '#f0f0f0';
    g.textAlign = 'center';
    g.font = '300 44px "Inter"';
    g.fillText('3:17', PW / 2, 78);
    g.font = '11px "Inter"';
    g.fillText('Saturday, October 18', PW / 2, 96);
  });

/** Text message from his wife. `shown` 0..1 slides the bubble in. */
export const messageScreen = (shown: boolean) =>
  tex(`ph-msg${shown}`, PW, PH, (g) => {
    g.fillStyle = '#0c0e10';
    g.fillRect(0, 0, PW, PH);
    statusBar(g, false);
    g.fillStyle = '#1c2026';
    g.fillRect(0, 16, PW, 34);
    g.fillStyle = '#e8e8e8';
    g.textAlign = 'center';
    g.font = '600 13px "Inter"';
    g.fillText('Claire', PW / 2, 38);
    g.textAlign = 'left';
    if (!shown) return;
    g.fillStyle = '#8a8a8a';
    g.font = '9px "Inter"';
    g.textAlign = 'center';
    g.fillText('Today 3:17 AM', PW / 2, 120);
    g.textAlign = 'left';
    const bx = 8, by = 128, bw = 118, bh = 64;
    g.fillStyle = '#2e333a';
    g.beginPath();
    g.roundRect(bx, by, bw, bh, 10);
    g.fill();
    g.fillStyle = '#f2f2f2';
    g.font = '600 13px "Inter"';
    ['Our daughter', 'passed away', 'this morning.'].forEach((l, i) => g.fillText(l, bx + 10, by + 20 + i * 17));
  });
