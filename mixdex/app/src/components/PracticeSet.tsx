import { useMemo } from 'react';
import { Shuffle, SlidersHorizontal } from 'lucide-react';
import { CATALOG } from '../data/catalog';
import { BIG3_SLUGS, resolveMixes } from '../data/families';
import { mixTitle } from '../data/i18n';
import { useDisplay } from '../display';
import type { LearnStatus, MixCategory } from '../types';
import type { QueueState } from './drill';
import { STATUS_ICON, StatusIcon } from './status';
import { Chip, cx, IconButton, ScrollRow } from './ui';

const slugsOf = (category: MixCategory) =>
  CATALOG.filter((m) => m.category === category && !m.baseSlug)
    .slice(0, 8)
    .map((m) => m.slug);

const STAPLES = CATALOG.filter((m) => m.tier <= 2 && !m.baseSlug)
  .slice(0, 12)
  .map((m) => m.slug);
const KOUJOU = slugsOf('Koujou');
const KAHEN = slugsOf('Advanced');

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((s) => b.includes(s));

interface PracticeSetProps {
  queue: QueueState;
  showActive: boolean;
  canShuffle: boolean;
  customSlugs: string[];
  onChangeSet: (slugs: string[]) => void;
  onOpenPicker: () => void;
}

export function PracticeSet({
  queue,
  showActive,
  canShuffle,
  customSlugs,
  onChangeSet,
  onOpenPicker,
}: PracticeSetProps) {
  const { d, lang, progress } = useDisplay();
  const current = queue.mixes.map((m) => m.slug);

  const presets = useMemo(() => {
    const withStatus = (status: LearnStatus) =>
      CATALOG.filter((m) => progress[m.slug] === status).map((m) => m.slug);
    const base = [
      { id: 'learning', label: d.learning, slugs: withStatus('learning'), icon: STATUS_ICON.learning },
      { id: 'big3', label: d.presetBig3, slugs: BIG3_SLUGS, icon: undefined },
      { id: 'staples', label: d.presetStaples, slugs: STAPLES, icon: undefined },
      { id: 'koujou', label: d.catKoujou, slugs: KOUJOU, icon: undefined },
      { id: 'kahen', label: d.catAdvanced, slugs: KAHEN, icon: undefined },
      { id: 'learned', label: d.learned, slugs: withStatus('learned'), icon: STATUS_ICON.learned },
    ].filter((p) => p.slugs.length > 0);
    const mine = resolveMixes(customSlugs).map((m) => m.slug);
    if (mine.length === 0 || base.some((p) => sameSet(p.slugs, mine))) return base;
    return [{ id: 'mine', label: d.presetMine, slugs: mine, icon: undefined }, ...base];
  }, [d, progress, customSlugs]);

  const showShuffle = canShuffle && queue.mixes.length > 1;
  const shuffle = (className: string) =>
    showShuffle && (
      <IconButton
        label={d.shuffleSet}
        icon={Shuffle}
        onClick={queue.onShuffle}
        className={className}
      />
    );

  return (
    <aside aria-labelledby="practice-set-title" className="min-w-0 lg:sticky lg:top-20 lg:self-start">
      <div className="hidden min-h-9 items-center justify-between gap-3 lg:flex">
        <h2 id="practice-set-title" className="flex items-baseline gap-2 font-extrabold tracking-tight">
          {d.practiceSet}
          <span className="text-xs font-semibold tabular-nums text-ink-3">
            {d.mixCount(queue.mixes.length)}
          </span>
        </h2>
        {shuffle('-mr-2')}
      </div>

      <ScrollRow label={d.presetsLabel} className="lg:-mx-1 lg:mt-0 lg:flex-wrap lg:gap-y-0 lg:px-1">
        <Chip icon={SlidersHorizontal} onClick={onOpenPicker}>
          {d.pickSubset}
        </Chip>
        {presets.map((p) => (
          <Chip
            key={p.id}
            active={sameSet(p.slugs, current)}
            icon={p.icon}
            onClick={() => onChangeSet(p.slugs)}
          >
            {p.label}
          </Chip>
        ))}
        {shuffle('lg:hidden')}
      </ScrollRow>

      <p className="mt-1 truncate text-xs text-ink-2 lg:hidden">
        <span className="font-semibold">{d.mixCount(queue.mixes.length)}</span>
        <span className="ml-2">{queue.mixes.map((m) => mixTitle(m, lang)).join(', ')}</span>
      </p>

      <ol className="-mx-1 mt-3 hidden max-h-[calc(100dvh-16rem)] overflow-y-auto border-t border-line px-1 py-2 lg:block">
        {queue.mixes.map((mix, i) => {
          const active = showActive && i === queue.index;
          const label = (
            <>
              <span className="w-5 shrink-0 text-xs tabular-nums text-ink-3">{i + 1}</span>
              <span className="min-w-0 flex-1 text-sm">{mixTitle(mix, lang)}</span>
              <StatusIcon slug={mix.slug} />
            </>
          );
          const row = 'flex min-h-9 w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left';
          return (
            <li key={mix.slug}>
              {showActive ? (
                <button
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => queue.onSelect(i)}
                  className={cx(
                    row,
                    'transition-colors',
                    active ? 'bg-sunken font-bold' : 'text-ink-2 hover:bg-sunken hover:text-ink'
                  )}
                >
                  {label}
                </button>
              ) : (
                <div className={cx(row, 'text-ink-2')}>{label}</div>
              )}
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
