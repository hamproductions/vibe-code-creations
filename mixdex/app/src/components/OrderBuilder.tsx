import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getDict, mixSubtitle, mixTitle } from '../data/i18n';
import { audioEngine } from '../utils/audioEngine';
import { applyOshiName, buildOrderWindow, type OrderChoice } from '../utils/practiceLogic';
import type { Lang, MixItem, ScriptMode } from '../types';

interface OrderBuilderProps {
  mix: MixItem;
  lang: Lang;
  scriptMode: ScriptMode;
  oshiName: string;
  includeExt: boolean;
  hasNextInSet: boolean;
  onComplete: (slug: string) => void;
  onNextMix: () => void;
}

export function OrderBuilder({
  mix,
  lang,
  scriptMode,
  oshiName,
  includeExt,
  hasNextInSet,
  onComplete,
  onNextMix,
}: OrderBuilderProps) {
  const d = getDict(lang);
  const [completedCount, setCompletedCount] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [wrongIdx, setWrongIdx] = useState<number | null>(null);
  const [hintActive, setHintActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [roundSeed, setRoundSeed] = useState(0);

  const sequence = useMemo(
    () => (includeExt ? [...mix.sequence, ...mix.extension] : mix.sequence),
    [mix, includeExt]
  );
  const reading = useMemo(
    () => (includeExt ? [...mix.reading, ...mix.extReading] : mix.reading),
    [mix, includeExt]
  );
  const total = sequence.length;
  const done = completedCount >= total;

  useEffect(() => {
    setCompletedCount(0);
    setMistakes(0);
    setStreak(0);
    setWrongIdx(null);
    setHintActive(false);
  }, [mix.id, roundSeed, includeExt]);

  useEffect(() => {
    audioEngine.setMuted(muted);
  }, [muted]);

  const choices = useMemo(() => {
    void roundSeed;
    return buildOrderWindow(sequence, reading, completedCount, 6);
  }, [sequence, reading, completedCount, roundSeed]);

  const handlePick = useCallback(
    (choice: OrderChoice) => {
      if (done) return;
      audioEngine.unlock();
      // Match by text too so repeated words (e.g. ワ×3) are always valid regardless of index
      const expectedJp = sequence[completedCount];
      const isRight = choice.tokenIndex === completedCount || choice.jp === expectedJp;

      if (isRight) {
        audioEngine.playCorrect();
        setWrongIdx(null);
        setHintActive(false);
        setStreak((s) => s + 1);
        const nextCount = completedCount + 1;
        setCompletedCount(nextCount);
        if (nextCount >= total) {
          onComplete(mix.slug);
        }
      } else {
        audioEngine.playMiss();
        setMistakes((m) => m + 1);
        setStreak(0);
        setWrongIdx(choice.tokenIndex);
        window.setTimeout(() => setWrongIdx(null), 420);
      }
    },
    [completedCount, done, sequence, mix.slug, onComplete, total]
  );

  // Keyboard shortcuts 1-6
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        done ||
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= 6 && choices[num - 1]) {
        e.preventDefault();
        handlePick(choices[num - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choices, done, handlePick]);

  const renderLabel = (rawJp: string, rawRo: string, compact = false) => {
    const jp = applyOshiName(rawJp, oshiName);
    const ro = applyOshiName(rawRo || rawJp, oshiName);
    if (scriptMode === 'jp') {
      return <span className={compact ? 'text-sm font-bold' : 'text-base font-bold'}>{jp}</span>;
    }
    if (scriptMode === 'romaji') {
      return <span className={compact ? 'text-sm font-bold' : 'text-base font-bold'}>{ro}</span>;
    }
    return (
      <span className="flex flex-col">
        <span className={compact ? 'text-sm font-bold leading-snug' : 'text-base font-bold leading-snug'}>
          {jp}
        </span>
        <span className="text-[11px] font-medium opacity-70 leading-snug">{ro}</span>
      </span>
    );
  };

  return (
    <div className="rounded-2xl border border-[#E6E4DF] bg-white p-5 sm:p-6 dark:border-[#24242E] dark:bg-[#14141B] space-y-5">
      {/* Header + Stats */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4 dark:border-[#20202A]">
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

        <div className="flex items-center gap-3 font-mono-tabular text-xs">
          <span className="text-[#575550] dark:text-[#A5A4B2]">
            {completedCount} / {total}
          </span>
          <span className="text-[#575550] dark:text-[#A5A4B2]">
            {d.orderStreak}:{' '}
            <strong className="text-rose-600 dark:text-rose-400">×{streak}</strong>
          </span>
          {mistakes > 0 && (
            <span className="text-[#7A7770] dark:text-[#8E8D9B]">
              {d.orderMistakes}: {mistakes}
            </span>
          )}
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? d.unmute : d.mute}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6E4DF] text-[#575550] hover:bg-[#F3F1EC] dark:border-[#262630] dark:text-[#A5A4B2] dark:hover:bg-[#1E1E28]"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Starter Call */}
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

      {/* Assembled Chant Progress Board */}
      <div className="min-h-[84px] rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-3.5 dark:border-[#22222C] dark:bg-[#101016]">
        <div className="flex flex-wrap gap-2">
          {sequence.slice(0, completedCount).map((jp, idx) => (
            <span
              key={`built-${idx}`}
              className="inline-flex flex-col rounded-lg border border-emerald-200/80 bg-white px-3 py-1.5 text-[#141418] dark:border-emerald-800/50 dark:bg-[#171B1E] dark:text-[#F3F2EE]"
            >
              {renderLabel(jp, reading[idx], true)}
            </span>
          ))}
          {!done && (
            <span className="inline-flex items-center rounded-lg border border-dashed border-rose-400 bg-rose-50/60 px-3.5 py-2 font-mono-tabular text-xs font-semibold text-rose-600 dark:border-rose-500/70 dark:bg-rose-950/25 dark:text-rose-300">
              #{completedCount + 1} ?
            </span>
          )}
        </div>
      </div>

      {/* Done State OR Choice Tray */}
      {done ? (
        <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 sm:flex-row dark:border-emerald-900/60 dark:bg-emerald-950/25">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-bold text-[#141418] dark:text-[#F3F2EE]">
                {mistakes === 0 ? d.orderPerfect : d.orderComplete}
              </div>
              <div className="font-mono-tabular text-xs text-[#575550] dark:text-[#A5A4B2]">
                {total} / {total} · {d.orderMistakes}: {mistakes}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRoundSeed((s) => s + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD9D0] bg-white px-4 py-2 text-xs font-semibold text-[#141418] hover:bg-[#F3F1EC] dark:border-[#282834] dark:bg-[#1A1A23] dark:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {d.orderAgain}
            </button>
            {hasNextInSet && (
              <button
                type="button"
                onClick={onNextMix}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                {d.orderNextMix}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#66645E] dark:text-[#9A99A6]">
              {d.orderNextPrompt}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setHintActive(true)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#575550] hover:bg-[#EFECE6] dark:text-[#A5A4B2] dark:hover:bg-[#1E1E28]"
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {d.orderHint}
              </button>
              <button
                type="button"
                onClick={() => setRoundSeed((s) => s + 1)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-[#575550] hover:bg-[#EFECE6] dark:text-[#A5A4B2] dark:hover:bg-[#1E1E28]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {d.orderRestart}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {choices.map((choice, idx) => {
              const isWrong = wrongIdx === choice.tokenIndex;
              const isHinted =
                hintActive &&
                (choice.tokenIndex === completedCount ||
                  choice.jp === sequence[completedCount]);
              return (
                <button
                  key={`${choice.tokenIndex}-${idx}`}
                  type="button"
                  onClick={() => handlePick(choice)}
                  className={[
                    'flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500',
                    isWrong
                      ? 'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/40 dark:text-rose-100'
                      : isHinted
                        ? 'border-amber-500 bg-amber-50/70 text-[#141418] dark:border-amber-500 dark:bg-amber-950/35 dark:text-white'
                        : 'border-[#E6E4DF] bg-white text-[#141418] hover:border-rose-400 hover:bg-rose-50/30 dark:border-[#262630] dark:bg-[#171720] dark:text-[#F3F2EE] dark:hover:border-rose-500 dark:hover:bg-rose-950/30',
                  ].join(' ')}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F2F0EB] font-mono-tabular text-xs font-bold text-[#66645E] dark:bg-[#22222E] dark:text-[#9A99A6]">
                    {idx + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    {renderLabel(choice.jp, choice.ro)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
