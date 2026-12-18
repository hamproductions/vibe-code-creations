import React, { useCallback, useEffect, useState } from 'react';
import { Bookmark, HelpCircle, Moon, Sun } from 'lucide-react';
import { CATALOG } from './data/catalog';
import { getDict } from './data/i18n';
import { loadPrefs, savePrefs, type StoredPrefs } from './utils/storage';
import type { AppView, CategoryFilter, Lang, MixItem, PracticeMode } from './types';
import { CodexView } from './components/CodexView';
import { PracticeView } from './components/PracticeView';
import { MixDetailSheet } from './components/MixDetailSheet';
import { BookmarksDrawer, GuideDrawer } from './components/Drawers';

function parseHashRoute(): {
  view: AppView;
  mixSlug?: string;
  lang?: Lang;
} {
  if (typeof window === 'undefined') return { view: 'codex' };
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');
  const langParam = params.get('lang');
  const lang: Lang | undefined = langParam === 'ja' || langParam === 'en' ? langParam : undefined;

  const [seg1, seg2] = decodeURIComponent(pathPart || '').split('/');
  if (seg1 === 'mix' && seg2) {
    return { view: 'codex', mixSlug: seg2, lang };
  }
  if (seg1 === 'practice') {
    return { view: 'practice', mixSlug: seg2 || undefined, lang };
  }
  return { view: 'codex', lang };
}

