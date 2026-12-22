import type { MixItem } from '../types';
import { CATALOG, groupFamilies } from './catalog';

export const FAMILY_GROUPS = groupFamilies(CATALOG).sort(
  (a, b) => a.primary.tier - b.primary.tier
);

export const BIG3 = CATALOG.filter((m) => m.tier === 1);
export const BIG3_SLUGS = BIG3.map((m) => m.slug);

const bySlug = new Map(CATALOG.map((m) => [m.slug, m]));
const byFamily = new Map(
  FAMILY_GROUPS.flatMap((group, i) =>
    group.variants.map((m) => [m.slug, { number: i + 1, versions: group.variants.length }] as const)
  )
);

export function findMix(slug: string): MixItem | undefined {
  return bySlug.get(slug);
}

export function resolveMixes(slugs: string[]): MixItem[] {
  return slugs.map(findMix).filter((m): m is MixItem => !!m);
}

export function dexNumber(mix: MixItem): string {
  return String(byFamily.get(mix.slug)?.number ?? 0).padStart(3, '0');
}

export function versionCount(mix: MixItem): number {
  return byFamily.get(mix.slug)?.versions ?? 1;
}
