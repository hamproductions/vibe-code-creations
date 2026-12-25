import { CLAP_TOKEN, rowsOf } from '../data/parse';
import { useDisplay } from '../display';
import { applyOshiName, maskToken } from '../utils/practiceLogic';
import type { FadeLevel, MixItem } from '../types';
import { cx } from './ui';

const SIZE = {
  sm: { main: 'text-sm', sub: 'text-xs' },
  md: { main: 'text-base', sub: 'text-xs' },
  lg: { main: 'text-xl', sub: 'text-xs' },
  xl: { main: 'text-2xl sm:text-[1.75rem]', sub: 'text-sm' },
};

export type TokenSize = keyof typeof SIZE;

export function TokenText({
  jp: rawJp,
  ro: rawRo,
  size = 'md',
  fade = 'read',
  align = 'start',
}: {
  jp: string;
  ro: string;
  size?: TokenSize;
  fade?: FadeLevel;
  align?: 'start' | 'center';
}) {
  const { d, scriptMode, oshiName } = useDisplay();
  const isClap = rawJp.trim() === CLAP_TOKEN;
  const jp = maskToken(applyOshiName(rawJp, oshiName), fade);
  const ro = maskToken(isClap ? d.clap : applyOshiName(rawRo || rawJp, oshiName), fade);
  const main = cx('font-jp font-black leading-tight', SIZE[size].main);
  const showBoth = scriptMode === 'paired' && jp !== ro;

  if (scriptMode === 'romaji') {
    return <span className={cx('font-extrabold leading-tight', SIZE[size].main)}>{ro}</span>;
  }
  return (
    <span className={cx('inline-flex flex-col', align === 'center' && 'items-center text-center')}>
      <span lang="ja" className={main}>
        {jp}
        {isClap && !showBoth && <span className="sr-only">{d.clap}</span>}
      </span>
      {showBoth && (
        <span className={cx('mt-0.5 font-medium leading-snug opacity-75', SIZE[size].sub)}>{ro}</span>
      )}
    </span>
  );
}

export function StarterCall({ mix, inline = false }: { mix: MixItem; inline?: boolean }) {
  const { d } = useDisplay();
  if (!mix.initiatorJp && !mix.initiator) return null;
  return (
    <div className={inline ? 'flex items-baseline gap-4' : 'space-y-1'}>
      <div className="shrink-0 text-xs font-bold text-accent">{d.starterCall}</div>
      <TokenText
        jp={mix.initiatorJp || mix.initiator}
        ro={mix.initiator || mix.initiatorJp}
        size={inline ? 'md' : 'lg'}
      />
    </div>
  );
}

export function ChantLines({
  tokens,
  readings,
  layout,
  size = 'xl',
}: {
  tokens: string[];
  readings: string[];
  layout: number[];
  size?: TokenSize;
}) {
  const tight = size === 'sm' || size === 'md';
  return (
    <div className={tight ? 'space-y-3' : 'space-y-6'}>
      {rowsOf(tokens.length, layout).map((stanza, sIdx) => (
        <div key={sIdx} className="divide-y divide-line">
          {stanza.map((row, rIdx) => (
            <div
              key={rIdx}
              className={cx(
                'flex flex-wrap',
                tight ? 'gap-x-4 gap-y-1 py-1.5' : 'gap-x-6 gap-y-2 py-2.5',
                rIdx === 0 && 'pt-0'
              )}
            >
              {row.map((i) => (
                <TokenText key={i} jp={tokens[i]} ro={readings[i]} size={size} />
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function ChantStage({
  mix,
  includeExtension,
  fadeLevel,
  gapIndices,
  peeked,
  onTogglePeek,
  calledIndex,
}: {
  mix: MixItem;
  includeExtension: boolean;
  fadeLevel: FadeLevel;
  gapIndices: Set<number>;
  peeked: Set<number>;
  onTogglePeek: (index: number) => void;
  calledIndex?: number;
}) {
  const { d, oshiName, scriptMode } = useDisplay();

  const renderCell = (jp: string, ro: string, index: number, rowLength: number) => {
    const isClap = jp.trim() === CLAP_TOKEN;
    const isHideable =
      !isClap && (fadeLevel === 'gaps' ? gapIndices.has(index) : fadeLevel !== 'read');
    const isPeeked = peeked.has(index);
    const hidden = isHideable && !isPeeked;
    const fade: FadeLevel = hidden ? (fadeLevel === 'hints' ? 'hints' : 'blind') : 'read';
    const cell = cx(
      'flex min-h-16 flex-1 items-center justify-center rounded-lg border px-3 py-2.5 text-center transition-colors',
      rowLength <= 2 ? 'basis-[8rem]' : 'basis-[5.5rem]',
      index === calledIndex
        ? 'border-accent bg-accent-tint'
        : hidden
          ? 'border-dashed border-edge bg-sunken hover:border-accent'
          : isHideable
            ? 'border-edge bg-surface'
            : 'border-line bg-surface'
    );
    const text = <TokenText jp={jp} ro={ro} size="lg" fade={fade} align="center" />;

    if (!isHideable) {
      return (
        <span key={index} className={cell}>
          {text}
        </span>
      );
    }
    const spoken = applyOshiName(scriptMode === 'romaji' ? ro : jp, oshiName);
    return (
      <button
        key={index}
        type="button"
        onClick={() => onTogglePeek(index)}
        aria-label={hidden ? d.revealBlock(index + 1) : d.hideBlock(spoken)}
        className={cell}
      >
        {text}
      </button>
    );
  };

  const renderPart = (tokens: string[], readings: string[], layout: number[], offset: number) =>
    rowsOf(tokens.length, layout).map((stanza, sIdx) => (
      <div key={`${offset}-${sIdx}`} className="space-y-2">
        {stanza.map((row, rIdx) => (
          <div key={rIdx} className="flex flex-wrap gap-2">
            {row.map((i) => renderCell(tokens[i], readings[i], offset + i, row.length))}
          </div>
        ))}
      </div>
    ));

  return (
    <div className="space-y-5">
      {renderPart(mix.sequence, mix.reading, mix.layout, 0)}
      {includeExtension && (
        <div className="space-y-5">
          <div className="text-xs font-bold text-accent">{d.optionalEnding}</div>
          {renderPart(mix.extension, mix.extReading, mix.extLayout, mix.sequence.length)}
        </div>
      )}
    </div>
  );
}
