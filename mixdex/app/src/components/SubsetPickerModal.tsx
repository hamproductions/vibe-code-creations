import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, Check, Search, X } from 'lucide-react';
import { CATALOG } from '../data/catalog';
import { categoryLabel, getDict, mixSubtitle, mixTitle } from '../data/i18n';
import { filterMixItems } from '../utils/search';
import type { CategoryFilter, Lang } from '../types';

interface SubsetPickerModalProps {
  lang: Lang;
  initialSlugs: string[];
  pinnedSlugs: string[];
  onApply: (slugs: string[]) => void;
  onClose: () => void;
}

const PICKER_CATEGORIES: CategoryFilter[] = [
  'all',
  'Basic',
  'Advanced',
  'Koujou',
  'Language Variant',
  'Theme',
  'saved',
];

export function SubsetPickerModal({
  lang,
  initialSlugs,
  pinnedSlugs,
  onApply,
  onClose,
}: SubsetPickerModalProps) {
  const d = getDict(lang);
  const [draft, setDraft] = useState<Set<string>>(() => new Set(initialSlugs));
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<CategoryFilter>('all');

  const playableCatalog = useMemo(
    () => CATALOG.filter((m) => m.sequence.length >= 2),
    []
  );

  const visibleItems = useMemo(
    () => filterMixItems(playableCatalog, query, cat, pinnedSlugs),
    [playableCatalog, query, cat, pinnedSlugs]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const html = document.documentElement;
    const scrollbarWidth = window.innerWidth - html.clientWidth;
    const prevOverflow = html.style.overflow;
    const prevPaddingRight = html.style.paddingRight;
    html.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      html.style.paddingRight = `${scrollbarWidth}px`;
    }
    return () => {
      window.removeEventListener('keydown', onKey);
      html.style.overflow = prevOverflow;
      html.style.paddingRight = prevPaddingRight;
    };
  }, [onClose]);

  const toggleSlug = (slug: string) => {
    setDraft((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  const handleSelectVisible = () => {
    setDraft((prev) => {
      const next = new Set(prev);
      visibleItems.forEach((m) => next.add(m.slug));
      return next;
    });
  };

  const handleApply = () => {
    if (draft.size === 0) return;
    // Preserve catalog ordering
    const ordered = playableCatalog
      .filter((m) => draft.has(m.slug))
      .map((m) => m.slug);
    onApply(ordered);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subset-picker-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-2xl flex-col rounded-2xl border border-[#E6E4DF] bg-[#FAF9F6] shadow-2xl dark:border-[#262632] dark:bg-[#121218]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E6E4DF] px-5 py-4 dark:border-[#22222C]">
          <div>
            <h2
              id="subset-picker-title"
              className="text-base sm:text-lg font-bold tracking-tight text-[#141418] dark:text-[#F3F2EE]"
            >
              {d.pickerTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={d.close}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#66645E] hover:bg-[#EFECE6] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:bg-[#22222C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search + Category filter + Bulk actions */}
        <div className="border-b border-[#E6E4DF] px-5 py-3 space-y-2.5 dark:border-[#22222C]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#848179]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={d.pickerSearchPlaceholder}
              aria-label={d.pickerSearchPlaceholder}
              className="w-full rounded-xl border border-[#DCD9D0] bg-white py-2 pl-9 pr-9 text-sm text-[#141418] placeholder:text-[#8A877F] focus:border-rose-500 focus:outline-none dark:border-[#282834] dark:bg-[#171720] dark:text-[#F3F2EE]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={d.clearSearch}
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#706E67] hover:bg-[#EFECE6] dark:text-[#9A99A6] dark:hover:bg-[#22222C]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
            {PICKER_CATEGORIES.map((c) => {
              const active = cat === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCat(c)}
                  className={[
                    'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0',
                    active
                      ? 'bg-[#141418] text-white dark:bg-[#F3F2EE] dark:text-[#141418]'
                      : 'text-[#5D5B55] hover:bg-[#EFECE6] dark:text-[#A1A0AE] dark:hover:bg-[#1C1C26]',
                  ].join(' ')}
                >
                  {c === 'saved' && <Bookmark className="h-3 w-3" />}
                  {categoryLabel(c, lang)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-mono-tabular text-[#706E67] dark:text-[#9493A0]">
              {visibleItems.length} / {playableCatalog.length}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSelectVisible}
                className="font-semibold text-rose-600 hover:underline dark:text-rose-400"
              >
                {d.pickerSelectVisible}
              </button>
              <button
                type="button"
                onClick={() => setDraft(new Set())}
                className="font-medium text-[#66645E] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:text-white"
              >
                {d.pickerClear}
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable checklist */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
          {visibleItems.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#66645E] dark:text-[#9A99A6]">
              {d.noResultsTitle}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {visibleItems.map((mix) => {
                const checked = draft.has(mix.slug);
                return (
                  <button
                    key={mix.slug}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleSlug(mix.slug)}
                    className={[
                      'flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors',
                      checked
                        ? 'border-rose-500 bg-rose-50/70 dark:border-rose-500/80 dark:bg-rose-950/30'
                        : 'border-[#E6E4DF] bg-white hover:border-[#C7C3B9] dark:border-[#22222C] dark:bg-[#16161E] dark:hover:border-[#363646]',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                        checked
                          ? 'border-rose-600 bg-rose-600 text-white dark:border-rose-500 dark:bg-rose-500'
                          : 'border-[#C7C3B9] bg-white dark:border-[#3B3B4C] dark:bg-[#121218]',
                      ].join(' ')}
                    >
                      {checked && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs sm:text-sm font-bold text-[#141418] dark:text-[#F3F2EE]">
                        {mixTitle(mix, lang)}
                      </div>
                      {mixSubtitle(mix, lang) && (
                        <div className="truncate text-[11px] text-[#706E67] dark:text-[#8E8D9B]">
                          {mixSubtitle(mix, lang)}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E6E4DF] px-5 py-3.5 dark:border-[#22222C]">
          <span className="font-mono-tabular text-xs font-semibold text-[#575550] dark:text-[#A5A4B2]">
            {draft.size > 0 ? d.mixCount(draft.size) : d.pickerNeedOne}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#575550] hover:bg-[#EFECE6] dark:text-[#A5A4B2] dark:hover:bg-[#1E1E28]"
            >
              {d.close}
            </button>
            <button
              type="button"
              disabled={draft.size === 0}
              onClick={handleApply}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {draft.size > 0 ? d.pickerApply(draft.size) : d.pickerNeedOne}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
