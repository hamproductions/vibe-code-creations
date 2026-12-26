import { localStorageCollection } from '../personal-sync/browser';

export const collections = {
  progress: localStorageCollection({
    mark: 'mixdex',
    includes: (key) => key === 'mixdex:v3:prefs',
    every: 10 * 60_000,
    titles: { 'mixdex:v3:prefs': 'Learned mixes and settings' },
    rules: {
      'mixdex:v3:prefs': (path) =>
        path.length === 1 && path[0] === 'customSlugs' ? 'set' : undefined,
    },
  }),
};
