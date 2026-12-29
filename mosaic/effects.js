import { blur } from "./blur.js";
import { brushCovers, checkCover } from "./cover-check.js";
import { paintBrush, rectanglesOf } from "./history.js";
import { keepsShape } from "./soft-check.js";

const MASK_ALPHA_THRESHOLD = 25;
const OVERVIEW_SIDE = 1024;
const BAND_POINTS = 1500000;
// Up to this size the strength counts points of the photo. In a larger one a face has more points, so the blocks grow along.
const REFERENCE_SIDE = 1600;

export function bounds(region, width, height) {
  const x = Math.max(0, Math.min(width, Math.floor(region.x)));
  const y = Math.max(0, Math.min(height, Math.floor(region.y)));
  const right = Math.max(x, Math.min(width, Math.ceil(region.x + region.width)));
  const bottom = Math.max(y, Math.min(height, Math.ceil(region.y + region.height)));
  return { x, y, width: right - x, height: bottom - y };
}

function makeContext(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Not enough memory for the picture.");
  return context;
}

// The blocks are counted from `origin`, a point of the grid, and end at the edges of the region.
function pixelate({ width, height, data }, size, region, origin) {
  const output = new ImageData(new Uint8ClampedArray(data), width, height);
  const right = region.x + region.width;
  const bottom = region.y + region.height;
  const first = (from, start) => start + Math.floor((from - start) / size) * size;
  for (let row = first(region.y, origin.y); row < bottom; row += size) for (let column = first(region.x, origin.x); column < right; column += size) {
    const left = Math.max(region.x, column);
    const top = Math.max(region.y, row);
    const endX = Math.min(right, column + size);
    const endY = Math.min(bottom, row + size);
    let red = 0, green = 0, blue = 0, alpha = 0;
    for (let y = top; y < endY; y++) for (let i = (y * width + left) * 4; i < (y * width + endX) * 4; i += 4) {
      red += data[i] * data[i + 3];
      green += data[i + 1] * data[i + 3];
      blue += data[i + 2] * data[i + 3];
      alpha += data[i + 3];
    }
    const colour = alpha ? [red, green, blue].map((sum) => Math.floor(sum / alpha)) : [0, 0, 0];
    colour.push(Math.floor(alpha / ((endX - left) * (endY - top))));
    for (let y = top; y < endY; y++) for (let i = (y * width + left) * 4; i < (y * width + endX) * 4; i += 4) output.data.set(colour, i);
  }
  return output;
}

const touch = (a, b) => a.x <= b.x + b.width && b.x <= a.x + a.width && a.y <= b.y + b.height && b.y <= a.y + a.height;
function join(boxes) {
  const joined = [];
  for (let box of boxes) {
    for (let i = joined.length - 1; i >= 0; i--) {
      if (!touch(box, joined[i])) continue;
      const [other] = joined.splice(i, 1);
      const x = Math.min(box.x, other.x);
      const y = Math.min(box.y, other.y);
      box = { x, y, width: Math.max(box.x + box.width, other.x + other.width) - x, height: Math.max(box.y + box.height, other.y + other.height) - y };
      i = joined.length;
    }
    joined.push(box);
  }
  return joined;
}

