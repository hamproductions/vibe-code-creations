import { CLAP_TOKEN, rowsOf } from '../data/parse';
import type { FadeLevel, MixItem, ScriptMode } from '../types';

export function hasOshiSlot(mix: MixItem): boolean {
  const all = [...mix.sequence, ...mix.reading, ...mix.extension, ...mix.extReading];
  return all.some((t) => t.includes('○○') || t.includes('[Name]'));
}

export function applyOshiName(text: string, oshiName: string): string {
  const clean = oshiName.trim();
  if (!clean) return text.replace(/\[Name\]/g, '○○');
  return text.replace(/○○/g, clean).replace(/\[Name\]/g, clean);
}

/**
 * Mask a chant token for Memory Fade practice:
 * - 'read': full text
 * - 'hints': keep first char of each word, mask the rest with subtle dots
 * - 'blind': empty masked placeholder (claps stay recognizable)
 * Note: 'gaps' mode uses 'blind' selectively for gap indices and 'read' for visible indices.
 */
export function maskToken(text: string, fade: FadeLevel): string {
  if (fade === 'read' || fade === 'gaps') return text;
  if (text.trim() === CLAP_TOKEN) return CLAP_TOKEN;

  if (fade === 'blind') {
    return '•••';
  }

  // 'hints' mode: preserve first grapheme of each space-separated word
  return text
    .split(/\s+/)
    .map((word) => {
      if (word === CLAP_TOKEN) return CLAP_TOKEN;
      const chars = [...word];
      if (chars.length <= 1) return chars[0] || '';
      const dots = '·'.repeat(Math.min(4, Math.max(2, chars.length - 1)));
      return `${chars[0]}${dots}`;
    })
    .join(' ');
}

/**
 * Choose ~50% of non-clap token indices to blank out in "Fill Gaps" mode.
 */
export function buildGapIndices(tokens: string[], seed = 1): Set<number> {
  const eligible: number[] = [];
  tokens.forEach((tok, idx) => {
    if (tok.trim() !== CLAP_TOKEN) eligible.push(idx);
  });
  if (eligible.length === 0) return new Set();

  // Deterministic seeded shuffle (LCG) so reshuffling produces varied gaps
  let state = (seed * 1664525 + 1013904223) >>> 0;
  const nextRand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };

  const copy = [...eligible];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  const targetCount = Math.max(1, Math.ceil(eligible.length * 0.5));
  return new Set(copy.slice(0, targetCount));
}

export function collapseRepeats(tokens: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; ) {
    let run = 1;
    while (tokens[i + run] === tokens[i]) run++;
    if (run >= 3) out.push(`${tokens[i]}×${run}`);
    else out.push(...tokens.slice(i, i + run));
    i += run;
  }
  return out;
}

export function previewLines(mix: MixItem, oshiName: string): { jp: string; ro: string } {
  const take = mix.tokenization === 'phrases' ? 2 : 5;
  const line = (tokens: string[], separator: string) => {
    const collapsed = collapseRepeats(tokens).map((t) => applyOshiName(t, oshiName));
    return collapsed.slice(0, take).join(separator) + (collapsed.length > take ? '…' : '');
  };
  return { jp: line(mix.sequence, '　'), ro: line(mix.reading, ', ') };
}

export interface OrderChoice {
  tokenIndex: number;
  jp: string;
  ro: string;
}

/**
 * Build a sliding shuffled window of upcoming chant tokens for Order Builder.
 * Always contains the exact next required token plus up to `windowSize - 1` distinct upcoming
 * tokens (so even long 25-token MIXes stay fast, clean, and keyboard 1-6 friendly).
 */
export function buildOrderWindow(
  tokensJp: string[],
  tokensRo: string[],
  completedCount: number,
  windowSize = 6,
  rng: () => number = Math.random
): OrderChoice[] {
  if (completedCount >= tokensJp.length) return [];

  const choices: OrderChoice[] = [];
  const seen = new Set<string>();
  for (let i = completedCount; i < tokensJp.length && choices.length < windowSize; i++) {
    if (seen.has(tokensJp[i])) continue;
    seen.add(tokensJp[i]);
    choices.push({
      tokenIndex: i,
      jp: tokensJp[i],
      ro: tokensRo[i] || tokensJp[i],
    });
  }

  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return choices;
}

export interface PhraseChunk {
  id: string;
  jp: string;
  ro: string;
}

const LONG_ROW = 6;
const LONG_ROW_PART = 4;

function splitEvery<T>(items: T[], size: number): T[][] {
  const parts: T[][] = [];
  for (let i = 0; i < items.length; i += size) parts.push(items.slice(i, i + size));
  return parts;
}

