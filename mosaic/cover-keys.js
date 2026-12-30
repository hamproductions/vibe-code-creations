import { rectanglesOf } from "./history.js";

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const SIZES = { "+": 1.1, "=": 1.1, "-": 1 / 1.1, "_": 1 / 1.1 };
const FIRST_SIZE = 0.25;
const LEAST_SIZE = 0.02;
const STEP = 0.01;
const LARGE_STEP = 0.05;
const TELL_AFTER = 300;
const APPLY_AFTER = 200;

// Covers without a mouse: the same rectangles, set and changed by key while the photo has the focus.
export default function create({ state, history, originalImage, selectionCanvas, coverStatus, debounce, showToast, applyEffect, finishGesture, coversChanged, redraw }) {
  const applyLater = debounce(applyEffect, APPLY_AFTER);
  let chosen = null;

  const rectangles = () => rectanglesOf(history.covers());
  const picked = () => (history.covers().includes(chosen) ? chosen : null);
  const photo = () => ({ wide: state.uploadedImage.naturalWidth, high: state.uploadedImage.naturalHeight });

  // Keeps a cover on the photo.
  const inside = ({ x, y, width, height }) => {
    const { wide, high } = photo();
    const size = { width: Math.min(width, wide), height: Math.min(height, high) };
    return { kind: "rectangle", x: Math.max(0, Math.min(wide - size.width, x)), y: Math.max(0, Math.min(high - size.height, y)), ...size };
  };
  const around = (x, y, width, height) => inside({ x: x - width / 2, y: y - height / 2, width, height });

  const tell = debounce(() => {
    const cover = picked();
    if (!cover) return;
    const { wide, high } = photo();
    const percent = (part, whole) => `${Math.round((part / whole) * 100)}%`;
    const all = rectangles();
    coverStatus.textContent = `Cover ${all.indexOf(cover) + 1} of ${all.length}: ${percent(cover.x, wide)} from the left, ${percent(cover.y, high)} from the top, ${percent(cover.width, wide)} wide, ${percent(cover.height, high)} high.`;
  }, TELL_AFTER);

  // A tall photo is higher than the screen, and the cover may stand outside of it.
  function show({ y, height }) {
    const box = originalImage.getBoundingClientRect();
    const middle = box.top + ((y + height / 2) / photo().high) * box.height;
    if (middle < 0 || middle > window.innerHeight) window.scrollBy(0, middle - window.innerHeight / 2);
  }

  function choose(cover) {
    chosen = cover;
    show(cover);
    tell();
  }

  function add() {
    const { wide, high } = photo();
    const size = Math.min(wide, high) * FIRST_SIZE;
    const cover = around(wide / 2, high / 2, size, size);
    history.add(cover);
    choose(cover);
    coversChanged();
  }

  function change(cover, changed, isHeld) {
    const isSame = ["x", "y", "width", "height"].every((side) => changed[side] === cover[side]);
    if (!isSame) history.replace(cover, changed, isHeld);
    choose(isSame ? cover : changed);
    if (isSame) return;
    redraw();
    // The picture below follows when the key rests, but a file made before this must not be shared any more.
    state.shareFile = null;
    state.version++;
    applyLater();
  }

  function move(cover, [x, y], share, isHeld) {
    const step = Math.max(...Object.values(photo())) * share;
    change(cover, inside({ ...cover, x: cover.x + x * step, y: cover.y + y * step }), isHeld);
  }

  function resize(cover, factor, isHeld) {
    const least = Math.min(...Object.values(photo())) * LEAST_SIZE;
    const [width, height] = [cover.width, cover.height].map((side) => Math.max(least, side * factor));
    change(cover, around(cover.x + cover.width / 2, cover.y + cover.height / 2, width, height), isHeld);
  }

  function remove(cover) {
    history.remove(cover);
    chosen = null;
    coverStatus.textContent = "";
    showToast("Cover removed. Undo brings it back.");
    coversChanged();
  }

  function next() {
    const all = rectangles();
    choose(all[(all.indexOf(picked()) + 1) % all.length]);
    redraw();
  }

  function actionFor({ key, shiftKey, repeat }) {
    if (key === "Enter" || key === " ") return () => repeat || add();
    // After Undo or Clear the chosen one may be gone. Then the last one counts.
    const cover = picked() ?? rectangles().pop();
    if (!cover) return null;
    if (key === "Delete" || key === "Backspace") return () => repeat || remove(cover);
    if (key.toLowerCase() === "n") return next;
    if (ARROWS[key]) return () => move(cover, ARROWS[key], shiftKey ? LARGE_STEP : STEP, repeat);
    if (SIZES[key]) return () => resize(cover, SIZES[key], repeat);
    return null;
  }

  selectionCanvas.addEventListener("keydown", (event) => {
    if (!state.ready || event.ctrlKey || event.metaKey || event.altKey) return;
    const action = actionFor(event);
    if (!action) return;
    event.preventDefault();
    finishGesture();
    action();
  });
  selectionCanvas.addEventListener("focus", redraw);
  selectionCanvas.addEventListener("blur", () => {
    coverStatus.textContent = "";
    redraw();
  });

  return { picked };
}
