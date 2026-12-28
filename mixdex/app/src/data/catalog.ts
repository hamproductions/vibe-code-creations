import type { MixCategory, MixFamilyGroup, MixItem, SongFlowPreset } from '../types';
import { parseBody, parseSeedFile, type RawSeedEntry } from './parse';
import { titleCase, toRomaji } from './romaji';
import { ADDED_SOURCES, ADDED_TEXT } from './addedText';
import { SEED_TEXT } from './seedText';

const TIER1 = ['standard', 'japanese', 'ainu-zenkyou'];
const TIER2 = [
  'ainu', 'world-chaos', 'kahen-3ren', 'kahen-starter', 'pan', 'ainu-nichi',
  'hogwarts', 'chikipa', 'bismarck', 'ginga', 'gachikoi', 'rascal', 'yoruba',
  'spanish-1', 'spanish-3', 'myohon-square', 'tata-3', 'accele', 'chape-tora',
  'jp-torahi', 'konton-reverse', 'konton-gyaku', 'jp-gyaku', 'jp-short',
  'pan-short', 'encore', 'itsuikuno', 'enchou', 'gachikoi-short', 'kahen-4ren',
  'gachikoi-mix', 'german',
];

const FAMILIES: string[][] = [
  ['nanaland', 'nanaland-jp', 'nanaland-ainu'],
  ['standard', 'standard-10', 'standard-ura', 'standard-3'],
  ['japanese', 'japanese-10', 'jp-short', 'jp-torahi', 'jp-gyaku', 'jp-baisoku', 'jp-3x'],
  ['ainu-zenkyou', 'ainu', 'ainu-baisoku'],
  ['world-chaos', 'world-chaos-10', 'konton-short', 'konton-reverse', 'konton-gyaku', 'ashura-konton'],
  ['kahen-3ren', 'kahen-4ren', 'kahen-2', 'kahen-waipa', 'tsubasa', 'ultimate'],
  ['myohon-square', 'kahen-starter'],
  ['pan', 'pan-short', 'pan-2'],
  ['yoruba', 'yoruba-2', 'yoruba-3', 'yoruba-gachikoi'],
  ['spanish-1', 'spanish-3', 'spanish-koujou'],
  ['german', 'german-ura', 'german-3', 'german-cancel'],
  ['italian', 'italian-ura', 'italian-3'],
  ['korean', 'kankokugo'],
  ['aiai', 'aishiteru', 'anime'],
  ['ginga', 'ginga-italian'],
  ['rascal', 'rascal-gachikoi', 'rascal-ultimate'],
  ['tata-3', 'tata-3-full'],
  ['chikipa', 'chikipa-latolata', 'chikipa-sagozo', 'chikipa-3ren', 'chikipa-perfect', 'chikipa-kahen'],
  ['gachikoi', 'gachikoi-short', 'gachikoi-shin', 'gachikoi-kahen', 'gachikoi-mane', 'gachikoi-mix', 'gachikoi-aiueo'],
  ['deastage', 'deastage-en'],
  ['mikeneko', 'mikeneko-rebuild'],
  ['thomas', 'thomas-james'],
  ['tanbo', 'koshihikari', 'yousuiro'],
];

