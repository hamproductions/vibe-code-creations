# MIXDEX measured rhythm

## Request

1. Measure the real rhythm of MIXes from recordings, prove it, and make it learnable in the MIX view, with video examples.
2. ずんだもん (VOICEVOX) calls every MIX. Snap to the beat, and include the starter call (始動).
3. 2026-12-28: finish the rest. Every MIX gets a rhythm and the voice. Look for recordings first, 音質派 before others, then publish.

## Result

- All 135 MIXes have a rhythm and the ずんだもん voice at 50, 75 and 100%. 49 rhythms come from recordings, and 3 longer versions share them. The other 83 are laid out like a measured MIX, and the app says so on each of them.
- `mixdex/research/rhythms.md` has the method, scores, recordings and what was looked for without success.
- Data: `hits.py` (measured first), `variants.py` and `derived.py` (laid out), `recorded.py` (laid-out rhythms confirmed or corrected by a recording). `from_app.py` writes `rhythm.json` from them.
- MIX view: words on their beats, one dot per hit, 4-beat count-in, tap a line to repeat it, voice, crowd clap, YouTube example on the same clock. Links keep `speed`, `line` and `ext=1`. Rows get shorter when a word does not fit on a phone (`rowBeats`).
- Memory Fade: a MIX without a status opens in full, and its main button hides the words.

## Rules

- Rhythm data comes only from `mixdex/research/scripts`. A rhythm without a recording must name the MIX it follows (`takenFrom`), so that the app can say it.
- Voice: VOICEVOX:ずんだもん, chosen by the owner. Do not swap the character. The shouting voice was tried and closed.
- No other people's audio or video in this public repository. Voices in `mixdex/voices/` need the credit shown under each rhythm.
- After new voice files, raise `VOICE_VERSION` in `mixdex/app/src/data/rhythm.ts`. `mixdex/voices/` is served as is.

## Verification

- Every measured rhythm scored in its recordings (z 2.4 or more), the 25 new ones once more after the last change: 37 recorded places.
- Voices: all 330 new files have the length of their rhythm. No word starts more than 5 ms off its beat in the 264 files that `on_beat.py` finished. A listening model and `clear.py` found no missing or hoarse word beyond natural "sh" sounds.
- Production build: types clean, unit tests 11 of 11. All 135 MIXes open at 390px, no word runs into the next one except by up to 12 px at the end of a row (3 MIXes), and all 135 play in the page.

## Open

- 83 MIXes follow a laid-out rhythm. The closest to proof are ベトナム, ガチ恋ヨルバ and 黒服 (see "Looked for, not clear enough").
- No recording calls the endings of ホグワーツ and ラスカル. Their rhythm is laid out and marked.
- Beat 1 is open for トーマス, ドイツ3連 and ミョーホンドライバー広場.
- Nobody has checked the new voices by ear. Not tested on a physical phone or in Safari.
- With the ending switched on, the line under a rhythm counts the bars of the ending as 本体.

## Next

The owner asked for more on 2026-12-28: find MIXes that MIXDEX does not have yet and more recordings. Sources to read in full: the MIXたいよろ blog (23 entries) and the 音質派 site (571 posts). Named by the owner: ダンソン and 修造口上. A new MIX needs its words from a source and a recording or a marked laid-out rhythm.

# Earlier: UI and UX overhaul

## Request

1. Update the MIXDEX UI and fix every UX inconsistency. Direction is delegated. Scope: `mixdex/` only.
2. Replace bookmarks with a learning status: Learning and Learned.

## Constraints

- Keep the brand: ink, rose #E11D48, off-white, MIXDEX wordmark, Plus Jakarta Sans and Noto Sans JP.
- Keep every feature: search, categories, script toggle, cards/list, archive, detail sheet, versions, oshi name, copy, QR, learning status, guide, practice presets, picker, three modes, endings, shuffle, sound, theme, language, deep links.
- Old links keep working, including `panel=bookmarks` and `cat=saved`.
- No invented facts, no new assets, no new dependencies.
- Pushing to `main` publishes the live site.

## Design read

Bilingual call reference and drill tool for idol fans, mostly on a phone before or at a show, in a typographic call-sheet style. ENERGY 2, RHYTHM 2, MOTION 1.

