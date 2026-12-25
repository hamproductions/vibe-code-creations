# MIXDEX measured rhythm

## Request

1. Measure the real rhythm of the most-called 30% of MIXes from recordings, prove it, and make it learnable in the MIX view, with video examples.
2. Let VOICEVOX voices call the MIXes. Snap to the beat, and include the starter call (始動).
3. Publish when finished and checked. No unmeasured rhythm may be shown as measured.

## Result

- 24 MIXes have a measured rhythm: `mixdex/research/rhythms.md` has method, scores and recordings. On the opening page 20 of 23 have one.
- Hits are the average over all videos of a MIX. The published places are in `mixdex/research/scripts/hits.py`.
- MIX view: words on their beats, one dot per hit, 4-beat count-in, 50, 75 and 100% speed, tap a line to repeat it, VOICEVOX voice, crowd clap, YouTube example on the same clock. Links keep `speed` and `line`.
- Start (発動) and ending (延長): two bars before and two bars after the MIX, measured like the rest and listed in `hits.py` (`STARTS`, `ENDINGS`). 7 MIXes have a start on the beat, 7 a measured ending. The MIX view has a 延長あり switch, and links keep it as `ext=1`. The 10-bar versions play the same MIX with its ending. Voice files always hold the ending; the player stops before it when the switch is off.
- Voice: VOICEVOX:ずんだもん, chosen by the owner. Do not swap the character. Words are said whole at a natural pace and start on their beat; words without a gap between them are one breath. At 50 and 75% the pauses grow, not the words, so late dots of a long word have no sound. One dry voice, no copies, no room sound. Held あー and single あ, い, ひ come from the singing voice of ずんだもん, because its speaking voice turns them into noise.

## Rules

- Rhythm data comes only from `mixdex/research/scripts`. Never fill a missing MIX by guessing; it shows 「リズムは未計測です」.
- No other people's audio or video in this public repository. Voices in `mixdex/voices/` are VOICEVOX and need the credit shown under each rhythm.
- After new voice files, raise `VOICE_VERSION` in `mixdex/app/src/data/rhythm.ts`.
- `mixdex/voices/` is served as is. The build does not touch it.

## Verification

- Every rhythm scored against every recording, and the tempo of every recording checked (`tempo.py`). Whole phrases tested for being off by up to two beats (`blocks.py`).
- Beat 1 compared with the bar of the music in 64 recordings (`downbeat.py`): 23 of 24 agree. トーマス is open, its two recordings disagree.
- Voices: every word starts within 5 ms of its beat in all 75 files (`on_beat.py`). Run it, and `verify_voices.py` and `clear.py` on the sound, after every change of `voices.py`. Loudness of every hit, because the model swallows a vowel at the start of a word.
- Production build: types clean, unit tests 11 of 11. Every MIX played in the page at 390px with the ending off and on: 36 of 36, no errors. Not tested on a physical phone or in Safari.
- The one independent review was of the first 15 patterns. It has not seen the later ones.

## Open

- アンコール, ヨルバ語mix and フィーバーコール: no readable recording found on YouTube.
- One recording only: スペイン, ドイツ, いつ行くの？.
- No recording calls the endings of ホグワーツ, チキパ and ラスカル; MIXDEX shows their words and says the rhythm is not measured.
- トーマス: a clearer recording is needed to settle beat 1.
- Nobody has checked the new starts, endings and held あー by ear.

## Next

- Nothing is in progress. Work goes on when a recording turns up for one of the points above: add it to the recordings, run `from_app.py`, `prep.py` and `picture.py`, put the places into `hits.py`, render, check, raise `VOICE_VERSION`, build on Colab.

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
