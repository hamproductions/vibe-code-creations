import type { Json } from '../personal-sync';
import { localStorageCollection } from '../personal-sync/browser';

/** Two devices that disagree about a mix: learned beats learning. */
const furthest = (_base: Json, mine: Json, theirs: Json) => (theirs === 'learned' ? theirs : mine);

export const collections = {
  progress: localStorageCollection({
    mark: 'mixdex',
    includes: (key) => key === 'mixdex:v3:prefs',
    every: 10 * 60_000,
    titles: { 'mixdex:v3:prefs': 'Learned mixes and settings' },
    rules: {
      'mixdex:v3:prefs': (path) =>
        path.length === 1 && path[0] === 'customSlugs'
          ? 'set'
          : path.length === 2 && path[0] === 'progress'
            ? furthest
            : undefined,
    },
  }),
};
