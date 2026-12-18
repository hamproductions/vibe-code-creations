import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Play,
  QrCode as QrIcon,
  X,
} from 'lucide-react';
import { getFamilyVariants } from '../data/catalog';
import { categoryLabel, getDict, mixSubtitle, mixTitle } from '../data/i18n';
import { formatChantPlainText, hasOshiSlot } from '../utils/practiceLogic';
import type { Lang, MixItem, ScriptMode } from '../types';
import { ChantDisplay } from './ChantDisplay';
import { QrModal } from './QrModal';

interface MixDetailSheetProps {
  mix: MixItem;
  lang: Lang;
  scriptMode: ScriptMode;
  onChangeScriptMode: (mode: ScriptMode) => void;
  oshiName: string;
  onChangeOshiName: (name: string) => void;
  isPinned: boolean;
  onTogglePin: (slug: string) => void;
  onSelectMix: (mix: MixItem) => void;
  onStartPractice: (mix: MixItem) => void;
  onClose: () => void;
}

export function MixDetailSheet({
  mix,
  lang,
  scriptMode,
  onChangeScriptMode,
  oshiName,
  onChangeOshiName,
  isPinned,
  onTogglePin,
  onSelectMix,
  onStartPractice,
  onClose,
}: MixDetailSheetProps) {
  const d = getDict(lang);
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const variants = getFamilyVariants(mix.slug);
  const showOshiInput = hasOshiSlot(mix);
  const timingText = mix.timingOptions?.length
    ? d.barsRange(mix.timingOptions)
    : mix.timing > 0
      ? d.bars(mix.timing)
      : '';
  const triggerText = lang === 'ja' ? mix.triggerContextJa || mix.triggerContext : mix.triggerContext;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (qrOpen) setQrOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, qrOpen]);

  const handleCopy = async () => {
    const text = formatChantPlainText(mix, scriptMode, oshiName, true);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mix-sheet-title"
      onClick={onClose}
    >
      <div
        className="relative flex h-full w-full max-w-2xl flex-col bg-[#FAF9F6] shadow-2xl dark:bg-[#111116] sm:border-l sm:border-[#E6E4DF] dark:sm:border-[#24242E]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar inside sheet */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E4DF] px-5 py-4 sm:px-7 sm:py-5 dark:border-[#24242E]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[#66645E] dark:text-[#9A99A6]">
              <span className="font-mono-tabular">#{String(mix.order + 1).padStart(3, '0')}</span>
              <span aria-hidden="true">·</span>
              <span>{categoryLabel(mix.category, lang)}</span>
              {timingText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{timingText}</span>
                </>
              )}
              {mix.baisoku >= 2 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-rose-600 dark:text-rose-400">
                    {d.baisoku(mix.baisoku)}
                  </span>
                </>
              )}
            </div>
            <h2
              id="mix-sheet-title"
              className="mt-1 text-xl font-bold tracking-tight text-[#141418] sm:text-2xl dark:text-[#F3F2EE]"
            >
              {mixTitle(mix, lang)}
            </h2>
            {mixSubtitle(mix, lang) && (
              <p className="mt-0.5 text-sm text-[#66645E] dark:text-[#9A99A6]">
                {mixSubtitle(mix, lang)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={d.close}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#66645E] transition-colors hover:bg-[#EFECE6] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:bg-[#22222C] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7 sm:py-6 space-y-6">
          {/* Variant switcher tabs if family has multiple versions */}
          {variants.length > 1 && (
            <div>
              <div className="mb-2 text-xs font-medium text-[#66645E] dark:text-[#9A99A6]">
                {d.variantsHeading}
              </div>
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={d.variantsHeading}>
                {variants.map((v) => {
                  const active = v.id === mix.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onSelectMix(v)}
                      className={[
                        'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap',
                        active
                          ? 'bg-[#141418] text-white dark:bg-[#F3F2EE] dark:text-[#141418]'
                          : 'bg-[#EFECE6] text-[#45433E] hover:bg-[#E5E1D8] dark:bg-[#1B1B24] dark:text-[#BDBCC8] dark:hover:bg-[#262632]',
                      ].join(' ')}
                    >
                      {mixTitle(v, lang)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Primary action row */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onStartPractice(mix)}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              {d.practiceThis}
            </button>

            <button
              type="button"
              onClick={() => onTogglePin(mix.slug)}
              aria-pressed={isPinned}
              className={[
                'inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap',
                isPinned
                  ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                  : 'border-[#E6E4DF] bg-white text-[#2B2A30] hover:bg-[#F3F1EC] dark:border-[#262630] dark:bg-[#16161D] dark:text-[#E2E1EA] dark:hover:bg-[#1E1E28]',
              ].join(' ')}
            >
              <Bookmark className={`h-4 w-4 ${isPinned ? 'fill-current' : ''}`} />
              {isPinned ? d.pinnedToList : d.pinToList}
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E4DF] bg-white px-3.5 py-2.5 text-sm font-medium text-[#2B2A30] transition-colors hover:bg-[#F3F1EC] dark:border-[#262630] dark:bg-[#16161D] dark:text-[#E2E1EA] dark:hover:bg-[#1E1E28] whitespace-nowrap"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copied ? d.copied : d.copyChant}
            </button>

            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E4DF] bg-white px-3.5 py-2.5 text-sm font-medium text-[#2B2A30] transition-colors hover:bg-[#F3F1EC] dark:border-[#262630] dark:bg-[#16161D] dark:text-[#E2E1EA] dark:hover:bg-[#1E1E28] whitespace-nowrap"
            >
              <QrIcon className="h-4 w-4" />
              {d.shareQr}
            </button>
          </div>

          {/* Timing cue + Script toggle row */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E4DF] bg-white px-4 py-3 dark:border-[#24242E] dark:bg-[#16161D]">
            {triggerText ? (
              <div className="min-w-0 text-sm">
                <span className="text-xs font-medium text-[#66645E] dark:text-[#9A99A6]">
                  {d.whenItHits}
                </span>
                <p className="font-medium text-[#141418] dark:text-[#F3F2EE]">{triggerText}</p>
              </div>
            ) : (
              <div className="text-xs font-medium text-[#66645E] dark:text-[#9A99A6]">
                {categoryLabel(mix.category, lang)}
              </div>
            )}

            <div
              className="inline-flex items-center rounded-lg bg-[#F2F0EB] p-1 dark:bg-[#0E0E13]"
              role="group"
              aria-label="Chant script"
            >
              {(
                [
                  ['paired', d.scriptPaired],
                  ['romaji', d.scriptRomaji],
                  ['jp', d.scriptJp],
                ] as [ScriptMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeScriptMode(mode)}
                  aria-pressed={scriptMode === mode}
                  className={[
                    'rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap',
                    scriptMode === mode
                      ? 'bg-white text-[#141418] shadow-xs dark:bg-[#23232E] dark:text-white'
                      : 'text-[#66645E] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:text-white',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Oshi Name slot when chant includes ○○ */}
          {showOshiInput && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200/80 bg-rose-50/50 px-4 py-3 dark:border-rose-900/60 dark:bg-rose-950/20">
              <label
                htmlFor="oshi-name-input"
                className="text-xs font-semibold text-rose-900 dark:text-rose-200 whitespace-nowrap"
              >
                {d.oshiLabel}
              </label>
              <input
                id="oshi-name-input"
                type="text"
                value={oshiName}
                onChange={(e) => onChangeOshiName(e.target.value)}
                placeholder={d.oshiPlaceholder}
                className="w-44 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-sm font-medium text-[#141418] placeholder:text-[#9A968E] focus:border-rose-500 focus:outline-none dark:border-rose-800/80 dark:bg-[#14141A] dark:text-white"
              />
            </div>
          )}

          {/* Starter Call (発動) */}
          {(mix.initiatorJp || mix.initiator) && (
            <div className="rounded-xl border border-[#E6E4DF] bg-[#F4F2EC] px-4 py-3.5 dark:border-[#262630] dark:bg-[#17171F]">
              <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {d.starterCall}
              </div>
              <div className="mt-1">
                {scriptMode === 'paired' ? (
                  <>
                    <div className="text-base font-bold text-[#141418] dark:text-[#F3F2EE]">
                      {mix.initiatorJp || mix.initiator}
                    </div>
                    {mix.initiator && mix.initiator !== mix.initiatorJp && (
                      <div className="text-xs font-medium text-[#66645E] dark:text-[#9A99A6]">
                        {mix.initiator}
                      </div>
                    )}
                  </>
                ) : scriptMode === 'jp' ? (
                  <div className="text-base font-bold text-[#141418] dark:text-[#F3F2EE]">
                    {mix.initiatorJp || mix.initiator}
                  </div>
                ) : (
                  <div className="text-base font-bold text-[#141418] dark:text-[#F3F2EE]">
                    {mix.initiator || mix.initiatorJp}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Main Chant */}
          <section aria-label="Full chant">
            <ChantDisplay
              mix={mix}
              scriptMode={scriptMode}
              oshiName={oshiName}
              includeExtension={false}
            />
          </section>

          {/* Optional Extension (延長) */}
          {mix.extension.length > 0 && (
            <section className="pt-4 border-t border-[#E6E4DF] dark:border-[#24242E]">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#66645E] dark:text-[#9A99A6]">
                <span>{d.optionalEnding}</span>
                {mix.extTiming > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{d.bars(mix.extTiming)}</span>
                  </>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {mix.extension.map((jp, idx) => (
                  <span
                    key={`ext-tok-${idx}`}
                    className="inline-flex flex-col rounded-lg border border-[#E6E4DF] bg-[#F4F2ED] px-3 py-2 dark:border-[#262630] dark:bg-[#17171F]"
                  >
                    {scriptMode === 'paired' ? (
                      <>
                        <span className="text-base font-semibold text-[#141418] dark:text-[#F3F2EE]">
                          {jp}
                        </span>
                        <span className="text-xs text-[#66645E] dark:text-[#9A99A6]">
                          {mix.extReading[idx]}
                        </span>
                      </>
                    ) : scriptMode === 'jp' ? (
                      <span className="text-base font-semibold text-[#141418] dark:text-[#F3F2EE]">
                        {jp}
                      </span>
                    ) : (
                      <span className="text-base font-semibold text-[#141418] dark:text-[#F3F2EE]">
                        {mix.extReading[idx] || jp}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Notes & Sources (only shown when present) */}
          {(mix.notes.length > 0 || mix.references.length > 0) && (
            <details className="group rounded-xl border border-[#E6E4DF] bg-white px-4 py-3 dark:border-[#24242E] dark:bg-[#16161D]">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-[#35343B] dark:text-[#D1D0DA]">
                <span>{d.sourcesAndNotes}</span>
                <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-3 space-y-3 border-t border-[#EFECE6] pt-3 text-sm text-[#575550] dark:border-[#24242E] dark:text-[#A5A4B2]">
                {mix.notes.map((n, i) => (
                  <p key={i} className="leading-relaxed">
                    {n}
                  </p>
                ))}
                {mix.references.length > 0 && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    {mix.references.map((r, i) => (
                      <a
                        key={i}
                        href={r.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:underline dark:text-rose-400"
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        <span>{r.title}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </details>
          )}
        </div>
      </div>

      {qrOpen && <QrModal mix={mix} lang={lang} onClose={() => setQrOpen(false)} />}
    </div>
  );
}
