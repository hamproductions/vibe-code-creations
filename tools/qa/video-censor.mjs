import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';

const engines = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const engine = process.env.VIDEO_ENGINE ?? 'chromium';
const root = resolve('.');
const output = resolve('qa-results', engine);
await mkdir(output, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webm': 'video/webm' };
const server = createServer(async (request, response) => {
  let file = resolve(root, '.' + new URL(request.url, 'http://localhost').pathname);
  if (!file.startsWith(root + '/')) { response.writeHead(403); return response.end(); }
  try {
    if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html');
    response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(await readFile(file));
  } catch { response.writeHead(404); response.end(); }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const results = { at: new Date().toISOString(), engine, media: 'Generated silent clips and public-domain NASA astronaut, documented by scikit-image.data.astronaut. No private footage.', cases: [] };
const browser = await engines[engine].launch({ headless: true, ...(engine === 'chromium' ? { args: ['--mute-audio', '--use-mock-keychain', '--password-store=basic', '--autoplay-policy=no-user-gesture-required'] } : {}) });
try {
  for (const name of ['no-person', 'brief-person', 'moving-person']) {
    const item = { name, browser: browser.version(), errors: [], blockedWrites: [], assets: [] };
    results.cases.push(item);
    const context = await browser.newContext({ viewport: { width: 1100, height: 900 }, serviceWorkers: 'block' });
    await context.route('**/*', (route) => {
      const request = route.request(); const url = new URL(request.url());
      if (url.origin !== origin && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
        item.blockedWrites.push(`${request.method()} ${url.origin}${url.pathname}`); return route.abort();
      }
      if (/googletagmanager|google-analytics|sentry|cloudflareinsights|error-tracking\.ham-san\.net/.test(url.href)) return route.abort();
      return route.continue();
    });
    await context.addInitScript(({ delay }) => {
      const NativeRecorder = window.MediaRecorder;
      window.__recordings = [];
      window.MediaRecorder = new Proxy(NativeRecorder, {
        construct(Target, args) {
          const recorder = new Target(...args);
          const recording = { chunks: [], mimeType: recorder.mimeType };
          window.__recordings.push(recording);
          recorder.addEventListener('start', () => { recording.startedAt = performance.now(); });
          recorder.addEventListener('dataavailable', (event) => { if (event.data.size) recording.chunks.push(event.data); });
          recorder.addEventListener('stop', () => { recording.stoppedAt = performance.now(); });
          if (delay) {
            const start = recorder.start.bind(recorder);
            recorder.start = (...parameters) => setTimeout(() => start(...parameters), delay);
          }
          return recorder;
        }
      });
    }, { delay: name === 'moving-person' ? 150 : 0 });
    const page = await context.newPage(); page.setDefaultTimeout(30000);
    page.on('pageerror', (error) => item.errors.push(error.message));
    const assets = [];
    page.on('response', (response) => {
      if (new URL(response.url()).pathname === '/video-censor/app.js')
        assets.push(response.body().then((bytes) => item.assets.push({ url: response.url(), sha256: createHash('sha256').update(bytes).digest('hex') })));
    });
    const downloads = [];
    page.on('download', (download) => downloads.push(download));
    const startedAt = Date.now();
    try {
      await page.goto(origin + '/video-censor/');
      await page.locator('#video-input').setInputFiles(resolve(process.env.VIDEO_FIXTURES, `${name}.webm`));
      await page.waitForFunction(() => !document.getElementById('render-button')?.disabled);
      await page.locator('select').nth(0).selectOption('human');
      await page.locator('select').nth(2).selectOption('selfie');
      await page.waitForFunction(() => document.getElementById('model-status')?.textContent === 'Model ready.', undefined, { timeout: 90000 });
      await page.locator('select').nth(1).selectOption('black');
      await page.locator('select').nth(3).selectOption('input');
      await page.evaluate(() => {
        window.__witness = [];
        const source = document.createElement('canvas'); source.width = 64; source.height = 48;
        const rendered = document.createElement('canvas'); rendered.width = 64; rendered.height = 48;
        window.__witnessTimer = setInterval(() => {
          const video = document.getElementById('source-video');
          if (!document.getElementById('cancel-button') || video.paused || video.currentTime < 0.5) return;
          source.getContext('2d').drawImage(video, 0, 0, 64, 48);
          rendered.getContext('2d').drawImage(document.getElementById('output-canvas'), 0, 0, 64, 48);
          const a = source.getContext('2d').getImageData(0, 0, 64, 48).data;
          const b = rendered.getContext('2d').getImageData(0, 0, 64, 48).data;
          let changed = 0;
          for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 90) changed++;
          window.__witness.push({ at: video.currentTime, changed: changed / (64 * 48) });
        }, 500);
      });
      await page.locator('#render-button').click();
      if (name === 'brief-person') {
        await page.waitForFunction(() => document.getElementById('source-video').currentTime >= 55, undefined, { timeout: 90000 });
        const png = await page.locator('#output-canvas').evaluate((canvas) => canvas.toDataURL().split(',')[1]);
        await writeFile(resolve(output, `${name}-rendered-at55.png`), Buffer.from(png, 'base64'));
      }
      await page.waitForFunction(() => /File saved\.|No file was saved\./.test(document.getElementById('model-status')?.textContent ?? ''), undefined, { timeout: 420000 });
      item.status = await page.locator('#model-status').innerText();
      item.witness = await page.evaluate(() => { clearInterval(window.__witnessTimer); return window.__witness; });
      const recording = await page.evaluate(async () => {
        const value = window.__recordings.at(-1);
        const blob = new Blob(value.chunks, { type: value.mimeType });
        const encoded = await new Promise((done) => { const reader = new FileReader(); reader.onload = () => done(reader.result.slice(reader.result.lastIndexOf(',') + 1)); reader.readAsDataURL(blob); });
        return { encoded, mimeType: value.mimeType, duration: (value.stoppedAt - value.startedAt) / 1000 };
      });
      const recorded = resolve(output, `${name}-native-recording.${recording.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
      await writeFile(recorded, Buffer.from(recording.encoded, 'base64'));
      item.recorderDuration = recording.duration;
      item.downloads = downloads.length;
      for (const [i, download] of downloads.entries()) await download.saveAs(resolve(output, `${name}-offered-${i}-${download.suggestedFilename()}`));
      item.decoded = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height', '-of', 'json', recorded], { encoding: 'utf8' }));
      execFileSync('ffmpeg', ['-v', 'error', '-ss', name === 'brief-person' ? '55' : '2', '-i', recorded, '-frames:v', '1', '-threads', '1', '-y', resolve(output, `${name}-encoded.png`)]);
      await page.screenshot({ path: resolve(output, `${name}-page.png`), fullPage: true });
      await Promise.all(assets);
      assert.equal(item.assets[0].sha256, createHash('sha256').update(await readFile(resolve('video-censor/app.js'))).digest('hex'));
      assert.deepEqual(item.errors, []); assert.deepEqual(item.blockedWrites, []);
      if (name === 'no-person') assert.ok(item.witness.every((frame) => frame.changed < 0.02));
      else assert.ok(item.witness.some((frame) => frame.changed > 0.05 && (name !== 'brief-person' || (frame.at > 41 && frame.at < 71))), 'Real segmentation must cover the public-domain person');
      assert.equal(downloads.length, 1, item.status);
      assert.equal(item.status, 'Export checked. File saved.');
      item.pass = true;
    } catch (error) {
      item.error = error.stack; item.status = await page.locator('#model-status').innerText().catch(() => '');
      await page.screenshot({ path: resolve(output, `${name}-failed.png`), fullPage: true }).catch(() => {});
    } finally { await context.close(); }
    item.elapsedSeconds = (Date.now() - startedAt) / 1000;
    console.log(JSON.stringify(item));
  }
} finally {
  await browser.close(); server.close(); results.finishedAt = new Date().toISOString();
  await writeFile(resolve(output, 'video-censor.json'), JSON.stringify(results, null, 2) + '\n');
}
assert.equal(results.cases.length, 3); assert.ok(results.cases.every((item) => item.pass));
