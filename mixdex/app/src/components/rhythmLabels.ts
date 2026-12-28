import { useEffect, useState } from 'react';
import { titleCase } from '../data/romaji';
import type { MixRhythm, RhythmRow, RhythmWord } from '../data/rhythm';
import { applyOshiName } from '../utils/practiceLogic';
import type { MixItem, ScriptMode } from '../types';

export interface Label {
  main: string;
  sub?: string;
}

const FACES = { main: ['900', '--font-jp'], sub: ['500', '--font-sans'] } as const;
const PROBE = 100;
const pen = document.createElement('canvas').getContext('2d');
const known = new Map<string, number>();

/** How wide a text is in its own face, as a share of the type size. */
export function widthInEm(text: string, face: keyof typeof FACES): number {
  const key = `${face} ${text}`;
  let width = known.get(key);
  if (width === undefined) {
    const [weight, family] = FACES[face];
    if (pen) pen.font = `${weight} ${PROBE}px ${getComputedStyle(document.documentElement).getPropertyValue(family)}`;
    width = pen ? pen.measureText(text).width / PROBE : text.length;
    known.set(key, width);
  }
  return width;
}

/** Counts the fonts that arrive, because every width changes with them. */
export function useFonts(): number {
  const [arrived, setArrived] = useState(0);
  useEffect(() => {
    const forget = () => {
      known.clear();
      setArrived((n) => n + 1);
    };
    document.fonts.addEventListener('loadingdone', forget);
    return () => document.fonts.removeEventListener('loadingdone', forget);
  }, []);
  return arrived;
}

function labelOf(word: RhythmWord, mix: MixItem, alone: boolean, script: ScriptMode, oshi: string): Label {
  const tokens = [...mix.sequence, ...mix.extension];
  const readings = [...mix.reading, ...mix.extReading];
  const whole = alone && word.token >= 0;
  const jp = applyOshiName(whole ? tokens[word.token] : word.text, oshi);
  const ro = applyOshiName(whole ? readings[word.token] : titleCase(word.ro), oshi);
  if (script === 'romaji') return { main: ro };
  return script === 'paired' && jp !== ro ? { main: jp, sub: ro } : { main: jp };
}

/** What is written for every word of the rhythm, in the script the reader chose. */
export function labelsOf(mix: MixItem, rhythm: MixRhythm, script: ScriptMode, oshi: string): Map<RhythmWord, Label> {
  const perToken = new Map<number, number>();
  for (const { token } of rhythm.words) perToken.set(token, (perToken.get(token) ?? 0) + 1);
  return new Map(
    rhythm.words.map((word) => [word, labelOf(word, mix, perToken.get(word.token) === 1, script, oshi)])
  );
}

export const spokenLine = (row: RhythmRow, labels: Map<RhythmWord, Label>): string =>
  row.words.map((word) => labels.get(word)!.main).join(' ') || '👏'.repeat(row.claps.length);
