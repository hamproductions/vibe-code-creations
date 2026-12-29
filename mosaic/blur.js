let nativeBlur;

function canvas(width, height) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element;
}

function supportsBlur() {
  if (nativeBlur !== undefined) return nativeBlur;
  try {
    const source = canvas(9, 9);
    const context = source.getContext("2d");
    context.fillStyle = "#000";
    context.fillRect(0, 0, 9, 9);
    context.fillStyle = "#fff";
    context.fillRect(4, 0, 1, 9);
    const result = canvas(9, 9).getContext("2d");
    result.filter = "blur(1px)";
    result.drawImage(source, 0, 0);
    const pixels = result.getImageData(3, 4, 2, 1).data;
    nativeBlur = pixels[0] > 0 && pixels[4] < 240;
  } catch {
    nativeBlur = false;
  }
  return nativeBlur;
}

function boxPass(source, target, width, height, radius, vertical) {
  const length = vertical ? height : width;
  const lines = vertical ? width : height;
  const step = vertical ? width * 4 : 4;
  const divisor = radius * 2 + 1;
  for (let line = 0; line < lines; line++) {
    const base = vertical ? line * 4 : line * width * 4;
    for (let channel = 0; channel < 4; channel++) {
      let sum = 0;
      for (let offset = -radius; offset <= radius; offset++)
        sum += source[base + Math.min(length - 1, Math.max(0, offset)) * step + channel];
      for (let position = 0; position < length; position++) {
        target[base + position * step + channel] = sum / divisor;
        sum += source[base + Math.min(length - 1, position + radius + 1) * step + channel]
          - source[base + Math.max(0, position - radius) * step + channel];
      }
    }
  }
}

function softwareBlur(image, radius) {
  const data = new Uint8ClampedArray(image.data);
  const scratch = new Uint8ClampedArray(data.length);
  for (let index = 0; index < data.length; index += 4)
    for (let channel = 0; channel < 3; channel++) data[index + channel] *= data[index + 3] / 255;
  let lower = Math.floor(Math.sqrt(4 * radius * radius + 1));
  if (lower % 2 === 0) lower--;
  const upper = lower + 2;
  const count = Math.round((12 * radius * radius - 3 * lower * lower - 12 * lower - 9) / (-4 * lower - 4));
  for (let pass = 0; pass < 3; pass++) {
    const boxRadius = ((pass < count ? lower : upper) - 1) / 2;
    if (!boxRadius) continue;
    boxPass(data, scratch, image.width, image.height, boxRadius, false);
    boxPass(scratch, data, image.width, image.height, boxRadius, true);
  }
  for (let index = 0; index < data.length; index += 4)
    for (let channel = 0; channel < 3; channel++) data[index + channel] = data[index + 3] ? data[index + channel] * 255 / data[index + 3] : 0;
  return new ImageData(data, image.width, image.height);
}

export function blur(image, radius) {
  if (supportsBlur()) {
    try {
      const padding = Math.ceil(radius * 3);
      const source = canvas(image.width + padding * 2, image.height + padding * 2);
      const context = source.getContext("2d");
      context.putImageData(image, padding, padding);
      const columns = [[padding, 1, 0, padding], [padding, image.width, padding, image.width], [padding + image.width - 1, 1, padding + image.width, padding]];
      const rows = [[padding, 1, 0, padding], [padding, image.height, padding, image.height], [padding + image.height - 1, 1, padding + image.height, padding]];
      for (let row = 0; row < 3; row++) for (let column = 0; column < 3; column++) {
        if (row === 1 && column === 1) continue;
        const [sx, sw, dx, dw] = columns[column];
        const [sy, sh, dy, dh] = rows[row];
        context.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
      }
      const output = canvas(image.width, image.height).getContext("2d");
      output.filter = `blur(${radius}px)`;
      output.drawImage(source, -padding, -padding);
      return output.getImageData(0, 0, image.width, image.height);
    } catch {
      nativeBlur = false;
    }
  }
  return softwareBlur(image, radius);
}
