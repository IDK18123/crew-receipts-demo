// Verification: renders key stills and a contact sheet, and checks framing,
// timing and visibility with the film's probe() at every frame.
//   node tools/verify.mjs [--stills] [--probe]
import fs from 'node:fs';
import path from 'node:path';
import { openFilm, frameBuffer } from './lib.mjs';
import { FPS, FRAMES, BEATS, FLOATERS } from '../src/timeline.js';

const dir = path.resolve(process.env.OUT || 'out/verify');
fs.mkdirSync(dir, { recursive: true });
const want = (k) => process.argv.length <= 2 || process.argv.includes(k);
const { page, close } = await openFilm();

if (want('--stills')) {
  const times = (process.env.TIMES || '0,1,1.9,2.2,2.6,3.2,3.8,4.3,5,5.8,6.6,7.3,8,9,9.97').split(',').map(Number);
  for (const t of times) {
    const f = Math.min(FRAMES - 1, Math.round(t * FPS));
    fs.writeFileSync(path.join(dir, `f${String(f).padStart(3, '0')}.jpg`), await frameBuffer(page, f, 'image/jpeg', 0.9));
    console.log('still', t, 'frame', f);
  }
}

if (want('--probe')) {
  const report = [];
  for (let f = 0; f < FRAMES; f++) report.push(await page.evaluate((t) => window.__probe(t), f / FPS));
  fs.writeFileSync(path.join(dir, 'probe.json'), JSON.stringify(report, null, 1));
  const fails = [];
  const check = (cond, msg) => { if (!cond) fails.push(msg); };
  for (const r of report) {
    const f = Math.round(r.t * FPS);
    // protagonist must be fully opaque/in frame, readable size, and inside the 9:16 safe area early on
    // his face/head is always fully in frame; full body in the wide shots (close-up and OTS crop the legs on purpose)
    check(r.head.inFrustum && r.head.visibleFraction > 0.98, `f${f}: head only ${r.head.visibleFraction} visible`);
    check(Math.max(Math.abs(r.head.x0), Math.abs(r.head.x1)) < 0.95 && r.head.y1 < 0.97, `f${f}: head touches frame edge`);
    if (r.t < 1.3 || r.t > 8.4) check(r.man.visibleFraction > 0.97, `f${f}: full body only ${r.man.visibleFraction} visible in wide shot`);
    if (r.t < BEATS.bigHit) check(r.man.heightFrac > 0.25, `f${f}: man too small (${r.man.heightFrac})`);
    if (r.t >= BEATS.lidPop + 0.1 && r.t < BEATS.bigHit) check(r.blob && r.blob.inFrustum && r.blob.visibleFraction > 0.95, `f${f}: coffee blob not visible`);
    if (r.t >= 4.6 && r.t < 7) check(r.floatersInView.filter((id) => r.floatersLifted.includes(id)).length >= 2, `f${f}: <2 lifted floaters in view (${r.floatersInView})`);
    check(r.nearestFloater > 1.5, `f${f}: floating object too close to camera (${r.nearestFloater} m)`);
    if (r.t >= 9.5) check(r.manLift > 2.5, `f${f}: man not high enough (${r.manLift})`);
  }
  const s = (t) => report[Math.round(t * FPS)];
  console.log('frames:', report.length, '(expected', FRAMES + ')');
  for (const t of [0, 2, 3, 4.5, 5.5, 6.5, 7, 8.5, 9.97]) {
    const r = s(t);
    console.log(`t=${t.toFixed(2)} man h=${r.man.heightFrac} vis=${r.man.visibleFraction} x=[${r.man.x0.toFixed(2)},${r.man.x1.toFixed(2)}] y=[${r.man.y0.toFixed(2)},${r.man.y1.toFixed(2)}] blob=${r.blob ? r.blob.visibleFraction : '-'} lifted-in-view=${r.floatersInView.filter((id) => r.floatersLifted.includes(id)).join(',')} lift=${r.manLift} nearest=${r.nearestFloater}`);
  }
  const seen = new Set(report.flatMap((r) => r.floatersInView.filter((id) => r.floatersLifted.includes(id))));
  console.log('floaters seen while floating:', seen.size, '/', FLOATERS.length, [...seen].join(','));
  // group consecutive failures of the same kind into frame ranges
  const groups = new Map();
  for (const m of fails) { const [fr, ...rest] = m.split(': '); const k = rest.join(': ').replace(/[\d.]+/g, '#'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(+fr.slice(1)); }
  const ranges = (a) => a.reduce((o, f) => { const l = o[o.length - 1]; if (l && f === l[1] + 1) l[1] = f; else o.push([f, f]); return o; }, []).map(([a, b]) => (a === b ? `f${a}` : `f${a}-f${b}`)).join(', ');
  console.log(fails.length ? `FAIL (${fails.length} frame checks):\n  ` + [...groups].map(([k, v]) => `${k}: ${ranges(v)}`).join('\n  ') : 'ALL CHECKS PASSED');
  if (fails.length) process.exitCode = 1;
}
await close();
