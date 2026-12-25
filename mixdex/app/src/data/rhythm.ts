import type { MixItem } from '../types';
import measured from './rhythm.json';

/** One spoken word, or part of the starter call when `token` is -1. `at` holds the beat of every hit, counted from the first beat of the MIX. */
export interface RhythmWord {
  token: number;
  text: string;
  ro: string;
  at: number[];
  end: number;
}

export interface RhythmClip {
  video: string;
  title: string;
  channel: string;
  kind: 'live' | 'guide';
  start: number;
  end: number;
  beatZero: number;
  bpm: number;
}

export interface MixRhythm {
  beats: number;
  bpm: number;
  bpmRange: [number, number];
  takes: number;
  /** The voice files start this many beats before the first bar. */
  lead: number;
  words: RhythmWord[];
  claps: number[];
  clips: RhythmClip[];
  /** From this beat on no recording was found, and the measured spacing is repeated. */
  measuredTo?: number;
}

export interface RhythmRow {
  start: number;
  end: number;
  /** The row takes over from the one before this many beats ahead of its first beat. */
  head: number;
  words: RhythmWord[];
  claps: number[];
}

/** A word this far ahead of a row still belongs to it, unless its own line ends there. */
const PICKUP = 0.55;
const ON_TIME = 0.2;
const ROW_BEATS = 8;
const DENSE_ROW_BEATS = 4;
/** Two words closer than this many beats need the wider spacing. */
const DENSE_GAP = 0.9;

export const RHYTHMS = measured as unknown as Record<string, MixRhythm>;

export function rhythmOf(mix: MixItem): MixRhythm | undefined {
  return RHYTHMS[mix.slug];
}

export function rhythmRows(mix: MixItem, rhythm: MixRhythm): RhythmRow[] {
  const layout = [...mix.layout, ...mix.extLayout].filter((n) => n > 0);
  const lastToken: number[] = [];
  layout.reduce((sum, n) => {
    lastToken.push(sum + n - 1);
    return sum + n;
  }, 0);

  const groups: RhythmWord[][] = [];
  for (const word of rhythm.words) {
    const row = word.token < 0 ? 0 : lastToken.findIndex((last) => word.token <= last) + 1;
    (groups[row] ??= []).push(word);
  }
  const filled = groups.filter((words) => words?.length);
  const starts = filled.map((words, i) => {
    const first = words[0].at[0] + PICKUP;
    const bar = Math.floor(first / 4) * 4;
    const before = i > 0 ? filled[i - 1].at(-1)!.at.at(-1)! : -Infinity;
    return bar > before ? bar : Math.floor(first);
  });
  const gaps = rhythm.words.slice(1).map((word, i) => word.at[0] - rhythm.words[i].at[0]);
  const size = Math.min(...gaps) < DENSE_GAP ? DENSE_ROW_BEATS : ROW_BEATS;
  return filled.flatMap((words, i) => {
    const last = Math.max(rhythm.beats, Math.ceil(words[words.length - 1].end - PICKUP));
    return splitRow(words, starts[i], starts[i + 1] ?? last, rhythm.claps, size);
  });
}

function splitRow(
  words: RhythmWord[],
  start: number,
  end: number,
  claps: number[],
  size: number
): RhythmRow[] {
  const rows: RhythmRow[] = [];
  for (let from = start; from < end; from += size) {
    const to = Math.min(end, from + size);
    const first = from === start ? -Infinity : from - PICKUP;
    const last = to === end ? Infinity : to - PICKUP;
    const inside = words.filter(({ at }) => at[0] >= first && at[0] < last);
    rows.push({
      start: from,
      end: to,
      head: inside.length > 0 && inside[0].at[0] < from ? PICKUP : ON_TIME,
      words: inside,
      claps: claps.filter((beat) => beat >= from && beat < to),
    });
  }
  return rows;
}
