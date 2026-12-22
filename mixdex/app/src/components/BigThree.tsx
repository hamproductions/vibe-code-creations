import { Play } from 'lucide-react';
import { BIG3 } from '../data/families';
import { mixSubtitle, mixTitle, type I18nDict } from '../data/i18n';
import { useDisplay } from '../display';
import { ChantLines } from './chant';
import { OPEN_BUTTON, RowActions, type MixActions } from './MixList';
import { Button } from './ui';

const SLOTS: Record<string, keyof I18nDict & `slot${string}`> = {
  standard: 'slotIntro',
  japanese: 'slotInterlude',
  'ainu-zenkyou': 'slotOutro',
};

export function BigThree({
  actions,
  onPracticeAll,
}: {
  actions: MixActions;
  onPracticeAll: () => void;
}) {
  const { d, lang } = useDisplay();
  return (
    <section aria-labelledby="big3-title">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="big3-title" className="text-2xl font-extrabold tracking-tight">
            {d.tier1Title}
          </h2>
          <p className="mt-1 text-sm text-ink-2">{d.tier1Sub}</p>
        </div>
        <Button variant="primary" icon={Play} onClick={onPracticeAll}>
          {d.guideStartCta}
        </Button>
      </div>
      <ol className="no-scrollbar -mx-4 grid snap-x snap-mandatory scroll-px-4 auto-cols-[84%] grid-flow-col gap-3 overflow-x-auto px-4 sm:auto-cols-[46%] md:mx-0 md:auto-cols-fr md:gap-0 md:overflow-hidden md:rounded-xl md:border md:border-line md:bg-surface md:px-0">
        {BIG3.map((mix) => (
          <li
            key={mix.slug}
            className="relative flex snap-start flex-col rounded-xl border border-line bg-surface p-4 transition-colors hover:border-edge md:rounded-none md:hover:bg-sunken/40 md:border-0 md:p-5 md:not-first:border-l"
          >
            <div className="text-xs font-bold text-accent">{d[SLOTS[mix.slug]]}</div>
            <h3 className="mt-1 font-extrabold leading-snug tracking-tight">
              <button type="button" onClick={() => actions.onOpenMix(mix)} className={OPEN_BUTTON}>
                {mixTitle(mix, lang)}
              </button>
            </h3>
            <p lang={lang === 'en' ? 'ja' : 'en'} className="text-xs text-ink-3">
              {mixSubtitle(mix, lang)}
            </p>
            <div className="mb-3 mt-4">
              <ChantLines tokens={mix.sequence} readings={mix.reading} layout={mix.layout} size="lg" />
            </div>
            <div className="-mb-2 -mr-2 mt-auto flex justify-end md:-mb-3">
              <RowActions mix={mix} actions={actions} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
