import { useMemo } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { FAMILY_GROUPS } from '../data/families';
import { categoryLabel } from '../data/i18n';
import { useDisplay } from '../display';
import { filterFamilyGroups, type SearchHit } from '../utils/search';
import type { CategoryFilter, CodexDensity } from '../types';
import { BigThree } from './BigThree';
import { LibraryToolbar } from './LibraryToolbar';
import { MixList, type MixActions, type MixListItem } from './MixList';
import { Button, Chip, EmptyState, ScrollRow } from './ui';

const CATEGORIES: CategoryFilter[] = [
  'all',
  'Basic',
  'Advanced',
  'Koujou',
  'Language Variant',
  'Theme',
];

const toItem = (hit: SearchHit): MixListItem => ({ mix: hit.matchedMix, snippet: hit.matchedSnippet });

interface CodexViewProps {
  density: CodexDensity;
  onChangeDensity: (density: CodexDensity) => void;
  query: string;
  onChangeQuery: (query: string) => void;
  category: CategoryFilter;
  onChangeCategory: (category: CategoryFilter) => void;
  onResetFilters: () => void;
  archiveOpen: boolean;
  onToggleArchive: () => void;
  onPracticeBig3: () => void;
  actions: MixActions;
}

export function CodexView({
  density,
  onChangeDensity,
  query,
  onChangeQuery,
  category,
  onChangeCategory,
  onResetFilters,
  archiveOpen,
  onToggleArchive,
  onPracticeBig3,
  actions,
}: CodexViewProps) {
  const { d, lang } = useDisplay();
  const hits = useMemo(
    () => filterFamilyGroups(FAMILY_GROUPS, query, category),
    [query, category]
  );
  const isFiltered = query.trim().length > 0 || category !== 'all';
  const staples = hits.filter((h) => h.group.primary.tier === 2).map(toItem);
  const archive = hits.filter((h) => h.group.primary.tier === 3).map(toItem);

  return (
    <>
      <h1 className="sr-only">{d.codexTitle}</h1>
      <LibraryToolbar
        query={query}
        onChangeQuery={onChangeQuery}
        density={density}
        onChangeDensity={onChangeDensity}
      >
        <div className="flex items-center gap-4">
          <ScrollRow label={d.catLabel} className="min-w-0 flex-1 max-md:-mr-4 md:-mx-1 md:px-1">
            {CATEGORIES.map((cat) => (
              <Chip key={cat} active={category === cat} onClick={() => onChangeCategory(cat)}>
                {categoryLabel(cat, lang)}
              </Chip>
            ))}
          </ScrollRow>
          <p role="status" className="hidden shrink-0 text-xs tabular-nums text-ink-3 md:block">
            {d.resultCount(hits.length, FAMILY_GROUPS.length)}
          </p>
        </div>
      </LibraryToolbar>

      <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-5 sm:px-6 md:pt-8">
        {hits.length === 0 ? (
          <EmptyState title={d.noResultsTitle} body={d.noResultsSub}>
            <Button onClick={onResetFilters}>{d.resetFilters}</Button>
          </EmptyState>
        ) : isFiltered ? (
          <>
            <p className="mb-3 text-xs tabular-nums text-ink-3 md:hidden">
              {d.resultCount(hits.length, FAMILY_GROUPS.length)}
            </p>
            <MixList items={hits.map(toItem)} density={density} actions={actions} />
          </>
        ) : (
          <div className="space-y-12">
            <BigThree actions={actions} onPracticeAll={onPracticeBig3} />

            <section aria-labelledby="staples-title">
              <h2 id="staples-title" className="text-xl font-extrabold tracking-tight">
                {d.tier2Title}
              </h2>
              <p className="mb-4 mt-1 text-sm text-ink-2">{d.tier2Sub}</p>
              <MixList items={staples} density={density} actions={actions} />
            </section>

            <section aria-labelledby="archive-title">
              <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t border-line pt-6">
                <div>
                  <h2 id="archive-title" className="text-xl font-extrabold tracking-tight">
                    {d.tier3Title}
                  </h2>
                  <p className="mt-1 text-sm text-ink-2">{d.tier3Sub}</p>
                </div>
                <Button
                  icon={archiveOpen ? ChevronUp : ChevronDown}
                  aria-expanded={archiveOpen}
                  onClick={onToggleArchive}
                >
                  {archiveOpen ? d.hideArchive : d.showArchive(archive.length)}
                </Button>
              </div>
              {archiveOpen && (
                <div className="mt-4">
                  <MixList items={archive} density={density} actions={actions} />
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}
