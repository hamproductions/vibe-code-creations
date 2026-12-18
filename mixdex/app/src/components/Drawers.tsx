import React, { useEffect } from 'react';
import { Bookmark, Play, Trash2, X } from 'lucide-react';
import { CATALOG } from '../data/catalog';
import { getDict, mixSubtitle, mixTitle } from '../data/i18n';
import type { Lang, MixItem } from '../types';

interface BookmarksDrawerProps {
  lang: Lang;
  pinnedSlugs: string[];
  onOpenMix: (mix: MixItem) => void;
  onRemovePin: (slug: string) => void;
  onClearPins: () => void;
  onPracticePinned: () => void;
  onClose: () => void;
}

export function BookmarksDrawer({
  lang,
  pinnedSlugs,
  onOpenMix,
  onRemovePin,
  onClearPins,
  onPracticePinned,
  onClose,
}: BookmarksDrawerProps) {
  const d = getDict(lang);
  const pinnedMixes = pinnedSlugs
    .map((s) => CATALOG.find((m) => m.slug === s))
    .filter((m): m is MixItem => !!m);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bookmarks-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-[#FAF9F6] shadow-2xl dark:bg-[#111116] sm:border-l sm:border-[#E6E4DF] dark:sm:border-[#24242E]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E6E4DF] px-5 py-4 dark:border-[#24242E]">
          <div className="flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            <h2 id="bookmarks-title" className="text-base font-bold text-[#141418] dark:text-[#F3F2EE]">
              {d.bookmarksTitle}
              {pinnedMixes.length > 0 && (
                <span className="ml-1.5 font-mono-tabular text-xs font-semibold text-[#7A7770] dark:text-[#8E8D9B]">
                  ({pinnedMixes.length})
                </span>
              )}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={d.close}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#66645E] hover:bg-[#EFECE6] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:bg-[#22222C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5">
          {pinnedMixes.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#66645E] dark:text-[#9A99A6]">
              {d.bookmarksEmpty}
            </p>
          ) : (
            <ul className="space-y-2">
              {pinnedMixes.map((mix, idx) => (
                <li
                  key={mix.slug}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E4DF] bg-white px-3.5 py-2.5 dark:border-[#24242E] dark:bg-[#16161D]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMix(mix);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-tabular text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="truncate text-sm font-bold text-[#141418] dark:text-[#F3F2EE]">
                        {mixTitle(mix, lang)}
                      </span>
                    </div>
                    {mixSubtitle(mix, lang) && (
                      <div className="pl-5 truncate text-xs text-[#66645E] dark:text-[#9A99A6]">
                        {mixSubtitle(mix, lang)}
                      </div>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemovePin(mix.slug)}
                    aria-label={`${d.removePin}: ${mixTitle(mix, lang)}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#848179] hover:bg-[#F2F0EB] hover:text-rose-600 dark:text-[#8A8996] dark:hover:bg-[#22222C]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {pinnedMixes.length > 0 && (
          <div className="border-t border-[#E6E4DF] p-5 space-y-2 dark:border-[#24242E]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onPracticePinned();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
            >
              <Play className="h-4 w-4 fill-current" />
              {d.bookmarksPractice} ({pinnedMixes.length})
            </button>
            <button
              type="button"
              onClick={onClearPins}
              className="w-full rounded-xl py-2 text-xs font-medium text-[#66645E] hover:bg-[#EFECE6] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:bg-[#1E1E28]"
            >
              {d.bookmarksClear}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface GuideDrawerProps {
  lang: Lang;
  onStartBig3: () => void;
  onClose: () => void;
}

export function GuideDrawer({ lang, onStartBig3, onClose }: GuideDrawerProps) {
  const d = getDict(lang);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-dialog-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-[#E6E4DF] bg-[#FAF9F6] p-6 shadow-2xl dark:border-[#262630] dark:bg-[#14141B]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="guide-dialog-title"
              className="text-xl font-bold tracking-tight text-[#141418] dark:text-[#F3F2EE]"
            >
              {d.guideTitle}
            </h2>
            <p className="mt-1 text-sm text-[#575550] dark:text-[#A5A4B2]">{d.guideLead}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={d.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#66645E] hover:bg-[#EFECE6] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:bg-[#22222C]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {[
            [d.guideRule1Title, d.guideRule1Body],
            [d.guideRule2Title, d.guideRule2Body],
            [d.guideRule3Title, d.guideRule3Body],
          ].map(([title, body]) => (
            <div
              key={title}
              className="rounded-xl border border-[#E6E4DF] bg-white p-4 dark:border-[#24242E] dark:bg-[#181822]"
            >
              <h3 className="text-sm font-bold text-[#141418] dark:text-[#F3F2EE]">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#575550] dark:text-[#A5A4B2]">
                {body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-[#575550] hover:bg-[#EFECE6] dark:text-[#A5A4B2] dark:hover:bg-[#22222C]"
          >
            {d.close}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartBig3();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {d.guideStartCta}
          </button>
        </div>
      </div>
    </div>
  );
}
