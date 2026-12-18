import type { CodexDensity, Lang, ScriptMode, ThemeMode } from '../types';

export interface StoredPrefs {
  lang: Lang;
  langChosen: boolean;
  scriptMode: ScriptMode;
  theme: ThemeMode;
  codexDensity: CodexDensity;
  oshiName: string;
  pinnedSlugs: string[];
  practiceSlugs: string[];
  practicedSlugs: string[];
}

const STORAGE_KEY = 'mixdex:v3:prefs';

function detectLang(): Lang {
  const langs = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language];
  const match = langs.find((l) => /^(ja|en)\b/i.test(l));
  return match?.toLowerCase().startsWith('en') ? 'en' : 'ja';
}

const DEFAULT_PREFS: StoredPrefs = {
  lang: 'ja',
  langChosen: false,
  scriptMode: 'paired',
  theme: 'light',
  codexDensity: 'cards',
  oshiName: '',
  pinnedSlugs: [],
  practiceSlugs: ['standard', 'japanese', 'ainu-zenkyou'],
  practicedSlugs: [],
};

export function loadPrefs(): StoredPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  const detected = { ...DEFAULT_PREFS, lang: detectLang() };
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem('mixdex:v2:prefs');
    if (!raw) return detected;
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    const practiceSlugs =
      Array.isArray(parsed.practiceSlugs) && parsed.practiceSlugs.length > 0
        ? parsed.practiceSlugs.filter((x) => typeof x === 'string')
        : DEFAULT_PREFS.practiceSlugs;
    return {
      lang: parsed.langChosen ? (parsed.lang === 'en' ? 'en' : 'ja') : detected.lang,
      langChosen: parsed.langChosen === true,
      scriptMode:
        parsed.scriptMode === 'romaji' ||
        parsed.scriptMode === 'jp' ||
        parsed.scriptMode === 'paired'
          ? parsed.scriptMode
          : 'paired',
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      codexDensity: parsed.codexDensity === 'compact' ? 'compact' : 'cards',
      oshiName: typeof parsed.oshiName === 'string' ? parsed.oshiName : '',
      pinnedSlugs: Array.isArray(parsed.pinnedSlugs)
        ? parsed.pinnedSlugs.filter((x) => typeof x === 'string')
        : [],
      practiceSlugs,
      practicedSlugs: Array.isArray(parsed.practicedSlugs)
        ? parsed.practicedSlugs.filter((x) => typeof x === 'string')
        : [],
    };
  } catch {
    return detected;
  }
}

export function savePrefs(prefs: StoredPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}
