import { blur } from "./blur.js";
import { brushCovers, checkCover } from "./cover-check.js";

export function bounds(region, width, height) {
  const x = Math.max(0, Math.min(width, Math.floor(region.x)));
  const y = Math.max(0, Math.min(height, Math.floor(region.y)));
  const right = Math.max(x, Math.min(width, Math.ceil(region.x + region.width)));
  const bottom = Math.max(y, Math.min(height, Math.ceil(region.y + region.height)));
  return { x, y, width: right - x, height: bottom - y };
}

function* pixels(region, width) {
  for (let y = region.y; y < region.y + region.height; y++)
    for (let x = region.x; x < region.x + region.width; x++) yield y * width + x;
}

function pixelate(source, size, regions) {
  const { width, height, data } = source;
  const output = new ImageData(new Uint8ClampedArray(data), width, height);
  for (const region of regions) {
    for (let y = region.y; y < region.y + region.height; y += size) {
      for (let x = region.x; x < region.x + region.width; x += size) {
        const block = { x, y, width: Math.min(size, region.x + region.width - x), height: Math.min(size, region.y + region.height - y) };
        const total = [0, 0, 0, 0];
        for (const pixel of pixels(block, width)) {
          const index = pixel * 4;
          for (let channel = 0; channel < 3; channel++) total[channel] += data[index + channel] * data[index + 3];
          total[3] += data[index + 3];
        }
        const colour = total.map((value, channel) => channel === 3 ? Math.floor(value / (block.width * block.height)) : total[3] ? Math.floor(value / total[3]) : 0);
        for (const pixel of pixels(block, width)) output.data.set(colour, pixel * 4);
      }
    }
  }
  return output;
}

export function applyCensorship({ ctx, selectionCanvas, rectangles, tool, type, strength, alphaThreshold }) {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const source = ctx.getImageData(0, 0, width, height);
  const regions = rectangles.map((region) => bounds(region, width, height)).filter((region) => region.width && region.height);
  const mask = new Uint8Array(width * height);
  let covers;
  if (tool === "brush") {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d");
    context.drawImage(selectionCanvas, 0, 0, width, height);
    const data = context.getImageData(0, 0, width, height).data;
    for (let pixel = 0; pixel < mask.length; pixel++) mask[pixel] = data[pixel * 4 + 3] > alphaThreshold ? 1 : 0;
    covers = brushCovers(mask, width);
  } else {
    for (const region of regions) for (const pixel of pixels(region, width)) mask[pixel] = 1;
  }
  const areas = tool === "brush" ? [{ x: 0, y: 0, width, height }] : regions;
  let effect = source;
  if (type !== "blur") effect = pixelate(source, type === "pixelate" ? strength : Math.max(1, Math.round(strength * 0.7)), areas);
  if (type !== "pixelate") effect = blur(effect, type === "blur" ? Math.max(1, Math.round(strength * 0.5)) : Math.max(1, Math.round(Math.round(strength * 0.7) * 0.6)));
  const result = new ImageData(new Uint8ClampedArray(source.data), width, height);
  for (let pixel = 0; pixel < mask.length; pixel++) if (mask[pixel]) result.data.set(effect.data.subarray(pixel * 4, pixel * 4 + 4), pixel * 4);
  ctx.putImageData(result, 0, 0);
  const actual = ctx.getImageData(0, 0, width, height).data;
  if (tool === "brush") return covers.every((cover) => checkCover(source.data, actual, cover, width, (pixel) => !!mask[pixel]));
  return regions.every((region) => checkCover(source.data, actual, pixels(region, width), width, (pixel) => {
    const x = pixel % width; const y = Math.floor(pixel / width);
    return x >= region.x && x < region.x + region.width && y >= region.y && y < region.y + region.height;
  }));
}
