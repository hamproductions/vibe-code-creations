import assert from 'node:assert/strict';
import test from 'node:test';
import { fakeCanvas, fakeDetector, fakeVideo, settings } from './fake-browser.js';
import { createGraphics, drawFrame } from '../draw-frame.js';

function scene({ width, height, longSide = 1080, ...changes } = {}) {
  const video = fakeVideo(width, height);
  const canvas = fakeCanvas();
  const graphics = createGraphics(canvas, video, longSide);
  const used = { ...settings, ...changes };
  let drawn = 0;
  return {
    video, canvas, graphics,
    // like the app: the first frame knows nothing of earlier ones
    draw: (options, detector = fakeDetector(video)) => drawFrame(graphics, video, used, detector, { fresh: !drawn++, ...options }),
    all: () => Array.from({ length: canvas.width * canvas.height }, (_, i) => canvas.pixel(i % canvas.width, Math.floor(i / canvas.width))),
    // points of the person that still show the clear video
    clear: () => {
      let count = 0;
      for (let y = 0; y < canvas.height; y++)
        for (let x = 0; x < canvas.width; x++)
          if (video.isPerson(x, y) && Math.abs(canvas.pixel(x, y)[0] - video.pixel(x, y)[0]) < 25) count++;
      return count;
    }
  };
}
const black = (pixels) => pixels.every(([r, g, b]) => r + g + b === 0);

test('a person is hidden and the rest stays visible', () => {
  const { draw, clear, canvas } = scene();
  assert.equal(draw(), null);
  assert.equal(clear(), 0);
  assert.deepEqual(canvas.pixel(80, 60).slice(0, 3), [0, 160, 0]);
});

test('with "Background only" everything but the person is hidden', () => {
  const { draw, canvas, video } = scene({ target: 'background' });
  assert.equal(draw(), null);
  assert.deepEqual(canvas.pixel(80, 60).slice(0, 3), [0, 0, 0]);
  assert.deepEqual(canvas.pixel(24, 24).slice(0, 3), video.pixel(24, 24).slice(0, 3));
});

test('a frame whose detection fails is black, and the reason is returned', () => {
  const { draw, all } = scene();
  draw();
  const problem = draw({}, { detect() { throw new Error('context lost'); } });
  assert.deepEqual(problem, { kind: 'detection', message: 'context lost' });
  assert.ok(black(all()));
});

test('without a loaded detection the picture is black', () => {
  const { draw, all } = scene();
  assert.equal(draw({}, null).kind, 'detection');
  assert.ok(black(all()));
});

test('without a decoded picture the canvas is black, whatever stood on it', () => {
  const { draw, all, video } = scene();
  draw({ view: 'input' });
  video.readyState = 1;
  assert.equal(draw().kind, 'picture');
  assert.ok(black(all()));
});

test('somebody who moves is hidden at once, however strong the smoothing is', () => {
  const { draw, clear, video } = scene({ smoothing: 0.9 });
  draw();
  for (let i = 0; i < 3; i++) {
    video.personX += 20;
    draw();
    assert.equal(clear(), 0, `frame ${i + 2}`);
  }
});

test('a detection that overlooks somebody for four frames does not show them', () => {
  const { draw, clear, video } = scene({ smoothing: 0, offset: 10 });
  draw();
  for (let i = 0; i < 4; i++) {
    video.personX += 1;
    draw({}, fakeDetector(video, () => 0.02 + i / 1000));
    assert.equal(clear(), 0, `frame ${i + 2}`);
  }
});

test('a detection that repeats its last answer for another picture is not believed', () => {
  const { draw, all, video } = scene();
  const answer = fakeDetector(video).detect({ width: 96, height: 72 });
  const stuck = { detect: () => ({ ...answer, person: answer.person.slice() }) };
  assert.equal(draw({}, stuck), null);
  assert.equal(draw({}, stuck), null, 'the same picture may give the same answer');
  video.personX += 40;
  assert.match(draw({}, stuck).message, /repeats its last answer/);
  assert.ok(black(all()));
});

