import type { MixRhythm } from '../data/rhythm';
import { audioEngine } from './audioEngine';

const LOOKAHEAD_SEC = 0.16;
const TICK_MS = 30;
const LEAD_SEC = 0.12;
const COUNT_IN = 4;
const BEFORE_NEXT_WORD_SEC = 0.12;

interface Cue {
  beat: number;
  kind: 'down' | 'beat' | 'word' | 'clap';
}

export interface PlayRange {
  start: number;
  end: number;
  /** Words this many beats ahead of the start are played, the same ahead of the end are left to the next line. */
  head: number;
  tail: number;
  /** The voice says nothing from this beat on: an ending that is switched off starts there. */
  silentFrom?: number;
  loop: boolean;
}

/** Plays the beat, the words and the claps of a MIX on the audio clock. */
export class RhythmPlayer {
  private timer: number | undefined;
  private startedAt = 0;
  private spb = 0.5;
  private range: PlayRange = { start: 0, end: 0, head: 0, tail: 0, loop: false };
  private cues: Cue[] = [];
  private lap = 0;
  private nextCue = 0;
  private voice: AudioBuffer | null = null;
  private voicedLaps = 0;
  private voiceLead = 1;
  private onEnd: () => void = () => {};

  play(
    rhythm: MixRhythm,
    range: PlayRange,
    rate: number,
    voice: AudioBuffer | null,
    onEnd: () => void
  ): boolean {
    this.stop();
    const now = audioEngine.now();
    if (now === null) return false;
    this.range = range;
    this.onEnd = onEnd;
    this.spb = 60 / (rhythm.bpm * rate);
    this.voice = voice;
    this.voicedLaps = 0;
    this.voiceLead = rhythm.lead;
    this.cues = cuesIn(rhythm, range).filter((cue) => !voice || cue.kind !== 'word');
    this.lap = 0;
    this.nextCue = 0;
    this.startedAt = now + LEAD_SEC + COUNT_IN * this.spb;
    for (let i = 0; i < COUNT_IN; i++) {
      audioEngine.cueAt(i === 0 ? 'countFirst' : 'count', this.startedAt - (COUNT_IN - i) * this.spb);
    }
    this.timer = window.setInterval(this.schedule, TICK_MS);
    this.schedule();
    return true;
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.timer = undefined;
    audioEngine.cancelCues();
  }

  get running(): boolean {
    return this.timer !== undefined;
  }

  /** Beat being heard now; below the range start while counting in. */
  beat(): number {
    const elapsed = ((audioEngine.now() ?? 0) - audioEngine.latency() - this.startedAt) / this.spb;
    const length = this.range.end - this.range.start;
    if (elapsed < 0 || !this.range.loop) return this.range.start + elapsed;
    return this.range.start + (elapsed % length);
  }

  private schedule = (): void => {
    const now = audioEngine.now() ?? 0;
    const length = this.range.end - this.range.start;
    this.scheduleVoice(now, length);
    for (;;) {
      if (this.nextCue >= this.cues.length) {
        if (!this.range.loop) break;
        this.nextCue = 0;
        this.lap += 1;
      }
      const cue = this.cues[this.nextCue];
      const time = this.startedAt + (cue.beat - this.range.start + this.lap * length) * this.spb;
      if (time > now + LOOKAHEAD_SEC) return;
      if (time > now - LOOKAHEAD_SEC) audioEngine.cueAt(cue.kind, time);
      this.nextCue += 1;
    }
    if (now > this.startedAt + length * this.spb + 0.1) {
      this.stop();
      this.onEnd();
    }
  };

  private scheduleVoice(now: number, length: number): void {
    if (!this.voice || (this.voicedLaps > 0 && !this.range.loop)) return;
    const { start, head, tail, loop, silentFrom = Infinity } = this.range;
    const time = this.startedAt + (this.voicedLaps * length - head) * this.spb;
    if (time > now + LOOKAHEAD_SEC + head * this.spb) return;
    const offset = (start + this.voiceLead - head) * this.spb;
    const room = (silentFrom - start + head) * this.spb - BEFORE_NEXT_WORD_SEC;
    const seconds = Math.min((length + head - tail) * this.spb + (loop ? 0 : 0.6), room);
    audioEngine.clipAt(this.voice, Math.max(time, now), offset, seconds);
    this.voicedLaps += 1;
  }
}

export function cuesIn(rhythm: MixRhythm, { start, end, head, tail }: PlayRange): Cue[] {
  const cues: Cue[] = [];
  for (let beat = Math.ceil(start); beat < end; beat++) {
    cues.push({ beat, kind: beat % 4 === 0 ? 'down' : 'beat' });
  }
  const inside = (beat: number) => beat >= start - head && beat < end - tail;
  const words = rhythm.words.flatMap((word) => word.at).filter(inside);
  cues.push(...words.map((beat): Cue => ({ beat, kind: 'word' })));
  cues.push(...rhythm.claps.filter(inside).map((beat): Cue => ({ beat, kind: 'clap' })));
  return cues.sort((a, b) => a.beat - b.beat);
}
