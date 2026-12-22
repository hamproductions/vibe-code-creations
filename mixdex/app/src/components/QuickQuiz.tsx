import { useEffect, useRef, useState } from 'react';
import { CircleCheck, CircleX, RotateCcw } from 'lucide-react';
import { CATALOG } from '../data/catalog';
import { mixTitle } from '../data/i18n';
import { useDisplay } from '../display';
import { useHotkeys } from '../hooks/useHotkeys';
import { audioEngine } from '../utils/audioEngine';
import { buildQuizQuestions, type QuizOption, type QuizQuestion } from '../utils/practiceLogic';
import type { MixItem } from '../types';
import { TokenText } from './chant';
import { SoundToggle } from './controls';
import { AnswerButton, DrillCard, DrillResult, KeyTip } from './drill';
import { Button, EmptyState } from './ui';

interface QuickQuizProps {
  subset: MixItem[];
  includeExt: boolean;
  onComplete: (slug: string) => void;
}

export function QuickQuiz({ subset, includeExt, onComplete }: QuickQuizProps) {
  const { d } = useDisplay();
  const newRound = () => buildQuizQuestions(subset, CATALOG, 10, Math.random, includeExt);
  const [round, setRound] = useState(() => ({ id: 0, questions: newRound() }));
  const startRound = (questions: QuizQuestion[]) =>
    setRound((prev) => ({ id: prev.id + 1, questions }));

  if (round.questions.length === 0) {
    return <EmptyState title={d.noResultsTitle} body={d.pickerNeedOne} />;
  }
  return (
    <QuizRound
      key={round.id}
      questions={round.questions}
      focusOnStart={round.id > 0}
      onComplete={onComplete}
      onRetry={startRound}
      onNewRound={() => startRound(newRound())}
    />
  );
}

function QuizText({ jp, ro, isTitle }: { jp: string; ro: string; isTitle: boolean }) {
  const { lang } = useDisplay();
  if (!isTitle) return <TokenText jp={jp} ro={ro} />;
  const title = mixTitle({ name: ro, jp }, lang);
  const other = lang === 'ja' ? ro : jp;
  return (
    <span className="flex flex-col">
      <span className="font-extrabold leading-tight">{title}</span>
      {other !== title && <span className="mt-0.5 text-xs font-medium opacity-75">{other}</span>}
    </span>
  );
}

const isSame = (a: QuizOption, b: QuizOption) => a.jp === b.jp && a.ro === b.ro;

function QuizRound({
  questions,
  focusOnStart,
  onComplete,
  onRetry,
  onNewRound,
}: {
  questions: QuizQuestion[];
  focusOnStart: boolean;
  onComplete: (slug: string) => void;
  onRetry: (missed: QuizQuestion[]) => void;
  onNewRound: () => void;
}) {
  const { d, lang } = useDisplay();
  const [index, setIndex] = useState(0);
  const [missed, setMissed] = useState<QuizQuestion[]>([]);
  const [picked, setPicked] = useState<QuizOption | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const answered = index + (picked ? 1 : 0);

  const total = questions.length;
  const done = index >= total;
  const question = questions[Math.min(index, total - 1)];
  const isRight = !!picked && isSame(picked, question.answer);
  const isLast = index + 1 >= total;

  const advance = () => {
    setPicked(null);
    setIndex((i) => i + 1);
  };

  const pick = (option: QuizOption) => {
    if (picked || done) return;
    setPicked(option);
    if (isSame(option, question.answer)) {
      audioEngine.playCorrect();
      onComplete(question.mixSlug);
    } else {
      audioEngine.playMiss();
      setMissed((prev) => [...prev, question]);
    }
  };

  useEffect(() => {
    if (!picked) return;
    if (!isRight) {
      nextRef.current?.focus();
      return;
    }
    const timer = window.setTimeout(advance, 650);
    return () => window.clearTimeout(timer);
  }, [picked, isRight]);

  useEffect(() => {
    if (index === 0 && !focusOnStart) return;
    headingRef.current?.focus({ preventScroll: true });
  }, [index, focusOnStart]);

  useHotkeys((e) => {
    const option = question.options[Number(e.key) - 1];
    if (!option) return;
    e.preventDefault();
    pick(option);
  });

  if (done) {
    return (
      <DrillCard progress={{ value: total, total }} header={null}>
        <DrillResult title={d.quizDone} detail={d.quizScore(total - missed.length, total)}>
          {missed.length > 0 && (
            <Button icon={RotateCcw} onClick={() => onRetry(missed)}>
              {d.quizRetryMissed(missed.length)}
            </Button>
          )}
          <Button variant="primary" autoFocus onClick={onNewRound}>
            {d.quizNewRound}
          </Button>
        </DrillResult>
      </DrillCard>
    );
  }

  const prompt = {
    'which-mix': d.quizWhichMix,
    'mix-opener': d.quizOpenerOf,
    'next-phrase': d.quizWhatNext,
  }[question.kind];

  return (
    <DrillCard
      progress={{ value: index, total }}
      header={
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold tabular-nums text-ink-2">
            {d.quizQuestion(index + 1, total)}
          </p>
          <div className="-mr-2 flex items-center gap-1">
            {answered > 0 && (
              <p className="text-sm tabular-nums text-ink-2">
                {d.quizScore(answered - missed.length, answered)}
              </p>
            )}
            <SoundToggle />
          </div>
        </div>
      }
    >
      <div>
        <h2
          ref={headingRef}
          tabIndex={-1}
          data-drill-heading
          className="w-fit rounded text-sm font-bold text-accent"
        >
          {prompt}
        </h2>
        {question.kind === 'next-phrase' && (
          <p className="mt-0.5 text-xs text-ink-3">
            {mixTitle({ name: question.mixName, jp: question.mixJp }, lang)}
          </p>
        )}
        <div className="mt-3 flex min-h-14 items-center">
          {question.kind === 'mix-opener' ? (
            <QuizText jp={question.promptJp} ro={question.promptRo} isTitle />
          ) : (
            <TokenText jp={question.promptJp} ro={question.promptRo} size="lg" />
          )}
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {question.options.map((option, i) => (
          <AnswerButton
            key={`${option.id}-${i}`}
            index={i}
            disabled={!!picked}
            onClick={() => pick(option)}
            tone={
              !picked
                ? 'idle'
                : isSame(option, question.answer)
                  ? 'right'
                  : isSame(option, picked)
                    ? 'wrong'
                    : 'faded'
            }
          >
            <QuizText jp={option.jp} ro={option.ro} isTitle={question.kind === 'which-mix'} />
          </AnswerButton>
        ))}
      </div>

      <div className="flex min-h-11 items-center justify-between gap-3">
        {!picked && <KeyTip keys={d.quizTipKey} />}
        <div role="status" className="min-w-0 text-sm font-semibold">
          {picked &&
            (isRight ? (
              <span className="flex items-center gap-2 text-ok">
                <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
                {d.quizCorrect}
              </span>
            ) : (
              <span className="flex items-start gap-2 text-accent">
                <CircleX className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  {d.quizMiss}{' '}
                  <span className="text-ink">
                    {question.kind === 'which-mix'
                      ? mixTitle({ name: question.answer.ro, jp: question.answer.jp }, lang)
                      : lang === 'ja'
                        ? question.answer.jp
                        : question.answer.ro}
                  </span>
                </span>
              </span>
            ))}
        </div>
        {picked && !isRight && (
          <Button ref={nextRef} variant="primary" onClick={advance} className="shrink-0">
            {isLast ? d.quizSeeScore : d.quizNext}
          </Button>
        )}
      </div>
    </DrillCard>
  );
}
