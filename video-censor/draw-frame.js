import { applyClahe, createClahe, hideMap } from './image-math.js';

const MODEL_LONG_SIDE = 384;
const PROBE_COLUMNS = 48;
const REFERENCE_SIZE = 1080;
const OTHER_PICTURE = 2;
const OTHER_SCENE = 20;
const UNREADABLE = 'This browser does not let the page read pictures (fingerprint protection), so it cannot find people. "Whole video" still works.';

function makeCanvas(w, h, readback) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext('2d', readback ? { willReadFrequently: true } : undefined);
  if (!ctx) throw new Error('Not enough graphics memory. Choose a lower working resolution.');
  return { canvas, ctx };
}

function resize({ canvas }, w, h) {
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
}

// Browsers with fingerprint protection hand out noise instead of the picture.
function picturesCanBeRead() {
  const { ctx } = makeCanvas(4, 4, true);
  ctx.fillStyle = 'rgb(200, 100, 50)';
  ctx.fillRect(0, 0, 4, 4);
  const pixels = ctx.getImageData(0, 0, 4, 4).data;
  return [200, 100, 50].every((value, channel) => {
    for (let i = channel; i < pixels.length; i += 4) if (Math.abs(pixels[i] - value) > 12) return false;
    return true;
  });
}

export function createGraphics(canvas, video, longSide) {
  const scale = Math.min(1, longSide / Math.max(video.videoWidth, video.videoHeight));
  // even dimensions keep encoders happy
  const even = (size) => Math.max(2, Math.round((size * scale) / 2) * 2);
  const W = even(video.videoWidth);
  const H = even(video.videoHeight);
  canvas.width = W;
  canvas.height = H;
  const main = canvas.getContext('2d', { alpha: false });
  if (!main) throw new Error('Not enough graphics memory. Choose a lower working resolution.');
  const forModel = Math.min(1, MODEL_LONG_SIDE / Math.max(W, H));
  return {
    W, H, main,
    readable: picturesCanBeRead(),
    frame: makeCanvas(W, H),
    cover: makeCanvas(W, H),
    layer: makeCanvas(W, H),
    modelInput: makeCanvas(W * forModel, H * forModel, true),
    probe: makeCanvas(PROBE_COLUMNS, Math.max(2, Math.round((PROBE_COLUMNS * H) / W)), true),
    mask: null,
    steps: [],
    memory: {},
    last: {},
    clahe: createClahe()
  };
}

export function blacken(main) {
  main.globalCompositeOperation = 'source-over';
  main.fillStyle = '#000';
  main.fillRect(0, 0, main.canvas.width, main.canvas.height);
}

function step(g, index, w, h) {
  g.steps[index] ??= makeCanvas(w, h);
  resize(g.steps[index], w, h);
  return g.steps[index];
}

function copy(target, source) {
  target.ctx.globalCompositeOperation = 'copy';
  target.ctx.imageSmoothingEnabled = true;
  target.ctx.drawImage(source, 0, 0, target.canvas.width, target.canvas.height);
  return target.canvas;
}

// The cover is made only from a picture with one point per block, so it cannot hold more than that, in any browser.
function drawCover(g, { style, pixelSize }) {
  const { cover, frame, W, H } = g;
  blacken(cover.ctx);
  if (style === 'black') return;
  const block = Math.max(10, pixelSize) * Math.max(1, Math.max(W, H) / REFERENCE_SIZE);
  const w = Math.max(1, Math.ceil(W / block));
  const h = Math.max(1, Math.ceil(H / block));
  let index = 0;
  let small = frame.canvas;
  while (small.width > w * 2 || small.height > h * 2)
    small = copy(step(g, index++, Math.max(w, Math.ceil(small.width / 2)), Math.max(h, Math.ceil(small.height / 2))), small);
  small = copy(step(g, index++, w, h), small);
  if (style === 'blur')
    while (small.width * 2 < W || small.height * 2 < H)
      small = copy(step(g, index++, Math.min(W, small.width * 2), Math.min(H, small.height * 2)), small);
  cover.ctx.imageSmoothingEnabled = style === 'blur';
  cover.ctx.drawImage(small, 0, 0, W, H);
}

// Mean difference of two pictures, from every seventh point.
function changeBetween(before, now) {
  if (before?.length !== now.length) return Infinity;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < now.length; i += 28, count++) sum += Math.abs(now[i] - before[i]) + Math.abs(now[i + 1] - before[i + 1]) + Math.abs(now[i + 2] - before[i + 2]);
  return sum / count / 3;
}

const isEven = (values) => values.every((value) => value === values[0]);
const isSame = (a, b) => a?.length === b.length && b.every((value, i) => value === a[i]);

