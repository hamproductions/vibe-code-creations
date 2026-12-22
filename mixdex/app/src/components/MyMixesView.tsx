import { useEffect, useMemo, useRef } from 'react';
import { Play } from 'lucide-react';
import { CATALOG } from '../data/catalog';
import { useDisplay } from '../display';
import { searchMixes } from '../utils/search';
import type { CodexDensity, LearnStatus } from '../types';
import { LibraryToolbar } from './LibraryToolbar';
import { MixList, type MixActions } from './MixList';
import { Button, EmptyState } from './ui';

interface MyMixesViewProps {
  density: CodexDensity;
  onChangeDensity: (density: CodexDensity) => void;
  query: string;
  onChangeQuery: (query: string) => void;
  onBrowse: () => void;
  onPractice: (slugs: string[]) => void;
  onClear: () => void;
  actions: MixActions;
}

export function MyMixesView({
  density,
  onChangeDensity,
  query,
  onChangeQuery,
  onBrowse,
  onPractice,
  onClear,
  actions,
}: MyMixesViewProps) {
  const { d, progress } = useDisplay();
  const withStatus = (status: LearnStatus) => CATALOG.filter((m) => progress[m.slug] === status);
  const learning = useMemo(() => withStatus('learning'), [progress]);
  const learned = useMemo(() => withStatus('learned'), [progress]);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownProgress = useRef(progress);
  useEffect(() => {
    if (shownProgress.current === progress) return;
    shownProgress.current = progress;
    if (document.activeElement === document.body) headingRef.current?.focus({ preventScroll: true });
  }, [progress]);
  const heading = (
    <h1 ref={headingRef} tabIndex={-1} className="w-fit rounded text-2xl font-extrabold tracking-tight">
      {d.navMine}
    </h1>
  );

  if (learning.length + learned.length === 0) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-5 sm:px-6 md:pt-8">
        {heading}
        <EmptyState title={d.mineEmptyTitle} body={d.mineEmpty}>
          <Button variant="primary" onClick={onBrowse}>
            {d.mineBrowse}
          </Button>
        </EmptyState>
      </div>
    );
  }

  const sections = [
    { status: 'learning' as const, mixes: learning, cta: d.practiceThis, variant: 'primary' as const },
    { status: 'learned' as const, mixes: learned, cta: d.review, variant: 'secondary' as const },
  ].map((section) => ({ ...section, items: searchMixes(section.mixes, query) }));
  const searching = query.trim().length > 0;
  const nothingFound = searching && sections.every((s) => s.items.length === 0);

  return (
    <>
      <LibraryToolbar
        query={query}
        onChangeQuery={onChangeQuery}
        density={density}
        onChangeDensity={onChangeDensity}
      />
      <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-5 sm:px-6 md:pt-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
          <div>
            {heading}
            <p role="status" className="mt-1 text-sm tabular-nums text-ink-2">
              {d.progressSummary(learning.length, learned.length)}
            </p>
          </div>
          <Button variant="ghost" className="-mx-3.5 md:mx-0" onClick={onClear}>
            {d.clearProgress}
          </Button>
        </div>

        {nothingFound ? (
          <EmptyState title={d.noResultsTitle} body={d.noResultsSub}>
            <Button onClick={() => onChangeQuery('')}>{d.clearSearch}</Button>
          </EmptyState>
        ) : (
          <div className="space-y-10">
            {sections.map(({ status, mixes, items, cta, variant }) => {
              const isEmptyLearning = status === 'learning' && mixes.length === 0 && !searching;
              if (items.length === 0 && !isEmptyLearning) return null;
              return (
                <section key={status} aria-labelledby={`mine-${status}`}>
                  <div className="mb-3 flex items-center justify-between gap-4">
                    <h2
                      id={`mine-${status}`}
                      className="flex items-baseline gap-2 text-xl font-extrabold tracking-tight"
                    >
                      {d[status]}
                      <span className="text-sm font-semibold tabular-nums text-ink-3">
                        {items.length}
                      </span>
                    </h2>
                    {items.length > 0 && (
                      <Button
                        variant={variant}
                        icon={Play}
                        aria-label={`${cta}: ${d[status]}`}
                        onClick={() => onPractice(items.map(({ mix }) => mix.slug))}
                      >
                        {cta}
                      </Button>
                    )}
                  </div>
                  {isEmptyLearning ? (
                    <p className="text-sm text-ink-2">{d.noneLearning}</p>
                  ) : (
                    <MixList items={items} density={density} actions={actions} />
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
