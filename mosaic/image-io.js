export default function create(context) {
  const { state, imageUpload, originalImage, originalImageContainer, uploadPrompt, pixelatedCanvas, downloadBtn, selectionCanvas, pixelatedImageContainer, shareBtn, detectFacesBtn, selectionCtx, HIDDEN_CLASS, ACTIVE_TOOL_RECTANGLE, ACTIVE_TOOL_BRUSH, setButtonLoading, setControlsDisabled, showToast, showMessageBox, _handleImageLoadError, saveSelectionState, isSelectionCanvasEmpty, clearSelection, redrawSelectionLayer, updateToolUI, applyEffect, canExport } = context;
  function setupCanvasesForImage(img) {
    selectionCanvas.width = originalImage.clientWidth;
    selectionCanvas.height = originalImage.clientHeight;
    const canvasOffsetParent = selectionCanvas.offsetParent || document.body;
    const offsetParentRect = canvasOffsetParent.getBoundingClientRect();
    const imgRect = originalImage.getBoundingClientRect();
    selectionCanvas.style.left = `${imgRect.left - offsetParentRect.left}px`;
    selectionCanvas.style.top = `${imgRect.top - offsetParentRect.top}px`;
    selectionCanvas.style.pointerEvents = "auto";
    pixelatedCanvas.width = img.naturalWidth;
    pixelatedCanvas.height = img.naturalHeight;
    pixelatedCanvas.style.width = `${originalImage.clientWidth}px`;
    pixelatedCanvas.style.height = `${originalImage.clientHeight}px`;
    pixelatedImageContainer.style.minHeight = "0";
  }
  async function initializeImageUI(img, imgSrc) {
    state.uploadedImage = img;
    const ready = new Promise((resolve, reject) => {
      const finish = (error) => {
        clearTimeout(timer);
        originalImage.removeEventListener("load", loaded);
        originalImage.removeEventListener("error", broken);
        if (error) reject(error); else resolve();
      };
      const loaded = () => finish();
      const broken = () => finish(new Error("Could not display the uploaded image."));
      const timer = setTimeout(broken, 10000);
      originalImage.addEventListener("load", loaded, { once: true });
      originalImage.addEventListener("error", broken, { once: true });
    });
    originalImage.src = imgSrc;
    state.currentImagePixelData = null;
    state.currentImageForPixelData = null;
    originalImage.classList.remove(HIDDEN_CLASS);
    uploadPrompt.classList.add(HIDDEN_CLASS);
    originalImageContainer.classList.remove("items-center", "justify-center");
    await ready;
    if (state.uploadedImage !== img) return;
    setupCanvasesForImage(img);
    state.selectionHistory = [];
    state.currentHistoryIndex = -1;
    state.selectionRects = [];
    state.currentDrawingRect = null;
    clearSelection();
    if (state.modelsLoaded && detectFacesBtn) {
      detectFacesBtn.classList.remove(HIDDEN_CLASS);
    } else if (detectFacesBtn) {
      detectFacesBtn.classList.add(HIDDEN_CLASS);
    }
    updateToolUI();
  }
  function handleImageFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      imageUpload.value = null;
      showMessageBox(
        file
          ? "Invalid file type. Please upload an image."
          : "No file selected."
      );
      return;
    }
    setControlsDisabled(true);
    const reader = new FileReader();
    state.currentOriginalFilename = file.name;
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        initializeImageUI(img, e.target.result).catch(() => {
          if (state.uploadedImage === img) {
            _handleImageLoadError("Could not display image. Please try a different file.");
            setControlsDisabled(false);
          }
        });
      };
      img.onerror = () => {
        _handleImageLoadError(
          "Could not load image. Please try a different file."
        );
        setControlsDisabled(false);
      };
      img.src = e.target.result;
    };
    reader.onerror = () => {
      _handleImageLoadError(
        "Error reading file. Please check the file and try again."
      );
      setControlsDisabled(false);
    };
    reader.readAsDataURL(file);
  }
  imageUpload.addEventListener("change", (event) => {
    const file = event.target.files[0];
    handleImageFile(file);
    event.target.value = null;
  });
  downloadBtn.addEventListener("click", () => {
    if (
      !pixelatedCanvas ||
      pixelatedCanvas.width <= 1 ||
      pixelatedCanvas.height <= 1 ||
      !state.uploadedImage
    ) {
      showMessageBox(
        "No image to download. Please upload and process an image first."
      );
      return;
    }
    if (!canExport()) return;
    setButtonLoading(
      downloadBtn,
      true,
      '<i class="fas fa-spinner fa-spin mr-2"></i>Preparing...'
    );
    setControlsDisabled(true, [downloadBtn]);
    setTimeout(() => {
      try {
        const dotIndex = state.currentOriginalFilename.lastIndexOf(".");
        const baseName =
          dotIndex === -1
            ? state.currentOriginalFilename
            : state.currentOriginalFilename.substring(0, dotIndex);
        const dataURL = pixelatedCanvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = dataURL;
        a.download = `${baseName}-${state.currentCensorType}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } catch (e) {
        console.error("Error during download preparation:", e);
        showMessageBox("Failed to prepare image for download.");
      } finally {
        setButtonLoading(downloadBtn, false);
        setControlsDisabled(false);
      }
    }, 10);
  });
  if (shareBtn) {
    shareBtn.addEventListener("click", async () => {
      if (
        !state.uploadedImage ||
        !pixelatedCanvas ||
        pixelatedCanvas.width <= 1 ||
        pixelatedCanvas.height <= 1
      ) {
        showMessageBox(
          "No processed image to share. Please upload and process an image first."
        );
        return;
      }
      if (!canExport()) return;
      if (!navigator.share) {
        showMessageBox("Web Share API is not supported in your browser.");
        return;
      }
      setButtonLoading(
        shareBtn,
        true,
        '<i class="fas fa-spinner fa-spin mr-2"></i>Preparing Share...'
      );
      setControlsDisabled(true, [shareBtn]);
      pixelatedCanvas.toBlob(async (blob) => {
        if (!blob) {
          showMessageBox(
            "Could not create image blob for sharing. The canvas might be tainted or an error occurred."
          );
          setButtonLoading(shareBtn, false);
          setControlsDisabled(false);
          return;
        }
        const dotIndex = state.currentOriginalFilename.lastIndexOf(".");
        const baseName =
          dotIndex === -1
            ? state.currentOriginalFilename
            : state.currentOriginalFilename.substring(0, dotIndex);
        const fileName = `${baseName}-${state.currentCensorType}-shared.png`;
        const file = new File([blob], fileName, { type: "image/png" });
        const shareData = {
          files: [file],
          title: "Pixelated Image",
          text: `Check out this image I pixelated! Original: ${state.currentOriginalFilename}`
        };
        try {
          await navigator.share(shareData);
          showToast("Image shared successfully!");
        } catch (err) {
          if (err.name !== "AbortError") {
            console.error("Error sharing:", err);
            showMessageBox(`Could not share image: ${err.message}`);
          } else {
            showToast("Share cancelled.", 2000);
          }
        } finally {
          setButtonLoading(shareBtn, false);
          setControlsDisabled(false);
        }
      }, "image/png");
    });
  }
  window.addEventListener("resize", () => {
    if (state.uploadedImage) {
      requestAnimationFrame(() => {
        if (
          !state.uploadedImage ||
          originalImage.clientWidth === 0 ||
          originalImage.clientHeight === 0
        )
          return;
        const oldSelectionCanvasWidth = selectionCanvas.width;
        const oldSelectionCanvasHeight = selectionCanvas.height;
        const oldCurrentDrawingRect = state.currentDrawingRect
          ? { ...state.currentDrawingRect }
          : null;
        const oldStartX = state.startX;
        const oldStartY = state.startY;
        const oldLastBrushPoint = state.lastBrushPoint ? { ...state.lastBrushPoint } : null;
        const hadBrushSelection = !isSelectionCanvasEmpty();
        let tempBrushCanvas = null;
        if (hadBrushSelection && state.activeTool === ACTIVE_TOOL_BRUSH) {
          tempBrushCanvas = document.createElement("canvas");
          tempBrushCanvas.width = selectionCanvas.width;
          tempBrushCanvas.height = selectionCanvas.height;
          const tempCtx = tempBrushCanvas.getContext("2d");
          tempCtx.drawImage(selectionCanvas, 0, 0);
        }
        const oldSelectionRects = JSON.parse(JSON.stringify(state.selectionRects));
        setupCanvasesForImage(state.uploadedImage);
        const scaleX =
          oldSelectionCanvasWidth > 0
            ? selectionCanvas.width / oldSelectionCanvasWidth
            : 1;
        const scaleY =
          oldSelectionCanvasHeight > 0
            ? selectionCanvas.height / oldSelectionCanvasHeight
            : 1;
        state.selectionRects = oldSelectionRects;
        if (state.isSelecting && oldCurrentDrawingRect) {
          state.currentDrawingRect = {
            x: oldCurrentDrawingRect.x * scaleX,
            y: oldCurrentDrawingRect.y * scaleY,
            width: oldCurrentDrawingRect.width * scaleX,
            height: oldCurrentDrawingRect.height * scaleY
          };
          state.startX = oldStartX * scaleX;
          state.startY = oldStartY * scaleY;
        } else {
          state.currentDrawingRect = null;
        }
        if (state.isBrushing && oldLastBrushPoint) {
          state.lastBrushPoint = {
            x: oldLastBrushPoint.x * scaleX,
            y: oldLastBrushPoint.y * scaleY
          };
        }
        if (state.activeTool === ACTIVE_TOOL_RECTANGLE) {
          redrawSelectionLayer();
        } else if (
          state.activeTool === ACTIVE_TOOL_BRUSH &&
          hadBrushSelection &&
          tempBrushCanvas
        ) {
          selectionCtx.drawImage(
            tempBrushCanvas,
            0,
            0,
            tempBrushCanvas.width,
            tempBrushCanvas.height,
            0,
            0,
            selectionCanvas.width,
            selectionCanvas.height
          );
        } else {
          selectionCtx.clearRect(
            0,
            0,
            selectionCanvas.width,
            selectionCanvas.height
          );
        }
        saveSelectionState();
        applyEffect();
        updateToolUI();
      });
    }
  });
  originalImageContainer.addEventListener("dragstart", (event) => event.preventDefault());
  originalImageContainer.addEventListener("dragover", (event) => {
    event.preventDefault();
    event.stopPropagation();
    originalImageContainer.classList.add("border-blue-500", "bg-blue-50");
  });
  originalImageContainer.addEventListener("dragleave", (event) => {
    event.preventDefault();
    event.stopPropagation();
    originalImageContainer.classList.remove("border-blue-500", "bg-blue-50");
  });
  originalImageContainer.addEventListener("drop", (event) => {
    event.preventDefault();
    event.stopPropagation();
    originalImageContainer.classList.remove("border-blue-500", "bg-blue-50");
    const file = event.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) {
      handleImageFile(file);
    } else {
      showMessageBox("Please drop an image file.");
    }
  });
  return { setupCanvasesForImage, initializeImageUI, handleImageFile };
}
