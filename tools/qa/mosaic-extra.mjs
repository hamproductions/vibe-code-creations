import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

async function draw(page, tool, region) {
  await page.locator('#selectionCanvas').scrollIntoViewIfNeeded();
  const box = await page.locator('#selectionCanvas').boundingBox();
  await page.mouse.move(box.x + box.width * region[0], box.y + box.height * region[1]);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * region[2], box.y + box.height * region[3], { steps: 8 });
  await page.mouse.up();
}

async function fingerprint(page) {
  return page.evaluate(async () => {
    const canvas = document.getElementById('pixelatedCanvas');
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data))).join(',');
  });
}

async function save(page, output, name) {
  const downloaded = page.waitForEvent('download', { timeout: 15000 });
  await page.locator('#downloadBtn').click();
  const download = await downloaded;
  const path = resolve(output, `${name}-saved.png`);
  await download.saveAs(path);
  return page.evaluate(async (encoded) => {
    const image = new Image(); image.src = 'data:image/png;base64,' + encoded; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    canvas.id = 'qa-saved-result'; canvas.style.display = 'none';
    canvas.getContext('2d').drawImage(image, 0, 0);
    document.getElementById(canvas.id)?.remove(); document.body.append(canvas);
    return { width: image.naturalWidth, height: image.naturalHeight };
  }, (await readFile(path)).toString('base64'));
}

async function difference(page, region, saved = false) {
  return page.evaluate(([region, saved]) => {
    const output = document.getElementById(saved ? 'qa-saved-result' : 'pixelatedCanvas');
    const raw = document.createElement('canvas'); raw.width = output.width; raw.height = output.height;
    raw.getContext('2d').drawImage(document.getElementById('originalImage'), 0, 0);
    const a = raw.getContext('2d').getImageData(...region).data;
    const b = output.getContext('2d').getImageData(...region).data;
    let total = 0;
    for (let i = 0; i < a.length; i++) total += Math.abs(a[i] - b[i]);
    return total / (a.length / 4);
  }, [region, saved]);
}

