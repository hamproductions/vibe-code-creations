import { kataToHira, toRomaji } from '../data/romaji';
import type { CategoryFilter, MixFamilyGroup, MixItem } from '../types';

export interface SearchHit {
  group: MixFamilyGroup;
  matchedMix: MixItem;
  matchedSnippet?: {
    jp: string;
    ro: string;
  };
}

export function normalizeQuery(raw: string): string {
  return kataToHira(raw.trim().toLowerCase())
    .replace(/[・\-_　\s]+/g, ' ')
    .trim();
}

export function compactKey(raw: string): string {
  return normalizeQuery(raw).replace(/[^a-z0-9ぁ-ゟ一-鿿]/g, '');
}

function findChantMatch(mix: MixItem, qNorm: string, qCompact: string): { jp: string; ro: string } | undefined {
  for (let i = 0; i < mix.sequence.length; i++) {
    const jp = mix.sequence[i];
    const ro = mix.reading[i] || '';
    const jpN = normalizeQuery(jp);
    const roN = normalizeQuery(ro);
    if (
      jpN.includes(qNorm) ||
      roN.includes(qNorm) ||
      (qCompact.length >= 2 && (compactKey(jp).includes(qCompact) || compactKey(ro).includes(qCompact)))
    ) {
      return { jp, ro };
    }
  }
  for (let i = 0; i < mix.extension.length; i++) {
    const jp = mix.extension[i];
    const ro = mix.extReading[i] || '';
    const jpN = normalizeQuery(jp);
    const roN = normalizeQuery(ro);
    if (
      jpN.includes(qNorm) ||
      roN.includes(qNorm) ||
      (qCompact.length >= 2 && (compactKey(jp).includes(qCompact) || compactKey(ro).includes(qCompact)))
    ) {
      return { jp, ro };
    }
  }
  return undefined;
}

function matchesItem(mix: MixItem, qNorm: string, qCompact: string, qRomaji: string): { matched: boolean; snippet?: { jp: string; ro: string } } {
  const metaHay = [
    mix.name,
    mix.jp,
    mix.slug,
    mix.triggerContext,
    mix.triggerContextJa,
    mix.initiator,
    mix.initiatorJp,
    ...mix.aliases,
  ]
    .filter(Boolean)
    .join(' ');

  const metaNorm = normalizeQuery(metaHay);
  const metaCompact = compactKey(metaHay);

  if (
    metaNorm.includes(qNorm) ||
    (qCompact.length >= 2 && metaCompact.includes(qCompact)) ||
    (qRomaji.length >= 2 && metaCompact.includes(qRomaji))
  ) {
    // Also check if query directly hits a chant phrase so we can show inline snippet if helpful
    const snippet = findChantMatch(mix, qNorm, qCompact);
    return { matched: true, snippet };
  }

  const snippet = findChantMatch(mix, qNorm, qCompact);
  if (snippet) return { matched: true, snippet };

  // Joined chant search (e.g., "tiger fire" across adjacent tokens)
  const fullJp = compactKey(mix.sequence.join(''));
  const fullRo = compactKey(mix.reading.join(''));
  if (
    qCompact.length >= 3 &&
    (fullJp.includes(qCompact) || fullRo.includes(qCompact) || (qRomaji.length >= 3 && fullRo.includes(qRomaji)))
  ) {
    return {
      matched: true,
      snippet: {
        jp: mix.sequence.slice(0, 4).join(' '),
        ro: mix.reading.slice(0, 4).join(' '),
      },
    };
  }

  return { matched: false };
}

interface PreparedQuery {
  norm: string;
  compact: string;
  romaji: string;
}

function prepareQuery(query: string): PreparedQuery {
  return {
    norm: normalizeQuery(query),
    compact: compactKey(query),
    romaji: /[ぁ-ゟァ-ヶ]/.test(query) ? compactKey(toRomaji(query)) : '',
  };
}

export function filterFamilyGroups(
  groups: MixFamilyGroup[],
  query: string,
  category: CategoryFilter
): SearchHit[] {
  const q = prepareQuery(query);
  const results: SearchHit[] = [];

  for (const group of groups) {
    const candidates =
      category === 'all' ? group.variants : group.variants.filter((v) => v.category === category);
    if (candidates.length === 0) continue;

    if (!q.norm) {
      results.push({ group, matchedMix: candidates[0] });
      continue;
    }

    for (const mix of candidates) {
      const res = matchesItem(mix, q.norm, q.compact, q.romaji);
      if (res.matched) {
        results.push({ group, matchedMix: mix, matchedSnippet: res.snippet });
        break;
      }
    }
  }

  return results;
}

export function searchMixes(
  items: MixItem[],
  query: string
): { mix: MixItem; snippet?: { jp: string; ro: string } }[] {
  const q = prepareQuery(query);
  if (!q.norm) return items.map((mix) => ({ mix }));
  return items.flatMap((mix) => {
    const res = matchesItem(mix, q.norm, q.compact, q.romaji);
    return res.matched ? [{ mix, snippet: res.snippet }] : [];
  });
}

export function filterMixItems(
  items: MixItem[],
  query: string,
  category: CategoryFilter,
  savedSlugs: string[] = []
): MixItem[] {
  const inCategory = items.filter((mix) =>
    category === 'all'
      ? true
      : category === 'saved'
        ? savedSlugs.includes(mix.slug)
        : mix.category === category
  );
  return searchMixes(inCategory, query).map(({ mix }) => mix);
}