const REFERENCES: { slugs: string[]; title: string; url: string }[] = [
  {
    slugs: [
      'jp-short', 'ainu-sun', 'ainu-rain', 'enchou', 'musashi', 'kurofuku', 'spanish-1', 'spanish-3',
      'german', 'german-ura', 'german-3', 'italian', 'italian-ura', 'italian-3', 'korean', 'thai',
      'arabic', 'russian', 'vietnamese', 'chinese', 'favoria', 'takemin', 'shikou', 'myohon-square',
      'myohon-driver', 'kahen-orig', 'kahen-4ren', 'kahen-2', 'ainu-nichi', 'tsubasa', 'hogwarts',
      'ultimate', 'jp-3x', 'kahen-unnamed', 'kahen-mange', 'kahen-favoria', 'jp-baisoku', 'ainu-baisoku',
      'blend', 'karan', 'hanabi', 'shichifuku', 'tales', 'gokui', 'konton-short', 'ashura-konton',
      'tata-3', 'tata-3-full', 'chikipa', 'deastage', 'deastage-en', 'sakuma', 'nanaland', 'nanaland-jp', 'nanaland-ainu', 'moucarry',
      'kishoten', 'god', 'kuji', 'itsuikuno', 'yoshiikuzo', 'morimitsuko', 'encore', 'zettai', 'pan',
      'pan-2', 'bunmeido', 'excalibur', 'pegasus', 'magic', 'burning', 'gundam', 'men', 'pizza',
      'mermaid', 'accele', 'eto', 'seiza', 'douyou', 'sankaku', 'gachikoi', 'gachikoi-short',
      'gachikoi-shin', 'gachikoi-kahen', 'sakura-namiki', 'gachikoi-mane', 'manekecha-kimi',
      'manekecha-kimiwazurai', 'iroha', 'gachikoi-mix', 'gorgeous', 'mazakon', 'yamiame', 'juritatari',
      'banzai', 'camoufla', 'mikeneko', 'mikeneko-rebuild',
    ],
    title: 'Masakimch: MIX / koujou memo',
    url: 'http://www.masakimch.be/',
  },
  {
    slugs: ['standard', 'japanese', 'ainu', 'ainu-zenkyou', 'kahen-starter'],
    title: 'Masakimch: MIX / koujou memo',
    url: 'http://www.masakimch.be/',
  },
  {
    slugs: [
      'standard', 'japanese', 'ainu', 'ainu-zenkyou', 'kahen-3ren', 'world-chaos', 'hogwarts',
      'myohon-square', 'kahen-starter', 'ainu-nichi', 'gachikoi', 'bismarck', 'pan-short', 'tsubasa',
    ],
    title: 'Sho: beginner MIX guide',
    url: 'https://note.com/sho_20000728/n/nd419f385d988',
  },
  {
    slugs: ['gachikoi', 'gachikoi-short', 'gachikoi-shin', 'gachikoi-kahen'],
    title: 'Onshitsuha: Gachi Koi article',
    url: 'https://xn--nzwp98desh.com/post/2023/03/24/9801/',
  },
  { slugs: ['bismarck'], title: 'Onshitsuha: Bismarck call', url: 'https://xn--nzwp98desh.com/post/2018/11/07/1601/' },
  { slugs: ['hogwarts'], title: 'Onshitsuha: Hogwarts MIX', url: 'https://xn--nzwp98desh.com/post/2019/06/30/2510/' },
  { slugs: ['accele'], title: 'Onshitsuha: Accele finale Japa Kahen', url: 'https://xn--nzwp98desh.com/post/2020/10/27/4330/' },
  { slugs: ['standard', 'japanese', 'ainu', 'ainu-zenkyou', 'kahen-3ren', 'thomas-james'], title: 'Idol Sengoku Jidai: MIX', url: 'https://seesaawiki.jp/idoljapan2010/d/MIX' },
  { slugs: ['chikipa-latolata', 'chikipa-sagozo', 'chikipa-3ren', 'chikipa-perfect', 'chikipa-kahen'], title: 'Idol Sengoku Jidai: MIX', url: 'https://seesaawiki.jp/idoljapan2010/d/MIX' },
  { slugs: ['world-chaos', 'konton-short', 'konton-reverse', 'konton-gyaku', 'ashura-konton'], title: 'Onshitsuha: Konton MIX and variants', url: 'https://xn--nzwp98desh.com/post/2018/07/17/1098/' },
  { slugs: ['kahen-3ren', 'tsubasa', 'ultimate', 'kahen-2'], title: 'Onshitsuha: variable three-part MIX', url: 'https://xn--nzwp98desh.com/post/2018/08/22/1304/' },
  { slugs: ['spanish-1', 'spanish-3', 'spanish-koujou'], title: 'Onshitsuha: Spanish MIX and variants', url: 'https://xn--nzwp98desh.com/post/2018/09/28/1484/' },
  { slugs: ['thomas', 'hindi-accele', 'suirenka'], title: 'Onshitsuha: 2025 MIX roundup', url: 'https://xn--nzwp98desh.com/post/2025/12/31/11895/' },
  { slugs: ['ginga', 'ginga-italian'], title: 'Onshitsuha: Ginga koujou', url: 'https://xn--nzwp98desh.com/post/2025/12/31/11924/' },
  { slugs: ['rascal', 'rascal-gachikoi', 'rascal-ultimate'], title: 'Onshitsuha: Rascal MIX variants', url: 'https://xn--nzwp98desh.com/post/2025/12/31/11897/' },
  { slugs: ['yoruba', 'yoruba-2', 'yoruba-3', 'yoruba-gachikoi'], title: 'Onshitsuha: Yoruba MIX variants', url: 'https://xn--nzwp98desh.com/post/2025/12/31/11903/' },
  { slugs: ['pan-short'], title: 'Idol Sengoku Jidai: Pan MIX', url: 'https://seesaawiki.jp/idoljapan2010/d/MIX' },
  { slugs: ['chape-tora'], title: 'Idol Sengoku Jidai: Fever call', url: 'https://seesaawiki.jp/idoljapan2010/d/MIX' },
  { slugs: ['jp-torahi', 'jp-gyaku'], title: 'Ameba: beginner call and MIX guide', url: 'https://ameblo.jp/archangel-neo/entry-12881375852.html' },
];

