import { useEffect, useMemo, useRef, useState } from 'react';
import { Lightbulb, RotateCcw } from 'lucide-react';
import { useDisplay } from '../display';
import { useHotkeys } from '../hooks/useHotkeys';
import { audioEngine } from '../utils/audioEngine';
import { buildOrderWindow, type OrderChoice } from '../utils/practiceLogic';
import type { MixItem } from '../types';
import { StarterCall, TokenText } from './chant';
import { SoundToggle } from './controls';
import { StatusButtons } from './status';
import { AnswerButton, DrillCard, DrillResult, KeyTip, MixHeader, type QueueState } from './drill';
import { Button, IconButton } from './ui';

interface OrderBuilderProps {
  mix: MixItem;
  queue: QueueState;
  includeExt: boolean;
  onComplete: (slug: string) => void;
  onRestart: () => void;
  next: { label: string; onClick: () => void };
}

export function OrderBuilder({
  mix,
  queue,
  includeExt,
  onComplete,
  onRestart,
  next,
}: OrderBuilderProps) {
  const { d } = useDisplay();
  const [completed, setCompleted] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);
  const [hintActive, setHintActive] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const choicesRef = useRef<HTMLDivElement>(null);
  const refocusAt = useRef<number | null>(null);

  const sequence = useMemo(
    () => (includeExt ? [...mix.sequence, ...mix.extension] : mix.sequence),
    [mix, includeExt]
  );
  const reading = useMemo(
    () => (includeExt ? [...mix.reading, ...mix.extReading] : mix.reading),
    [mix, includeExt]
  );
  const choices = useMemo(
    () => buildOrderWindow(sequence, reading, completed, 6),
    [sequence, reading, completed]
  );
  const total = sequence.length;
  const done = completed >= total;

  useEffect(() => {
    if (wrongIndex === null) return;
    const timer = window.setTimeout(() => setWrongIndex(null), 600);
    return () => window.clearTimeout(timer);
  }, [wrongIndex]);

  useEffect(() => {
    boardRef.current?.scrollTo({ top: boardRef.current.scrollHeight });
    if (completed > 0) choicesRef.current?.scrollIntoView({ block: 'nearest' });
    const position = refocusAt.current;
    const buttons = choicesRef.current?.children;
    if (position === null || !buttons) return;
    refocusAt.current = null;
    (buttons[Math.min(position, buttons.length - 1)] as HTMLElement).focus({ preventScroll: true });
  }, [completed]);

  const pick = (choice: OrderChoice, position: number) => {
    if (done) return;
    if (choice.jp !== sequence[completed]) {
      audioEngine.playMiss();
      setMistakes((m) => m + 1);
      setStreak(0);
      setWrongIndex(choice.tokenIndex);
      return;
    }
    audioEngine.playCorrect();
    if (choicesRef.current?.contains(document.activeElement)) refocusAt.current = position;
    setWrongIndex(null);
    setHintActive(false);
    setStreak((s) => s + 1);
    setCompleted(completed + 1);
    if (completed + 1 >= total) onComplete(mix.slug);
  };

  useHotkeys((e) => {
    const position = Number(e.key) - 1;
    const choice = choices[position];
    if (!choice) return;
    e.preventDefault();
    pick(choice, position);
  });

  return (
    <DrillCard
      progress={{ value: completed, total }}
      header={
        <MixHeader mix={mix} queue={queue}>
          <SoundToggle />
        </MixHeader>
      }
    >
      <StarterCall mix={mix} inline />

      <div
        ref={boardRef}
        role="group"
        aria-label={d.orderBoard}
        className="flex max-h-[20dvh] min-h-14 flex-wrap content-start items-start gap-x-5 gap-y-2.5 overflow-y-auto border-y border-line py-3 sm:max-h-72"
      >
        {sequence.slice(0, completed).map((jp, i) => (
          <TokenText key={i} jp={jp} ro={reading[i]} />
        ))}
        {!done && (
          <span className="inline-flex h-9 min-w-14 items-center justify-center rounded-md border border-dashed border-edge px-3 text-sm font-bold text-ink-2">
            ?
          </span>
        )}
      </div>

      {done ? (
        <DrillResult
          title={mistakes === 0 ? d.orderPerfect : d.orderComplete}
          detail={d.orderMistakes(mistakes)}
          status={<StatusButtons mix={mix} />}
        >
          <Button icon={RotateCcw} onClick={onRestart}>
            {d.orderAgain}
          </Button>
          <Button variant="primary" autoFocus onClick={next.onClick}>
            {next.label}
          </Button>
        </DrillResult>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-x-3">
            <p className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 text-sm font-bold">
              {d.orderNextPrompt}
              <span className="text-xs font-semibold tabular-nums text-ink-3">
                {d.orderStep(completed + 1, total)}
              </span>
              {streak >= 2 && (
                <span className="text-xs font-semibold text-ok">{d.orderStreak(streak)}</span>
              )}
              {mistakes > 0 && (
                <span className="text-xs font-semibold text-ink-3">{d.orderMistakes(mistakes)}</span>
              )}
            </p>
            <div className="-mr-2 flex shrink-0">
              <Button variant="ghost" icon={Lightbulb} className="px-2" onClick={() => setHintActive(true)}>
                {d.orderHint}
              </Button>
              <IconButton
                label={d.orderRestart}
                icon={RotateCcw}
                disabled={completed === 0 && mistakes === 0}
                onClick={onRestart}
              />
            </div>
          </div>
          <div ref={choicesRef} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {choices.map((choice, i) => (
              <AnswerButton
                key={choice.tokenIndex}
                index={i}
                onClick={() => pick(choice, i)}
                tone={
                  wrongIndex === choice.tokenIndex
                    ? 'wrong'
                    : hintActive && choice.jp === sequence[completed]
                      ? 'hint'
                      : 'idle'
                }
              >
                <TokenText jp={choice.jp} ro={choice.ro} />
              </AnswerButton>
            ))}
          </div>
          <KeyTip keys={d.orderTipKey} />
        </div>
      )}
    </DrillCard>
  );
}
