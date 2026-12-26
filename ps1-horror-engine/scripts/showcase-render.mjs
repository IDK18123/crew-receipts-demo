#!/usr/bin/env node
/**
 * Showcase 001–008: render shot clips (SC-*) as lossless PNG frames, then pack each into a
 * near-lossless H.264 clip the edit composition plays back.
 *
 *   node scripts/showcase-render.mjs SC-01a SC-01b ...      # specific shots
 *   node scripts/showcase-render.mjs --all                   # every SC-* composition
 *   node scripts/showcase-render.mjs --all --changed         # only shots whose clip is missing
 *
 * Output: public/showcase/clips/<id>.mp4 (1080x1920, 60 fps, CRF 6, no audio).
 * PNG frames (not JPEG) keep the image identical to renderStill: JPEG/H.264 frame capture
 * renders measurably darker than stills in this engine.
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
const concurrency = Math.max(1, os.cpus().length);
const outDir = path.join(root, 'public/showcase/clips');
fs.mkdirSync(outDir, {recursive: true});

const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public')});
const all = await getCompositions(serveUrl, {browserExecutable, chromiumOptions});
let ids = args.includes('--all') ? all.filter((c) => c.id.startsWith('SC-')).map((c) => c.id) : args.filter((a) => !a.startsWith('--'));
if (args.includes('--changed')) ids = ids.filter((id) => !fs.existsSync(path.join(outDir, `${id}.mp4`)));

for (const id of ids) {
  const composition = all.find((c) => c.id === id);
  if (!composition) throw new Error(`no composition ${id}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `sc-${id}-`));
  const t0 = Date.now();
  await renderFrames({
    composition,
    serveUrl,
    inputProps: composition.props,
    imageFormat: 'png',
    outputDir: tmp,
    concurrency,
    browserExecutable,
    chromiumOptions,
    onStart: () => {},
    onFrameUpdate: () => {},
  });
  // Drop the warm-up frames (LEAD in derive.ts).
  const LEAD = 8;
  const frames = fs.readdirSync(tmp).filter((f) => f.endsWith('.png')).sort().slice(LEAD);
  const pattern = frames[0].replace(/\d+(?=\.png$)/, (m) => `%0${m.length}d`);
  const startNumber = Number(frames[0].match(/(\d+)\.png$/)[1]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(composition.fps), '-start_number', String(startNumber), '-i', path.join(tmp, pattern),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '6', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709', path.join(outDir, `${id}.mp4`)]);
  if (process.env.KEEP) console.log('  frames kept in', tmp); else fs.rmSync(tmp, {recursive: true, force: true});
  console.log(`  ${id}: ${frames.length} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
