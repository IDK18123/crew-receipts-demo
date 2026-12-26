/**
 * Render the LostPolygon 001–008 showcase edit (composition LostPolygonShowcase).
 *
 *   node scripts/showcase-edit-render.mjs [--preview] [--frames 0-599]
 *
 * Needs the shot clips first: node scripts/showcase-render.mjs --all
 * Output: out/LostPolygon-Studios-Showcase-001-008-Final.mp4 (H.264 High, yuv420p, 60 fps, silent)
 *         or out/LostPolygon-Showcase-preview.mp4 with --preview (540x960).
 */
import {bundle} from '@remotion/bundler';
import {getCompositions, renderFrames} from '@remotion/renderer';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const chromiumOptions = {gl: process.env.REMOTION_GL ?? 'swangle'};
const findBrowser = () => {
  if (process.env.REMOTION_BROWSER) return process.env.REMOTION_BROWSER;
  const base = '/opt/pw-browsers';
  if (!fs.existsSync(base)) return null;
  for (const d of fs.readdirSync(base).filter((n) => n.startsWith('chromium_headless_shell')).sort().reverse()) {
    const p = path.join(base, d, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
    if (fs.existsSync(p)) return p;
  }
  return null;
};
const browserExecutable = findBrowser();
import {renderMedia, selectComposition} from '@remotion/renderer';
const preview = args.includes('--preview');
const fr = args.includes('--frames') ? args[args.indexOf('--frames') + 1].split('-').map(Number) : null;
const concurrency = Math.max(1, os.cpus().length);
const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public')});
const composition = await selectComposition({serveUrl, id: 'LostPolygonShowcase', browserExecutable, chromiumOptions});
const raw = path.join(root, 'out', preview ? 'LostPolygon-Showcase-preview-raw.mp4' : 'LostPolygon-Showcase-raw.mp4');
const t0 = Date.now();
let last = -1;
await renderMedia({
  composition, serveUrl, codec: 'h264', outputLocation: raw, browserExecutable, chromiumOptions, concurrency,
  imageFormat: 'png', crf: preview ? 22 : 10, scale: preview ? 0.5 : 1, muted: true, frameRange: fr ? [fr[0], fr[1]] : undefined,
  onProgress: ({progress}) => { const p = Math.floor(progress * 20); if (p !== last) { last = p; process.stdout.write(`  ${p * 5}%  ${((Date.now() - t0) / 1000).toFixed(0)}s\n`); } },
});
const out = path.join(root, 'out', preview ? 'LostPolygon-Showcase-preview.mp4' : 'LostPolygon-Studios-Showcase-001-008-Final.mp4');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-an', '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.2', '-preset', 'slow', '-crf', preview ? '22' : '14',
  '-pix_fmt', 'yuv420p', '-r', '60', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', out]);
fs.rmSync(raw);
console.log(`  -> ${out} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
