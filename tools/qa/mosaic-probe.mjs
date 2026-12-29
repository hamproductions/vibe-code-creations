import { createServer } from 'node:http';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function probeMosaicNavigation(browser) {
  const workspace = process.cwd();
  const output = new URL('./qa-results/', pathToFileURL(workspace + '/'));
  await mkdir(output, { recursive: true });
  const source = resolve(workspace, 'mosaic');
  let mode = 'patched';
  const requests = [];
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
  const prefix = '/vibe-code-creations/mosaic/';
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, origin);
    requests.push({ mode, path: url.pathname, method: request.method });
    if (url.pathname.includes('/lib/models/')) {
      response.writeHead(503, { 'content-type': 'text/plain' });
      return response.end('Face detection is excluded from this share-target check');
    }
    if (request.method === 'POST') {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      requests.at(-1).body = Buffer.concat(chunks).toString();
      response.writeHead(405, { 'content-type': 'text/plain' });
      return response.end('Method Not Allowed');
    }
    if (url.pathname === '/share-source/') {
      response.writeHead(200, { 'content-type': 'text/html' });
      return response.end('<!doctype html><meta charset="utf-8"><title>Share source</title>');
    }
    if (!url.pathname.startsWith(prefix)) {
      response.writeHead(404);
      return response.end('Not found');
    }
    const relative = decodeURIComponent(url.pathname.slice(prefix.length)) || 'index.html';
    for (const directory of [source]) {
      const path = resolve(directory, relative);
      if (!path.startsWith(directory + '/')) continue;
      try {
        if (!(await stat(path)).isFile()) continue;
        response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
        return response.end(await readFile(path));
      } catch {}
    }
    response.writeHead(404);
    response.end('Not found');
  });
  if (!process.env.MOSAIC_LIVE_ORIGIN) await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const origin = process.env.MOSAIC_LIVE_ORIGIN ?? ('http://127.0.0.1:' + server.address().port);
  const result = { at: new Date().toISOString(), origin, browser: browser.browserType().name(), version: browser.version(), interception: 'models-and-telemetry-only', cases: [] };
  try {
    for (const version of ['patched', 'patched-closed']) {
      mode = version;
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      context.setDefaultTimeout(15000);
      await context.route(/googletagmanager|google-analytics|error-tracking|sentry\.io/, (route) => route.abort());
      await context.route('**/lib/models/**', (route) => route.abort());
      await context.addInitScript(() => { document.addEventListener('change', (event) => { if (event.target.id === 'imageUpload') window.qaReceivedName = event.target.files?.[0]?.name; }, true); });
      let page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const record = { version, diagnostics: [] };
      const observe = (page) => {
        page.on('console', (message) => {
          if (message.type() === 'error' || message.type() === 'warning') record.diagnostics.push({ console: message.text() });
        });
        page.on('requestfailed', (request) => record.diagnostics.push({ failed: request.url(), reason: request.failure()?.errorText }));
        page.on('response', (response) => {
          if (response.status() >= 400 || response.url().includes('shared-images/')) record.diagnostics.push({ response: response.url(), status: response.status() });
        });
      };
      observe(page);
      result.cases.push(record);
      try {
        await page.goto(origin + prefix);
        await page.evaluate(async () => { await navigator.serviceWorker.ready; });
        await page.waitForFunction(() => navigator.serviceWorker.controller);
        await page.evaluate(() => caches.open('neighbor-canary'));
        if (version === 'patched') {
          record.storageAndError = await page.evaluate(async (target) => {
            const cache = await caches.open('mosaic-shares-v1');
            const stale = new URL('shared-images/expired-probe', location.href);
            await cache.put(stale, new Response('old image', { headers: { 'X-Shared-At': String(Date.now() - 600000) } }));
            let malformed;
            try {
              const response = await fetch(target, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'invalid share body' });
              malformed = { status: response.status, url: response.url };
            } catch (error) {
              malformed = { error: error.message };
            }
            return { malformed, staleBeforeNavigation: Boolean(await cache.match(stale)) };
          }, prefix);
          await page.reload({ waitUntil: 'load' });
          record.storageAndError.staleAfterNavigation = await page.evaluate(async () => Boolean(await (await caches.open('mosaic-shares-v1')).match(new URL('shared-images/expired-probe', location.href))));
        }
        if (version === 'patched-closed') {
          await page.close();
          page = await context.newPage();
          page.on('pageerror', (error) => errors.push(error.message));
          observe(page);
          await page.goto(origin + (process.env.MOSAIC_LIVE_ORIGIN ? '/vibe-code-creations/' : '/share-source/'));
        }
        const navigation = page.waitForNavigation({ waitUntil: 'load' });
        record.form = await page.evaluate(async ({ target, name, kind }) => {
          const form = document.createElement('form');
          form.action = target;
          form.method = 'POST';
          form.enctype = 'multipart/form-data';
          const input = document.createElement('input');
          input.type = 'file';
          input.name = 'shared_image';
          const transfer = new DataTransfer();
          let blob;
          if (kind === 'png') {
            const canvas = document.createElement('canvas');
            canvas.width = 240;
            canvas.height = 160;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#8dd5ff'; ctx.fillRect(0, 0, 240, 160);
            ctx.fillStyle = '#ffe46b'; ctx.beginPath(); ctx.arc(190, 35, 19, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#268259'; ctx.beginPath(); ctx.moveTo(0, 160); ctx.lineTo(80, 50); ctx.lineTo(160, 160); ctx.fill();
            ctx.fillStyle = '#47a873'; ctx.beginPath(); ctx.moveTo(80, 160); ctx.lineTo(160, 75); ctx.lineTo(240, 160); ctx.fill();
            blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
          } else {
            blob = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160"><rect width="240" height="160" fill="#8dd5ff"/><circle cx="190" cy="35" r="19" fill="#ffe46b"/><path d="M0 160L80 50l80 110z" fill="#268259"/><path d="M80 160l80-85 80 85z" fill="#47a873"/></svg>'], { type: 'image/svg+xml' });
          }
          const file = new File([blob], name, { type: blob.type });
          const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
          transfer.items.add(file);
          input.files = transfer.files;
          const text = document.createElement('input'); text.name = 'text'; text.value = '写真とภาพ'; form.append(text);
          form.append(input);
          document.body.append(form);
          const value = new FormData(form).get('shared_image');
          const encoded = new Request(form.action, { method: 'POST', body: new FormData(form) });
          const raw = await encoded.arrayBuffer();
          const parsed = (await new Response(raw, { headers: encoded.headers }).formData()).get('shared_image');
          const nativeMultipart = { kind: typeof parsed, file: parsed instanceof File, name: parsed?.name };
          const detail = { name: value?.name, size: value?.size, type: value?.type, file: value instanceof File, hash, nativeMultipart };
          form.submit();
          return detail;
        }, { target: prefix, name: process.env.MOSAIC_FILENAME ?? '写真-ภาพ.svg', kind: process.env.MOSAIC_IMAGE_KIND ?? 'svg' });
        const response = await navigation;
        record.response = { status: response?.status(), url: page.url() };
        if (response?.status() === 200) {
          try {
            await page.waitForFunction(() => document.getElementById('originalImage')?.naturalWidth > 0, null, { timeout: 5000 });
          } catch (error) {
            record.imageWait = error.message;
          }
        }
        record.image = await page.evaluate(() => {
          const image = document.getElementById('originalImage');
          return { present: Boolean(image), width: image?.naturalWidth ?? 0, height: image?.naturalHeight ?? 0, hidden: image?.classList.contains('hidden') ?? true };
        });
        record.received = await page.evaluate(async () => { const image = document.getElementById('originalImage'); if (!image?.naturalWidth) return null; const bytes = Uint8Array.from(atob(image.src.split(',')[1]), (c) => c.charCodeAt(0)); const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((byte) => byte.toString(16).padStart(2, '0')).join(''); return { name: window.qaReceivedName, hash }; });
        record.finalUrl = page.url();
        record.errors = errors;
        record.uploadName = await page.locator('#imageUpload').evaluate((input) => input.files?.[0]?.name ?? null).catch(() => null);
        record.caches = await page.evaluate(async () => ({ names: await caches.keys(), pending: await caches.has('mosaic-shares-v1') ? (await (await caches.open('mosaic-shares-v1')).keys()).length : 0 }));
        await page.screenshot({ path: new URL(`${process.env.MOSAIC_LABEL ?? ""}${version}-navigation.png`, output).pathname, fullPage: true });
      } catch (error) {
        record.error = error.message;
      } finally {
        record.errors = errors;
        record.currentUrl = page.url();
        await context.close();
      }
    }
  } finally {
    if (server.listening) server.close();
    result.requests = requests;
    await writeFile(new URL((process.env.MOSAIC_LABEL ?? '') + 'navigation-runtime.json', output), JSON.stringify(result, null, 2) + '\n');
  }
  return result;
}
