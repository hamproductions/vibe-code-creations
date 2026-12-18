import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bookmark, HelpCircle, Moon, Sun } from 'lucide-react';
import { CATALOG } from './data/catalog';
import { getDict } from './data/i18n';
import { loadPrefs, savePrefs, type StoredPrefs } from './utils/storage';
import { buildHash, parseRoute, type NavigateHow, type Route } from './utils/route';
import type { AppView, Lang, MixItem, PracticeMode } from './types';
import { CodexView } from './components/CodexView';
import { PracticeView } from './components/PracticeView';
import { MixDetailSheet } from './components/MixDetailSheet';
import { BookmarksDrawer, GuideDrawer } from './components/Drawers';

export default function App() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  const routeRef = useRef(route);
  routeRef.current = route;

  const [prefs, setPrefs] = useState<StoredPrefs>(() => {
    const initial = loadPrefs();
    return route.lang ? { ...initial, lang: route.lang } : initial;
  });

  const { view, q: query, cat: category, mode: practiceMode } = route;
  const selectedMix = route.mix ? CATALOG.find((m) => m.slug === route.mix) || null : null;
  const bookmarksOpen = route.panel === 'bookmarks';
  const guideOpen = route.panel === 'guide';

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

  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  const navigate = useCallback((patch: Partial<Route>, how: NavigateHow = 'push') => {
    const next = { ...routeRef.current, ...patch };
    routeRef.current = next;
    const hash = buildHash(next);
    if (hash !== window.location.hash) {
      if (how === 'replace') window.history.replaceState(window.history.state, '', hash);
      else if (how === 'commit') window.history.replaceState(null, '', hash);
      else window.history.pushState(how === 'overlay' ? { overlay: true } : null, '', hash);
    }
    setRoute(next);
  }, []);

  const closeOverlay = useCallback(
    (patch: Partial<Route>) => {
      if (window.history.state?.overlay) window.history.back();
      else navigate(patch, 'commit');
    },
    [navigate]
  );

  useEffect(() => {
    setPrefs((p) => {
      let next = p;
      if (route.lang && route.lang !== p.lang) next = { ...next, lang: route.lang };
      if (route.set?.length && route.set.join(',') !== p.practiceSlugs.join(',')) {
        next = { ...next, practiceSlugs: route.set };
      }
      return next;
    });
  }, [route.lang, route.set]);

  useEffect(() => {
    if (route.view === 'practice' && !route.set?.length) {
      navigate({ set: prefs.practiceSlugs }, 'replace');
    }
  }, [route.view, route.set, prefs.practiceSlugs, navigate]);

  const handleOpenMix = useCallback(
    (mix: MixItem) => {
      const r = routeRef.current;
      navigate({ mix: mix.slug, panel: undefined }, r.mix || r.panel ? 'replace' : 'overlay');
    },
    [navigate]
  );

  const handleCloseMix = useCallback(() => closeOverlay({ mix: undefined }), [closeOverlay]);

  const handleStartPracticeSlugs = useCallback(
    (slugs: string[], mode: PracticeMode = 'fade') => {
      if (slugs.length === 0) return;
      navigate({
        view: 'practice',
        set: slugs,
        mode,
        i: 0,
        mix: undefined,
        panel: undefined,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [navigate]
  );

  const handleNavigate = (nextView: AppView) => {
    navigate({ view: nextView, mix: undefined, panel: undefined });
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
    navigate({ lang: prefs.lang === 'en' ? 'ja' : 'en' }, 'replace');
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
              onClick={() => navigate({ panel: 'bookmarks', mix: undefined }, 'overlay')}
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
              onClick={() => navigate({ panel: 'guide', mix: undefined }, 'overlay')}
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
            onChangeQuery={(q) => navigate({ q }, 'replace')}
            category={category}
            onChangeCategory={(cat) => navigate({ cat }, 'replace')}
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
            onChangePracticeMode={(mode) => navigate({ mode })}
            selectedSlugs={prefs.practiceSlugs}
            onChangeSelectedSlugs={(set) =>
              navigate({ set, i: 0, panel: undefined }, route.panel ? 'commit' : 'push')
            }
            activeIdx={route.i}
            onChangeActiveIdx={(i) => navigate({ i }, 'replace')}
            includeExt={route.ext}
            onChangeIncludeExt={(ext) => navigate({ ext }, 'replace')}
            pickerOpen={route.panel === 'pick'}
            onOpenPicker={() => navigate({ panel: 'pick' }, 'overlay')}
            onClosePicker={() => closeOverlay({ panel: undefined })}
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
            onClick={() => navigate({ panel: 'guide', mix: undefined }, 'overlay')}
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
          onClose={() => closeOverlay({ panel: undefined })}
        />
      )}

      {/* Optional What is a MIX? Guide */}
      {guideOpen && (
        <GuideDrawer
          lang={prefs.lang}
          onStartBig3={() =>
            handleStartPracticeSlugs(['standard', 'japanese', 'ainu-zenkyou'], 'fade')
          }
          onClose={() => closeOverlay({ panel: undefined })}
        />
      )}
    </div>
  );
}