const TIMING: Record<string, number> = {
  standard: 8, japanese: 8, ainu: 10, 'ainu-zenkyou': 8, 'kahen-starter': 4,
  'kahen-3ren': 16, 'world-chaos': 8, 'konton-short': 8, 'konton-reverse': 10,
  ginga: 12, 'ainu-nichi': 8, tsubasa: 16, hogwarts: 16, bismarck: 12,
  accele: 16, 'myohon-square': 4, 'pan-short': 8,
};

const CONTEXT: Record<string, { en: string; ja: string }> = {
  standard: { en: 'Song intro (1st instrumental)', ja: 'イントロ（曲の始まり）' },
  japanese: { en: 'Interlude after 1st chorus', ja: '1番サビ後・間奏' },
  ainu: { en: 'Outro or 3rd instrumental', ja: 'アウトロ・落ちサビ後' },
  'ainu-zenkyou': { en: 'Outro or 3rd instrumental', ja: 'アウトロ・落ちサビ後' },
  'kahen-3ren': { en: 'Long 16-bar instrumental / bridge', ja: '長い間奏（16小節）・大サビ前' },
  'world-chaos': { en: 'Ochisabi / dramatic break', ja: '落ちサビ・静かなパート明け' },
  'konton-short': { en: 'Ochisabi / dramatic break', ja: '落ちサビ・静かなパート明け' },
  'konton-gyaku': { en: 'Immediately after forward Konton', ja: '混沌MIXの折り返し後半' },
  'kahen-starter': { en: 'Pre-intro (4-bar opener)', ja: 'イントロ前の4小節' },
  bismarck: { en: 'Often 2nd A-melody', ja: '2番Aメロなど' },
  'myohon-square': { en: 'Pre-intro (4-bar opener)', ja: 'イントロ前（4小節）' },
  gachikoi: { en: 'Long outro or final interlude', ja: 'アウトロ・長い間奏（16〜18小節）' },
  ginga: { en: '12-bar interlude or outro', ja: '12小節の間奏・アウトロ' },
};

const P = (s: string) =>
  s.split(',').map((x) => {
    const [jp, ro] = x.trim().split('|');
    return { jp, ro };
  });

