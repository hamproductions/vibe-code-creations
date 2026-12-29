// Just enough of a browser to look at the pixels: canvases that really draw, and a video, recorder and sound that only keep books.

const BLEND = {
  'source-over': (s, d) => [1, 1 - s],
  copy: () => [1, 0],
  'source-in': (s, d) => [d, 0],
  'destination-in': (s) => [0, s],
  'destination-out': (s) => [0, 1 - s]
};
const color = (text) => {
  if (text === '#000') return [0, 0, 0, 1];
  const [r, g, b, a = 1] = text.match(/[\d.]+/g).map(Number);
  return [r, g, b, a];
};

export function fakeCanvas() {
  let width = 300;
  let height = 150;
  let data = new Float32Array(width * height * 4);
  const canvas = {
    broken: false, // a canvas whose graphics memory is gone: drawing it or on it does nothing
    get width() { return width; },
    set width(value) { width = value; clear(); },
    get height() { return height; },
    set height(value) { height = value; clear(); },
    pixel: (x, y) => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)],
    getContext: (kind) => (kind === '2d' ? ctx : null)
  };
  const clear = () => { data = new Float32Array(width * height * 4); };
  const put = (x, y, [r, g, b, a], mode) => {
    const i = (y * width + x) * 4;
    const under = data[i + 3];
    const [source, below] = BLEND[mode](a, under);
    const alpha = a * source + under * below;
    [r, g, b].forEach((value, channel) => {
      data[i + channel] = alpha ? (value * a * source + data[i + channel] * under * below) / alpha : 0;
    });
    data[i + 3] = alpha;
  };
  const ctx = {
    canvas,
    globalCompositeOperation: 'source-over',
    imageSmoothingEnabled: true,
    fillStyle: '#000',
    filter: 'none', // ignored, as in Safari
    fillRect(x0, y0, w, h) {
      if (canvas.broken) return;
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, color(ctx.fillStyle), ctx.globalCompositeOperation);
    },
    clearRect() { if (!canvas.broken) clear(); },
    drawImage(source, x0, y0, w = source.width, h = source.height) {
      if (canvas.broken || source.broken) return;
      const wide = source.videoWidth ?? source.width;
      const high = source.videoHeight ?? source.height;
      const at = (x, y) => source.pixel(Math.min(wide - 1, Math.max(0, x)), Math.min(high - 1, Math.max(0, y)));
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(height, y0 + h); y++)
        for (let x = Math.max(0, Math.floor(x0)); x < Math.min(width, x0 + w); x++) {
          const sx = ((x - x0 + 0.5) * wide) / w;
          const sy = ((y - y0 + 0.5) * high) / h;
          if (!ctx.imageSmoothingEnabled) {
            put(x, y, at(Math.floor(sx), Math.floor(sy)), ctx.globalCompositeOperation);
            continue;
          }
          const [left, top] = [Math.floor(sx - 0.5), Math.floor(sy - 0.5)];
          const [right, low] = [sx - 0.5 - left, sy - 0.5 - top];
          const parts = [[left, top, (1 - right) * (1 - low)], [left + 1, top, right * (1 - low)], [left, top + 1, (1 - right) * low], [left + 1, top + 1, right * low]];
          const sum = [0, 0, 0, 0];
          for (const [px, py, share] of parts) {
            const [r, g, b, a] = at(px, py);
            [r * a, g * a, b * a, a].forEach((value, channel) => { sum[channel] += value * share; });
          }
          const [r, g, b, a] = sum;
          put(x, y, a ? [r / a, g / a, b / a, a] : [0, 0, 0, 0], ctx.globalCompositeOperation);
        }
    },
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (x, y, w, h) => {
      const image = ctx.createImageData(w, h);
      for (let i = 0; i < w * h * 4; i++) image.data[i] = i % 4 === 3 ? data[i] * 255 : data[i];
      return image;
    },
    putImageData(image) {
      if (!canvas.broken) for (let i = 0; i < image.data.length; i++) data[i] = i % 4 === 3 ? image.data[i] / 255 : image.data[i];
    }
  };
  return canvas;
}

const PERSON = 24;

// A person is a red check pattern of 24 x 24 points on a green picture. `grain` is the size of one check.
export function fakeVideo(width = 96, height = 72) {
  const video = Object.assign(new EventTarget(), {
    videoWidth: width, videoHeight: height, readyState: 4, paused: true, ended: false, personX: 12, personY: 12, grain: 1,
    isPerson: (x, y) => x >= video.personX && x < video.personX + PERSON && y >= video.personY && y < video.personY + PERSON,
    pixel: (x, y) => (video.isPerson(x, y) ? [(Math.floor(x / video.grain) + Math.floor(y / video.grain)) % 2 ? 40 : 200, 0, 0, 1] : [0, 160, 0, 1]),
    pause() {
      if (video.paused) return;
      video.paused = true;
      video.dispatchEvent(new Event('pause'));
    },
    async play() { video.paused = false; }
  });
  let time = 0;
  Object.defineProperty(video, 'currentTime', { get: () => time, set: (value) => { time = value; queueMicrotask(() => video.dispatchEvent(new Event('seeked'))); } });
  return video;
}

export const fakeDetector = (video, answer = (person) => (person ? 0.95 : 0.02)) => ({
  close() {},
  detect(picture) {
    const { width: w, height: h } = picture;
    const person = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) person[y * w + x] = answer(video.isPerson(Math.floor(((x + 0.5) * video.videoWidth) / w), Math.floor(((y + 0.5) * video.videoHeight) / h)));
    return { person, w, h };
  }
});

export class FakeRecorder extends EventTarget {
  static isTypeSupported = (type) => type === 'video/webm';
  state = 'inactive';
  constructor(stream, { mimeType }) {
    super();
    Object.assign(this, { stream, mimeType, log: [] });
    FakeRecorder.last = this;
  }
  start() {
    this.state = 'recording';
    queueMicrotask(() => this.dispatchEvent(new Event('start')));
  }
  pause() { this.state = 'paused'; this.log.push('pause'); }
  resume() { this.state = 'recording'; this.log.push('resume'); }
  stop() {
    this.state = 'inactive';
    queueMicrotask(() => {
      this.ondataavailable({ data: new Blob(['film']) });
      this.onstop();
    });
  }
}

export const settings = {
  target: 'human', style: 'black', model: 'multiclass', pixelSize: 25, offset: 0, feather: 0, smoothing: 0.5, threshold: 0.45, enhance: 0, view: 'result', maxRes: 1080
};

globalThis.document = { createElement: () => fakeCanvas() };
globalThis.window = globalThis;
globalThis.MediaRecorder = FakeRecorder;
globalThis.MediaStream = class {
  constructor(tracks) { this.tracks = tracks; }
  getVideoTracks() { return this.tracks.filter(({ kind }) => kind === 'video'); }
};
