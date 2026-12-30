import createControls from "./controls.js";
import createHistory from "./history.js";
import createSelection from "./selection.js";
import createImageIo from "./image-io.js";
import { applyCovers } from "./effects.js";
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
  const coverStatus = document.getElementById("coverStatus");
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
  const ctx = pixelatedCanvas.getContext("2d");
  const selectionCtx = selectionCanvas.getContext("2d");
  const HIDDEN_CLASS = "hidden";
  const ACTIVE_TOOL_RECTANGLE = "rectangle";
  const ACTIVE_TOOL_BRUSH = "brush";
  const CENSOR_TYPE_PIXELATE = "pixelate";
  const CENSOR_TYPE_BLUR = "blur";
  const CENSOR_TYPE_PIXELATE_BLUR = "pixelate-blur";
  const BRUSH_MODE_DRAW = "draw";
  const BRUSH_MODE_ERASE = "erase";
  const BRUSH_DRAW_COLOR = "rgb(0, 123, 255)";
  const FACEAPI_MODEL_URL = "./lib/models";
  const CURSOR_DEFAULT = "default";
  const CURSOR_CROSSHAIR = "crosshair";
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
  const history = createHistory();
  const state = {
    uploadedImage: null,
    ready: false,
    currentOriginalFilename: "image.png",
    effectSafe: false,
    version: 0,
    shareFile: null,
    modelsLoaded: false,
    currentCensorType: CENSOR_TYPE_PIXELATE_BLUR,
    activeTool: ACTIVE_TOOL_BRUSH,
    brushMode: BRUSH_MODE_DRAW,
    currentBrushSize: parseInt(brushSizeRange.value),
    toastTimeoutId: null
  };
  const context = {
    state,
    history,
    imageUpload,
    originalImage,
    originalImageContainer,
    uploadPrompt,
    pixelatedCanvas,
    clearSelectionBtn,
    downloadBtn,
    messageBox,
    messageText,
    closeMessageBtn,
    selectionCanvas,
    coverStatus,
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
    BRUSH_MODE_DRAW,
    BRUSH_MODE_ERASE,
    BRUSH_DRAW_COLOR,
    CURSOR_DEFAULT,
    CURSOR_CROSSHAIR,
    originalButtonStates,
    controlsToDisable,
    _handleImageLoadError,
    applyEffect,
    canExport
  };
  const { isLoading, setButtonLoading, setControlsDisabled, debounce, showToast, showMessageBox } = Object.assign(context, createControls(context));
  const { updateToolUI, setDrawable, coversChanged, finishGesture, dropGesture } = Object.assign(context, createSelection(context));
  const { handleImageFile } = createImageIo(context);
  async function loadFaceApiModels() {
    if (typeof faceapi === "undefined") {
      console.error(
        "face-api.js not loaded. Face detection will not be available."
      );
      if (detectFacesBtn) detectFacesBtn.classList.add(HIDDEN_CLASS);
      return;
    }
    try {
      await faceapi.nets.tinyFaceDetector.loadFromUri(FACEAPI_MODEL_URL);
      state.modelsLoaded = true;
      if (state.uploadedImage && detectFacesBtn) {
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
    state.uploadedImage = null;
    state.ready = false;
    state.shareFile = null;
    dropGesture();
    history.reset();
    originalImage.src = "";
    originalImage.classList.add(HIDDEN_CLASS);
    uploadPrompt.classList.remove(HIDDEN_CLASS);
    originalImageContainer.classList.add("items-center", "justify-center");
    setDrawable(false);
    pixelatedCanvas.setAttribute("aria-label", "No result yet");
    pixelatedCanvas.width = 1;
    pixelatedCanvas.height = 1;
    pixelatedCanvas.style.width = "";
    pixelatedCanvas.style.height = "";
    pixelatedImageContainer.style.minHeight = "";
    canvasPrompt.classList.remove(HIDDEN_CLASS);
    if (downloadBtn) downloadBtn.classList.add(HIDDEN_CLASS);
    if (shareBtn) shareBtn.classList.add(HIDDEN_CLASS);
    updateToolUI();
    if (detectFacesBtn) detectFacesBtn.classList.add(HIDDEN_CLASS);
  }
  function _handleImageLoadError(errorMessage) {
    showMessageBox(errorMessage);
    resetImageState();
  }
  function applyEffect() {
    state.effectSafe = false;
    state.shareFile = null;
    state.version++;
    if (!state.ready) return;
    setControlsDisabled(false);
    ctx.clearRect(0, 0, pixelatedCanvas.width, pixelatedCanvas.height);
    ctx.drawImage(
      state.uploadedImage,
      0,
      0,
      pixelatedCanvas.width,
      pixelatedCanvas.height
    );
    const areas = history.covers().filter(({ erase }) => !erase).length;
    pixelatedCanvas.setAttribute("aria-label", `Result with ${areas} covered ${areas === 1 ? "area" : "areas"}`);
    canvasPrompt.classList.add(HIDDEN_CLASS);
    downloadBtn.classList.remove(HIDDEN_CLASS);
    if (navigator.share && shareBtn) shareBtn.classList.remove(HIDDEN_CLASS);
    try {
      state.effectSafe = applyCovers({
        ctx,
        image: state.uploadedImage,
        covers: history.covers(),
        type: state.currentCensorType,
        strength: Number(effectLevelRange.value)
      });
    } catch (error) {
      console.error("Could not apply the cover:", error);
    }
    if (!state.effectSafe) showToast("A selected area is still unchanged. Increase the strength before saving.", 5000);
  }
  function canExport() {
    finishGesture();
    applyEffect();
    if (state.effectSafe) return true;
    showMessageBox("A selected area was not obscured. Increase the strength or change the effect before saving or sharing.");
    return false;
  }
  const debouncedApplyEffect = debounce(applyEffect, 200);
  effectLevelRange.addEventListener("input", () => {
    effectLevelOutput.value = effectLevelRange.value;
    state.shareFile = null;
    debouncedApplyEffect();
  });
  censorTypeSelect.addEventListener("change", (e) => {
    state.currentCensorType = e.target.value;
    updateEffectControls();
    applyEffect();
  });
  function updateEffectControls() {
    if (state.currentCensorType === CENSOR_TYPE_PIXELATE) {
      effectLevelLabel.textContent = "Strength (Pixel Size):";
    } else if (state.currentCensorType === CENSOR_TYPE_BLUR) {
      effectLevelLabel.textContent = "Strength (Blur Radius):";
    } else if (state.currentCensorType === CENSOR_TYPE_PIXELATE_BLUR) {
      effectLevelLabel.textContent = "Strength (Pixel Size & Blur):";
    }
    effectLevelRange.min = "1";
    effectLevelRange.max = "100";
  }
  updateEffectControls();
  if (detectFacesBtn) {
    detectFacesBtn.addEventListener("click", MosaicFaces({
      getState: () => ({ image: state.uploadedImage, modelsLoaded: state.modelsLoaded, tool: state.activeTool }),
      loadModels: loadFaceApiModels,
      button: detectFacesBtn,
      addCovers: (covers) => {
        history.add(...covers);
        coversChanged();
      },
      isLoading,
      setButtonLoading,
      setControlsDisabled,
      showMessageBox,
      showToast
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
