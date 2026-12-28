import { useState, type ReactNode } from 'react';
import { Check, ChevronDown, Copy, ExternalLink, QrCode as QrIcon, TriangleAlert } from 'lucide-react';
import { getFamilyVariants } from '../data/catalog';
import { mixTitle } from '../data/i18n';
import type { MixRhythm } from '../data/rhythm';
import { useDisplay } from '../display';
import { useCopy } from '../hooks/useCopy';
import type { MixItem } from '../types';
import { formatChantPlainText } from '../utils/practiceLogic';
import { ScriptToggle, SoundToggle } from './controls';
import { QrModal } from './QrModal';
import { Button, Chip } from './ui';

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-t border-line">
      <summary className="ctl flex list-none items-center justify-between py-2 text-sm font-bold [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-3 pb-4">{children}</div>
    </details>
  );
}

function Fact({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-semibold text-ink-3">{title}</h3>
      {children}
    </div>
  );
}

/** Everything about a MIX that is not needed while learning it. */
export function MixAbout({
  mix,
  rhythm,
  ending,
  onSelectMix,
}: {
  mix: MixItem;
  rhythm: MixRhythm | undefined;
  ending: boolean;
  onSelectMix: (mix: MixItem) => void;
}) {
  const { d, lang, scriptMode, oshiName } = useDisplay();
  const [copyState, copy] = useCopy();
  const [qrOpen, setQrOpen] = useState(false);
  const variants = getFamilyVariants(mix.slug);
  const trigger = lang === 'ja' ? mix.triggerContextJa || mix.triggerContext : mix.triggerContext;
  const copyIcon = copyState === 'copied' ? Check : copyState === 'failed' ? TriangleAlert : Copy;
  const copyLabel = copyState === 'copied' ? d.copied : copyState === 'failed' ? d.copyFailed : d.copyChant;

  return (
    <div>
      {(trigger || variants.length > 1) && (
        <div className="space-y-4 border-t border-line py-4">
          {trigger && (
            <Fact title={d.whenItHits}>
              <p className="text-sm">{trigger}</p>
            </Fact>
          )}
          {variants.length > 1 && (
            <Fact title={d.variantsHeading}>
              <div role="group" aria-label={d.variantsHeading} className="flex flex-wrap gap-x-1.5">
                {variants.map((v) => (
                  <Chip key={v.id} active={v.id === mix.id} onClick={() => onSelectMix(v)}>
                    {mixTitle(v, lang)}
                  </Chip>
                ))}
              </div>
            </Fact>
          )}
        </div>
      )}
      <Fold title={d.displaySettings}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ScriptToggle />
          <SoundToggle />
        </div>
      </Fold>
      <Fold key={mix.id} title={d.sourcesAndNotes}>
        <div className="space-y-3 text-sm leading-relaxed text-ink-2">
          {rhythm && <p>{d.rhythmTip}</p>}
          {rhythm && !rhythm.takenFrom && (
            <p>{d.rhythmSource(rhythm.takes, rhythm.beats / 4, rhythm.bpmRange)}</p>
          )}
          {rhythm && ending && !rhythm.takenFrom && rhythm.ending?.takenFrom && <p>{d.endingWritten}</p>}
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
      </Fold>
      <div className="flex gap-2 border-t border-line pt-4">
        <Button aria-label={copyLabel} icon={copyIcon} onClick={() => void copy(formatChantPlainText(mix, scriptMode, oshiName, true))}>
          <span role="status">{copyLabel}</span>
        </Button>
        <Button icon={QrIcon} onClick={() => setQrOpen(true)}>
          {d.share}
        </Button>
      </div>
      {rhythm && (
        <p className="pt-4 text-xs leading-relaxed text-ink-3">
          {rhythm.written && (
            <>
              {d.rhythmWritten}{' '}
              <a
                href={rhythm.written}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-accent underline underline-offset-4"
              >
                {d.rhythmPage}
              </a>{' '}
            </>
          )}
          {d.voiceCredit}
        </p>
      )}
      {qrOpen && <QrModal mix={mix} onClose={() => setQrOpen(false)} />}
    </div>
  );
}
