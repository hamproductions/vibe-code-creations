import { Line, Select, Slider } from './controls.jsx';
import { blacken, createGraphics, drawFrame } from './draw-frame.js';
import { createExport } from './export-video.js';
import { keptSettings, loadVersion, newerVersion, wasTried } from './latest-version.js';
import { loadDetector, MODELS } from './person-detector.js';
import { createSound } from './sound.js';

const { useState, useEffect, useRef } = React;

const DEFAULTS = {
  target: 'full',
  style: 'pixelate',
  model: 'multiclass',
  pixelSize: 25,
  offset: 10,
  feather: 12,
  smoothing: 0.5,
  threshold: 0.45,
  enhance: 0.7,
  view: 'result',
  maxRes: 1080
};
const TARGETS = [['full', 'Whole video'], ['background', 'Background only'], ['human', 'Person only']];
const DETECTION_TEXT = {
  loading: 'Loading segmentation model...',
  ready: 'Model ready.',
  failed: 'The person detection does not work at the moment. The picture stays black.'
};
const HOLD_TEXT = {
  hidden: 'Paused while this tab is in the background.',
  detector: 'Paused while the person detection starts again.',
  stopped: 'Paused. Press Continue to go on.'
};
const SEEK_KEYS = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
const KEY_STEP = 0.1;
const MOST_RESTARTS = 3;
const STEADY_FRAMES = 100;

const formatTime = (secs) => (Number.isFinite(secs) ? `${Math.floor(secs / 60)}:${Math.floor(secs % 60).toString().padStart(2, '0')}` : '-:--');

const savedText = ({ broken, black, missed }) => [
  'File saved.',
  broken,
  black.frames === 1 && `1 frame at ${formatTime(black.from)} could not be checked and is black.`,
  black.frames > 1 && `${black.frames} frames between ${formatTime(black.from)} and ${formatTime(black.to)} could not be checked and are black.`,
  missed > 0.2 && `This device was too slow for ${Math.round(missed * 100)}% of the frames. A lower working resolution looks smoother.`
].filter(Boolean).join(' ');

