export default function create(context) {
  const { state, originalImage, selectionCanvas, rectangleToolBtn, brushToolBtn, brushSpecificControls, brushSizeRange, brushModeToggleBtn, rectangleToolInstructions, selectionCtx, HIDDEN_CLASS, ACTIVE_TOOL_RECTANGLE, ACTIVE_TOOL_BRUSH, BRUSH_MODE_DRAW, BRUSH_MODE_ERASE, MIN_RECT_SELECTION_SIZE, BRUSH_DRAW_COLOR, BRUSH_VISUAL_OPACITY, CURSOR_DEFAULT, CURSOR_CROSSHAIR, saveSelectionState, updateSelectionButtonsVisibility, clearSelection, applyEffect } = context;
  function scaleRectToDisplay(originalImgRect) {
    if (
      !state.uploadedImage ||
      !originalImage ||
      originalImage.clientWidth === 0 ||
      originalImage.clientHeight === 0
    )
      return null;
    const scaleX = originalImage.clientWidth / state.uploadedImage.naturalWidth;
    const scaleY = originalImage.clientHeight / state.uploadedImage.naturalHeight;
    return {
      x: originalImgRect.x * scaleX,
      y: originalImgRect.y * scaleY,
      width: originalImgRect.width * scaleX,
      height: originalImgRect.height * scaleY
    };
  }
  function scaleRectToOriginal(displayRect) {
    if (
      !state.uploadedImage ||
      !originalImage ||
      originalImage.clientWidth === 0 ||
      originalImage.clientHeight === 0
    )
      return null;
    const scaleX = state.uploadedImage.naturalWidth / originalImage.clientWidth;
    const scaleY = state.uploadedImage.naturalHeight / originalImage.clientHeight;
    return {
      x: Math.floor(displayRect.x * scaleX),
      y: Math.floor(displayRect.y * scaleY),
      width: Math.floor(displayRect.width * scaleX),
      height: Math.floor(displayRect.height * scaleY)
    };
  }
  function redrawSelectionLayer() {
    if (state.activeTool === ACTIVE_TOOL_BRUSH) {
      return;
    }
    selectionCtx.clearRect(0, 0, selectionCanvas.width, selectionCanvas.height);
    if (state.activeTool === ACTIVE_TOOL_RECTANGLE) {
      selectionCtx.strokeStyle = "rgba(0, 123, 255, 0.9)";
      selectionCtx.lineWidth = 2;
      selectionCtx.fillStyle = "rgba(0, 123, 255, 0.05)";
      for (const originalRect of state.selectionRects) {
        const displayRect = scaleRectToDisplay(originalRect);
        if (displayRect) {
          selectionCtx.setLineDash([5, 5]);
          selectionCtx.strokeRect(
            displayRect.x,
            displayRect.y,
            displayRect.width,
            displayRect.height
          );
          selectionCtx.fillRect(
            displayRect.x,
            displayRect.y,
            displayRect.width,
            displayRect.height
          );
        }
      }
      if (state.currentDrawingRect) {
        selectionCtx.setLineDash([3, 3]);
        selectionCtx.strokeRect(
          state.currentDrawingRect.x,
          state.currentDrawingRect.y,
          state.currentDrawingRect.width,
          state.currentDrawingRect.height
        );
        selectionCtx.fillRect(
          state.currentDrawingRect.x,
          state.currentDrawingRect.y,
          state.currentDrawingRect.width,
          state.currentDrawingRect.height
        );
      }
      selectionCtx.setLineDash([]);
    }
  }
  function drawBrushStroke(x1, y1, x2, y2) {
    selectionCtx.save();
    if (state.brushMode === BRUSH_MODE_ERASE) {
      selectionCtx.globalCompositeOperation = "destination-out";
    } else {
      selectionCtx.globalCompositeOperation = "source-over";
    }
    selectionCtx.beginPath();
    selectionCtx.moveTo(x1, y1);
    selectionCtx.lineTo(x2, y2);
    selectionCtx.strokeStyle = BRUSH_DRAW_COLOR;
    selectionCtx.lineWidth = state.currentBrushSize;
    selectionCtx.lineCap = "round";
    selectionCtx.lineJoin = "round";
    selectionCtx.stroke();
    selectionCtx.restore();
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
  function updateToolUI() {
    const isBrushTool = state.activeTool === ACTIVE_TOOL_BRUSH;
    const isRectangleTool = state.activeTool === ACTIVE_TOOL_RECTANGLE;
    brushToolBtn.classList.toggle("bg-pink-700", isBrushTool);
    rectangleToolBtn.classList.toggle("bg-indigo-700", !isBrushTool);
    if (rectangleToolInstructions) {
      rectangleToolInstructions.classList.toggle(
        HIDDEN_CLASS,
        !isRectangleTool
      );
    }
    if (selectionCanvas) {
      if (state.uploadedImage) {
        if (isBrushTool) {
          selectionCanvas.style.opacity = String(BRUSH_VISUAL_OPACITY);
          selectionCanvas.style.cursor = generateBrushCursorSVG(
            state.currentBrushSize,
            state.brushMode,
            BRUSH_DRAW_COLOR
          );
        } else if (isRectangleTool) {
          selectionCanvas.style.opacity = "1";
          selectionCanvas.style.cursor = CURSOR_CROSSHAIR;
        } else {
          selectionCanvas.style.opacity = "1";
          selectionCanvas.style.cursor = CURSOR_DEFAULT;
        }
      } else {
        selectionCanvas.style.opacity = "1";
        selectionCanvas.style.cursor = CURSOR_DEFAULT;
      }
    }
    brushSpecificControls.classList.toggle(HIDDEN_CLASS, !isBrushTool);
    brushSpecificControls.classList.toggle("flex", isBrushTool);
    redrawSelectionLayer();
    updateSelectionButtonsVisibility();
  }
  rectangleToolBtn.addEventListener("click", () => {
    state.activeTool = ACTIVE_TOOL_RECTANGLE;
    state.isBrushing = false;
    state.currentDrawingRect = null;
    clearSelection();
    updateToolUI();
  });
  brushToolBtn.addEventListener("click", () => {
    state.activeTool = ACTIVE_TOOL_BRUSH;
    clearSelection();
    state.selectionRects = [];
    updateToolUI();
  });
  brushSizeRange.addEventListener("input", (e) => {
    state.currentBrushSize = parseInt(e.target.value);
    e.target.nextElementSibling.value = e.target.value;
    if (state.activeTool === ACTIVE_TOOL_BRUSH && state.uploadedImage) {
      updateToolUI();
    }
  });
  brushModeToggleBtn.addEventListener("click", () => {
    if (state.brushMode === BRUSH_MODE_DRAW) {
      state.brushMode = BRUSH_MODE_ERASE;
      brushModeToggleBtn.innerHTML = '<i class="fas fa-eraser"></i>';
      brushModeToggleBtn.title = "Switch to Draw Mode";
    } else {
      state.brushMode = BRUSH_MODE_DRAW;
      brushModeToggleBtn.innerHTML = '<i class="fas fa-paint-brush"></i>';
      brushModeToggleBtn.title = "Switch to Erase Mode";
    }
    if (state.activeTool === ACTIVE_TOOL_BRUSH && state.uploadedImage) {
      updateToolUI();
    }
  });
  function handlePointerDown(clientX, clientY) {
    if (!state.uploadedImage) return;
    const canvasRect = selectionCanvas.getBoundingClientRect();
    const currentX = clientX - canvasRect.left;
    const currentY = clientY - canvasRect.top;
    if (state.activeTool === ACTIVE_TOOL_RECTANGLE) {
      const clickPointInDisplay = { x: currentX, y: currentY };
      let deleted = false;
      for (let i = state.selectionRects.length - 1; i >= 0; i--) {
        const originalRect = state.selectionRects[i];
        const displayRect = scaleRectToDisplay(originalRect);
        if (
          displayRect &&
          clickPointInDisplay.x >= displayRect.x &&
          clickPointInDisplay.x <= displayRect.x + displayRect.width &&
          clickPointInDisplay.y >= displayRect.y &&
          clickPointInDisplay.y <= displayRect.y + displayRect.height
        ) {
          state.selectionRects.splice(i, 1);
          deleted = true;
          break;
        }
      }
      if (deleted) {
        state.currentDrawingRect = null;
        state.isSelecting = false;
        redrawSelectionLayer();
        saveSelectionState();
        applyEffect();
        updateSelectionButtonsVisibility();
        return;
      }
      state.isSelecting = true;
      state.startX = currentX;
      state.startY = currentY;
      state.currentDrawingRect = null;
    } else if (state.activeTool === ACTIVE_TOOL_BRUSH) {
      state.isBrushing = true;
      state.lastBrushPoint = { x: currentX, y: currentY };
      selectionCtx.save();
      if (state.brushMode === BRUSH_MODE_ERASE) {
        selectionCtx.globalCompositeOperation = "destination-out";
      } else {
        selectionCtx.globalCompositeOperation = "source-over";
      }
      selectionCtx.beginPath();
      selectionCtx.arc(
        currentX,
        currentY,
        state.currentBrushSize / 2,
        0,
        Math.PI * 2
      );
      selectionCtx.fillStyle = BRUSH_DRAW_COLOR;
      selectionCtx.fill();
      selectionCtx.restore();
      updateSelectionButtonsVisibility();
    }
  }
  function handlePointerMove(clientX, clientY) {
    if (!state.uploadedImage) return;
    const canvasRect = selectionCanvas.getBoundingClientRect();
    const currentX = clientX - canvasRect.left;
    const currentY = clientY - canvasRect.top;
    if (state.activeTool === ACTIVE_TOOL_RECTANGLE && state.isSelecting) {
      const rectEndX = currentX;
      const rectEndY = currentY;
      state.currentDrawingRect = {
        x: Math.min(state.startX, rectEndX),
        y: Math.min(state.startY, rectEndY),
        width: Math.abs(rectEndX - state.startX),
        height: Math.abs(rectEndY - state.startY)
      };
      redrawSelectionLayer();
    } else if (state.activeTool === ACTIVE_TOOL_BRUSH && state.isBrushing) {
      drawBrushStroke(state.lastBrushPoint.x, state.lastBrushPoint.y, currentX, currentY);
      state.lastBrushPoint = { x: currentX, y: currentY };
    }
  }
  function handlePointerUp(clientX, clientY) {
    if (!state.uploadedImage) return;
    if (state.activeTool === ACTIVE_TOOL_RECTANGLE && state.isSelecting) {
      state.isSelecting = false;
      if (
        state.currentDrawingRect &&
        state.currentDrawingRect.width > MIN_RECT_SELECTION_SIZE &&
        state.currentDrawingRect.height > MIN_RECT_SELECTION_SIZE
      ) {
        const originalCoordsRect = scaleRectToOriginal(state.currentDrawingRect);
        if (originalCoordsRect) {
          state.selectionRects.push(originalCoordsRect);
        }
      }
      state.currentDrawingRect = null;
      redrawSelectionLayer();
      saveSelectionState();
      applyEffect();
      updateSelectionButtonsVisibility();
    } else if (state.activeTool === ACTIVE_TOOL_BRUSH && state.isBrushing) {
      state.isBrushing = false;
      if (
        state.lastBrushPoint.x ===
          clientX - selectionCanvas.getBoundingClientRect().left &&
        state.lastBrushPoint.y ===
          clientY - selectionCanvas.getBoundingClientRect().top
      ) {
      }
      saveSelectionState();
      applyEffect();
    }
  }
  function handlePointerLeave() {
    if (state.activeTool === ACTIVE_TOOL_RECTANGLE && state.isSelecting) {
      state.isSelecting = false;
      state.currentDrawingRect = null;
      redrawSelectionLayer();
    } else if (state.activeTool === ACTIVE_TOOL_BRUSH && state.isBrushing) {
      state.isBrushing = false;
      saveSelectionState();
      applyEffect();
    }
  }
  selectionCanvas.addEventListener("mousedown", (e) => {
    handlePointerDown(e.clientX, e.clientY);
  });
  selectionCanvas.addEventListener("mousemove", (e) => {
    handlePointerMove(e.clientX, e.clientY);
  });
  selectionCanvas.addEventListener("mouseup", (e) => {
    handlePointerUp(e.clientX, e.clientY);
  });
  selectionCanvas.addEventListener("mouseleave", handlePointerLeave);
  selectionCanvas.addEventListener("touchstart", (e) => {
    if (!state.uploadedImage) return;
    e.preventDefault();
    const touch = e.touches[0];
    handlePointerDown(touch.clientX, touch.clientY);
  });
  selectionCanvas.addEventListener("touchmove", (e) => {
    if (!state.uploadedImage) return;
    e.preventDefault();
    const touch = e.touches[0];
    handlePointerMove(touch.clientX, touch.clientY);
  });
  selectionCanvas.addEventListener("touchend", (e) => {
    if (!state.uploadedImage) return;
    e.preventDefault();
    const touch = e.changedTouches[0];
    handlePointerUp(touch.clientX, touch.clientY);
  });
  selectionCanvas.addEventListener("touchcancel", (e) => {
    if (!state.uploadedImage) return;
    e.preventDefault();
    handlePointerLeave();
  });
  return { scaleRectToDisplay, scaleRectToOriginal, redrawSelectionLayer, drawBrushStroke, generateBrushCursorSVG, updateToolUI, handlePointerDown, handlePointerMove, handlePointerUp, handlePointerLeave };
}
