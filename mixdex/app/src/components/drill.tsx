import type { ReactNode } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { mixSubtitle, mixTitle } from '../data/i18n';
import { useDisplay } from '../display';
import type { MixItem } from '../types';
import { cx, IconButton, ProgressBar } from './ui';

export interface QueueState {
  mixes: MixItem[];
  index: number;
  done: Set<string>;
  onSelect: (index: number) => void;
  onShuffle: () => void;
}

export function QueueNav({ mixes, index, onSelect }: QueueState) {
  const { d, lang, progress } = useDisplay();
  const statusText = (slug: string) => (progress[slug] ? ` (${d[progress[slug]]})` : '');
  const total = mixes.length;
  const step = (delta: number) => onSelect((index + delta + total) % total);
  return (
    <div className="flex shrink-0 items-center">
      <IconButton label={d.prevMix} icon={ChevronLeft} onClick={() => step(-1)} />
      <div className="ctl relative flex items-center gap-1 rounded-lg px-1 text-sm font-semibold tabular-nums has-focus-visible:outline-2 has-focus-visible:outline-accent">
        <span aria-hidden="true">
          {index + 1} / {total}
        </span>
        <ChevronDown className="size-3.5 text-ink-3" aria-hidden="true" />
        <select
          aria-label={d.jumpToMix}
          value={index}
          onChange={(e) => onSelect(Number(e.target.value))}
          className="absolute inset-0 size-full cursor-pointer text-base text-ink opacity-0"
        >
          {mixes.map((mix, i) => (
            <option key={mix.slug} value={i}>
              {`${i + 1}. ${mixTitle(mix, lang)}${statusText(mix.slug)}`}
            </option>
          ))}
        </select>
      </div>
      <IconButton label={d.nextMix} icon={ChevronRight} onClick={() => step(1)} />
    </div>
  );
}

export function DrillCard({
  progress,
  header,
  dock,
  children,
}: {
  progress: { value: number; total: number };
  header: ReactNode;
  dock?: ReactNode;
  children: ReactNode;
}) {
  const { d } = useDisplay();
  return (
    <section className="-mx-4 border-y border-line bg-surface sm:mx-0 sm:rounded-xl sm:border">
      <div className="overflow-hidden sm:rounded-t-xl">
        <ProgressBar label={d.progressLabel} value={progress.value} total={progress.total} />
      </div>
      <div className="space-y-4 px-4 pb-5 pt-3 sm:space-y-5 sm:px-6 sm:pt-4">
        {header}
        {children}
      </div>
      {dock && (
        <div data-drill-dock className="sticky bottom-[var(--tabbar)] z-10 border-t border-line bg-surface px-4 py-2.5 sm:rounded-b-xl sm:px-6 md:bottom-0">
          {dock}
        </div>
      )}
    </section>
  );
}

export function MixHeader({
  mix,
  queue,
  children,
}: {
  mix: MixItem;
  queue: QueueState;
  children?: ReactNode;
}) {
  const { lang } = useDisplay();
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
      <div className="min-w-0 flex-1 basis-32 py-1">
        <h2
          tabIndex={-1}
          data-drill-heading
          className="rounded text-xl font-extrabold leading-tight tracking-tight text-balance"
        >
          {mixTitle(mix, lang)}
        </h2>
        <p lang={lang === 'en' ? 'ja' : 'en'} className="mt-0.5 text-xs text-ink-3">
          {mixSubtitle(mix, lang)}
        </p>
      </div>
      <div className="-mr-2 flex items-center">
        {queue.mixes.length > 1 && <QueueNav {...queue} />}
        {children}
      </div>
    </div>
  );
}

export function DrillResult({
  title,
  detail,
  status,
  children,
}: {
  title: string;
  detail: string;
  status?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-1 py-6 text-center">
      <span className="mb-2 flex size-10 items-center justify-center rounded-full bg-ok-tint text-ok">
        <Check className="size-5 stroke-[3]" aria-hidden="true" />
      </span>
      <div role="status">
        <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
        <p className="mt-1 text-sm tabular-nums text-ink-2">{detail}</p>
      </div>
      {status && <div className="mt-3">{status}</div>}
      <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  );
}

const TONE = {
  idle: 'border-edge/60 bg-surface hover:border-ink active:bg-sunken',
  right: 'border-ok bg-ok-tint',
  wrong: 'border-accent bg-accent-tint',
  hint: 'border-warn bg-warn-tint',
  faded: 'border-line bg-surface text-ink-3',
};

export function AnswerButton({
  index,
  tone,
  disabled,
  onClick,
  children,
}: {
  index: number;
  tone: keyof typeof TONE;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'flex min-h-14 items-center gap-3 rounded-lg border px-3.5 py-2 text-left transition-colors',
        TONE[tone]
      )}
    >
      <span
        aria-hidden="true"
        className="hidden w-4 shrink-0 text-sm font-semibold tabular-nums opacity-70 md:pointer-fine:block"
      >
        {index + 1}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
      {tone === 'right' && <Check className="size-5 shrink-0 text-ok" aria-hidden="true" />}
      {tone === 'wrong' && <X className="size-5 shrink-0 text-accent" aria-hidden="true" />}
    </button>
  );
}

export function KeyTip({ children, keys }: { children?: ReactNode; keys: string }) {
  return (
    <p className={cx('text-xs text-ink-3', !children && 'hidden md:pointer-fine:block')}>
      {children}
      <span className="hidden md:pointer-fine:inline"> {keys}</span>
    </p>
  );
}
