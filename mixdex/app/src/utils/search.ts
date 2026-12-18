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

export function filterFamilyGroups(
  groups: MixFamilyGroup[],
  query: string,
  category: CategoryFilter,
  savedSlugs: string[] = []
): SearchHit[] {
  const qNorm = normalizeQuery(query);
  const qCompact = compactKey(query);
  const qRomaji = /[ぁ-ゟァ-ヶ]/.test(query) ? compactKey(toRomaji(query)) : '';
  const savedSet = new Set(savedSlugs);

  const results: SearchHit[] = [];

  for (const group of groups) {
    const catMatches =
      category === 'all' ||
      (category === 'saved'
        ? group.variants.some((v) => savedSet.has(v.slug))
        : group.variants.some((v) => v.category === category));
    if (!catMatches) continue;

    const preferredPrimary =
      category === 'saved'
        ? group.variants.find((v) => savedSet.has(v.slug)) || group.primary
        : group.primary;

    if (!qNorm) {
      results.push({ group, matchedMix: preferredPrimary });
      continue;
    }

    const primaryRes = matchesItem(preferredPrimary, qNorm, qCompact, qRomaji);
    if (primaryRes.matched) {
      results.push({
        group,
        matchedMix: preferredPrimary,
        matchedSnippet: primaryRes.snippet,
      });
      continue;
    }

    for (const v of group.variants) {
      if (v.id === preferredPrimary.id) continue;
      if (category === 'saved' && !savedSet.has(v.slug)) continue;
      if (category !== 'all' && category !== 'saved' && v.category !== category) continue;
      const vRes = matchesItem(v, qNorm, qCompact, qRomaji);
      if (vRes.matched) {
        results.push({
          group,
          matchedMix: v,
          matchedSnippet: vRes.snippet,
        });
        break;
      }
    }
  }

  return results;
}

export function filterMixItems(
  items: MixItem[],
  query: string,
  category: CategoryFilter,
  savedSlugs: string[] = []
): MixItem[] {
  const qNorm = normalizeQuery(query);
  const qCompact = compactKey(query);
  const qRomaji = /[ぁ-ゟァ-ヶ]/.test(query) ? compactKey(toRomaji(query)) : '';
  const savedSet = new Set(savedSlugs);

  return items.filter((mix) => {
    if (category === 'saved' && !savedSet.has(mix.slug)) return false;
    if (category !== 'all' && category !== 'saved' && mix.category !== category) return false;
    if (!qNorm) return true;
    return matchesItem(mix, qNorm, qCompact, qRomaji).matched;
  });
}

