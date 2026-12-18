import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  ListChecks,
  ListOrdered,
  Shuffle,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';
import { CATALOG } from '../data/catalog';
import { getDict, mixTitle } from '../data/i18n';
import type { Lang, MixItem, PracticeMode, ScriptMode } from '../types';
import { FadeDrill } from './FadeDrill';
import { OrderBuilder } from './OrderBuilder';
import { QuickQuiz } from './QuickQuiz';
import { SubsetPickerModal } from './SubsetPickerModal';

interface PracticeViewProps {
  lang: Lang;
  scriptMode: ScriptMode;
  onChangeScriptMode: (mode: ScriptMode) => void;
  oshiName: string;
  practiceMode: PracticeMode;
  onChangePracticeMode: (mode: PracticeMode) => void;
  selectedSlugs: string[];
  onChangeSelectedSlugs: (slugs: string[]) => void;
  activeIdx: number;
  onChangeActiveIdx: (idx: number) => void;
  includeExt: boolean;
  onChangeIncludeExt: (on: boolean) => void;
  pickerOpen: boolean;
  onOpenPicker: () => void;
  onClosePicker: () => void;
  pinnedSlugs: string[];
  onMarkPracticed: (slug: string) => void;
}

export function PracticeView({
  lang,
  scriptMode,
  onChangeScriptMode,
  oshiName,
  practiceMode,
  onChangePracticeMode,
  selectedSlugs,
  onChangeSelectedSlugs,
  activeIdx,
  onChangeActiveIdx,
  includeExt,
  onChangeIncludeExt,
  pickerOpen,
  onOpenPicker,
  onClosePicker,
  pinnedSlugs,
  onMarkPracticed,
}: PracticeViewProps) {
  const d = getDict(lang);
  const [clearedInSession, setClearedInSession] = useState<Set<string>>(() => new Set());

  const playableCatalog = useMemo(
    () => CATALOG.filter((m) => m.sequence.length >= 2),
    []
  );

  // Resolve selected slugs into valid MixItems (always at least 1)
  const activeSubset = useMemo<MixItem[]>(() => {
    const resolved = selectedSlugs
      .map((s) => playableCatalog.find((m) => m.slug === s))
      .filter((m): m is MixItem => !!m);
    if (resolved.length > 0) return resolved;
    return playableCatalog.slice(0, 3);
  }, [playableCatalog, selectedSlugs]);

  const subsetKey = activeSubset.map((m) => m.slug).join(',');
  useEffect(() => {
    setClearedInSession(new Set());
  }, [subsetKey]);

  const safeIdx = activeIdx < activeSubset.length ? activeIdx : 0;
  const activeMix = activeSubset[safeIdx];
  const hasExtension =
    practiceMode === 'quiz'
      ? activeSubset.some((m) => m.extension.length > 0)
      : activeMix.extension.length > 0;

  // Quick 1-click preset definitions
  const presets = useMemo(() => {
    const big3 = ['standard', 'japanese', 'ainu-zenkyou'];
    const staples = playableCatalog
      .filter((m) => m.tier <= 2 && !m.baseSlug)
      .slice(0, 12)
      .map((m) => m.slug);
    const koujou = playableCatalog
      .filter((m) => m.category === 'Koujou' && !m.baseSlug)
      .slice(0, 8)
      .map((m) => m.slug);
    const kahen = playableCatalog
      .filter((m) => m.category === 'Advanced' && !m.baseSlug)
      .slice(0, 8)
      .map((m) => m.slug);

    const list: { id: string; label: string; slugs: string[]; icon?: 'bookmark' }[] = [
      { id: 'big3', label: d.presetBig3, slugs: big3 },
      { id: 'staples', label: d.presetStaples, slugs: staples },
      { id: 'koujou', label: d.presetKoujou, slugs: koujou },
      { id: 'kahen', label: d.presetKahen, slugs: kahen },
    ];
    if (pinnedSlugs.length > 0) {
      const validPinned = pinnedSlugs.filter((s) =>
        playableCatalog.some((m) => m.slug === s)
      );
      if (validPinned.length > 0) {
        list.splice(1, 0, {
          id: 'bookmarks',
          label: `${d.presetBookmarks} (${validPinned.length})`,
          slugs: validPinned,
          icon: 'bookmark',
        });
      }
    }
    return list;
  }, [d, pinnedSlugs, playableCatalog]);

  const isPresetActive = (slugs: string[]) =>
    slugs.length === activeSubset.length &&
    slugs.every((s, i) => activeSubset[i]?.slug === s);

  const handleShuffleSubset = () => {
    if (activeSubset.length < 2) return;
    const copy = activeSubset.map((m) => m.slug);
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    onChangeSelectedSlugs(copy);
  };

  const handleNext = () => {
    onChangeActiveIdx((safeIdx + 1) % activeSubset.length);
  };

  const handlePrev = () => {
    onChangeActiveIdx((safeIdx - 1 + activeSubset.length) % activeSubset.length);
  };

  const handleGotIt = (slug: string) => {
    onMarkPracticed(slug);
    setClearedInSession((prev) => {
      const next = new Set(prev);
      next.add(slug);
      return next;
    });
    if (activeSubset.length > 1) {
      handleNext();
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 space-y-5">
      {/* Row 1: Practice Set / Subset Picker Bar */}
      <div className="rounded-2xl border border-[#E6E4DF] bg-white p-4 dark:border-[#24242E] dark:bg-[#14141B] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <ListChecks className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="text-xs font-bold text-[#141418] dark:text-[#F3F2EE]">
              {d.practiceSet}
            </span>
            <span className="font-mono-tabular text-xs font-semibold text-rose-600 dark:text-rose-400">
              {d.mixCount(activeSubset.length)}
            </span>
            {activeSubset.length === 1 && (
              <span className="truncate text-xs text-[#66645E] dark:text-[#9A99A6]">
                · {mixTitle(activeSubset[0], lang)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenPicker}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#141418] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#2B2B36] dark:bg-[#F3F2EE] dark:text-[#141418] dark:hover:bg-white whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {d.pickSubset}
          </button>
        </div>

        {/* 1-click preset packs */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {presets.map((p) => {
            const active = isPresetActive(p.slugs);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangeSelectedSlugs(p.slugs)}
                aria-pressed={active}
                className={[
                  'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0',
                  active
                    ? 'bg-rose-600 text-white dark:bg-rose-500'
                    : 'bg-[#F2F0EB] text-[#4A4842] hover:bg-[#E7E4DC] dark:bg-[#1C1C26] dark:text-[#BDBCC8] dark:hover:bg-[#252532]',
                ].join(' ')}
              >
                {p.icon === 'bookmark' && <Bookmark className="h-3 w-3" />}
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: 3 Practice Mode Tabs + Script Mode */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="inline-flex items-center rounded-xl bg-[#EFECE6] p-1 dark:bg-[#171720]"
          role="tablist"
          aria-label="Practice mode"
        >
          {(
            [
              ['fade', d.modeFade, EyeOff],
              ['order', d.modeOrder, ListOrdered],
              ['quiz', d.modeQuiz, Zap],
            ] as const
          ).map(([mode, label, Icon]) => {
            const active = practiceMode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangePracticeMode(mode)}
                className={[
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap',
                  active
                    ? 'bg-white text-[#141418] shadow-xs dark:bg-[#262634] dark:text-white'
                    : 'text-[#5D5B55] hover:text-[#141418] dark:text-[#A1A0AE] dark:hover:text-white',
                ].join(' ')}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
        {hasExtension && (
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#575550] dark:text-[#A5A4B2]">
            <input
              type="checkbox"
              checked={includeExt}
              onChange={(e) => onChangeIncludeExt(e.target.checked)}
              className="h-3.5 w-3.5 accent-rose-600 rounded"
            />
            {d.includeExt}
          </label>
        )}
        <div
          className="inline-flex items-center rounded-lg bg-[#EFECE6] p-1 dark:bg-[#181820]"
          role="group"
          aria-label="Chant reading script"
        >
          {(
            [
              ['paired', d.scriptPaired],
              ['romaji', d.scriptRomaji],
              ['jp', d.scriptJp],
            ] as [ScriptMode, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => onChangeScriptMode(mode)}
              aria-pressed={scriptMode === mode}
              className={[
                'rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap',
                scriptMode === mode
                  ? 'bg-white text-[#141418] shadow-xs dark:bg-[#262632] dark:text-white'
                  : 'text-[#66645E] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:text-white',
              ].join(' ')}
            >
              {label}
            </button>
          ))}
        </div>
        </div>
      </div>

      {/* Subset Queue Stepper (for Fade & Order when practicing 2+ MIXes) */}
      {practiceMode !== 'quiz' && activeSubset.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E4DF] bg-white px-3 py-2 dark:border-[#24242E] dark:bg-[#14141B]">
          <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto">
            {activeSubset.map((m, idx) => {
              const active = idx === safeIdx;
              const cleared = clearedInSession.has(m.slug);
              return (
                <button
                  key={m.slug}
                  type="button"
                  onClick={() => onChangeActiveIdx(idx)}
                  className={[
                    'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0',
                    active
                      ? 'bg-[#141418] text-white dark:bg-[#F3F2EE] dark:text-[#141418]'
                      : cleared
                        ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-300'
                        : 'text-[#5D5B55] hover:bg-[#F2F0EB] dark:text-[#A1A0AE] dark:hover:bg-[#1E1E28]',
                  ].join(' ')}
                >
                  {cleared && <Check className="h-3 w-3" />}
                  <span>{mixTitle(m, lang)}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0 pl-2 border-l border-[#ECEAE3] dark:border-[#22222C]">
            <button
              type="button"
              onClick={handlePrev}
              aria-label={d.prevMix}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#575550] hover:bg-[#EFECE6] dark:text-[#A5A4B2] dark:hover:bg-[#22222C]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-1 font-mono-tabular text-xs text-[#66645E] dark:text-[#9A99A6]">
              {safeIdx + 1}/{activeSubset.length}
            </span>
            <button
              type="button"
              onClick={handleNext}
              aria-label={d.nextMix}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#575550] hover:bg-[#EFECE6] dark:text-[#A5A4B2] dark:hover:bg-[#22222C]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleShuffleSubset}
              aria-label={d.shuffleSet}
              title={d.shuffleSet}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#575550] hover:bg-[#EFECE6] dark:text-[#A5A4B2] dark:hover:bg-[#22222C]"
            >
              <Shuffle className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Active Drill Stage */}
      {practiceMode === 'fade' && (
        <FadeDrill
          mix={activeMix}
          lang={lang}
          scriptMode={scriptMode}
          oshiName={oshiName}
          includeExt={includeExt && activeMix.extension.length > 0}
          hasNextInSet={activeSubset.length > 1}
          isClearedInSession={clearedInSession.has(activeMix.slug)}
          onGotIt={handleGotIt}
        />
      )}

      {practiceMode === 'order' && (
        <OrderBuilder
          mix={activeMix}
          lang={lang}
          scriptMode={scriptMode}
          oshiName={oshiName}
          includeExt={includeExt && activeMix.extension.length > 0}
          hasNextInSet={activeSubset.length > 1}
          onComplete={onMarkPracticed}
          onNextMix={handleNext}
        />
      )}

      {practiceMode === 'quiz' && (
        <QuickQuiz
          subset={activeSubset}
          lang={lang}
          scriptMode={scriptMode}
          oshiName={oshiName}
          includeExt={includeExt}
          onComplete={onMarkPracticed}
        />
      )}

      {/* Custom Subset Picker Modal */}
      {pickerOpen && (
        <SubsetPickerModal
          lang={lang}
          initialSlugs={activeSubset.map((m) => m.slug)}
          pinnedSlugs={pinnedSlugs}
          onApply={onChangeSelectedSlugs}
          onClose={onClosePicker}
        />
      )}
    </div>
  );
}
