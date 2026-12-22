import { useMemo, useState } from 'react';
import { Bookmark, Check } from 'lucide-react';
import { CATALOG } from '../data/catalog';
import { categoryLabel, mixSubtitle, mixTitle } from '../data/i18n';
import { useDisplay } from '../display';
import { filterMixItems } from '../utils/search';
import type { CategoryFilter } from '../types';
import { Button, Chip, cx, Dialog, EmptyState, ScrollRow, SearchField } from './ui';

const CATEGORIES: CategoryFilter[] = [
  'all',
  'saved',
  'Basic',
  'Advanced',
  'Koujou',
  'Language Variant',
  'Theme',
];

interface SubsetPickerModalProps {
  initialSlugs: string[];
  pinnedSlugs: string[];
  onApply: (slugs: string[]) => void;
  onClose: () => void;
}

export function SubsetPickerModal({
  initialSlugs,
  pinnedSlugs,
  onApply,
  onClose,
}: SubsetPickerModalProps) {
  const { d, lang } = useDisplay();
  const [draft, setDraft] = useState<Set<string>>(() => new Set(initialSlugs));
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');

  const visible = useMemo(
    () => filterMixItems(CATALOG, query, category, pinnedSlugs),
    [query, category, pinnedSlugs]
  );
  const allVisibleSelected = visible.length > 0 && visible.every((m) => draft.has(m.slug));

  const setSelected = (slugs: string[], selected: boolean) => {
    setDraft((prev) => {
      const next = new Set(prev);
      for (const slug of slugs) {
        if (selected) next.add(slug);
        else next.delete(slug);
      }
      return next;
    });
  };

  return (
    <Dialog
      title={d.pickerTitle}
      onClose={onClose}
      className="h-[92dvh] sm:h-[86dvh] sm:max-w-2xl"
      footer={
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="text-sm font-semibold tabular-nums text-ink-2">
            {draft.size > 0 ? d.pickerSelected(draft.size) : d.pickerNeedOne}
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              {d.cancel}
            </Button>
            <Button
              variant="primary"
              disabled={draft.size === 0}
              onClick={() => onApply(CATALOG.filter((m) => draft.has(m.slug)).map((m) => m.slug))}
            >
              {d.pickerApply}
            </Button>
          </div>
        </div>
      }
    >
      <div className="sticky top-0 z-10 border-b border-line bg-canvas px-4 pt-3 sm:px-6">
        <SearchField label={d.pickerSearchPlaceholder} value={query} onChange={setQuery} />
        <ScrollRow label={d.catLabel} className="mt-1.5 sm:-mx-6 sm:px-6">
          {CATEGORIES.map((cat) => (
            <Chip
              key={cat}
              active={category === cat}
              icon={cat === 'saved' ? Bookmark : undefined}
              onClick={() => setCategory(cat)}
            >
              {categoryLabel(cat, lang)}
            </Chip>
          ))}
        </ScrollRow>
        <div className="-mx-2 flex justify-between">
          <Button
            variant="ghost"
            className="px-2"
            disabled={visible.length === 0}
            onClick={() => setSelected(visible.map((m) => m.slug), !allVisibleSelected)}
          >
            {allVisibleSelected ? d.pickerDeselectVisible : d.pickerSelectVisible} ({visible.length})
          </Button>
          <Button
            variant="ghost"
            className="px-2"
            aria-disabled={draft.size === 0}
            onClick={() => setDraft(new Set())}
          >
            {d.pickerClear}
          </Button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="px-4 sm:px-6">
          {category === 'saved' && pinnedSlugs.length === 0 ? (
            <EmptyState title={d.bookmarksEmptyTitle} body={d.bookmarksEmpty} />
          ) : (
            <EmptyState title={d.noResultsTitle} body={d.noResultsSub} />
          )}
        </div>
      ) : (
        <ul className="px-2 py-2 sm:grid sm:grid-cols-2 sm:gap-x-2 sm:px-4">
          {visible.map((mix) => {
            const checked = draft.has(mix.slug);
            return (
              <li key={mix.slug}>
                <label
                  className={cx(
                    'flex min-h-14 items-center gap-3 rounded-lg px-2 py-1.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-accent',
                    checked ? 'bg-sunken' : 'hover:bg-sunken/60'
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => setSelected([mix.slug], !checked)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={cx(
                      'flex size-5 shrink-0 items-center justify-center rounded border',
                      checked ? 'border-ink bg-ink text-canvas' : 'border-edge bg-surface'
                    )}
                  >
                    {checked && <Check className="size-3.5 stroke-[3]" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold leading-snug">
                      {mixTitle(mix, lang)}
                    </span>
                    <span
                      lang={lang === 'en' ? 'ja' : 'en'}
                      className="block truncate text-xs text-ink-3"
                    >
                      {mixSubtitle(mix, lang)}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}
