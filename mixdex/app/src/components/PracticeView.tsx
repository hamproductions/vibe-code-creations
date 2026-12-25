import { useEffect, useMemo, useRef, useState } from 'react';
import { EyeOff, ListOrdered, MessageCircleQuestion, RotateCcw } from 'lucide-react';
import { BIG3, resolveMixes } from '../data/families';
import { useDisplay } from '../display';
import type { FadeLevel, LearnStatus, PracticeMode, RhythmSpeed } from '../types';
import { ScriptToggle } from './controls';
import { DrillCard, DrillResult, type QueueState } from './drill';
import { FadeDrill } from './FadeDrill';
import { OrderBuilder } from './OrderBuilder';
import { PracticeSet } from './PracticeSet';
import { QuickQuiz } from './QuickQuiz';
import { SubsetPickerModal } from './SubsetPickerModal';
import { Button, Segmented } from './ui';

interface PracticeViewProps {
  mode: PracticeMode;
  onChangeMode: (mode: PracticeMode) => void;
  selectedSlugs: string[];
  onChangeSet: (slugs: string[]) => void;
  onApplyPicks: (slugs: string[]) => void;
  activeIndex: number;
  onChangeActiveIndex: (index: number) => void;
  includeExt: boolean;
  onChangeIncludeExt: (on: boolean) => void;
  fadeLevel: FadeLevel;
  onChangeFadeLevel: (level: FadeLevel) => void;
  pickerOpen: boolean;
  onOpenPicker: () => void;
  onClosePicker: () => void;
  customSlugs: string[];
  speed: RhythmSpeed;
  onChangeSpeed: (speed: RhythmSpeed) => void;
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function PracticeView({
  mode,
  onChangeMode,
  selectedSlugs,
  onChangeSet,
  onApplyPicks,
  activeIndex,
  onChangeActiveIndex,
  includeExt,
  onChangeIncludeExt,
  fadeLevel,
  onChangeFadeLevel,
  pickerOpen,
  onOpenPicker,
  onClosePicker,
  customSlugs,
  speed,
  onChangeSpeed,
}: PracticeViewProps) {
  const { d, progress, setStatus } = useDisplay();
  const [done, setDone] = useState<Set<string>>(() => new Set());
  const [finished, setFinished] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const mixes = useMemo(() => {
    const resolved = resolveMixes([...new Set(selectedSlugs)]);
    return resolved.length > 0 ? resolved : BIG3;
  }, [selectedSlugs]);
  const index = activeIndex < mixes.length ? activeIndex : 0;
  const mix = mixes[index];

  const setKey = mixes.map((m) => m.slug).sort().join(',');
  useEffect(() => {
    setDone(new Set());
    setFinished(false);
  }, [setKey, mode]);

  const drillRef = useRef<HTMLDivElement>(null);
  const shownMix = useRef(mix.slug);
  useEffect(() => {
    if (shownMix.current === mix.slug) return;
    shownMix.current = mix.slug;
    const drill = drillRef.current;
    if (drill && drill.getBoundingClientRect().top < 0) drill.scrollIntoView({ block: 'start' });
  }, [mix.slug]);

  const hasExtension =
    mode === 'quiz' ? mixes.some((m) => m.extension.length > 0) : mix.extension.length > 0;
  const withExt = includeExt && hasExtension;

  const queue: QueueState = {
    mixes,
    index,
    done,
    onSelect: (i) => {
      setFinished(false);
      onChangeActiveIndex(i);
    },
    onShuffle: () => onChangeSet(shuffled(mixes.map((m) => m.slug))),
  };

  const markStarted = (slug: string) => {
    if (!progress[slug]) setStatus(slug, 'learning');
  };

  const markDone = (slug: string): Set<string> => {
    const next = new Set(done).add(slug);
    setDone(next);
    return next;
  };

  const answer = (status: LearnStatus) => {
    setStatus(mix.slug, status);
    goToNext(markDone(mix.slug));
  };

  const goToNext = (done: Set<string>) => {
    for (let step = 1; step <= mixes.length; step++) {
      const i = (index + step) % mixes.length;
      if (!done.has(mixes[i].slug)) {
        onChangeActiveIndex(i);
        return;
      }
    }
    setFinished(true);
  };

  const startOver = () => {
    setDone(new Set());
    setFinished(false);
    setAttempt((n) => n + 1);
    onChangeActiveIndex(0);
  };

  const continueIn = (nextMode: PracticeMode) => {
    onChangeMode(nextMode);
    onChangeActiveIndex(0);
  };

  const drillKey = `${mix.slug}:${withExt}:${attempt}`;
  const drillHadFocus = useRef(false);
  useEffect(() => {
    const onFocus = (e: FocusEvent) => {
      drillHadFocus.current = !!drillRef.current?.contains(e.target as Node);
    };
    document.addEventListener('focusin', onFocus);
    return () => document.removeEventListener('focusin', onFocus);
  }, []);
  useEffect(() => {
    if (!drillHadFocus.current || document.activeElement !== document.body) return;
    drillRef.current
      ?.querySelector<HTMLElement>('[data-drill-heading]')
      ?.focus({ preventScroll: true });
  }, [drillKey, finished, mode]);

  const orderRemaining = mixes.some((m) => m.slug !== mix.slug && !done.has(m.slug));
  const unlearned = mixes.filter((m) => progress[m.slug] !== 'learned').map((m) => m.slug);
  const canNarrow = unlearned.length > 0 && unlearned.length < mixes.length;

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-x-10 gap-y-4 px-4 pb-10 pt-4 sm:px-6 md:pt-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <h1 className="sr-only">{d.navPractice}</h1>
      <PracticeSet
        queue={queue}
        showActive={mode !== 'quiz' && !finished}
        canShuffle={mode !== 'quiz'}
        customSlugs={customSlugs}
        onChangeSet={onChangeSet}
        onOpenPicker={onOpenPicker}
      />

      <div className="min-w-0 max-w-3xl space-y-3">
        <Segmented<PracticeMode>
          label={d.modeLabel}
          value={mode}
          onChange={onChangeMode}
          stretch
          options={[
            { value: 'fade', label: d.modeFade, icon: EyeOff },
            { value: 'order', label: d.modeOrder, icon: ListOrdered },
            { value: 'quiz', label: d.modeQuiz, icon: MessageCircleQuestion },
          ]}
        />
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <ScriptToggle />
          {hasExtension && (
            <label className="ctl inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-ink-2">
              <input
                type="checkbox"
                checked={includeExt}
                onChange={(e) => onChangeIncludeExt(e.target.checked)}
                className="size-4 accent-accent-fill"
              />
              {d.includeExt}
            </label>
          )}
        </div>

        <div ref={drillRef} className="scroll-mt-2 md:scroll-mt-16">
          {mode === 'fade' &&
            (finished ? (
              <DrillCard progress={{ value: done.size, total: mixes.length }} header={null}>
                <DrillResult
                  title={d.setDone}
                  detail={d.setSummary(mixes.length - unlearned.length, unlearned.length)}
                >
                  <Button icon={RotateCcw} onClick={startOver}>
                    {d.startOver}
                  </Button>
                  {canNarrow ? (
                    <Button variant="primary" autoFocus onClick={() => onChangeSet(unlearned)}>
                      {d.practiceRemaining(unlearned.length)}
                    </Button>
                  ) : (
                    <Button variant="primary" autoFocus onClick={() => continueIn('order')}>
                      {d.tryMode(d.modeOrder)}
                    </Button>
                  )}
                </DrillResult>
              </DrillCard>
            ) : (
              <FadeDrill
                key={drillKey}
                mix={mix}
                queue={queue}
                includeExt={withExt}
                fadeLevel={fadeLevel}
                onChangeFadeLevel={onChangeFadeLevel}
                onAnswer={answer}
                speed={speed}
                onChangeSpeed={onChangeSpeed}
              />
            ))}

          {mode === 'order' && (
            <OrderBuilder
              key={drillKey}
              mix={mix}
              queue={queue}
              includeExt={withExt}
              onComplete={(slug) => {
                markStarted(slug);
                markDone(slug);
              }}
              onRestart={() => setAttempt((n) => n + 1)}
              next={
                orderRemaining
                  ? { label: d.nextMix, onClick: () => goToNext(done) }
                  : { label: d.tryMode(d.modeQuiz), onClick: () => continueIn('quiz') }
              }
            />
          )}

          {mode === 'quiz' && (
            <QuickQuiz
              key={`${setKey}:${withExt}`}
              subset={mixes}
              includeExt={withExt}
              onComplete={markStarted}
            />
          )}
        </div>
      </div>

      {pickerOpen && (
        <SubsetPickerModal
          initialSlugs={mixes.map((m) => m.slug)}
          onApply={onApplyPicks}
          onClose={onClosePicker}
        />
      )}
    </div>
  );
}
