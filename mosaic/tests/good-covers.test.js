import assert from 'node:assert/strict';
import test from 'node:test';
import { makeCanvas } from './fake-page.js';
import { applyCovers } from '../effects.js';

globalThis.document = { createElement: () => makeCanvas() };

// drawn from fixed numbers, so every run sees the same pictures
let seed = 11;
const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
const [WIDTH, HEIGHT] = [160, 120];
const PICTURES = {
  'flat colours': () => {
    const shapes = Array.from({ length: 10 }, () => ({ x: random(WIDTH), y: random(HEIGHT), w: 6 + random(40), h: 6 + random(30), c: [random(256), random(256), random(256)] }));
    return (x, y) => shapes.findLast((s) => Math.abs(x - s.x) < s.w && Math.abs(y - s.y) < s.h)?.c ?? [250, 250, 250];
  },
  'chat screenshot': () => {
    const bubbles = [15, 50, 85].map((y) => ({ y: y + random(6), x: 6 + random(40), w: 70 + random(40), c: random(2) ? [6, 199, 85] : [235, 235, 235] }));
    return (x, y) => {
      const b = bubbles.find((one) => x >= one.x && x < one.x + one.w && y >= one.y && y < one.y + 26);
      return !b ? [255, 255, 255] : y >= b.y + 8 && y < b.y + 18 && (x * 5 + y * 3 + (x >> 2)) % 7 < 3 ? [17, 17, 17] : b.c;
    };
  },
  'code on white': () => {
    const bits = Array.from({ length: 400 }, () => random(2));
    return (x, y) => (x >= 30 && y >= 10 && x < 130 && y < 110 && bits[Math.floor((y - 10) / 5) * 20 + Math.floor((x - 30) / 5)] ? [0, 0, 0] : [255, 255, 255]);
  },
  'sky with haze': () => {
    const [far, slope] = [90 + random(60), 6 + random(10)];
    return (x, y) => [far + y / slope + (y / 40) ** 2, 130 + y / slope, 225 - x / 40];
  },
  'soft faces': () => {
    const faces = Array.from({ length: 3 }, () => ({ x: random(WIDTH), y: random(HEIGHT), r: 15 + random(25) }));
    return (x, y) => { const light = faces.reduce((sum, f) => sum + 90 * Math.exp(-((x - f.x) ** 2 + (y - f.y) ** 2) / f.r ** 2), 70); return [light, light * 0.8, light * 0.7]; };
  }
};

for (const [name, make] of Object.entries(PICTURES))
  test(`good covers are not refused: ${name}`, () => {
    for (const type of ['blur', 'pixelate', 'pixelate-blur'])
      for (const strength of [20, 35, 60, 100])
        for (let i = 0; i < 3; i++) {
          const color = make();
          const canvas = makeCanvas();
          Object.assign(canvas, { width: WIDTH, height: HEIGHT });
          const image = { naturalWidth: WIDTH, naturalHeight: HEIGHT, read: (x, y) => [...color(x, y), 255] };
          const ctx = canvas.getContext();
          ctx.drawImage(image, 0, 0);
          const covers = [{ kind: 'rectangle', x: random(20), y: random(15), width: 90 + random(40), height: 70 + random(30) }];
          assert.ok(applyCovers({ ctx, image, covers, type, strength }), `${type}, strength ${strength}, picture ${i + 1}`);
        }
  });

test('a large photo gets blocks that are larger by as much, a photo up to 1600 points the chosen ones', () => {
  const blockIn = (width) => {
    const canvas = makeCanvas();
    Object.assign(canvas, { width, height: 40 });
    const image = { naturalWidth: width, naturalHeight: 40, read: (x) => [(x * 97) % 256, (x * 57) % 256, (x * 23) % 256, 255] };
    const ctx = canvas.getContext();
    ctx.drawImage(image, 0, 0);
    assert.ok(applyCovers({ ctx, image, covers: [{ kind: 'rectangle', x: 0, y: 0, width: 400, height: 40 }], type: 'pixelate', strength: 20 }));
    const { data } = ctx.getImageData(0, 5, 400, 1);
    let end = 1;
    while (data[end * 4] === data[0] && data[end * 4 + 1] === data[1]) end++;
    return end;
  };
  assert.deepEqual([800, 1600, 3200].map(blockIn), [20, 20, 40]);
});

for (const kind of ['rectangle', 'brush', 'four rectangles', 'rectangle and brush'])
  test(`${kind}: a face that fills much of the photo is covered by few blocks, not by many small ones`, () => {
    const side = 600;
    const canvas = makeCanvas();
    Object.assign(canvas, { width: 700, height: 700 });
    const image = { naturalWidth: 700, naturalHeight: 700, read: (x, y) => [(x * 97 + y * 31) % 256, (x * 57) % 256, (y * 23) % 256, 255] };
    const ctx = canvas.getContext();
    ctx.drawImage(image, 0, 0);
    const part = (x, y, width, height = width) => ({ kind: 'rectangle', x, y, width, height });
    const covers = {
      rectangle: [part(50, 50, side)],
      brush: [{ kind: 'stroke', erase: false, size: side, points: [[350, 350]] }],
      'four rectangles': [part(50, 50, 300), part(350, 50, 300), part(50, 350, 300), part(350, 350, 300)],
      'rectangle and brush': [part(50, 50, 300, side), { kind: 'stroke', erase: false, size: 320, points: [[500, 200], [500, 500]] }]
    }[kind];
    assert.ok(applyCovers({ ctx, image, covers, type: 'pixelate', strength: 35 }));
    const { data } = ctx.getImageData(60, 350, side - 20, 1);
    let blocks = 1;
    for (let i = 4; i < data.length; i += 4) if (data[i] !== data[i - 4] || data[i + 1] !== data[i - 3]) blocks++;
    assert.ok(blocks <= 7, `${blocks} blocks across`);
  });
