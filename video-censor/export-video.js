const TYPES = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
const TAIL = 250;
// Chrome only says that a recording has started after it got moving pictures, so nobody may wait for that word.
const START_WAIT = 100;

const once = (target, event, limit) => new Promise((resolve) => {
  const timer = setTimeout(() => finish(false), limit);
  const finish = (happened) => {
    clearTimeout(timer);
    target.removeEventListener(event, arrived);
    resolve(happened);
  };
  const arrived = () => finish(true);
  target.addEventListener(event, arrived);
});

async function goToStart(video) {
  const arrived = once(video, 'seeked', 10000);
  video.currentTime = 0;
  if (!(await arrived)) throw new Error('The video does not go back to its start.');
}

// Records the censored canvas and the sound in real time. While something keeps frames from being drawn (tab in the
// background, detection reloading, video stopped from outside) video, sound and recording stand still together.
// `draw(fresh)` draws the current frame and returns its problem or null. `report` receives every change.
export function createExport({ video, canvas, sound, settings, draw, report }) {
  const holds = new Set();
  const black = { frames: 0, from: 0, to: 0 };
  const chunks = [];
  let phase = 'starting';
  let recorder;
  let broken = '';
  let shown = 0;
  let missed = 0;
  let lag = 0;
  let turns = 0;
  let drawnAt = 0;
  let stoodAt = 0;
  let watch;

  const tell = (more) => report({ phase, holds: [...holds], ...more });

  const end = (result) => {
    if (phase === 'over') return;
    phase = 'over';
    clearInterval(watch);
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    recorder?.stream.getVideoTracks().forEach((track) => track.stop());
    video.pause();
    sound.mute(false);
    sound.setLag(0);
    tell(result);
  };

  const endsHere = (reason) => `${reason} at ${Math.floor(video.currentTime)} seconds. The file ends there.`;

  const stopped = () => {
    if (phase === 'cancelled') return end({ result: 'cancelled' });
    if (phase === 'recording') broken ||= endsHere('The recording stopped');
    const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
    if (!blob.size) return end({ result: 'failed', message: broken || 'Nothing was recorded.' });
    end({ result: 'saved', blob, extension: blob.type.startsWith('video/mp4') ? 'mp4' : 'webm', broken, black, missed: shown ? missed / shown : 0 });
  };

  const stop = () => {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    else if (phase === 'cancelled' || !recorder) end({ result: phase === 'cancelled' ? 'cancelled' : 'failed', message: broken });
  };

  const drawCounted = (fresh) => {
    const recorded = recorder?.state === 'recording';
    drawnAt = video.currentTime;
    const problem = draw(fresh);
    if (problem && recorded) {
      if (!black.frames++) black.from = video.currentTime;
      black.to = video.currentTime;
    }
    return problem;
  };

  const standStill = () => {
    video.pause();
    stoodAt = video.currentTime;
    if (recorder.state === 'recording') recorder.pause();
    sound.pause();
  };

  // A hold that comes while this waits makes it stale; the release after that hold starts a new one.
  const go = async () => {
    const turn = ++turns;
    const stale = () => turn !== turns || phase !== 'recording';
    // the picture first: the sound still standing in the lag must not run out before the recording goes on
    drawCounted(true);
    if (stale()) return;
    const sounding = await sound.start();
    if (stale()) return;
    if (!sounding) return void job.hold('stopped');
    if (recorder.state === 'paused') recorder.resume();
    try {
      await video.play();
    } catch {
      if (!stale()) job.hold('stopped');
    }
  };

  const measureLag = () => {
    if (settings.target === 'full') return 0;
    const times = [];
    for (let i = 0; i < 4; i++) {
      const start = performance.now();
      if (draw(true)) return 0;
      times.push(performance.now() - start);
    }
    return times.slice(1).sort((a, b) => a - b)[1] / 1000;
  };

  const job = {
    settings: Object.freeze({ ...settings }),

    async start() {
      try {
        if (!canvas.captureStream || !window.MediaRecorder) throw new Error('This browser cannot record a video.');
        sound.mute(true);
        // Safari only allows a later start when play() was called in the click itself
        video.play().catch(() => {});
        video.pause();
        if (!(await sound.start())) throw new Error('The browser did not start the sound. Try again.');
        await goToStart(video);
        if (phase !== 'starting') return;
        lag = measureLag();
        sound.setLag(lag);
        draw(true);
        const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...sound.tracks]);
        const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type)) || '';
        recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 10000000 });
        recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
        recorder.onstop = stopped;
        recorder.onerror = () => job.breakOff('The recording stopped');
        const recording = once(recorder, 'start', START_WAIT);
        recorder.start(1000);
        // Chrome counts picture and sound from their own first piece, so the picture must not wait for the first drawn frame
        canvas.getContext('2d').drawImage(canvas, 0, 0);
        await recording;
        if (phase !== 'starting') return;
        phase = 'recording';
        // Some browsers stop announcing frames while the window is covered. The picture must not stay behind then.
        watch = setInterval(() => {
          if (phase === 'recording' && !holds.size && video.currentTime - drawnAt > Math.max(0.5, 3 * lag)) drawCounted(true);
        }, 250);
        tell();
        if (holds.size) standStill();
        else await go();
      } catch (error) {
        broken = error.message;
        if (phase === 'starting') end({ result: 'failed', message: broken });
        else stop();
      }
    },

    draw: drawCounted,

    // `presented` is the running number the browser gives to each frame it shows.
    count(before, presented) {
      if (phase !== 'recording' || !(presented > before)) return;
      shown += presented - before;
      missed += presented - before - 1;
    },

    hold(reason) {
      if (phase !== 'starting' && phase !== 'recording') return;
      const first = !holds.size;
      holds.add(reason);
      turns++;
      if (first && phase === 'recording') standStill();
      tell();
    },

    release(reason) {
      if (!holds.delete(reason)) return;
      tell();
      if (!holds.size && phase === 'recording') go();
    },

    // The video was started from outside (media key) while the export stands still: that part would be missing.
    played() {
      if (phase !== 'recording' || !holds.size) return;
      video.pause();
      video.currentTime = stoodAt;
    },

    // The video was paused: by a hold, by its end, or from outside (media key, headphones, the system).
    paused() {
      if (phase === 'recording' && video.paused && !video.ended && !holds.size) job.hold('stopped');
    },

    ended() {
      if (phase !== 'recording') return;
      drawCounted(false);
      phase = 'closing';
      tell();
      setTimeout(stop, TAIL + lag * 1000);
    },

    // What was recorded so far is covered like the rest, so it is kept.
    breakOff(reason) {
      if (phase === 'over' || phase === 'cancelled') return;
      if (phase === 'starting') return end({ result: 'failed', message: `${reason}.` });
      broken ||= endsHere(reason);
      stop();
    },

    cancel() {
      if (phase === 'over') return;
      phase = 'cancelled';
      video.pause();
      stop();
    }
  };
  return job;
}