interface CoreDef {
  slug: string;
  name: string;
  jp: string;
  category: MixCategory;
  timing: number;
  initiator?: string;
  initiatorJp?: string;
  seq: { jp: string; ro: string }[];
  ext?: { jp: string; ro: string }[];
  extTiming?: number;
  layout: number[];
  extLayout?: number[];
  notes?: string[];
  aliases?: string[];
  tokenization?: 'terms' | 'phrases';
}

const CORE: CoreDef[] = [
  {
    slug: 'standard',
    name: 'Standard MIX',
    jp: 'スタンダードMIX',
    category: 'Basic',
    timing: 8,
    initiator: 'Shaa, Ikuzo!',
    initiatorJp: 'しゃー、行くぞー！',
    seq: P('タイガー|Tiger,ファイヤー|Fire,サイバー|Cyber,ファイバー|Fiber,ダイバー|Diver,バイバー|Viber,ジャージャー|Jaa Jaa'),
    aliases: ['Standard MIX (Short)', 'スタンダード（短縮）', 'English MIX', '英語MIX'],
    ext: P('ファイボ|Faibo,ワイパー|Waipa'),
    extTiming: 10,
    layout: [2, 2, 2, 1],
    extLayout: [2],
    notes: ['The foundational 8-bar MIX heard at nearly every idol live. Adding Faibo Waipa stretches it to 10 bars.', 'The start takes two bars: five claps, then Shaa Ikuzo. Crowds of the 48 groups open with Aa, Yossha Ikuzo instead.'],
  },
  {
    slug: 'japanese',
    name: 'Japanese MIX',
    jp: '日本語MIX',
    category: 'Basic',
    timing: 8,
    initiator: 'Shaa, Ikuzo!',
    initiatorJp: 'しゃー、行くぞー！',
    seq: P('虎|Tora,火|Hi,人造|Jinzou,繊維|Seni,海女|Ama,振動|Shindou,化繊|Kasen'),
    aliases: ['Japa MIX', 'ジャパMIX'],
    ext: P('飛|Tobi,除去|Jokyo'),
    extTiming: 10,
    extLayout: [2],
    layout: [2, 2, 2, 1],
    notes: ['Direct Japanese translation of Standard MIX. Usually enters after the first chorus; add Tobi Jokyo for 10 bars.', 'Crowds of the 48 groups open the second MIX with Aa, Mou Iccho Ikuzo instead of Shaa Ikuzo.'],
  },
  {
    slug: 'ainu-zenkyou',
    name: 'Ainu MIX (Zenkyou)',
    jp: 'アイヌ語MIX（ゼンキョウ）',
    category: 'Basic',
    timing: 8,
    initiator: 'Shaa, Ikuzo!',
    initiatorJp: 'しゃー、行くぞー！',
    seq: P('チャペ|Chape,アペ|Ape,カラ|Kara,キナ|Kina,ララ|Rara,トゥスケ|Tusuke,ミョーホントゥスケ|Myohontusuke'),
    aliases: ['Ainu MIX', 'Myohon', 'アイヌMIX', 'ミョーホン'],
    layout: [2, 2, 2, 1],
    notes: ['Standard 8-bar Ainu MIX completing the classic 3-ren trio (Standard → Japanese → Ainu).'],
  },
  {
    slug: 'ainu',
    name: 'Ainu MIX (10-bar / Honke)',
    jp: 'アイヌ語MIX（10小節・本家）',
    category: 'Basic',
    timing: 10,
    initiator: 'Shaa, Ikuzo!',
    initiatorJp: 'しゃー、行くぞー！',
    seq: P('チャペ|Chape,アペ|Ape,カラ|Kara,キナ|Kina,ララ|Rara,トゥスケ|Tusuke,ウィスペ|Wisupe,ケスィ|Kesui,スィスゥパー|Suisupa'),
    layout: [2, 2, 2, 2, 1],
    notes: ['The original 10-bar Ainu ending (Wisupe Kesui Suisupa) used when the outro or bridge is longer.'],
  },
  {
    slug: 'kahen-3ren',
    name: 'Variable 3-Ren (Kahen) MIX',
    jp: '可変3連MIX',
    category: 'Advanced',
    timing: 16,
    seq: P(
      '人造ファイヤファイボワイパー|Jinzou Faiya Faibo Waipa,' +
        'タイガータイガータタタタタイガー|Taiga Taiga Tatatatataiga,' +
        'チャペアペカラキナ|Chape Ape Kara Kina,チャペアペカラキナ|Chape Ape Kara Kina,' +
        'ミョーホントゥスケ👏ワイパー|Myohontusuke 👏 Waipa,' +
        'ファイヤーファイヤー虎虎カラキナ|Faiya Faiya Tora Tora Kara Kina,' +
        'チャペアペファーマー海女海女ジャスパー|Chape Ape Faama Ama Ama Jasupa,' +
        '虎タイガー|Tora Taiga,虎タイガー|Tora Taiga,人造繊維|Jinzou Seni,イェッタイガー|Ye-Taiga'
    ),
    layout: [1, 1, 2, 1, 1, 1, 2, 2],
    notes: ['High-energy 16-bar fusion blending Standard, Japanese, Ainu, and Enchou calls into one continuous run.'],
  },
  {
    slug: 'world-chaos',
    name: 'World Chaos (Konton) MIX',
    jp: '混沌MIX（ワールドカオス）',
    category: 'Advanced',
    timing: 8,
    seq: P('ワ|Wa,ワ|Wa,ワ|Wa,ワ|Wa,ワ|Wa,ワ|Wa,ワールドカオス|World Chaos,諸行|Shogyou,木暮|Kogure,時雨|Shigure,神楽|Kagura,金剛山|Kongousan,翔襲叉|Shoushuusha'),
    ext: P('黒雲|Kokuun,無常|Mujou,世界混沌|Sekai Konton'),
    extTiming: 10,
    extLayout: [3],
    layout: [4, 3, 4, 2],
    notes: ['Six Wa lead-ins drop into World Chaos. Ends at Shoushuusha for 8 bars, or adds Kokuun Mujou Sekai Konton for 10 bars.'],
  },
  {
    slug: 'gachikoi',
    name: 'Gachi Koi Koujou',
    jp: 'ガチ恋口上',
    category: 'Koujou',
    timing: 0,
    tokenization: 'phrases',
    seq: P(
      '言いたいことが|Iitai koto ga,あるんだよ|Arundayo,やっぱり○○|Yappari ○○,かわいいよ|Kawaii yo,' +
        '好き好き大好き|Suki suki daisuki,やっぱ好き|Yappa suki,やっと見つけた|Yatto mitsuketa,お姫様|Ohimesama,' +
        '俺が生まれて|Ore ga umarete,きた理由|Kita riyuu,それはお前に|Sore wa omae ni,出会うため|Deau tame,' +
        '俺と一緒に|Ore to issho ni,人生歩もう|Jinsei ayumou,世界で一番|Sekai de ichiban,愛してる|Aishiteru'
    ),
    ext: P('あ|A,い|I,し|SHI,て|TE,るー|RU'),
    layout: [1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1],
    extLayout: [4, 1],
    notes: ['Replace ○○ with your oshi name above. Crowds often yell "Nani nani?" after line 1 and "Zettai kekkon shiyou na!" at the end.'],
  },
  {
    slug: 'bismarck',
    name: 'Bismarck Koujou',
    jp: 'ビスマルク口上',
    category: 'Koujou',
    timing: 12,
    tokenization: 'phrases',
    seq: P(
      '高まるよ|Takamaru yo,高まるよ|Takamaru yo,高まる低まる|Takamaru Hikumaru,ビスマルク|Bisumaruku,' +
        'シジマール|Shijimaaru,アルシンド|Arushindo,カズダンス|Kazudansu,' +
        'ニーハイオーハイ|Niihai Oohai,缶チューハイ|Kan Chuuhai,ウーロンハイ|Uuronhai,ナチュラルハイ|Nachuraruhai,アイキャンフライ|Ai Kyan Furai'
    ),
    layout: [1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1],
    notes: ['Classic 12-bar koujou famous over second A-melodies and upbeat bridges.'],
  },
];

