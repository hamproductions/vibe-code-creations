import { createDirect, describeSync, localStorageCollection } from './personal-sync.js';

const account = createDirect({
    app: 'letter-pairs',
    publicUrl: 'https://hamproductions.github.io/vibe-code-creations/bld-letter-pairs/',
    collections: {
        table: localStorageCollection({
            mark: 'letter-pairs-table',
            live: true,
            includes: (key) => key === 'bld_lp_table',
            titles: { bld_lp_table: 'My letter-pair table' }
        })
    }
});

const button = document.getElementById('tableAccount');
const show = () => {
    button.textContent = account.isConnected() ? describeSync(account.sync.getStatus()) : 'Sync with my account';
};
button.addEventListener('click', () => {
    if (account.isConnected()) location.href = 'https://personal.ham-san.net/account/';
    else account.connect();
});
account.sync.subscribe(show);
account.open().catch(() => false).then(show);