// The parts of the photo that hold brush marks, found on a small copy so that a large photo needs little memory.
function brushBoxes(covers, scale, width, height) {
  const small = Math.min(1, OVERVIEW_SIDE / Math.max(width, height));
  const w = Math.ceil(width * small);
  const h = Math.ceil(height * small);
  const context = makeContext(w, h);
  paintBrush(context, covers, scale * small);
  const { data } = context.getImageData(0, 0, w, h);
  const mask = Uint8Array.from({ length: w * h }, (_, pixel) => (data[pixel * 4 + 3] ? 1 : 0));
  const spare = 1 / small + 1;
  return join(brushCovers(mask, w).map((pixels) => {
    let left = w, top = h, right = 0, bottom = 0;
    for (const pixel of pixels) {
      const x = pixel % w;
      const y = (pixel - x) / w;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
    return bounds({ x: left / small - spare, y: top / small - spare, width: (right - left) / small + 2 * spare, height: (bottom - top) / small + 2 * spare }, width, height);
  }));
}

function brushMask(covers, scale, { x, y, width, height }) {
  const context = makeContext(width, height);
  paintBrush(context, covers, scale, x, y);
  const { data } = context.getImageData(0, 0, width, height);
  return Uint8Array.from({ length: width * height }, (_, pixel) => (data[pixel * 4 + 3] > MASK_ALPHA_THRESHOLD ? 1 : 0));
}

// Splits an area into strips, so that a photo from a phone does not have to stand in memory several times.
function* strips(area) {
  const height = Math.max(64, Math.floor(BAND_POINTS / area.width));
  for (let y = area.y; y < area.y + area.height; y += height)
    yield { x: area.x, y, width: area.width, height: Math.min(height, area.y + area.height - y) };
}

// The strip together with everything the effect mixes into it, cut so that no block is torn.
function surroundings(strip, area, shift, size, reach, width, height) {
  const start = (from, edge) => Math.max(0, from <= edge ? from : edge - shift + Math.floor((from - edge + shift) / size) * size);
  const end = (to, edge, last, limit) => Math.min(limit, to >= last ? to : edge - shift + Math.ceil((to - edge + shift) / size) * size);
  const x = start(strip.x - reach, area.x);
  const y = start(strip.y - reach, area.y);
  const right = end(strip.x + strip.width + reach, area.x, area.x + area.width, width);
  const bottom = end(strip.y + strip.height + reach, area.y, area.y + area.height, height);
  return { x, y, width: right - x, height: bottom - y };
}

// Covers the photo that is already drawn on `ctx`. Answers whether every cover really hides what is under it.
// An edge that lies exactly between two blocks survives pixelation. Half a block further it does not.
export function applyCovers(options) {
  const { width, height } = options.ctx.canvas;
  const strength = Math.round(options.strength * Math.max(1, Math.max(width, height) / REFERENCE_SIDE));
  const scaled = { ...options, strength };
  return coverWith(scaled, 0) || (options.type === "pixelate" && strength > 1 && coverWith(scaled, Math.floor(strength / 2)));
}

function coverWith({ ctx, image, covers, type, strength }, shift) {
  const { width, height } = ctx.canvas;
  const scale = width / image.naturalWidth;
  const down = height / image.naturalHeight;
  const size = type === "blur" ? 1 : Math.max(1, type === "pixelate" ? strength : Math.round(strength * 0.7));
  const radius = type === "pixelate" ? 0 : Math.max(1, Math.round(type === "blur" ? strength * 0.5 : size * 0.6));
  const reach = radius ? radius * 3 + 1 : 0;
  const whole = { x: 0, y: 0, width, height };
  const areas = [
    ...rectanglesOf(covers)
      .map((cover) => bounds({ x: cover.x * scale, y: cover.y * down, width: cover.width * scale, height: cover.height * down }, width, height))
      .filter((area) => area.width && area.height)
      .map((area) => ({ area, grid: area })),
    ...brushBoxes(covers, scale, width, height).map((area) => ({ area, grid: whole, brush: true }))
  ];
  const photo = ({ x, y, width: w, height: h }) => {
    const context = makeContext(w, h);
    context.drawImage(image, -x, -y, width, height);
    return context.getImageData(0, 0, w, h);
  };
  const maskOf = (strip, brush) => (brush ? brushMask(covers, scale, strip) : new Uint8Array(strip.width * strip.height).fill(1));

  for (const { area, grid, brush } of areas) for (const strip of strips(area)) {
    const mask = maskOf(strip, brush);
    const part = surroundings(strip, grid, shift, size, reach, width, height);
    let effect = photo(part);
    if (size > 1) {
      const inner = bounds({ x: grid.x - part.x, y: grid.y - part.y, width: grid.width, height: grid.height }, part.width, part.height);
      effect = pixelate(effect, size, inner, { x: grid.x - shift - part.x, y: grid.y - shift - part.y });
    }
    if (radius) effect = blur(effect, radius);
    const result = ctx.getImageData(strip.x, strip.y, strip.width, strip.height);
    for (let y = 0; y < strip.height; y++) for (let x = 0; x < strip.width; x++) {
      const pixel = y * strip.width + x;
      if (!mask[pixel]) continue;
      const from = ((y + strip.y - part.y) * part.width + x + strip.x - part.x) * 4;
      for (let channel = 0; channel < 4; channel++) result.data[pixel * 4 + channel] = effect.data[from + channel];
    }
    ctx.putImageData(result, strip.x, strip.y);
  }

  for (const { area, brush } of areas) for (const strip of strips(area)) {
    const mask = maskOf(strip, brush);
    const before = photo(strip).data;
    const after = ctx.getImageData(strip.x, strip.y, strip.width, strip.height).data;
    if (keepsShape(before, after, mask, strip.width, strip.height)) return false;
    const covered = (pixel) => mask[pixel] > 0;
    if (!brushCovers(mask, strip.width).every((pixels) => checkCover(before, after, pixels, strip.width, covered))) return false;
  }
  return true;
}
