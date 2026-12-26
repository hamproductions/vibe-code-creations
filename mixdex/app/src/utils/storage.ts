import type {
  CodexDensity,
  FadeLevel,
  Lang,
  LearnStatus,
  Progress,
  ScriptMode,
  ThemeMode,
} from '../types';

export interface StoredPrefs {
  lang: Lang;
  langChosen: boolean;
  scriptMode: ScriptMode;
  theme: ThemeMode;
  themeChosen: boolean;
  codexDensity: CodexDensity;
  oshiName: string;
  progress: Progress;
  practiceSlugs: string[];
  customSlugs: string[];
  fadeLevel: FadeLevel;
  muted: boolean;
}

interface LegacyPrefs {
  pinnedSlugs?: unknown;
  practicedSlugs?: unknown;
}

const STORAGE_KEY = 'mixdex:v3:prefs';

function detectLang(): Lang {
  const langs = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language];
  const match = langs.find((l) => /^(ja|en)\b/i.test(l));
  return match?.toLowerCase().startsWith('en') ? 'en' : 'ja';
}

const FADE_LEVELS: FadeLevel[] = ['read', 'hints', 'gaps', 'blind'];

function detectTheme(): ThemeMode {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x) => typeof x === 'string') : [];
}

function readProgress(parsed: Partial<StoredPrefs> & LegacyPrefs): Progress {
  if (parsed.progress && typeof parsed.progress === 'object') {
    return Object.fromEntries(
      Object.entries(parsed.progress).filter(
        (entry): entry is [string, LearnStatus] =>
          entry[1] === 'learning' || entry[1] === 'learned'
      )
    );
  }
  const started = [...stringList(parsed.pinnedSlugs), ...stringList(parsed.practicedSlugs)];
  return Object.fromEntries(started.map((slug) => [slug, 'learning']));
}

const DEFAULT_PREFS: StoredPrefs = {
  lang: 'ja',
  langChosen: false,
  scriptMode: 'paired',
  theme: 'light',
  themeChosen: false,
  codexDensity: 'cards',
  oshiName: '',
  progress: {},
  practiceSlugs: ['standard', 'japanese', 'ainu-zenkyou'],
  customSlugs: [],
  fadeLevel: 'hints',
  muted: false,
};

export function loadPrefs(): StoredPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  const detected = { ...DEFAULT_PREFS, lang: detectLang(), theme: detectTheme() };
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem('mixdex:v2:prefs');
    if (!raw) return detected;
    const parsed = JSON.parse(raw) as Partial<StoredPrefs> & LegacyPrefs;
    const practiceSlugs = stringList(parsed.practiceSlugs);
    const themeChosen = parsed.themeChosen ?? parsed.theme === 'dark';
    return {
      lang: parsed.langChosen ? (parsed.lang === 'en' ? 'en' : 'ja') : detected.lang,
      langChosen: parsed.langChosen === true,
      scriptMode:
        parsed.scriptMode === 'romaji' ||
        parsed.scriptMode === 'jp' ||
        parsed.scriptMode === 'paired'
          ? parsed.scriptMode
          : 'paired',
      theme: themeChosen ? (parsed.theme === 'dark' ? 'dark' : 'light') : detected.theme,
      themeChosen,
      codexDensity: parsed.codexDensity === 'compact' ? 'compact' : 'cards',
      oshiName: typeof parsed.oshiName === 'string' ? parsed.oshiName : '',
      progress: readProgress(parsed),
      practiceSlugs: practiceSlugs.length > 0 ? practiceSlugs : DEFAULT_PREFS.practiceSlugs,
      customSlugs: stringList(parsed.customSlugs),
      fadeLevel: FADE_LEVELS.includes(parsed.fadeLevel as FadeLevel)
        ? (parsed.fadeLevel as FadeLevel)
        : 'hints',
      muted: parsed.muted === true,
    };
  } catch {
    return detected;
  }
}

/** Calls back when another tab may have saved newer settings. */
export function watchPrefs(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onChange();
  };
  const onVisible = () => {
    if (document.visibilityState === 'visible') onChange();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener('pageshow', onVisible);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('pageshow', onVisible);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

export function savePrefs(prefs: StoredPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}
