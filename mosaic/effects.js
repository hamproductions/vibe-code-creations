import { blur } from "./blur.js";
import { brushCovers, checkCover } from "./cover-check.js";
import { paintBrush, rectanglesOf } from "./history.js";
import { keepsShape } from "./soft-check.js";

const MASK_ALPHA_THRESHOLD = 25;
const OVERVIEW_SIDE = 1024;
const BAND_POINTS = 1500000;
// Up to these sizes the strength counts points of the photo. A larger photo or a larger covered place shows more of a face
// in the same number of points, so the effect grows along: about six blocks across the place at the usual strength.
const REFERENCE_SIDE = 1600;
const REFERENCE_COVER = 150;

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
      box = { x, y, width: Math.max(box.x + box.width, other.x + other.width) - x, height: Math.max(box.y + box.height, other.y + other.height) - y, points: box.points + other.points };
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
    const box = bounds({ x: left / small - spare, y: top / small - spare, width: (right - left) / small + 2 * spare, height: (bottom - top) / small + 2 * spare }, width, height);
    return { ...box, points: pixels.length / small ** 2 };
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

// The effect over one place, calculated on a copy of the photo that is smaller by `grain`. What is left is coarser than that copy anyway.
function effectOver({ image, type, strength }, { area, brush, thick }, shift, width, height) {
  const grain = Math.max(1, Math.max(width, height) / REFERENCE_SIDE, thick / REFERENCE_COVER);
  const w = Math.max(1, Math.round(width / grain));
  const h = Math.max(1, Math.round(height / grain));
  const [across, down] = [w / width, h / height];
  const size = type === "blur" ? 1 : Math.max(1, type === "pixelate" ? strength : Math.round(strength * 0.7));
  const radius = type === "pixelate" ? 0 : Math.max(1, Math.round(type === "blur" ? strength * 0.5 : size * 0.6));
  // Blocks torn at the edge of the copy must not reach the place, not even through the blur.
  const margin = size + (radius ? radius * 3 + 1 : 0);
  const place = { x: area.x * across, y: area.y * down, width: area.width * across, height: area.height * down };
  const part = bounds({ x: place.x - margin, y: place.y - margin, width: place.width + 2 * margin, height: place.height + 2 * margin }, w, h);
  const grid = brush ? { x: 0, y: 0, width: w, height: h } : bounds(place, w, h);
  const context = makeContext(part.width, part.height);
  context.drawImage(image, -part.x, -part.y, w, h);
  let effect = context.getImageData(0, 0, part.width, part.height);
  if (size > 1) {
    const inner = bounds({ x: grid.x - part.x, y: grid.y - part.y, width: grid.width, height: grid.height }, part.width, part.height);
    effect = pixelate(effect, size, inner, { x: grid.x - shift - part.x, y: grid.y - shift - part.y });
  }
  if (radius) effect = blur(effect, radius);
  context.putImageData(effect, 0, 0);
  return (strip) => {
    const target = makeContext(strip.width, strip.height);
    target.imageSmoothingEnabled = type !== "pixelate";
    target.drawImage(context.canvas, part.x / across - strip.x, part.y / down - strip.y, part.width / across, part.height / down);
    return target.getImageData(0, 0, strip.width, strip.height).data;
  };
}

// Covers the photo that is already drawn on `ctx`. Answers whether every cover really hides what is under it.
// An edge that lies exactly between two blocks survives pixelation. Half a block further it does not.
export function applyCovers(options) {
  return coverWith(options, 0) || (options.type === "pixelate" && options.strength > 1 && coverWith(options, Math.floor(options.strength / 2)));
}

function coverWith({ ctx, image, covers, type, strength }, shift) {
  const { width, height } = ctx.canvas;
  const scale = width / image.naturalWidth;
  const down = height / image.naturalHeight;
  const areas = [
    ...rectanglesOf(covers)
      .map((cover) => bounds({ x: cover.x * scale, y: cover.y * down, width: cover.width * scale, height: cover.height * down }, width, height))
      .filter((area) => area.width && area.height)
      .map((area) => ({ area, points: area.width * area.height })),
    ...brushBoxes(covers, scale, width, height).map(({ points, ...area }) => ({ area, points, brush: true }))
  ];
  // Covers next to each other hide one thing together, so they count as one place.
  const groups = join(areas.map(({ area, points }) => ({ ...area, points })));
  for (const place of areas) {
    const { width: across, height: high, points } = groups.find((group) => touch(place.area, group));
    place.thick = Math.min(across, high, points / Math.max(across, high));
  }
  const maskOf = (strip, brush) => (brush ? brushMask(covers, scale, strip) : new Uint8Array(strip.width * strip.height).fill(1));

  for (const place of areas) {
    const coverOf = effectOver({ image, type, strength }, place, shift, width, height);
    for (const strip of strips(place.area)) {
      const mask = maskOf(strip, place.brush);
      const cover = coverOf(strip);
      const result = ctx.getImageData(strip.x, strip.y, strip.width, strip.height);
      for (let pixel = 0; pixel < mask.length; pixel++)
        if (mask[pixel]) for (let i = pixel * 4; i < pixel * 4 + 4; i++) result.data[i] = cover[i];
      ctx.putImageData(result, strip.x, strip.y);
    }
  }

  const photo = ({ x, y, width: w, height: h }) => {
    const context = makeContext(w, h);
    context.drawImage(image, -x, -y, width, height);
    return context.getImageData(0, 0, w, h).data;
  };
  for (const { area, brush } of areas) for (const strip of strips(area)) {
    const mask = maskOf(strip, brush);
    const before = photo(strip);
    const after = ctx.getImageData(strip.x, strip.y, strip.width, strip.height).data;
    if (keepsShape(before, after, mask, strip.width, strip.height)) return false;
    const covered = (pixel) => mask[pixel] > 0;
    if (!brushCovers(mask, strip.width).every((pixels) => checkCover(before, after, pixels, strip.width, covered))) return false;
  }
  return true;
}
