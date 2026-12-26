import { useSyncExternalStore } from 'react';
import { createDirect } from '../personal-sync/direct';
import { createAccount, describeSync } from '../personal-sync/pages';
import { collections } from './collections';

const ACCOUNT = import.meta.env.VITE_PERSONAL_ORIGIN ?? 'https://personal.ham-san.net';

/** The public page syncs with a token of its own. The copy on the owner's server is signed in already. */
const direct = import.meta.env.VITE_PERSONAL
  ? undefined
  : createDirect({
      app: 'mixdex',
      publicUrl:
        import.meta.env.VITE_PUBLIC_COPY ?? 'https://hamproductions.github.io/vibe-code-creations/mixdex/',
      server: ACCOUNT,
      collections,
    });
const account = direct ?? createAccount({ app: 'mixdex', collections });

/** Runs before the app reads anything. Answers true when the browser leaves to connect. */
export const openPersonal = () => account.open();

const LOOK = 'ctl rounded font-semibold text-ink-2 underline-offset-4 hover:text-ink hover:underline';

export function AccountLine({ connectLabel }: { connectLabel: string }) {
  const status = useSyncExternalStore(account.sync.subscribe, account.sync.getStatus);
  if (direct && !direct.isConnected())
    return (
      <button type="button" className={LOOK} onClick={() => void direct.connect()}>
        {connectLabel}
      </button>
    );
  return (
    <a href={`${direct ? ACCOUNT : ''}/account/`} className={LOOK}>
      {describeSync(status)}
    </a>
  );
}