| Decision | Problem or source | Expected benefit |
|---|---|---|
| Chant set as large lines, no box per word when reading | Chant sat three boxes deep, small | The thing people came for is the focal point |
| Row hairlines in the chant | Long rows wrap on phones and lose their edges | Call lines stay readable |
| Big 3 shown in full, in song order | They are the first thing to learn | Usable without opening a sheet |
| Phone tab bar: Codex, Practice, My MIXes | Header was 409px wide on a 390px screen | Nothing cut off, labelled destinations |
| Learning status instead of bookmarks | A bookmark says nothing about whether you know the call | Two buttons, Learning and Learned, on every card |
| My MIXes page, Learning above Learned | Replaces Bookmarks; what is left to learn comes first | Practice what is left, review what is known |
| Memory Fade ends in Learning or Learned | The drill is where people find out | Status stays true without extra steps |
| Docked actions on phones | Mango Languages screen docks Back/Next under one phrase | Repeated taps stay under the thumb |
| Segmented for settings, chips for content, rose for the main action | Four different selected styles | One meaning per style |
| Colour tokens in CSS variables | Hex pairs repeated per element, three greys below 4.5:1 | AA text in both themes |
| Number per MIX family | Numbers jumped 006, 019, 008 | Sequence matches the page |

UIZZE: https://uizze.com/apps/8b973e68-6484-43ad-8b8c-71ef94113536 (one phrase, thin progress, docked actions). https://uizze.com/apps/e211c968-d3df-4a10-b834-7cd924bab5ea only exposed a landing page. No relevant codex screen was reachable.

## Defects reproduced on the old build, now fixed

- Changing the practice set mid-quiz blanked the app.
- Space did nothing in Memory Fade after any click.
- Double tap on Close left the Codex.
- Phone page was 409px wide on a 390px screen; 68 of 91 controls were under 44px.
- JP + Romaji looked the same as Romaji (English) or Japanese (Japanese) on cards.
- Saved filter hid all but one bookmarked version of a family; the drawer listed them all.
- Category filters showed cards from other categories.
- Quiz could offer two correct answers, gave no questions for two MIXes, and moved on 0.8s after a miss.
- Finishing a quiz marked every MIX in the set as practiced, including ones never asked.
- Sound setting reset when switching modes. Shuffle wiped learned progress.
- One tap on Practice replaced a hand-picked set with no way back; it is now kept as My picks.

## Learning status rules

- No status, `learning` or `learned`, stored per MIX in `progress`. Old bookmarks and practiced marks load as Learning.
- Finishing Order Builder or a right quiz answer starts Learning. Only the user sets Learned. A replay never lowers it.
- The same two buttons appear on cards, in the sheet and after Order Builder. Tapping the active one clears it, tapping again brings it back. On My MIXes, where the card disappears, clearing one or all offers Undo. `panel=bookmarks` and `cat=saved` links open `#/mine`.

## Verification

- Built site after the status change: 114/114 browser checks (Codex 23, practice 29, status 31, review rounds 23 and 8).
- Every MIX opened in the sheet, Memory Fade, Order Builder (played to the end) and Quick Quiz: 135/135 each at 390px and 1280px, no page overflow.
- Quiz fairness: 36,140 generated questions over 135 MIXes, 0 ambiguous, 0 identical-sounding options, 0 empty rounds.
- Layout scan of 10 screens at 360, 390, 820 and 1280px, both themes and languages: 0 overflow, 0 contrast failures, phone targets at least 44px (card titles stretch over the card).
- Keyboard: 85 real Tab stops, none covered by sticky bars, all with a visible ring.
- Type-check clean, unit tests 7/7. Screen readers and physical phones not tested.

## Independent review

- Round 1: 9 findings, all confirmed and fixed. Round 2: 7 findings, all confirmed and fixed. Two-round cap reached, so the round 2 fixes and the later status change were checked by the author with the scripts above, not by another reviewer.

## Skills applied

- frontend-design, ux-heuristics, antislop core with ui, copywriting, human and layoutmobile, ui-radar, the-council, agent-usage. The antislop mode is during, from the global preference.
- Alternatives gate skipped because the user delegated direction.

## antislop gate

- Hard gate PASS: no em dash in UI copy; no overflow at 360 to 1280px; counts come from the catalogue; no testimonials or claims; no new assets; every nav item and control exercised; empty, no-result, blocked and copy-failed states present; keyboard, focus return and Escape checked; both themes scanned; no source patched at runtime.
- Purpose gate PASS: no gradients, glow, glass or decorative badges; icons only on actions; hairlines mark call lines; numbers are MIX numbers; shadows removed; motion limited to dialogs opening.
- Liveliness PASS: focal point is the chant; one accent; motif is heavy Japanese call lines; dials 2/2/1 as declared.
- Quality locks PASS: two radii families, two selected styles with separate meanings, one accent plus status colours, brand kept.

## Status

- Implementation, review and production build done. Push to `main` authorised and shipped; GitHub Pages serves the committed build.
- Left alone: MIX notes are English-only source text in both languages; `SONG_FLOW_PRESETS` and `QUICK_PRACTICE_PACKS` in `catalog.ts` are unused.
