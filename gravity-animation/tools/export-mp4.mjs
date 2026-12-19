// Deterministic offline MP4 export: renders all 300 frames at 1080x1920 in
// headless Chromium, synthesizes the soundtrack in Node (same code as the
// browser), and muxes H.264 + AAC with ffmpeg.
//   node tools/export-mp4.mjs [out.mp4] [--frames 0-299]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { openFilm, frameBuffer } from './lib.mjs';
import { synthesizeAudio, encodeWav } from '../src/audio.js';
import { FPS, FRAMES, DURATION } from '../src/timeline.js';

const out = path.resolve(process.argv.find((a, i) => i > 1 && a.endsWith('.mp4')) || 'out/weightless-1080x1920.mp4');
fs.mkdirSync(path.dirname(out), { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'weightless-'));
const wav = path.join(tmp, 'audio.wav');
fs.writeFileSync(wav, Buffer.from(encodeWav(synthesizeAudio(48000))));
console.log('audio synthesized ->', wav);

const { page, close } = await openFilm();
const ff = spawn('ffmpeg', [
  '-y', '-loglevel', 'error',
  '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
  '-i', wav,
  '-map', '0:v', '-map', '1:a',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '4.2',
  '-r', String(FPS), '-g', String(FPS), '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
  '-c:a', 'aac', '-b:a', '256k', '-ar', '48000',
  '-t', String(DURATION), '-movflags', '+faststart', out,
], { stdio: ['pipe', 'inherit', 'inherit'] });
const ffDone = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exited ' + c)))));

const t0 = Date.now();
for (let f = 0; f < FRAMES; f++) {
  const png = await frameBuffer(page, f, 'image/png');
  if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
  if (f % 10 === 0 || f === FRAMES - 1) {
    const el = (Date.now() - t0) / 1000;
    process.stdout.write(`\rframe ${f + 1}/${FRAMES}  ${el.toFixed(0)}s elapsed, ~${((el / (f + 1)) * (FRAMES - f - 1)).toFixed(0)}s left   `);
  }
}
ff.stdin.end();
await ffDone;
await close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nwrote ${out}`);
