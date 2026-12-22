import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BIG3_SLUGS, findMix } from './data/families';
import { getDict, mixTitle } from './data/i18n';
import { DisplayProvider, type Display } from './display';
import { audioEngine } from './utils/audioEngine';
import { loadPrefs, savePrefs, type StoredPrefs } from './utils/storage';
import { buildHash, parseRoute, type NavigateHow, type Route } from './utils/route';
import type { Lang, MixItem, PracticeMode, ScriptMode } from './types';
import { AppFooter, AppHeader, TabBar, type Destination } from './components/AppChrome';
import { BookmarksView } from './components/BookmarksView';
import { CodexView } from './components/CodexView';
import { GuideDialog } from './components/GuideDialog';
import { MixDetailSheet } from './components/MixDetailSheet';
import type { MixActions } from './components/MixList';
import { PracticeView } from './components/PracticeView';
import { Toast, type ToastMessage } from './components/ui';

const THEME_COLOR = { light: '#faf9f6', dark: '#0d0d11' };

function scriptForLang(lang: Lang, script: ScriptMode): ScriptMode {
  if (lang === 'ja' && script === 'romaji') return 'jp';
  if (lang === 'en' && script === 'jp') return 'paired';
  return script;
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  const routeRef = useRef(route);
  routeRef.current = route;
  const closingRef = useRef(false);

  const [prefs, setPrefs] = useState<StoredPrefs>(() => {
    const initial = loadPrefs();
    return route.lang ? { ...initial, lang: route.lang } : initial;
  });
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const { lang, theme, pinnedSlugs } = prefs;
  const d = getDict(lang);
  const patchPrefs = useCallback(
    (patch: Partial<StoredPrefs>) => setPrefs((p) => ({ ...p, ...patch })),
    []
  );

  const selectedMix = route.mix ? findMix(route.mix) : undefined;
  const destination: Destination =
    route.view === 'practice' ? 'practice' : route.cat === 'saved' ? 'bookmarks' : 'codex';

  useEffect(() => savePrefs(prefs), [prefs]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', THEME_COLOR[theme]);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => audioEngine.setMuted(prefs.muted), [prefs.muted]);

  useEffect(() => {
    const page = selectedMix
      ? mixTitle(selectedMix, lang)
      : { codex: d.codexTitle, practice: d.navPractice, bookmarks: d.navBookmarks }[destination];
    document.title = `${page} | MIXDEX`;
  }, [selectedMix, destination, lang, d]);

  useEffect(() => {
    const onPop = () => {
      closingRef.current = false;
      setRoute(parseRoute(window.location.hash));
    };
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
      if (closingRef.current) return;
      if (window.history.state?.overlay) {
        closingRef.current = true;
        routeRef.current = { ...routeRef.current, ...patch };
        setRoute(routeRef.current);
        window.history.back();
      } else {
        navigate(patch, 'commit');
      }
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

  const goTo = (to: Destination) => {
    const overlay = { mix: undefined, panel: undefined };
    if (to === 'practice') {
      navigate({ view: 'practice', ...overlay });
    } else if (to === 'bookmarks') {
      navigate({ view: 'codex', cat: 'saved', q: '', ...overlay });
    } else {
      const leavingBookmarks = route.cat === 'saved';
      navigate({
        view: 'codex',
        ...(leavingBookmarks ? { cat: 'all', q: '' } : {}),
        ...overlay,
      });
    }
    window.scrollTo(0, 0);
  };

  const startPractice = (slugs: string[], mode: PracticeMode = 'fade') => {
    if (slugs.length === 0) return;
    navigate({ view: 'practice', set: slugs, mode, i: 0, mix: undefined, panel: undefined });
    window.scrollTo(0, 0);
  };

  const openMix = (mix: MixItem) => {
    const { mix: openSlug, panel } = routeRef.current;
    navigate({ mix: mix.slug, panel: undefined }, openSlug || panel ? 'replace' : 'overlay');
  };

  const openGuide = () => navigate({ panel: 'guide', mix: undefined }, 'overlay');
  const closePanel = () => closeOverlay({ panel: undefined });

  const toggleLang = () => {
    const nextLang: Lang = lang === 'en' ? 'ja' : 'en';
    setPrefs((p) => ({
      ...p,
      lang: nextLang,
      langChosen: true,
      scriptMode: scriptForLang(nextLang, p.scriptMode),
    }));
    navigate({ lang: nextLang }, 'replace');
  };

  const unpinWithUndo = (removed: string[], text: string) => {
    const before = pinnedSlugs;
    const restore = (current: string[]) => [
      ...before.filter((s) => removed.includes(s) || current.includes(s)),
      ...current.filter((s) => !before.includes(s)),
    ];
    const setPins = (update: (current: string[]) => string[]) =>
      setPrefs((p) => ({ ...p, pinnedSlugs: update(p.pinnedSlugs) }));
    setPins((current) => current.filter((s) => !removed.includes(s)));
    setToast({ text, onUndo: () => setPins(restore) });
  };

  const togglePin = (slug: string) => {
    const mix = findMix(slug);
    if (destination === 'bookmarks' && !selectedMix && mix && pinnedSlugs.includes(slug)) {
      unpinWithUndo([slug], d.bookmarkRemoved(mixTitle(mix, lang)));
      return;
    }
    setPrefs((p) => ({
      ...p,
      pinnedSlugs: p.pinnedSlugs.includes(slug)
        ? p.pinnedSlugs.filter((s) => s !== slug)
        : [...p.pinnedSlugs, slug],
    }));
  };

  const clearToast = useCallback(() => setToast(null), []);

  const markPracticed = (slug: string) =>
    setPrefs((p) =>
      p.practicedSlugs.includes(slug)
        ? p
        : { ...p, practicedSlugs: [...p.practicedSlugs, slug] }
    );

  const changeSet = (set: string[]) =>
    navigate({ set, i: 0, panel: undefined }, route.panel ? 'commit' : 'push');

  const display = useMemo<Display>(
    () => ({
      lang,
      d,
      scriptMode: prefs.scriptMode,
      setScriptMode: (scriptMode) => patchPrefs({ scriptMode }),
      oshiName: prefs.oshiName,
      setOshiName: (oshiName) => patchPrefs({ oshiName }),
      muted: prefs.muted,
      setMuted: (muted) => patchPrefs({ muted }),
    }),
    [lang, d, prefs.scriptMode, prefs.oshiName, prefs.muted, patchPrefs]
  );

  const actions: MixActions = {
    pinnedSlugs,
    practicedSlugs: prefs.practicedSlugs,
    onTogglePin: togglePin,
    onOpenMix: openMix,
    onQuickPractice: (mix) => startPractice([mix.slug]),
  };
  const filterLibrary = (patch: Partial<Route>) => {
    navigate(patch, 'replace');
    const searchTop = window.matchMedia('(width >= 48rem)').matches
      ? 0
      : (document.querySelector('header')?.offsetHeight ?? 0);
    if (window.scrollY > searchTop) window.scrollTo(0, searchTop);
  };

  const library = {
    density: prefs.codexDensity,
    onChangeDensity: (codexDensity: StoredPrefs['codexDensity']) => patchPrefs({ codexDensity }),
    query: route.q,
    onChangeQuery: (q: string) => filterLibrary({ q }),
    actions,
  };
  const nav = { current: destination, bookmarkCount: pinnedSlugs.length, onNavigate: goTo };

  return (
    <DisplayProvider value={display}>
      <div className="flex min-h-dvh flex-col">
        <a
          href="#main"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById('main')?.focus();
          }}
          className="sr-only z-50 rounded-lg bg-ink px-4 py-3 font-semibold text-canvas focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          {d.skipToContent}
        </a>
        <AppHeader
          {...nav}
          theme={theme}
          onToggleTheme={() =>
            patchPrefs({ theme: theme === 'dark' ? 'light' : 'dark', themeChosen: true })
          }
          onToggleLang={toggleLang}
          onOpenGuide={openGuide}
        />

        <main id="main" tabIndex={-1} className="flex-1 focus-visible:outline-none">
          {destination === 'codex' && (
            <CodexView
              {...library}
              category={route.cat}
              onChangeCategory={(cat) => filterLibrary({ cat })}
              onResetFilters={() => filterLibrary({ q: '', cat: 'all' })}
              archiveOpen={archiveOpen}
              onToggleArchive={() => setArchiveOpen((open) => !open)}
              onPracticeBig3={() => startPractice(BIG3_SLUGS)}
            />
          )}
          {destination === 'bookmarks' && (
            <BookmarksView
              {...library}
              onBrowse={() => goTo('codex')}
              onPracticeAll={() => startPractice(pinnedSlugs)}
              onClear={() => unpinWithUndo(pinnedSlugs, d.bookmarksCleared(pinnedSlugs.length))}
            />
          )}
          {destination === 'practice' && (
            <PracticeView
              mode={route.mode}
              onChangeMode={(mode) => navigate({ mode })}
              selectedSlugs={route.set?.length ? route.set : prefs.practiceSlugs}
              onChangeSet={changeSet}
              onApplyPicks={(set) => {
                patchPrefs({ customSlugs: set });
                changeSet(set);
              }}
              activeIndex={route.i}
              onChangeActiveIndex={(i) => navigate({ i }, 'replace')}
              includeExt={route.ext}
              onChangeIncludeExt={(ext) => navigate({ ext }, 'replace')}
              fadeLevel={prefs.fadeLevel}
              onChangeFadeLevel={(fadeLevel) => patchPrefs({ fadeLevel })}
              pickerOpen={route.panel === 'pick'}
              onOpenPicker={() => navigate({ panel: 'pick' }, 'overlay')}
              onClosePicker={closePanel}
              pinnedSlugs={pinnedSlugs}
              customSlugs={prefs.customSlugs}
              onMarkPracticed={markPracticed}
            />
          )}
        </main>

        <AppFooter onOpenGuide={openGuide} />
        <TabBar {...nav} />
        <Toast toast={toast} onDone={clearToast} />
      </div>

      {selectedMix && (
        <MixDetailSheet
          mix={selectedMix}
          isPinned={pinnedSlugs.includes(selectedMix.slug)}
          onTogglePin={togglePin}
          onSelectMix={openMix}
          onStartPractice={(mix) => startPractice([mix.slug])}
          onClose={() => closeOverlay({ mix: undefined })}
        />
      )}
      {route.panel === 'guide' && (
        <GuideDialog onStartBig3={() => startPractice(BIG3_SLUGS)} onClose={closePanel} />
      )}
    </DisplayProvider>
  );
}
