// Tiled CLAHE on luminance with temporal smoothing of the lookup tables so
// low-contrast / dark footage becomes readable for the segmentation model
// without flickering.
const CLAHE_GX = 8;
const CLAHE_GY = 6;
export function createClahe() {
  return { luts: new Float32Array(CLAHE_GX * CLAHE_GY * 256), ready: false, y: null };
}
export function applyClahe(img, w, h, st, strength, fresh) {
  const d = img.data;
  const n = w * h;
  if (!st.y || st.y.length !== n) st.y = new Uint8Array(n);
  const Y = st.y;
  for (let i = 0, p = 0; i < n; i++, p += 4) Y[i] = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8;

  const hist = new Uint32Array(256);
  const keep = st.ready && !fresh ? 0.8 : 0;
  for (let ty = 0; ty < CLAHE_GY; ty++) {
    const y0 = Math.floor((ty * h) / CLAHE_GY);
    const y1 = Math.floor(((ty + 1) * h) / CLAHE_GY);
    for (let tx = 0; tx < CLAHE_GX; tx++) {
      const x0 = Math.floor((tx * w) / CLAHE_GX);
      const x1 = Math.floor(((tx + 1) * w) / CLAHE_GX);
      hist.fill(0);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) hist[Y[y * w + x]]++;
      const count = Math.max(1, (x1 - x0) * (y1 - y0));
      const clip = Math.max(1, (3 * count) / 256);
      let excess = 0;
      for (let b = 0; b < 256; b++) {
        if (hist[b] > clip) {
          excess += hist[b] - clip;
          hist[b] = clip;
        }
      }
      const add = excess / 256;
      let acc = 0;
      const base = (ty * CLAHE_GX + tx) * 256;
      for (let b = 0; b < 256; b++) {
        acc += hist[b] + add;
        const v = (255 * acc) / count;
        st.luts[base + b] = st.luts[base + b] * keep + v * (1 - keep);
      }
    }
  }
  st.ready = true;

  const tw = w / CLAHE_GX;
  const th = h / CLAHE_GY;
  const xi0 = new Int32Array(w), xi1 = new Int32Array(w), xw = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    const f = x / tw - 0.5;
    const a = Math.floor(f);
    xw[x] = f - a;
    xi0[x] = Math.min(CLAHE_GX - 1, Math.max(0, a));
    xi1[x] = Math.min(CLAHE_GX - 1, Math.max(0, a + 1));
  }
  const L = st.luts;
  for (let y = 0; y < h; y++) {
    const f = y / th - 0.5;
    const a = Math.floor(f);
    const wy = f - a;
    const r0 = Math.min(CLAHE_GY - 1, Math.max(0, a)) * CLAHE_GX;
    const r1 = Math.min(CLAHE_GY - 1, Math.max(0, a + 1)) * CLAHE_GX;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const yv = Y[i];
      const wx = xw[x];
      const top = L[(r0 + xi0[x]) * 256 + yv] * (1 - wx) + L[(r0 + xi1[x]) * 256 + yv] * wx;
      const bot = L[(r1 + xi0[x]) * 256 + yv] * (1 - wx) + L[(r1 + xi1[x]) * 256 + yv] * wx;
      const eq = top * (1 - wy) + bot * wy;
      const ny = yv + (eq - yv) * strength;
      const gain = Math.min(10, (ny + 1) / (yv + 1));
      const p = i << 2;
      d[p] = Math.min(255, d[p] * gain);
      d[p + 1] = Math.min(255, d[p + 1] * gain);
      d[p + 2] = Math.min(255, d[p + 2] * gain);
    }
  }
}

// Largest value within r pixels, in one pass per direction whatever r is.
function widenLine(source, target, start, step, length, r, queue) {
  let head = 0;
  let tail = 0;
  for (let i = 0; i < length + r; i++) {
    if (i < length) {
      const value = source[start + i * step];
      while (tail > head && source[start + queue[tail - 1] * step] <= value) tail--;
      queue[tail++] = i;
    }
    if (i < r) continue;
    while (queue[head] < i - 2 * r) head++;
    target[start + (i - r) * step] = source[start + queue[head] * step];
  }
}

export function widen(map, w, h, r) {
  if (r <= 0) return map;
  const rows = new Float32Array(map.length);
  const result = new Float32Array(map.length);
  const queue = new Int32Array(Math.max(w, h));
  for (let y = 0; y < h; y++) widenLine(map, rows, y * w, 1, w, r, queue);
  for (let x = 0; x < w; x++) widenLine(rows, result, x, w, h, r, queue);
  return result;
}

const inverted = (map) => map.map((value) => 1 - value);
const shrink = (map, w, h, r) => (r <= 0 ? map : inverted(widen(inverted(map), w, h, r)));

function softenLine(source, target, start, step, length, r) {
  const at = (i) => source[start + Math.min(length - 1, Math.max(0, i)) * step];
  let sum = 0;
  for (let i = -r; i <= r; i++) sum += at(i);
  for (let i = 0; i < length; i++) {
    target[start + i * step] = sum / (2 * r + 1);
    sum += at(i + r + 1) - at(i - r);
  }
}

export function soften(map, w, h, r) {
  if (r <= 0) return map;
  let from = map;
  for (let pass = 0; pass < 2; pass++) {
    const rows = new Float32Array(map.length);
    const result = new Float32Array(map.length);
    for (let y = 0; y < h; y++) softenLine(from, rows, y * w, 1, w, r);
    for (let x = 0; x < w; x++) softenLine(rows, result, x, w, h, r);
    from = result;
  }
  return from;
}

const smoothstep = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// How fast a person who is no longer found fades out of the memory. A detection that misses somebody for four frames
// in a row does not show them.
const FORGET = 0.1;

// How much of each point has to be hidden, 0 to 1. Smoothing and soft edges only ever add cover: whatever this frame
// shows of the target is hidden completely, also when the person has just moved there.
export function hideMap({ person, w, h }, settings, memory, pixelsPerPoint, fresh) {
  const { target, smoothing, threshold, offset, feather } = settings;
  if (target !== 'human' && target !== 'background') throw new Error(`Unknown choice: ${target}`);
  const human = target === 'human';
  const known = !fresh && memory.map && memory.w === w && memory.h === h;
  const before = known ? memory.map : person;
  const seen = known ? memory.seen : person;
  const nowSeen = new Float32Array(person.length);
  const held = new Float32Array(person.length);
  const hide = new Float32Array(person.length);
  const slope = Math.max(0.01, Math.min(0.2, human ? threshold : 1 - threshold));
  for (let i = 0; i < person.length; i++) {
    held[i] = before[i] * smoothing + person[i] * (1 - smoothing);
    nowSeen[i] = Math.max(person[i], seen[i] - FORGET);
    hide[i] = human
      ? smoothstep((Math.max(held[i], nowSeen[i]) - threshold) / slope + 1)
      : 1 - smoothstep((Math.min(held[i], person[i]) - threshold) / slope);
  }
  Object.assign(memory, { map: held, seen: nowSeen, w, h });

  const edge = Math.round(feather / pixelsPerPoint / 2);
  const reach = Math.ceil(Math.abs(offset) / pixelsPerPoint);
  const sized = offset < 0 ? shrink(hide, w, h, reach) : hide;
  const extra = offset < 0 ? 0 : reach + 1;
  return soften(widen(sized, w, h, extra + 2 * edge), w, h, edge);
}