export async function runExtra({ browser, engine, origin, output, results }) {
  const names = ['edge', 'white', 'transparent', 'tile-boundary', 'wrong-blur', 'wrong-pixelate', 'wrong-pixelate-blur', 'cached-page', 'faces', 'manual-negative', 'text-after', ...(engine === 'webkit' ? ['text-before'] : [])];
  for (const name of names) {
    const item = { name, engine, errors: [], unwritten: [] };
    results.cases.push(item);
    const context = await browser.newContext({ viewport: { width: 1100, height: 900 }, serviceWorkers: 'allow' });
    await context.route('**/*', (route) => {
      const request = route.request(); const url = new URL(request.url());
      if (/googletagmanager|google-analytics|sentry|cloudflareinsights|error-tracking\.ham-san\.net/.test(url.href)) return route.abort();
      if (!['faces', 'manual-negative'].includes(name) && url.pathname.includes('/models/')) return route.abort();
      if (url.origin !== origin && !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
        item.unwritten.push(`${request.method()} ${url.origin}${url.pathname}`); return route.abort();
      }
      if (name === 'cached-page' && url.origin === origin && url.pathname === '/mosaic/')
        return route.fulfill({ status: 200, contentType: 'text/html', body: execFileSync('git', ['show', 'bd805fa:mosaic/index.html'], { encoding: 'utf8' }) });
      if (name === 'text-before' && url.origin === origin && url.pathname === '/mosaic/script.js')
        return route.fulfill({ status: 200, contentType: 'text/javascript', body: execFileSync('git', ['show', 'bd805fa:mosaic/script.js'], { encoding: 'utf8' }) });
      return route.continue();
    });
    await context.addInitScript(() => {
      window.qaShares = 0;
      Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { window.qaShares++; } });
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    });
    const page = await context.newPage(); page.setDefaultTimeout(15000);
    page.on('pageerror', (error) => item.errors.push(error.message));
    const downloads = []; page.on('download', (download) => downloads.push(download));
    try {
      await page.goto(origin + '/mosaic/');
      if (name === 'faces') await page.locator('#imageUpload').setInputFiles(process.env.MOSAIC_FACE);
      else {
        const data = await page.evaluate((kind) => {
          const canvas = document.createElement('canvas'); canvas.width = 240; canvas.height = 160;
          const ctx = canvas.getContext('2d');
          for (let y = 0; y < 160; y += 4) for (let x = 0; x < 240; x += 4) {
            if (kind === 'transparent' && x < 24) continue;
            ctx.fillStyle = kind === 'white' || (x / 4 + y / 4) % 2 ? '#fff' : '#000';
            ctx.globalAlpha = kind === 'transparent' && x < 80 ? 0.5 : 1;
            ctx.fillRect(x, y, 4, 4);
          }
          if (kind.startsWith('text-')) {
            ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 240, 160);
            ctx.fillStyle = '#000'; ctx.font = 'bold 24px sans-serif'; ctx.fillText('PRIVATE 1234', 20, 90);
          }
          if (kind === 'tile-boundary') {
            ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 240, 160);
            ctx.fillStyle = 'rgb(239,239,239)'; ctx.fillRect(7, 80, 1, 1);
          }
          return canvas.toDataURL('image/png').split(',')[1];
        }, name);
        await page.locator('#imageUpload').setInputFiles({ name: `${name}.png`, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') });
      }
      await page.locator('#pixelatedCanvas').waitFor({ state: 'visible' });
      const tool = name === 'undo-rotation' ? 'brush' : 'rectangle';
      await page.locator(`#${tool}ToolBtn`).click();
      if (tool === 'brush') await page.locator('#brushSizeRange').press('End');
      await page.locator('#censorType').selectOption(name.startsWith('wrong-') ? name.slice(6) : name === 'faces' ? 'pixelate' : 'blur');
      await page.locator('#effectLevelRange').fill('100');
      const region = name === 'tile-boundary' ? [0.001, 0.001, 0.999, 0.999] : name.startsWith('text-') ? [0.05, 0.2, 0.95, 0.8] : name === 'edge' ? [0.001, 0.001, 0.4, 0.6] : name === 'faces' ? [0.1, 0.7, 0.25, 0.85] : tool === 'brush' ? [0.2, 0.5, 0.7, 0.5] : [0.1, 0.2, 0.4, 0.8];
      await draw(page, tool, region);
      if (name.startsWith('wrong-')) {
        await draw(page, tool, [0.6, 0.2, 0.9, 0.8]);
        await page.evaluate(() => {
          const put = CanvasRenderingContext2D.prototype.putImageData;
          CanvasRenderingContext2D.prototype.putImageData = function (...args) {
            const value = put.apply(this, args);
            if (this.canvas.id === 'pixelatedCanvas') {
              const raw = document.createElement('canvas'); raw.width = this.canvas.width; raw.height = this.canvas.height;
              raw.getContext('2d').drawImage(document.getElementById('originalImage'), 0, 0);
              put.call(this, raw.getContext('2d').getImageData(144, 32, 72, 96), 144, 32);
            }
            return value;
          };
        });
        await page.locator('#downloadBtn').click();
        await page.locator('#messageText').filter({ hasText: 'was not obscured' }).waitFor();
        assert.equal(downloads.length, 0);
        assert.ok(await difference(page, [30, 40, 40, 40]) > 10, 'The other cover must still work');
        assert.equal(await difference(page, [150, 40, 40, 40]), 0, 'Only one cover was deliberately broken');
        await page.locator('#closeMessageBtn').click();
        await page.locator('#shareBtn').click();
        await page.locator('#messageText').filter({ hasText: 'was not obscured' }).waitFor();
        assert.equal(await page.evaluate(() => window.qaShares), 0);
        item.refusedDownloadAndShare = true;
      } else if (name === 'faces' || name === 'manual-negative') {
        await page.locator('#detectFacesBtn').waitFor({ state: 'visible', timeout: 90000 });
        await page.evaluate(async () => {
          await faceapi.tf.setBackend('cpu');
          const detect = faceapi.detectAllFaces.bind(faceapi);
          faceapi.detectAllFaces = (...args) => detect(...args).then((detections) => {
            window.qaBoxes = detections.map(({ box }) => ({ x: box.x, y: box.y, width: box.width, height: box.height }));
            return detections;
          });
        });
        const before = await fingerprint(page);
        await page.locator('#detectFacesBtn').click();
        await page.waitForFunction(() => Array.isArray(window.qaBoxes), undefined, { timeout: 90000 });
        item.detected = await page.evaluate(() => window.qaBoxes.length);
        await save(page, output, `${engine}-${name}`);
        if (name === 'manual-negative') {
          assert.equal(item.detected, 0);
          assert.equal(await fingerprint(page), before);
          assert.ok(await difference(page, [30, 40, 40, 40], true) > 10);
        } else {
          assert.ok(item.detected > 0);
          item.faceBlock = await page.evaluate(() => {
            const box = window.qaBoxes[0]; const image = document.getElementById('originalImage');
            const paddedWidth = box.width * 1.4; const paddedHeight = box.height * 1.4;
            const x = Math.max(0, Math.floor(box.x + box.width / 2 - paddedWidth / 2));
            const y = Math.max(0, Math.floor(box.y + box.height / 2 - paddedHeight * 0.65));
            const width = Math.min(100, Math.min(image.naturalWidth, Math.ceil(box.x + box.width / 2 + paddedWidth / 2)) - x);
            const height = Math.min(100, Math.min(image.naturalHeight, Math.ceil(box.y + box.height / 2 + paddedHeight * 0.35)) - y);
            const raw = document.createElement('canvas'); raw.width = image.naturalWidth; raw.height = image.naturalHeight;
            raw.getContext('2d').drawImage(image, 0, 0);
            const data = raw.getContext('2d').getImageData(x, y, width, height).data;
            const sums = [0, 0, 0];
            for (let i = 0; i < data.length; i += 4) for (let channel = 0; channel < 3; channel++) sums[channel] += data[i + channel];
            const expected = sums.map((sum) => Math.floor(sum / (width * height)));
            const actual = Array.from(document.getElementById('qa-saved-result').getContext('2d').getImageData(x + 1, y + 1, 1, 1).data).slice(0, 3);
            return { x, y, width, height, expected, actual };
          });
          assert.deepEqual(item.faceBlock.actual, item.faceBlock.expected, 'Face pixels must hold the calculated average');
          assert.ok(await difference(page, [60, 380, 30, 30], true) > 10, 'Manual cover must survive native detection');
          await page.locator('#undoBtn').click();
          await page.waitForFunction(() => !document.getElementById('undoBtn').disabled);
          assert.equal(await fingerprint(page), before);
        }
      } else {
        if (name === 'undo-tool') {
          const before = await fingerprint(page);
          await page.locator('#brushToolBtn').click();
          await page.locator('#undoBtn').click();
          await page.waitForFunction(() => !document.getElementById('undoBtn').disabled);
          assert.equal(await fingerprint(page), before);
        }
        if (name === 'undo-rotation') {
          await page.setViewportSize({ width: 390, height: 844 });
          await page.waitForTimeout(400);
          await draw(page, tool, [0.2, 0.8, 0.7, 0.8]);
          for (let index = 0; index < 2; index++) {
            await page.locator('#undoBtn').click();
            await page.waitForFunction(() => !document.getElementById('undoBtn').disabled);
          }
        }
        item.saved = await save(page, output, `${engine}-${name}`);
        assert.equal(item.saved.width, 240); assert.equal(item.saved.height, 160);
        if (name === 'tile-boundary') {
          const originalCheck = execFileSync('git', ['show', 'dfee5d0:mosaic/cover-check.js'], { encoding: 'utf8' });
          item.beforeRefused = await page.evaluate(async (code) => {
            const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
            const { checkCover } = await import(url); URL.revokeObjectURL(url);
            const canvas = document.getElementById('qa-saved-result');
            const actual = canvas.getContext('2d').getImageData(0, 0, 240, 160).data;
            const raw = document.createElement('canvas'); raw.width = 240; raw.height = 160;
            raw.getContext('2d').drawImage(document.getElementById('originalImage'), 0, 0);
            const source = raw.getContext('2d').getImageData(0, 0, 240, 160).data;
            if (actual[(80 * 240 + 7) * 4] !== 255) throw new Error('The faint detail must have been removed by the actual blur');
            return !checkCover(source, actual, (function* () { for (let i = 0; i < 240 * 160; i++) yield i; })(), 240, () => true);
          }, originalCheck);
          if (engine === 'webkit') assert.equal(item.beforeRefused, true, 'The previous checker must reproduce its tile-boundary rejection');
        } else if (name === 'text-before') {
          assert.equal(await difference(page, [30, 60, 180, 40], true), 0);
          item.baselineUnchanged = true;
        } else if (name === 'text-after') assert.ok(await difference(page, [30, 60, 180, 40], true) > 10);
        else if (name === 'white') assert.equal(await difference(page, [30, 40, 40, 40], true), 0);
        else assert.ok(await difference(page, name === 'undo-rotation' ? [108, 76, 16, 8] : [30, 40, 40, 40], true) > 10);
        if (name === 'transparent') {
          assert.equal(await page.evaluate(() => document.getElementById('qa-saved-result').getContext('2d').getImageData(0, 120, 1, 1).data[3]), 0);
          assert.equal(await page.evaluate(() => document.getElementById('qa-saved-result').getContext('2d').getImageData(40, 140, 1, 1).data[3]), 128);
        }
      }
      assert.deepEqual(item.errors, []);
      assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
      await page.screenshot({ path: resolve(output, `${engine}-${name}-page.png`), fullPage: true });
      item.pass = true;
    } catch (error) {
      item.error = error.stack;
      item.status = await page.locator('body').innerText().catch(() => '');
      await page.screenshot({ path: resolve(output, `${engine}-${name}-failed.png`), fullPage: true }).catch(() => {});
    } finally { await context.close(); }
    console.log(JSON.stringify(item));
  }
}
