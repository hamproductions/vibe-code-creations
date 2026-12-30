const PHONE_CANVAS_POINTS = 16777216;

export default function create(context) {
  const { state, history, imageUpload, originalImage, originalImageContainer, uploadPrompt, pixelatedCanvas, ctx, downloadBtn, pixelatedImageContainer, shareBtn, detectFacesBtn, HIDDEN_CLASS, isLoading, setButtonLoading, setControlsDisabled, showToast, showMessageBox, _handleImageLoadError, layout, setDrawable, finishGesture, dropGesture, updateToolUI, applyEffect, canExport } = context;

  function canvasWorks() {
    try {
      const x = pixelatedCanvas.width - 1;
      const y = pixelatedCanvas.height - 1;
      ctx.fillStyle = "#fff";
      ctx.fillRect(x, y, 1, 1);
      const works = ctx.getImageData(x, y, 1, 1).data[3] === 255;
      ctx.clearRect(x, y, 1, 1);
      return works;
    } catch {
      return false;
    }
  }

  // Phones refuse large canvases without a word: everything drawn on them is lost. Then the picture has to be smaller.
  function fitCanvas({ naturalWidth, naturalHeight }) {
    const points = naturalWidth * naturalHeight;
    for (let most = points; most === points || most > 1000; most = most > PHONE_CANVAS_POINTS ? PHONE_CANVAS_POINTS : most / 2) {
      const scale = Math.sqrt(most / points);
      pixelatedCanvas.width = Math.floor(naturalWidth * scale);
      pixelatedCanvas.height = Math.floor(naturalHeight * scale);
      if (!canvasWorks()) continue;
      if (most < points) showToast(`This device can only save this photo at ${pixelatedCanvas.width} x ${pixelatedCanvas.height}.`, 6000);
      return;
    }
    throw new Error("The photo is too large for this device.");
  }

  async function initializeImageUI(img, imgSrc) {
    state.ready = false;
    dropGesture();
    history.reset();
    setDrawable(false);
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
    originalImage.classList.remove(HIDDEN_CLASS);
    uploadPrompt.classList.add(HIDDEN_CLASS);
    originalImageContainer.classList.remove("items-center", "justify-center");
    await ready;
    if (state.uploadedImage !== img) return;
    fitCanvas(img);
    pixelatedImageContainer.style.minHeight = "0";
    layout();
    setDrawable(true);
    state.ready = true;
    applyEffect();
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
  const baseName = () => state.currentOriginalFilename.replace(/\.[^.]*$/, "");
  // toBlob copies the picture at the moment it is called, so what was checked is what is written.
  const asBlob = () => new Promise((resolve, reject) => {
    pixelatedCanvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture could not be written."))), "image/png");
  });

  downloadBtn.addEventListener("click", async () => {
    if (isLoading(downloadBtn)) return;
    if (!state.ready) {
      showMessageBox(
        "No image to download. Please upload and process an image first."
      );
      return;
    }
    if (!canExport()) return;
    const written = asBlob();
    setButtonLoading(
      downloadBtn,
      true,
      '<i aria-hidden="true" class="fas fa-spinner fa-spin mr-2"></i>Preparing...'
    );
    setControlsDisabled(true, [downloadBtn]);
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await written);
      a.download = `${baseName()}-${state.currentCensorType}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    } catch (e) {
      console.error("Error during download preparation:", e);
      showMessageBox("Failed to prepare image for download.");
    } finally {
      setButtonLoading(downloadBtn, false);
      setControlsDisabled(false);
    }
  });

  async function prepareShare() {
    if (!canExport()) return null;
    const { version } = state;
    const file = new File([await asBlob()], `${baseName()}-${state.currentCensorType}-shared.png`, { type: "image/png" });
    if (state.version === version) return file;
    showToast("The picture was changed. Press Share again.", 5000);
    return null;
  }

  // Safari only opens the share window shortly after a tap. A large photo can take longer than that to write, so the
  // finished file is kept and the next tap shares it at once. Every change of the picture throws it away.
  async function shareImage() {
    finishGesture();
    const prepared = state.shareFile;
    const file = prepared ?? await prepareShare();
    if (!file) return;
    if (navigator.canShare && !navigator.canShare({ files: [file] })) {
      showMessageBox("This browser cannot share this picture. Please use Download.");
      return;
    }
    try {
      await navigator.share({
        files: [file],
        title: "Pixelated Image",
        text: `Check out this image I pixelated! Original: ${state.currentOriginalFilename}`
      });
      showToast("Image shared successfully!");
    } catch (err) {
      if (err.name === "AbortError") showToast("Share cancelled.", 2000);
      else if (err.name === "NotAllowedError" && !prepared) {
        state.shareFile = file;
        showToast("The picture is ready. Press Share once more.", 10000);
      } else throw err;
    }
  }

  if (shareBtn) {
    shareBtn.addEventListener("click", async () => {
      if (isLoading(shareBtn)) return;
      if (!state.ready) {
        showMessageBox(
          "No processed image to share. Please upload and process an image first."
        );
        return;
      }
      if (!navigator.share) {
        showMessageBox("Web Share API is not supported in your browser.");
        return;
      }
      const sharing = shareImage();
      setButtonLoading(
        shareBtn,
        true,
        '<i aria-hidden="true" class="fas fa-spinner fa-spin mr-2"></i>Preparing Share...'
      );
      setControlsDisabled(true, [shareBtn]);
      try {
        await sharing;
      } catch (err) {
        console.error("Error sharing:", err);
        showMessageBox(`Could not share image: ${err.message}`);
      } finally {
        setButtonLoading(shareBtn, false);
        setControlsDisabled(false);
      }
    });
  }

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
  return { handleImageFile };
}
