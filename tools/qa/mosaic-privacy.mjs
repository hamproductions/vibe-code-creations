import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { runExtra } from './mosaic-extra.mjs';

const engines = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const phase = process.env.MOSAIC_PHASE ?? 'before';
const output = resolve('qa-results');
await mkdir(output, { recursive: true });
const root = resolve('.');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = createServer(async (request, response) => {
  let path = resolve(root, '.' + new URL(request.url, 'http://localhost').pathname);
  if (!path.startsWith(root + '/')) { response.writeHead(403); return response.end(); }
  if (path.endsWith('/service-worker.js')) { response.writeHead(403); return response.end(); }
  try {
    if ((await stat(path)).isDirectory()) path = resolve(path, 'index.html');
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(await readFile(path));
  } catch { response.writeHead(404); response.end(); }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const results = { phase, at: new Date().toISOString(), media: 'Drawn checkerboard', cases: [] };
let browser;
try {
  for (const engine of phase === 'after' ? ['webkit', 'chromium', 'firefox'] : ['webkit']) {
    browser = await engines[engine].launch({ headless: true, ...(engine === 'chromium' ? { args: ['--mute-audio', '--use-mock-keychain', '--password-store=basic'] } : {}) });
    const views = phase === 'after' && engine === 'webkit' ? [[390, 844], [844, 390], [1180, 820]] : [[390, 844]];
    for (const [width, height] of views) for (const tool of ['rectangle', 'brush']) for (const effect of ['blur', 'pixelate-blur']) for (const strength of [1, 100]) {
      const item = { engine, version: browser.version(), width, height, tool, effect, strength, errors: [], unwritten: [] };
      results.cases.push(item);
      const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'allow' });
      await context.route('**/*', (route) => {
        const request = route.request(); const url = new URL(request.url());
        if (/googletagmanager|google-analytics|sentry|cloudflareinsights|error-tracking\.ham-san\.net/.test(url.href) || url.pathname.includes('/models/')) return route.abort();
        if (url.origin !== origin && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
          item.unwritten.push(`${request.method()} ${url.origin}${url.pathname}`); return route.abort();
        }
        return route.continue();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.on('pageerror', (error) => item.errors.push(error.message));
      const name = `${phase}-${engine}-${width}x${height}-${tool}-${effect}-${strength}`;
      try {
        await page.goto(origin + '/mosaic/');
        const image = await page.evaluate(() => {
          const canvas = document.createElement('canvas'); canvas.width = 240; canvas.height = 160;
          const ctx = canvas.getContext('2d');
          for (let y = 0; y < 160; y += 4) for (let x = 0; x < 240; x += 4) {
            ctx.fillStyle = (x / 4 + y / 4) % 2 ? '#fff' : '#000'; ctx.fillRect(x, y, 4, 4);
          }
          return canvas.toDataURL('image/png').split(',')[1];
        });
        await page.locator('#imageUpload').setInputFiles({ name: 'drawn-checker.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
        await page.locator('#pixelatedCanvas').waitFor({ state: 'visible' });
        await page.locator(`#${tool}ToolBtn`).click();
        if (tool === 'brush') {
          await page.waitForFunction(() => !document.getElementById('brushSizeRange').disabled);
          await page.locator('#brushSizeRange').fill('100');
          assert.equal(await page.locator('#brushSizeRange').inputValue(), '100');
        }
        await page.locator('#censorType').selectOption(effect);
        await page.locator('#effectLevelRange').fill(String(strength));
        await page.locator('#selectionCanvas').scrollIntoViewIfNeeded();
        const box = await page.locator('#selectionCanvas').boundingBox();
        await page.mouse.move(box.x + box.width * (tool === 'rectangle' ? 0.2 : 0.3), box.y + box.height * (tool === 'rectangle' ? 0.25 : 0.5));
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * (tool === 'rectangle' ? 0.8 : 0.7), box.y + box.height * (tool === 'rectangle' ? 0.75 : 0.5), { steps: 8 });
        await page.mouse.up();
        if (tool === 'brush') assert.ok(await page.locator('#selectionCanvas').evaluate((canvas) => canvas.getContext('2d').getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data[3] > 25), 'The intended central area must be selected before measuring its export');
        await page.waitForTimeout(250);
        await page.screenshot({ path: resolve(output, `${name}-page.png`), fullPage: true });
        const downloaded = page.waitForEvent('download');
        await page.locator('#downloadBtn').click();
        const download = await downloaded;
        const file = resolve(output, `${name}-saved.png`);
        await download.saveAs(file);
        item.saved = await page.evaluate(async (encoded) => {
          const image = new Image(); image.src = 'data:image/png;base64,' + encoded; await image.decode();
          const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
          const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
          const result = ctx.getImageData(108, 76, 16, 8).data;
          ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(document.getElementById('originalImage'), 0, 0);
          const original = ctx.getImageData(108, 76, 16, 8).data;
          let difference = 0;
          for (let i = 0; i < result.length; i += 4) difference += Math.abs(result[i] - original[i]);
          return { width: canvas.width, height: canvas.height, difference: difference / (result.length / 4) };
        }, (await readFile(file)).toString('base64'));
        assert.equal(item.saved.width, 240); assert.equal(item.saved.height, 160);
        assert.ok(item.saved.difference > 10, 'The covered detail is unchanged in the actual saved PNG');
        assert.deepEqual(item.errors, []);
        assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
        item.pass = true;
      } catch (error) {
        item.error = error.stack;
      } finally { await context.close(); }
      console.log(JSON.stringify(item));
    }
    if (phase === 'after') await runExtra({ browser, engine, origin, output, results });
    await browser.close(); browser = undefined;
  }
} finally {
  await browser?.close(); server.close();
  await writeFile(resolve(output, `${phase}-mosaic.json`), JSON.stringify(results, null, 2) + '\n');
}
assert.equal(results.cases.length, phase === 'after' ? 74 : 8);
assert.ok(results.cases.every((item) => item.pass));
