import createCoverKeys from "./cover-keys.js";
import { boxOf, paintBrush, rectanglesOf } from "./history.js";

const TAP = 5;
const BRUSH_VISUAL_OPACITY = 0.25;

export default function create(context) {
  const { state, history, originalImage, selectionCanvas, selectionCtx, pixelatedCanvas, rectangleToolBtn, brushToolBtn, brushSpecificControls, brushSizeRange, brushModeToggleBtn, rectangleToolInstructions, clearSelectionBtn, undoBtn, HIDDEN_CLASS, ACTIVE_TOOL_RECTANGLE, ACTIVE_TOOL_BRUSH, BRUSH_MODE_DRAW, BRUSH_MODE_ERASE, BRUSH_DRAW_COLOR, CURSOR_DEFAULT, CURSOR_CROSSHAIR, showToast, applyEffect } = context;
  const brushLayer = document.createElement("canvas");
  let gesture = null;

  const toPhoto = (clientX, clientY) => {
    const box = originalImage.getBoundingClientRect();
    const { naturalWidth, naturalHeight } = state.uploadedImage;
    return [((clientX - box.left) * naturalWidth) / box.width, ((clientY - box.top) * naturalHeight) / box.height];
  };
  const photoPointsPerScreenPoint = () => state.uploadedImage.naturalWidth / originalImage.getBoundingClientRect().width;
  const asRectangle = ({ from, to }) => {
    const least = TAP * photoPointsPerScreenPoint();
    return {
      kind: "rectangle",
      x: Math.min(from[0], to[0]),
      y: Math.min(from[1], to[1]),
      width: Math.max(least, Math.abs(to[0] - from[0])),
      height: Math.max(least, Math.abs(to[1] - from[1]))
    };
  };

  function drawPicked(cover, scale) {
    const { x, y, width, height } = boxOf(cover);
    selectionCtx.setLineDash([]);
    for (const [color, line] of [["#fff", 6], ["rgb(0, 123, 255)", 3]]) {
      selectionCtx.strokeStyle = color;
      selectionCtx.lineWidth = line;
      if (cover.kind === "rectangle") selectionCtx.strokeRect(x * scale, y * scale, width * scale, height * scale);
      else {
        selectionCtx.beginPath();
        selectionCtx.arc((x + width / 2) * scale, (y + height / 2) * scale, (width / 2) * scale, 0, Math.PI * 2);
        selectionCtx.stroke();
      }
    }
  }

  function drawRectangle({ x, y, width, height }, scale, dash) {
    selectionCtx.setLineDash(dash);
    selectionCtx.strokeRect(x * scale, y * scale, width * scale, height * scale);
    selectionCtx.fillRect(x * scale, y * scale, width * scale, height * scale);
  }

  function redrawSelectionLayer() {
    const { width, height } = selectionCanvas;
    selectionCtx.clearRect(0, 0, width, height);
    if (!state.uploadedImage || !width || !height) return;
    const scale = width / state.uploadedImage.naturalWidth;
    const covers = gesture?.kind === "stroke" ? [...history.covers(), gesture] : history.covers();
    brushLayer.width = width;
    brushLayer.height = height;
    paintBrush(brushLayer.getContext("2d"), covers, scale);
    selectionCtx.globalAlpha = BRUSH_VISUAL_OPACITY;
    selectionCtx.drawImage(brushLayer, 0, 0);
    selectionCtx.globalAlpha = 1;
    selectionCtx.strokeStyle = "rgba(0, 123, 255, 0.9)";
    selectionCtx.lineWidth = 2;
    selectionCtx.fillStyle = "rgba(0, 123, 255, 0.05)";
    for (const cover of rectanglesOf(covers)) drawRectangle(cover, scale, [5, 5]);
    if (gesture?.kind === "rectangle" && gesture.moved) drawRectangle(asRectangle(gesture), scale, [3, 3]);
    const picked = document.activeElement === selectionCanvas && keys.picked();
    if (picked) drawPicked(picked, scale);
    selectionCtx.setLineDash([]);
  }

  // Lays the drawing surface exactly over the photo, wherever and however large it is shown now.
  function layout() {
    if (!state.uploadedImage) return;
    const box = originalImage.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const parent = selectionCanvas.offsetParent || document.body;
    const outside = parent.getBoundingClientRect();
    selectionCanvas.style.left = `${box.left - outside.left - (parent.clientLeft || 0)}px`;
    selectionCanvas.style.top = `${box.top - outside.top - (parent.clientTop || 0)}px`;
    const width = Math.round(box.width);
    const height = Math.round(box.height);
    if (selectionCanvas.width !== width) selectionCanvas.width = width;
    if (selectionCanvas.height !== height) selectionCanvas.height = height;
    pixelatedCanvas.style.width = `${width}px`;
    pixelatedCanvas.style.height = `${height}px`;
    redrawSelectionLayer();
  }

  function generateBrushCursorSVG(size, mode, baseDrawColor) {
    const diameter = Math.max(4, parseInt(size));
    const svgDimension = diameter;
    const center = svgDimension / 2;
    let fillColor, strokeColor, strokeWidth;
    if (mode === BRUSH_MODE_ERASE) {
      fillColor = "rgba(255, 100, 100, 0.3)";
      strokeColor = "rgb(220, 53, 69)";
      strokeWidth = 1.5;
    } else {
      const rgbValues = baseDrawColor.match(/\d+/g);
      if (rgbValues && rgbValues.length === 3) {
        fillColor = `rgba(${rgbValues[0]}, ${rgbValues[1]}, ${rgbValues[2]}, 0.4)`;
        strokeColor = `rgb(${rgbValues[0]}, ${rgbValues[1]}, ${rgbValues[2]})`;
      } else {
        fillColor = "rgba(0, 123, 255, 0.4)";
        strokeColor = "rgb(0, 123, 255)";
      }
      strokeWidth = 1;
    }
    const circlePathRadius = Math.max(0, (diameter - strokeWidth) / 2);
    const svgContent = `
      <svg xmlns="http://www.w3.org/2000/svg" width="${svgDimension}" height="${svgDimension}" viewBox="0 0 ${svgDimension} ${svgDimension}">
        <circle cx="${center}" cy="${center}" r="${circlePathRadius}" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>
      </svg>
    `;
    return `url(data:image/svg+xml;base64,${btoa(svgContent)}) ${Math.floor(
      center
    )} ${Math.floor(center)}, auto`;
  }
  function updateSelectionButtons() {
    const pressed = [clearSelectionBtn, undoBtn].find((button) => button === document.activeElement && button.matches(":focus-visible"));
    clearSelectionBtn.classList.toggle(HIDDEN_CLASS, !history.covers().length);
    undoBtn.classList.toggle(HIDDEN_CLASS, !history.canUndo());
    // A button that goes away takes the focus of the keyboard with it, so it is handed to its neighbour.
    if (pressed?.classList.contains(HIDDEN_CLASS)) [undoBtn, brushToolBtn].find((button) => !button.classList.contains(HIDDEN_CLASS)).focus();
  }

  function updateToolUI() {
    const isBrushTool = state.activeTool === ACTIVE_TOOL_BRUSH;
    brushToolBtn.classList.toggle("bg-pink-700", isBrushTool);
    rectangleToolBtn.classList.toggle("bg-indigo-700", !isBrushTool);
    brushToolBtn.setAttribute("aria-pressed", String(isBrushTool));
    rectangleToolBtn.setAttribute("aria-pressed", String(!isBrushTool));
    if (rectangleToolInstructions) rectangleToolInstructions.classList.toggle(HIDDEN_CLASS, isBrushTool);
    selectionCanvas.style.cursor = !state.uploadedImage
      ? CURSOR_DEFAULT
      : isBrushTool
        ? generateBrushCursorSVG(state.currentBrushSize, state.brushMode, BRUSH_DRAW_COLOR)
        : CURSOR_CROSSHAIR;
    brushSpecificControls.classList.toggle(HIDDEN_CLASS, !isBrushTool);
    brushSpecificControls.classList.toggle("flex", isBrushTool);
    redrawSelectionLayer();
    updateSelectionButtons();
  }

  // Every change of the covers ends here, so the picture below always shows the covers of the moment.
  function coversChanged() {
    redrawSelectionLayer();
    updateSelectionButtons();
    applyEffect();
  }

  // Without a photo there is nothing to cover, so the surface takes neither taps nor the focus.
  function setDrawable(isOn) {
    selectionCanvas.style.pointerEvents = isOn ? "auto" : "none";
    selectionCanvas.inert = !isOn;
  }

  function chooseTool(tool) {
    finishGesture();
    state.activeTool = tool;
    updateToolUI();
  }
  rectangleToolBtn.addEventListener("click", () => chooseTool(ACTIVE_TOOL_RECTANGLE));
  brushToolBtn.addEventListener("click", () => chooseTool(ACTIVE_TOOL_BRUSH));
  clearSelectionBtn.addEventListener("click", () => {
    finishGesture();
    history.clear();
    coversChanged();
  });
  undoBtn.addEventListener("click", () => {
    finishGesture();
    history.undo();
    coversChanged();
  });
  brushSizeRange.addEventListener("input", (e) => {
    state.currentBrushSize = parseInt(e.target.value);
    e.target.nextElementSibling.value = e.target.value;
    updateToolUI();
  });
  brushModeToggleBtn.addEventListener("click", () => {
    const erase = state.brushMode === BRUSH_MODE_DRAW;
    state.brushMode = erase ? BRUSH_MODE_ERASE : BRUSH_MODE_DRAW;
    brushModeToggleBtn.setAttribute("aria-pressed", String(erase));
    brushModeToggleBtn.innerHTML = `<i aria-hidden="true" class="fas fa-${erase ? "eraser" : "paint-brush"}"></i>`;
    brushModeToggleBtn.title = erase ? "Switch to Draw Mode" : "Switch to Erase Mode";
    updateToolUI();
  });

  function handlePointerDown(clientX, clientY) {
    if (!state.ready) return;
    finishGesture();
    layout();
    const from = toPhoto(clientX, clientY);
    gesture = state.activeTool === ACTIVE_TOOL_BRUSH
      ? { kind: "stroke", erase: state.brushMode === BRUSH_MODE_ERASE, size: state.currentBrushSize * photoPointsPerScreenPoint(), points: [from] }
      : { kind: "rectangle", from, to: from, screen: [clientX, clientY], moved: false };
    redrawSelectionLayer();
  }
  function handlePointerMove(clientX, clientY) {
    if (!gesture) return;
    const to = toPhoto(clientX, clientY);
    if (gesture.kind === "stroke") gesture.points.push(to);
    else {
      gesture.to = to;
      gesture.moved ||= Math.max(Math.abs(clientX - gesture.screen[0]), Math.abs(clientY - gesture.screen[1])) > TAP;
    }
    redrawSelectionLayer();
  }
  // Keeps what was drawn, also when the finger left the photo or the system took over the touch.
  function finishGesture(tapped) {
    if (!gesture) return;
    const done = gesture;
    gesture = null;
    if (done.kind === "stroke") {
      if (done.erase && !history.covers().some(({ kind, erase }) => kind === "stroke" && !erase)) return redrawSelectionLayer();
      history.add(done);
    }
    else if (done.moved) history.add(asRectangle(done));
    else {
      const [x, y] = done.from;
      const cover = tapped && rectanglesOf(history.covers()).reverse().find((one) => x >= one.x && x <= one.x + one.width && y >= one.y && y <= one.y + one.height);
      if (!cover) return redrawSelectionLayer();
      history.remove(cover);
      showToast("Cover removed. Undo brings it back.");
    }
    coversChanged();
  }

  selectionCanvas.addEventListener("mousedown", (e) => handlePointerDown(e.clientX, e.clientY));
  selectionCanvas.addEventListener("mousemove", (e) => handlePointerMove(e.clientX, e.clientY));
  selectionCanvas.addEventListener("mouseup", () => finishGesture(true));
  // A fast mouse leaves far behind the last point it reported on the photo.
  selectionCanvas.addEventListener("mouseleave", (e) => {
    handlePointerMove(e.clientX, e.clientY);
    finishGesture();
  });
  const onTouch = (run) => (e) => {
    if (!state.uploadedImage) return;
    e.preventDefault();
    run(e.touches[0]);
  };
  selectionCanvas.addEventListener("touchstart", onTouch((touch) => handlePointerDown(touch.clientX, touch.clientY)));
  selectionCanvas.addEventListener("touchmove", onTouch((touch) => handlePointerMove(touch.clientX, touch.clientY)));
  selectionCanvas.addEventListener("touchend", onTouch(() => finishGesture(true)));
  selectionCanvas.addEventListener("touchcancel", onTouch(() => finishGesture()));

  const keys = createCoverKeys({ ...context, finishGesture, coversChanged, redraw: redrawSelectionLayer });

  window.addEventListener("resize", () => requestAnimationFrame(layout));
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(() => requestAnimationFrame(layout));
    observer.observe(originalImage);
    observer.observe(document.body);
  }

  return {
    layout,
    updateToolUI,
    setDrawable,
    coversChanged,
    finishGesture,
    dropGesture: () => { gesture = null; }
  };
}
