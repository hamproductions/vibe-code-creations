import { ChevronLeft, ChevronRight, Play, Square } from 'lucide-react';
import type { RhythmRow } from '../data/rhythm';
import { useDisplay } from '../display';
import { SPEEDS, type RhythmSettings } from './mixRhythm';
import { Button, Segmented } from './ui';

/** The three things a learner changes: one line or all of it, how fast, and play. */
export function LearnDock({
  bpm,
  rows,
  settings,
  playing,
  away,
  onToggle,
  onLine,
}: {
  bpm: number;
  rows: RhythmRow[];
  settings: RhythmSettings;
  playing: boolean;
  /** Leaves its place to the video on a phone held sideways. */
  away: boolean;
  onToggle: () => void;
  onLine: (line: number) => void;
}) {
  const { d } = useDisplay();
  const { speed, line, onChange } = settings;
  const nextSpeed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
  const firstCalled = Math.max(0, rows.findIndex((row) => row.part !== 'starter'));
  const step = (by: number) => line !== undefined && onLine((line + by + rows.length) % rows.length);
  return (
    <div data-away={away || undefined} className="space-y-2 short:flex short:gap-2 short:space-y-0">
      <div className="flex items-center justify-between gap-2">
        <Segmented<'line' | 'whole'>
          label={d.partLabel}
          value={line === undefined ? 'whole' : 'line'}
          onChange={(part) => onChange({ line: part === 'whole' ? undefined : (line ?? firstCalled) })}
          options={[
            { value: 'line', label: d.lineByLine },
            { value: 'whole', label: d.wholeMix },
          ]}
        />
        <Button variant="ghost" onClick={() => onChange({ speed: nextSpeed })}>
          <span>{d.speedLabel}</span>
          <span className="font-extrabold tabular-nums text-ink">{speed}%</span>
          <span className="text-xs font-medium tabular-nums text-ink-3">
            {d.bpm(Math.round((bpm * Number(speed)) / 100))}
          </span>
        </Button>
      </div>
      <div className="flex gap-2 short:flex-1">
        {line !== undefined && (
          <Button aria-label={d.previousLine} icon={ChevronLeft} onClick={() => step(-1)} className="min-h-12 px-4" />
        )}
        <Button
          data-first
          variant="primary"
          icon={playing ? Square : Play}
          onClick={onToggle}
          className="min-h-12 flex-1 text-base"
        >
          {playing ? d.rhythmStop : d.rhythmPlay}
        </Button>
        {line !== undefined && (
          <Button aria-label={d.followingLine} icon={ChevronRight} onClick={() => step(1)} className="min-h-12 px-4" />
        )}
      </div>
    </div>
  );
}
