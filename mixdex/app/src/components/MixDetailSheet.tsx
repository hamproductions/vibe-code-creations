import { useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Play,
  QrCode as QrIcon,
  TriangleAlert,
} from 'lucide-react';
import { getFamilyVariants } from '../data/catalog';
import { dexNumber } from '../data/families';
import { categoryLabel, mixSubtitle, mixTitle } from '../data/i18n';
import { useDisplay } from '../display';
import { useCopy } from '../hooks/useCopy';
import { formatChantPlainText, hasOshiSlot } from '../utils/practiceLogic';
import type { MixItem } from '../types';
import { ChantLines, StarterCall } from './chant';
import { ScriptToggle } from './controls';
import { timingLabel } from './MixList';
import { QrModal } from './QrModal';
import { Button, Chip, cx, Dialog, ScrollRow } from './ui';

interface MixDetailSheetProps {
  mix: MixItem;
  isPinned: boolean;
  onTogglePin: (slug: string) => void;
  onSelectMix: (mix: MixItem) => void;
  onStartPractice: (mix: MixItem) => void;
  onClose: () => void;
}

export function MixDetailSheet({
  mix,
  isPinned,
  onTogglePin,
  onSelectMix,
  onStartPractice,
  onClose,
}: MixDetailSheetProps) {
  const { d, lang, scriptMode, oshiName, setOshiName } = useDisplay();
  const [copyState, copy] = useCopy();
  const [qrOpen, setQrOpen] = useState(false);

  const variants = getFamilyVariants(mix.slug);
  const timing = timingLabel(mix, d);
  const trigger = lang === 'ja' ? mix.triggerContextJa || mix.triggerContext : mix.triggerContext;
  const copyLabel =
    copyState === 'copied' ? d.copied : copyState === 'failed' ? d.copyFailed : d.copyChant;

  const copyIcon = copyState === 'copied' ? Check : copyState === 'failed' ? TriangleAlert : Copy;
  const labelClass = 'max-sm:sr-only';

  return (
    <Dialog
      variant="side"
      title={mixTitle(mix, lang)}
      subtitle={mixSubtitle(mix, lang)}
      subtitleLang={lang === 'en' ? 'ja' : 'en'}
      onClose={onClose}
      meta={
        <div className="mb-1 flex flex-wrap gap-x-3 text-xs text-ink-3">
          <span className="font-bold tabular-nums text-ink-2">{dexNumber(mix)}</span>
          <span>{categoryLabel(mix.category, lang)}</span>
          {timing && <span>{timing}</span>}
          {mix.baisoku >= 2 && <span className="font-bold text-ink-2">{d.baisoku(mix.baisoku)}</span>}
        </div>
      }
      footer={
        <div className="flex gap-2">
          <Button
            variant="primary"
            icon={Play}
            onClick={() => onStartPractice(mix)}
            className="max-sm:flex-1"
          >
            {d.practiceThis}
          </Button>
          <Button
            icon={Bookmark}
            aria-pressed={isPinned}
            onClick={() => onTogglePin(mix.slug)}
            className={cx(isPinned && 'text-accent [&>svg]:fill-current')}
          >
            <span className={labelClass}>{isPinned ? d.pinnedToList : d.pinToList}</span>
          </Button>
          <Button
            icon={copyIcon}
            onClick={() => void copy(formatChantPlainText(mix, scriptMode, oshiName, true))}
          >
            <span role="status" className={labelClass}>
              {copyLabel}
            </span>
          </Button>
          <Button icon={QrIcon} onClick={() => setQrOpen(true)}>
            <span className={labelClass}>{d.share}</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-6 px-4 py-5 sm:px-6">
        <div className="space-y-3">
          {variants.length > 1 && (
            <ScrollRow label={d.variantsHeading} className="sm:-mx-1 sm:flex-wrap sm:px-1">
              {variants.map((v) => (
                <Chip key={v.id} active={v.id === mix.id} onClick={() => onSelectMix(v)}>
                  {mixTitle(v, lang)}
                </Chip>
              ))}
            </ScrollRow>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            {trigger && (
              <p className="text-sm">
                <span className="block text-xs font-semibold text-ink-3">{d.whenItHits}</span>
                {trigger}
              </p>
            )}
            <ScriptToggle />
          </div>
          {hasOshiSlot(mix) && (
            <label className="block max-w-xs text-xs font-semibold text-ink-3">
              {d.oshiLabel}
              <input
                type="text"
                value={oshiName}
                onChange={(e) => setOshiName(e.target.value)}
                placeholder={d.oshiPlaceholder}
                className="ctl mt-1 block w-full rounded-lg border border-edge bg-surface px-3 text-base font-normal text-ink placeholder:text-ink-3 md:text-sm"
              />
            </label>
          )}
        </div>

        <div className="space-y-5 border-t border-line pt-5">
          <StarterCall mix={mix} />
          <ChantLines tokens={mix.sequence} readings={mix.reading} layout={mix.layout} />
          {mix.extension.length > 0 && (
            <div>
              <div className="mb-2 flex gap-3 text-xs font-bold text-accent">
                {d.optionalEnding}
                {mix.extTiming > 0 && (
                  <span className="font-semibold text-ink-3">{d.bars(mix.extTiming)}</span>
                )}
              </div>
              <ChantLines
                tokens={mix.extension}
                readings={mix.extReading}
                layout={mix.extLayout}
              />
            </div>
          )}
        </div>

        {(mix.notes.length > 0 || mix.references.length > 0) && (
          <details key={mix.id} className="group border-t border-line">
            <summary className="ctl flex list-none items-center justify-between py-2 text-sm font-bold [&::-webkit-details-marker]:hidden">
              {d.sourcesAndNotes}
              <ChevronDown
                className="size-4 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="space-y-3 pb-2 text-sm leading-relaxed text-ink-2">
              {mix.notes.map((note) => (
                <p key={note} lang="en" className="max-w-prose">
                  {note}
                </p>
              ))}
              {mix.references.length > 0 && (
                <ul>
                  {mix.references.map((ref) => (
                    <li key={ref.url}>
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ctl inline-flex items-center gap-2 rounded font-semibold text-accent underline-offset-4 hover:underline"
                      >
                        <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                        {ref.title}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        )}
      </div>
      {qrOpen && <QrModal mix={mix} onClose={() => setQrOpen(false)} />}
    </Dialog>
  );
}
