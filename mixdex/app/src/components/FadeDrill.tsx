import { useEffect, useMemo, useState } from 'react';
import { Check, Eye, EyeOff, Play, ScanEye, Shuffle, Square } from 'lucide-react';
import { CLAP_TOKEN } from '../data/parse';
import { rhythmOf } from '../data/rhythm';
import { useDisplay } from '../display';
import { lastInputWasPointer } from '../hooks/lastInput';
import { useHotkeys } from '../hooks/useHotkeys';
import { useCalledToken } from '../hooks/useRhythm';
import { buildGapIndices } from '../utils/practiceLogic';
import type { FadeLevel, LearnStatus, MixItem, RhythmSpeed } from '../types';
import { ChantStage, StarterCall } from './chant';
import { DrillCard, KeyTip, MixHeader, type QueueState } from './drill';
import { SoundToggle } from './controls';
import { SpeedControl, useMixRhythm } from './RhythmSection';
import { Button, IconButton, Segmented } from './ui';

interface FadeDrillProps {
  mix: MixItem;
  queue: QueueState;
  includeExt: boolean;
  firstLevel: FadeLevel;
  hideLevel: FadeLevel;
  onChangeFadeLevel: (level: FadeLevel) => void;
  onAnswer: (status: LearnStatus) => void;
  speed: RhythmSpeed;
  onChangeSpeed: (speed: RhythmSpeed) => void;
}

export function FadeDrill({
  mix,
  queue,
  includeExt,
  firstLevel,
  hideLevel,
  onChangeFadeLevel,
  onAnswer,
  speed,
  onChangeSpeed,
}: FadeDrillProps) {
  const { d } = useDisplay();
  const [fadeLevel, setFadeLevel] = useState(firstLevel);
  const [gapSeed, setGapSeed] = useState(1);
  const [peeked, setPeeked] = useState<Set<number>>(() => new Set());

  const tokens = useMemo(
    () => (includeExt ? [...mix.sequence, ...mix.extension] : mix.sequence),
    [mix, includeExt]
  );
  const gapIndices = useMemo(() => buildGapIndices(tokens, gapSeed), [tokens, gapSeed]);

  const hidden = useMemo(
    () =>
      tokens.flatMap((token, i) => {
        if (fadeLevel === 'read' || token.trim() === CLAP_TOKEN) return [];
        return fadeLevel !== 'gaps' || gapIndices.has(i) ? [i] : [];
      }),
    [tokens, fadeLevel, gapIndices]
  );
  const nextHidden = hidden.find((i) => !peeked.has(i));
  const allRevealed = hidden.length > 0 && nextHidden === undefined;

  const rhythm = rhythmOf(mix, includeExt);
  const player = useMixRhythm(mix, rhythm, { speed, line: undefined });
  const playing = player.source !== null;
  const calledIndex = useCalledToken(rhythm, playing, player.beat);
  useEffect(() => {
    if (calledIndex === undefined) return;
    setPeeked((prev) => (prev.has(calledIndex) ? prev : new Set(prev).add(calledIndex)));
  }, [calledIndex]);

  const togglePeek = (index: number) =>
    setPeeked((prev) => {
      const next = new Set(prev);
      if (!next.delete(index)) next.add(index);
      return next;
    });

  const revealNext = () => {
    if (nextHidden !== undefined) togglePeek(nextHidden);
    else setPeeked(new Set());
  };

  useHotkeys((e) => {
    if (e.code !== 'Space' || hidden.length === 0) return;
    const control = document.activeElement?.closest<HTMLElement>('button, a, input, summary');
    if (control && !lastInputWasPointer()) return;
    e.preventDefault();
    control?.blur();
    revealNext();
  });

  return (
    <DrillCard
      progress={{ value: queue.done.size, total: queue.mixes.length }}
      header={
        <>
          <MixHeader mix={mix} queue={queue} />
          <Segmented<FadeLevel>
            label={d.fadeLabel}
            value={fadeLevel}
            stretch
            onChange={(level) => {
              setFadeLevel(level);
              onChangeFadeLevel(level);
              setPeeked(new Set());
            }}
            options={[
              { value: 'read', label: d.fadeRead },
              { value: 'hints', label: d.fadeHints },
              { value: 'gaps', label: d.fadeGaps },
              { value: 'blind', label: d.fadeBlind },
            ]}
          />
        </>
      }
      dock={
        <div className="flex items-center gap-2">
          {fadeLevel === 'read' ? (
            <Button
              variant="primary"
              icon={EyeOff}
              onClick={() => {
                setFadeLevel(hideLevel);
                setPeeked(new Set());
              }}
              className="max-sm:flex-auto max-sm:px-2 max-sm:[&>svg]:hidden"
            >
              {d.hideAndTry}
            </Button>
          ) : (
            hidden.length > 0 && (
              <Button
                icon={allRevealed ? EyeOff : Eye}
                onClick={revealNext}
                className="max-sm:flex-auto max-sm:px-2 max-sm:[&>svg]:hidden"
              >
                {allRevealed ? d.hideAgain : d.revealNext}
              </Button>
            )
          )}
          <Button
            onClick={() => onAnswer('learning')}
            className="ml-auto max-sm:flex-auto max-sm:px-2"
          >
            {d.learning}
          </Button>
          <Button
            variant={fadeLevel === 'read' ? 'secondary' : 'primary'}
            icon={Check}
            onClick={() => onAnswer('learned')}
            className="max-sm:flex-auto max-sm:px-2"
          >
            {d.learned}
          </Button>
        </div>
      }
    >
      <div className="flex min-h-11 items-start justify-between gap-2">
        <StarterCall mix={mix} inline />
        {hidden.length > 0 && (
          <div className="-mr-2 ml-auto flex shrink-0">
            {fadeLevel === 'gaps' && (
              <IconButton
                label={d.reshuffleGaps}
                icon={Shuffle}
                onClick={() => {
                  setGapSeed((s) => s + 1);
                  setPeeked(new Set());
                }}
              />
            )}
            <IconButton
              label={d.revealAll}
              icon={ScanEye}
              aria-disabled={allRevealed}
              onClick={() => setPeeked(new Set(hidden))}
            />
          </div>
        )}
      </div>
      {rhythm && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Button
            icon={playing ? Square : Play}
            onClick={() => {
              if (playing) return player.stop();
              setPeeked(new Set());
              void player.play();
            }}
          >
            {playing ? d.rhythmStop : d.rhythmPlay}
          </Button>
          <SpeedControl compact bpm={rhythm.bpm} speed={speed} onChange={onChangeSpeed} />
          <SoundToggle />
        </div>
      )}
      <ChantStage
        mix={mix}
        includeExtension={includeExt}
        fadeLevel={fadeLevel}
        gapIndices={gapIndices}
        peeked={peeked}
        onTogglePeek={togglePeek}
        calledIndex={calledIndex}
      />
      {hidden.length > 0 && <KeyTip keys={d.fadeTipKey}>{d.fadeTip}</KeyTip>}
    </DrillCard>
  );
}
