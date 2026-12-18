import React, { useMemo, useRef, useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  List,
  Play,
  Search,
  X,
} from 'lucide-react';
import { CATALOG, groupFamilies } from '../data/catalog';
import { categoryLabel, getDict, mixSubtitle, mixTitle } from '../data/i18n';
import { filterFamilyGroups, type SearchHit } from '../utils/search';
import { applyOshiName } from '../utils/practiceLogic';
import type { CategoryFilter, CodexDensity, Lang, MixItem, ScriptMode } from '../types';

interface CodexViewProps {
  lang: Lang;
  scriptMode: ScriptMode;
  onChangeScriptMode: (mode: ScriptMode) => void;
  density: CodexDensity;
  onChangeDensity: (density: CodexDensity) => void;
  oshiName: string;
  query: string;
  onChangeQuery: (q: string) => void;
  category: CategoryFilter;
  onChangeCategory: (cat: CategoryFilter) => void;
  pinnedSlugs: string[];
  practicedSlugs: string[];
  onTogglePin: (slug: string) => void;
  onOpenMix: (mix: MixItem) => void;
  onQuickPractice: (mix: MixItem) => void;
}

const CATEGORIES: CategoryFilter[] = [
  'all',
  'Basic',
  'Advanced',
  'Koujou',
  'Language Variant',
  'Theme',
  'saved',
];

const BIG3_SLOTS: Record<string, { en: string; ja: string }> = {
  standard: { en: '01. Intro', ja: '01. イントロ' },
  japanese: { en: '02. 1st Interlude', ja: '02. 1番サビ後' },
  'ainu-zenkyou': { en: '03. Outro', ja: '03. アウトロ' },
};

