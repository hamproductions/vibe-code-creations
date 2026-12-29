export function checkCover(source, result, indices, width, covered) {
  const tiles = new Map();
  const changed = (pixel) => {
    const index = pixel * 4;
    let change = Math.abs(source[index + 3] - result[index + 3]);
    for (let channel = 0; channel < 3; channel++)
      change += Math.abs(source[index + channel] * source[index + 3] - result[index + channel] * result[index + 3]) / 255;
    return change > 3;
  };
  for (const pixel of indices) {
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    const key = `${x >> 3},${y >> 3}`;
    let tile = tiles.get(key);
    if (!tile) tiles.set(key, tile = { detail: false, changed: false });
    const index = pixel * 4;
    const difference = (other) => {
      const alpha = source[index + 3] / 255;
      const otherAlpha = source[other * 4 + 3] / 255;
      let distance = Math.abs(alpha - otherAlpha) * 255;
      for (let channel = 0; channel < 3; channel++)
        distance += Math.abs(source[index + channel] * alpha - source[other * 4 + channel] * otherAlpha);
      return distance;
    };
    for (const other of [x > 0 ? pixel - 1 : -1, y > 0 ? pixel - width : -1]) {
      if (other >= 0 && covered(other) && difference(other) > 24) {
        tile.detail = true;
        if (changed(pixel) || changed(other)) tile.changed = true;
      }
    }
  }
  return [...tiles.values()].every(({ detail, changed }) => !detail || changed);
}

export function brushCovers(mask, width) {
  const count = mask.reduce((total, value) => total + (value ? 1 : 0), 0);
  const queue = new Uint32Array(count);
  const covers = [];
  let end = 0;
  for (let pixel = 0; pixel < mask.length; pixel++) {
    if (mask[pixel] !== 1) continue;
    const start = end;
    queue[end++] = pixel;
    mask[pixel] = 2;
    for (let current = start; current < end; current++) {
      const index = queue[current];
      const x = index % width;
      for (const next of [x ? index - 1 : -1, x < width - 1 ? index + 1 : -1, index - width, index + width]) {
        if (next >= 0 && next < mask.length && mask[next] === 1) {
          mask[next] = 2;
          queue[end++] = next;
        }
      }
    }
    covers.push(queue.subarray(start, end));
  }
  return covers;
}
