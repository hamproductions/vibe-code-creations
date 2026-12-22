import { Play } from 'lucide-react';
import { dexNumber, versionCount } from '../data/families';
import { categoryLabel, mixSubtitle, mixTitle, type I18nDict } from '../data/i18n';
import { useDisplay } from '../display';
import { CLAP_TOKEN } from '../data/parse';
import { applyOshiName, previewLines } from '../utils/practiceLogic';
import type { CodexDensity, MixItem } from '../types';
import { StatusButtons } from './status';
import { cx, IconButton } from './ui';

export interface MixListItem {
  mix: MixItem;
  snippet?: { jp: string; ro: string };
}

export interface MixActions {
  onOpenMix: (mix: MixItem) => void;
  onQuickPractice: (mix: MixItem) => void;
}

export function timingLabel(mix: MixItem, d: I18nDict): string {
  if (mix.timingOptions?.length) return d.barsRange(mix.timingOptions);
  return mix.timing > 0 ? d.bars(mix.timing) : '';
}

function PreviewText({ mix, snippet }: MixListItem) {
  const { d, scriptMode, oshiName } = useDisplay();
  const lines = snippet
    ? { jp: applyOshiName(snippet.jp, oshiName), ro: applyOshiName(snippet.ro, oshiName) }
    : previewLines(mix, oshiName);
  return (
    <span className="block min-w-0">
      {snippet && <span className="text-xs font-semibold text-accent">{d.matchedInChant}</span>}
      {scriptMode !== 'romaji' && (
        <span lang="ja" className="block truncate font-jp text-[0.9375rem] font-bold leading-snug">
          {lines.jp}
        </span>
      )}
      {scriptMode !== 'jp' && (
        <span
          className={cx(
            'block truncate',
            scriptMode === 'romaji' ? 'text-[0.9375rem] font-bold leading-snug' : 'text-xs text-ink-2'
          )}
        >
          {lines.ro.replaceAll(CLAP_TOKEN, d.clap)}
        </span>
      )}
    </span>
  );
}

function MixMeta({ mix }: { mix: MixItem }) {
  const { d, lang } = useDisplay();
  const timing = timingLabel(mix, d);
  const versions = versionCount(mix);
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-3">
      <span className="font-bold tabular-nums text-ink-2">{dexNumber(mix)}</span>
      <span>{categoryLabel(mix.category, lang)}</span>
      {timing && <span>{timing}</span>}
      {versions > 1 && <span>{d.versions(versions)}</span>}
    </div>
  );
}

export function RowActions({
  mix,
  actions,
  dense,
}: {
  mix: MixItem;
  actions: MixActions;
  dense?: boolean;
}) {
  const { d, lang } = useDisplay();
  return (
    <div className="relative z-10 flex shrink-0 items-center justify-between gap-1">
      <StatusButtons mix={mix} dense={dense} />
      <IconButton
        label={`${d.practiceThis}: ${mixTitle(mix, lang)}`}
        icon={Play}
        onClick={() => actions.onQuickPractice(mix)}
      />
    </div>
  );
}

export const OPEN_BUTTON =
  'text-left after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent';

function MixCard({ mix, snippet, actions }: MixListItem & { actions: MixActions }) {
  const { lang } = useDisplay();
  const trigger = lang === 'ja' ? mix.triggerContextJa || mix.triggerContext : mix.triggerContext;
  return (
    <li className="relative flex flex-col rounded-xl border border-line bg-surface p-4 pb-2 transition-colors hover:border-edge">
      <MixMeta mix={mix} />
      <h3 className="mt-1.5 text-base font-extrabold leading-snug tracking-tight">
        <button type="button" onClick={() => actions.onOpenMix(mix)} className={OPEN_BUTTON}>
          {mixTitle(mix, lang)}
        </button>
      </h3>
      {mixSubtitle(mix, lang) && (
        <p lang={lang === 'en' ? 'ja' : 'en'} className="truncate text-xs text-ink-3">
          {mixSubtitle(mix, lang)}
        </p>
      )}
      <div className="mt-3">
        <PreviewText mix={mix} snippet={snippet} />
      </div>
      {trigger && <p className="mt-2 text-xs text-ink-2">{trigger}</p>}
      <div className="-mr-2 mt-auto pt-2">
        <RowActions mix={mix} actions={actions} />
      </div>
    </li>
  );
}

function MixRow({ mix, snippet, actions }: MixListItem & { actions: MixActions }) {
  const { lang } = useDisplay();
  return (
    <li className="relative flex items-center gap-2 py-2 pl-3 pr-1 transition-colors hover:bg-surface sm:gap-4 sm:pr-2">
      <div className="grid min-w-0 flex-1 gap-x-6 gap-y-1 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-center">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold">
            <button type="button" onClick={() => actions.onOpenMix(mix)} className={OPEN_BUTTON}>
              {mixTitle(mix, lang)}
            </button>
          </h3>
          <MixMeta mix={mix} />
        </div>
        <PreviewText mix={mix} snippet={snippet} />
      </div>
      <RowActions mix={mix} actions={actions} dense />
    </li>
  );
}

export function MixList({
  items,
  density,
  actions,
}: {
  items: MixListItem[];
  density: CodexDensity;
  actions: MixActions;
}) {
  if (density === 'compact') {
    return (
      <ul className="divide-y divide-line border-y border-line">
        {items.map((item) => (
          <MixRow key={item.mix.slug} {...item} actions={actions} />
        ))}
      </ul>
    );
  }
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <MixCard key={item.mix.slug} {...item} actions={actions} />
      ))}
    </ul>
  );
}
