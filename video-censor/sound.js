// The sound of the video goes to the loudspeaker and, later by `lag`, into the recording.
export function createSound(video) {
  const context = new (window.AudioContext || window.webkitAudioContext)();
  const source = context.createMediaElementSource(video);
  const speaker = context.createGain();
  const lag = context.createDelay(1);
  const recording = context.createMediaStreamDestination();
  source.connect(speaker);
  speaker.connect(context.destination);
  source.connect(lag);
  lag.connect(recording);

  return {
    get tracks() { return recording.stream.getAudioTracks(); },
    mute(muted) { speaker.gain.value = muted ? 0 : 1; },
    setLag(seconds) { lag.delayTime.value = Math.min(1, Math.max(0, seconds)); },
    pause: () => context.suspend().catch(() => {}),
    async start() {
      if (context.state === 'running') return true;
      await Promise.race([context.resume().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 2000))]);
      return context.state === 'running';
    }
  };
}
