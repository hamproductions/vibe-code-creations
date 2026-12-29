import assert from 'node:assert/strict';
import test from 'node:test';
import { keptSettings, loadVersion, newerVersion, wasTried } from '../latest-version.js';

const page = (version) => ({
  querySelectorAll: () => [`app.js?v=${version}`, 'tailwind.css?v=1'].map((address) => ({ getAttribute: (name) => (name === 'src' ? address : null) }))
});
const store = new Map();
let reloads = 0;
globalThis.document = page('old');
globalThis.location = { pathname: '/video-censor/', reload: () => { reloads++; } };
globalThis.DOMParser = class { parseFromString = (text) => page(text); };
globalThis.sessionStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) };
const publish = (text, ok = true) => { globalThis.fetch = async (_, { cache }) => ({ ok: ok && cache === 'no-store', text: async () => text }); };

test('an old page notices the new program, a new one does not', async () => {
  publish('new');
  assert.match(await newerVersion(), /app\.js\?v=new/);
  publish('old');
  assert.equal(await newerVersion(), null);
});

test('without a connection or with an error page nothing happens', async () => {
  publish('new', false);
  assert.equal(await newerVersion(), null);
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  assert.equal(await newerVersion(), null);
});

test('one version is loaded by itself only once, and the settings come along', () => {
  assert.equal(wasTried('new'), false);
  loadVersion('new', { style: 'black', pixelSize: 'wrong' });
  assert.deepEqual([reloads, wasTried('new')], [1, true]);
  assert.deepEqual(keptSettings({ style: 'pixelate', pixelSize: 25 }), { style: 'black', pixelSize: 25 });
  assert.deepEqual(keptSettings({ style: 'pixelate', pixelSize: 25 }), { style: 'pixelate', pixelSize: 25 });
});

test('a server that hands out the old and the new page in turn does not cause a loop', () => {
  store.clear();
  const automatic = ['new', 'old', 'new', 'old', 'new'].filter((version) => {
    if (wasTried(version)) return false;
    loadVersion(version, {});
    return true;
  });
  assert.deepEqual(automatic, ['new', 'old']);
});