test('after a cut the contrast for the detection is that of the new scene', () => {
  const dark = scene({ enhance: 0.7 });
  const { pixel } = dark.video;
  const lit = (x, y) => pixel(x, y).map((value, channel) => (channel < 3 ? value : 1));
  const dim = (x, y) => pixel(x, y).map((value, channel) => (channel < 3 ? value / 10 : 1));
  dark.video.pixel = dim;
  for (let i = 0; i < 5; i++) dark.draw();
  dark.video.pixel = lit;
  dark.draw();
  const fresh = scene({ enhance: 0.7 });
  fresh.draw();
  const { width, height } = fresh.graphics.modelInput.canvas;
  const [after, expected] = [dark, fresh].map(({ graphics }) => graphics.modelInput.ctx.getImageData(0, 0, width, height).data);
  let worst = 0;
  for (let i = 0; i < after.length; i++) worst = Math.max(worst, Math.abs(after[i] - expected[i]));
  assert.ok(worst <= 1, `a point differs by ${worst}`);
});

test('an unknown choice covers everything', () => {
  const { draw, all } = scene({ target: 'person' });
  assert.match(draw().message, /Unknown choice/);
  assert.ok(black(all()));
});

test('background that appears behind somebody is hidden at once', () => {
  const { draw, canvas, video } = scene({ target: 'background', smoothing: 0.9 });
  draw();
  video.personX += 40;
  draw();
  assert.deepEqual(canvas.pixel(24, 24).slice(0, 3), [0, 0, 0]);
});

test('a soft edge lies outside of the person', () => {
  const { draw, clear } = scene({ feather: 16 });
  draw();
  assert.equal(clear(), 0);
});

for (const target of ['full', 'human'])
  test(`"Blur" mixes as far as its strength says, without the blur filter of the browser (${target})`, () => {
    const { draw, canvas, video } = scene({ target, style: 'blur', pixelSize: 40 });
    video.grain = 12;
    assert.equal(draw(), null);
    const difference = Math.abs(canvas.pixel(17, 17)[0] - canvas.pixel(30, 17)[0]);
    assert.ok(difference < 40, `two checks of 12 points still differ by ${difference} of 160`);
  });

test('the weakest pixelation still joins ten points, also in a small video', () => {
  const { draw, canvas } = scene({ target: 'full', style: 'pixelate', pixelSize: 2 });
  draw();
  const colors = new Set(Array.from({ length: canvas.width }, (_, x) => canvas.pixel(x, 24).join()));
  assert.ok(colors.size <= 10, `${colors.size} different blocks in a row of ${canvas.width} points`);
});

for (const part of ['mask', 'layer', 'cover', 'frame'])
  test(`when the canvas "${part}" loses its memory nobody becomes visible`, () => {
    const { draw, clear, graphics } = scene();
    draw();
    graphics[part].canvas.broken = true;
    draw();
    assert.equal(clear(), 0);
  });

test('a browser that ignores the mask is noticed on the finished picture', () => {
  const { draw, all, graphics } = scene({ style: 'pixelate' });
  draw();
  const { ctx } = graphics.layer;
  Object.defineProperty(ctx, 'globalCompositeOperation', { get: () => 'source-over', set() {} });
  assert.equal(draw().message, 'A hidden place was still visible.');
  assert.ok(black(all()));
});

test('a browser that hands out noise instead of pictures gets no detection', () => {
  const { draw, all, graphics } = scene();
  graphics.readable = false;
  assert.equal(draw().kind, 'unreadable');
  assert.ok(black(all()));
});

for (const [width, height] of [[97, 73], [54, 95]])
  test(`${width} x ${height} is hidden too and gets even sides`, () => {
    const { draw, canvas, video } = scene({ width, height });
    assert.equal(draw(), null);
    assert.deepEqual([canvas.width % 2, canvas.height % 2], [0, 0]);
    for (let y = video.personY + 1; y < video.personY + 23; y++)
      for (let x = video.personX + 1; x < video.personX + 23; x++) assert.equal(canvas.pixel(x, y)[0], 0);
  });

test('a video made smaller for the export is hidden in the right place', () => {
  const { draw, canvas } = scene({ longSide: 48 });
  assert.equal(draw(), null);
  assert.equal(canvas.width, 48);
  for (let y = 7; y < 17; y++) for (let x = 7; x < 17; x++) assert.equal(canvas.pixel(x, y)[0], 0);
});
