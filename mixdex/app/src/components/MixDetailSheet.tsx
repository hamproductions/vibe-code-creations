import { useEffect, useMemo, useRef } from 'react';
import { Play } from 'lucide-react';
import { dexNumber } from '../data/families';
import { categoryLabel, mixSubtitle, mixTitle } from '../data/i18n';
import { rhythmOf, rhythmRows } from '../data/rhythm';
import { useDisplay } from '../display';
import type { MixItem } from '../types';
import { audioEngine } from '../utils/audioEngine';
import { hasOshiSlot } from '../utils/practiceLogic';
import { CallStage } from './CallStage';
import { ChantLines, StarterCall } from './chant';
import { EndingToggle } from './controls';
import { LearnDock } from './LearnDock';
import { MixAbout } from './MixAbout';
import { timingLabel } from './MixList';
import { useMixRhythm, type RhythmSettings } from './mixRhythm';
import { RhythmChant } from './RhythmChant';
import { StatusButtons } from './status';
import { Button, Dialog } from './ui';
import { VideoExample } from './VideoExample';

interface MixDetailSheetProps {
  mix: MixItem;
  onSelectMix: (mix: MixItem) => void;
  onStartPractice: (mix: MixItem) => void;
  onClose: () => void;
  rhythmSettings: RhythmSettings;
}

export function MixDetailSheet({
  mix,
  onSelectMix,
  onStartPractice,
  onClose,
  rhythmSettings,
}: MixDetailSheetProps) {
  const { d, lang, oshiName, setOshiName } = useDisplay();
  const { line: asked, ending, onChange } = rhythmSettings;

  const rhythm = rhythmOf(mix, ending);
  const rows = useMemo(() => (rhythm ? rhythmRows(mix, rhythm) : []), [mix, rhythm]);
  const line = asked !== undefined && asked < rows.length ? asked : undefined;
  const settings = { ...rhythmSettings, line };
  const player = useMixRhythm(mix, rhythm, settings);
  const { play, stop } = player;
  const playing = player.source !== null;
  const onVideo = player.source === 'video';
  const shownLine = onVideo ? undefined : line;

  const playLine = useRef(false);
  useEffect(() => {
    if (!playLine.current) return;
    playLine.current = false;
    void play();
  }, [play]);
  const start = (patch: Partial<Pick<RhythmSettings, 'speed' | 'line'>>) => {
    audioEngine.unlock();
    if (Object.entries(patch).every(([key, value]) => settings[key as keyof typeof patch] === value)) {
      return void play();
    }
    playLine.current = true;
    onChange(patch);
  };
  const change = onVideo ? start : onChange;
  const repeat = (next: number) => (playing ? change : start)({ line: next });

  const starterOnBeat = !!rhythm?.words.some((word) => word.token < 0);
  const timing = timingLabel(mix, d);
  const practice = (
    <Button
      variant={rhythm ? 'secondary' : 'primary'}
      icon={rhythm ? undefined : Play}
      onClick={() => onStartPractice(mix)}
      className={rhythm ? undefined : 'min-h-12 w-full text-base'}
    >
      {d.practiceThis}
    </Button>
  );

  return (
    <Dialog
      variant="side"
      title={mixTitle(mix, lang)}
      onClose={onClose}
      meta={
        <div className="mb-0.5 flex flex-wrap gap-x-3 text-xs text-ink-3">
          <span className="font-bold tabular-nums text-ink-2">{dexNumber(mix)}</span>
          <span>{categoryLabel(mix.category, lang)}</span>
          {timing && <span>{timing}</span>}
          {mix.baisoku >= 2 && <span className="font-bold text-ink-2">{d.baisoku(mix.baisoku)}</span>}
          <span lang={lang === 'en' ? 'ja' : 'en'}>{mixSubtitle(mix, lang)}</span>
        </div>
      }
      action={rhythm && practice}
      top={
        rhythm && (
          <CallStage
            mix={mix}
            rhythm={rhythm}
            rows={rows}
            line={shownLine}
            beat={player.beat}
            playing={playing}
          />
        )
      }
      footer={
        rhythm ? (
          <LearnDock
            bpm={rhythm.bpm}
            rows={rows}
            settings={{ ...settings, onChange: change }}
            away={onVideo}
            playing={playing}
            onToggle={playing ? stop : () => void play()}
            onLine={repeat}
          />
        ) : (
          practice
        )
      }
    >
      <div className="space-y-5 px-4 py-4 sm:px-6">
        {!starterOnBeat && <StarterCall mix={mix} />}
        {rhythm ? (
          <RhythmChant
            mix={mix}
            rhythm={rhythm}
            loopRow={shownLine}
            onLoopRow={repeat}
            beat={player.beat}
            playing={playing}
            follow={!onVideo}
          />
        ) : (
          <>
            <ChantLines tokens={mix.sequence} readings={mix.reading} layout={mix.layout} />
            <p className="text-sm text-ink-2">{d.rhythmNotMeasured}</p>
          </>
        )}
        {!mix.baseSlug && rhythm?.ending && (
          <EndingToggle checked={ending} onChange={(on) => onChange({ ending: on, line: undefined })} />
        )}
        {mix.extension.length > 0 && !rhythm?.ending && (
          <div>
            <div className="mb-2 flex gap-3 text-xs font-bold text-accent">
              {d.optionalEnding}
              {mix.extTiming > 0 && <span className="font-semibold text-ink-3">{d.bars(mix.extTiming)}</span>}
            </div>
            <ChantLines tokens={mix.extension} readings={mix.extReading} layout={mix.extLayout} />
            {rhythm && <p className="mt-2 text-xs text-ink-3">{d.endingNotMeasured}</p>}
          </div>
        )}
        {hasOshiSlot(mix) && (
          <label className="block max-w-xs text-xs font-semibold text-ink-3">
            {d.oshiLabel}
            <input
              type="text"
              value={oshiName}
              onChange={(e) => setOshiName(e.target.value)}
              placeholder={d.oshiPlaceholder}
              className="ctl mt-1 block w-full rounded-lg border border-edge bg-surface px-3 text-base font-normal text-ink placeholder:text-ink-3 md:text-sm"
            />
          </label>
        )}
        <StatusButtons mix={mix} />
        {rhythm && rhythm.clips.length > 0 && (
          <VideoExample key={mix.slug} clips={rhythm.clips} clipRef={player.clipRef} onPlaying={player.onVideo} playing={onVideo} />
        )}
        <MixAbout mix={mix} rhythm={rhythm} ending={ending} onSelectMix={onSelectMix} />
      </div>
    </Dialog>
  );
}
