# Small apps

Ten apps are written in `<app>/app.jsx` and translated before they are published. The site is whatever lies on `main`, so the built files are committed: `app.js`, `tailwind.css`, `icons.js` and the shared libraries in `lib/`.

After a change to an `app.jsx`, an `index.html` or a stylesheet (Node 20 or newer):

```sh
cd tools/apps
npm ci
npm run build
```

Then commit the sources and the built files together. Without the build a change does not reach the site. `npm run check` tells whether the built files belong to the current sources.

- An `app.jsx` may import files next to it (`video-censor`). They all end up in its one `app.js`, so a page never mixes an old and a new part.
- `video-censor` has small tests without a browser: `node --test video-censor/tests/*.test.js` from the top folder, after `npm ci` here (Node 22.15 or newer).
- Never edit `app.js`, `tailwind.css` or `icons.js` by hand.
- Tailwind only sees class names that stand in the source in full: `text-red-500`, not `text-${color}-500`.
- Colours and fonts added to Tailwind stand in the list `APPS` in `build.mjs`. A new app is added there too.
- Icons in `songwriter-codex` are written as `data-lucide="name"`; only names written like this are included.
- The `?v=` in the page addresses is written by the build, so that a browser never mixes an old and a new version.
- Fonts, the PDF character tables and the video model still come from other servers when they are needed.
