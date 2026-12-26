import * as THREE from 'three';
import {makeTexture, texSpeckle, texStain} from '../../engine/ps1/textures';

/**
 * 009 THE LAST CITY: procedural textures (canvas, cached by key, nearest-filtered).
 * All text is fictional; the government seal is an original emblem.
 */

const mono = (px: number, bold = false) => `${bold ? 'bold ' : ''}${px}px "DejaVu Sans Mono", "Liberation Mono", monospace`;

/** The government seal: a ring, a stylised wall with a single gate, six bars above (District 6). */
export const drawSeal = (g: CanvasRenderingContext2D, cx: number, cy: number, r: number, col: string) => {
  g.save();
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = Math.max(1, r * 0.08);
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
  g.stroke();
  // Wall with a gate
  const w = r * 1.0, h = r * 0.36;
  g.fillRect(cx - w / 2, cy, w, h);
  g.clearRect(cx - r * 0.1, cy + h * 0.35, r * 0.2, h * 0.65);
  for (let i = 0; i < 5; i++) g.fillRect(cx - w / 2 + (i * w) / 4.4, cy - r * 0.08, r * 0.1, r * 0.08);
  // Six bars
  for (let i = 0; i < 6; i++) g.fillRect(cx - r * 0.42 + i * r * 0.16, cy - r * 0.48, r * 0.08, r * 0.3);
  g.restore();
};

