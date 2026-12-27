# Small apps

Eleven apps are written in `<app>/app.jsx` and translated before they are published. The site is whatever lies on `main`, so the built files are committed: `app.js`, `tailwind.css` and the shared libraries in `vendor/`.

After a change to an `app.jsx` or an `index.html`:

```sh
cd tools/apps
npm ci
npm run build
```

`npm run check` tells whether the built files belong to the current sources. An app is added in the list `APPS` in `build.mjs`.