export function CodexView({
  lang,
  scriptMode,
  onChangeScriptMode,
  density,
  onChangeDensity,
  oshiName,
  query,
  onChangeQuery,
  category,
  onChangeCategory,
  pinnedSlugs,
  practicedSlugs,
  onTogglePin,
  onOpenMix,
  onQuickPractice,
}: CodexViewProps) {
  const d = getDict(lang);
  const searchRef = useRef<HTMLInputElement>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const familyGroups = useMemo(() => groupFamilies(CATALOG), []);
  const hits = useMemo(
    () => filterFamilyGroups(familyGroups, query, category, pinnedSlugs),
    [familyGroups, query, category, pinnedSlugs]
  );

  const isFiltered = query.trim().length > 0 || category !== 'all';

  const tier1Hits = useMemo(() => hits.filter((h) => h.group.primary.tier === 1), [hits]);
  const tier2Hits = useMemo(() => hits.filter((h) => h.group.primary.tier === 2), [hits]);
  const tier3Hits = useMemo(() => hits.filter((h) => h.group.primary.tier === 3), [hits]);

  const previewLine = (mix: MixItem): string => {
    const take = mix.tokenization === 'phrases' ? 2 : 4;
    if (scriptMode === 'jp') {
      return mix.sequence
        .slice(0, take)
        .map((t) => applyOshiName(t, oshiName))
        .join('・');
    }
    if (scriptMode === 'romaji') {
      return mix.reading
        .slice(0, take)
        .map((t) => applyOshiName(t, oshiName))
        .join(' · ');
    }
    const jpPart = mix.sequence
      .slice(0, take)
      .map((t) => applyOshiName(t, oshiName))
      .join('・');
    const roPart = mix.reading
      .slice(0, take)
      .map((t) => applyOshiName(t, oshiName))
      .join(' · ');
    return lang === 'ja' ? jpPart : roPart;
  };

  const renderCompactRow = (hit: SearchHit) => {
    const mix = hit.matchedMix;
    const variantCount = hit.group.variants.length - 1;
    const isPinned = pinnedSlugs.includes(mix.slug);
    const isPracticed = practicedSlugs.includes(mix.slug);
    const timingText = mix.timingOptions?.length
      ? d.barsRange(mix.timingOptions)
      : mix.timing > 0
        ? d.bars(mix.timing)
        : '';

    return (
      <div
        key={hit.group.familyId}
        className="group flex items-center gap-3 border-b border-[#ECEAE3] px-3 py-2.5 transition-colors hover:bg-white dark:border-[#1E1E28] dark:hover:bg-[#15151D]"
      >
        <button
          type="button"
          onClick={() => onOpenMix(mix)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded"
        >
          <span className="w-9 shrink-0 font-mono-tabular text-xs text-[#848179] dark:text-[#7E7D8C]">
            #{String(mix.order + 1).padStart(3, '0')}
          </span>
          <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
            <span className="block truncate text-sm font-bold text-[#141418] group-hover:text-rose-600 dark:text-[#F3F2EE] dark:group-hover:text-rose-400 sm:w-56 sm:shrink-0">
              {mixTitle(mix, lang)}
            </span>
            <span className="block truncate text-xs text-[#66645E] dark:text-[#9A99A6] sm:flex-1">
              {hit.matchedSnippet && query.trim()
                ? scriptMode === 'jp'
                  ? hit.matchedSnippet.jp
                  : hit.matchedSnippet.ro
                : previewLine(mix)}
            </span>
          </div>
          <div className="hidden md:flex items-center gap-2 shrink-0 text-xs text-[#7A7770] dark:text-[#8E8D9B]">
            <span>{categoryLabel(mix.category, lang)}</span>
            {timingText && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{timingText}</span>
              </>
            )}
            {variantCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{d.variantsCount(variantCount)}</span>
              </>
            )}
            {isPracticed && <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />}
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onTogglePin(mix.slug)}
            aria-label={`${isPinned ? d.removePin : d.pinToList}: ${mixTitle(mix, lang)}`}
            aria-pressed={isPinned}
            className={[
              'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
              isPinned
                ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-400'
                : 'text-[#848179] hover:bg-[#EFECE6] hover:text-[#141418] dark:text-[#8A8996] dark:hover:bg-[#22222C] dark:hover:text-white',
            ].join(' ')}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isPinned ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onQuickPractice(mix)}
            aria-label={`${d.practiceThis}: ${mixTitle(mix, lang)}`}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#848179] transition-colors hover:bg-rose-600 hover:text-white dark:text-[#8A8996] dark:hover:bg-rose-500 dark:hover:text-white"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
          </button>
        </div>
      </div>
    );
  };

  const renderCard = (hit: SearchHit, featured = false) => {
    const mix = hit.matchedMix;
    const variantCount = hit.group.variants.length - 1;
    const isPinned = pinnedSlugs.includes(mix.slug);
    const isPracticed = practicedSlugs.includes(mix.slug);
    const timingText = mix.timingOptions?.length
      ? d.barsRange(mix.timingOptions)
      : mix.timing > 0
        ? d.bars(mix.timing)
        : '';
    const slotLabel = BIG3_SLOTS[mix.slug];

    return (
      <article
        key={hit.group.familyId}
        className={[
          'group relative flex flex-col justify-between rounded-xl border transition-colors duration-150',
          featured
            ? 'border-[#DCD9D0] bg-white p-4 sm:p-5 hover:border-[#B7B3A8] dark:border-[#262631] dark:bg-[#15151C] dark:hover:border-[#3D3D4E]'
            : 'border-[#E6E4DF] bg-white p-3.5 hover:border-[#C7C3B9] dark:border-[#22222C] dark:bg-[#14141B] dark:hover:border-[#363646]',
        ].join(' ')}
      >
        <button
          type="button"
          onClick={() => onOpenMix(mix)}
          className="flex flex-1 flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded-lg"
        >
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#706E67] dark:text-[#9493A0]">
            {featured && slotLabel ? (
              <span className="font-semibold text-rose-600 dark:text-rose-400">
                {lang === 'ja' ? slotLabel.ja : slotLabel.en}
              </span>
            ) : (
              <span className="font-mono-tabular">#{String(mix.order + 1).padStart(3, '0')}</span>
            )}
            <span aria-hidden="true">·</span>
            <span>{categoryLabel(mix.category, lang)}</span>
            {timingText && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{timingText}</span>
              </>
            )}
            {variantCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#52504A] dark:text-[#BDBCC8]">
                  {d.variantsCount(variantCount)}
                </span>
              </>
            )}
            {isPracticed && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400">
                  <Check className="h-3 w-3" />
                  {d.practicedMark}
                </span>
              </>
            )}
          </div>

          <h3
            className={[
              'mt-1.5 font-bold tracking-tight text-[#141418] group-hover:text-rose-600 transition-colors dark:text-[#F3F2EE] dark:group-hover:text-rose-400',
              featured ? 'text-lg' : 'text-sm sm:text-base',
            ].join(' ')}
          >
            {mixTitle(mix, lang)}
          </h3>
          {mixSubtitle(mix, lang) && (
            <div className="mt-0.5 text-xs text-[#706E67] dark:text-[#8E8D9B] truncate">
              {mixSubtitle(mix, lang)}
            </div>
          )}

          {hit.matchedSnippet && query.trim() ? (
            <div className="mt-2.5 rounded-lg bg-rose-50/80 px-2.5 py-1.5 text-xs text-rose-900 dark:bg-rose-950/35 dark:text-rose-200">
              <span className="font-medium opacity-75">{d.matchedInChant}: </span>
              <span className="font-semibold">
                {scriptMode === 'jp'
                  ? hit.matchedSnippet.jp
                  : scriptMode === 'romaji'
                    ? hit.matchedSnippet.ro
                    : `${hit.matchedSnippet.jp} · ${hit.matchedSnippet.ro}`}
              </span>
            </div>
          ) : (
            <p className="mt-2.5 line-clamp-1 text-xs sm:text-sm font-medium text-[#3E3D3A] dark:text-[#C9C8D4]">
              {previewLine(mix)}
            </p>
          )}
        </button>

        <div className="mt-3 flex items-center justify-between border-t border-[#F0EEE8] pt-2 dark:border-[#1E1E28]">
          <span className="truncate text-xs text-[#7A7770] dark:text-[#888794]">
            {lang === 'ja'
              ? mix.triggerContextJa || mix.triggerContext || ''
              : mix.triggerContext || ''}
          </span>
          <div className="flex items-center gap-1 shrink-0 ml-2">
            <button
              type="button"
              onClick={() => onTogglePin(mix.slug)}
              aria-label={`${isPinned ? d.removePin : d.pinToList}: ${mixTitle(mix, lang)}`}
              aria-pressed={isPinned}
              className={[
                'flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
                isPinned
                  ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-400'
                  : 'text-[#848179] hover:bg-[#F2F0EB] hover:text-[#141418] dark:text-[#8A8996] dark:hover:bg-[#22222C] dark:hover:text-white',
              ].join(' ')}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isPinned ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onQuickPractice(mix)}
              aria-label={`${d.practiceThis}: ${mixTitle(mix, lang)}`}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#848179] transition-colors hover:bg-rose-600 hover:text-white dark:text-[#8A8996] dark:hover:bg-rose-500 dark:hover:text-white"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  const renderGroupList = (items: SearchHit[], featured = false) => {
    if (density === 'compact' && !featured) {
      return (
        <div className="overflow-hidden rounded-xl border border-[#E6E4DF] bg-[#FAF9F6] dark:border-[#22222C] dark:bg-[#121218]">
          {items.map((h) => renderCompactRow(h))}
        </div>
      );
    }
    return (
      <div
        className={
          featured
            ? 'grid grid-cols-1 gap-3 md:grid-cols-3'
            : 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3'
        }
      >
        {items.map((h) => renderCard(h, featured))}
      </div>
    );
  };

  return (
    <div className="w-full">
      {/* Sticky Filter Bar (sticks cleanly beneath the top header on desktop; scrolls naturally on mobile) */}
      <div className="border-b border-[#E6E4DF] bg-[#FAF9F6]/95 backdrop-blur-sm md:sticky md:top-14 md:z-20 dark:border-[#20202A] dark:bg-[#0D0D11]/95">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6 space-y-2.5">
          {/* Row 1: Search + Script + View Density */}
          <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 max-w-xl">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#848179] dark:text-[#8A8996]"
                aria-hidden="true"
              />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => onChangeQuery(e.target.value)}
                placeholder={d.searchPlaceholder}
                aria-label={d.searchPlaceholder}
                className="w-full rounded-xl border border-[#DCD9D0] bg-white py-2 pl-9 pr-9 text-sm text-[#141418] placeholder:text-[#8A877F] focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/15 dark:border-[#282834] dark:bg-[#15151C] dark:text-[#F3F2EE] dark:placeholder:text-[#767582]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => onChangeQuery('')}
                  aria-label={d.clearSearch}
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#706E67] hover:bg-[#EFECE6] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:bg-[#22222C]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 shrink-0">
              {/* Script mode segmented toggle */}
              <div
                className="inline-flex items-center rounded-lg bg-[#EFECE6] p-1 dark:bg-[#181820]"
                role="group"
                aria-label="Chant reading script"
              >
                {(
                  [
                    ['paired', d.scriptPaired],
                    ['romaji', d.scriptRomaji],
                    ['jp', d.scriptJp],
                  ] as [ScriptMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeScriptMode(mode)}
                    aria-pressed={scriptMode === mode}
                    className={[
                      'rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap',
                      scriptMode === mode
                        ? 'bg-white text-[#141418] shadow-xs dark:bg-[#262632] dark:text-white'
                        : 'text-[#66645E] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:text-white',
                    ].join(' ')}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Grid vs Compact List toggle */}
              <div
                className="inline-flex items-center rounded-lg bg-[#EFECE6] p-1 dark:bg-[#181820]"
                role="group"
                aria-label="Layout density"
              >
                <button
                  type="button"
                  onClick={() => onChangeDensity('cards')}
                  aria-label={d.viewCards}
                  aria-pressed={density === 'cards'}
                  className={[
                    'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
                    density === 'cards'
                      ? 'bg-white text-[#141418] shadow-xs dark:bg-[#262632] dark:text-white'
                      : 'text-[#66645E] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:text-white',
                  ].join(' ')}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDensity('compact')}
                  aria-label={d.viewCompact}
                  aria-pressed={density === 'compact'}
                  className={[
                    'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
                    density === 'compact'
                      ? 'bg-white text-[#141418] shadow-xs dark:bg-[#262632] dark:text-white'
                      : 'text-[#66645E] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:text-white',
                  ].join(' ')}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Single horizontal category tab bar */}
          <div
            className="no-scrollbar flex items-center gap-1 overflow-x-auto"
            role="tablist"
            aria-label="Category filter"
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeCategory(cat)}
                  className={[
                    'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0',
                    active
                      ? 'bg-[#141418] text-white dark:bg-[#F3F2EE] dark:text-[#141418]'
                      : 'text-[#5D5B55] hover:bg-[#EFECE6] hover:text-[#141418] dark:text-[#A1A0AE] dark:hover:bg-[#1B1B24] dark:hover:text-white',
                  ].join(' ')}
                >
                  {cat === 'saved' && <Bookmark className="h-3 w-3" />}
                  <span>{categoryLabel(cat, lang)}</span>
                  {cat === 'saved' && pinnedSlugs.length > 0 && (
                    <span className="font-mono-tabular opacity-75">({pinnedSlugs.length})</span>
                  )}
                </button>
              );
            })}
            <span className="ml-auto pl-3 font-mono-tabular text-xs text-[#848179] dark:text-[#7F7E8C] whitespace-nowrap">
              {hits.length} / {familyGroups.length}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        {hits.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-[#E6E4DF] bg-white px-6 py-12 text-center dark:border-[#24242E] dark:bg-[#14141B]">
            <h2 className="text-base font-bold text-[#141418] dark:text-[#F3F2EE]">
              {d.noResultsTitle}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#66645E] dark:text-[#9A99A6]">
              {category === 'saved' ? d.noSavedSub : d.noResultsSub}
            </p>
            <button
              type="button"
              onClick={() => {
                onChangeQuery('');
                onChangeCategory('all');
              }}
              className="mt-5 rounded-xl bg-[#141418] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2A2A34] dark:bg-[#F3F2EE] dark:text-[#141418]"
            >
              {d.resetFilters}
            </button>
          </div>
        ) : isFiltered ? (
          <section>{renderGroupList(hits, false)}</section>
        ) : (
          <div className="space-y-8">
            {/* Tier 1: The Big 3 */}
            {tier1Hits.length > 0 && (
              <section>
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#141418] dark:text-[#F3F2EE]">
                      {d.tier1Title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#66645E] dark:text-[#9A99A6]">
                      {d.tier1Sub}
                    </p>
                  </div>
                </div>
                {renderGroupList(tier1Hits, true)}
              </section>
            )}

            {/* Tier 2: Live Staples */}
            {tier2Hits.length > 0 && (
              <section>
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#141418] dark:text-[#F3F2EE]">
                      {d.tier2Title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#66645E] dark:text-[#9A99A6]">
                      {d.tier2Sub}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-xs text-[#848179] dark:text-[#7F7E8C]">
                    {tier2Hits.length}
                  </span>
                </div>
                {renderGroupList(tier2Hits, false)}
              </section>
            )}

            {/* Tier 3: Full Archive (collapsed by default to keep default page short & scannable) */}
            {tier3Hits.length > 0 && (
              <section className="pt-2 border-t border-[#E6E4DF] dark:border-[#20202A]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#141418] dark:text-[#F3F2EE]">
                      {d.tier3Title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#66645E] dark:text-[#9A99A6]">
                      {d.tier3Sub}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setArchiveOpen((o) => !o)}
                    aria-expanded={archiveOpen}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD9D0] bg-white px-4 py-2 text-xs font-semibold text-[#141418] transition-colors hover:bg-[#F3F1EC] dark:border-[#282834] dark:bg-[#15151C] dark:text-[#F3F2EE] dark:hover:bg-[#1E1E28] whitespace-nowrap"
                  >
                    {archiveOpen ? (
                      <>
                        <span>{d.hideArchive}</span>
                        <ChevronUp className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        <span>{d.showArchive(tier3Hits.length)}</span>
                        <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>
                {archiveOpen && <div className="mt-4">{renderGroupList(tier3Hits, false)}</div>}
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
