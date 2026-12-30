// Runs the real app.js without a browser. The canvases really draw, so the tests look at the pixels of the saved picture.
import assert from 'node:assert/strict';

export const soon = (ms = 15) => new Promise((resolve) => setTimeout(resolve, ms));

const color = (text) => {
  const [r, g, b, a = 1] = text === '#000' ? [0, 0, 0] : text === '#fff' ? [255, 255, 255] : text.match(/[\d.]+/g).map(Number);
  return [r, g, b, a * 255];
};
const SETTINGS = { globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter' };
const browser = { largest: Infinity };

globalThis.ImageData = class {
  constructor(first, second, third) {
    if (typeof first === 'number') Object.assign(this, { width: first, height: second, data: new Uint8ClampedArray(first * second * 4) });
    else Object.assign(this, { data: first, width: second, height: third ?? first.length / 4 / second });
  }
};

export function makeCanvas() {
  let size = [300, 150];
  let data = new Uint8ClampedArray(300 * 150 * 4);
  let path = [];
  let saved = [];
  const canvas = {};
  const clear = () => { data = new Uint8ClampedArray(size[0] * size[1] * 4); };
  const tooLarge = () => size[0] * size[1] > browser.largest;
  const put = (x, y, [r, g, b, alpha]) => {
    if (x < 0 || y < 0 || x >= size[0] || y >= size[1]) return;
    const i = (y * size[0] + x) * 4;
    const a = (alpha * ctx.globalAlpha) / 255;
    const under = data[i + 3] / 255;
    if (ctx.globalCompositeOperation === 'destination-out') {
      data[i + 3] = under * (1 - a) * 255;
      return;
    }
    const all = a + under * (1 - a);
    [r, g, b].forEach((value, channel) => { data[i + channel] = all ? (value * a + data[i + channel] * under * (1 - a)) / all : 0; });
    data[i + 3] = all * 255;
  };
  const fill = (inside, style, [left, top, right, bottom]) => {
    if (tooLarge()) return;
    const paint = color(style);
    for (let y = Math.max(0, Math.floor(top)); y < Math.min(size[1], bottom); y++)
      for (let x = Math.max(0, Math.floor(left)); x < Math.min(size[0], right); x++) if (inside(x + 0.5, y + 0.5)) put(x, y, paint);
  };
  const around = (reach) => {
    const points = path.flatMap(({ from, to }) => [from, to]);
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    return [Math.min(...xs) - reach, Math.min(...ys) - reach, Math.max(...xs) + reach + 1, Math.max(...ys) + reach + 1];
  };
  const distance = (x, y, [ax, ay], [bx, by]) => {
    const length = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = length ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length)) : 0;
    return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
  };
  const ctx = {
    canvas, ...SETTINGS,
    save() { saved.push(Object.fromEntries(Object.keys(SETTINGS).map((name) => [name, ctx[name]]))); },
    restore() { Object.assign(ctx, saved.pop()); },
    setLineDash() {},
    beginPath() { path = []; },
    moveTo(x, y) { path.push({ from: [x, y], to: [x, y] }); },
    lineTo(x, y) { path.push({ from: path.at(-1)?.to ?? [x, y], to: [x, y], line: true }); },
    arc(x, y, radius) { path.push({ from: [x, y], to: [x, y], radius }); },
    fill() { fill((x, y) => path.some(({ from, radius }) => radius && Math.hypot(x - from[0], y - from[1]) <= radius), ctx.fillStyle, around(Math.max(...path.map(({ radius }) => radius ?? 0)))); },
    stroke() { fill((x, y) => path.some(({ from, to, line }) => line && distance(x, y, from, to) <= ctx.lineWidth / 2), ctx.strokeStyle, around(ctx.lineWidth / 2)); },
    fillRect(left, top, w, h) { fill((x, y) => x >= left && x < left + w && y >= top && y < top + h, ctx.fillStyle, [left, top, left + w + 1, top + h + 1]); },
    strokeRect() {},
    clearRect(left, top, w, h) {
      for (let y = Math.max(0, top); y < Math.min(size[1], top + h); y++) for (let x = Math.max(0, left); x < Math.min(size[0], left + w); x++) data.fill(0, (y * size[0] + x) * 4, (y * size[0] + x) * 4 + 4);
    },
    drawImage(source, ...all) {
      if (tooLarge()) return;
      const wide = source.naturalWidth ?? source.width;
      const high = source.naturalHeight ?? source.height;
      const [sx, sy, sw, sh, dx, dy, dw, dh] = all.length === 8 ? all : [0, 0, wide, high, all[0], all[1], all[2] ?? wide, all[3] ?? high];
      const pixels = source.read ? null : source.getContext('2d').getImageData(0, 0, wide, high).data;
      for (let y = Math.max(0, Math.floor(dy)); y < Math.min(size[1], dy + dh); y++)
        for (let x = Math.max(0, Math.floor(dx)); x < Math.min(size[0], dx + dw); x++) {
          const px = Math.min(wide - 1, Math.floor(sx + ((x - dx + 0.5) * sw) / dw));
          const py = Math.min(high - 1, Math.floor(sy + ((y - dy + 0.5) * sh) / dh));
          put(x, y, pixels ? pixels.subarray((py * wide + px) * 4, (py * wide + px) * 4 + 4) : source.read(px, py));
        }
    },
    createImageData: (w, h) => new ImageData(w, h),
    getImageData(left, top, w, h) {
      const image = new ImageData(w, h);
      if (!tooLarge()) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) if (left + x < size[0]) image.data[(y * w + x) * 4 + c] = data[((top + y) * size[0] + left + x) * 4 + c];
      return image;
    },
    putImageData(image, left, top) {
      if (tooLarge()) return;
      for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) for (let c = 0; c < 4; c++) if (left + x < size[0]) data[((top + y) * size[0] + left + x) * 4 + c] = image.data[(y * image.width + x) * 4 + c];
    }
  };
  Object.defineProperties(canvas, {
    width: { get: () => size[0], set: (value) => { size = [Math.floor(value), size[1]]; clear(); }, enumerable: true },
    height: { get: () => size[1], set: (value) => { size = [size[0], Math.floor(value)]; clear(); }, enumerable: true }
  });
  const copy = () => ({ width: size[0], height: size[1], data: ctx.getImageData(0, 0, ...size).data });
  return Object.assign(canvas, {
    getContext: () => ctx,
    toBlob(answer) { const picture = copy(); setTimeout(() => answer(Object.assign(new Blob(['png']), { picture })), browser.encoding ?? 0); },
    toDataURL: () => ({ picture: copy() })
  });
}

