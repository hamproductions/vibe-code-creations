export default ({ getState, loadModels, button, addCovers, isLoading, setButtonLoading, setControlsDisabled, showMessageBox, showToast }) => async () => {
  if (isLoading(button)) return;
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

  setButtonLoading(button, true, '<i aria-hidden="true" class="fas fa-spinner fa-spin mr-2"></i>Detecting...');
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
      if (getState().image !== image) return;
      addCovers(boxes.map(({ x, y, width, height }) => (tool === 'rectangle'
        ? { kind: 'rectangle', x: x - width / 2, y: y - height / 2, width, height }
        : { kind: 'stroke', erase: false, size: Math.min(width, height), points: [[x, y]] })));
      showToast(`Detected ${detections.length} face(s).`);
    } catch (error) {
      console.error('Error during face detection:', error);
      showToast('Error during face detection. Check console for details.', 5000);
    } finally {
      setButtonLoading(button, false);
      setControlsDisabled(false);
    }
  }, 10);
};
