import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, groupFamilies, getFamilyVariants } from '../data/catalog';
import { parseBody, rowsOf } from '../data/parse';
import { endingStart, RHYTHMS, rhythmOf, rhythmRows, voiceFile } from '../data/rhythm';
import { filterFamilyGroups } from './search';
import {
  applyOshiName,
  buildGapIndices,
  buildOrderWindow,
  buildQuizQuestions,
  extractPhraseChunks,
  formatChantPlainText,
  hasOshiSlot,
  maskToken,
} from './practiceLogic';

test('catalog loads every MIX cleanly with valid sequences and readings', () => {
  assert.ok(CATALOG.length >= 180, `Expected at least 180 MIXes, got ${CATALOG.length}`);
  for (const mix of CATALOG) {
    assert.ok(mix.slug.length > 0);
    assert.equal(
      mix.sequence.length,
      mix.reading.length,
      `Reading length mismatch on ${mix.slug}`
    );
    assert.equal(
      mix.extension.length,
      mix.extReading.length,
      `Extension reading mismatch on ${mix.slug}`
    );
  }
  const tier1 = CATALOG.filter((m) => m.tier === 1).map((m) => m.slug);
  assert.deepEqual(tier1, ['standard', 'japanese', 'ainu-zenkyou']);
});

test('parseBody handles initiator, claps, repeats, baisoku, and extensions', () => {
  const parsed = parseBody(`【発動】あー、よっしゃ行くぞ！
タイガー ファイヤー
ワ×3 (クラップ)
[ファイボ ワイパー]`);
  assert.equal(parsed.initiator, 'あー、よっしゃ行くぞ！');
  assert.deepEqual(parsed.sequence, ['タイガー', 'ファイヤー', 'ワ', 'ワ', 'ワ', '👏']);
  assert.deepEqual(parsed.extension, ['ファイボ', 'ワイパー']);
  assert.deepEqual(rowsOf(parsed.sequence.length, parsed.layout), [
    [
      [0, 1],
      [2, 3, 4, 5],
    ],
  ]);
});

test('family grouping consolidates variants cleanly', () => {
  const groups = groupFamilies(CATALOG);
  assert.ok(groups.length < CATALOG.length);
  const stdVariants = getFamilyVariants('standard');
  assert.equal(stdVariants.length, 4);
  assert.equal(stdVariants[0].slug, 'standard');
  assert.equal(stdVariants[1].slug, 'standard-10');
});

test('search matches romaji, katakana, hiragana, kanji, and extracts chant snippets', () => {
  const groups = groupFamilies(CATALOG);
  const hitChape = filterFamilyGroups(groups, 'chape', 'all');
  assert.ok(hitChape.some((h) => h.group.primary.slug === 'ainu-zenkyou'));

  const hitKanji = filterFamilyGroups(groups, '混沌', 'all');
  assert.ok(hitKanji.some((h) => h.group.primary.slug === 'world-chaos'));

  const hitHiragana = filterFamilyGroups(groups, 'たいがー', 'all');
  assert.ok(hitHiragana.some((h) => h.group.primary.slug === 'standard'));
  const stdHit = hitHiragana.find((h) => h.group.primary.slug === 'standard');
  assert.ok(stdHit?.matchedSnippet?.ro.toLowerCase().includes('tiger'));
});

test('memory fade masking and gap indices preserve claps and mask ~50% of tokens', () => {
  assert.equal(maskToken('Tiger', 'read'), 'Tiger');
  assert.equal(maskToken('Tiger', 'hints'), 'T····');
  assert.equal(maskToken('タイガー', 'hints'), 'タ···');
  assert.equal(maskToken('Tiger', 'blind'), '•••');
  assert.equal(maskToken('👏', 'blind'), '👏');

  const gaps = buildGapIndices(['タイガー', 'ファイヤー', 'サイバー', 'ファイバー', '👏', 'ダイバー'], 3);
  assert.equal(gaps.has(4), false, 'Clap token should never be masked as a gap');
  assert.equal(gaps.size, 3);
});

test('oshi name substitution updates ○○ placeholders cleanly', () => {
  const gachikoi = CATALOG.find((m) => m.slug === 'gachikoi')!;
  assert.equal(hasOshiSlot(gachikoi), true);
  assert.equal(applyOshiName('やっぱり○○', 'みゆ'), 'やっぱりみゆ');
  assert.equal(applyOshiName('Yappari ○○', ''), 'Yappari ○○');
});

