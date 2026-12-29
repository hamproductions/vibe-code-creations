window.CensorImage = (() => {
// ---------- image helpers ----------

// Tiled CLAHE on luminance with temporal smoothing of the lookup tables so
// low-contrast / dark footage becomes readable for the segmentation model
// without flickering.
const CLAHE_GX = 8;
const CLAHE_GY = 6;
function createClahe() {
  return { luts: new Float32Array(CLAHE_GX * CLAHE_GY * 256), ready: false, y: null };
}
function applyClahe(img, w, h, st, strength, fresh) {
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

// Separable max (dilate) / min (erode) filter on a float mask.
function morphMask(src, tmp, w, h, r, dilate) {
  if (r <= 0) return src;
  const pick = dilate ? Math.max : Math.min;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let v = src[row + x];
      const a = Math.max(0, x - r), b = Math.min(w - 1, x + r);
      for (let k = a; k <= b; k++) v = pick(v, src[row + k]);
      tmp[row + x] = v;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let v = tmp[y * w + x];
      const a = Math.max(0, y - r), b = Math.min(h - 1, y + r);
      for (let k = a; k <= b; k++) v = pick(v, tmp[k * w + x]);
      src[y * w + x] = v;
    }
  }
  return src;
}

const smoothstep = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const makeCanvas = (w, h, readback) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return { canvas: c, ctx: c.getContext('2d', readback ? { willReadFrequently: true } : undefined) };
};


return { createClahe, applyClahe, morphMask, smoothstep, makeCanvas };
})();