export const cityTex = {
  /** Brutalist facade: board-marked concrete, floor slabs, recessed dark window bays. */
  facade: (tone: number, floors: number, bays: number) =>
    makeTexture(`lc-facade${tone.toFixed(2)}-${floors}-${bays}`, Math.max(8, bays * 8), Math.max(8, floors * 8), (g, r) => {
      const W = Math.max(8, bays * 8), H = Math.max(8, floors * 8);
      const v = 78 + Math.floor(tone * 26);
      g.fillStyle = `rgb(${v},${v - 1},${v - 5})`;
      g.fillRect(0, 0, W, H);
      texStain(g, r, W, H, Math.ceil(bays * floors * 0.08) + 3, '20,20,18');
      for (let f = 0; f < floors; f++) {
        g.fillStyle = 'rgba(30,30,28,0.35)';
        g.fillRect(0, f * 8 + 7, W, 1);
        for (let b = 0; b < bays; b++) {
          g.fillStyle = 'rgb(28,30,32)';
          g.fillRect(b * 8 + 2, f * 8 + 2, 4, 4);
          g.fillStyle = 'rgba(160,160,150,0.25)';
          g.fillRect(b * 8 + 2, f * 8 + 6, 4, 1);
        }
      }
      // Rain streaks under the window bays
      g.fillStyle = 'rgba(20,20,18,0.18)';
      for (let i = 0; i < W * 0.6; i++) g.fillRect(Math.floor(r() * W), Math.floor(r() * H), 1, 3 + Math.floor(r() * 6));
      texSpeckle(g, r, W, H, W * H * 0.05, 0.08);
    }),
  /** Window glow sheet: lit windows (warm, varied) on transparent, aligned with facade bays. */
  windows: (seed: number, floors: number, bays: number) =>
    makeTexture(`lc-win${seed}-${floors}-${bays}`, Math.max(8, bays * 8), Math.max(8, floors * 8), (g, r) => {
      const W = Math.max(8, bays * 8), H = Math.max(8, floors * 8);
      g.clearRect(0, 0, W, H);
      for (let f = 1; f < floors; f++) {
        for (let b = 0; b < bays; b++) {
          if (r() < 0.32) continue;
          const k = 0.55 + r() * 0.45;
          const warm = r() < 0.8;
          g.fillStyle = warm ? `rgba(${Math.floor(255 * k)},${Math.floor(214 * k)},${Math.floor(150 * k)},1)` : `rgba(${Math.floor(190 * k)},${Math.floor(210 * k)},${Math.floor(200 * k)},1)`;
          g.fillRect(b * 8 + 2, f * 8 + 2, 4, 4);
          if (r() < 0.3) {
            g.fillStyle = 'rgba(0,0,0,0.6)';
            g.fillRect(b * 8 + 2 + Math.floor(r() * 3), f * 8 + 3, 1, 3);
          }
        }
      }
    }, false),
  wallConcrete: () =>
    makeTexture('lc-wall', 64, 64, (g, r) => {
      g.fillStyle = '#5e5d58';
      g.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 16) {
        g.fillStyle = 'rgba(30,30,28,0.35)';
        g.fillRect(0, y, 64, 1);
      }
      for (let x = 0; x < 64; x += 32) g.fillRect(x, 0, 1, 64);
      texStain(g, r, 64, 64, 9, '22,22,20');
      g.fillStyle = 'rgba(20,20,18,0.2)';
      for (let i = 0; i < 40; i++) g.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), 1, 4 + Math.floor(r() * 10));
      texSpeckle(g, r, 64, 64, 500, 0.1);
    }),
  darkConcrete: () =>
    makeTexture('lc-darkconc', 32, 32, (g, r) => {
      g.fillStyle = '#3c3c38';
      g.fillRect(0, 0, 32, 32);
      texStain(g, r, 32, 32, 6, '12,12,10');
      texSpeckle(g, r, 32, 32, 200, 0.12);
    }),
  towerCab: () =>
    makeTexture('lc-cab', 32, 16, (g) => {
      g.fillStyle = '#4a4a44';
      g.fillRect(0, 0, 32, 16);
      g.fillStyle = '#181a1c';
      for (let x = 2; x < 32; x += 8) g.fillRect(x, 4, 6, 7);
    }),
  fieldGround: () =>
    makeTexture('lc-field', 32, 32, (g, r) => {
      g.fillStyle = '#44443a';
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 160; i++) {
        const v = 46 + Math.floor(r() * 30);
        g.fillStyle = `rgb(${v},${v + 2},${v - 6})`;
        g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 1, 1 + Math.floor(r() * 2));
      }
    }),
  track: () =>
    makeTexture('lc-track', 16, 32, (g, r) => {
      g.fillStyle = '#3a3630';
      g.fillRect(0, 0, 16, 32);
      g.fillStyle = '#2a2722';
      g.fillRect(3, 0, 3, 32);
      g.fillRect(10, 0, 3, 32);
      texSpeckle(g, r, 16, 32, 80, 0.2);
    }),
  skyGlow: () =>
    makeTexture('lc-skyglow', 4, 64, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, 'rgb(6,8,11)');
      gr.addColorStop(0.55, 'rgb(16,20,26)');
      gr.addColorStop(0.85, 'rgb(30,36,42)');
      gr.addColorStop(1, 'rgb(36,40,44)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 4, 64);
    }, false),
  sign: (lines: string[], bg = '#c8c2a8', fg = '#141412', w = 128, h = 40) =>
    makeTexture(`lc-sign${lines.join('/')}${bg}${fg}${w}x${h}`, w, h, (g) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const px = Math.floor((h * 0.8) / lines.length);
      g.font = mono(px, true);
      lines.forEach((l, i) => g.fillText(l, w / 2, ((i + 0.5) * h) / lines.length + 1, w - 6));
    }, false),
  darkScreen: () =>
    makeTexture('lc-darkscreen', 8, 8, (g) => {
      g.fillStyle = '#0a0c0c';
      g.fillRect(0, 0, 8, 8);
    }, false),
  /** The public information display: MANDATORY BLACKOUT / 00:00 / penalty. */
  blackoutBoard: (clock: string) =>
    makeTexture(`lc-board-${clock}`, 192, 108, (g) => {
      const mid = clock === '00:00';
      g.fillStyle = mid ? '#1a0806' : '#0c0f0c';
      g.fillRect(0, 0, 192, 108);
      g.fillStyle = '#d8d2b8';
      g.fillRect(0, 0, 192, 16);
      g.fillStyle = '#121210';
      g.font = mono(11, true);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('DISTRICT 6 — PUBLIC NOTICE', 96, 8.5);
      g.fillStyle = mid ? '#f0c060' : '#e8e0c0';
      g.font = mono(15, true);
      g.fillText('MANDATORY BLACKOUT', 96, 30);
      g.font = mono(30, true);
      g.fillStyle = mid ? '#ffcc70' : '#f0e8c8';
      g.fillText('00:00', 96, 58);
      g.font = mono(9, true);
      g.fillStyle = '#d8b070';
      g.fillText('FAILURE TO COMPLY IS', 96, 80);
      g.fillText('PUNISHABLE BY DEATH', 96, 91);
      g.fillStyle = '#8a8670';
      g.font = mono(8);
      g.textAlign = 'right';
      g.fillText(`NOW ${clock}`, 186, 102);
      g.textAlign = 'left';
      drawSeal(g, 12, 100, 6, '#8a8670');
    }, false),
  relocationBoard: (page: number) =>
    makeTexture(`lc-reloc${page}`, 192, 108, (g, r) => {
      g.fillStyle = '#0c0f0c';
      g.fillRect(0, 0, 192, 108);
      g.fillStyle = '#d8d2b8';
      g.fillRect(0, 0, 192, 16);
      g.fillStyle = '#121210';
      g.font = mono(10, true);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('RELOCATION PROGRAMME', 96, 8.5);
      g.fillStyle = '#e0d8b8';
      g.font = mono(8, true);
      g.fillText('CONGRATULATIONS TO THE SELECTED', 96, 25);
      g.textAlign = 'left';
      g.font = mono(8);
      const names = ['A. VOLKOV', 'M. HALE', 'R. OKAFOR', 'L. BRANDT', 'S. IVANOVA', 'T. MARSH', 'E. KOWAL', 'J. REYES', 'N. ADLER', 'P. SOLE', 'D. WEBB', 'K. LINDQVIST', 'H. MORO', 'B. TAN', 'C. ARDEN', 'F. NOVAK'];
      for (let i = 0; i < 8; i++) {
        const n = names[(i + page * 5) % names.length];
        g.fillStyle = '#c8c0a0';
        g.fillText(`${String(1000 + Math.floor(r() * 8999))}  ${n}`, 14, 38 + i * 8.5);
      }
      g.fillStyle = '#8a8670';
      g.textAlign = 'center';
      g.fillText('A NEW LIFE AWAITS IN OUR NEIGHBOURING CITIES', 96, 104, 184);
    }, false),
  assignmentBoard: (page: number) =>
    makeTexture(`lc-assign${page}`, 192, 108, (g, r) => {
      g.fillStyle = '#0c0f0c';
      g.fillRect(0, 0, 192, 108);
      g.fillStyle = '#d8d2b8';
      g.fillRect(0, 0, 192, 16);
      g.fillStyle = '#121210';
      g.font = mono(10, true);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('OCCUPATION ASSIGNMENTS', 96, 8.5);
      g.fillStyle = '#e0d8b8';
      g.font = mono(8, true);
      g.fillText('CITIZENS AGED 18 — REPORT TO YOUR POST', 96, 25, 184);
      g.textAlign = 'left';
      g.font = mono(8);
      const jobs = ['GRID MAINTENANCE', 'AGRICULTURE', 'SANITATION', 'TRANSPORT', 'TEXTILES', 'WATER WORKS', 'RECORDS', 'CONSTRUCTION'];
      for (let i = 0; i < 8; i++) {
        g.fillStyle = '#c8c0a0';
        g.fillText(`${String(6000 + Math.floor(r() * 3999))}`, 10, 38 + i * 8.5);
        g.fillStyle = '#a8c890';
        g.fillText(jobs[(i + page * 3) % jobs.length], 52, 38 + i * 8.5);
      }
      g.fillStyle = '#8a8670';
      g.textAlign = 'center';
      g.fillText('EVERY CITIZEN SERVES THE CITY', 96, 104);
    }, false),
  notice: (i: number) =>
    makeTexture(`lc-notice${i}`, 48, 64, (g, r) => {
      g.fillStyle = '#c8c0a4';
      g.fillRect(0, 0, 48, 64);
      texStain(g, r, 48, 64, 4, '90,80,60');
      g.fillStyle = '#1a1a16';
      drawSeal(g, 24, 11, 7, '#1a1a16');
      g.font = mono(6, true);
      g.textAlign = 'center';
      const T = [['LIGHTS OUT', 'AT MIDNIGHT'], ['REPORT', 'ALL VIOLATIONS'], ['RELOCATION', 'IS A PRIVILEGE']][i % 3];
      g.fillText(T[0], 24, 28);
      g.fillText(T[1], 24, 36);
      g.fillStyle = 'rgba(26,26,22,0.6)';
      for (let y = 42; y < 60; y += 3) g.fillRect(6, y, 36 - Math.floor(r() * 10), 1);
    }, false),
  busSide: (sign: string) =>
    makeTexture(`lc-bus${sign}`, 128, 32, (g) => {
      g.fillStyle = '#5e6458';
      g.fillRect(0, 0, 128, 32);
      g.fillStyle = '#1c2024';
      for (let x = 10; x < 120; x += 13) g.fillRect(x, 5, 11, 11);
      g.fillStyle = '#c8c0a0';
      g.fillRect(0, 19, 128, 2);
      g.fillStyle = '#d8d2b8';
      g.font = mono(6, true);
      g.textAlign = 'center';
      g.fillText(sign, 64, 28);
      drawSeal(g, 10, 26, 4, '#d8d2b8');
    }),
  busGlass: () =>
    makeTexture('lc-busglass', 16, 16, (g) => {
      g.fillStyle = '#1a2024';
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = 'rgba(160,170,170,0.2)';
      g.fillRect(2, 2, 3, 12);
    }),
  dirtyGlass: () =>
    makeTexture('lc-dirtyglass', 32, 32, (g, r) => {
      g.fillStyle = 'rgba(120,128,124,0.5)';
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(${60 + Math.floor(r() * 40)},${60 + Math.floor(r() * 40)},50,${0.3 + r() * 0.4})`;
        g.fillRect(Math.floor(r() * 32), Math.floor(r() * 32), 1 + Math.floor(r() * 3), 1 + Math.floor(r() * 3));
      }
      g.fillStyle = 'rgba(40,40,36,0.5)';
      g.fillRect(0, 26, 32, 6);
    }),
  aptWall: () =>
    makeTexture('lc-aptwall', 32, 64, (g, r) => {
      g.fillStyle = '#7a7462';
      g.fillRect(0, 0, 32, 64);
      g.fillStyle = 'rgba(60,56,44,0.25)';
      for (let x = 0; x < 32; x += 8) g.fillRect(x, 0, 1, 64);
      g.fillStyle = '#4e4a3e';
      g.fillRect(0, 56, 32, 8);
      texStain(g, r, 32, 56, 4, '70,60,40');
      texSpeckle(g, r, 32, 64, 120, 0.06);
    }),
  corridorWall: () =>
    makeTexture('lc-corrwall', 32, 64, (g, r) => {
      g.fillStyle = '#6a6a5c';
      g.fillRect(0, 0, 32, 64);
      g.fillStyle = '#3e4a3e';
      g.fillRect(0, 34, 32, 30);
      g.fillStyle = 'rgba(20,20,18,0.4)';
      g.fillRect(0, 34, 32, 1);
      texStain(g, r, 32, 64, 5, '40,40,30');
    }),
  stateFridge: () =>
    makeTexture('lc-fridge', 16, 32, (g) => {
      g.fillStyle = '#b4b0a0';
      g.fillRect(0, 0, 16, 32);
      g.fillStyle = '#8a8676';
      g.fillRect(0, 12, 16, 1);
      g.fillRect(13, 4, 1, 6);
      g.fillRect(13, 15, 1, 8);
      g.fillStyle = '#5a564a';
      g.font = mono(3);
      g.fillText('STATE No.4', 2, 30);
    }),
  /** Small envelope for the stack on the desk (varied postmarks). */
  envelopeSmall: (i: number) =>
    makeTexture(`lc-envsm${i}`, 16, 24, (g, r) => {
      g.fillStyle = ['#d8ceb0', '#cfc4a4', '#ddd4b8'][i % 3];
      g.fillRect(0, 0, 16, 24);
      g.fillStyle = 'rgba(60,50,40,0.6)';
      g.fillRect(3, 9, 9, 1);
      g.fillRect(3, 12, 7, 1);
      g.fillStyle = 'rgba(90,40,30,0.5)';
      g.fillRect(11, 2, 3, 4);
      texSpeckle(g, r, 16, 24, 20, 0.08);
    }),
  /** The government envelope on the corridor floor / in his hand: seal and address. */
  envelopeFace: () =>
    makeTexture('lc-envface', 176, 96, (g, r) => {
      g.fillStyle = '#b8ae94';
      g.fillRect(0, 0, 176, 96);
      texSpeckle(g, r, 176, 96, 300, 0.05);
      drawSeal(g, 30, 34, 18, '#3a2e24');
      g.fillStyle = '#2a241e';
      g.font = mono(9, true);
      g.fillText('MINISTRY OF RELOCATION', 58, 26);
      g.font = mono(8);
      g.fillText('DISTRICT 6 — OFFICIAL', 58, 38);
      g.font = mono(9);
      g.fillText('RESIDENT, APT 6-1147', 58, 64);
      g.fillStyle = 'rgba(40,30,24,0.5)';
      g.fillRect(58, 70, 90, 1);
    }, false),
  familyPhoto: () =>
    makeTexture('lc-familyphoto', 34, 24, (g) => {
      // Warm faded print: father, mother, the boy, in front of the greenhouse.
      g.fillStyle = '#b8a07a';
      g.fillRect(0, 0, 34, 24);
      g.fillStyle = '#8a9a70';
      g.fillRect(0, 0, 34, 10);
      const fig = (x: number, h: number, body: string, hair: string) => {
        g.fillStyle = body;
        g.fillRect(x - 3, 24 - h, 6, h - 4);
        g.fillStyle = '#d8b898';
        g.fillRect(x - 2, 24 - h - 4, 4, 4);
        g.fillStyle = hair;
        g.fillRect(x - 2, 24 - h - 5, 4, 2);
      };
      fig(9, 15, '#4a5040', '#3a2a1e');
      fig(17, 9, '#6a5040', '#4a3020');
      fig(25, 14, '#8a5a48', '#5a3a28');
      g.fillStyle = 'rgba(255,240,200,0.15)';
      g.fillRect(0, 0, 34, 24);
    }, false),
  wifePhoto: () =>
    makeTexture('lc-wifephoto', 26, 20, (g) => {
      g.fillStyle = '#a89070';
      g.fillRect(0, 0, 26, 20);
      g.fillStyle = '#6a4a3a';
      g.fillRect(9, 9, 8, 11);
      g.fillStyle = '#d4b496';
      g.fillRect(10, 3, 6, 6);
      g.fillStyle = '#8a8478';
      g.fillRect(9, 2, 8, 3);
    }, false),
  calendar: () =>
    makeTexture('lc-calendar', 24, 32, (g) => {
      g.fillStyle = '#d0c8b0';
      g.fillRect(0, 0, 24, 32);
      drawSeal(g, 12, 6, 4, '#3a3a30');
      g.fillStyle = '#3a3a30';
      for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) g.fillRect(2 + x * 3, 13 + y * 3.5, 2, 2);
    }, false),
  speakerGrille: () =>
    makeTexture('lc-speaker', 16, 12, (g) => {
      g.fillStyle = '#5a5a50';
      g.fillRect(0, 0, 16, 12);
      g.fillStyle = '#2a2a26';
      for (let y = 2; y < 11; y += 2) g.fillRect(2, y, 12, 1);
    }, false),
  dustyFloor: () =>
    makeTexture('lc-dustfloor', 32, 32, (g, r) => {
      g.fillStyle = '#4a4740';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = 'rgba(30,30,26,0.4)';
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 0, 1, 32);
      texStain(g, r, 32, 32, 4, '120,116,100');
      texSpeckle(g, r, 32, 32, 160, 0.1, false);
    }),
  console: (i: number) =>
    makeTexture(`lc-console${i}`, 32, 16, (g, r) => {
      g.fillStyle = '#4a4e48';
      g.fillRect(0, 0, 32, 16);
      g.fillStyle = '#2a2c2a';
      g.fillRect(1, 1, 30, 1);
      for (let k = 0; k < 6; k++) {
        g.fillStyle = r() < 0.5 ? '#6a6e66' : '#3a3c38';
        g.fillRect(3 + k * 5, 6, 3, 6);
      }
      texSpeckle(g, r, 32, 16, 40, 0.1);
    }),
  consoleTop: (i: number) =>
    makeTexture(`lc-ctop${i}`, 32, 12, (g, r) => {
      g.fillStyle = '#3e423e';
      g.fillRect(0, 0, 32, 12);
      for (let k = 0; k < 12; k++) {
        g.fillStyle = ['#8a8a7e', '#5a5c56', '#a09870', '#6a7a6a'][Math.floor(r() * 4)];
        g.fillRect(2 + (k % 6) * 5, 2 + Math.floor(k / 6) * 5, 2, 2);
      }
      texSpeckle(g, r, 32, 12, 30, 0.15, false);
    }),
  deadScreen: () =>
    makeTexture('lc-deadscreen', 16, 12, (g) => {
      g.fillStyle = '#1a1e1c';
      g.fillRect(0, 0, 16, 12);
      g.fillStyle = 'rgba(160,170,160,0.12)';
      g.fillRect(2, 2, 4, 2);
    }, false),
  stationFloor: () =>
    makeTexture('lc-stfloor', 32, 32, (g, r) => {
      g.fillStyle = '#4a4c46';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = 'rgba(20,20,18,0.35)';
      g.fillRect(0, 15, 32, 1);
      g.fillRect(15, 0, 1, 32);
      g.fillStyle = '#8a7a30';
      g.fillRect(0, 0, 32, 1);
      texStain(g, r, 32, 32, 3, '30,30,26');
    }),
  stationWall: () =>
    makeTexture('lc-stwall', 32, 64, (g, r) => {
      g.fillStyle = '#5c625a';
      g.fillRect(0, 0, 32, 64);
      g.fillStyle = '#3e4a40';
      g.fillRect(0, 40, 32, 24);
      g.fillStyle = 'rgba(20,20,18,0.3)';
      for (let y = 0; y < 40; y += 8) g.fillRect(0, y, 32, 1);
      texStain(g, r, 32, 64, 5, '30,34,30');
    }),
  switchgear: (i: number) =>
    makeTexture(`lc-swg${i}`, 32, 40, (g, r) => {
      g.fillStyle = '#6a7066';
      g.fillRect(0, 0, 32, 40);
      g.fillStyle = 'rgba(20,20,18,0.5)';
      g.fillRect(15, 0, 1, 40);
      g.fillRect(0, 13, 32, 1);
      // Meters
      for (const x of [4, 19]) {
        g.fillStyle = '#d8d4c0';
        g.fillRect(x, 3, 8, 7);
        g.fillStyle = '#1a1a18';
        g.fillRect(x + 4, 5, 1, 4);
      }
      // Breaker handles, lamps
      for (let k = 0; k < 4; k++) {
        g.fillStyle = '#1e1e1c';
        g.fillRect(4 + k * 7, 17, 3, 6);
        g.fillStyle = r() < 0.7 ? '#6a8a50' : '#a08a40';
        g.fillRect(5 + k * 7, 26, 2, 2);
      }
      // Label plate
      g.fillStyle = '#d0c8a8';
      g.fillRect(6, 31, 20, 5);
      g.fillStyle = '#1a1a16';
      g.font = mono(4);
      g.fillText(`F${String(i + 1).padStart(2, '0')} 11kV`, 7, 35);
      texSpeckle(g, r, 32, 40, 60, 0.08);
    }),
  cableTray: () =>
    makeTexture('lc-tray', 16, 64, (g) => {
      g.fillStyle = '#4a4c48';
      g.fillRect(0, 0, 16, 64);
      for (let x = 2; x < 15; x += 3) {
        g.fillStyle = ['#1e1e1c', '#3a2a1a', '#2a2a2a'][x % 3];
        g.fillRect(x, 0, 2, 64);
      }
    }),
  logbook: () =>
    makeTexture('lc-logbook', 16, 12, (g) => {
      g.fillStyle = '#3a4a3a';
      g.fillRect(0, 0, 16, 12);
      g.fillStyle = '#d0c8a8';
      g.fillRect(3, 3, 10, 3);
    }, false),
  mimicPanel: () =>
    makeTexture('lc-mimic', 192, 72, (g) => {
      g.fillStyle = '#2e3a32';
      g.fillRect(0, 0, 192, 72);
      g.strokeStyle = '#8ab07a';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(10, 36);
      g.lineTo(182, 36);
      g.stroke();
      const nodes = [[30, 'D1'], [60, 'D3'], [96, 'D6'], [132, 'D8'], [162, 'D9']] as [number, string][];
      g.font = mono(8, true);
      g.textAlign = 'center';
      for (const [x, n] of nodes) {
        g.strokeStyle = '#8ab07a';
        g.beginPath();
        g.moveTo(x, 36);
        g.lineTo(x, 18);
        g.stroke();
        g.fillStyle = '#c8e0a0';
        g.fillRect(x - 5, 12, 10, 6);
        g.fillStyle = '#c8d8b0';
        g.fillText(n, x, 54);
      }
      // Interconnects to the neighbouring cities, dead
      g.strokeStyle = '#4a4a40';
      g.setLineDash([3, 3]);
      g.beginPath();
      g.moveTo(10, 36);
      g.lineTo(2, 64);
      g.moveTo(182, 36);
      g.lineTo(190, 64);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#8a8670';
      g.font = mono(7);
      g.fillText('MUNICIPAL GRID — DISTRICT FEEDERS', 96, 68);
    }, false),
  /** The station terminal: the grid view, the interconnect query, the result. */
  terminal: (state: 'grid' | 'query' | 'result') =>
    makeTexture(`lc-term-${state}`, 128, 96, (g) => {
      g.fillStyle = '#081008';
      g.fillRect(0, 0, 128, 96);
      g.fillStyle = '#7ad07a';
      g.font = mono(8, true);
      g.fillText('GRID MONITOR  v3.1', 4, 10);
      g.fillRect(4, 13, 120, 1);
      g.font = mono(7);
      if (state === 'grid') {
        const rows = ['FEEDER  LOAD   STATUS', 'D1      74%    OK', 'D3      81%    OK', 'D6      88%    OK', 'D8      69%    OK', 'D9      77%    OK'];
        rows.forEach((r, i) => g.fillText(r, 4, 25 + i * 10));
      } else {
        g.fillText('INTERCONNECT HISTORY', 4, 25);
        const rows = [['CITY 2 (EAST)', 'NO SIGNAL'], ['CITY 3 (SOUTH)', 'NO SIGNAL'], ['CITY 4 (WEST)', 'NO SIGNAL']];
        rows.forEach(([a, b], i) => {
          g.fillStyle = '#7ad07a';
          g.fillText(a, 4, 37 + i * 10);
          g.fillStyle = state === 'result' ? '#e8c070' : '#7ad07a';
          g.fillText(b, 82, 37 + i * 10);
        });
        if (state === 'result') {
          g.fillStyle = '#e8c070';
          g.font = mono(8, true);
          g.fillText('LAST ACTIVITY:', 4, 76);
          g.fillText('27 YEARS AGO', 4, 87);
        } else {
          g.fillStyle = '#7ad07a';
          g.fillText('QUERYING ARCHIVE...', 4, 80);
        }
      }
    }, false),
  archiveShelf: (i: number) =>
    makeTexture(`lc-shelf${i}`, 64, 21, (g, r) => {
      g.fillStyle = '#1e1e1a';
      g.fillRect(0, 0, 64, 21);
      let x = 1;
      let k = 0;
      while (x < 62) {
        const w = 5 + Math.floor(r() * 4);
        const egg = i === 6 && k === 3;
        g.fillStyle = egg ? '#5a6a5a' : ['#4a4a3e', '#5a5444', '#3e463e', '#6a6250'][Math.floor(r() * 4)];
        g.fillRect(x, 2 + Math.floor(r() * 2), w - 1, 19);
        g.fillStyle = '#d0c8a8';
        g.fillRect(x + 1, 6, w - 3, 3);
        if (egg) {
          // Facility 004 (the Easter egg): a sealed habitat file.
          g.fillStyle = '#d8d0b0';
          g.fillRect(x + 1, 11, w - 3, 6);
          g.fillStyle = '#1a1a16';
          g.font = mono(3);
          g.fillText('004', x + 1, 16);
        }
        x += w;
        k++;
      }
    }, false),
  soil: () =>
    makeTexture('lc-soil', 32, 32, (g, r) => {
      g.fillStyle = '#4a3a2a';
      g.fillRect(0, 0, 32, 32);
      texSpeckle(g, r, 32, 32, 300, 0.2);
    }),
  greenhouseGlass: () =>
    makeTexture('lc-ghglass', 32, 32, (g, r) => {
      g.fillStyle = '#b8c0a8';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = '#6a7060';
      g.fillRect(0, 0, 32, 1);
      g.fillRect(0, 0, 1, 32);
      g.fillRect(16, 0, 1, 32);
      texStain(g, r, 32, 32, 3, '120,120,90');
    }),
  leaves: (i: number) =>
    makeTexture(`lc-leaves${i}`, 16, 16, (g, r) => {
      g.fillStyle = ['#4a6a3a', '#5a7a40', '#3e5a34'][i];
      g.fillRect(0, 0, 16, 16);
      texSpeckle(g, r, 16, 16, 60, 0.25);
      texSpeckle(g, r, 16, 16, 30, 0.15, false);
    }),
  /** One of the mother's letters: warm handwriting-like lines (unreadable at a distance, legible in close-up). */
  letterPage: (i: number, lines: string[]) =>
    makeTexture(`lc-letter${i}`, 150, 210, (g, r) => {
      g.fillStyle = '#e4dcc4';
      g.fillRect(0, 0, 150, 210);
      texStain(g, r, 150, 210, 3, '150,130,90');
      g.fillStyle = 'rgba(90,110,140,0.25)';
      for (let y = 30; y < 200; y += 14) g.fillRect(10, y, 130, 1);
      g.fillStyle = '#2a2a4a';
      g.font = `italic 12px "DejaVu Serif", serif`;
      lines.forEach((l, k) => g.fillText(l, 14, 26 + k * 14, 124));
    }, false),
  /** The selection notice: seal and four words. */
  selectedNotice: () =>
    makeTexture('lc-selected', 150, 210, (g, r) => {
      g.fillStyle = '#e8e2cc';
      g.fillRect(0, 0, 150, 210);
      texSpeckle(g, r, 150, 210, 200, 0.03);
      drawSeal(g, 75, 46, 26, '#2a2420');
      g.fillStyle = '#2a2420';
      g.textAlign = 'center';
      g.font = mono(8, true);
      g.fillText('MINISTRY OF RELOCATION', 75, 88);
      g.fillRect(25, 94, 100, 1);
      g.font = mono(15, true);
      g.fillText('YOU HAVE BEEN', 75, 130);
      g.fillText('SELECTED.', 75, 150);
      g.font = mono(6);
      g.fillStyle = 'rgba(42,36,32,0.6)';
      g.fillText('REF 6-1147', 75, 196);
    }, false),
};

export const _keep = THREE;
