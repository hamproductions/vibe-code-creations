import { createContext, useContext } from 'react';
import type { I18nDict } from './data/i18n';
import type { Lang, LearnStatus, Progress, ScriptMode } from './types';

export interface Display {
  lang: Lang;
  d: I18nDict;
  scriptMode: ScriptMode;
  setScriptMode: (mode: ScriptMode) => void;
  oshiName: string;
  setOshiName: (name: string) => void;
  progress: Progress;
  setStatus: (slug: string, status: LearnStatus | undefined) => void;
  muted: boolean;
  setMuted: (muted: boolean) => void;
}

const DisplayContext = createContext<Display | null>(null);

export const DisplayProvider = DisplayContext.Provider;

export function useDisplay(): Display {
  const display = useContext(DisplayContext);
  if (!display) throw new Error('useDisplay needs a DisplayProvider');
  return display;
}