function detect(g, settings, detector, fresh) {
  const { modelInput, frame, last, W, H } = g;
  const { width, height } = modelInput.canvas;
  if (!detector) throw new Error('The person detection is not ready.');
  if (!g.readable) throw Object.assign(new Error(UNREADABLE), { kind: 'unreadable' });
  copy(modelInput, frame.canvas);
  const image = modelInput.ctx.getImageData(0, 0, width, height);
  const change = changeBetween(last.picture, image.data);
  last.picture = image.data.slice();
  if (settings.enhance > 0.01) {
    // the contrast of the scene before does not fit a new one: people could be missed there for some frames
    applyClahe(image, width, height, g.clahe, settings.enhance, fresh || change > OTHER_SCENE);
    modelInput.ctx.putImageData(image, 0, 0);
  }
  const found = detector.detect(modelInput.canvas);
  const stuck = !fresh && last.detector === detector && change > OTHER_PICTURE && isSame(last.person, found.person) && !isEven(found.person);
  Object.assign(last, { detector, person: found.person });
  if (stuck) throw new Error('The person detection repeats its last answer.');
  return { hide: hideMap(found, settings, g.memory, Math.min(W / found.w, H / found.h), fresh), w: found.w, h: found.h };
}

// Opaque where the picture may be shown, transparent where it has to be hidden.
function releaseMask(g, { hide, w, h }) {
  if (g.mask?.canvas.width !== w || g.mask.canvas.height !== h) {
    g.mask = makeCanvas(w, h, true);
    g.mask.image = g.mask.ctx.createImageData(w, h);
  }
  const { image, ctx, canvas } = g.mask;
  for (let i = 0; i < hide.length; i++) image.data[i * 4 + 3] = (1 - hide[i]) * 255;
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function emptyLayer({ layer: { ctx }, W, H }) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingEnabled = true;
  ctx.clearRect(0, 0, W, H);
  return ctx;
}

// Only what the map releases is drawn, on top of a full cover. When a step does nothing, the cover stays.
function drawReleasedParts(g, found) {
  const { main, layer, frame, W, H } = g;
  const mask = releaseMask(g, found);
  const ctx = emptyLayer(g);
  ctx.drawImage(mask, 0, 0, W, H);
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(frame.canvas, 0, 0);
  main.drawImage(layer.canvas, 0, 0);
}

// Looks at the finished picture: does a place that has to be hidden show the clear frame instead of the cover?
function showsHiddenPlace(g, { hide, w, h }) {
  const { canvas, ctx } = g.probe;
  const { width, height } = canvas;
  const read = (source) => {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height).data;
  };
  const [shown, cover, frame] = [g.main.canvas, g.cover.canvas, g.frame.canvas].map(read);
  const difference = (a, b, i) => Math.max(...[0, 1, 2].map((channel) => Math.abs(a[i + channel] - b[i + channel])));
  const hidden = (column, row) => {
    const x = Math.floor(((column + 0.5) * w) / width);
    const y = Math.floor(((row + 0.5) * h) / height);
    for (let near = Math.max(0, y - 1); near <= Math.min(h - 1, y + 1); near++)
      for (let next = Math.max(0, x - 1); next <= Math.min(w - 1, x + 1); next++) if (hide[near * w + next] < 0.999) return false;
    return true;
  };
  let clear = 0;
  for (let row = 0; row < height; row++)
    for (let column = 0; column < width; column++) {
      const i = (row * width + column) * 4;
      if (difference(shown, cover, i) > 24 && difference(shown, frame, i) < 12 && hidden(column, row)) clear++;
    }
  return clear > 1;
}

function drawDebugView(g, view, found) {
  const { main, frame, layer, modelInput, W, H } = g;
  main.imageSmoothingEnabled = true;
  if (view === 'input') return main.drawImage(modelInput.canvas, 0, 0, W, H);
  const mask = releaseMask(g, found);
  const ctx = emptyLayer(g);
  ctx.fillStyle = 'rgba(255,0,0,0.65)';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(mask, 0, 0, W, H);
  main.drawImage(frame.canvas, 0, 0);
  main.drawImage(layer.canvas, 0, 0);
}

// Draws the censored picture of the current frame. When anything goes wrong the picture is black and the problem is returned.
// The debug views show the clear video: only the preview may ask for one, never an export.
export function drawFrame(g, video, settings, detector, { fresh = false, view = 'result' } = {}) {
  let kind = 'picture';
  try {
    if (video.readyState < 2) throw new Error('The video has no picture yet.');
    blacken(g.main);
    blacken(g.frame.ctx);
    g.frame.ctx.drawImage(video, 0, 0, g.W, g.H);
    let found = null;
    if (settings.target !== 'full') {
      kind = 'detection';
      found = detect(g, settings, detector, fresh);
      kind = 'picture';
      if (view !== 'result') {
        drawDebugView(g, view, found);
        return null;
      }
    }
    drawCover(g, settings);
    g.main.drawImage(g.cover.canvas, 0, 0);
    if (found) {
      drawReleasedParts(g, found);
      if (showsHiddenPlace(g, found)) throw new Error('A hidden place was still visible.');
    }
    return null;
  } catch (error) {
    blacken(g.main);
    return { kind: error.kind ?? kind, message: error.message };
  }
}