const VALID_CATEGORIES = new Set<MixCategory>([
  'Basic', 'Advanced', 'Koujou', 'Language Variant', 'Theme',
]);

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function fromCore(c: CoreDef): MixItem {
  const ctx = CONTEXT[c.slug];
  return {
    id: `mix:${c.slug}`,
    slug: c.slug,
    order: 0,
    name: c.name,
    jp: c.jp,
    category: c.category,
    tier: 1,
    family: c.slug,
    timing: c.timing,
    triggerContext: ctx?.en || '',
    triggerContextJa: ctx?.ja || '',
    initiator: c.initiator || '',
    initiatorJp: c.initiatorJp || '',
    sequence: c.seq.map((x) => x.jp),
    reading: c.seq.map((x) => x.ro),
    layout: c.layout,
    extension: (c.ext || []).map((x) => x.jp),
    extReading: (c.ext || []).map((x) => x.ro),
    extLayout: c.extLayout || [],
    extTiming: c.extTiming || 0,
    baisoku: 0,
    notes: c.notes || [],
    aliases: c.aliases || [],
    references: [],
    tokenization: c.tokenization || 'terms',
    core: true,
  };
}

function fromText(e: RawSeedEntry): MixItem {
  const flags: Record<string, string | boolean> = Object.fromEntries(
    e.flags
      .split(/\s+/)
      .filter(Boolean)
      .map((f) => (f.includes('=') ? f.split('=') : [f, true]))
  );
  const p = parseBody(e.body);
  const slug = (typeof flags.id === 'string' && flags.id) || slugify(e.name) || 'mix';
  const bais = flags.b4 ? 4 : flags.b2 ? 2 : p.baisoku;
  const rd = (toks: string[], hint: Record<number, string>) =>
    toks.map((t, i) => titleCase(hint[i] ? toRomaji(hint[i]) : toRomaji(t)));
  const category: MixCategory = VALID_CATEGORIES.has(e.category as MixCategory)
    ? (e.category as MixCategory)
    : 'Theme';
  const ctx = CONTEXT[slug];

  return {
    id: `mix:${slug}`,
    slug,
    order: 0,
    name: e.name,
    jp: e.jp,
    category,
    tier: 3,
    family: slug,
    timing: e.timing,
    triggerContext: ctx?.en || (e.trigger && e.trigger !== '—' ? e.trigger : ''),
    triggerContextJa: ctx?.ja || '',
    initiator: p.initiator ? titleCase(toRomaji(p.initiator)) : '',
    initiatorJp: p.initiator || '',
    sequence: p.sequence,
    reading: rd(p.sequence, p.readingsHint),
    layout: p.layout,
    extension: p.extension,
    extReading: rd(p.extension, p.extHint),
    extLayout: p.extLayout,
    extTiming: 0,
    baisoku: bais,
    notes: [...e.comments, ...p.notes],
    aliases: [],
    references: [],
    tokenization: flags.phrases ? 'phrases' : 'terms',
    sourcePending: !!flags.pending,
    core: false,
  };
}

