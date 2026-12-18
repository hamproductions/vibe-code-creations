import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Volume2, VolumeX, XCircle } from 'lucide-react';
import { CATALOG } from '../data/catalog';
import { getDict, mixTitle } from '../data/i18n';
import { audioEngine } from '../utils/audioEngine';
import {
  applyOshiName,
  buildQuizQuestions,
  type QuizOption,
  type QuizQuestion,
} from '../utils/practiceLogic';
import type { Lang, MixItem, ScriptMode } from '../types';

interface QuickQuizProps {
  subset: MixItem[];
  lang: Lang;
  scriptMode: ScriptMode;
  oshiName: string;
  includeExt: boolean;
  onComplete?: (slug: string) => void;
}

export function QuickQuiz({
  subset,
  lang,
  scriptMode,
  oshiName,
  includeExt,
  onComplete,
}: QuickQuizProps) {
  const d = getDict(lang);
  const [roundSeed, setRoundSeed] = useState(0);
  const [retryQueue, setRetryQueue] = useState<QuizQuestion[] | null>(null);
  const [muted, setMuted] = useState(false);

  const subsetKey = subset.map((m) => m.slug).join(',');

  const baseQuestions = useMemo(() => {
    void roundSeed;
    return buildQuizQuestions(subset, CATALOG, 10, Math.random, includeExt);
  }, [subsetKey, roundSeed, includeExt]); // eslint-disable-line react-hooks/exhaustive-deps

  const questions = retryQueue ?? baseQuestions;

  const [qIdx, setQIdx] = useState(0);
  const [rightCount, setRightCount] = useState(0);
  const [missed, setMissed] = useState<QuizQuestion[]>([]);
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'miss';
    pickedId: string;
  } | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setRetryQueue(null);
    setQIdx(0);
    setRightCount(0);
    setMissed([]);
    setFeedback(null);
    setDone(false);
  }, [subsetKey, roundSeed, includeExt]);

  useEffect(() => {
    audioEngine.setMuted(muted);
  }, [muted]);

  const current = questions[qIdx];

  const handlePick = useCallback(
    (opt: QuizOption) => {
      if (!current || feedback || done) return;
      audioEngine.unlock();
      const isRight = opt.jp === current.answer.jp && opt.ro === current.answer.ro;

      if (isRight) {
        audioEngine.playCorrect();
        setRightCount((c) => c + 1);
        setFeedback({ status: 'correct', pickedId: opt.id });
      } else {
        audioEngine.playMiss();
        setMissed((prev) => (prev.some((q) => q.id === current.id) ? prev : [...prev, current]));
        setFeedback({ status: 'miss', pickedId: opt.id });
      }

      window.setTimeout(() => {
        setFeedback(null);
        if (qIdx + 1 >= questions.length) {
          setDone(true);
          subset.forEach((m) => onComplete?.(m.slug));
        } else {
          setQIdx((i) => i + 1);
        }
      }, isRight ? 340 : 820);
    },
    [current, done, feedback, onComplete, qIdx, questions.length, subset]
  );

  // Keyboard shortcuts 1-4
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      const num = Number(e.key);
      if (num >= 1 && num <= 4 && current?.options[num - 1]) {
        e.preventDefault();
        handlePick(current.options[num - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, handlePick]);

  const renderText = (rawJp: string, rawRo: string, isMixTitle = false) => {
    const jp = applyOshiName(rawJp, oshiName);
    const ro = applyOshiName(rawRo || rawJp, oshiName);
    if (isMixTitle) {
      return (
        <span className="flex flex-col">
          <span className="text-sm sm:text-base font-bold leading-snug">
            {lang === 'ja' ? jp : ro}
          </span>
          {jp !== ro && (
            <span className="text-xs font-medium opacity-70">{lang === 'ja' ? ro : jp}</span>
          )}
        </span>
      );
    }
    if (scriptMode === 'jp') return <span className="text-sm sm:text-base font-bold">{jp}</span>;
    if (scriptMode === 'romaji') return <span className="text-sm sm:text-base font-bold">{ro}</span>;
    return (
      <span className="flex flex-col">
        <span className="text-sm sm:text-base font-bold leading-snug">{jp}</span>
        <span className="text-xs font-medium opacity-70">{ro}</span>
      </span>
    );
  };

  if (questions.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E6E4DF] bg-white p-8 text-center text-sm text-[#66645E] dark:border-[#24242E] dark:bg-[#14141B] dark:text-[#9A99A6]">
        {d.noResultsTitle}
      </div>
    );
  }

  if (done) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[#E6E4DF] bg-white p-7 text-center dark:border-[#24242E] dark:bg-[#14141B]">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
        <h3 className="mt-3 text-xl font-bold text-[#141418] dark:text-[#F3F2EE]">
          {d.quizDone}
        </h3>
        <p className="mt-1 font-mono-tabular text-sm text-[#66645E] dark:text-[#9A99A6]">
          {d.quizScore(rightCount, questions.length)}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          {missed.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setRetryQueue(missed);
                setQIdx(0);
                setRightCount(0);
                setMissed([]);
                setFeedback(null);
                setDone(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {d.quizRetryMissed(missed.length)}
            </button>
          )}
          <button
            type="button"
            onClick={() => setRoundSeed((s) => s + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD9D0] bg-[#FAF9F6] px-4 py-2.5 text-xs font-semibold text-[#141418] hover:bg-[#EFECE6] dark:border-[#282834] dark:bg-[#1B1B24] dark:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {d.quizNewRound}
          </button>
        </div>
      </div>
    );
  }

  const promptHeading =
    current.kind === 'which-mix'
      ? d.quizWhichMix
      : current.kind === 'mix-opener'
        ? d.quizOpenerOf
        : d.quizWhatNext;

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-[#E6E4DF] bg-white p-5 sm:p-6 dark:border-[#24242E] dark:bg-[#14141B]">
      {/* Progress row */}
      <div className="flex items-center justify-between gap-4 border-b border-[#EFECE6] pb-3.5 dark:border-[#20202A]">
        <div className="text-xs font-medium text-[#66645E] dark:text-[#9A99A6]">
          {current.kind === 'next-phrase' && (
            <>
              <span className="font-semibold text-[#141418] dark:text-[#F3F2EE]">
                {mixTitle({ name: current.mixName, jp: current.mixJp }, lang)}
              </span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
            </>
          )}
          <span className="font-mono-tabular">
            {qIdx + 1} / {questions.length}
          </span>
        </div>

        <div className="flex items-center gap-3 font-mono-tabular text-xs">
          <span className="text-[#575550] dark:text-[#A5A4B2]">
            {d.quizScore(rightCount, qIdx + (feedback ? 1 : 0))}
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? d.unmute : d.mute}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E6E4DF] text-[#575550] hover:bg-[#F3F1EC] dark:border-[#262630] dark:text-[#A5A4B2] dark:hover:bg-[#1E1E28]"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Prompt Card */}
      <div className="mt-4 rounded-xl border border-[#E6E4DF] bg-[#FAF9F6] px-5 py-4 dark:border-[#262630] dark:bg-[#181822]">
        <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
          {promptHeading}
        </div>
        <div className="mt-1.5 text-[#141418] dark:text-[#F3F2EE]">
          {renderText(current.promptJp, current.promptRo, current.kind === 'mix-opener')}
        </div>
      </div>

      {/* Feedback line */}
      <div className="mt-3 min-h-[22px] text-xs font-semibold">
        {feedback?.status === 'correct' && (
          <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {d.quizCorrect}
          </span>
        )}
        {feedback?.status === 'miss' && (
          <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
            <XCircle className="h-3.5 w-3.5" />
            {d.quizMiss}{' '}
            {current.kind === 'which-mix'
              ? lang === 'ja'
                ? current.answer.jp
                : current.answer.ro
              : scriptMode === 'romaji'
                ? current.answer.ro
                : current.answer.jp}
          </span>
        )}
      </div>

      {/* 4 Options */}
      <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {current.options.map((opt, idx) => {
          const isAnswer = opt.jp === current.answer.jp && opt.ro === current.answer.ro;
          const isPicked = feedback?.pickedId === opt.id;
          let tone =
            'border-[#E6E4DF] bg-white text-[#141418] hover:border-rose-400 hover:bg-rose-50/40 dark:border-[#262630] dark:bg-[#171720] dark:text-[#F3F2EE] dark:hover:border-rose-500 dark:hover:bg-rose-950/30';
          if (feedback) {
            if (isAnswer) {
              tone =
                'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-100';
            } else if (isPicked) {
              tone =
                'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/40 dark:text-rose-100';
            } else {
              tone =
                'border-[#E6E4DF] bg-white opacity-45 dark:border-[#24242E] dark:bg-[#14141B]';
            }
          }

          return (
            <button
              key={`${opt.id}-${idx}`}
              type="button"
              onClick={() => handlePick(opt)}
              disabled={!!feedback}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${tone}`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F2F0EB] font-mono-tabular text-xs font-bold text-[#66645E] dark:bg-[#22222E] dark:text-[#9A99A6]">
                {idx + 1}
              </span>
              <span className="min-w-0 flex-1">
                {renderText(opt.jp, opt.ro, current.kind === 'which-mix')}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
