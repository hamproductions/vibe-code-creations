import { useSyncExternalStore, type ComponentType } from 'react';
import { createAccount, describeSync } from '../personal-sync/pages';
import { collections } from './collections';

const account = createAccount({
  app: 'mixdex',
  name: 'MIXDEX',
  publicUrl: import.meta.env.VITE_PUBLIC_COPY ?? 'https://hamproductions.github.io/vibe-code-creations/mixdex/',
  home: window.location.pathname,
  collections,
});

export const openPersonal = account.open;

export const AccountLine: ComponentType | undefined = function AccountLine() {
  const status = useSyncExternalStore(account.sync.subscribe, account.sync.getStatus);
  const signedOut = status.phase === 'signed-out';
  return (
    <a
      href={signedOut ? `/auth/login?to=${encodeURIComponent(window.location.pathname)}` : '/account/'}
      className="ctl rounded font-semibold text-ink-2 underline-offset-4 hover:text-ink hover:underline"
    >
      {describeSync(status)}
    </a>
  );
};