function App() {
  const [settings, setSettings] = useState(() => {
    const kept = keptSettings(DEFAULTS);
    if (!MODELS[kept.model]) kept.model = DEFAULTS.model;
    if (!TARGETS.some(([name]) => name === kept.target)) kept.target = DEFAULTS.target;
    return kept;
  });
  const [detection, setDetection] = useState('off');
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [size, setSize] = useState(null);
  const [run, setRun] = useState(null);
  const [saved, setSaved] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [newer, setNewer] = useState(null);
  const [metrics, setMetrics] = useState({ fps: 0, latency: 0 });
  const [time, setTime] = useState({ current: 0, duration: 0 });

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const graphicsRef = useRef(null);
  const detectorRef = useRef(null);
  const soundRef = useRef(null);
  const jobRef = useRef(null);
  const objectUrlRef = useRef(null);
  const savedRef = useRef(null);
  const loopRef = useRef(0);
  const failuresRef = useRef(0);
  const steadyRef = useRef(0);
  const meterRef = useRef({ frames: 0, since: performance.now(), clock: 0 });

  const { target, style, model, view, maxRes } = settings;
  const partial = target !== 'full';
  const isExporting = Boolean(run);

  // An export keeps the settings it was started with.
  const change = (name) => (value) => {
    if (jobRef.current) return;
    if (name === 'model' || name === 'target') failuresRef.current = 0;
    setMessage('');
    setSettings((current) => ({ ...current, [name]: value }));
  };

  // ---------- person detection ----------
  useEffect(() => {
    if (!partial) {
      setDetection('off');
      return undefined;
    }
    let active = true;
    setDetection('loading');
    jobRef.current?.hold('detector');
    loadDetector(model, failuresRef.current > 1 ? ['CPU'] : ['GPU', 'CPU']).then(
      (detector) => {
        if (!active) return detector.close();
        detectorRef.current = detector;
        setDetection('ready');
        jobRef.current?.release('detector');
      },
      (error) => {
        if (!active) return;
        console.error('Person detection:', error);
        setDetection('failed');
        jobRef.current?.release('detector');
      }
    );
    return () => {
      active = false;
      detectorRef.current?.close();
      detectorRef.current = null;
    };
  }, [model, partial, attempt]);

  const restartDetection = () => {
    failuresRef.current = 0;
    setMessage('');
    setAttempt((count) => count + 1);
  };

  const detectionFailed = () => {
    detectorRef.current.close();
    detectorRef.current = null;
    steadyRef.current = 0;
    if (++failuresRef.current > MOST_RESTARTS) return setDetection('failed');
    jobRef.current?.hold('detector');
    setAttempt((count) => count + 1);
  };

  // ---------- pictures ----------
  const draw = (fresh) => {
    const graphics = graphicsRef.current;
    const video = videoRef.current;
    const job = jobRef.current;
    if (!graphics) return job ? { kind: 'picture', message: 'Nothing to draw on.' } : null;
    if (!job && video.readyState < 2) return null;
    const start = performance.now();
    const used = job?.settings ?? settingsRef.current;
    const problem = drawFrame(graphics, video, used, detectorRef.current, { fresh, view: job ? 'result' : used.view });
    if (!problem) {
      if (++steadyRef.current > STEADY_FRAMES) failuresRef.current = 0;
    } else if (problem.kind === 'detection' && detectorRef.current) {
      console.error('Person detection:', problem.message);
      detectionFailed();
    } else if (problem.kind !== 'detection' && !job) setMessage(problem.message);

    const meter = meterRef.current;
    const now = performance.now();
    meter.frames++;
    if (now - meter.since >= 1000) {
      setMetrics({ fps: meter.frames, latency: Math.round(now - start) });
      Object.assign(meter, { frames: 0, since: now });
    }
    if (now - meter.clock > 200) {
      meter.clock = now;
      setTime((prev) => ({ ...prev, current: video.currentTime }));
    }
    return problem;
  };
  const drawNow = (fresh) => (jobRef.current ? jobRef.current.draw(fresh) : draw(fresh));

  const prepare = () => {
    if (jobRef.current) return;
    try {
      graphicsRef.current = createGraphics(canvasRef.current, videoRef.current, settingsRef.current.maxRes);
      setSize({ w: graphicsRef.current.W, h: graphicsRef.current.H });
      draw(true);
    } catch (error) {
      graphicsRef.current = null;
      setMessage(error.message);
    }
  };

  useEffect(() => {
    if (!loaded) return;
    prepare();
    // the first decoded frame can land a tick after loadeddata
    videoRef.current.requestVideoFrameCallback?.(() => videoRef.current.paused && drawNow(true));
  }, [maxRes, loaded]);

  useEffect(() => {
    if (loaded && videoRef.current.paused) drawNow(true);
  }, [settings, detection]);

  // ---------- playback loop (driven by actual video frames) ----------
  const startLoop = () => {
    const video = videoRef.current;
    const token = ++loopRef.current;
    let lastTime = -1;
    let presented = Infinity;
    const tick = (_, frame) => {
      if (token !== loopRef.current) return;
      if (frame) {
        jobRef.current?.count(presented, frame.presentedFrames);
        presented = frame.presentedFrames;
      }
      if (video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        drawNow(false);
      }
      schedule();
    };
    const schedule = () => (video.requestVideoFrameCallback ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick));
    schedule();
  };
  const stopLoop = () => {
    loopRef.current++;
  };

  // ---------- video file ----------
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file || jobRef.current) return;
    stopLoop();
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = URL.createObjectURL(file);
    if (graphicsRef.current) blacken(graphicsRef.current.main);
    graphicsRef.current = null;
    setLoaded(false);
    setSize(null);
    setIsPlaying(false);
    setMessage('Opening the video...');
    videoRef.current.src = objectUrlRef.current;
    videoRef.current.load();
    lookForNewer();
  };

  const cannotOpen = () => {
    setLoaded(false);
    setMessage('This browser cannot show the picture of this file. MP4 (H.264) and WebM usually work.');
  };

  const onLoadedData = async () => {
    const video = videoRef.current;
    if (!video.videoWidth) return cannotOpen();
    const { src } = video;
    if (!Number.isFinite(video.duration)) {
      // recordings made in a browser do not carry their length; it is known after going to the end once
      await new Promise((resolve) => {
        setTimeout(resolve, 5000);
        video.ondurationchange = () => Number.isFinite(video.duration) && resolve();
        video.currentTime = 1e9;
      });
      video.ondurationchange = null;
      if (video.src !== src) return undefined;
      video.currentTime = 0;
    }
    setTime({ current: 0, duration: video.duration });
    setMessage('');
    return setLoaded(true);
  };

  const onError = () => {
    if (jobRef.current) jobRef.current.breakOff('The video could not be read any further');
    else cannotOpen();
  };

  const sound = () => {
    soundRef.current ??= createSound(videoRef.current);
    return soundRef.current;
  };

  const togglePlay = async () => {
    const video = videoRef.current;
    if (!video.paused) return video.pause();
    try {
      sound().start();
      await video.play();
    } catch (error) {
      if (error.name !== 'AbortError') setMessage(`Playback failed: ${error.message}`);
    }
    return undefined;
  };

  const seekTo = (t) => {
    videoRef.current.currentTime = t;
    setTime((prev) => ({ ...prev, current: t }));
  };
  const handleSeek = (e) => seekTo(parseFloat(e.target.value));
  // The fine step of the timeline is for the mouse. By key it would take minutes to get anywhere.
  const seekByKey = (e) => {
    const way = SEEK_KEYS[e.key];
    if (!way) return;
    e.preventDefault();
    seekTo(Math.max(0, Math.min(time.duration, videoRef.current.currentTime + way * KEY_STEP)));
  };

  // ---------- export (real-time capture with audio) ----------
  const download = ({ url, name }) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
  };

  const onExportChange = (state) => {
    if (state.phase !== 'over') return setRun(state);
    jobRef.current = null;
    setRun(null);
    if (state.result === 'saved') {
      if (savedRef.current) URL.revokeObjectURL(savedRef.current.url);
      savedRef.current = { url: URL.createObjectURL(state.blob), name: `censored_video.${state.extension}` };
      setSaved(savedRef.current);
      download(savedRef.current);
      setMessage(savedText(state));
    } else setMessage(state.result === 'cancelled' ? 'Render cancelled.' : `Export failed. No file was saved. ${state.message}`);
    return draw(true);
  };

  const startExport = () => {
    if (jobRef.current || !loaded || !graphicsRef.current) return;
    if (newer && !wasTried(newer)) return setMessage('A newer version of this page is out. Load it before you render.');
    if (partial && !graphicsRef.current.readable) return void draw(true);
    if (partial && !detectorRef.current) return setMessage(detection === 'failed' ? DETECTION_TEXT.failed : 'Model still loading, wait a moment.');
    try {
      jobRef.current = createExport({ video: videoRef.current, canvas: canvasRef.current, sound: sound(), settings, draw, report: onExportChange });
    } catch (error) {
      return setMessage(`Export failed. No file was saved. ${error.message}`);
    }
    blacken(graphicsRef.current.main);
    setMessage('');
    setRun({ phase: 'starting', holds: [] });
    return jobRef.current.start();
  };

  // ---------- page ----------
  const lookForNewer = async () => {
    const version = await newerVersion();
    if (version && !videoRef.current?.src && !wasTried(version)) return loadVersion(version, settingsRef.current);
    return setNewer(version);
  };

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) return jobRef.current?.hold('hidden');
      jobRef.current?.release('hidden');
      return lookForNewer();
    };
    const onLeave = (e) => {
      if (!jobRef.current) return;
      e.preventDefault();
      e.returnValue = true;
    };
    const onShow = (e) => e.persisted && lookForNewer();
    lookForNewer();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onLeave);
    window.addEventListener('pageshow', onShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onLeave);
      window.removeEventListener('pageshow', onShow);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  const hold = run?.holds.find((reason) => reason === 'stopped') ?? run?.holds[0];
  const rendering = partial && detection === 'failed' ? 'Rendering, but without person detection: the rest is black.' : 'Rendering in real time...';
  const status = run ? HOLD_TEXT[hold] ?? rendering : message || DETECTION_TEXT[detection] || (loaded ? 'Video loaded.' : 'Upload a video.');
  const progress = Number.isFinite(time.duration) && time.duration > 0 ? Math.min(100, Math.round((time.current / time.duration) * 100)) : null;
  const slider = (name, scale = (value) => value) => ({ value: scale(settings[name]), onChange: (value) => change(name)(scale(value)), disabled: isExporting });
  const button = 'px-8 py-2.5 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 focus:outline-none focus:ring-2';

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-200 font-mono p-6 flex flex-col xl:flex-row gap-6">
      <div className="w-full xl:w-96 flex-shrink-0 flex flex-col gap-5 bg-neutral-900 border border-neutral-800 p-6 rounded-xl shadow-2xl h-fit">
        <div>
          <h1 className="text-xl font-bold text-white mb-1">Censor Studio Pro</h1>
          <p id="model-status" role="status" className="text-xs text-neutral-400">{status}</p>
          {partial && detection === 'failed' && (
            <button id="retry-button" onClick={restartDetection} className="mt-2 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-md text-xs font-semibold">Load detection again</button>
          )}
          {newer && !isExporting && (
            <button id="update-button" onClick={() => loadVersion(newer, settings)} className="mt-2 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white rounded-md text-xs font-semibold">Load the new version of this page</button>
          )}
        </div>

        <div className="space-y-5">
          <div>
            <label htmlFor="video-input" className="block text-sm mb-2 text-neutral-300 font-semibold">Video Source</label>
            <input id="video-input" type="file" accept="video/*" onChange={handleFileUpload} disabled={isExporting}
              className="block w-full text-sm text-neutral-400 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-neutral-800 file:text-white hover:file:bg-neutral-700 cursor-pointer disabled:opacity-50" />
            <p className="text-[10px] text-neutral-400 mt-1 leading-tight">The video stays on this device.</p>
          </div>
          <Line />

          <Select label="Censor" value={target} onChange={change('target')} disabled={isExporting}
            options={TARGETS}
            hint={partial && 'The detection can miss people. Watch the result before you share it.'} />
          <Select label="Style" value={style} onChange={change('style')} disabled={isExporting}
            options={[['pixelate', 'Pixelate'], ['blur', 'Blur'], ['black', 'Solid black']]}
            hint={style !== 'black' && 'People who know a face may still recognise it. Solid black shows nothing.'} />
          {style !== 'black' && (
            <Slider label={style === 'blur' ? 'Blur Strength' : 'Pixel Block Size'} shown={`${settings.pixelSize}px`} min="10" max="100" {...slider('pixelSize')} />
          )}

          {partial && (
            <>
              <Line />
              <Select label="Segmentation Model" value={model} onChange={change('model')} disabled={isExporting}
                options={Object.entries(MODELS).map(([key, { label }]) => [key, label])} />
              <Slider label="Low-light Enhance" shown={settings.enhance.toFixed(2)} min="0" max="1" step="0.05" {...slider('enhance')}
                hint="Local contrast boost (CLAHE) applied only to what the model sees. Raise for dark / flat footage." />
              <Slider label="Detection Sensitivity" shown={(1 - settings.threshold).toFixed(2)} min="0.05" max="0.95" step="0.05" {...slider('threshold', (value) => 1 - value)}
                hint="Higher = catches fainter / partial people (more false positives)." />
              <Slider label="Temporal Smoothing" shown={settings.smoothing.toFixed(2)} min="0" max="0.9" step="0.05" {...slider('smoothing')}
                hint="Keeps the cover a little longer where it was. It never uncovers." />
              <Slider label="Mask Expand/Shrink" shown={`${settings.offset > 0 ? '+' : ''}${settings.offset}px`} min="-30" max="60" {...slider('offset')}
                hint="Expands or shrinks the censored area." />
              <Slider label="Edge Feather" shown={`${settings.feather}px`} min="0" max="80" {...slider('feather')} />
              <Select label="Preview" value={isExporting ? 'result' : view} onChange={change('view')} disabled={isExporting}
                options={[['result', 'Result'], ['mask', 'Show mask (debug)'], ['input', 'Show enhanced model input (debug)']]}
                hint={view !== 'result' && 'Only this preview shows the clear video. The rendered file is always censored.'} />
            </>
          )}

          <Line />
          <div>
            <Select label="Working Resolution" value={maxRes} onChange={(value) => change('maxRes')(Number(value))} disabled={isExporting}
              options={[[540, '540 px (fastest)'], [720, '720 px'], [1080, '1080 px'], [2160, '2160 px (slow)']]}
              hint="Longest side of the picture, also in the file." />
            <p className="text-[10px] text-neutral-400 mt-1 leading-tight">
              {size && `The file will be ${size.w} × ${size.h}. `}Rendering takes as long as the video plays and pauses while this tab is in the background. The sound is kept, so voices can be recognised.
            </p>
          </div>
        </div>

        {isExporting && (
          <div className="mt-2 p-3 bg-blue-900/30 border border-blue-800 rounded-lg">
            <h2 id="render-progress" className="text-xs text-blue-400 mb-2 uppercase tracking-wider font-semibold">Render Progress</h2>
            <div role="progressbar" aria-labelledby="render-progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress ?? undefined} aria-valuetext={progress === null ? formatTime(time.current) : undefined} className="h-2 w-full bg-neutral-800 rounded-full overflow-hidden mb-1">
              <div className="h-full bg-blue-500 transition-all duration-75" style={{ width: `${progress ?? 0}%` }}></div>
            </div>
            <div className="text-xs text-right text-blue-300">{progress === null ? formatTime(time.current) : `${progress}%`}</div>
          </div>
        )}

        <div className="mt-auto p-4 bg-black/50 rounded-lg border border-neutral-800">
          <h2 className="text-xs text-neutral-400 mb-2 uppercase tracking-wider font-semibold">Pipeline Metrics</h2>
          <div className="grid grid-cols-2 gap-4">
            <div><div className="text-xl text-white">{metrics.fps}</div><div className="text-[10px] text-neutral-400">FPS</div></div>
            <div><div className="text-xl text-white">{metrics.latency}<span className="text-sm text-neutral-400 ml-1">ms</span></div><div className="text-[10px] text-neutral-400">LATENCY</div></div>
          </div>
        </div>
      </div>

      <div className="flex-grow flex flex-col gap-4 min-w-0">
        <div className="flex-grow flex items-center justify-center bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden relative min-h-[50vh]">
          <canvas ref={canvasRef} id="output-canvas" role="img" aria-label="Preview of the censored video" aria-hidden={!loaded} className="max-w-full max-h-[75vh]" style={{ objectFit: 'contain' }}></canvas>
          <video ref={videoRef} id="source-video" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} playsInline
            onLoadedData={onLoadedData}
            onError={onError}
            onResize={() => { if (loaded) prepare(); }}
            onCanPlay={() => { if (videoRef.current.paused && graphicsRef.current) drawNow(true); }}
            onPlay={() => { setIsPlaying(true); startLoop(); jobRef.current?.played(); }}
            onPause={() => { setIsPlaying(false); stopLoop(); jobRef.current?.paused(); }}
            onSeeked={() => { if (videoRef.current.paused) drawNow(true); }}
            onEnded={() => { stopLoop(); setIsPlaying(false); if (jobRef.current) jobRef.current.ended(); else draw(false); }}></video>
          {!loaded && <div id="empty-state" className="absolute inset-0 flex items-center justify-center text-neutral-400 text-sm">Upload a video to begin</div>}
        </div>

        <div className="bg-neutral-900 border border-neutral-800 p-4 rounded-xl shadow-lg flex flex-col gap-4">
          <div className="flex items-center gap-3 px-2">
            <span className="text-xs text-neutral-400 w-12 text-right tabular-nums">{formatTime(time.current)}</span>
            <input id="timeline" type="range" aria-label="Position in the video" min="0" max={Number.isFinite(time.duration) ? time.duration : 100} step="0.01" aria-valuetext={`${formatTime(time.current)} of ${formatTime(time.duration)}`} value={time.current} onChange={handleSeek} onKeyDown={seekByKey} disabled={isExporting || !loaded} className="flex-grow accent-blue-500 h-2 bg-neutral-700 rounded-lg appearance-none cursor-pointer disabled:opacity-50" />
            <span className="text-xs text-neutral-400 w-12 tabular-nums">{formatTime(time.duration)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-2">
            {isExporting && run.holds.includes('stopped') ? (
              <button id="continue-button" onClick={() => jobRef.current?.release('stopped')} className={`${button} bg-blue-600 hover:bg-blue-500 focus:ring-blue-400`}>Continue</button>
            ) : (
              <button id="play-button" onClick={togglePlay} disabled={isExporting || !loaded} className={`${button} bg-neutral-800 hover:bg-neutral-700 active:bg-neutral-600 focus:ring-blue-500`}>{isPlaying ? 'Pause' : 'Play'}</button>
            )}
            {saved && !isExporting && (
              <a id="saved-file" href={saved.url} download={saved.name} className="text-xs text-blue-300 underline">Save the last file again</a>
            )}
            {isExporting ? (
              <button id="cancel-button" onClick={() => jobRef.current?.cancel()} className={`${button} bg-red-700 hover:bg-red-600 focus:ring-red-400`}>Cancel Render</button>
            ) : (
              <button id="render-button" onClick={startExport} disabled={!loaded} className={`${button} bg-blue-600 hover:bg-blue-500 active:bg-blue-700 focus:ring-blue-400`}>Render to File</button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
