interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  loadVideoById: (video: { videoId: string; startSeconds: number }) => void;
  destroy: () => void;
}

interface YTOptions {
  videoId: string;
  width: string;
  height: string;
  playerVars: Record<string, string | number>;
  events: {
    onReady: () => void;
    onStateChange: (e: { data: number }) => void;
    onError: (e: { data: number }) => void;
  };
}

declare global {
  interface Window {
    YT?: { Player: new (host: HTMLElement, options: YTOptions) => YTPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const PLAYING = 1;
const CUT_OFF = 5;
const MAX_GUESS_SEC = 0.3;

let api: Promise<NonNullable<Window['YT']>> | null = null;

function loadApi(): Promise<NonNullable<Window['YT']>> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  api ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => window.YT && resolve(window.YT);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      api = null;
      script.remove();
      reject(new Error('YouTube did not load'));
    };
    document.head.appendChild(script);
  });
  return api;
}

export interface ClipHandlers {
  onPlaying: (playing: boolean) => void;
  onError: () => void;
}

export interface Clip {
  play: () => void;
  pause: () => void;
  replay: () => void;
  time: () => number;
  destroy: () => void;
}

/** Plays one stretch of a YouTube video and stops at its end. */
export async function openClip(
  host: HTMLElement,
  { video, start, end }: { video: string; start: number; end: number },
  { onPlaying, onError }: ClipHandlers
): Promise<Clip> {
  const YT = await loadApi();
  const slot = document.createElement('div');
  host.replaceChildren(slot);

  let playing = false;
  let revived = false;
  let closed = false;
  let raw = start;
  let rawAt = performance.now();

  const time = () => {
    const seen = player.getCurrentTime?.() ?? start;
    const now = performance.now();
    if (seen !== raw) {
      raw = seen;
      rawAt = now;
    }
    return playing ? raw + Math.min((now - rawAt) / 1000, MAX_GUESS_SEC) : raw;
  };

  const player = new YT.Player(slot, {
    videoId: video,
    width: '100%',
    height: '100%',
    playerVars: {
      playsinline: 1,
      rel: 0,
      autoplay: 1,
      start: Math.floor(start),
      origin: window.location.origin,
    },
    events: {
      onReady: () => {
        if (closed) return;
        player.seekTo(start, true);
        player.playVideo();
      },
      onStateChange: ({ data }) => {
        if (closed) return;
        playing = data === PLAYING;
        rawAt = performance.now();
        onPlaying(playing);
      },
      onError: ({ data }) => {
        if (closed) return;
        if (data === CUT_OFF && !revived) {
          revived = true;
          player.loadVideoById({ videoId: video, startSeconds: start });
          return;
        }
        playing = false;
        onPlaying(false);
        onError();
      },
    },
  });

  const watch = window.setInterval(() => {
    if (playing && time() >= end) player.pauseVideo();
  }, 50);

  return {
    play: () => player.playVideo(),
    pause: () => player.pauseVideo(),
    replay: () => {
      player.seekTo(start, true);
      player.playVideo();
    },
    time,
    destroy: () => {
      closed = true;
      window.clearInterval(watch);
      player.destroy?.();
      host.replaceChildren();
    },
  };
}
