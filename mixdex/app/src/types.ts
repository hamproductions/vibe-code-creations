export type Lang = 'en' | 'ja';

export type ScriptMode = 'paired' | 'romaji' | 'jp';

export type ThemeMode = 'light' | 'dark';

export type CodexDensity = 'cards' | 'compact';

export type MixCategory =
  | 'Basic'
  | 'Advanced'
  | 'Koujou'
  | 'Language Variant'
  | 'Theme';

export type CategoryFilter = 'all' | MixCategory;

export type LearnStatus = 'learning' | 'learned';

export type Progress = Record<string, LearnStatus>;

export type AppView = 'codex' | 'practice' | 'mine';

export type PracticeMode = 'fade' | 'order' | 'quiz';

export type RhythmSpeed = '50' | '75' | '100';

export type FadeLevel = 'read' | 'hints' | 'gaps' | 'blind';

export interface MixReference {
  title: string;
  url: string;
}

export interface MixItem {
  id: string;
  slug: string;
  order: number;
  name: string;
  jp: string;
  category: MixCategory;
  tier: 1 | 2 | 3;
  family: string;
  baseSlug?: string;
  excerptOf?: string;
  timing: number;
  timingOptions?: number[];
  triggerContext: string;
  triggerContextJa: string;
  initiator: string;
  initiatorJp: string;
  sequence: string[];
  reading: string[];
  layout: number[];
  extension: string[];
  extReading: string[];
  extLayout: number[];
  extTiming: number;
  baisoku: number;
  notes: string[];
  aliases: string[];
  references: MixReference[];
  tokenization: 'terms' | 'phrases';
  sourcePending?: boolean;
  core: boolean;
}

export interface MixFamilyGroup {
  familyId: string;
  primary: MixItem;
  variants: MixItem[];
}

export interface SongFlowPreset {
  id: string;
  nameEn: string;
  nameJa: string;
  subtitleEn: string;
  subtitleJa: string;
  bpm: number;
  slots: {
    labelEn: string;
    labelJa: string;
    slug: string;
  }[];
}
