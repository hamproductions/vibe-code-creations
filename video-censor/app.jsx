const { useState, useEffect, useRef } = React;

const VISION_VERSION = '0.10.3';
const MODEL_BASE = 'https://storage.googleapis.com/mediapipe-models/image_segmenter';
const MODELS = {
  multiclass: {
    label: 'Selfie Multiclass (best accuracy)',
    url: `${MODEL_BASE}/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite`,
    person: (masks) => masks[0] && { inverse: masks[0] }
  },
  selfie: {
    label: 'Selfie (fast, close-up only)',
    url: `${MODEL_BASE}/selfie_segmenter/float16/latest/selfie_segmenter.tflite`,
    person: (masks) => masks[0]
  }
};

const MODEL_LONG_SIDE = 384;
const MASK_LONG_SIDE = 512;

const { createClahe, makeCanvas } = CensorImage;

const Row = ({ label, value, children, hint }) => (
  <div>
    <div className="flex justify-between text-sm mb-2">
      <label className="text-neutral-300 font-semibold">{label}</label>
      <span className="text-white">{value}</span>
    </div>
    {children}
    {hint && <p className="text-[10px] text-neutral-500 mt-1 leading-tight">{hint}</p>}
  </div>
);

function App() {
  const [modelStatus, setModelStatus] = useState('Upload a video.');
  const [modelReady, setModelReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const [target, setTarget] = useState('full');
  const [style, setStyle] = useState('pixelate');
  const [model, setModel] = useState('multiclass');
  const [pixelSize, setPixelSize] = useState(25);
  const [offset, setOffset] = useState(10);
  const [feather, setFeather] = useState(12);
  const [smoothing, setSmoothing] = useState(0.5);
  const [threshold, setThreshold] = useState(0.45);
  const [enhance, setEnhance] = useState(0.7);
  const [view, setView] = useState('result');
  const [maxRes, setMaxRes] = useState(1080);
  const [metrics, setMetrics] = useState({ fps: 0, latency: 0 });
  const [time, setTime] = useState({ current: 0, duration: 0 });

  const settings = { target, style, pixelSize, offset, feather, smoothing, threshold, enhance, view };
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const segmenterRef = useRef(null);
  const gfxRef = useRef(null);
  const loopTokenRef = useRef(0);
  const lastTsRef = useRef(0);
  const framesRef = useRef(0);
  const lastFpsRef = useRef(performance.now());
  const lastTimeUiRef = useRef(0);
  const emaRef = useRef({ data: null, w: 0, h: 0 });
  const claheRef = useRef(createClahe());
  const objectUrlRef = useRef(null);
  const audioRef = useRef(null);
  const recorderRef = useRef(null);
  const exportingRef = useRef(false);
  const exportCheckRef = useRef(null);

  // ---------- model ----------
  useEffect(() => {
    let active = true;
    setModelReady(false);
    const prev = segmenterRef.current;
    segmenterRef.current = null;
    if (prev?.close) prev.close();
    if (target === 'full') return;
    setModelStatus('Loading segmentation model...');
    (async () => {
      try {
        const { ImageSegmenter, FilesetResolver } = await import(
          `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VISION_VERSION}/+esm`
        );
        const vision = await FilesetResolver.forVisionTasks(
          `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VISION_VERSION}/wasm`
        );
        const create = (delegate) =>
          ImageSegmenter.createFromOptions(vision, {
            baseOptions: { modelAssetPath: MODELS[model].url, delegate },
            runningMode: 'VIDEO',
            outputCategoryMask: false,
            outputConfidenceMasks: true
          });
        let seg;
        try {
          seg = await create('GPU');
        } catch (e) {
          seg = await create('CPU');
        }
        if (!active) return seg.close();
        segmenterRef.current = seg;
        setModelReady(true);
        setModelStatus('Model ready.');
      } catch (err) {
        if (active) setModelStatus(`Failed to load model: ${err.message}`);
      }
    })();
    return () => {
      active = false;
    };
  }, [model, target === 'full']);

  useEffect(
    () => () => {
      segmenterRef.current?.close?.();
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    },
    []
  );

  // ---------- canvases ----------
  const setupGraphics = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) return;
    const scale = Math.min(1, maxRes / Math.max(video.videoWidth, video.videoHeight));
    // even dimensions keep encoders happy
    const W = Math.max(2, Math.round((video.videoWidth * scale) / 2) * 2);
    const H = Math.max(2, Math.round((video.videoHeight * scale) / 2) * 2);
    canvas.width = W;
    canvas.height = H;
    const ms = MODEL_LONG_SIDE / Math.max(W, H);
    const mcs = MASK_LONG_SIDE / Math.max(W, H);
    gfxRef.current = {
      W, H,
      main: canvas.getContext('2d', { alpha: false }),
      tiny: makeCanvas(W, H),
      fx: makeCanvas(W, H),
      layer: makeCanvas(W, H),
      modelIn: makeCanvas(W * ms, H * ms, true),
      maskCanvas: makeCanvas(W * Math.min(1, mcs), H * Math.min(1, mcs)),
      maskSmall: null
    };
    emaRef.current = { data: null, w: 0, h: 0 };
    claheRef.current = createClahe();
  };

  useEffect(() => {
    if (loaded) {
      setupGraphics();
      renderFrame(true);
      // the first decoded frame can land a tick after loadeddata
      videoRef.current.requestVideoFrameCallback?.(() => videoRef.current.paused && renderFrame(true));
    }
  }, [maxRes, loaded]);

  // ---------- rendering ----------
  const renderFrame = CensorFrames.createRenderer({ gfxRef, videoRef, settingsRef, segmenterRef, claheRef, lastTsRef, emaRef, framesRef, lastFpsRef, lastTimeUiRef, setMetrics, setTime, exportingRef, exportCheckRef, personMask: MODELS[model].person });

  // re-render on setting changes while paused / model ready
  useEffect(() => {
    const v = videoRef.current;
    if (loaded && v && v.paused) renderFrame(true);
  }, [target, style, pixelSize, offset, feather, smoothing, threshold, enhance, view, modelReady, model]);

  // ---------- playback loop (driven by actual video frames) ----------
  const startLoop = () => {
    const video = videoRef.current;
    const token = ++loopTokenRef.current;
    let lastMediaTime = -1;
    const tick = () => {
      if (token !== loopTokenRef.current) return;
      if (video.currentTime !== lastMediaTime) {
        lastMediaTime = video.currentTime;
        renderFrame(false);
      }
      schedule();
    };
    const schedule = () => {
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(tick);
      else requestAnimationFrame(tick);
    };
    schedule();
  };
  const stopLoop = () => {
    loopTokenRef.current++;
  };

  // ---------- audio routing (preview sound + export capture) ----------
  const ensureAudio = () => {
    if (!audioRef.current) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = ctx.createMediaElementSource(videoRef.current);
      const preview = ctx.createGain();
      const dest = ctx.createMediaStreamDestination();
      src.connect(preview);
      preview.connect(ctx.destination);
      src.connect(dest);
      audioRef.current = { ctx, preview, dest };
    }
    if (audioRef.current.ctx.state === 'suspended') audioRef.current.ctx.resume();
    return audioRef.current;
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    stopLoop();
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = URL.createObjectURL(file);
    const video = videoRef.current;
    setLoaded(false);
    setIsPlaying(false);
    video.src = objectUrlRef.current;
    video.load();
  };

  const onLoadedData = () => {
    const video = videoRef.current;
    setTime({ current: 0, duration: video.duration });
    setLoaded(true);
    setModelStatus('Video loaded.');
  };

  const onEnded = () => {
    stopLoop();
    renderFrame(false);
    setIsPlaying(false);
    if (exportingRef.current) setTimeout(() => recorderRef.current?.state !== 'inactive' && recorderRef.current?.stop(), 250);
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video || !video.src) return;
    if (video.paused) {
      ensureAudio();
      video.play().catch((err) => setModelStatus(`Playback failed: ${err.message}`));
    } else {
      video.pause();
    }
  };

  const handleSeek = (e) => {
    const video = videoRef.current;
    const t = parseFloat(e.target.value);
    video.currentTime = t;
    setTime((prev) => ({ ...prev, current: t }));
  };

  // ---------- export (real-time capture with audio) ----------
  const { finishExport, cancelExport, startExport } = CensorExport.createRecorder({ videoRef, canvasRef, loaded, time, settingsRef, segmenterRef, emaRef, renderFrame, ensureAudio, audioRef, recorderRef, exportingRef, exportCheckRef, setIsExporting, setModelStatus });

  const formatTime = (secs) => `${Math.floor(secs / 60)}:${Math.floor(secs % 60).toString().padStart(2, '0')}`;

  const full = target === 'full';
  const slider = 'w-full accent-blue-500 disabled:opacity-50';
  const selectCls = 'w-full bg-neutral-800 border border-neutral-700 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500';

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 font-mono p-6 flex flex-col xl:flex-row gap-6">
      <div className="w-full xl:w-96 flex-shrink-0 flex flex-col gap-5 bg-neutral-900 border border-neutral-800 p-6 rounded-xl shadow-2xl h-fit">
        <div>
          <h1 className="text-xl font-bold text-white mb-1">Censor Studio Pro</h1>
          <p id="model-status" className="text-xs text-neutral-400">{modelStatus}</p>
        </div>

        <div className="space-y-5">
          <div>
            <label className="block text-sm mb-2 text-neutral-300 font-semibold">Video Source</label>
            <input id="video-input" type="file" accept="video/*" onChange={handleFileUpload} disabled={isExporting}
              className="block w-full text-sm text-neutral-400 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-neutral-800 file:text-white hover:file:bg-neutral-700 cursor-pointer disabled:opacity-50" />
          </div>
          <div className="h-px bg-neutral-800"></div>

          <div>
            <label className="block text-sm mb-2 text-neutral-300 font-semibold">Censor</label>
            <select value={target} onChange={(e) => setTarget(e.target.value)} disabled={isExporting} className={selectCls}>
              <option value="full">Whole video</option>
              <option value="background">Background only</option>
              <option value="human">Person only</option>
            </select>
          </div>
          <div>
            <label className="block text-sm mb-2 text-neutral-300 font-semibold">Style</label>
            <select value={style} onChange={(e) => setStyle(e.target.value)} disabled={isExporting} className={selectCls}>
              <option value="pixelate">Pixelate</option>
              <option value="blur">Blur</option>
              <option value="black">Solid black</option>
            </select>
          </div>
          {style !== 'black' && (
            <Row label={style === 'blur' ? 'Blur Strength' : 'Pixel Block Size'} value={`${pixelSize}px`}>
              <input type="range" min="2" max="100" value={pixelSize} onChange={(e) => setPixelSize(Number(e.target.value))} disabled={isExporting} className={slider} />
            </Row>
          )}

          {!full && (
            <>
              <div className="h-px bg-neutral-800"></div>
              <div>
                <label className="block text-sm mb-2 text-neutral-300 font-semibold">Segmentation Model</label>
                <select value={model} onChange={(e) => setModel(e.target.value)} disabled={isExporting} className={selectCls}>
                  {Object.entries(MODELS).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}
                </select>
              </div>
              <Row label="Low-light Enhance" value={enhance.toFixed(2)} hint="Local contrast boost (CLAHE) applied only to what the model sees. Raise for dark / flat footage.">
                <input type="range" min="0" max="1" step="0.05" value={enhance} onChange={(e) => setEnhance(Number(e.target.value))} disabled={isExporting} className={slider} />
              </Row>
              <Row label="Detection Sensitivity" value={(1 - threshold).toFixed(2)} hint="Higher = catches fainter / partial people (more false positives).">
                <input type="range" min="0.05" max="0.95" step="0.05" value={1 - threshold} onChange={(e) => setThreshold(1 - Number(e.target.value))} disabled={isExporting} className={slider} />
              </Row>
              <Row label="Temporal Smoothing" value={smoothing.toFixed(2)}>
                <input type="range" min="0" max="0.9" step="0.05" value={smoothing} onChange={(e) => setSmoothing(Number(e.target.value))} disabled={isExporting} className={slider} />
              </Row>
              <Row label="Mask Expand/Shrink" value={`${offset > 0 ? '+' : ''}${offset}px`} hint="Expands or shrinks the censored area.">
                <input type="range" min="-30" max="60" value={offset} onChange={(e) => setOffset(Number(e.target.value))} disabled={isExporting} className={slider} />
              </Row>
              <Row label="Edge Feather" value={`${feather}px`}>
                <input type="range" min="0" max="80" value={feather} onChange={(e) => setFeather(Number(e.target.value))} disabled={isExporting} className={slider} />
              </Row>
              <div>
                <label className="block text-sm mb-2 text-neutral-300 font-semibold">Preview</label>
                <select value={view} onChange={(e) => setView(e.target.value)} disabled={isExporting} className={selectCls}>
                  <option value="result">Result</option>
                  <option value="mask">Show mask (debug)</option>
                  <option value="input">Show enhanced model input (debug)</option>
                </select>
              </div>
            </>
          )}

          <div className="h-px bg-neutral-800"></div>
          <div>
            <label className="block text-sm mb-2 text-neutral-300 font-semibold">Working Resolution</label>
            <select value={maxRes} onChange={(e) => setMaxRes(Number(e.target.value))} disabled={isExporting} className={selectCls}>
              <option value={540}>540p (fastest)</option>
              <option value={720}>720p</option>
              <option value={1080}>1080p</option>
              <option value={2160}>4K (slow)</option>
            </select>
            <p className="text-[10px] text-neutral-500 mt-1 leading-tight">Also the export resolution. Export records in real time with audio, keep this tab visible.</p>
          </div>
        </div>

        {isExporting && (
          <div className="mt-2 p-3 bg-blue-900/30 border border-blue-800 rounded-lg">
            <div className="text-xs text-blue-400 mb-2 uppercase tracking-wider font-semibold">Render Progress</div>
            <div className="h-2 w-full bg-neutral-800 rounded-full overflow-hidden mb-1">
              <div className="h-full bg-blue-500 transition-all duration-75" style={{ width: `${Math.min(100, (time.current / time.duration) * 100)}%` }}></div>
            </div>
            <div className="text-xs text-right text-blue-300">{Math.round((time.current / time.duration) * 100)}%</div>
          </div>
        )}

        <div className="mt-auto p-4 bg-black/50 rounded-lg border border-neutral-800">
          <div className="text-xs text-neutral-500 mb-2 uppercase tracking-wider font-semibold">Pipeline Metrics</div>
          <div className="grid grid-cols-2 gap-4">
            <div><div className="text-xl text-white">{metrics.fps}</div><div className="text-[10px] text-neutral-500">FPS</div></div>
            <div><div className="text-xl text-white">{metrics.latency}<span className="text-sm text-neutral-500 ml-1">ms</span></div><div className="text-[10px] text-neutral-500">LATENCY</div></div>
          </div>
        </div>
      </div>

      <div className="flex-grow flex flex-col gap-4 min-w-0">
        <div className="flex-grow flex items-center justify-center bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden relative min-h-[50vh]">
          <canvas ref={canvasRef} id="output-canvas" className="max-w-full max-h-[75vh]" style={{ objectFit: 'contain' }}></canvas>
          <video ref={videoRef} id="source-video" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} playsInline
            onLoadedData={onLoadedData}
            onCanPlay={() => { if (videoRef.current.paused && gfxRef.current) renderFrame(true); }}
            onPlay={() => { setIsPlaying(true); startLoop(); }}
            onPause={() => { setIsPlaying(false); stopLoop(); }}
            onSeeked={() => { if (videoRef.current.paused) renderFrame(true); }}
            onEnded={onEnded}></video>
          {!loaded && <div id="empty-state" className="absolute inset-0 flex items-center justify-center text-neutral-500 text-sm">Upload a video to begin</div>}
        </div>

        <div className="bg-neutral-900 border border-neutral-800 p-4 rounded-xl shadow-lg flex flex-col gap-4">
          <div className="flex items-center gap-3 px-2">
            <span className="text-xs text-neutral-400 w-12 text-right tabular-nums">{formatTime(time.current)}</span>
            <input id="timeline" type="range" min="0" max={time.duration || 100} step="0.01" value={time.current} onChange={handleSeek} disabled={isExporting || !loaded} className="flex-grow accent-blue-500 h-2 bg-neutral-700 rounded-lg appearance-none cursor-pointer disabled:opacity-50" />
            <span className="text-xs text-neutral-400 w-12 tabular-nums">{formatTime(time.duration)}</span>
          </div>
          <div className="flex items-center justify-between px-2">
            <button id="play-button" onClick={togglePlay} disabled={isExporting || !loaded} className="px-8 py-2.5 bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-600 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500">{isPlaying ? 'Pause' : 'Play'}</button>
            {isExporting ? (
              <button id="cancel-button" onClick={cancelExport} className="px-8 py-2.5 bg-red-700 hover:bg-red-600 text-white rounded-lg text-sm font-semibold">Cancel Render</button>
            ) : (
              <button id="render-button" onClick={startExport} disabled={!loaded || isPlaying} className="px-8 py-2.5 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-400">Render to File</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
