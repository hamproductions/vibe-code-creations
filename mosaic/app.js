import createControls from "./controls.js";
import createHistory from "./history.js";
import createSelection from "./selection.js";
import createImageIo from "./image-io.js";
import { applyCensorship } from "./effects.js";
import MosaicFaces from "./face-detection.js";
document.addEventListener("DOMContentLoaded", () => {
  const imageUpload = document.getElementById("imageUpload");
  const originalImage = document.getElementById("originalImage");
  const originalImageContainer = document.getElementById(
    "originalImageContainer"
  );
  const uploadPrompt = document.getElementById("uploadPrompt");
  const pixelatedCanvas = document.getElementById("pixelatedCanvas");
  const canvasPrompt = document.getElementById("canvasPrompt");
  const clearSelectionBtn = document.getElementById("clearSelectionBtn");
  const censorTypeSelect = document.getElementById("censorType");
  const effectLevelRange = document.getElementById("effectLevelRange");
  const effectLevelLabel = document.getElementById("effectLevelLabel");
  const effectLevelOutput = document.getElementById("effectLevelOutput");
  const downloadBtn = document.getElementById("downloadBtn");
  const messageBox = document.getElementById("messageBox");
  const messageText = document.getElementById("messageText");
  const closeMessageBtn = document.getElementById("closeMessageBtn");
  const selectionCanvas = document.getElementById("selectionCanvas");
  const rectangleToolBtn = document.getElementById("rectangleToolBtn");
  const brushToolBtn = document.getElementById("brushToolBtn");
  const brushSpecificControls = document.getElementById(
    "brushSpecificControls"
  );
  const brushSizeRange = document.getElementById("brushSizeRange");
  const brushModeToggleBtn = document.getElementById("brushModeToggleBtn");
  const undoBtn = document.getElementById("undoBtn");
  const pixelatedImageContainer = document.getElementById(
    "pixelatedImageContainer"
  );
  const shareBtn = document.getElementById("shareBtn");
  const controlsContainer = document.getElementById("controlsContainer");
  const detectFacesBtn = document.getElementById("detectFacesBtn");
  const rectangleToolInstructions = document.getElementById(
    "rectangleToolInstructions"
  );
  const toastContainer = document.getElementById("toast-container");
  const toastMessageElement = document.getElementById("toast-message");
  let effectSafe = false;
  let uploadedImage = null;
  let currentOriginalFilename = "image.png";
  const ctx = pixelatedCanvas.getContext("2d");
  let currentImagePixelData = null;
  let currentImageForPixelData = null;
  const selectionCtx = selectionCanvas.getContext("2d", {
    willReadFrequently: true
  });
  let modelsLoaded = false;
  const HIDDEN_CLASS = "hidden";
  const ACTIVE_TOOL_RECTANGLE = "rectangle";
  const ACTIVE_TOOL_BRUSH = "brush";
  const CENSOR_TYPE_PIXELATE = "pixelate";
  const CENSOR_TYPE_BLUR = "blur";
  const CENSOR_TYPE_PIXELATE_BLUR = "pixelate-blur";
  const BRUSH_MODE_DRAW = "draw";
  const BRUSH_MODE_ERASE = "erase";
  const MIN_RECT_SELECTION_SIZE = 5;
  const BRUSH_DRAW_COLOR = "rgb(0, 123, 255)";
  const BRUSH_VISUAL_OPACITY = 0.25;
  const MASK_ALPHA_THRESHOLD = 25;
  const FACEAPI_MODEL_URL = "./lib/models";
  const CURSOR_DEFAULT = "default";
  const CURSOR_CROSSHAIR = "crosshair";
  let isSelecting = false;
  let isBrushing = false;
  let startX = 0;
  let startY = 0;
  let selectionRects = [];
  let currentDrawingRect = null;
  let currentCensorType = CENSOR_TYPE_PIXELATE_BLUR;
  let activeTool = ACTIVE_TOOL_BRUSH;
  let brushMode = BRUSH_MODE_DRAW;
  let currentBrushSize = parseInt(brushSizeRange.value);
  let lastBrushPoint = { x: 0, y: 0 };
  const MAX_HISTORY_SIZE = 20;
  let selectionHistory = [];
  let currentHistoryIndex = -1;
  let toastTimeoutId = null;
  const originalButtonStates = new Map();
  const controlsToDisable = [
    imageUpload,
    censorTypeSelect,
    effectLevelRange,
    downloadBtn,
    shareBtn,
    rectangleToolBtn,
    brushToolBtn,
    brushSizeRange,
    brushModeToggleBtn,
    clearSelectionBtn,
    undoBtn,
    detectFacesBtn
  ].filter((el) => el);
  const state = {
    get effectSafe() { return effectSafe; },
    set effectSafe(value) { effectSafe = value; },
    get uploadedImage() { return uploadedImage; },
    set uploadedImage(value) { uploadedImage = value; },
    get currentOriginalFilename() { return currentOriginalFilename; },
    set currentOriginalFilename(value) { currentOriginalFilename = value; },
    get currentImagePixelData() { return currentImagePixelData; },
    set currentImagePixelData(value) { currentImagePixelData = value; },
    get currentImageForPixelData() { return currentImageForPixelData; },
    set currentImageForPixelData(value) { currentImageForPixelData = value; },
    get modelsLoaded() { return modelsLoaded; },
    set modelsLoaded(value) { modelsLoaded = value; },
    get isSelecting() { return isSelecting; },
    set isSelecting(value) { isSelecting = value; },
    get isBrushing() { return isBrushing; },
    set isBrushing(value) { isBrushing = value; },
    get startX() { return startX; },
    set startX(value) { startX = value; },
    get startY() { return startY; },
    set startY(value) { startY = value; },
    get selectionRects() { return selectionRects; },
    set selectionRects(value) { selectionRects = value; },
    get currentDrawingRect() { return currentDrawingRect; },
    set currentDrawingRect(value) { currentDrawingRect = value; },
    get currentCensorType() { return currentCensorType; },
    set currentCensorType(value) { currentCensorType = value; },
    get activeTool() { return activeTool; },
    set activeTool(value) { activeTool = value; },
    get brushMode() { return brushMode; },
    set brushMode(value) { brushMode = value; },
    get currentBrushSize() { return currentBrushSize; },
    set currentBrushSize(value) { currentBrushSize = value; },
    get lastBrushPoint() { return lastBrushPoint; },
    set lastBrushPoint(value) { lastBrushPoint = value; },
    get selectionHistory() { return selectionHistory; },
    set selectionHistory(value) { selectionHistory = value; },
    get currentHistoryIndex() { return currentHistoryIndex; },
    set currentHistoryIndex(value) { currentHistoryIndex = value; },
    get toastTimeoutId() { return toastTimeoutId; },
    set toastTimeoutId(value) { toastTimeoutId = value; }
  };
  const context = {
    state,
    imageUpload,
    originalImage,
    originalImageContainer,
    uploadPrompt,
    pixelatedCanvas,
    canvasPrompt,
    clearSelectionBtn,
    censorTypeSelect,
    effectLevelRange,
    effectLevelLabel,
    effectLevelOutput,
    downloadBtn,
    messageBox,
    messageText,
    closeMessageBtn,
    selectionCanvas,
    rectangleToolBtn,
    brushToolBtn,
    brushSpecificControls,
    brushSizeRange,
    brushModeToggleBtn,
    undoBtn,
    pixelatedImageContainer,
    shareBtn,
    controlsContainer,
    detectFacesBtn,
    rectangleToolInstructions,
    toastContainer,
    toastMessageElement,
    ctx,
    selectionCtx,
    HIDDEN_CLASS,
    ACTIVE_TOOL_RECTANGLE,
    ACTIVE_TOOL_BRUSH,
    CENSOR_TYPE_PIXELATE,
    CENSOR_TYPE_BLUR,
    CENSOR_TYPE_PIXELATE_BLUR,
    BRUSH_MODE_DRAW,
    BRUSH_MODE_ERASE,
    MIN_RECT_SELECTION_SIZE,
    BRUSH_DRAW_COLOR,
    BRUSH_VISUAL_OPACITY,
    MASK_ALPHA_THRESHOLD,
    FACEAPI_MODEL_URL,
    CURSOR_DEFAULT,
    CURSOR_CROSSHAIR,
    MAX_HISTORY_SIZE,
    originalButtonStates,
    controlsToDisable,
    setButtonLoading: (...args) => setButtonLoading(...args),
    setControlsDisabled: (...args) => setControlsDisabled(...args),
    debounce: (...args) => debounce(...args),
    showToast: (...args) => showToast(...args),
    loadFaceApiModels: (...args) => loadFaceApiModels(...args),
    showMessageBox: (...args) => showMessageBox(...args),
    resetImageState: (...args) => resetImageState(...args),
    _handleImageLoadError: (...args) => _handleImageLoadError(...args),
    saveSelectionState: (...args) => saveSelectionState(...args),
    isSelectionCanvasEmpty: (...args) => isSelectionCanvasEmpty(...args),
    updateSelectionButtonsVisibility: (...args) => updateSelectionButtonsVisibility(...args),
    clearSelection: (...args) => clearSelection(...args),
    scaleRectToDisplay: (...args) => scaleRectToDisplay(...args),
    scaleRectToOriginal: (...args) => scaleRectToOriginal(...args),
    redrawSelectionLayer: (...args) => redrawSelectionLayer(...args),
    drawBrushStroke: (...args) => drawBrushStroke(...args),
    generateBrushCursorSVG: (...args) => generateBrushCursorSVG(...args),
    updateToolUI: (...args) => updateToolUI(...args),
    handlePointerDown: (...args) => handlePointerDown(...args),
    handlePointerMove: (...args) => handlePointerMove(...args),
    handlePointerUp: (...args) => handlePointerUp(...args),
    handlePointerLeave: (...args) => handlePointerLeave(...args),
    setupCanvasesForImage: (...args) => setupCanvasesForImage(...args),
    initializeImageUI: (...args) => initializeImageUI(...args),
    handleImageFile: (...args) => handleImageFile(...args),
    applyEffect: (...args) => applyEffect(...args),
    applyCensorshipEffect: (...args) => applyCensorshipEffect(...args),
    canExport: (...args) => canExport(...args),
    updateEffectControls: (...args) => updateEffectControls(...args),
    updateUndoButtonState: (...args) => updateUndoButtonState(...args)
  };
  const { setButtonLoading, setControlsDisabled, debounce, showToast, showMessageBox } = createControls(context);
  const { saveSelectionState, isSelectionCanvasEmpty, updateSelectionButtonsVisibility, clearSelection } = createHistory(context);
  const { scaleRectToDisplay, scaleRectToOriginal, redrawSelectionLayer, drawBrushStroke, generateBrushCursorSVG, updateToolUI, handlePointerDown, handlePointerMove, handlePointerUp, handlePointerLeave } = createSelection(context);
  const { setupCanvasesForImage, initializeImageUI, handleImageFile } = createImageIo(context);
  async function loadFaceApiModels() {
    if (!faceapi) {
      console.error(
        "face-api.js not loaded. Face detection will not be available."
      );
      if (detectFacesBtn) detectFacesBtn.classList.add(HIDDEN_CLASS);
      return;
    }
    try {
      await faceapi.nets.tinyFaceDetector.loadFromUri(FACEAPI_MODEL_URL);
      modelsLoaded = true;
      if (uploadedImage && detectFacesBtn) {
        detectFacesBtn.classList.remove(HIDDEN_CLASS);
      }
      console.log("FaceAPI models loaded successfully.");
    } catch (error) {
      console.error("Error loading FaceAPI models:", error);
      showToast(
        "Face detection models failed to load. Feature unavailable.",
        5000
      );
      if (detectFacesBtn) detectFacesBtn.classList.add(HIDDEN_CLASS);
    }
  }
  function resetImageState() {
    uploadedImage = null;
    currentImagePixelData = null;
    currentImageForPixelData = null;
    originalImage.src = "";
    originalImage.classList.add(HIDDEN_CLASS);
    uploadPrompt.classList.remove(HIDDEN_CLASS);
    originalImageContainer.classList.add("items-center", "justify-center");
    selectionCanvas.style.pointerEvents = "none";
    if (
      pixelatedCanvas &&
      pixelatedCanvas.width > 0 &&
      pixelatedCanvas.height > 0
    ) {
      ctx.clearRect(0, 0, pixelatedCanvas.width, pixelatedCanvas.height);
    }
    pixelatedCanvas.width = 1;
    pixelatedCanvas.height = 1;
    pixelatedCanvas.style.width = "";
    pixelatedCanvas.style.height = "";
    pixelatedImageContainer.style.minHeight = "";
    canvasPrompt.classList.remove(HIDDEN_CLASS);
    if (downloadBtn) downloadBtn.classList.add(HIDDEN_CLASS);
    if (shareBtn) shareBtn.classList.add(HIDDEN_CLASS);
    selectionRects = [];
    clearSelection();
    selectionHistory = [];
    currentHistoryIndex = -1;
    updateUndoButtonState();
    updateToolUI();
    if (detectFacesBtn) detectFacesBtn.classList.add(HIDDEN_CLASS);
  }
  function _handleImageLoadError(errorMessage) {
    showMessageBox(errorMessage);
    resetImageState();
  }
  function applyEffect() {
    effectSafe = false;
    if (!uploadedImage) {
      return;
    } else {
      setControlsDisabled(false);
    }
    if (
      pixelatedCanvas.width !== uploadedImage.naturalWidth ||
      pixelatedCanvas.height !== uploadedImage.naturalHeight
    ) {
      pixelatedCanvas.width = uploadedImage.naturalWidth;
      pixelatedCanvas.height = uploadedImage.naturalHeight;
    }
    ctx.drawImage(
      uploadedImage,
      0,
      0,
      uploadedImage.naturalWidth,
      uploadedImage.naturalHeight
    );
    let regionsForEffect = null;
    let useBrushMaskForPixelation = false;
    if (activeTool === ACTIVE_TOOL_RECTANGLE && selectionRects.length > 0) {
      regionsForEffect = [...selectionRects];
    } else if (activeTool === ACTIVE_TOOL_BRUSH && !isSelectionCanvasEmpty()) {
      useBrushMaskForPixelation = true;
    }
    if (!regionsForEffect && !useBrushMaskForPixelation) {
      effectSafe = true;
      if (uploadedImage) {
        if (canvasPrompt) canvasPrompt.classList.add(HIDDEN_CLASS);
        downloadBtn.classList.remove(HIDDEN_CLASS);
        if (navigator.share && shareBtn) {
          shareBtn.classList.remove(HIDDEN_CLASS);
        }
      }
      return;
    }
    applyCensorshipEffect(regionsForEffect, useBrushMaskForPixelation);
  }
  function applyCensorshipEffect() {
    try {
      effectSafe = applyCensorship({
        ctx,
        selectionCanvas,
        rectangles: selectionRects,
        tool: activeTool,
        type: currentCensorType,
        strength: Number(effectLevelRange.value),
        alphaThreshold: MASK_ALPHA_THRESHOLD
      });
    } catch (error) {
      effectSafe = false;
      console.error("Could not apply the cover:", error);
    }
    if (!effectSafe) showToast("A selected area is still unchanged. Increase the strength before saving.", 5000);
  }
  function canExport() {
    applyEffect();
    if (effectSafe) return true;
    showMessageBox("A selected area was not obscured. Increase the strength or change the effect before saving or sharing.");
    return false;
  }
  clearSelectionBtn.addEventListener("click", clearSelection);
  const debouncedApplyEffect = debounce(applyEffect, 200);
  effectLevelRange.addEventListener("input", () => {
    effectLevelOutput.value = effectLevelRange.value;
    debouncedApplyEffect();
  });
  censorTypeSelect.addEventListener("change", (e) => {
    currentCensorType = e.target.value;
    updateEffectControls();
    applyEffect();
  });
  function updateEffectControls() {
    if (currentCensorType === CENSOR_TYPE_PIXELATE) {
      effectLevelLabel.textContent = "Strength (Pixel Size):";
    } else if (currentCensorType === CENSOR_TYPE_BLUR) {
      effectLevelLabel.textContent = "Strength (Blur Radius):";
    } else if (currentCensorType === CENSOR_TYPE_PIXELATE_BLUR) {
      effectLevelLabel.textContent = "Strength (Pixel Size & Blur):";
    }
    effectLevelRange.min = "1";
    effectLevelRange.max = "100";
  }
  updateEffectControls();
  function updateUndoButtonState() {
    if (currentHistoryIndex > 0) {
      undoBtn.classList.remove(HIDDEN_CLASS);
    } else {
      undoBtn.classList.add(HIDDEN_CLASS);
    }
  }
  undoBtn.addEventListener("click", () => {
    if (currentHistoryIndex > 0) {
      setButtonLoading(
        undoBtn,
        true,
        '<i class="fas fa-undo mr-2"></i>Undoing...'
      );
      setControlsDisabled(true, [undoBtn]);
      setTimeout(() => {
        try {
          currentHistoryIndex--;
          const historyEntry = selectionHistory[currentHistoryIndex];
          activeTool = historyEntry.tool;
          selectionCtx.clearRect(
            0,
            0,
            selectionCanvas.width,
            selectionCanvas.height
          );
          if (historyEntry.tool === ACTIVE_TOOL_BRUSH) {
            const mask = document.createElement("canvas");
            mask.width = historyEntry.data.width;
            mask.height = historyEntry.data.height;
            mask.getContext("2d").putImageData(historyEntry.data, 0, 0);
            selectionCtx.drawImage(mask, 0, 0, selectionCanvas.width, selectionCanvas.height);
            selectionRects = [];
          } else if (historyEntry.tool === ACTIVE_TOOL_RECTANGLE) {
            selectionRects = JSON.parse(JSON.stringify(historyEntry.data));
            redrawSelectionLayer();
          }
          currentDrawingRect = null;
          updateToolUI();
          applyEffect();
        } finally {
          setButtonLoading(undoBtn, false);
          setControlsDisabled(false);
          updateSelectionButtonsVisibility();
          updateUndoButtonState();
        }
      }, 10);
    }
  });
  if (detectFacesBtn) {
    detectFacesBtn.addEventListener("click", MosaicFaces({
      getState: () => ({ image: uploadedImage, modelsLoaded, tool: activeTool }),
      loadModels: loadFaceApiModels,
      button: detectFacesBtn,
      canvas: selectionCanvas,
      ctx: selectionCtx,
      addRectangles: (rectangles) => {
        selectionRects.push(...rectangles);
        redrawSelectionLayer();
      },
      setButtonLoading,
      setControlsDisabled,
      showMessageBox,
      showToast,
      saveSelectionState,
      applyEffect,
      updateSelectionButtonsVisibility,
      updateUndoButtonState,
      brushColor: BRUSH_DRAW_COLOR
    }));
  }
  if (canvasPrompt) canvasPrompt.classList.remove(HIDDEN_CLASS);
  if (uploadPrompt) uploadPrompt.classList.remove(HIDDEN_CLASS);
  if (originalImageContainer)
    originalImageContainer.classList.add("items-center", "justify-center");
  if (originalImage) originalImage.classList.add(HIDDEN_CLASS);
  if (downloadBtn) downloadBtn.classList.add(HIDDEN_CLASS);
  if (shareBtn) shareBtn.classList.add(HIDDEN_CLASS);
  if (clearSelectionBtn) clearSelectionBtn.classList.add(HIDDEN_CLASS);
  if (undoBtn) undoBtn.classList.add(HIDDEN_CLASS);
  if (detectFacesBtn) detectFacesBtn.classList.add(HIDDEN_CLASS);
  updateToolUI();
  updateEffectControls();
  loadFaceApiModels();
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./service-worker.js")
        .then((registration) => {
          console.log(
            "ServiceWorker registration successful with scope: ",
            registration.scope
          );
        })
        .catch((err) => {
          console.error("ServiceWorker registration failed: ", err);
        });
    });
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (
        event.data &&
        event.data.type === "shared-image-file" &&
        event.data.file
      ) {
        const file = event.data.file;
        showToast("Image received via share. Loading...", 4000);
        if (file instanceof File && file.type.startsWith("image/")) {
          handleImageFile(file);
        } else {
          console.warn(
            "Received shared item is not a valid image File object:",
            file
          );
          showMessageBox(
            "Received shared file is not a valid image format or type."
          );
          setControlsDisabled(false);
        }
      }
    });
  }
});
