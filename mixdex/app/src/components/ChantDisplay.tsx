import React from 'react';
import { CLAP_TOKEN, rowsOf } from '../data/parse';
import { applyOshiName, maskToken } from '../utils/practiceLogic';
import type { FadeLevel, MixItem, ScriptMode } from '../types';

interface ChantDisplayProps {
  mix: MixItem;
  scriptMode: ScriptMode;
  oshiName: string;
  includeExtension?: boolean;
  fadeLevel?: FadeLevel;
  gapIndices?: Set<number>;
  peekedIndices?: Set<number>;
  onTogglePeek?: (tokenIndex: number) => void;
  compact?: boolean;
  stage?: boolean;
}

export function ChantDisplay({
  mix,
  scriptMode,
  oshiName,
  includeExtension = false,
  fadeLevel = 'read',
  gapIndices,
  peekedIndices,
  onTogglePeek,
  compact = false,
  stage = false,
}: ChantDisplayProps) {
  const mainStanzas = rowsOf(mix.sequence.length, mix.layout);
  const extStanzas =
    includeExtension && mix.extension.length > 0
      ? rowsOf(mix.extension.length, mix.extLayout)
      : [];

  const renderToken = (
    rawJp: string,
    rawRo: string,
    globalIdx: number,
    isExtension = false,
    rowLen = 2
  ) => {
    const jp = applyOshiName(rawJp, oshiName);
    const ro = applyOshiName(rawRo || rawJp, oshiName);
    const isClap = jp.trim() === CLAP_TOKEN;
    const isPeeked = peekedIndices?.has(globalIdx) ?? false;

    const isGapHidden = fadeLevel === 'gaps' && (gapIndices?.has(globalIdx) ?? false);
    const effectiveFade: FadeLevel = isPeeked
      ? 'read'
      : fadeLevel === 'gaps'
        ? isGapHidden
          ? 'blind'
          : 'read'
        : fadeLevel;

    const isMaskedBlind = effectiveFade === 'blind' && !isClap;
    const isMaskedHint = effectiveFade === 'hints' && !isClap;
    const interactive =
      !!onTogglePeek &&
      !isClap &&
      (fadeLevel === 'hints' || fadeLevel === 'blind' || (fadeLevel === 'gaps' && isGapHidden));

    const displayJp = maskToken(jp, effectiveFade);
    const displayRo = maskToken(ro, effectiveFade);
    const isPhrase = mix.tokenization === 'phrases' || jp.length > 10;

    const baseClasses = [
      'inline-flex flex-col justify-center rounded-xl transition-all duration-150 select-none',
      stage
        ? rowLen <= 2
          ? 'flex-1 min-w-[135px] px-4 py-3.5 items-center text-center'
          : 'flex-1 min-w-[100px] px-3.5 py-3 items-center text-center'
        : compact
          ? 'px-2.5 py-1.5'
          : isPhrase
            ? 'px-3.5 py-2.5'
            : 'px-3.5 py-2 min-w-[96px]',
      isClap
        ? 'bg-amber-50 text-amber-900 border border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60'
        : isMaskedBlind
          ? 'bg-[#EFECE6] text-[#8E8B82] border border-dashed border-[#CBC7BD] hover:border-rose-500 cursor-pointer dark:bg-[#191922] dark:text-[#6E6D7C] dark:border-[#343446] dark:hover:border-rose-400'
          : isPeeked && fadeLevel !== 'read'
            ? 'bg-rose-50/70 text-[#141418] border border-rose-300 dark:bg-rose-950/35 dark:text-[#F3F2EE] dark:border-rose-700/70'
            : isExtension
              ? 'bg-[#F4F2ED] text-[#35343B] border border-[#E6E4DF] dark:bg-[#16161D] dark:text-[#D1D0DA] dark:border-[#262630]'
              : 'bg-white text-[#141418] border border-[#E6E4DF] dark:bg-[#16161D] dark:text-[#F3F2EE] dark:border-[#262630]',
      interactive && !isMaskedBlind ? 'cursor-pointer hover:border-rose-400' : '',
      isMaskedHint ? 'border-dashed' : '',
    ].join(' ');

    const content = isClap ? (
      <span className="flex items-center gap-1.5 text-sm font-semibold tracking-tight">
        <span aria-hidden="true">👏</span>
        <span className="font-mono-tabular text-[11px] uppercase tracking-wider opacity-80">
          CLAP
        </span>
      </span>
    ) : scriptMode === 'paired' ? (
      <>
        <span
          className={[
            'font-bold leading-snug',
            stage
              ? isPhrase
                ? 'text-lg sm:text-xl'
                : 'text-xl sm:text-2xl'
              : compact
                ? 'text-sm'
                : 'text-base sm:text-lg',
          ].join(' ')}
        >
          {displayJp}
        </span>
        <span
          className={[
            'font-medium leading-snug mt-0.5',
            stage ? 'text-xs sm:text-sm' : 'text-xs',
            isMaskedBlind ? 'opacity-40' : 'text-[#66645E] dark:text-[#9A99A6]',
          ].join(' ')}
        >
          {displayRo}
        </span>
      </>
    ) : scriptMode === 'jp' ? (
      <span
        className={[
          'font-bold leading-snug',
          stage ? 'text-xl sm:text-2xl' : compact ? 'text-base' : 'text-lg sm:text-xl',
        ].join(' ')}
      >
        {displayJp}
      </span>
    ) : (
      <span
        className={[
          'font-bold leading-snug',
          stage ? 'text-xl sm:text-2xl' : compact ? 'text-base' : 'text-lg sm:text-xl',
        ].join(' ')}
      >
        {displayRo}
      </span>
    );

    if (interactive) {
      return (
        <button
          key={globalIdx}
          type="button"
          onClick={() => onTogglePeek(globalIdx)}
          className={`${baseClasses} ${stage ? 'text-center' : 'text-left'} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500`}
          aria-label={isPeeked ? `Hide ${ro}` : `Reveal chant phrase ${globalIdx + 1}`}
        >
          {content}
        </button>
      );
    }

    return (
      <span key={globalIdx} className={baseClasses}>
        {content}
      </span>
    );
  };

  return (
    <div className={stage ? 'space-y-4' : 'space-y-5'}>
      {mainStanzas.map((stanza, sIdx) => (
        <div key={`stanza-${sIdx}`} className={stage ? 'space-y-2.5' : 'space-y-2'}>
          {stanza.map((row, rIdx) => (
            <div
              key={`row-${sIdx}-${rIdx}`}
              className={
                stage
                  ? 'flex flex-wrap items-stretch gap-2.5'
                  : 'flex flex-wrap items-stretch gap-2'
              }
            >
              {row.map((tokIdx) =>
                renderToken(mix.sequence[tokIdx], mix.reading[tokIdx], tokIdx, false, row.length)
              )}
            </div>
          ))}
        </div>
      ))}

      {extStanzas.length > 0 && (
        <div className="pt-4 border-t border-[#E6E4DF] dark:border-[#24242E] space-y-2.5">
          {extStanzas.map((stanza, sIdx) => (
            <div key={`ext-${sIdx}`} className="space-y-2.5">
              {stanza.map((row, rIdx) => (
                <div
                  key={`ext-row-${sIdx}-${rIdx}`}
                  className={
                    stage
                      ? 'flex flex-wrap items-stretch gap-2.5'
                      : 'flex flex-wrap items-stretch gap-2'
                  }
                >
                  {row.map((tokIdx) =>
                    renderToken(
                      mix.extension[tokIdx],
                      mix.extReading[tokIdx],
                      mix.sequence.length + tokIdx,
                      true,
                      row.length
                    )
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
