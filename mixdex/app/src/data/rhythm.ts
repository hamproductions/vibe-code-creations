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
  /** Set when the ending is called in this recording too. */
  endingEnd?: number;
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
  /** The optional words after the MIX (延長). */
  ending?: {
    beats: number;
    words: RhythmWord[];
    claps: number[];
    takes: number;
    takenFrom?: string;
  };
  /** No clear recording: every line is where the page in `written` has it, and the words in it run like in the measured MIX named here. */
  takenFrom?: string;
  written?: string;
}

export interface RhythmRow {
  start: number;
  end: number;
  /** The row takes over from the one before this many beats ahead of its first beat. */
  head: number;
  words: RhythmWord[];
  claps: number[];
  /** Set on the first row of the starter call and of the ending. */
  part?: 'starter' | 'ending';
}

/** A word this far ahead of a row still belongs to it, unless its own line ends there. */
const PICKUP = 0.55;
const ON_TIME = 0.2;
const ROW_BEATS = 8;
const DENSE_ROW_BEATS = 4;
const LONG_WORD_ROW_BEATS = 2;
/** The smallest type sizes of a row, and its width on a phone. */
const KANA_PX = 13;
const LETTER_PX = 5.6;
const PHONE_PX = 335;
/** Two words closer than this many beats need the wider spacing. */
const DENSE_GAP = 0.9;
/** Raise this with every new set of voice files, or browsers play the old ones for a while. */
const VOICE_VERSION = 5;

export const RHYTHMS = measured as unknown as Record<string, MixRhythm>;

const extended = new Map<string, MixRhythm>();

function withEnding(slug: string): MixRhythm | undefined {
  const rhythm = RHYTHMS[slug];
  if (!rhythm?.ending) return rhythm;
  const known = extended.get(slug);
  if (known) return known;
  const { beats, words, claps } = rhythm.ending;
  const whole = {
    ...rhythm,
    beats,
    words: [...rhythm.words, ...words],
    claps: [...rhythm.claps, ...claps],
    clips: [...rhythm.clips]
      .sort((a, b) => Number(!!b.endingEnd) - Number(!!a.endingEnd))
      .map((clip) => ({ ...clip, end: clip.endingEnd ?? clip.end })),
  };
  extended.set(slug, whole);
  return whole;
}

/** The longer versions of the basic MIXes are the MIX itself with its ending. */
export function rhythmOf(mix: MixItem, includeEnding = false): MixRhythm | undefined {
  if (mix.baseSlug) return RHYTHMS[mix.baseSlug]?.ending && withEnding(mix.baseSlug);
  return includeEnding ? withEnding(mix.slug) : RHYTHMS[mix.slug];
}

/** Where the ending begins when this rhythm leaves it out. The voice file always has it. */
export function endingStart({ words, ending }: MixRhythm): number | undefined {
  const first = ending?.words[0];
  return first && !words.includes(first) ? first.at[0] : undefined;
}

export function voiceFile(mix: MixItem, speed: string): string {
  return `./voices/${mix.baseSlug ?? mix.slug}-${speed}.m4a?v=${VOICE_VERSION}`;
}

/** Rows get shorter until every word fits before the next one on a phone, in kana and in letters. */
function rowBeats(mix: MixItem, words: RhythmWord[]): number {
  const gaps = words.slice(1).map((word, i) => word.at[0] - words[i].at[0]);
  const usual = Math.min(...gaps) < DENSE_GAP ? DENSE_ROW_BEATS : ROW_BEATS;
  const perToken = new Map<number, number>();
  for (const { token } of words) perToken.set(token, (perToken.get(token) ?? 0) + 1);
  const sequence = [...mix.sequence, ...mix.extension];
  const readings = [...mix.reading, ...mix.extReading];
  const widths = words.map(({ token, text, ro }) => {
    const whole = token >= 0 && perToken.get(token) === 1;
    const kana = (whole && sequence[token]) || text;
    const letters = (whole && readings[token]) || ro;
    return Math.max(kana.length * KANA_PX, letters.length * LETTER_PX);
  });
  const fits = (size: number) =>
    gaps.every((gap, i) => widths[i] <= (gap * PHONE_PX) / size || gap >= size);
  return (
    [usual, DENSE_ROW_BEATS, LONG_WORD_ROW_BEATS].find((size) => size <= usual && fits(size)) ??
    LONG_WORD_ROW_BEATS
  );
}

export function rhythmRows(mix: MixItem, rhythm: MixRhythm): RhythmRow[] {
  const layout = [...mix.layout, ...mix.extLayout].filter((n) => n > 0);
  const endingFrom = RHYTHMS[mix.baseSlug ?? mix.slug]?.ending?.words[0].token;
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
  const opening = Math.min(0, ...rhythm.claps);
  const starts = filled.map((words, i) => {
    if (i === 0 && opening < 0) return Math.floor(Math.min(opening, words[0].at[0]) / 4) * 4;
    const first = words[0].at[0] + PICKUP;
    const bar = Math.floor(first / 4) * 4;
    const before = i > 0 ? filled[i - 1].at(-1)!.at.at(-1)! : -Infinity;
    return bar > before ? bar : Math.floor(first);
  });
  const size = rowBeats(mix, rhythm.words);
  const last = Math.max(rhythm.beats, Math.ceil(filled.at(-1)!.at(-1)!.end - PICKUP));
  const ends = [...starts.slice(1), last];
  const isExtra = ([{ token }]: RhythmWord[]) =>
    token < 0 || (endingFrom !== undefined && token >= endingFrom);
  const longest = Math.max(...filled.map((words, i) => (isExtra(words) ? 0 : ends[i] - starts[i])));
  const rows = filled.flatMap((words, i) => {
    const width = isExtra(words) && longest <= DENSE_ROW_BEATS ? DENSE_ROW_BEATS : size;
    const rows = splitRow(words, starts[i], ends[i], rhythm.claps, width);
    if (words[0].token < 0) rows[0].part = 'starter';
    else if (words[0].token === endingFrom) rows[0].part = 'ending';
    while (isExtra(words) && rows.at(-1)!.words.length === 0) rows.pop();
    return rows;
  });
  return withoutScraps(rows);
}

/** A line whose last sound reaches into the next bar leaves a row of a beat or two with nothing in it. The next row takes it. */
function withoutScraps(rows: RhythmRow[]): RhythmRow[] {
  return rows.flatMap((row, i) => {
    const before = rows[i - 1];
    const isScrap = (one?: RhythmRow) =>
      one && !one.part && one.words.length + one.claps.length === 0 && one.end - one.start < DENSE_ROW_BEATS;
    if (isScrap(row) && rows[i + 1] && !rows[i + 1].part) return [];
    return isScrap(before) && !row.part ? [{ ...row, start: before.start }] : [row];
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