const TILE = 4;
export const PLATE = { x: 40, y: 30, width: 40, height: 20 };
export const FACE = { x: 100, y: 70, width: 40, height: 30 };
const inside = ({ x, y, width, height }, px, py) => px >= x && px < x + width && py >= y && py < y + height;

// A grey photo with two places to hide, each a check pattern.
export const photo = {
  width: 160, height: 120,
  read: (x, y) => {
    if (!inside(PLATE, x, y) && !inside(FACE, x, y)) return [120, 120, 120, 255];
    const value = (Math.floor(x / TILE) + Math.floor(y / TILE)) % 2 ? 30 : 220;
    return [value, value, value, 255];
  }
};

let pages = 0;

export async function openPage(source = photo, { app = '../app.js', largest = Infinity } = {}) {
  Object.assign(browser, { largest, encoding: 0 });
  const elements = {};
  const listeners = {};
  const page = { downloads: [], shares: [], elements, faces: [], moved: { left: 10, top: 50 }, shown: { width: source.width, height: source.height } };
  const listen = (target) => (name, run) => { (target[name] ??= []).push(run); };
  const make = (tag) => {
    const classes = new Set();
    const element = {
      tagName: tag.toUpperCase(), style: {}, on: {}, disabled: false, innerHTML: '', textContent: '', value: '', children: [],
      nextElementSibling: {}, parentElement: null,
      classList: { add: (...names) => names.forEach((name) => classes.add(name)), remove: (...names) => names.forEach((name) => classes.delete(name)), contains: (name) => classes.has(name), toggle: (name, on = !classes.has(name)) => (on ? classes.add(name) : classes.delete(name)) },
      removeEventListener(name, run) { element.on[name] = (element.on[name] ?? []).filter((other) => other !== run); },
      appendChild() {}, removeChild() {}, remove() {},
      attributes: {}, setAttribute(name, value) { element.attributes[name] = value; }, removeAttribute(name) { delete element.attributes[name]; },
      open: false, showModal() { element.open = true; }, close() { element.open = false; for (const run of element.on.close ?? []) run(); },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 800 }),
      click() { page.downloads.push(element.href.picture ?? element.href); }
    };
    element.addEventListener = listen(element.on);
    if (tag === 'canvas') {
      Object.assign(element, { getBoundingClientRect: () => ({ left: parseFloat(element.style.left) || 0, top: parseFloat(element.style.top) || 0, width: element.width, height: element.height }) });
      const canvas = makeCanvas();
      for (const name of ['width', 'height']) Object.defineProperty(element, name, { get: () => canvas[name], set: (value) => { canvas[name] = value; } });
      Object.assign(element, { getContext: canvas.getContext, toBlob: canvas.toBlob, toDataURL: canvas.toDataURL });
      canvas.getContext().canvas = element;
    }
    return element;
  };
  const picture = (address) => page.pictures[address];
  page.pictures = { one: source };
  const load = (image, address) => {
    const from = picture(address);
    Object.assign(image, { naturalWidth: from?.width ?? 0, naturalHeight: from?.height ?? 0, read: from?.read });
    setTimeout(() => {
      image.onload?.();
      for (const run of image.on?.load ?? []) run();
    }, 0);
  };
  for (const id of ['selectionCanvas', 'pixelatedCanvas']) elements[id] = make('canvas');
  const image = (elements.originalImage = make('img'));
  Object.defineProperties(image, {
    src: { set: (address) => { if (address) load(image, address); } },
    clientWidth: { get: () => Math.round(page.shown.width) },
    clientHeight: { get: () => Math.round(page.shown.height) }
  });
  image.getBoundingClientRect = () => ({ ...page.moved, ...page.shown });
  const get = (id) => (elements[id] ??= make(id.endsWith('Btn') ? 'button' : 'div'));
  Object.assign(get('brushSizeRange'), { value: '20' });
  Object.assign(get('effectLevelRange'), { value: '35' });
  for (const id of ['downloadBtn', 'shareBtn', 'undoBtn', 'clearSelectionBtn', 'detectFacesBtn']) get(id).classList.add('hidden');

  const observers = [];
  Object.assign(globalThis, {
    window: globalThis,
    addEventListener: listen(listeners),
    requestAnimationFrame: (run) => setTimeout(run, 0),
    ResizeObserver: class { constructor(run) { this.run = run; } observe() { observers.push(this.run); } },
    Image: class { set src(address) { load(this, address); } },
    FileReader: class { readAsDataURL(file) { setTimeout(() => this.onload({ target: { result: file.address } }), 0); } },
    File: class { constructor(parts, name, { type }) { Object.assign(this, { name, type, picture: parts[0].picture }); } },
    faceapi: { nets: { tinyFaceDetector: { loadFromUri: async () => {} } }, TinyFaceDetectorOptions: class {}, detectAllFaces: () => page.findFaces() },
    document: {
      body: make('body'), createElement: make, getElementById: get,
      addEventListener: listen(listeners)
    }
  });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { share: async (data) => { await page.onShare?.(data); page.shares.push(data.files[0].picture); }, canShare: () => true } });
  URL.createObjectURL = (blob) => blob;
  URL.revokeObjectURL = () => {};
  page.findFaces = async () => page.faces.map((box) => ({ box }));

  const fire = (id, name, event = {}) => { for (const run of [...(elements[id].on[name] ?? [])]) run({ target: elements[id], preventDefault() {}, stopPropagation() {}, ...event }); };
  // where a point of the photo stands on the screen
  const at = (x, y) => ({ clientX: page.moved.left + (x * page.shown.width) / source.width, clientY: page.moved.top + (y * page.shown.height) / source.height });
  Object.assign(page, {
    fire, at,
    async open(address = 'one') { fire('originalImageContainer', 'drop', { dataTransfer: { files: [{ type: 'image/png', name: `${address}.png`, address }] } }); await soon(40); },
    async key(key, { times = 1, held = false, ...event } = {}) {
      for (let i = 0; i < times; i++) fire('selectionCanvas', 'keydown', { key, repeat: held && i > 0, ...event });
      await soon();
    },
    async press(id) { if (!elements[id].disabled) fire(id, 'click'); await soon(30); },
    async drag(...points) {
      fire('selectionCanvas', 'mousedown', at(...points[0]));
      for (const point of points.slice(1)) fire('selectionCanvas', 'mousemove', at(...point));
      fire('selectionCanvas', 'mouseup', at(...points.at(-1)));
      await soon();
    },
    cover: ({ x, y, width, height }) => page.drag([x - 3, y - 3], [x + width / 2, y + height / 2], [x + width + 3, y + height + 3]),
    async brush({ x, y, width, height }) {
      elements.brushSizeRange.value = String(Math.round((height + 12) * (page.shown.height / source.height)));
      fire('brushSizeRange', 'input');
      await page.drag([x, y + height / 2], [x + width / 2, y + height / 2], [x + width, y + height / 2]);
    },
    async choose(id, value) { elements[id].value = value; fire(id, id === 'effectLevelRange' ? 'input' : 'change'); await soon(id === 'effectLevelRange' ? 230 : 15); },
    // the page gets a new width, as when a phone is turned; `silent` leaves out every event
    async turn(width, { silent = false } = {}) {
      page.shown = { width, height: (width * source.height) / source.width };
      if (!silent) {
        for (const run of listeners.resize ?? []) run();
        for (const run of observers) run([]);
      }
      await soon(30);
    },
    async save() {
      const before = page.downloads.length;
      await page.press('downloadBtn');
      await soon(20);
      return page.downloads.length > before ? page.downloads.at(-1) : null;
    },
    message: () => (elements.messageBox.open ? elements.messageText.textContent : '')
  });

  await import(`${app}?page=${pages++}`);
  for (const run of listeners.DOMContentLoaded) run();
  await soon();
  await page.open();
  return page;
}

// Share of a place that still shows the photo.
export function readable(picture, place, source = photo) {
  let same = 0;
  const scale = [source.width / picture.width, source.height / picture.height];
  let all = 0;
  for (let y = Math.ceil(place.y / scale[1]); y < (place.y + place.height) / scale[1]; y++)
    for (let x = Math.ceil(place.x / scale[0]); x < (place.x + place.width) / scale[0]; x++) {
      const [red] = source.read(Math.floor((x + 0.5) * scale[0]), Math.floor((y + 0.5) * scale[1]));
      all++;
      if (Math.abs(picture.data[(y * picture.width + x) * 4] - red) < 20) same++;
    }
  return same / all;
}
export const hidden = (picture, place, source) => {
  assert.ok(picture, 'nothing was saved');
  assert.ok(readable(picture, place, source) < 0.1, `${Math.round(readable(picture, place, source) * 100)}% of the place is still readable`);
};
export const visible = (picture, place, source) => assert.equal(readable(picture, place, source), 1, 'the place should not be covered');
