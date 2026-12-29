// MIXDEX lives at /mixdex/ now. This worker replaces the one of the old address: it deletes the old copy and sends every opened page on, also without a connection.
const HOME = self.registration.scope;
const MOVED_TO = new URL('/mixdex/', HOME).href;
const ITS_COPY = 'mixdex:offline-v1';

const NOT_YET = `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>MIXDEX</title>
<style>html{color-scheme:light dark;font:500 17px/1.7 system-ui,sans-serif}body{max-width:30rem;margin:18vh auto 0;padding:0 1.25rem}h1{font-size:1.5rem;line-height:1.35}a{display:inline-block;margin-top:.5rem;padding:.75rem 1.25rem;border-radius:.5rem;background:#e11d48;color:#fff;font-weight:700;text-decoration:none}p[lang=en]{opacity:.8;font-size:.95rem}</style>
<h1>電波のあるところで一度開いてください</h1>
<p>MIXDEXは新しいアドレスに移りました。一度開けば、次からは圏外でも使えます。覚えたMIXと設定はそのまま残っています。</p>
<p lang="en">MIXDEX has moved. Open it once with a connection, and it works offline from then on. What you have learned is still here.</p>
<a href="">もう一度試す / Try again</a></html>`;

async function sendOn(request) {
  const there = MOVED_TO + new URL(request.url).search;
  if (await caches.match(MOVED_TO, { cacheName: ITS_COPY })) return Response.redirect(there);
  return fetch(request).catch(() => new Response(NOT_YET, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
}

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('mixdex-')).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { origin, pathname } = new URL(event.request.url);
  const page = origin + pathname;
  if (event.request.mode === 'navigate' && (page === HOME || page === `${HOME}index.html`)) event.respondWith(sendOn(event.request));
});