test('Order Builder window and multi-MIX Quick Quiz produce valid drills for any subset', () => {
  const std = CATALOG.find((m) => m.slug === 'standard')!;
  const jp = CATALOG.find((m) => m.slug === 'japanese')!;
  const ainu = CATALOG.find((m) => m.slug === 'ainu-zenkyou')!;

  // Order Builder sliding window always contains the next required token
  const win = buildOrderWindow(std.sequence, std.reading, 0, 6, () => 0.3);
  assert.equal(win.length, 6);
  assert.ok(win.some((c) => c.tokenIndex === 0 && c.jp === 'タイガー'));

  const tailWin = buildOrderWindow(std.sequence, std.reading, 5, 6, () => 0.5);
  assert.equal(tailWin.length, 2); // remaining tokens 5 & 6
  assert.ok(tailWin.some((c) => c.tokenIndex === 5));

  // Single-MIX quiz produces sequential chain questions
  const singleQ = buildQuizQuestions([std], CATALOG, 10, () => 0.4);
  assert.equal(singleQ.length, 4);
  assert.equal(singleQ[0].kind, 'next-phrase');
  for (const q of singleQ) {
    assert.equal(q.options.length, 4);
    assert.ok(q.options.some((o) => o.jp === q.answer.jp));
  }

  // Multi-MIX subset quiz blends next-phrase, which-mix, and mix-opener across the subset
  const subsetQ = buildQuizQuestions([std, jp, ainu], CATALOG, 12, () => 0.35);
  assert.ok(subsetQ.length >= 6);
  const kinds = new Set(subsetQ.map((q) => q.kind));
  assert.ok(kinds.has('next-phrase'));
  assert.ok(kinds.has('which-mix') || kinds.has('mix-opener'));
  for (const q of subsetQ) {
    assert.ok(['standard', 'japanese', 'ainu-zenkyou'].includes(q.mixSlug));
    assert.equal(q.options.length, 4);
  }

  const chunks = extractPhraseChunks(std);
  assert.equal(chunks.length, 4);

  const plain = formatChantPlainText(std, 'paired', '', true);
  assert.ok(plain.includes('タイガー'));
  assert.ok(plain.includes('Tiger'));
});

test('measured rhythms name real words, run forward in time and cover the whole MIX', () => {
  for (const [slug, rhythm] of Object.entries(RHYTHMS)) {
    const mix = CATALOG.find((m) => m.slug === slug);
    assert.ok(mix, `${slug} is not in the catalog`);
    const beats = rhythm.words.flatMap((word) => word.at);
    assert.deepEqual(beats, [...beats].sort((a, b) => a - b), `${slug} runs backwards`);
    assert.equal(new Set(beats).size, beats.length, `${slug} has two syllables on one beat`);
    const spoken = [...new Set(rhythm.words.map((word) => word.token))].filter((t) => t >= 0);
    const expected = mix.sequence.flatMap((token, i) => (token.trim() === '👏' ? [] : [i]));
    assert.deepEqual(spoken, expected, `${slug} misses a word`);
    const rows = rhythmRows(mix, rhythm);
    rows.forEach((row, i) => i > 0 && assert.equal(row.start, rows[i - 1].end, `${slug} skips time`));
    assert.equal(rows.flatMap((row) => row.words).length, rhythm.words.length);
    if (rhythm.takenFrom) {
      const source = RHYTHMS[rhythm.takenFrom];
      assert.ok(source && !source.takenFrom, `${slug} takes over a rhythm nobody measured`);
      assert.equal(rhythm.takes + rhythm.clips.length, 0, `${slug} claims a recording`);
      assert.match(rhythm.written ?? '', /^https:/, `${slug} has a rhythm nobody recorded or wrote down`);
    } else {
      assert.ok(rhythm.takes >= 1 && rhythm.clips.length >= 1, `${slug} has no recording behind it`);
    }
  }
});

test('a measured ending follows the MIX and only plays when it is switched on', () => {
  for (const mix of CATALOG.filter((m) => RHYTHMS[m.slug]?.ending)) {
    const plain = rhythmOf(mix)!;
    const whole = rhythmOf(mix, true)!;
    assert.equal(rhythmOf(mix, true), whole, `${mix.slug} makes a new rhythm on every render`);
    const beats = whole.words.flatMap((word) => word.at);
    assert.deepEqual(beats, [...beats].sort((a, b) => a - b), `${mix.slug} runs backwards`);
    const tokens = new Set(whole.words.map((word) => word.token).filter((token) => token >= 0));
    const all = [...mix.sequence, ...mix.extension].flatMap((t, i) => (t.trim() === '👏' ? [] : [i]));
    assert.deepEqual([...tokens], all, `${mix.slug} misses a word of its ending`);
    assert.equal(endingStart(whole), undefined);
    assert.ok(endingStart(plain)! > plain.words.at(-1)!.at.at(-1)!, `${mix.slug} ending cuts the MIX`);
    const rows = rhythmRows(mix, whole);
    assert.equal(rows.filter((row) => row.part === 'ending').length, 1, mix.slug);
    assert.ok(rows.at(-1)!.end <= whole.beats && rows.at(-1)!.words.length > 0, mix.slug);
  }
});

test('the longer versions play the MIX with its ending from the same voice', () => {
  for (const mix of CATALOG.filter((m) => m.baseSlug)) {
    assert.equal(rhythmOf(mix)?.beats, RHYTHMS[mix.baseSlug!].ending?.beats, mix.slug);
    assert.ok(voiceFile(mix, '100').startsWith(`./voices/${mix.baseSlug}-100.m4a`));
  }
});

test('every MIX with a written start calls it before the first beat', () => {
  for (const mix of CATALOG.filter((m) => m.initiatorJp && rhythmOf(m))) {
    const [first] = rhythmRows(mix, rhythmOf(mix)!);
    assert.equal(first.part, 'starter', mix.slug);
    assert.ok(first.start < 0 && first.end <= 0, mix.slug);
    const early = first.start - first.head;
    assert.ok(early + rhythmOf(mix)!.lead >= 0, `${mix.slug} starts before its voice file`);
  }
});