function sourceTitle(url: string): string {
  if (url.includes('youtube.com')) return 'YouTube: captioned recording';
  return url.includes('taiyoro') ? 'MIX Taiyoro blog' : 'Onshitsuha: MIX article';
}

export function buildCatalog(): MixItem[] {
  const list: MixItem[] = [...CORE.map(fromCore), ...[SEED_TEXT, ADDED_TEXT].flatMap(parseSeedFile).map(fromText)];

  // Merge Tanbo excerpts cleanly
  const tanbo = list.find((m) => m.slug === 'tanbo');
  if (tanbo) {
    for (const slug of ['koshihikari', 'yousuiro']) {
      const excerpt = list.find((m) => m.slug === slug);
      if (excerpt) {
        tanbo.sequence.push(...excerpt.sequence);
        tanbo.reading.push(...excerpt.reading);
        tanbo.layout.push(0, ...excerpt.layout);
        excerpt.excerptOf = 'tanbo';
      }
    }
  }

  // Generate 10-bar extended variants for core MIXes that have extTiming
  for (const m of list.slice()) {
    if (!m.core || !m.extTiming || !m.extension.length) continue;
    const slug = `${m.slug}-${m.extTiming}`;
    list.push({
      ...m,
      id: `mix:${slug}`,
      slug,
      baseSlug: m.slug,
      name: `${m.name} (${m.extTiming}-bar)`,
      jp: `${m.jp}（${m.extTiming}小節版）`,
      timing: m.extTiming,
      sequence: [...m.sequence, ...m.extension],
      reading: [...m.reading, ...m.extReading],
      layout: [...m.layout, ...m.extLayout],
      extension: [],
      extReading: [],
      extLayout: [],
      extTiming: 0,
    });
  }

  const rank = new Map([...TIER1, ...TIER2].map((s, i) => [s, i]));
  const indexed = list.map((m, i) => {
    const tier: 1 | 2 | 3 = TIER1.includes(m.slug)
      ? 1
      : m.baseSlug || TIER2.includes(m.slug)
        ? 2
        : 3;
    return { m: { ...m, tier }, origIdx: i };
  });

  indexed.sort((a, b) => {
    if (a.m.tier !== b.m.tier) return a.m.tier - b.m.tier;
    const ra = rank.has(a.m.slug) ? rank.get(a.m.slug)! : 1000 + a.origIdx;
    const rb = rank.has(b.m.slug) ? rank.get(b.m.slug)! : 1000 + b.origIdx;
    return ra - rb;
  });

  return indexed.map(({ m }, i) => {
    const family = FAMILIES.find((f) => f.includes(m.slug))?.[0] || m.slug;
    const references = REFERENCES.filter((r) => r.slugs.includes(m.baseSlug || m.slug)).map(
      ({ title, url }) => ({ title, url })
    );
    const added = ADDED_SOURCES[m.slug];
    if (added) references.push({ title: sourceTitle(added), url: added });
    const timing = m.baseSlug ? m.timing : TIMING[m.slug] ?? m.timing ?? 0;
    const ctx = CONTEXT[m.baseSlug || m.slug];
    const timingOptions =
      m.slug === 'gachikoi' || m.slug === 'hogwarts' || m.slug === 'accele'
        ? [16, 18]
        : undefined;

    return {
      ...m,
      order: i,
      family,
      references,
      timing,
      timingOptions,
      triggerContext: ctx?.en || m.triggerContext,
      triggerContextJa: ctx?.ja || m.triggerContextJa,
    };
  });
}