export default function App() {
  const [prefs, setPrefs] = useState<StoredPrefs>(() => {
    const initial = loadPrefs();
    const route = parseHashRoute();
    let next = initial;
    if (route.lang && route.lang !== initial.lang) {
      next = { ...next, lang: route.lang, langChosen: true };
    }
    if (route.view === 'practice' && route.mixSlug) {
      const found = CATALOG.find((m) => m.slug === route.mixSlug);
      if (found) {
        next = { ...next, practiceSlugs: [found.slug] };
      }
    }
    return next;
  });

  const [view, setView] = useState<AppView>(() => parseHashRoute().view);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [selectedMix, setSelectedMix] = useState<MixItem | null>(() => {
    const route = parseHashRoute();
    if (route.view === 'codex' && route.mixSlug) {
      return CATALOG.find((m) => m.slug === route.mixSlug) || null;
    }
    return null;
  });
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('fade');
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const d = getDict(prefs.lang);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [prefs.theme]);

  // Persist lightweight prefs
  useEffect(() => {
    savePrefs(prefs);
  }, [prefs]);

  // Sync HTML lang attribute
  useEffect(() => {
    document.documentElement.lang = prefs.lang;
  }, [prefs.lang]);

  // Lock background page scroll whenever a sheet/drawer/modal is open (prevents double scrollbars & shift)
  const hasOpenOverlay = Boolean(selectedMix || bookmarksOpen || guideOpen);
  useEffect(() => {
    if (!hasOpenOverlay) return;
    const html = document.documentElement;
    const scrollbarWidth = window.innerWidth - html.clientWidth;
    const prevOverflow = html.style.overflow;
    const prevPaddingRight = html.style.paddingRight;
    html.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      html.style.paddingRight = `${scrollbarWidth}px`;
    }
    return () => {
      html.style.overflow = prevOverflow;
      html.style.paddingRight = prevPaddingRight;
    };
  }, [hasOpenOverlay]);

  // Handle browser back/forward hash changes
  useEffect(() => {
    const onHash = () => {
      const r = parseHashRoute();
      if (r.lang && r.lang !== prefs.lang) {
        setPrefs((p) => ({ ...p, lang: r.lang!, langChosen: true }));
      }
      setView(r.view);
      if (r.view === 'codex') {
        setSelectedMix(r.mixSlug ? CATALOG.find((m) => m.slug === r.mixSlug) || null : null);
      } else if (r.mixSlug) {
        const found = CATALOG.find((m) => m.slug === r.mixSlug);
        if (found) setPrefs((p) => ({ ...p, practiceSlugs: [found.slug] }));
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [prefs.lang]);

  const updateHash = useCallback((hash: string) => {
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
  }, []);

  const handleOpenMix = useCallback(
    (mix: MixItem) => {
      setSelectedMix(mix);
      updateHash(`#/mix/${encodeURIComponent(mix.slug)}?lang=${prefs.lang}`);
    },
    [prefs.lang, updateHash]
  );

  const handleCloseMix = useCallback(() => {
    setSelectedMix(null);
    updateHash(`#/${view}`);
  }, [updateHash, view]);

  const handleStartPracticeSlugs = useCallback(
    (slugs: string[], mode: PracticeMode = 'fade') => {
      if (slugs.length === 0) return;
      setSelectedMix(null);
      setPrefs((p) => ({ ...p, practiceSlugs: slugs }));
      setPracticeMode(mode);
      setView('practice');
      updateHash(
        slugs.length === 1
          ? `#/practice/${encodeURIComponent(slugs[0])}`
          : '#/practice'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [updateHash]
  );

  const handleNavigate = (nextView: AppView) => {
    setSelectedMix(null);
    setView(nextView);
    updateHash(`#/${nextView}`);
  };

  const handleToggleLang = () => {
    setPrefs((p) => {
      const nextLang: Lang = p.lang === 'en' ? 'ja' : 'en';
      const nextScript =
        nextLang === 'ja' && p.scriptMode === 'romaji'
          ? 'jp'
          : nextLang === 'en' && p.scriptMode === 'jp'
            ? 'paired'
            : p.scriptMode;
      return { ...p, lang: nextLang, langChosen: true, scriptMode: nextScript };
    });
  };

  const handleTogglePin = (slug: string) => {
    setPrefs((p) => {
      const exists = p.pinnedSlugs.includes(slug);
      return {
        ...p,
        pinnedSlugs: exists
          ? p.pinnedSlugs.filter((s) => s !== slug)
          : [...p.pinnedSlugs, slug],
      };
    });
  };

  const handleMarkPracticed = useCallback((slug: string) => {
    setPrefs((p) => {
      if (p.practicedSlugs.includes(slug)) return p;
      return { ...p, practicedSlugs: [...p.practicedSlugs, slug] };
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#141418] transition-colors duration-150 dark:bg-[#0D0D11] dark:text-[#F3F2EE]">
      {/* Compact 3-Zone Top Header: Wordmark | Codex / Practice | Utility Icons (Bookmarks, Guide, Theme, Lang) */}
      <header className="sticky top-0 z-30 border-b border-[#E6E4DF] bg-[#FAF9F6]/95 backdrop-blur-sm dark:border-[#22222C] dark:bg-[#0D0D11]/95">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:gap-8 sm:px-6">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => handleNavigate('codex')}
            className="text-lg font-extrabold tracking-tight text-[#141418] dark:text-[#F3F2EE] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded"
          >
            MIX<span className="text-rose-600 dark:text-rose-500">DEX</span>
          </button>

          {/* Zone 2: Clean 2-tab navigation */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-5 sm:gap-7 text-sm font-semibold"
          >
            <button
              type="button"
              onClick={() => handleNavigate('codex')}
              aria-current={view === 'codex' ? 'page' : undefined}
              className={[
                'py-1 border-b-2 transition-colors whitespace-nowrap shrink-0',
                view === 'codex'
                  ? 'border-rose-600 text-[#141418] dark:border-rose-500 dark:text-white'
                  : 'border-transparent text-[#66645E] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:text-white',
              ].join(' ')}
            >
              {d.navCodex}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('practice')}
              aria-current={view === 'practice' ? 'page' : undefined}
              className={[
                'py-1 border-b-2 transition-colors whitespace-nowrap shrink-0',
                view === 'practice'
                  ? 'border-rose-600 text-[#141418] dark:border-rose-500 dark:text-white'
                  : 'border-transparent text-[#66645E] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:text-white',
              ].join(' ')}
            >
              {d.navPractice}
            </button>
          </nav>

          {/* Zone 3: Compact icon utility cluster (Bookmarks, Guide, Theme, EN/JA) */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setBookmarksOpen(true)}
              aria-label={d.navBookmarks}
              title={d.navBookmarks}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg text-[#575550] transition-colors hover:bg-[#EFECE6] hover:text-[#141418] dark:text-[#A5A4B2] dark:hover:bg-[#1E1E28] dark:hover:text-white"
            >
              <Bookmark
                className={`h-4 w-4 ${prefs.pinnedSlugs.length > 0 ? 'fill-rose-600 text-rose-600 dark:fill-rose-400 dark:text-rose-400' : ''}`}
              />
              {prefs.pinnedSlugs.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono-tabular text-[10px] font-bold text-white">
                  {prefs.pinnedSlugs.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label={d.navGuide}
              title={d.navGuide}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#575550] transition-colors hover:bg-[#EFECE6] hover:text-[#141418] dark:text-[#A5A4B2] dark:hover:bg-[#1E1E28] dark:hover:text-white"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() =>
                setPrefs((p) => ({ ...p, theme: p.theme === 'dark' ? 'light' : 'dark' }))
              }
              aria-label={prefs.theme === 'dark' ? d.themeLight : d.themeDark}
              title={prefs.theme === 'dark' ? d.themeLight : d.themeDark}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#575550] transition-colors hover:bg-[#EFECE6] hover:text-[#141418] dark:text-[#A5A4B2] dark:hover:bg-[#1E1E28] dark:hover:text-white"
            >
              {prefs.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleLang}
              aria-label={prefs.lang === 'en' ? 'Switch to Japanese' : 'Switch to English'}
              className="ml-0.5 rounded-lg border border-[#DCD9D0] bg-white px-2.5 py-1.5 text-xs font-bold text-[#141418] transition-colors hover:bg-[#F3F1EC] dark:border-[#282834] dark:bg-[#171720] dark:text-[#F3F2EE] dark:hover:bg-[#22222E] whitespace-nowrap shrink-0"
            >
              {d.langToggle}
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1">
        {view === 'codex' ? (
          <CodexView
            lang={prefs.lang}
            scriptMode={prefs.scriptMode}
            onChangeScriptMode={(scriptMode) => setPrefs((p) => ({ ...p, scriptMode }))}
            density={prefs.codexDensity}
            onChangeDensity={(codexDensity) => setPrefs((p) => ({ ...p, codexDensity }))}
            oshiName={prefs.oshiName}
            query={query}
            onChangeQuery={setQuery}
            category={category}
            onChangeCategory={setCategory}
            pinnedSlugs={prefs.pinnedSlugs}
            practicedSlugs={prefs.practicedSlugs}
            onTogglePin={handleTogglePin}
            onOpenMix={handleOpenMix}
            onQuickPractice={(mix) => handleStartPracticeSlugs([mix.slug], 'fade')}
          />
        ) : (
          <PracticeView
            lang={prefs.lang}
            scriptMode={prefs.scriptMode}
            onChangeScriptMode={(scriptMode) => setPrefs((p) => ({ ...p, scriptMode }))}
            oshiName={prefs.oshiName}
            practiceMode={practiceMode}
            onChangePracticeMode={setPracticeMode}
            selectedSlugs={prefs.practiceSlugs}
            onChangeSelectedSlugs={(practiceSlugs) =>
              setPrefs((p) => ({ ...p, practiceSlugs }))
            }
            pinnedSlugs={prefs.pinnedSlugs}
            onMarkPracticed={handleMarkPracticed}
          />
        )}
      </main>

      {/* Quiet footer */}
      <footer className="mt-10 border-t border-[#E6E4DF] py-5 dark:border-[#1E1E28]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 text-xs text-[#7A7770] sm:px-6 dark:text-[#7E7D8C]">
          <span>MIXDEX · {CATALOG.length} MIX &amp; Koujou</span>
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="font-medium underline-offset-4 hover:text-[#141418] hover:underline dark:hover:text-[#F3F2EE]"
          >
            {d.navGuide}
          </button>
        </div>
      </footer>

      {/* MIX Detail Slide-Over Sheet */}
      {selectedMix && (
        <MixDetailSheet
          mix={selectedMix}
          lang={prefs.lang}
          scriptMode={prefs.scriptMode}
          onChangeScriptMode={(scriptMode) => setPrefs((p) => ({ ...p, scriptMode }))}
          oshiName={prefs.oshiName}
          onChangeOshiName={(oshiName) => setPrefs((p) => ({ ...p, oshiName }))}
          isPinned={prefs.pinnedSlugs.includes(selectedMix.slug)}
          onTogglePin={handleTogglePin}
          onSelectMix={handleOpenMix}
          onStartPractice={(mix) => handleStartPracticeSlugs([mix.slug], 'fade')}
          onClose={handleCloseMix}
        />
      )}

      {/* Bookmarks Drawer */}
      {bookmarksOpen && (
        <BookmarksDrawer
          lang={prefs.lang}
          pinnedSlugs={prefs.pinnedSlugs}
          onOpenMix={handleOpenMix}
          onRemovePin={handleTogglePin}
          onClearPins={() => setPrefs((p) => ({ ...p, pinnedSlugs: [] }))}
          onPracticePinned={() => handleStartPracticeSlugs(prefs.pinnedSlugs, 'fade')}
          onClose={() => setBookmarksOpen(false)}
        />
      )}

      {/* Optional What is a MIX? Guide */}
      {guideOpen && (
        <GuideDrawer
          lang={prefs.lang}
          onStartBig3={() =>
            handleStartPracticeSlugs(['standard', 'japanese', 'ainu-zenkyou'], 'fade')
          }
          onClose={() => setGuideOpen(false)}
        />
      )}
    </div>
  );
}
