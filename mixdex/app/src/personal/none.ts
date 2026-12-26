import type { ComponentType } from 'react';

/** Stands in for `open.tsx` in the public build, which has no account. See `vite.config.ts`. */
export const AccountLine: ComponentType | undefined = undefined;

export async function openPersonal() {
  if (!new URLSearchParams(window.location.search).has('handover')) return false;
  const [{ openHandover }, { collections }] = await Promise.all([
    import('../personal-sync/pages'),
    import('./collections'),
  ]);
  return openHandover('mixdex', collections, [import.meta.env.VITE_PERSONAL_ORIGIN ?? 'https://personal.ham-san.net']);
}
