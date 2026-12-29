window.CensorFrames = (() => {
const { applyClahe, morphMask, smoothstep, makeCanvas } = CensorImage;
return { createRenderer({ gfxRef, videoRef, settingsRef, segmenterRef, claheRef, lastTsRef, emaRef, framesRef, lastFpsRef, lastTimeUiRef, setMetrics, setTime, exportingRef, exportCheckRef, personMask }) {
  const drawCensorFx = (g, video, s) => {
    const { fx, tiny, W, H } = g;
    const ctx = fx.ctx;
    ctx.globalCompositeOperation = 'source-over';
    if (s.style === 'black') {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const p = Math.max(2, s.pixelSize);
    const sw = Math.max(1, Math.ceil(W / p));
    const sh = Math.max(1, Math.ceil(H / p));
    if (s.style === 'blur') {
      // heavy blur at reduced resolution; cheap and smooth
      const bw = Math.max(8, Math.ceil(W / 6));
      const bh = Math.max(8, Math.ceil(H / 6));
      if (tiny.canvas.width !== bw) tiny.canvas.width = bw;
      if (tiny.canvas.height !== bh) tiny.canvas.height = bh;
      tiny.ctx.filter = `blur(${Math.max(1, p / 12)}px)`;
      tiny.ctx.drawImage(video, 0, 0, bw, bh);
      tiny.ctx.filter = 'none';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(tiny.canvas, 0, 0, bw, bh, 0, 0, W, H);
    } else {
      if (tiny.canvas.width !== sw) tiny.canvas.width = sw;
      if (tiny.canvas.height !== sh) tiny.canvas.height = sh;
      tiny.ctx.drawImage(video, 0, 0, sw, sh);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tiny.canvas, 0, 0, sw, sh, 0, 0, W, H);
    }
  };

  // Runs segmentation, returns personProb Float32Array (+dims) or null
  const segment = (g, video, s, fresh) => {
    const seg = segmenterRef.current;
    if (!seg) return null;
    const { modelIn } = g;
    const mw = modelIn.canvas.width, mh = modelIn.canvas.height;
    modelIn.ctx.drawImage(video, 0, 0, mw, mh);
    if (s.enhance > 0.01) {
      const img = modelIn.ctx.getImageData(0, 0, mw, mh);
      applyClahe(img, mw, mh, claheRef.current, s.enhance, fresh);
      modelIn.ctx.putImageData(img, 0, 0);
    }
    const ts = Math.max(performance.now(), lastTsRef.current + 1);
    lastTsRef.current = ts;
    let out = null;
    seg.segmentForVideo(modelIn.canvas, ts, (result) => {
      const masks = result.confidenceMasks;
      if (!masks || !masks.length) return;
      const pick = personMask(masks);
      if (!pick) return;
      const inverse = !!pick.inverse;
      const m = inverse ? pick.inverse : pick;
      const arr = m.getAsFloat32Array();
      const prob = new Float32Array(arr.length);
      for (let i = 0; i < arr.length; i++) prob[i] = inverse ? 1 - arr[i] : arr[i];
      out = { prob, w: m.width, h: m.height };
    });
    return out;
  };

  const buildMask = (g, seg, s, fresh) => {
    const { prob, w, h } = seg;
    let ema = emaRef.current;
    if (!ema.data || ema.w !== w || ema.h !== h) ema = emaRef.current = { data: new Float32Array(w * h), w, h };
    const e = ema.data;
    const keep = fresh ? 0 : s.smoothing;
    const t = s.threshold;
    const humanTarget = s.target === 'human';
    const tm = new Float32Array(w * h);
    for (let i = 0; i < e.length; i++) {
      e[i] = e[i] * keep + prob[i] * (1 - keep);
      const m = smoothstep((e[i] - (t - 0.1)) / 0.2);
      tm[i] = humanTarget ? m : 1 - m;
    }
    const r = Math.round((Math.abs(s.offset) * w) / g.W);
    if (r > 0) morphMask(tm, new Float32Array(w * h), w, h, r, s.offset > 0);

    if (!g.maskSmall || g.maskSmall.canvas.width !== w || g.maskSmall.canvas.height !== h) {
      g.maskSmall = makeCanvas(w, h, true);
      g.maskImg = g.maskSmall.ctx.createImageData(w, h);
    }
    const d = g.maskImg.data;
    for (let i = 0, p = 0; i < tm.length; i++, p += 4) d[p + 3] = tm[i] * 255;
    g.maskSmall.ctx.putImageData(g.maskImg, 0, 0);

    const { maskCanvas } = g;
    const mc = maskCanvas.canvas;
    const mcs = mc.width / g.W;
    const blur = s.feather * mcs;
    const pad = Math.ceil(blur * 2);
    const mctx = maskCanvas.ctx;
    mctx.clearRect(0, 0, mc.width, mc.height);
    mctx.filter = blur > 0.3 ? `blur(${blur}px)` : 'none';
    // draw slightly oversized so the blur does not fade out (and leak) at the frame edges
    mctx.drawImage(g.maskSmall.canvas, -pad, -pad, mc.width + pad * 2, mc.height + pad * 2);
    mctx.filter = 'none';
  };

  const renderFrame = (fresh) => {
    const g = gfxRef.current;
    const video = videoRef.current;
    if (!g || !video || video.readyState < 2) return;
    const s = settingsRef.current;
    const view = exportingRef.current ? 'result' : s.view;
    const t0 = performance.now();
    const { main, layer, fx, W, H } = g;
    try {
      main.drawImage(video, 0, 0, W, H);

      const full = s.target === 'full';
      let seg = null;
      if (!full) {
        seg = segment(g, video, s, fresh);
        if (seg) buildMask(g, seg, s, fresh);
      }

      if (view === 'input' && !full) {
        main.drawImage(g.modelIn.canvas, 0, 0, W, H);
      } else if (full) {
        drawCensorFx(g, video, s);
        main.drawImage(fx.canvas, 0, 0);
      } else if (seg) {
        const lctx = layer.ctx;
        lctx.globalCompositeOperation = 'source-over';
        lctx.clearRect(0, 0, W, H);
        if (view === 'mask') {
          lctx.fillStyle = 'rgba(255,0,0,0.65)';
          lctx.fillRect(0, 0, W, H);
        } else {
          drawCensorFx(g, video, s);
          lctx.drawImage(fx.canvas, 0, 0);
        }
        lctx.globalCompositeOperation = 'destination-in';
        lctx.imageSmoothingEnabled = true;
        lctx.drawImage(g.maskCanvas.canvas, 0, 0, W, H);
        lctx.globalCompositeOperation = 'source-over';
        main.drawImage(layer.canvas, 0, 0);
      } else {
        // model not ready: never leak the raw frame while a censor target is selected
        main.fillStyle = '#000';
        main.fillRect(0, 0, W, H);
      }
      if (exportingRef.current) exportCheckRef.current?.capture(g, s);
    } catch (e) {
      console.error('Render error:', e);
      if (exportingRef.current) exportCheckRef.current?.invalidate();
      main.fillStyle = '#000';
      main.fillRect(0, 0, W, H);
      if (exportingRef.current) exportCheckRef.current?.capture(g, s, true);
    }

    const now = performance.now();
    framesRef.current++;
    if (now - lastFpsRef.current >= 1000) {
      setMetrics({ fps: framesRef.current, latency: Math.round(now - t0) });
      framesRef.current = 0;
      lastFpsRef.current = now;
    }
    if (now - lastTimeUiRef.current > 200) {
      lastTimeUiRef.current = now;
      setTime((prev) => ({ ...prev, current: video.currentTime }));
    }
  };


return renderFrame;
} };
})();
