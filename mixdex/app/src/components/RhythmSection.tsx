import { useMemo } from 'react';
import { endingStart, rhythmRows, voiceFile, type MixRhythm } from '../data/rhythm';
import { useDisplay } from '../display';
import { useRhythm } from '../hooks/useRhythm';
import type { MixItem, RhythmSpeed } from '../types';
import { EndingToggle, SoundToggle } from './controls';
import { RhythmChant } from './RhythmChant';
import { cx, Segmented } from './ui';
import { VideoExample } from './VideoExample';

export interface RhythmSettings {
  speed: RhythmSpeed;
  line: number | undefined;
  ending: boolean;
  onChange: (patch: { speed?: RhythmSpeed; line?: number | undefined; ending?: boolean }) => void;
}

const SPEEDS: RhythmSpeed[] = ['50', '75', '100'];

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

export function RhythmSection({
  mix,
  rhythm,
  settings,
  player,
}: {
  mix: MixItem;
  rhythm: MixRhythm;
  settings: RhythmSettings;
  player: ReturnType<typeof useMixRhythm>;
}) {
  const { d } = useDisplay();
  const { speed, line, ending, onChange } = settings;
  const playableEnding = !mix.baseSlug && rhythm.ending;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <SpeedControl
          bpm={rhythm.bpm}
          speed={speed}
          onChange={(next) => onChange({ speed: next })}
        />
        <div className="flex items-center gap-2">
          {playableEnding && (
            <EndingToggle
              checked={ending}
              onChange={(on) => onChange({ ending: on, line: undefined })}
            />
          )}
          <SoundToggle />
        </div>
      </div>
      <div className="space-y-1 text-xs text-ink-3">
        {rhythm.written && (
          <p>
            {d.rhythmWritten}{' '}
            <a href={rhythm.written} target="_blank" rel="noreferrer" className="ctl rounded font-semibold text-accent underline-offset-4 hover:underline">
              {d.rhythmPage}
            </a>
          </p>
        )}
        {!rhythm.takenFrom && ending && rhythm.ending?.takenFrom && (
          <p>{d.endingWritten}</p>
        )}
        <p>{d.rhythmTip}</p>
      </div>
      <RhythmChant
        mix={mix}
        rhythm={rhythm}
        loopRow={line}
        onLoopRow={(next) => onChange({ line: next })}
        beat={player.beat}
        playing={player.source !== null}
      />
      {rhythm.clips.length > 0 && (
        <VideoExample
          key={mix.slug}
          clips={rhythm.clips}
          clipRef={player.clipRef}
          onPlaying={player.onVideo}
        />
      )}
      <p className="text-xs leading-relaxed text-ink-3">
        {!rhythm.takenFrom && d.rhythmSource(rhythm.takes, rhythm.beats / 4, rhythm.bpmRange)}
        {' '}
        {d.voiceCredit}
      </p>
    </div>
  );
}
