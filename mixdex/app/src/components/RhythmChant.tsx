import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Repeat } from 'lucide-react';
import { rhythmRows, type MixRhythm, type RhythmRow, type RhythmWord } from '../data/rhythm';
import { useDisplay } from '../display';
import type { MixItem } from '../types';
import { labelsOf, spokenLine, useFonts, widthInEm, type Label } from './rhythmLabels';
import { cx } from './ui';

const MAX_FONT = 18;
const MIN_FONT = 10;
const SUB_RATIO = 0.62;
const MIN_SUB = 10;
const GAP_PX = 6;

interface RhythmChantProps {
  mix: MixItem;
  rhythm: MixRhythm;
  loopRow: number | undefined;
  onLoopRow: (row: number) => void;
  beat: () => number | null;
  playing: boolean;
  /** Keep the called line in view until the reader scrolls or uses something else on the page. */
  follow: boolean;
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** The biggest type for the words, and for their readings, in which no word runs into the next one. */
function fitFonts(rows: RhythmRow[], labels: Map<RhythmWord, Label>, perBeat: number) {
  let font = MAX_FONT;
  let sub = MAX_FONT * SUB_RATIO;
  for (const row of rows) {
    row.words.forEach((word, i) => {
      const next = row.words[i + 1]?.at[0] ?? Math.max(row.end, word.at[0] + 1);
      const room = (next - word.at[0]) * perBeat - GAP_PX;
      const label = labels.get(word)!;
      font = Math.min(font, room / widthInEm(label.main, 'main'));
      if (label.sub) sub = Math.min(sub, room / widthInEm(label.sub, 'sub'));
    });
  }
  return [Math.max(MIN_FONT, Math.floor(font)), Math.max(MIN_SUB, sub)];
}

/** All lines of the chant on their beats, small. Tapping one repeats it on the stage. */
export function RhythmChant({ mix, rhythm, loopRow, onLoopRow, beat, playing, follow }: RhythmChantProps) {
  const { d, scriptMode, oshiName } = useDisplay();
  const [ref, width] = useWidth();
  useFonts();
  const rows = useMemo(() => rhythmRows(mix, rhythm), [mix, rhythm]);

  const labels = useMemo(
    () => labelsOf(mix, rhythm, scriptMode, oshiName),
    [mix, rhythm, scriptMode, oshiName]
  );

  const held = useRef(false);
  useEffect(() => {
    held.current = false;
  }, [playing, loopRow]);
  useEffect(() => {
    const page = ref.current?.closest('.overflow-y-auto');
    if (!page) return;
    const hold = () => {
      held.current = true;
    };
    const onFocus = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) hold();
    };
    page.addEventListener('wheel', hold, { passive: true });
    page.addEventListener('touchmove', hold, { passive: true });
    page.addEventListener('focusin', onFocus);
    return () => {
      page.removeEventListener('wheel', hold);
      page.removeEventListener('touchmove', hold);
      page.removeEventListener('focusin', onFocus);
    };
  }, [ref]);

  const longest = Math.max(...rows.map((row) => row.end - row.start));
  const lead = Math.max(0, ...rows.map((row) => row.start - (row.words[0]?.at[0] ?? row.start)));
  const tail = Math.max(0, ...rows.map((row) => (row.words.at(-1)?.at[0] ?? row.start) - row.end + 1));
  const perBeat = width / (longest + lead + tail);
  const [font, subFont] = fitFonts(rows, labels, perBeat);
  const clapGap = Math.min(1, ...rhythm.claps.slice(1).map((at, i) => at - rhythm.claps[i]));
  const clapSize = Math.min(font, clapGap * perBeat - 2);
  const x = (row: RhythmRow, at: number) => (at - row.start + lead) * perBeat;

  useEffect(() => {
    const root = ref.current;
    if (!root || !playing) return;
    const marks = [...root.querySelectorAll<HTMLElement>('[data-from]')].map((el) => ({
      el,
      from: Number(el.dataset.from),
      to: Number(el.dataset.to),
    }));
    const heads = [...root.querySelectorAll<HTMLElement>('[data-head]')];
    let shown = -1;
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const heard = beat();
      if (heard === null) return;
      const now = loopRow !== undefined && heard < rows[loopRow].start - rows[loopRow].head ? -Infinity : heard;
      for (const { el, from, to } of marks) {
        const state = now < from ? '' : now < to ? 'now' : 'past';
        if (el.dataset.state !== state) el.dataset.state = state;
      }
      const active = rows.findIndex(
        (row, i) => now >= row.start - row.head && now < row.end - (rows[i + 1]?.head ?? 0)
      );
      heads.forEach((head, i) => {
        head.style.opacity = i === active ? '1' : '0';
        if (i === active) head.style.transform = `translateX(${x(rows[i], now)}px)`;
      });
      if (active !== shown && active >= 0) {
        shown = active;
        if (follow && !held.current) {
          heads[active].closest('button')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      marks.forEach(({ el }) => delete el.dataset.state);
      heads.forEach((head) => (head.style.opacity = '0'));
    };
  }, [playing, beat, rows, perBeat, lead, labels, loopRow, follow]);

  return (
    <div ref={ref} className="select-none">
      {width > 0 &&
        rows.map((row, i) => {
          const looped = loopRow === i;
          const beats = Array.from({ length: row.end - row.start }, (_, n) => row.start + n);
          const spoken = spokenLine(row, labels);
          return (
            <Fragment key={i}>
              {row.part && (
                <div className="pb-1 pt-3 text-xs font-bold text-accent first:pt-0">
                  {row.part === 'starter' ? d.starterCall : d.optionalEnding}
                </div>
              )}
              <button
                type="button"
                aria-pressed={looped}
                aria-label={d.loopLine(spoken)}
                onClick={() => onLoopRow(i)}
                className={cx(
                  'relative block w-full rounded-sm pb-3 pt-2 text-left transition-colors',
                  loopRow !== undefined && !looped && 'text-ink-3 hover:text-ink'
                )}
              >
                <span
                  className="relative block"
                  style={{ height: font * (scriptMode === 'paired' ? 2 : 1.4) }}
                >
                  {row.words.map((word, n) => {
                    const label = labels.get(word)!;
                    return (
                      <span
                        key={n}
                        data-from={word.at[0]}
                        data-to={word.end}
                        className="absolute bottom-1 flex flex-col whitespace-nowrap data-[state=now]:text-accent data-[state=past]:text-ink-3"
                        style={{
                          left: x(row, word.at[0]),
                          transform: `translateX(min(0px, ${width - x(row, word.at[0])}px - 100%))`,
                        }}
                      >
                        <span
                          lang={scriptMode === 'romaji' ? undefined : 'ja'}
                          className="font-jp font-black leading-tight"
                          style={{ fontSize: font }}
                        >
                          {label.main}
                        </span>
                        {label.sub && (
                          <span
                            className="font-medium leading-tight"
                            style={{ fontSize: subFont }}
                          >
                            {label.sub}
                          </span>
                        )}
                      </span>
                    );
                  })}
                  {row.claps.map((clap) => (
                    <span
                      key={clap}
                      data-from={clap}
                      data-to={clap + 0.5}
                      className="absolute bottom-1"
                      style={{ left: x(row, clap), fontSize: clapSize }}
                    >
                      👏
                    </span>
                  ))}
                </span>
                <span
                  aria-hidden="true"
                  className="relative block h-3 border-t border-edge"
                  style={{ width: x(row, row.end) }}
                >
                  {beats.map((at) => (
                    <span
                      key={at}
                      className={cx(
                        'absolute top-0 w-px bg-edge',
                        at % 4 === 0 ? 'h-3 w-0.5' : 'h-1.5'
                      )}
                      style={{ left: x(row, at) }}
                    />
                  ))}
                  {row.words
                    .flatMap((word) => word.at)
                    .map((at, n) => (
                      <span
                        key={`${at}-${n}`}
                        data-from={at}
                        data-to={at + 0.25}
                        className="absolute -top-[3.5px] size-1.5 rounded-full bg-ink-3 data-[state=now]:bg-accent"
                        style={{ left: x(row, at) - 2 }}
                      />
                    ))}
                  <span
                    data-head
                    className="absolute -top-1 left-0 h-3 w-0.5 bg-accent"
                    style={{ opacity: 0 }}
                  />
                </span>
                {looped && (
                  <Repeat className="absolute right-0 top-1 size-4 text-accent" aria-hidden="true" />
                )}
              </button>
            </Fragment>
          );
        })}
    </div>
  );
}
