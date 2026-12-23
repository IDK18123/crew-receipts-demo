#!/usr/bin/env node
/**
 * Render pipeline.
 *
 *   node scripts/render.mjs --mode preview [--scene HallwayTest]   540x960, fast, draft quality
 *   node scripts/render.mjs --mode final   [--scene HallwayTest]   1080x1920 + FFmpeg mastering for Reels
 *   node scripts/render.mjs --mode still   [--scene HallwayTest] [--frame 60]
 *   --all            render every registered scene
 *   --frames 0-60    render only a frame range
 *
 * Env: REMOTION_GL (swangle | angle | egl | swiftshader), REMOTION_BROWSER (path to Chrome/headless shell).
 */
import {bundle} from '@remotion/bundler';
import {getCompositions, renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const mode = opt('mode', 'preview');
const sceneArg = opt('scene', undefined);
const frameArg = Number(opt('frame', '60'));
const rangeArg = opt('frames', undefined);
const outDir = path.join(root, 'out');
fs.mkdirSync(outDir, {recursive: true});

// Prefer an explicitly configured browser, then a locally installed headless shell, else let Remotion download one.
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
const chromiumOptions = {gl: process.env.REMOTION_GL ?? 'swangle'};
const concurrency = Math.max(1, os.cpus().length);

const ensureAudio = () => {
  if (!fs.existsSync(path.join(root, 'public/audio/ambience-drone.wav'))) {
    console.log('• generating sound library with FFmpeg');
    execFileSync('bash', [path.join(root, 'scripts/gen-audio.sh')], {stdio: 'inherit'});
  }
};

const t0 = Date.now();
ensureAudio();
console.log('• bundling');
const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public')});

const all = await getCompositions(serveUrl, {browserExecutable, chromiumOptions});
const ids = args.includes('--all') ? all.map((c) => c.id) : [sceneArg ?? all[0].id];

for (const id of ids) {
  const composition = await selectComposition({serveUrl, id, browserExecutable, chromiumOptions});
  const frameRange = rangeArg ? rangeArg.split('-').map(Number) : null;
  const tStart = Date.now();

  if (mode === 'still') {
    const output = path.join(outDir, `${id}-frame${frameArg}.png`);
    await renderStill({composition, serveUrl, output, frame: frameArg, browserExecutable, chromiumOptions});
    console.log(`✓ ${output}`);
    continue;
  }

  if (mode === 'audio') {
    // Audio only (fast mix checks): the episode's mix as a WAV, no frames rendered.
    const output = path.join(outDir, `${id}-mix.wav`);
    await renderMedia({composition, serveUrl, codec: 'wav', outputLocation: output, browserExecutable, chromiumOptions, concurrency});
    console.log(`✓ audio ${output}  (${((Date.now() - tStart) / 1000).toFixed(1)}s)`);
    continue;
  }

  const preview = mode === 'preview';
  const raw = path.join(outDir, `${id}-${preview ? 'preview' : 'raw'}.mp4`);
  let last = -1;
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation: raw,
    browserExecutable,
    chromiumOptions,
    concurrency,
    frameRange,
    scale: preview ? 0.5 : 1,
    imageFormat: 'jpeg',
    jpegQuality: preview ? 70 : 92,
    crf: preview ? 26 : 16,
    pixelFormat: 'yuv420p',
    audioCodec: 'aac',
    onProgress: ({progress}) => {
      const p = Math.floor(progress * 20);
      if (p !== last) {
        last = p;
        process.stdout.write(`\r  ${id} [${'#'.repeat(p)}${' '.repeat(20 - p)}] ${Math.round(progress * 100)}%`);
      }
    },
  });
  process.stdout.write('\n');

  if (preview) {
    console.log(`✓ preview ${raw}  (${((Date.now() - tStart) / 1000).toFixed(1)}s)`);
    continue;
  }

  // FFmpeg mastering pass for Instagram Reels: H.264 High, yuv420p, 30 fps CFR,
  // -14 LUFS loudness, AAC 48 kHz, moov atom up front for instant playback.
  const final = path.join(outDir, `${id}-reels-1080x1920.mp4`);
  console.log('• mastering with FFmpeg');
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-i', raw,
      '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.1', '-preset', 'slow', '-crf', '17',
      '-pix_fmt', 'yuv420p', '-r', String(composition.fps), '-vsync', 'cfr',
      '-vf', 'scale=1080:1920:flags=neighbor',
      '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
      '-t', String(composition.durationInFrames / composition.fps),
      '-movflags', '+faststart',
      final,
    ],
    {stdio: 'inherit'},
  );
  console.log(`✓ final ${final}  (${((Date.now() - tStart) / 1000).toFixed(1)}s)`);
}
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
