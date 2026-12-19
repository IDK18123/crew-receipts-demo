// Clicks the preview page's "Export MP4" button in headless Chromium and saves
// the downloaded file, to verify the in-browser WebCodecs + mp4-muxer path.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startServer } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const out = path.resolve(process.argv[2] || 'out/browser-export.mp4');
const server = await startServer(0);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 420, height: 900 }, acceptDownloads: true });
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto(`http://localhost:${server.address().port}/index.html`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
console.log('codecs:', await page.evaluate(async () => ({
  h264: (await VideoEncoder.isConfigSupported({ codec: 'avc1.640033', width: 1080, height: 1920, bitrate: 16e6, framerate: 30 })).supported,
  aac: (await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 })).supported,
  opus: (await AudioEncoder.isConfigSupported({ codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 })).supported,
})));
const dl = page.waitForEvent('download', { timeout: 1800000 });
await page.click('#export');
const d = await dl;
await d.saveAs(out);
console.log(await page.textContent('#status'));
console.log('saved', out);
await browser.close();
server.close();
