export default ({ getState, loadModels, button, canvas, ctx, addRectangles, setButtonLoading, setControlsDisabled, showMessageBox, showToast, saveSelectionState, applyEffect, updateSelectionButtonsVisibility, updateUndoButtonState, brushColor }) => async () => {
  const { image, modelsLoaded, tool } = getState();
  if (!image) {
    showMessageBox('Please upload an image first.');
    return;
  }
  if (!modelsLoaded || typeof faceapi === 'undefined' || !faceapi.detectAllFaces) {
    showToast('Face detection models not ready. Please wait or reload.', 5000);
    if (!modelsLoaded && typeof faceapi !== 'undefined') await loadModels();
    return;
  }

  setButtonLoading(button, true, '<i class="fas fa-spinner fa-spin mr-2"></i>Detecting...');
  setControlsDisabled(true, [button]);
  setTimeout(async () => {
    try {
      const detections = await faceapi.detectAllFaces(image, new faceapi.TinyFaceDetectorOptions({ scoreThreshold: 0.45, inputSize: 608 }));
      if (!detections?.length) {
        showToast('No faces detected.');
        return;
      }
      const boxes = detections.map(({ box }) => {
        const width = box.width * 1.4;
        const height = box.height * 1.4;
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 - height * 0.15, width, height };
      });
      if (tool === 'rectangle') {
        addRectangles(boxes.map(({ x, y, width, height }) => {
          const left = Math.max(0, Math.floor(x - width / 2));
          const top = Math.max(0, Math.floor(y - height / 2));
          const right = Math.min(image.naturalWidth, Math.ceil(x + width / 2));
          const bottom = Math.min(image.naturalHeight, Math.ceil(y + height / 2));
          return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
        }));
      } else {
        const scaleX = canvas.width / image.naturalWidth;
        const scaleY = canvas.height / image.naturalHeight;
        ctx.fillStyle = brushColor;
        for (const { x, y, width, height } of boxes) {
          ctx.beginPath();
          ctx.arc(x * scaleX, y * scaleY, Math.min(width * scaleX, height * scaleY) / 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      saveSelectionState();
      applyEffect();
      showToast(`Detected ${detections.length} face(s).`);
    } catch (error) {
      console.error('Error during face detection:', error);
      showToast('Error during face detection. Check console for details.', 5000);
    } finally {
      setButtonLoading(button, false);
      setControlsDisabled(false);
      updateSelectionButtonsVisibility();
      updateUndoButtonState();
    }
  }, 10);
};
