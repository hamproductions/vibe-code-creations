import type { AppView, CategoryFilter, Lang, PracticeMode, RhythmSpeed } from '../types';

export type Panel = 'guide' | 'pick';

export interface Route {
  view: AppView;
  mix?: string;
  panel?: Panel;
  lang?: Lang;
  q: string;
  cat: CategoryFilter;
  set?: string[];
  mode: PracticeMode;
  i: number;
  ext: boolean;
  speed: RhythmSpeed;
  line?: number;
}

export type NavigateHow = 'push' | 'replace' | 'overlay' | 'commit';

const PANELS: Panel[] = ['guide', 'pick'];
const MODES: PracticeMode[] = ['fade', 'order', 'quiz'];
const SPEEDS: RhythmSpeed[] = ['50', '75', '100'];
const CATEGORIES: CategoryFilter[] = [
  'all',
  'Basic',
  'Advanced',
  'Koujou',
  'Language Variant',
  'Theme',
];

function parseLine(value: string | null): number | undefined {
  const line = Number.parseInt(value || '', 10);
  return line > 0 ? line - 1 : undefined;
}

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');
  const isOldBookmarksLink = params.get('panel') === 'bookmarks' || params.get('cat') === 'saved';
  const [seg1, seg2] = decodeURIComponent(pathPart || '').split('/');

  const langParam = params.get('lang');
  const panelParam = params.get('panel');
  const modeParam = params.get('mode') as PracticeMode | null;
  const setParam = params.get('set');
  const catParam = params.get('cat') as CategoryFilter | null;

  const route: Route = {
    view: isOldBookmarksLink || seg1 === 'mine' ? 'mine' : seg1 === 'practice' ? 'practice' : 'codex',
    mix: params.get('mix') || undefined,
    panel: PANELS.find((p) => p === panelParam),
    lang: langParam === 'ja' || langParam === 'en' ? langParam : undefined,
    q: params.get('q') || '',
    cat: catParam && CATEGORIES.includes(catParam) ? catParam : 'all',
    set: setParam ? setParam.split(',').filter(Boolean) : undefined,
    mode: modeParam && MODES.includes(modeParam) ? modeParam : 'fade',
    i: Math.max(0, Number.parseInt(params.get('i') || '0', 10) || 0),
    ext: params.get('ext') === '1',
    speed: SPEEDS.find((speed) => speed === params.get('speed')) ?? '100',
    line: parseLine(params.get('line')),
  };

  if (seg1 === 'mix' && seg2) route.mix = seg2;
  if (seg1 === 'practice' && seg2) route.set = [seg2];
  return route;
}

export function buildHash(route: Route): string {
  const params = new URLSearchParams();
  if (route.view !== 'practice') {
    if (route.q) params.set('q', route.q);
    if (route.view === 'codex' && route.cat !== 'all') params.set('cat', route.cat);
  } else {
    if (route.set?.length) params.set('set', route.set.join(','));
    if (route.mode !== 'fade') params.set('mode', route.mode);
    if (route.i > 0) params.set('i', String(route.i));
  }
  if (route.ext && (route.mix || route.view === 'practice')) params.set('ext', '1');
  if (route.mix) {
    params.set('mix', route.mix);
    if (route.line !== undefined) params.set('line', String(route.line + 1));
  }
  if (route.speed !== '100') params.set('speed', route.speed);
  if (route.panel) params.set('panel', route.panel);
  if (route.lang) params.set('lang', route.lang);
  const query = params.toString().replace(/%2C/g, ',');
  return `#/${route.view}${query ? `?${query}` : ''}`;
}
