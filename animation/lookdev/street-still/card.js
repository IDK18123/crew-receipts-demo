const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [out, query] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('file:///home/user/crew-receipts-demo/animation/tools/char-card.html?' + (query || ''));
  await p.evaluate(() => window.ready);
  const r = await p.evaluate(() => render());
  fs.writeFileSync(out, Buffer.from(r.png.split(',')[1], 'base64'));
  fs.writeFileSync(out.replace('.png', '.json'), JSON.stringify({ foot: r.foot, top: r.top }));
  console.log(JSON.stringify({ foot: r.foot, top: r.top })); await b.close();
})();
