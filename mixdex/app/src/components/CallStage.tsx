import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MixRhythm, RhythmRow } from '../data/rhythm';
import { useDisplay } from '../display';
import type { MixItem } from '../types';
import { labelsOf, spokenLine, useFonts, widthInEm, type Label } from './rhythmLabels';
import { cx } from './ui';

const BIGGEST = 68;
const SMALLEST = 16;
const SUB_RATIO = 0.3;
const SMALLEST_SUB = 13;
const LINE_HEIGHT = 1.12;
const WORD_GAP = 0.4;
const ROW_GAP = 8;
const CLAP = { main: '👏' };
const CLAP_EM = 1.35;
const BIGGEST_CLAP = 48;
const COUNT_IN = 4;

interface Called {
  from: number;
  to: number;
  label: Label;
}

const subSize = (size: number) => Math.max(SMALLEST_SUB, size * SUB_RATIO);
const widthOf = (label: Label, size: number) =>
  label === CLAP
    ? CLAP_EM * size
    : Math.max(widthInEm(label.main, 'main') * size, widthInEm(label.sub ?? '', 'sub') * subSize(size));

/** The biggest type in which the words fit the box, however many rows they wrap into. */
function biggestFit(words: Called[], width: number, height: number): number {
  const paired = words.some(({ label }) => label.sub);
  const biggest = words.every(({ label }) => label === CLAP) ? BIGGEST_CLAP : BIGGEST;
  for (let size = biggest; size > SMALLEST; size -= 2) {
    let rows = 1;
    let used = 0;
    let fits = true;
    for (const { label } of words) {
      const need = widthOf(label, size);
      if (need > width) fits = false;
      const next = used === 0 ? need : used + WORD_GAP * size + need;
      if (next > width) rows += 1;
      used = next > width ? need : next;
    }
    const tall = rows * (size * LINE_HEIGHT + (paired ? subSize(size) * 1.35 : 0)) + (rows - 1) * ROW_GAP;
    if (fits && tall <= height) return size;
  }
  return SMALLEST;
}

