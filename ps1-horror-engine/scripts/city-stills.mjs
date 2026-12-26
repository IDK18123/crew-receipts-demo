// Multi-scene stills with one bundle: node scripts/city-stills.mjs --scene A,B --frames 30 [--scale 0.5]
/**
 * Render several stills of one scene with a single bundle (fast framing checks).
 *   node scripts/stills.mjs --scene NightShiftPart4 --frames 10,50,120 [--scale 0.5]
 * Writes out/<id>-frame<N>.png
 */
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve('/home/user/crew-receipts-demo/ps1-horror-engine');
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const ids = opt('scene', 'HallwayTest').split(',');
const frames = opt('frames', '60').split(',').map(Number);
const scale = Number(opt('scale', '1'));
const base = '/opt/pw-browsers';
const browserExecutable =
  process.env.REMOTION_BROWSER ??
  (fs.existsSync(base)
    ? fs
        .readdirSync(base)
        .filter((n) => n.startsWith('chromium_headless_shell'))
        .map((d) => path.join(base, d, 'chrome-headless-shell-linux64', 'chrome-headless-shell'))
        .find((p) => fs.existsSync(p))
    : undefined);
const chromiumOptions = {gl: process.env.REMOTION_GL ?? 'swangle'};
const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public')});

fs.mkdirSync(path.join(root, 'out'), {recursive: true});
for (const id of ids) { const composition = await selectComposition({serveUrl, id, browserExecutable, chromiumOptions}); for (const frame of frames) {
  const output = path.join(root, 'out', `${id}-frame${frame}.png`);
  await renderStill({composition, serveUrl, output, frame, scale, browserExecutable, chromiumOptions});
  console.log(`✓ ${output}`);
}}