export const CATALOG: MixItem[] = buildCatalog();

export function groupFamilies(items: MixItem[]): MixFamilyGroup[] {
  const byFamily = new Map<string, MixItem[]>();
  for (const item of items) {
    const key = item.family || item.slug;
    const arr = byFamily.get(key) || [];
    arr.push(item);
    byFamily.set(key, arr);
  }
  const groups: MixFamilyGroup[] = [];
  for (const [familyId, variants] of byFamily.entries()) {
    // Prefer canonical primary (matching familyId), otherwise first in sorted order
    const primary = variants.find((v) => v.slug === familyId) || variants[0];
    const orderedVariants = [primary, ...variants.filter((v) => v.id !== primary.id)];
    groups.push({ familyId, primary, variants: orderedVariants });
  }
  return groups;
}

export function getFamilyVariants(slugOrId: string, catalog: MixItem[] = CATALOG): MixItem[] {
  const item = catalog.find((m) => m.slug === slugOrId || m.id === slugOrId);
  if (!item) return [];
  const list = catalog.filter((m) => m.family === item.family);
  const primary = list.find((m) => m.slug === item.family) || list[0];
  return [primary, ...list.filter((m) => m.id !== primary.id)];
}

export const SONG_FLOW_PRESETS: SongFlowPreset[] = [
  {
    id: 'classic-3ren',
    nameEn: 'Classic 3-Ren Set',
    nameJa: '王道3連セット',
    subtitleEn: 'The universal idol song structure: Intro → 1st Interlude → Outro',
    subtitleJa: '一番よく使う王道の流れ：イントロ → 1番サビ後 → アウトロ',
    bpm: 162,
    slots: [
      { labelEn: 'Intro (8 bars)', labelJa: 'イントロ（8小節）', slug: 'standard' },
      { labelEn: '1st Interlude (8 bars)', labelJa: '1番サビ後（8小節）', slug: 'japanese' },
      { labelEn: 'Outro (8 bars)', labelJa: 'アウトロ（8小節）', slug: 'ainu-zenkyou' },
    ],
  },
  {
    id: 'extended-live',
    nameEn: 'Full Live Floor Run',
    nameJa: '現場フルコース',
    subtitleEn: 'Pre-intro opener through Ochisabi Konton into a Gachi Koi finish',
    subtitleJa: 'イントロ前から落ちサビ混沌・ガチ恋口上まで通しで練習',
    bpm: 168,
    slots: [
      { labelEn: 'Pre-Intro (4 bars)', labelJa: 'イントロ前（4小節）', slug: 'myohon-square' },
      { labelEn: 'Intro (8 bars)', labelJa: 'イントロ（8小節）', slug: 'standard' },
      { labelEn: 'Ochisabi (8 bars)', labelJa: '落ちサビ（8小節）', slug: 'world-chaos' },
      { labelEn: 'Final Outro', labelJa: 'アウトロ口上', slug: 'gachikoi' },
    ],
  },
  {
    id: 'advanced-kahen',
    nameEn: 'Kahen & Koujou Sprint',
    nameJa: '可変・口上コース',
    subtitleEn: 'High-tempo 16-bar Kahen 3-Ren + Bismarck & World Chaos',
    subtitleJa: '16小節の可変3連・ビスマルク・混沌を連続で叩き込む',
    bpm: 172,
    slots: [
      { labelEn: '1st Interlude (16 bars)', labelJa: '長い間奏（16小節）', slug: 'kahen-3ren' },
      { labelEn: '2nd A-Melody (12 bars)', labelJa: '2番Aメロ（12小節）', slug: 'bismarck' },
      { labelEn: 'Ochisabi (10 bars)', labelJa: '落ちサビ（10小節）', slug: 'world-chaos-10' },
    ],
  },
];

