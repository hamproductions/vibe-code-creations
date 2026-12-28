# MIXDEX measured rhythm

## Request

1. Measure the real rhythm of MIXes from recordings, prove it, and make it learnable in the MIX view, with video examples.
2. ずんだもん (VOICEVOX) calls every MIX. Snap to the beat, and include the starter call (始動).
3. 2026-12-28: finish the rest. Every MIX gets a rhythm and the voice. Look for recordings first, 音質派 before others, then publish.
4. 2026-12-28: more MIXes and more recordings, popular MIXes first, with the yearly vote as the list.
5. 2026-12-28: find a real source for the 49 MIXes with words only, let speech recognition hear every voice, repair what it does not recognise. Show the owner before the push.

## Result

- MIXDEX has 186 MIXes. 149 rhythms: 98 from recordings and 51 from a page that writes the MIX line by line (`written.py`, linked in the app). Each has the ずんだもん voice at 50, 75 and 100%.
- 34 MIXes show their words only, because nothing proves a rhythm. Three longer versions share the rhythm of their MIX.
- The round after the first publication settled 16 of the 49 that had been guesses, with titled shorts of one MIX each (`solo.py`). Published on 2026-12-28 with the owner's yes.
- 49 MIXes are new (`added.py`): the winners of the yearly 音質派 vote from 2018 to 2025 that were missing, ダンソン, 修造口上 and others from the 音質派 site.
- The popular existing MIXes were checked against the written versions of 音質派, the other laid-out ones line by line against all 571 posts. ヨルバ, 裏ヨルバ and ヨルバ語3連 had wrong places and lengths.
- `mixdex/research/rhythms.md` has the method, scores, recordings and what was looked for without success.
- Data: `hits.py` (measured first), `variants.py`, `derived.py` and `added.py` (laid out), `recorded.py` (laid-out rhythms confirmed or corrected by a recording). `from_app.py` writes `rhythm.json`, `added.py` writes `addedText.ts`.
- MIX view: words on their beats, one dot per hit, 4-beat count-in, tap a line to repeat it, voice, crowd clap, YouTube example on the same clock. Links keep `speed`, `line` and `ext=1`. Rows get shorter when a word does not fit on a phone (`rowBeats`), and the last word of a row moves left before it leaves the page.
- Memory Fade: a MIX without a status opens in full, and its main button hides the words.

## This round: easier to learn, and clearer words (2026-12-28, not published)

Request: repair the words that speech recognition does not understand with better source audio (reading, accent, split), keep ずんだもん, say how many are left. Make a MIX easy to learn on a phone: open, slow, loop one line, then the whole. The called line is the biggest thing on the screen. Clear out piled-up buttons. Show pictures before and after and a clip with sound. No push before the owner's yes.

| Decision | Problem or source | Expected benefit |
|---|---|---|
| `CallStage`: the called line up to 68px, its beats, the next line, a count-in | The called word was 13 to 26px and the title 20px | One place to look at while calling |
| `LearnDock` under the thumb: 1行ずつ / 通し, speed, play | 19 to 23 controls came before the first line, which started at 383 to 551px | Slow, one line, whole MIX without scrolling |
| Tapping a line plays it at once and repeats it | It took a tap on the line and a second one on play | One step |
| Script, sound, notes and sources in two folds at the end | Needed once, not while calling | 6 to 7 controls on the first screen, no function lost |
| 練習する next to Close | It was the largest button in the way | Practice still starts from the MIX |
| Lower stage and one-row dock under 480px height (`short`) | On a phone held sideways the play button was cut off | Line, list and play all visible |

UIZZE, free search on 2026-12-28 for lyrics, karaoke and listen-and-repeat: only icons and marketing pages came back, so the earlier reference (one phrase, docked actions) stays the basis.

State: published on 2026-12-29 with the owner's yes. Voices: the 105 files of 35 MIXes replaced, `VOICE_VERSION` 7, 4 words left (see `rhythms.md`).

- Every line of every rhythm on the stage: 1,215 of 1,215 fit at 360x640 and 844x390, in both scripts. No words collide in the list at 360 and 390px. 149 of 149 play. Unit tests 11 of 11, types and build clean.
- Sweeps that change the link must wait 55 ms per step: Chrome drops more than 200 changes in 10 seconds without a word.
- Independent review: round 1 found 4 defects, round 2 found 8 (none high, 3 older than this change). All 12 were confirmed and fixed. The fixes of round 2 were replayed by the author, not by a third reviewer.
- Safari's engine (Playwright WebKit) runs the app before the stylesheet is applied and never fires `loadingdone`, so text was measured at 10px and came out far too big. The font names are in `rhythmLabels.ts` now, and a text is measured only once its font is there. Check every change of the stage in WebKit too.
- Not tested: a physical phone, a real screen reader. Nobody has judged the voices by ear.

## Rules

- Rhythm data comes only from `mixdex/research/scripts`. No guesses: a rhythm needs a clear recording or a page that writes the MIX line by line (`written`). Everything else shows words only. Lines start on the bar.
- Voice: VOICEVOX:ずんだもん, chosen by the owner. Do not swap the character. The shouting voice was tried and closed.
- No other people's audio or video in this public repository. Voices in `mixdex/voices/` need the credit shown under each rhythm.
- After new voice files, raise `VOICE_VERSION` in `mixdex/app/src/data/rhythm.ts`. `mixdex/voices/` is served as is.

## Verification

- Every measured rhythm scored z 2.4 or more in a recording whose captions or title name the MIX.
- Voices: 447 of 447 files have the length of their rhythm, no word starts more than 5 ms off its beat, and the sound on the beat is the loud one in 94 % of the pairs. Speech recognition heard every different word (`listen.py`): 4 words stay unclear at every speed.
- Production build: types clean, unit tests 11 of 11. 149 of 149 rhythms open at 390px and no word runs into the next one or off the page. All 149 play in the page.

## Open

- 51 MIXes follow a written version without a clear recording. The closest to proof are 混沌（折り返し）, 三角関数, 世界平和 and ゴージャス (see "Looked for, not clear enough").
- No recording calls the endings of ホグワーツ and ラスカル. Their rhythm is laid out and marked.
- Beat 1 is open for トーマス, ドイツ3連 and ミョーホンドライバー広場.
- Vote winners left out: 小池百合子口上, 名古屋式アイアイ, お会計.
- Nobody has checked the voices by ear. Not tested on a physical phone or in Safari.
- With the ending switched on, the line under a rhythm counts the bars of the ending as 本体.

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
