import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { runExtra } from './privacy-extra.mjs';

const engines = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const engine = process.env.PRIVACY_ENGINE ?? 'chromium';
const viewport = JSON.parse(process.env.PRIVACY_VIEWPORT ?? '{"width":1100,"height":900}');
const viewName = `${viewport.width}x${viewport.height}`;
const root = resolve('.');
const output = resolve('qa-results', engine, viewName);
await mkdir(output, { recursive: true });
const phase = process.env.PRIVACY_PHASE ?? 'before';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webm': 'video/webm' };
const server = createServer(async (request, response) => {
  let path = resolve(root, '.' + new URL(request.url, 'http://localhost').pathname);
  if (!path.startsWith(root + '/')) { response.writeHead(403); return response.end(); }
  try {
    if ((await stat(path)).isDirectory()) path = resolve(path, 'index.html');
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(await readFile(path));
  } catch { response.writeHead(404); response.end(); }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const results = { at: new Date().toISOString(), phase, viewport, media: 'Generated silent pattern/checkerboard and the public-domain NASA astronaut from scikit-image; no private photographs', cases: [] };
let browser;
try {
  browser = await engines[engine].launch({ headless: true, ...(engine === 'chromium' ? { args: ['--use-mock-keychain', '--password-store=basic', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] } : {}) });
  const createContext = async (item) => {
    const context = await browser.newContext({ viewport, serviceWorkers: 'allow' });
    await context.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === origin && url.pathname.endsWith('/service-worker.js'))
        return route.fulfill({ status: 403, body: 'Workers disabled for this isolated test' });
      if (/googletagmanager|google-analytics|sentry|cloudflareinsights|error-tracking\.ham-san\.net/.test(url.href)) return route.abort();
      if (url.origin !== origin && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
        item.unwritten.push(`${request.method()} ${url.origin}${url.pathname}`);
        return route.abort();
      }
      return route.continue();
    });
    return context;
  };
  for (const name of ['video-export-debug-input', 'mosaic-manual-cover']) {
    const item = { name, browser: browser.version(), errors: [], unwritten: [] };
    results.cases.push(item);
    const context = await createContext(item);
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', (error) => item.errors.push(error.message));
    try {
      if (name.startsWith('video')) {
        await page.goto(origin + '/video-censor/');
        await page.locator('#video-input').setInputFiles(process.env.PRIVACY_VIDEO);
        await page.waitForFunction(() => !document.getElementById('render-button')?.disabled);
        await page.locator('select').nth(0).selectOption('background');
        await page.locator('select').nth(2).selectOption('selfie');
        await page.waitForFunction(() => document.getElementById('model-status')?.textContent === 'Model ready.', undefined, { timeout: 90000 });
        await page.locator('select').nth(1).selectOption('black');
        await page.locator('select').nth(3).selectOption('input');
        await page.screenshot({ path: resolve(output, `${phase}-video-preview.png`) });
        const downloaded = page.waitForEvent('download', { timeout: 30000 });
        await page.locator('#render-button').click();
        const download = await downloaded;
        const file = resolve(output, `${phase}-${download.suggestedFilename()}`);
        await download.saveAs(file);
        const pixels = execFileSync('ffmpeg', ['-v', 'error', '-ss', '0.5', '-i', file, '-frames:v', '1', '-vf', 'scale=32:24', '-threads', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
        assert.equal(pixels.length, 32 * 24 * 3);
        item.decodedMean = pixels.reduce((sum, value) => sum + value, 0) / pixels.length;
        execFileSync('ffmpeg', ['-v', 'error', '-ss', '0.5', '-i', file, '-frames:v', '1', '-threads', '1', '-y', resolve(output, `${phase}-video-export.png`)]);
        assert.ok(item.decodedMean < 20, `Covered background is clear in the encoded file: mean ${item.decodedMean}`);
      } else {
        await page.goto(origin + '/mosaic/');
        const image = await page.evaluate(() => {
          const canvas = document.createElement('canvas');
          canvas.width = 240; canvas.height = 160;
          const ctx = canvas.getContext('2d');
          for (let y = 0; y < 160; y += 4) for (let x = 0; x < 240; x += 4) {
            ctx.fillStyle = (x / 4 + y / 4) % 2 ? '#fff' : '#000';
            ctx.fillRect(x, y, 4, 4);
          }
          return canvas.toDataURL('image/png').split(',')[1];
        });
        await page.locator('#imageUpload').setInputFiles({ name: 'drawn-checker.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
        await page.locator('#detectFacesBtn').waitFor({ state: 'visible', timeout: 90000 });
        await page.evaluate(async () => { if (window.faceapi?.tf) await faceapi.tf.setBackend('cpu'); });
        await page.locator('#rectangleToolBtn').click();
        await page.waitForTimeout(30);
        await page.locator('#selectionCanvas').scrollIntoViewIfNeeded();
        const box = await page.locator('#selectionCanvas').boundingBox();
        await page.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.8, { steps: 6 });
        await page.mouse.up();
        const coverDifference = () => page.evaluate(() => {
          const result = document.getElementById('pixelatedCanvas');
          const raw = document.createElement('canvas'); raw.width = result.width; raw.height = result.height;
          raw.getContext('2d').drawImage(document.getElementById('originalImage'), 0, 0, raw.width, raw.height);
          const a = raw.getContext('2d').getImageData(48, 48, 48, 48).data;
          const b = result.getContext('2d').getImageData(48, 48, 48, 48).data;
          let difference = 0;
          for (let i = 0; i < a.length; i += 4) difference += Math.abs(a[i] - b[i]);
          return difference / (a.length / 4);
        });
        item.beforeDifference = await coverDifference();
        assert.ok(item.beforeDifference > 30, 'The manual rectangle must cover the drawn pattern first');
        await page.screenshot({ path: resolve(output, `${phase}-mosaic-covered.png`), fullPage: true });
        await page.locator('#detectFacesBtn').click();
        await page.getByText('No faces detected.', { exact: true }).waitFor({ timeout: 90000 });
        await page.locator('#effectLevelRange').press('End');
        await page.waitForTimeout(250);
        item.afterDifference = await coverDifference();
        await page.screenshot({ path: resolve(output, `${phase}-mosaic-after-detection.png`), fullPage: true });
        assert.ok(item.afterDifference > 30, 'Detect Faces removed a manually covered area');
      }
      assert.deepEqual(item.errors, []);
      assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
      item.pass = true;
    } catch (error) {
      item.error = error.stack;
      item.status = await page.locator('body').innerText().catch(() => '');
      await page.screenshot({ path: resolve(output, `${phase}-${name}-failure.png`), fullPage: true }).catch(() => {});
    } finally {
      await context.close();
    }
    console.log(JSON.stringify(item));
  }
  assert.equal(results.cases.length, 2);
  await runExtra({ browser, createContext, origin, output, results });
} finally {
  await browser?.close();
  server.close();
  await writeFile(resolve(output, `${phase}-privacy.json`), JSON.stringify(results, null, 2) + '\n');
}
assert.equal(results.cases.length, 11);
assert.ok(results.cases.every((item) => item.pass));
