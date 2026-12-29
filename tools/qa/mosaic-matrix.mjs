const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
import { mkdir, writeFile } from 'node:fs/promises';
import { statfsSync } from 'node:fs';
import { probeMosaicNavigation } from './mosaic-probe.mjs';

const result = { at: new Date().toISOString(), engines: [] };
await mkdir(process.cwd() + '/qa-results', { recursive: true });
let browser;
const deadline = setTimeout(() => { void browser?.close(); }, 8 * 60 * 1000);
try {
  for (const engine of ['Chromium', 'WebKit']) {
    browser = engine === 'WebKit' ? await webkit.launch({ headless: true }) : await chromium.launch({ headless: true, args: ['--use-mock-keychain', '--password-store=basic', '--mute-audio'] });
    const record = { engine, version: browser.version(), images: [] };
    result.engines.push(record);
    for (const [label, kind, name] of [['svg', 'svg', '写真-ภาพ.svg'], ['png', 'png', '写真-ภาพ.png'], ['quote', 'png', '写真 "A".png'], ['percent', 'png', '写真 %22A%22.png']]) {
      const disk = statfsSync(process.cwd());
      if (process.env.CI !== 'true' && disk.bavail * disk.bsize < 10 * 2 ** 30) throw new Error('Disk fell below the 10 GiB minimum');
      process.env.MOSAIC_IMAGE_KIND = kind;
      process.env.MOSAIC_FILENAME = name;
      process.env.MOSAIC_LABEL = `${engine.toLowerCase()}-${label}-`;
      process.env.MOSAIC_SKIP_ORIGINAL = '1';
      const proof = await probeMosaicNavigation(browser);
      const wireName = name.replace(/\r/g, '%0D').replace(/\n/g, '%0A').replace(/"/g, '%22');
      const item = { label, kind, name, wireName, cases: proof.cases };
      item.pass = proof.cases.every((entry) => entry.image?.width === 240 && entry.image?.height === 160 && !entry.image.hidden && entry.received?.hash === entry.form?.hash && entry.received?.name === wireName && entry.caches?.pending === 0 && entry.caches.names.includes('neighbor-canary') && !entry.errors?.length);
      record.images.push(item);
      console.log(JSON.stringify({ engine, label, pass: item.pass, cases: item.cases }));
    }
    await browser.close();
    browser = undefined;
  }
} finally {
  clearTimeout(deadline);
  await browser?.close();
  await writeFile(process.cwd() + '/qa-results/unicode-matrix.json', JSON.stringify(result, null, 2) + '\n');
}
if (result.engines.length !== 2 || result.engines.some((engine) => engine.images.length !== 4 || engine.images.some((image) => !image.pass))) process.exitCode = 1;
