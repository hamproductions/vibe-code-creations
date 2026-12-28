import { useEffect, useState } from 'react';
import { titleCase } from '../data/romaji';
import type { MixRhythm, RhythmRow, RhythmWord } from '../data/rhythm';
import { applyOshiName } from '../utils/practiceLogic';
import type { MixItem, ScriptMode } from '../types';

export interface Label {
  main: string;
  sub?: string;
}

const PROBE = 100;
/** The same families as --font-jp and --font-sans. Safari runs this before the stylesheet is there to be asked. */
const FACES = {
  main: `900 ${PROBE}px "Noto Sans JP", "Hiragino Sans", "Yu Gothic", system-ui, sans-serif`,
  sub: `500 ${PROBE}px "Plus Jakarta Sans", "Noto Sans JP", system-ui, sans-serif`,
};
const pen = document.createElement('canvas').getContext('2d');
const known = new Map<string, number>();
const waiting = new Set<string>();
const readers = new Set<() => void>();

const forget = () => {
  known.clear();
  readers.forEach((read) => read());
};
window.addEventListener('load', forget);
document.fonts.addEventListener('loadingdone', forget);

/** Kana and kanji are one em wide, letters about two thirds. */
const roughly = (text: string) =>
  [...text].reduce((sum, char) => sum + (/[\u0000-\u024f]/.test(char) ? 0.66 : 1), 0);

/** How wide a text is in its own face, as a share of the type size. Until that face has arrived, a safe guess. */
export function widthInEm(text: string, face: keyof typeof FACES): number {
  if (!pen || !text) return roughly(text);
  const key = `${face} ${text}`;
  const measured = known.get(key);
  if (measured !== undefined) return measured;
  const font = FACES[face];
  if (!document.fonts.check(font, text)) {
    if (!waiting.has(key)) {
      waiting.add(key);
      void document.fonts.load(font, text).then(forget, () => {});
    }
    return roughly(text);
  }
  pen.font = font;
  const width = pen.measureText(text).width / PROBE;
  known.set(key, width);
  return width;
}

/** Draws again when a font arrives, because every width changes with it. */
export function useFonts(): void {
  const [, setArrived] = useState(0);
  useEffect(() => {
    const read = () => setArrived((n) => n + 1);
    readers.add(read);
    return () => void readers.delete(read);
  }, []);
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
