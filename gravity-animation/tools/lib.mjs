// Shared headless-browser helpers for export and verification.
import { createRequire } from 'node:module';
// CommonJS resolution also finds a globally installed Playwright (NODE_PATH).
const { chromium } = createRequire(import.meta.url)('playwright');
import { startServer } from './serve.mjs';

export async function openFilm({ gpu = process.env.GPU === '1' } = {}) {
  const server = await startServer(0);
  const args = gpu ? ['--enable-gpu', '--use-angle=default', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const browser = await chromium.launch({ args });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
  page.on('pageerror', (e) => console.log('[page error]', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?render=1`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
  const close = async () => { await browser.close(); server.close(); };
  return { page, browser, close };
}

export async function frameBuffer(page, f, type = 'image/png', q) {
  const url = await page.evaluate(([f, type, q]) => window.__renderFrame(f, type, q), [f, type, q]);
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}
