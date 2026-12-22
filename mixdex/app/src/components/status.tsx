import { CircleCheck, Contrast, type LucideIcon } from 'lucide-react';
import { mixTitle } from '../data/i18n';
import { useDisplay } from '../display';
import type { LearnStatus, MixItem } from '../types';
import { cx } from './ui';

const STATUSES: LearnStatus[] = ['learning', 'learned'];

export const STATUS_ICON: Record<LearnStatus, LucideIcon> = {
  learning: Contrast,
  learned: CircleCheck,
};

const TEXT: Record<LearnStatus, string> = {
  learning: 'text-warn [&_path]:fill-current',
  learned: 'text-ok',
};

const ACTIVE: Record<LearnStatus, string> = {
  learning: 'border-warn bg-warn-tint',
  learned: 'border-ok bg-ok-tint',
};

export function StatusIcon({ slug }: { slug: string }) {
  const { d, progress } = useDisplay();
  const status = progress[slug];
  if (!status) return null;
  const Icon = STATUS_ICON[status];
  return <Icon className={cx('size-4 shrink-0', TEXT[status])} role="img" aria-label={d[status]} />;
}

export function StatusButtons({ mix, dense = false }: { mix: MixItem; dense?: boolean }) {
  const { d, lang, progress, setStatus } = useDisplay();
  const title = mixTitle(mix, lang);
  return (
    <div role="group" aria-label={`${d.statusLabel}: ${title}`} className="flex shrink-0 gap-1">
      {STATUSES.map((status) => {
        const active = progress[mix.slug] === status;
        const Icon = STATUS_ICON[status];
        return (
          <button
            key={status}
            type="button"
            aria-pressed={active}
            aria-label={`${d[status]}: ${title}`}
            onClick={() => setStatus(mix.slug, active ? undefined : status)}
            className="group ctl inline-flex items-center rounded-lg"
          >
            <span
              className={cx(
                'inline-flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[0.8125rem] font-semibold transition-colors',
                active
                  ? cx(ACTIVE[status], TEXT[status])
                  : 'border-line bg-surface text-ink-2 group-hover:border-edge group-hover:text-ink'
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              <span className={dense ? 'max-md:hidden' : undefined}>{d[status]}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
