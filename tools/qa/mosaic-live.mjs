import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const { webkit } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const root = 'https://hamproductions.github.io/';
const live = root + 'vibe-code-creations/mosaic/';
const expected = '7311e75622c83d0b0c7b4244797ebaf3923600b2191148670e6217c854c7e41b';
const output = resolve('qa-results');
await mkdir(output, { recursive: true });
const results = { at: new Date().toISOString(), expectedCommit: '3187ec0005745071290b3ca1599d8985a8be3f10', cases: [] };
const browser = await webkit.launch({ headless: true });
try {
  const cases = [
    { name: 'fresh-rectangle', tool: 'rectangle', width: 390, height: 844 },
    { name: 'fresh-brush', tool: 'brush', width: 1180, height: 820 },
    { name: 'previous-html-live-assets', tool: 'rectangle', width: 844, height: 390 },
    { name: 'mixdex-redirect', target: root + 'mixdex/' },
    { name: 'ear-trainer-redirect', target: root + 'ear-trainer/' }
  ];
  for (const test of cases) {
    const item = { ...test, version: browser.version(), startedAt: new Date().toISOString(), errors: [], blockedWrites: [], assets: [] };
    results.cases.push(item);
    const context = await browser.newContext({ viewport: { width: test.width ?? 1100, height: test.height ?? 900 }, serviceWorkers: 'allow', extraHTTPHeaders: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' } });
    await context.route('**/*', (route) => {
      const request = route.request(); const url = new URL(request.url());
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
        item.blockedWrites.push(`${request.method()} ${url.origin}${url.pathname}`); return route.abort();
      }
      if (/googletagmanager|google-analytics|sentry|cloudflareinsights|error-tracking\.ham-san\.net/.test(url.href)) return route.abort();
      if (request.resourceType() === 'media' || /\.(mp3|wav|ogg|m4a|mp4|webm)(\?|$)/i.test(url.href)) return route.abort();
      if (test.target && request.resourceType() !== 'document') return route.abort();
      if (url.pathname.endsWith('/service-worker.js')) return route.fulfill({ status: 403, body: 'Workers disabled for isolated live verification' });
      if (url.pathname.includes('/models/')) return route.abort();
      if (test.name === 'previous-html-live-assets' && url.href === live)
        return route.fulfill({ status: 200, contentType: 'text/html', body: execFileSync('git', ['show', 'bd805fa:mosaic/index.html'], { encoding: 'utf8' }) });
      return route.continue();
    });
    const page = await context.newPage(); page.setDefaultTimeout(20000);
    page.on('pageerror', (error) => item.errors.push(error.message));
    const assets = [];
    const documents = [];
    page.on('response', (response) => {
      const url = new URL(response.url());
      if (response.request().isNavigationRequest()) documents.push({ url: response.url(), status: response.status() });
      if (url.pathname === '/vibe-code-creations/mosaic/script.js') assets.push(response.body().then((bytes) => item.assets.push({ url: response.url(), status: response.status(), sha256: createHash('sha256').update(bytes).digest('hex') })));
    });
    try {
      if (test.target) {
        const old = root + 'vibe-code-creations/' + (test.name.startsWith('mixdex') ? 'mixdex/' : 'ear-trainer/');
        const response = await page.goto(old, { waitUntil: 'commit' });
        assert.equal(response.status(), 200);
        await page.waitForURL(test.target, { waitUntil: 'domcontentloaded' });
        assert.ok(documents.some((document) => document.url === test.target && document.status === 200));
        item.url = page.url(); item.title = await page.title();
        assert.ok(item.title.length);
      } else {
        const response = await page.goto(live);
        assert.equal(response.status(), 200);
        const image = await page.evaluate(() => {
          const canvas = document.createElement('canvas'); canvas.width = 240; canvas.height = 160;
          const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 240, 160);
          ctx.fillStyle = '#000'; ctx.font = 'bold 24px sans-serif'; ctx.fillText('PRIVATE 1234', 20, 90);
          return canvas.toDataURL('image/png').split(',')[1];
        });
        await page.locator('#imageUpload').setInputFiles({ name: 'synthetic-text.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
        await page.locator('#pixelatedCanvas').waitFor({ state: 'visible' });
        await page.locator(`#${test.tool}ToolBtn`).click();
        await page.waitForFunction(() => !document.getElementById('censorType').disabled);
        if (test.tool === 'brush') await page.locator('#brushSizeRange').fill('100');
        await page.locator('#censorType').selectOption('blur');
        await page.locator('#effectLevelRange').fill('100');
        await page.locator('#selectionCanvas').evaluate((canvas) => {
          const box = canvas.getBoundingClientRect();
          window.scrollBy(0, box.y + box.height / 2 - window.innerHeight / 2);
        });
        const box = await page.locator('#selectionCanvas').boundingBox();
        item.gesture = { box, viewport: page.viewportSize() };
        const startY = box.y + box.height * (test.tool === 'brush' ? 0.5 : 0.35);
        const endY = box.y + box.height * (test.tool === 'brush' ? 0.5 : 0.65);
        assert.ok(startY >= 0 && endY < page.viewportSize().height);
        await page.mouse.move(box.x + box.width * 0.05, startY);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.95, endY, { steps: 10 });
        await page.mouse.up();
        item.selectionAlpha = await page.locator('#selectionCanvas').evaluate((canvas) => canvas.getContext('2d').getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1).data[3]);
        assert.ok(item.selectionAlpha > 0);
        const downloading = page.waitForEvent('download');
        await page.locator('#downloadBtn').click();
        const download = await downloading;
        const file = resolve(output, `live-${test.name}-saved.png`); await download.saveAs(file);
        item.saved = await page.evaluate(async (encoded) => {
          const image = new Image(); image.src = 'data:image/png;base64,' + encoded; await image.decode();
          const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
          const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
          const result = ctx.getImageData(32, 66, 176, 32).data;
          ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(document.getElementById('originalImage'), 0, 0);
          const source = ctx.getImageData(32, 66, 176, 32).data;
          let difference = 0, low = 255, high = 0;
          for (let i = 0; i < result.length; i += 4) {
            difference += Math.abs(result[i] - source[i]); low = Math.min(low, result[i]); high = Math.max(high, result[i]);
          }
          return { width: canvas.width, height: canvas.height, meanDifference: difference / (result.length / 4), contrast: high - low };
        }, (await readFile(file)).toString('base64'));
        assert.equal(item.saved.width, 240); assert.equal(item.saved.height, 160);
        assert.ok(item.saved.meanDifference > 10); assert.ok(item.saved.contrast < 60);
        await Promise.all(assets);
        assert.equal(item.assets.length, 1); assert.equal(item.assets[0].sha256, expected); assert.equal(item.assets[0].status, 200);
        assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
        await page.screenshot({ path: resolve(output, `live-${test.name}-page.png`), fullPage: true });
      }
      assert.deepEqual(item.errors, []); assert.deepEqual(item.blockedWrites, []);
      item.pass = true;
    } catch (error) {
      item.error = error.stack;
      await page.screenshot({ path: resolve(output, `live-${test.name}-failed.png`), fullPage: true }).catch(() => {});
    } finally { await context.close(); }
    item.finishedAt = new Date().toISOString(); console.log(JSON.stringify(item));
  }
} finally {
  await browser.close(); results.finishedAt = new Date().toISOString();
  await writeFile(resolve(output, 'mosaic-live.json'), JSON.stringify(results, null, 2) + '\n');
}
assert.equal(results.cases.length, 5); assert.ok(results.cases.every((item) => item.pass));
