// One still per 009 shot (at a fraction of its length), single bundle: node scripts/city-shot-stills.mjs [--at 0.6] [--only a1,a2] [--scale 0.25]
import {bundle} from '@remotion/bundler';
import {getCompositions, renderStill} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
const root = '/home/user/crew-receipts-demo/ps1-horror-engine';
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const frac = Number(opt('at', '0.6'));
const only = opt('only', '');
const scale = Number(opt('scale', '0.25'));
const outDir = opt('out', path.join(root, 'out/city-stills'));
const base = '/opt/pw-browsers';
const browserExecutable = fs.readdirSync(base).filter((n) => n.startsWith('chromium_headless_shell')).map((d) => path.join(base, d, 'chrome-headless-shell-linux64', 'chrome-headless-shell')).find((p) => fs.existsSync(p));
const chromiumOptions = {gl: 'swangle'};
const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public')});
const comps = (await getCompositions(serveUrl, {browserExecutable, chromiumOptions})).filter((c) => c.id.startsWith('LC-') && (!only || only.split(',').includes(c.id.slice(3))));
fs.mkdirSync(outDir, {recursive: true});
for (const c of comps) {
  const frame = Math.min(c.durationInFrames - 1, Math.floor(c.durationInFrames * frac));
  const output = path.join(outDir, `${c.id}.png`);
  await renderStill({composition: c, serveUrl, output, frame, scale, browserExecutable, chromiumOptions});
  console.log(`✓ ${c.id} ${frame}`);
}
