import { useMemo } from 'react';
import { endingStart, rhythmRows, voiceFile, type MixRhythm } from '../data/rhythm';
import { useDisplay } from '../display';
import { useRhythm } from '../hooks/useRhythm';
import type { MixItem, RhythmSpeed } from '../types';
import { cx, Segmented } from './ui';

export interface RhythmSettings {
  speed: RhythmSpeed;
  line: number | undefined;
  ending: boolean;
  onChange: (patch: { speed?: RhythmSpeed; line?: number | undefined; ending?: boolean }) => void;
}

export const SPEEDS: RhythmSpeed[] = ['50', '75', '100'];

export function useMixRhythm(
  mix: MixItem,
  rhythm: MixRhythm | undefined,
  { speed, line }: Pick<RhythmSettings, 'speed' | 'line'>
) {
  const range = useMemo(() => {
    if (!rhythm) return { start: 0, end: 0, head: 0, tail: 0, loop: false };
    const rows = rhythmRows(mix, rhythm);
    const row = line === undefined ? undefined : rows[line];
    const [first, last] = row ? [row, row] : [rows[0], rows[rows.length - 1]];
    const tail = rows[rows.indexOf(last) + 1]?.head ?? 0;
    return {
      start: first.start,
      end: last.end,
      head: first.head,
      tail,
      silentFrom: endingStart(rhythm),
      loop: row !== undefined,
    };
  }, [mix, rhythm, line]);
  const voiceUrl = rhythm && voiceFile(mix, speed);
  return useRhythm(rhythm, range, Number(speed) / 100, voiceUrl);
}

export function SpeedControl({
  bpm,
  speed,
  onChange,
  compact = false,
}: {
  compact?: boolean;
  bpm: number;
  speed: RhythmSpeed;
  onChange: (speed: RhythmSpeed) => void;
}) {
  const { d } = useDisplay();
  return (
    <div className="flex items-center gap-2">
      <Segmented<RhythmSpeed>
        label={d.speedLabel}
        value={speed}
        onChange={onChange}
        options={SPEEDS.map((value) => ({ value, label: `${value}%` }))}
      />
      <span className={cx('text-xs tabular-nums text-ink-3', compact && 'max-sm:hidden')}>
        {d.bpm(Math.round((bpm * Number(speed)) / 100))}
      </span>
    </div>
  );
}
