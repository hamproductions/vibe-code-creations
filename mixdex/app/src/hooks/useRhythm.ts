import { useCallback, useEffect, useRef, useState } from 'react';
import type { MixRhythm, RhythmClip } from '../data/rhythm';
import { audioEngine } from '../utils/audioEngine';
import { RhythmPlayer, type PlayRange } from '../utils/rhythmPlayer';
import type { Clip } from '../utils/youtubeClip';

export type RhythmSource = 'clicks' | 'video';

const voices = new Map<string, Promise<AudioBuffer | null>>();

/** Without its voice file the rhythm still plays, as clicks. */
function loadVoice(url: string): Promise<AudioBuffer | null> {
  const known = voices.get(url);
  if (known) return known;
  const loading = audioEngine.loadClip(url).catch(() => null);
  voices.set(url, loading);
  void loading.then((clip) => clip || voices.delete(url));
  return loading;
}

/** One clock for the words: the click track or the video, whichever is playing. */
export function useRhythm(
  rhythm: MixRhythm | undefined,
  range: PlayRange,
  rate: number,
  voiceUrl: string | undefined
) {
  const player = useRef<RhythmPlayer>(null);
  player.current ??= new RhythmPlayer();
  const clipRef = useRef<{ clip: Clip; source: RhythmClip } | null>(null);
  const [source, setSource] = useState<RhythmSource | null>(null);
  const sourceRef = useRef(source);
  sourceRef.current = source;

  const request = useRef(0);
  const stop = useCallback(() => {
    request.current += 1;
    player.current?.stop();
    clipRef.current?.clip.pause();
    setSource(null);
  }, []);

  const { start, end, head, tail, silentFrom, loop } = range;
  const play = useCallback(async () => {
    if (!rhythm) return;
    const mine = ++request.current;
    clipRef.current?.clip.pause();
    player.current?.stop();
    audioEngine.unlock();
    setSource('clicks');
    const voice = voiceUrl ? await loadVoice(voiceUrl) : null;
    if (mine !== request.current) return;
    const range = { start, end, head, tail, silentFrom, loop };
    const started = player.current?.play(rhythm, range, rate, voice, () => setSource(null));
    if (!started) setSource(null);
  }, [rhythm, start, end, head, tail, silentFrom, loop, rate, voiceUrl]);

  const onVideo = useCallback((playing: boolean) => {
    if (playing) {
      request.current += 1;
      player.current?.stop();
    }
    setSource((now) => (playing ? 'video' : now === 'video' ? null : now));
  }, []);

  const beat = useCallback((): number | null => {
    if (sourceRef.current === 'clicks') return player.current?.running ? player.current.beat() : null;
    const open = clipRef.current;
    if (sourceRef.current !== 'video' || !open) return null;
    return ((open.clip.time() - open.source.beatZero) * open.source.bpm) / 60;
  }, []);

  useEffect(() => {
    if (sourceRef.current === 'clicks') void play();
  }, [play]);

  useEffect(() => stop, [rhythm, stop]);

  return { source, play, stop, beat, clipRef, onVideo };
}

/** The token being called right now, updated once per word. */
export function useCalledToken(
  rhythm: MixRhythm | undefined,
  playing: boolean,
  beat: () => number | null
): number | undefined {
  const [token, setToken] = useState<number>();
  useEffect(() => {
    if (!rhythm || !playing) {
      setToken(undefined);
      return;
    }
    let frame = 0;
    const read = () => {
      frame = requestAnimationFrame(read);
      const now = beat();
      if (now === null) return;
      const called = rhythm.words.filter((word) => word.at[0] <= now).at(-1);
      setToken(called && called.token >= 0 ? called.token : undefined);
    };
    frame = requestAnimationFrame(read);
    return () => cancelAnimationFrame(frame);
  }, [rhythm, playing, beat]);
  return token;
}
