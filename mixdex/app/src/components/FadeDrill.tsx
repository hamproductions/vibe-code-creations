import { useMemo, useState } from 'react';
import { Check, Eye, EyeOff, Shuffle } from 'lucide-react';
import { CLAP_TOKEN } from '../data/parse';
import { useDisplay } from '../display';
import { lastInputWasPointer } from '../hooks/lastInput';
import { useHotkeys } from '../hooks/useHotkeys';
import { buildGapIndices } from '../utils/practiceLogic';
import type { FadeLevel, MixItem } from '../types';
import { ChantStage, StarterCall } from './chant';
import { DrillCard, KeyTip, MixHeader, type QueueState } from './drill';
import { Button, IconButton, Segmented } from './ui';

interface FadeDrillProps {
  mix: MixItem;
  queue: QueueState;
  includeExt: boolean;
  fadeLevel: FadeLevel;
  onChangeFadeLevel: (level: FadeLevel) => void;
  onGotIt: () => void;
}

export function FadeDrill({
  mix,
  queue,
  includeExt,
  fadeLevel,
  onChangeFadeLevel,
  onGotIt,
}: FadeDrillProps) {
  const { d } = useDisplay();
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
      progress={{ value: queue.learned.size, total: queue.mixes.length }}
      header={
        <>
          <MixHeader mix={mix} queue={queue} />
          <Segmented<FadeLevel>
            label={d.fadeLabel}
            value={fadeLevel}
            stretch
            onChange={(level) => {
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
          {hidden.length > 0 && (
            <>
              <Button
                icon={allRevealed ? EyeOff : undefined}
                onClick={revealNext}
                className="max-sm:flex-1"
              >
                {allRevealed ? d.hideAgain : d.revealNext}
              </Button>
              <IconButton
                label={d.revealAll}
                icon={Eye}
                aria-disabled={allRevealed}
                onClick={() => setPeeked(new Set(hidden))}
              />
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
            </>
          )}
          <Button variant="primary" icon={Check} onClick={onGotIt} className="ml-auto max-sm:flex-1">
            {queue.mixes.length > 1 ? d.gotItNext : d.gotItDone}
          </Button>
        </div>
      }
    >
      <StarterCall mix={mix} inline />
      <ChantStage
        mix={mix}
        includeExtension={includeExt}
        fadeLevel={fadeLevel}
        gapIndices={gapIndices}
        peeked={peeked}
        onTogglePeek={togglePeek}
      />
      {hidden.length > 0 && <KeyTip keys={d.fadeTipKey}>{d.fadeTip}</KeyTip>}
    </DrillCard>
  );
}
