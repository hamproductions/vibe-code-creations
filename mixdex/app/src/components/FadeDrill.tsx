import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { CLAP_TOKEN } from '../data/parse';
import { getDict, mixSubtitle, mixTitle } from '../data/i18n';
import { buildGapIndices } from '../utils/practiceLogic';
import type { FadeLevel, Lang, MixItem, ScriptMode } from '../types';
import { ChantDisplay } from './ChantDisplay';

interface FadeDrillProps {
  mix: MixItem;
  lang: Lang;
  scriptMode: ScriptMode;
  oshiName: string;
  hasNextInSet: boolean;
  isClearedInSession: boolean;
  onGotIt: (slug: string) => void;
}

export function FadeDrill({
  mix,
  lang,
  scriptMode,
  oshiName,
  hasNextInSet,
  isClearedInSession,
  onGotIt,
}: FadeDrillProps) {
  const d = getDict(lang);
  const [fadeLevel, setFadeLevel] = useState<FadeLevel>('hints');
  const [includeExt, setIncludeExt] = useState(false);
  const [gapSeed, setGapSeed] = useState(1);
  const [peeked, setPeeked] = useState<Set<number>>(() => new Set());

  const allTokens = useMemo(
    () => (includeExt ? [...mix.sequence, ...mix.extension] : mix.sequence),
    [mix, includeExt]
  );

  const gapIndices = useMemo(
    () => buildGapIndices(allTokens, gapSeed),
    [allTokens, gapSeed]
  );

  // Reset peeks when switching MIX or toggling extension
  useEffect(() => {
    setPeeked(new Set());
  }, [mix.id, includeExt]);

  const hiddenIndices = useMemo(() => {
    const list: number[] = [];
    allTokens.forEach((tok, idx) => {
      if (tok.trim() === CLAP_TOKEN) return;
      if (fadeLevel === 'hints' || fadeLevel === 'blind') {
        list.push(idx);
      } else if (fadeLevel === 'gaps' && gapIndices.has(idx)) {
        list.push(idx);
      }
    });
    return list;
  }, [allTokens, fadeLevel, gapIndices]);

  const allHiddenRevealed =
    hiddenIndices.length > 0 && hiddenIndices.every((idx) => peeked.has(idx));

  const handleTogglePeek = useCallback((idx: number) => {
    setPeeked((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }, []);

  const handleRevealNext = useCallback(() => {
    const nextUnrevealed = hiddenIndices.find((idx) => !peeked.has(idx));
    if (nextUnrevealed !== undefined) {
      setPeeked((prev) => {
        const next = new Set(prev);
        next.add(nextUnrevealed);
        return next;
      });
    } else if (hiddenIndices.length > 0) {
      setPeeked(new Set());
    }
  }, [hiddenIndices, peeked]);

  // Spacebar steps through revealing hidden blocks one by one
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        fadeLevel !== 'read' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'BUTTON'
      ) {
        e.preventDefault();
        handleRevealNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fadeLevel, handleRevealNext]);

  return (
    <div className="rounded-2xl border border-[#E6E4DF] bg-white p-5 sm:p-6 dark:border-[#24242E] dark:bg-[#14141B] space-y-5">
      {/* Header row: MIX title + 4-step Memory Ladder */}
      <div className="flex flex-col gap-3 border-b border-[#EFECE6] pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#20202A]">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#141418] dark:text-[#F3F2EE]">
            {mixTitle(mix, lang)}
          </h2>
          {mixSubtitle(mix, lang) && (
            <p className="text-xs text-[#66645E] dark:text-[#9A99A6]">
              {mixSubtitle(mix, lang)}
            </p>
          )}
        </div>

        <div
          className="inline-flex items-center rounded-xl bg-[#F2F0EB] p-1 dark:bg-[#0E0E13] self-start sm:self-auto"
          role="group"
          aria-label="Memory fade level"
        >
          {(
            [
              ['read', d.fadeRead],
              ['hints', d.fadeHints],
              ['gaps', d.fadeGaps],
              ['blind', d.fadeBlind],
            ] as [FadeLevel, string][]
          ).map(([lvl, label]) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setFadeLevel(lvl);
                setPeeked(new Set());
              }}
              aria-pressed={fadeLevel === lvl}
              className={[
                'rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap',
                fadeLevel === lvl
                  ? 'bg-white text-[#141418] shadow-xs dark:bg-[#252532] dark:text-white'
                  : 'text-[#66645E] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:text-white',
              ].join(' ')}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Starter Call (発動) */}
      {(mix.initiatorJp || mix.initiator) && (
        <div className="rounded-xl border border-[#E6E4DF] bg-[#FAF9F6] px-4 py-2.5 dark:border-[#24242E] dark:bg-[#181822]">
          <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
            {d.starterCall}
          </span>
          <div className="text-sm font-bold text-[#141418] dark:text-[#F3F2EE]">
            {scriptMode === 'jp'
              ? mix.initiatorJp || mix.initiator
              : scriptMode === 'romaji'
                ? mix.initiator || mix.initiatorJp
                : `${mix.initiatorJp} · ${mix.initiator}`}
          </div>
        </div>
      )}

      {/* Chant Stage */}
      <ChantDisplay
        mix={mix}
        scriptMode={scriptMode}
        oshiName={oshiName}
        includeExtension={includeExt}
        fadeLevel={fadeLevel}
        gapIndices={gapIndices}
        peekedIndices={peeked}
        onTogglePeek={handleTogglePeek}
        stage
      />

      {/* Action footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE6] pt-4 dark:border-[#20202A]">
        <div className="flex flex-wrap items-center gap-2">
          {fadeLevel !== 'read' && (
            <>
              <button
                type="button"
                onClick={handleRevealNext}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD9D0] bg-[#FAF9F6] px-3.5 py-2 text-xs font-semibold text-[#141418] transition-colors hover:bg-[#EFECE6] dark:border-[#282834] dark:bg-[#1A1A23] dark:text-[#F3F2EE] dark:hover:bg-[#232330]"
              >
                <Eye className="h-3.5 w-3.5" />
                {allHiddenRevealed ? d.hideAgain : d.revealNext}
              </button>

              <button
                type="button"
                onClick={() =>
                  setPeeked(allHiddenRevealed ? new Set() : new Set(hiddenIndices))
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E4DF] bg-white px-3 py-2 text-xs font-medium text-[#575550] transition-colors hover:bg-[#F3F1EC] dark:border-[#262630] dark:bg-[#15151C] dark:text-[#A5A4B2] dark:hover:bg-[#1E1E28]"
              >
                {allHiddenRevealed ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    {d.hideAgain}
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    {d.revealAll}
                  </>
                )}
              </button>
            </>
          )}

          {fadeLevel === 'gaps' && (
            <button
              type="button"
              onClick={() => {
                setGapSeed((s) => s + 1);
                setPeeked(new Set());
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E4DF] bg-white px-3 py-2 text-xs font-medium text-[#575550] transition-colors hover:bg-[#F3F1EC] dark:border-[#262630] dark:bg-[#15151C] dark:text-[#A5A4B2] dark:hover:bg-[#1E1E28]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {d.reshuffleGaps}
            </button>
          )}

          {mix.extension.length > 0 && (
            <label className="ml-1 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#575550] dark:text-[#A5A4B2]">
              <input
                type="checkbox"
                checked={includeExt}
                onChange={(e) => setIncludeExt(e.target.checked)}
                className="h-3.5 w-3.5 accent-rose-600 rounded"
              />
              {d.includeExt}
            </label>
          )}
        </div>

        <button
          type="button"
          onClick={() => onGotIt(mix.slug)}
          className={[
            'inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap',
            isClearedInSession && !hasNextInSet
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : 'bg-rose-600 text-white hover:bg-rose-700',
          ].join(' ')}
        >
          <Check className="h-3.5 w-3.5" />
          {hasNextInSet ? d.gotItNext : d.gotItDone}
        </button>
      </div>

      {fadeLevel !== 'read' && (
        <p className="text-xs text-[#7A7770] dark:text-[#8E8D9B]">{d.fadeTip}</p>
      )}
    </div>
  );
}