function useBox() {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setBox({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, box] as const;
}

/** The line being called, as big as the screen allows, with its beats underneath and the line that follows. */
export function CallStage({
  mix,
  rhythm,
  rows,
  line,
  beat,
  playing,
}: {
  mix: MixItem;
  rhythm: MixRhythm;
  rows: RhythmRow[];
  line: number | undefined;
  beat: () => number | null;
  playing: boolean;
}) {
  const { d, scriptMode, oshiName } = useDisplay();
  const [boxRef, box] = useBox();
  useFonts();
  const root = useRef<HTMLElement>(null);
  const [called, setCalled] = useState(line ?? 0);
  const [countIn, setCountIn] = useState(0);
  const labels = useMemo(
    () => labelsOf(mix, rhythm, scriptMode, oshiName),
    [mix, rhythm, scriptMode, oshiName]
  );

  const opening = Math.max(0, rows.findIndex((row) => row.part !== 'starter'));
  useEffect(() => {
    if (!playing) setCalled(line ?? opening);
  }, [line, playing, opening]);

  useEffect(() => {
    if (!playing) {
      setCountIn(0);
      return;
    }
    const first = rows[line ?? 0];
    let frame = 0;
    const read = () => {
      frame = requestAnimationFrame(read);
      const now = beat();
      if (now === null) return;
      const active = rows.findIndex(
        (row, i) => now >= row.start - row.head && now < row.end - (rows[i + 1]?.head ?? 0)
      );
      setCalled(line ?? (active < 0 ? 0 : active));
      setCountIn(now < first.start - first.head ? Math.min(COUNT_IN, Math.ceil(first.start - now)) : 0);
    };
    frame = requestAnimationFrame(read);
    return () => cancelAnimationFrame(frame);
  }, [playing, beat, rows, line]);

  const index = Math.min(called, rows.length - 1);
  const row = rows[index];
  const words = useMemo<Called[]>(
    () =>
      [
        ...row.words.map((word) => ({ from: word.at[0], to: word.end, label: labels.get(word)! })),
        ...row.claps.map((clap) => ({ from: clap, to: clap + 0.5, label: CLAP })),
      ].sort((a, b) => a.from - b.from),
    [row, labels]
  );
  const next = rows[index + 1];
  const nextText = next ? spokenLine(next, labels) : '';

  const from = Math.min(row.start, row.words[0]?.at[0] ?? row.start);
  const to = Math.max(row.end, (row.words.at(-1)?.at.at(-1) ?? row.start) + 0.25);
  useEffect(() => {
    const el = root.current;
    if (!el || !playing) return;
    const marks = [...el.querySelectorAll<HTMLElement>('[data-from]')];
    const head = el.querySelector<HTMLElement>('[data-head]');
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const now = beat();
      if (now === null) return;
      for (const mark of marks) {
        const state = now < Number(mark.dataset.from) ? '' : now < Number(mark.dataset.to) ? 'now' : 'past';
        if (mark.dataset.state !== state) mark.dataset.state = state;
      }
      const share = (now - from) / (to - from);
      if (head) {
        head.style.opacity = share >= 0 && share <= 1 ? '1' : '0';
        head.style.left = `${share * 100}%`;
      }
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      marks.forEach((mark) => delete mark.dataset.state);
      if (head) head.style.opacity = '0';
    };
  }, [playing, beat, from, to, words]);

  const size = biggestFit(words, box.width, box.height);
  const left = (at: number) => `${((at - from) / (to - from)) * 100}%`;
  const beats = Array.from({ length: row.end - row.start }, (_, n) => row.start + n);

  return (
    <section
      ref={root}
      aria-label={d.calledLine}
      className="border-b border-line px-4 pb-3 pt-4 short:pb-1.5 short:pt-1 sm:px-6"
    >
      <div ref={boxRef} className="flex h-[clamp(8.5rem,25dvh,14rem)] items-center short:h-24">
        <p
          className="flex flex-wrap items-end"
          style={{ columnGap: `${WORD_GAP * size}px`, rowGap: ROW_GAP }}
        >
          {box.width > 0 &&
            words.map(({ from, to, label }, n) => (
              <span
                key={`${from}-${n}`}
                data-from={from}
                data-to={to}
                className={cx(
                  'flex flex-col data-[state=now]:text-accent data-[state=past]:text-ink-3',
                  size > SMALLEST ? 'whitespace-nowrap' : 'max-w-full wrap-anywhere'
                )}
              >
                <span
                  lang={scriptMode === 'romaji' ? undefined : 'ja'}
                  className="font-jp font-black"
                  style={{ fontSize: size, lineHeight: LINE_HEIGHT }}
                >
                  {label.main}
                </span>
                {label.sub && (
                  <span className="font-medium" style={{ fontSize: subSize(size), lineHeight: 1.35 }}>
                    {label.sub}
                  </span>
                )}
              </span>
            ))}
        </p>
      </div>
      <div aria-hidden="true" className="relative mt-2 h-4 border-t border-edge">
        {beats.map((at) => (
          <span
            key={at}
            className={at % 4 === 0 ? 'absolute top-0 h-3.5 w-0.5 bg-edge' : 'absolute top-0 h-2 w-px bg-edge'}
            style={{ left: left(at) }}
          />
        ))}
        {row.words.map((word, n) => (
          <Fragment key={n}>
            {word.at.map((at) => (
              <span
                key={at}
                data-from={at}
                data-to={at + 0.25}
                className="absolute -top-1 -ml-1 size-2 rounded-full bg-ink-3 data-[state=now]:bg-accent"
                style={{ left: left(at) }}
              />
            ))}
          </Fragment>
        ))}
        <span data-head className="absolute -top-1.5 h-4 w-0.5 bg-accent" style={{ opacity: 0 }} />
      </div>
      <div className="mt-1 flex items-baseline gap-3 text-sm text-ink-2">
        <span className="shrink-0 font-bold tabular-nums">
          {countIn > 0 ? <span className="text-accent">{d.countIn(countIn)}</span> : `${index + 1} / ${rows.length}`}
        </span>
        {nextText && line === undefined && (
          <span className="min-w-0 truncate">
            {d.nextLine} <span lang={scriptMode === 'romaji' ? undefined : 'ja'} className="font-jp font-bold">{nextText}</span>
          </span>
        )}
        {line !== undefined && <span>{d.repeating}</span>}
      </div>
    </section>
  );
}
