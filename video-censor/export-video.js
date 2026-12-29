window.CensorExport = { createRecorder({ videoRef, canvasRef, loaded, time, settingsRef, segmenterRef, emaRef, renderFrame, ensureAudio, audioRef, recorderRef, exportingRef, exportCheckRef, setIsExporting, setModelStatus }) {
  const finishExport = (check = exportCheckRef.current) => {
    if (check !== exportCheckRef.current) return;
    exportingRef.current = false;
    exportCheckRef.current?.close();
    exportCheckRef.current = null;
    if (audioRef.current) audioRef.current.preview.gain.value = 1;
    setIsExporting(false);
  };

  const cancelExport = () => {
    const rec = recorderRef.current;
    if (rec) rec.cancelled = true;
    if (rec && rec.state !== 'inactive') rec.stop();
    videoRef.current.pause();
    finishExport();
  };

  const startExport = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (exportingRef.current || !loaded || !isFinite(time.duration) || time.duration <= 0) return;
    if (settingsRef.current.target !== 'full' && !segmenterRef.current) {
      setModelStatus('Model still loading, wait a moment.');
      return;
    }
    exportingRef.current = true;
    const check = CensorExportCheck.create(time.duration);
    exportCheckRef.current = check;
    recorderRef.current = null;
    setIsExporting(true);
    try {
      video.pause();
      if (video.currentTime !== 0) await new Promise((resolve, reject) => {
        const done = () => { clearTimeout(timer); resolve(); };
        const timer = setTimeout(() => { video.removeEventListener('seeked', done); reject(new Error('Could not seek to the start.')); }, 10000);
        video.addEventListener('seeked', done, { once: true });
        video.currentTime = 0;
      });
      if (!exportingRef.current || check !== exportCheckRef.current) return;
      emaRef.current = { data: null, w: 0, h: 0 };
      renderFrame(true);

    const audio = ensureAudio();
    audio.preview.gain.value = 0; // silent while rendering, still captured
    const stream = new MediaStream([
      ...canvas.captureStream(30).getVideoTracks(),
      ...audio.dest.stream.getAudioTracks()
    ]);
    const candidates = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
    const mimeType = candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const ext = mimeType.startsWith('video/mp4') ? 'mp4' : 'webm';
    const chunks = [];
    const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 10000000 });
    rec.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    rec.onstop = async () => {
      stream.getVideoTracks().forEach((track) => track.stop());
      try {
        if (rec.cancelled || !exportingRef.current || check !== exportCheckRef.current) return;
        setModelStatus('Checking the exported video...');
        const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
        await check.verify(blob);
        if (rec.cancelled || !exportingRef.current || check !== exportCheckRef.current) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `censored_video.${ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        setModelStatus('Export checked. File saved.');
      } catch (error) {
        if (!rec.cancelled) setModelStatus(`Export check failed. No file was saved. ${error.message}`);
      } finally {
        finishExport(check);
      }
    };
    rec.onerror = () => { setModelStatus('Recording failed. No file was saved.'); cancelExport(); };
    recorderRef.current = rec;
    check.start();
    rec.start(1000);
    video.play().catch((err) => {
      setModelStatus(`Export failed: ${err.message}`);
      cancelExport();
    });
    } catch (error) {
      setModelStatus(`Export failed. No file was saved. ${error.message}`);
      cancelExport();
    }
  };


return { finishExport, cancelExport, startExport };
} };
