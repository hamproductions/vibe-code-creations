# MIXDEX

Source for the built site in `mixdex/`. GitHub Pages serves the committed build output.

```sh
npm install
npm run build
```

`npm run build` writes `../index.html`, `../sw.js` and `../assets/`. Commit them with the source change.

Measured rhythms are in `src/data/rhythm.json`, written by `../research/scripts/app_data.py`. How they were measured: `../research/rhythms.md`. The VOICEVOX calls are in `../voices/`; the build leaves that folder alone.