export function extractPhraseChunks(mix: MixItem, includeExt = false): PhraseChunk[] {
  const parts: [string[], string[], number[]][] = [[mix.sequence, mix.reading, mix.layout]];
  if (includeExt && mix.extension.length > 0) {
    parts.push([mix.extension, mix.extReading, mix.extLayout]);
  }
  const rows = parts.flatMap(([tokens, readings, layout]) =>
    rowsOf(tokens.length, layout)
      .flat()
      .map((row) => {
        const jp = collapseRepeats(row.map((i) => tokens[i]));
        const ro = collapseRepeats(row.map((i) => readings[i] || tokens[i]));
        return jp.map((word, i) => ({ jp: word, ro: ro[i] ?? word }));
      })
  );
  const size = rows.length === 1 && rows[0].length <= LONG_ROW ? 1 : LONG_ROW_PART;
  const phrases = rows.flatMap((row) =>
    size === 1 || row.length > LONG_ROW ? splitEvery(row, size) : [row]
  );
  return phrases.map((phrase, i) => ({
    id: `${mix.slug}:r${i}`,
    jp: phrase.map((w) => w.jp).join('・'),
    ro: phrase.map((w) => w.ro).join(' · '),
  }));
}

export type QuizQuestionKind = 'next-phrase' | 'which-mix' | 'mix-opener';

export interface QuizOption {
  id: string;
  jp: string;
  ro: string;
}

export interface QuizQuestion {
  id: string;
  mixSlug: string;
  mixName: string;
  mixJp: string;
  kind: QuizQuestionKind;
  promptJp: string;
  promptRo: string;
  answer: QuizOption;
  options: QuizOption[];
}

const compactRo = (ro: string) => ro.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generate a balanced Quick Quiz round across ANY selected subset of MIXes (1 to 135).
 * - If subset has 1 MIX: focuses on next-phrase chain recall for that MIX.
 * - If subset has 2+ MIXes: blends next-phrase recall, MIX name recognition, and opening-phrase recall.
 */
