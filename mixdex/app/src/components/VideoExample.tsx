import { useEffect, useRef, useState, type RefObject } from 'react';
import { ExternalLink, Play, RotateCcw } from 'lucide-react';
import type { RhythmClip } from '../data/rhythm';
import { useDisplay } from '../display';
import { openClip, type Clip } from '../utils/youtubeClip';
import { Button, Chip, ScrollRow } from './ui';

interface VideoExampleProps {
  clips: RhythmClip[];
  clipRef: RefObject<{ clip: Clip; source: RhythmClip } | null>;
  onPlaying: (playing: boolean) => void;
  playing: boolean;
}

export function VideoExample({ clips, clipRef, onPlaying, playing }: VideoExampleProps) {
  const { d } = useDisplay();
  const [chosen, setChosen] = useState(0);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const report = useRef(onPlaying);
  report.current = onPlaying;
  const source = clips[chosen];

  useEffect(() => {
    if (!open || !host.current) return;
    let live = true;
    const fail = () => {
      if (!live) return;
      report.current(false);
      setFailed(true);
    };
    openClip(host.current, source, {
      onPlaying: (playing) => live && report.current(playing),
      onError: fail,
    }).then((clip) => {
      if (live) clipRef.current = { clip, source };
      else clip.destroy();
    }, fail);
    return () => {
      live = false;
      report.current(false);
      clipRef.current?.clip.destroy();
      clipRef.current = null;
    };
  }, [open, source, clipRef]);

  useEffect(() => {
    if (playing) picture.current?.scrollIntoView({ block: 'nearest' });
  }, [playing]);

  const watchUrl = `https://www.youtube.com/watch?v=${source.video}&t=${Math.floor(source.start)}s`;

  return (
    <section aria-label={d.videoExample} className="space-y-2">
      <h3 className="text-sm font-bold">{d.videoExample}</h3>
      {clips.length > 1 && (
        <ScrollRow label={d.videoExample} className="sm:mx-0 sm:px-0">
          {clips.map((clip, i) => (
            <Chip
              key={`${clip.video}-${clip.start}`}
              active={i === chosen}
              onClick={() => {
                setFailed(false);
                setChosen(i);
              }}
            >
              {clip.kind === 'live' ? d.videoLive : d.videoGuide} {i + 1}
            </Chip>
          ))}
        </ScrollRow>
      )}
      <div
        ref={picture}
        className="relative mx-auto aspect-video w-full overflow-hidden rounded-lg bg-sunken short:w-[min(100%,calc((100dvh-14rem)*16/9))]"
      >
        {open && !failed ? (
          <div ref={host} className="absolute inset-0 [&>iframe]:size-full" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            {failed ? (
              <p role="status" className="text-sm text-ink-2">
                {d.videoFailed}
              </p>
            ) : (
              <>
                <Button icon={Play} onClick={() => setOpen(true)}>
                  {d.videoPlay}
                </Button>
                <p className="text-xs text-ink-3">{d.videoNotice}</p>
              </>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="ctl inline-flex min-w-0 flex-1 basis-56 items-center gap-2 rounded text-sm text-accent underline-offset-4 hover:underline"
        >
          <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span lang="ja" className="line-clamp-1">
              {source.title}
            </span>
            <span className="block text-xs text-ink-3">{source.channel} / YouTube</span>
          </span>
        </a>
        {open && !failed && (
          <Button variant="ghost" icon={RotateCcw} onClick={() => clipRef.current?.clip.replay()}>
            {d.videoAgain}
          </Button>
        )}
      </div>
    </section>
  );
}
