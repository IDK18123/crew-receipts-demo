// node render-frames.js outdir workers [t0 t1]  — renders JPEG frames in parallel pages
// Q='&scene=test' renders the 5 s test scene (t is then local: 0–5)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [out, nw = '4', t0 = '0', t1 = '29'] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const FPS = 30, f0 = Math.round(+t0 * FPS), f1 = Math.round(+t1 * FPS), N = +nw;
  const b = await chromium.launch();
  const per = Math.ceil((f1 - f0) / N), start = Date.now();
  await Promise.all([...Array(N)].map(async (_, w) => {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    p.on('pageerror', e => console.log('PAGEERR', w, e.message));
    await p.goto('file://' + require('path').resolve(__dirname, '..', (process.env.PAGE || 'one-sock.html')) + '?render' + (process.env.Q || '')); await p.evaluate(() => window.ready);
    for (let f = f0 + w * per; f < Math.min(f1, f0 + (w + 1) * per); f++) {
      const d = await p.evaluate(t => { draw(t); return document.getElementById('c').toDataURL('image/jpeg', 0.96); }, f / FPS);
      fs.writeFileSync(`${out}/f${String(f).padStart(5, '0')}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
      if (f % 60 === 0) console.log('frame', f, ((Date.now() - start) / 1000).toFixed(0) + 's');
    }
    await p.close();
  }));
  await b.close(); console.log('done', ((Date.now() - start) / 1000).toFixed(0) + 's');
})();
