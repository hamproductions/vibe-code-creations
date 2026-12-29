import assert from 'node:assert/strict';
import { resolve } from 'node:path';

export async function runExtra({ browser, createContext, origin, output, results }) {
  const cases = ['video-pixelate', 'video-blur', 'video-wrong-stream', 'video-render-error', 'video-cancel-repeat', 'mosaic-brush-negative', 'mosaic-detection-error', 'mosaic-rectangle-positive', 'mosaic-brush-positive'];
  for (const name of cases) {
    const item = { name, browser: browser.version(), errors: [], unwritten: [] };
    results.cases.push(item);
    const context = await createContext(item);
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', (error) => item.errors.push(error.message));
    const downloads = [];
    page.on('download', (download) => downloads.push(download));
    try {
      if (name.startsWith('video')) {
        await page.goto(origin + '/video-censor/');
        await page.locator('#video-input').setInputFiles(process.env.PRIVACY_VIDEO);
        await page.waitForFunction(() => !document.getElementById('render-button')?.disabled);
        await page.locator('select').nth(1).selectOption(name === 'video-pixelate' ? 'pixelate' : name === 'video-blur' ? 'blur' : 'black');
        if (name === 'video-wrong-stream') {
          await page.evaluate(() => {
            const original = HTMLCanvasElement.prototype.captureStream;
            HTMLCanvasElement.prototype.captureStream = function (...args) {
              if (this.id !== 'output-canvas') return original.apply(this, args);
              const raw = document.createElement('canvas');
              raw.width = this.width; raw.height = this.height;
              const draw = () => {
                raw.getContext('2d').drawImage(document.getElementById('source-video'), 0, 0);
                requestAnimationFrame(draw);
              };
              draw();
              return original.apply(raw, args);
            };
          });
        }
        if (name === 'video-render-error') {
          await page.evaluate(() => {
            const original = CanvasRenderingContext2D.prototype.drawImage;
            let failed = false;
            CanvasRenderingContext2D.prototype.drawImage = function (...args) {
              if (!failed && this.canvas.id === 'output-canvas' && document.getElementById('cancel-button')) {
                failed = true;
                throw new Error('Deliberate renderer failure for the isolated privacy test');
              }
              return original.apply(this, args);
            };
          });
        }
        await page.locator('#render-button').click();
        if (name === 'video-cancel-repeat') {
          await page.locator('#cancel-button').click();
          await page.locator('#render-button').waitFor();
          assert.equal(downloads.length, 0);
          await page.locator('#render-button').click();
        }
        if (['video-wrong-stream', 'video-render-error'].includes(name)) {
          await page.locator('#model-status').filter({ hasText: 'Export check failed. No file was saved.' }).waitFor({ timeout: 30000 });
          assert.equal(downloads.length, 0, 'Unsafe output must never be offered');
          item.refused = await page.locator('#model-status').innerText();
        } else {
          await page.locator('#model-status').filter({ hasText: 'Export checked. File saved.' }).waitFor({ timeout: 30000 });
          assert.equal(downloads.length, 1);
          await downloads[0].saveAs(resolve(output, `${name}-${downloads[0].suggestedFilename()}`));
        }
        await page.locator('#render-button').waitFor();
        assert.equal(await page.locator('#video-input').isDisabled(), false);
      } else {
        await page.goto(origin + '/mosaic/');
        if (name.includes('positive')) {
          await page.locator('#imageUpload').setInputFiles(process.env.PRIVACY_FACE);
        } else {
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
        }
        await page.locator('#detectFacesBtn').waitFor({ state: 'visible', timeout: 90000 });
        await page.evaluate(async () => { if (window.faceapi?.tf) await faceapi.tf.setBackend('cpu'); });
        const rectangle = name.includes('rectangle') || name.includes('error');
        await page.locator(rectangle ? '#rectangleToolBtn' : '#brushToolBtn').click();
        await page.locator('#selectionCanvas').scrollIntoViewIfNeeded();
        const box = await page.locator('#selectionCanvas').boundingBox();
        await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.7);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.85, { steps: 6 });
        await page.mouse.up();
        const pixels = () => page.evaluate(() => {
          const canvas = document.getElementById('pixelatedCanvas');
          return Array.from(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data);
        });
        const before = await pixels();
        if (name === 'mosaic-detection-error') {
          await page.evaluate(() => { faceapi.detectAllFaces = () => { throw new Error('Deliberate detector failure for the isolated privacy test'); }; });
        }
        await page.locator('#detectFacesBtn').click();
        if (name.includes('positive')) {
          await page.getByText(/Detected [1-9]\d* face\(s\)\./).waitFor({ timeout: 90000 });
          item.detected = await page.locator('#toast-message').innerText();
          const after = await pixels();
          assert.notDeepEqual(after, before, 'Native detection must add a cover');
          const width = await page.locator('#pixelatedCanvas').evaluate((canvas) => canvas.width);
          const height = await page.locator('#pixelatedCanvas').evaluate((canvas) => canvas.height);
          for (let y = Math.ceil(height * 0.72); y < height * 0.8; y++) {
            const start = (y * width + Math.ceil(width * 0.15)) * 4;
            const end = (y * width + Math.floor(width * 0.2)) * 4;
            assert.deepEqual(after.slice(start, end), before.slice(start, end), 'Detected faces must preserve manual covers elsewhere');
          }
          await page.screenshot({ path: resolve(output, `${name}.png`), fullPage: true });
          await page.locator('#undoBtn').click();
          await page.waitForFunction(() => !document.getElementById('detectFacesBtn').disabled);
          assert.deepEqual(await pixels(), before, 'Undo must restore the manual cover');
        } else {
          await page.getByText(name.includes('error') ? 'Error during face detection. Check console for details.' : 'No faces detected.', { exact: true }).waitFor({ timeout: 90000 });
          assert.deepEqual(await pixels(), before, 'Detection must preserve every manually covered pixel');
          await page.locator('#effectLevelRange').press('End');
          item.coverDifference = await page.evaluate(() => {
            const canvas = document.getElementById('pixelatedCanvas');
            const raw = document.createElement('canvas'); raw.width = canvas.width; raw.height = canvas.height;
            raw.getContext('2d').drawImage(document.getElementById('originalImage'), 0, 0, raw.width, raw.height);
            const a = raw.getContext('2d').getImageData(36, 120, 4, 4).data;
            const b = canvas.getContext('2d').getImageData(36, 120, 4, 4).data;
            let difference = 0;
            for (let i = 0; i < a.length; i += 4) difference += Math.abs(a[i] - b[i]);
            return difference / (a.length / 4);
          });
          assert.ok(item.coverDifference > 20, 'The manual cover must persist through another edit');
        }
      }
      assert.deepEqual(item.errors, []);
      assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
      item.pass = true;
    } catch (error) {
      item.error = error.stack;
      item.status = await page.locator('body').innerText().catch(() => '');
      await page.screenshot({ path: resolve(output, `${name}-failure.png`), fullPage: true }).catch(() => {});
    } finally {
      await context.close();
    }
    console.log(JSON.stringify(item));
  }
}
