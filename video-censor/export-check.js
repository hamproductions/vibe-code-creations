window.CensorExportCheck = {
  create(duration) {
    const samples = [];
    const interval = Math.max(0.5, duration / 8);
    let startedAt;
    let lastAt = -Infinity;
    let failed = false;
    let closed = false;
    let probe;
    let url;

    const capture = (graphics, settings, coveredFrame = false) => {
      if (closed) return;
      const at = startedAt === undefined ? 0 : (performance.now() - startedAt) / 1000;
      if (samples.length >= 8 || at - lastAt < interval) return;
      try {
        const { W, H, main, maskCanvas } = graphics;
        const pixels = main.getImageData(0, 0, W, H).data;
        const full = coveredFrame || settings.target === 'full';
        const mask = full ? null : maskCanvas.ctx.getImageData(0, 0, maskCanvas.canvas.width, maskCanvas.canvas.height).data;
        const points = [];
        const rows = Math.max(2, Math.round(48 * H / W));
        for (let row = 0; row < rows; row++) for (let column = 0; column < 48; column++) {
          const x = Math.min(W - 1, Math.floor((column + 0.5) * W / 48));
          const y = Math.min(H - 1, Math.floor((row + 0.5) * H / rows));
          const mx = Math.min(maskCanvas.canvas.width - 1, Math.floor(x * maskCanvas.canvas.width / W));
          const my = Math.min(maskCanvas.canvas.height - 1, Math.floor(y * maskCanvas.canvas.height / H));
          if (mask && mask[(my * maskCanvas.canvas.width + mx) * 4 + 3] < 240) continue;
          const index = (y * W + x) * 4;
          points.push([x, y, pixels[index], pixels[index + 1], pixels[index + 2]]);
        }
        samples.push({ at, width: W, height: H, points });
        lastAt = at;
      } catch {
        failed = true;
      }
    };

    const wait = (event, action) => new Promise((resolve, reject) => {
      const finish = (error) => {
        clearTimeout(timer);
        probe.removeEventListener(event, ready);
        probe.removeEventListener('error', broken);
        if (error) reject(error); else resolve();
      };
      const ready = () => finish();
      const broken = () => finish(new Error('The exported video could not be decoded.'));
      const timer = setTimeout(() => finish(new Error('The export check timed out.')), 10000);
      probe.addEventListener(event, ready, { once: true });
      probe.addEventListener('error', broken, { once: true });
      action();
    });

    const matches = (sample, canvas) => {
      const pixels = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data;
      let different = 0;
      for (const [x, y, r, g, b] of sample.points) {
        let distance = Infinity;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const px = Math.min(canvas.width - 1, Math.max(0, x + dx));
          const py = Math.min(canvas.height - 1, Math.max(0, y + dy));
          const index = (py * canvas.width + px) * 4;
          distance = Math.min(distance, (Math.abs(r - pixels[index]) + Math.abs(g - pixels[index + 1]) + Math.abs(b - pixels[index + 2])) / 3);
        }
        if (distance > 30) different++;
      }
      return different / sample.points.length <= 0.1;
    };

    const close = () => {
      closed = true;
      if (probe) { probe.removeAttribute('src'); probe.load(); }
      if (url) URL.revokeObjectURL(url);
    };

    const verify = async (blob) => {
      if (failed || closed) throw new Error('The covered areas could not be checked.');
      const covered = samples.filter((sample) => sample.points.length);
      if (!covered.length) throw new Error('No covered areas could be verified.');
      probe = document.createElement('video');
      probe.muted = true;
      probe.playsInline = true;
      probe.preload = 'auto';
      url = URL.createObjectURL(blob);
      try {
        await wait('loadeddata', () => { probe.src = url; probe.load(); });
        const selected = [...new Set([covered[0], covered[Math.floor(covered.length / 2)], covered[covered.length - 1]])];
        const canvas = document.createElement('canvas');
        for (const sample of selected) {
          if (closed || probe.videoWidth !== sample.width || probe.videoHeight !== sample.height)
            throw new Error('The exported picture could not be checked.');
          canvas.width = sample.width;
          canvas.height = sample.height;
          let matched = false;
          for (const offset of [0, 0.1, -0.1]) {
            const end = Number.isFinite(probe.duration) ? Math.max(0, probe.duration - 0.02) : Infinity;
            const at = Math.max(0, Math.min(end, sample.at + offset));
            if (Math.abs(probe.currentTime - at) > 0.005)
              await wait('seeked', () => { probe.currentTime = at; });
            canvas.getContext('2d').drawImage(probe, 0, 0);
            if (matches(sample, canvas)) { matched = true; break; }
          }
          if (!matched) throw new Error('A covered area was not preserved in the exported video.');
        }
        return selected.length;
      } finally {
        close();
      }
    };

    return { capture, start: () => { startedAt = performance.now(); }, invalidate: () => { failed = true; }, verify, close };
  }
};