export const QUICK_PRACTICE_PACKS: {
  id: string;
  nameEn: string;
  nameJa: string;
  descEn: string;
  descJa: string;
  slugs: string[];
}[] = [
  {
    id: 'big3',
    nameEn: 'First Live Big 3',
    nameJa: 'まず覚える基本3種',
    descEn: 'Standard, Japanese & Ainu — covers 80% of idol concerts.',
    descJa: 'スタ・ジャパ・アイヌ。現場の8割をカバーする基本セット。',
    slugs: ['standard', 'japanese', 'ainu-zenkyou'],
  },
  {
    id: 'staples',
    nameEn: 'Floor Staples',
    nameJa: '現場の定番応用',
    descEn: 'World Chaos, Kahen 3-Ren, Myohon Square & Pan MIX.',
    descJa: '混沌・可変3連・ミョーホン広場・パンMIX。',
    slugs: ['world-chaos', 'kahen-3ren', 'myohon-square', 'pan'],
  },
  {
    id: 'koujou',
    nameEn: 'Koujou Classics',
    nameJa: '定番口上',
    descEn: 'Gachi Koi, Bismarck & Ginga Koujou.',
    descJa: 'ガチ恋口上・ビスマルク口上・銀河口上。',
    slugs: ['gachikoi', 'bismarck', 'ginga'],
  },
];