export function buildQuizQuestions(
  subset: MixItem[],
  catalog: MixItem[],
  maxQuestions = 10,
  rng: () => number = Math.random,
  includeExt = false
): QuizQuestion[] {
  const validSubset = subset.filter((m) => m.sequence.length >= 2);
  if (validSubset.length === 0) return [];

  const allQuestions: QuizQuestion[] = [];

  // Pool of chunks from subset + related catalog items for strong distractors
  const subsetChunks: PhraseChunk[] = validSubset.flatMap((m) => extractPhraseChunks(m, includeExt));
  const fallbackPool: PhraseChunk[] = [...subsetChunks];
  for (const m of catalog) {
    if (fallbackPool.length >= 48) break;
    if (!validSubset.some((s) => s.id === m.id)) {
      for (const c of extractPhraseChunks(m).slice(0, 2)) {
        if (!fallbackPool.some((x) => x.jp === c.jp)) fallbackPool.push(c);
      }
    }
  }

  // 1. Next-phrase chain questions from each MIX in subset
  for (const mix of validSubset) {
    const chunks = extractPhraseChunks(mix, includeExt);
    if (chunks.length < 2) continue;
    const localPool = [...chunks, ...fallbackPool];
    const perMixLimit = validSubset.length === 1 ? Math.min(chunks.length, 10) : Math.min(chunks.length, 3);
    const stepIndices =
      validSubset.length === 1
        ? Array.from({ length: perMixLimit }, (_, i) => i)
        : shuffleWithRng(
            Array.from({ length: chunks.length }, (_, i) => i),
            rng
          ).slice(0, perMixLimit);

    const promptOf = (i: number) =>
      i === 0 ? mix.initiatorJp || mix.jp || mix.name : chunks[i - 1].jp;

    for (const i of stepIndices) {
      const answerChunk = chunks[i];
      const promptJp = promptOf(i);
      const promptRo = i === 0 ? mix.initiator || mix.name : chunks[i - 1].ro;
      const followers = chunks.filter((_, j) => promptOf(j) === promptJp);
      const seenJp = new Set([promptJp, ...followers.map((c) => c.jp)]);
      const seenRo = new Set([promptRo, ...followers.map((c) => c.ro)].map(compactRo));
      const distractors: QuizOption[] = [];
      for (const cand of shuffleWithRng(localPool, rng)) {
        if (seenJp.has(cand.jp) || seenRo.has(compactRo(cand.ro))) continue;
        seenJp.add(cand.jp);
        seenRo.add(compactRo(cand.ro));
        distractors.push({ id: cand.id, jp: cand.jp, ro: cand.ro });
        if (distractors.length === 3) break;
      }
      if (distractors.length < 3) continue;

      const answer: QuizOption = { id: answerChunk.id, jp: answerChunk.jp, ro: answerChunk.ro };

      allQuestions.push({
        id: `${mix.slug}:next:${i}`,
        mixSlug: mix.slug,
        mixName: mix.name,
        mixJp: mix.jp || mix.name,
        kind: 'next-phrase',
        promptJp,
        promptRo,
        answer,
        options: shuffleWithRng([answer, ...distractors], rng),
      });
    }
  }

  // 2. When subset has 2+ MIXes, add MIX recognition ("Which MIX?") & Opener recall ("How does X start?")
  if (validSubset.length >= 2) {
    const namePool = [
      ...validSubset,
      ...catalog.filter((m) => !validSubset.some((s) => s.id === m.id) && m.tier <= 2),
    ];

    for (const mix of validSubset) {
      const chunks = extractPhraseChunks(mix);
      if (chunks.length === 0) continue;
      const opener = chunks[0];

      // Which MIX is this?
      const nameDistractors: QuizOption[] = [];
      const seenNames = new Set<string>([mix.name]);
      for (const cand of shuffleWithRng(namePool, rng)) {
        if (seenNames.has(cand.name)) continue;
        if (extractPhraseChunks(cand)[0]?.jp === opener.jp) continue;
        seenNames.add(cand.name);
        nameDistractors.push({
          id: cand.slug,
          jp: cand.jp || cand.name,
          ro: cand.name,
        });
        if (nameDistractors.length === 3) break;
      }
      if (nameDistractors.length === 3) {
        const answer: QuizOption = { id: mix.slug, jp: mix.jp || mix.name, ro: mix.name };
        allQuestions.push({
          id: `${mix.slug}:which`,
          mixSlug: mix.slug,
          mixName: mix.name,
          mixJp: mix.jp || mix.name,
          kind: 'which-mix',
          promptJp: opener.jp,
          promptRo: opener.ro,
          answer,
          options: shuffleWithRng([answer, ...nameDistractors], rng),
        });
      }

      // How does this MIX start?
      const openerDistractors: QuizOption[] = [];
      const seenOpeners = new Set<string>([opener.jp]);
      for (const cand of shuffleWithRng(namePool, rng)) {
        const candChunks = extractPhraseChunks(cand);
        if (!candChunks[0] || seenOpeners.has(candChunks[0].jp)) continue;
        seenOpeners.add(candChunks[0].jp);
        openerDistractors.push({
          id: candChunks[0].id,
          jp: candChunks[0].jp,
          ro: candChunks[0].ro,
        });
        if (openerDistractors.length === 3) break;
      }
      if (openerDistractors.length === 3) {
        const answer: QuizOption = { id: opener.id, jp: opener.jp, ro: opener.ro };
        allQuestions.push({
          id: `${mix.slug}:opener`,
          mixSlug: mix.slug,
          mixName: mix.name,
          mixJp: mix.jp || mix.name,
          kind: 'mix-opener',
          promptJp: mix.jp || mix.name,
          promptRo: mix.name,
          answer,
          options: shuffleWithRng([answer, ...openerDistractors], rng),
        });
      }
    }
  }

  // Keep sequential order for single-MIX drill; shuffle for multi-MIX subset quiz
  if (validSubset.length === 1) {
    return allQuestions.slice(0, maxQuestions);
  }
  return shuffleWithRng(allQuestions, rng).slice(0, maxQuestions);
}

export function formatChantPlainText(
  mix: MixItem,
  scriptMode: ScriptMode,
  oshiName: string,
  includeExt = true
): string {
  const lines: string[] = [];
  lines.push(`${mix.name}${mix.jp ? ` / ${mix.jp}` : ''}`);
  if (mix.initiatorJp || mix.initiator) {
    const init =
      scriptMode === 'jp'
        ? mix.initiatorJp || mix.initiator
        : scriptMode === 'romaji'
          ? mix.initiator || mix.initiatorJp
          : `${mix.initiatorJp} (${mix.initiator})`;
    lines.push(`【発動】${init}`);
  }
  lines.push('');

  const renderStanzas = (toks: string[], ros: string[], layout: number[]) => {
    const stanzas = rowsOf(toks.length, layout);
    return stanzas
      .map((stanza) =>
        stanza
          .map((row) => {
            const jpLine = row.map((i) => applyOshiName(toks[i], oshiName)).join(' ');
            const roLine = row.map((i) => applyOshiName(ros[i] || toks[i], oshiName)).join(' ');
            if (scriptMode === 'jp') return jpLine;
            if (scriptMode === 'romaji') return roLine;
            return `${jpLine}  (${roLine})`;
          })
          .join('\n')
      )
      .join('\n\n');
  };

  lines.push(renderStanzas(mix.sequence, mix.reading, mix.layout));
  if (includeExt && mix.extension.length > 0) {
    lines.push('');
    lines.push('【延長】');
    lines.push(renderStanzas(mix.extension, mix.extReading, mix.extLayout));
  }

  return lines.join('\n');
}
