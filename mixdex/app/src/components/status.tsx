import { Circle, CircleCheck, Contrast, type LucideIcon } from 'lucide-react';
import { mixTitle } from '../data/i18n';
import { useDisplay } from '../display';
import type { LearnStatus, MixItem } from '../types';
import { cx, Segmented } from './ui';

type StatusValue = LearnStatus | 'none';

export const STATUS_ICON: Record<StatusValue, LucideIcon> = {
  none: Circle,
  learning: Contrast,
  learned: CircleCheck,
};

const TONE: Record<StatusValue, string> = {
  none: 'text-ink-2 hover:text-ink',
  learning: 'text-warn [&_path]:fill-current',
  learned: 'text-ok',
};

const NEXT: Record<StatusValue, LearnStatus | undefined> = {
  none: 'learning',
  learning: 'learned',
  learned: undefined,
};

export function StatusIcon({ slug }: { slug: string }) {
  const { d, progress } = useDisplay();
  const status = progress[slug];
  if (!status) return null;
  const Icon = STATUS_ICON[status];
  return <Icon className={cx('size-4 shrink-0', TONE[status])} role="img" aria-label={d[status]} />;
}

export function StatusButton({ mix }: { mix: MixItem }) {
  const { d, lang, progress, setStatus } = useDisplay();
  const status: StatusValue = progress[mix.slug] ?? 'none';
  const Icon = STATUS_ICON[status];
  const label = { none: d.statusLearn, learning: d.learning, learned: d.learned }[status];
  const action = { none: d.markLearning, learning: d.markLearned, learned: d.markNone }[status];
  return (
    <button
      type="button"
      aria-label={`${label}: ${mixTitle(mix, lang)}`}
      title={action}
      onClick={() => setStatus(mix.slug, NEXT[status])}
      className={cx(
        'ctl inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-[0.8125rem] font-semibold transition-colors hover:bg-sunken active:bg-line',
        TONE[status]
      )}
    >
      <Icon className="size-[1.125rem]" aria-hidden="true" />
      {label}
    </button>
  );
}

export function StatusPicker({ mix, stretch }: { mix: MixItem; stretch?: boolean }) {
  const { d, progress, setStatus } = useDisplay();
  return (
    <Segmented<StatusValue>
      label={d.statusLabel}
      value={progress[mix.slug] ?? 'none'}
      stretch={stretch}
      onChange={(value) => setStatus(mix.slug, value === 'none' ? undefined : value)}
      options={[
        { value: 'none', label: d.statusNone, icon: STATUS_ICON.none },
        { value: 'learning', label: d.learning, icon: STATUS_ICON.learning },
        { value: 'learned', label: d.learned, icon: STATUS_ICON.learned },
      ]}
    />
  );
}
