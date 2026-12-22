import { useEffect, useRef } from 'react';
import { Play } from 'lucide-react';
import { resolveMixes } from '../data/families';
import { useDisplay } from '../display';
import { searchMixes } from '../utils/search';
import type { CodexDensity } from '../types';
import { LibraryToolbar } from './LibraryToolbar';
import { MixList, type MixActions } from './MixList';
import { Button, EmptyState } from './ui';

interface BookmarksViewProps {
  density: CodexDensity;
  onChangeDensity: (density: CodexDensity) => void;
  query: string;
  onChangeQuery: (query: string) => void;
  onBrowse: () => void;
  onPracticeAll: () => void;
  onClear: () => void;
  actions: MixActions;
}

export function BookmarksView({
  density,
  onChangeDensity,
  query,
  onChangeQuery,
  onBrowse,
  onPracticeAll,
  onClear,
  actions,
}: BookmarksViewProps) {
  const { d } = useDisplay();
  const mixes = resolveMixes(actions.pinnedSlugs);
  const items = searchMixes(mixes, query);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownCount = useRef(mixes.length);
  useEffect(() => {
    if (shownCount.current === mixes.length) return;
    shownCount.current = mixes.length;
    if (document.activeElement === document.body) headingRef.current?.focus({ preventScroll: true });
  }, [mixes.length]);
  const heading = (
    <h1 ref={headingRef} tabIndex={-1} className="w-fit rounded text-2xl font-extrabold tracking-tight">
      {d.navBookmarks}
    </h1>
  );

  if (mixes.length === 0) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-5 sm:px-6 md:pt-8">
        {heading}
        <EmptyState title={d.bookmarksEmptyTitle} body={d.bookmarksEmpty}>
          <Button variant="primary" onClick={onBrowse}>
            {d.bookmarksBrowse}
          </Button>
        </EmptyState>
      </div>
    );
  }

  return (
    <>
      <LibraryToolbar
        query={query}
        onChangeQuery={onChangeQuery}
        density={density}
        onChangeDensity={onChangeDensity}
      />
      <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-5 sm:px-6 md:pt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            {heading}
            <p role="status" className="mt-1 text-sm text-ink-2">
              {query.trim()
                ? d.resultCount(items.length, mixes.length)
                : d.mixCount(mixes.length)}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClear}>
              {d.bookmarksClear}
            </Button>
            <Button variant="primary" icon={Play} onClick={onPracticeAll}>
              {d.bookmarksPractice}
            </Button>
          </div>
        </div>
        {items.length === 0 ? (
          <EmptyState title={d.noResultsTitle} body={d.noResultsSub}>
            <Button onClick={() => onChangeQuery('')}>{d.clearSearch}</Button>
          </EmptyState>
        ) : (
          <MixList items={items} density={density} actions={actions} />
        )}
      </div>
    </>
  );
}
