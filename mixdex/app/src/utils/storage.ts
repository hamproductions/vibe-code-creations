import type { CodexDensity, Lang, ScriptMode, ThemeMode } from '../types';

export interface StoredPrefs {
  lang: Lang;
  scriptMode: ScriptMode;
  theme: ThemeMode;
  codexDensity: CodexDensity;
  oshiName: string;
  pinnedSlugs: string[];
  practiceSlugs: string[];
  practicedSlugs: string[];
}

const STORAGE_KEY = 'mixdex:v3:prefs';

const DEFAULT_PREFS: StoredPrefs = {
  lang: 'en',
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
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem('mixdex:v2:prefs');
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    const practiceSlugs =
      Array.isArray(parsed.practiceSlugs) && parsed.practiceSlugs.length > 0
        ? parsed.practiceSlugs.filter((x) => typeof x === 'string')
        : DEFAULT_PREFS.practiceSlugs;
    return {
      lang: parsed.lang === 'ja' ? 'ja' : 'en',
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
    return DEFAULT_PREFS;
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
