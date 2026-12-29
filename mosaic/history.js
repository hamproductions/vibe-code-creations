export default function create(context) {
  const { state, clearSelectionBtn, selectionCanvas, selectionCtx, HIDDEN_CLASS, ACTIVE_TOOL_RECTANGLE, ACTIVE_TOOL_BRUSH, MASK_ALPHA_THRESHOLD, MAX_HISTORY_SIZE, setButtonLoading, setControlsDisabled, applyEffect, updateUndoButtonState } = context;
  function saveSelectionState() {
    if (state.currentHistoryIndex < state.selectionHistory.length - 1) {
      state.selectionHistory = state.selectionHistory.slice(0, state.currentHistoryIndex + 1);
    }
    let stateData;
    if (state.activeTool === ACTIVE_TOOL_BRUSH) {
      if (
        !selectionCanvas ||
        selectionCanvas.width === 0 ||
        selectionCanvas.height === 0
      )
        return;
      stateData = selectionCtx.getImageData(
        0,
        0,
        selectionCanvas.width,
        selectionCanvas.height
      );
    } else if (state.activeTool === ACTIVE_TOOL_RECTANGLE) {
      stateData = JSON.parse(JSON.stringify(state.selectionRects));
    } else {
      return;
    }
    state.selectionHistory.push({ tool: state.activeTool, data: stateData });
    if (state.selectionHistory.length > MAX_HISTORY_SIZE) {
      state.selectionHistory.shift();
    } else {
      state.currentHistoryIndex++;
    }
    updateUndoButtonState();
  }
  function isSelectionCanvasEmpty() {
    if (state.activeTool === ACTIVE_TOOL_RECTANGLE) {
      return state.selectionRects.length === 0;
    }
    if (
      !selectionCanvas ||
      selectionCanvas.width === 0 ||
      selectionCanvas.height === 0
    ) {
      return true;
    }
    const data = selectionCtx.getImageData(
      0,
      0,
      selectionCanvas.width,
      selectionCanvas.height
    ).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > MASK_ALPHA_THRESHOLD) return false;
    }
    return true;
  }
  function updateSelectionButtonsVisibility() {
    const hasRectangles =
      state.activeTool === ACTIVE_TOOL_RECTANGLE && state.selectionRects.length > 0;
    const hasBrushStrokes =
      state.activeTool === ACTIVE_TOOL_BRUSH && !isSelectionCanvasEmpty();
    if (hasRectangles || hasBrushStrokes) {
      clearSelectionBtn.classList.remove(HIDDEN_CLASS);
    } else {
      clearSelectionBtn.classList.add(HIDDEN_CLASS);
    }
  }
  function clearSelection() {
    if (
      !state.uploadedImage &&
      isSelectionCanvasEmpty() &&
      state.selectionRects.length === 0
    ) {
      updateSelectionButtonsVisibility();
      return;
    }
    const clearBtnCurrentlyVisible =
      !clearSelectionBtn.classList.contains(HIDDEN_CLASS);
    if (clearBtnCurrentlyVisible)
      setButtonLoading(
        clearSelectionBtn,
        true,
        '<i class="fas fa-trash-alt mr-2"></i>Clearing...'
      );
    setControlsDisabled(
      true,
      clearBtnCurrentlyVisible ? [clearSelectionBtn] : []
    );
    setTimeout(() => {
      try {
        selectionCtx.clearRect(
          0,
          0,
          selectionCanvas.width,
          selectionCanvas.height
        );
        state.isBrushing = false;
        state.selectionRects = [];
        state.currentDrawingRect = null;
        saveSelectionState();
        applyEffect();
      } finally {
        if (clearBtnCurrentlyVisible)
          setButtonLoading(clearSelectionBtn, false);
        setControlsDisabled(false);
        updateSelectionButtonsVisibility();
      }
    }, 10);
  }
  return { saveSelectionState, isSelectionCanvasEmpty, updateSelectionButtonsVisibility, clearSelection };
}
