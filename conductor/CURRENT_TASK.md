# Current task

None open for MIXDEX here. It moved to its own repository on 2026-12-29: https://github.com/hamproductions/mixdex, live at https://hamproductions.github.io/mixdex/. Its task record went with it.

`mixdex/` keeps five files on purpose:

- `index.html` sends every old link on, with its query and hash.
- `sw.js` replaces the worker of the old app on phones that have it: it deletes the old copy and forwards, also without a connection. It has to stay, and so does its name.
- `og.png`, `icon.svg` and `apple-touch-icon.png` are the pictures of links that were shared before.

Way back: revert the commit that made this. The whole old app comes back at the old address, and both addresses share the same saved data.
