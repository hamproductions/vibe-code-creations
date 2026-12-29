// Finds covers that leave a soft picture as it was. Soft shapes have no hard edges between neighbours, so they are
// compared over larger windows: what is left of the shape after taking away an even slope (sky, a lit wall).
const WINDOWS = [[32, 1], [128, 2]];
const SHAPE = 6;
const LEAST_CHANGE = 0.05;

function measure(source, result, mask, width, height, size, step) {
  const windows = [];
  for (let top = 0; top < height; top += size) for (let left = 0; left < width; left += size) {
    let n = 0, x1 = 0, y1 = 0, xx = 0, xy = 0, yy = 0, change = 0;
    const v = [0, 0, 0], vv = [0, 0, 0], xv = [0, 0, 0], yv = [0, 0, 0];
    const right = Math.min(width, left + size);
    const bottom = Math.min(height, top + size);
    for (let py = top; py < bottom; py += step) for (let px = left; px < right; px += step) {
      const pixel = py * width + px;
      if (!mask[pixel]) continue;
      const x = px - left, y = py - top, i = pixel * 4;
      const alpha = source[i + 3] / 255, after = result[i + 3] / 255;
      n++; x1 += x; y1 += y; xx += x * x; xy += x * y; yy += y * y;
      for (let channel = 0; channel < 3; channel++) {
        const value = source[i + channel] * alpha;
        const difference = result[i + channel] * after - value;
        v[channel] += value; vv[channel] += value * value; xv[channel] += x * value; yv[channel] += y * value;
        change += difference * difference;
      }
    }
    if (n < 40) continue;
    const cxx = xx - x1 * x1 / n, cxy = xy - x1 * y1 / n, cyy = yy - y1 * y1 / n;
    const flat = cxx * cyy - cxy * cxy;
    let shape = 0;
    for (let channel = 0; channel < 3; channel++) {
      const cxv = xv[channel] - x1 * v[channel] / n, cyv = yv[channel] - y1 * v[channel] / n;
      const slope = flat > 1e-6 * cxx * cyy ? (cxv * cxv * cyy - 2 * cxv * cyv * cxy + cyv * cyv * cxx) / flat : 0;
      shape += Math.max(0, vv[channel] - v[channel] * v[channel] / n - slope);
    }
    windows.push({ shape: Math.sqrt(shape / n), change: Math.sqrt(change / n) });
  }
  return windows;
}

export const keepsShape = (source, result, mask, width, height) => WINDOWS.some(([size, step]) =>
  measure(source, result, mask, width, height, size, step).some(({ shape, change }) => shape > SHAPE && change < LEAST_CHANGE * shape));
