# Measured rhythms

Last measured on 2026-12-26. **24 MIXes have a rhythm**, ミョーホントゥスケ広場 also with its start. Of the 23 on the opening page of MIXDEX, 20 have one; アンコール, ヨルバ語mix and フィーバーコール do not. MIXDEX plays a rhythm only for the measured ones.

## Method

1. Audio of public videos was analysed on Colab. No recording is in this repository.
2. Voices and drums are split with htdemucs (`prep.py`). [Beat This!](https://github.com/CPJKU/beat_this) (three checkpoints) tracks beats, and one steady tempo is fitted, because these songs run to a click.
3. An MMS speech model gives the probability of every letter every 20 ms. Together with loudness this becomes evidence for each twelfth of a beat (`align.py`).
4. `spot.py` finds where a MIX is called inside a long video. `learn.py` learns the hits from a rough reading and tests every video with a rhythm learned from the other videos only (blind).
5. `average.py` adds up all videos of a MIX. Every video counts the same, so one odd crowd is outvoted. A word moves only when most videos prefer it.
6. `blocks.py` moves whole phrases by half a beat to two beats. The average only tries small moves, so a phrase that was a whole beat late passed there (アッチェレ).
7. `downbeat.py` checks beat 1 without the words: it compares the first beat of a MIX with the bar of the music, from the beat tracker and from where the chords change.
8. `tempo.py` tries every recording at other tempos. A tempo that is 4 % off moves the end of a 16 beat call by more than half a beat. This is how トーマス went wrong at first.
9. `hits.py` holds the published places. `publish.py` tests them in every video and writes the data, `app_data.py` puts them into the app.
10. `from_app.py` makes `rhythms.json` and `takes.json` for Colab from the published data. Start from it: the older `r.json` and `check.json` were only in a temp folder and are gone. The windows and margins in `check.json` have to be set again before `publish.py`, `learn.py` or `average.py` can run.
11. `picture.py` draws the voices against the beats with the letters heard. Starts and endings were read this way: a score picks the best place even when nobody calls the words.
12. `clear.py` finds words that are noise instead of a voice. `on_beat.py` cannot hear that. The tidied `clear.py` and `picture.py` have not run on Colab yet; the versions used for the measurements did the same.

A hit is what people shout as one sound: ん, a lengthened vowel, small っ and the い of タイ or ファイ belong to the sound before (`spoken.py`).

**z** says how far the rhythm stands out from every other position in the same recording. A recording counts from 2.4.

## Results

| MIX | id | Beats | Recordings | Best z | BPM heard |
|---|---|---|---|---|---|
| スタンダードMIX | `standard` | 16 | 5 | 4.9 | 166 to 190 |
| 日本語MIX | `japanese` | 16 | 6 | 6.2 | 166 to 195 |
| 混沌MIX（ワールドカオス） | `world-chaos` | 32 | 8 | 5.9 | 139 to 195 |
| 可変3連MIX | `kahen-3ren` | 64 | 10 | 8.1 | 168 to 195 |
| 銀河口上 | `ginga` | 48 | 4 | 7.3 | 186 to 194 |
| ミョーホントゥスケ広場 | `myohon-square` | 16 | 6 | 6.0 | 128 to 180 |
| ガチ恋口上 | `gachikoi` | 64 | 6 | 13.4 | 155 to 200 |
| パンMIX（短縮） | `pan-short` | 32 | 5 | 11.5 | 168 to 186 |
| アイ日可変 | `ainu-nichi` | 32 | 4 | 5.9 | 166 to 193 |
| 園長 | `enchou` | 16 | 2 | 5.8 | 162 to 190 |
| 田んぼの様子 | `tanbo` | 48 | 3 | 8.2 | 139 to 190 |
| タタタタタイガー3連 | `tata-3` | 96 | 2 | 8.7 | 190 to 192 |
| ビスマルク口上 | `bismarck` | 48 | 7 | 8.5 | 170 to 185 |
| トーマスmix | `thomas` | 16 | 2 | 8.9 | 170 to 176 |
| ホグワーツ | `hogwarts` | 64 | 3 | 9.7 | 180 to 205 |
| アイヌ語MIX（ゼンキョウ） | `ainu-zenkyou` | 20 | 2 | 4.7 | 181 to 190 |
| パン | `pan` | 64 | 3 | 10.7 | 161 to 201 |
| ラスカルmix | `rascal` | 64 | 2 | 11.1 | 194 to 194 |
| スペイン（1連で終わるやつ） | `spanish-1` | 16 | 1 | 6.0 | 160 to 160 |
| ドイツ | `german` | 16 | 1 | 5.5 | 161 to 161 |
| アッチェレ終幕ジャパ可変 | `accele` | 64 | 5 | 14.2 | 160 to 187 |
| チキパMIX（3連） | `chikipa-3ren` | 48 | 2 | 10.0 | 144 to 176 |
| チキパ | `chikipa` | 56 | 2 | 10.0 | 144 to 176 |
| いつ行くの？ | `itsuikuno` | 48 | 1 | 5.8 | 190 to 190 |

Only one recording: スペイン（1連で終わるやつ）、ドイツ、いつ行くの？.

- **日本語MIX:** in most recordings the loud syllable is the second one, at three quarters of the beat (トラ 1 and 1.75, ヒ 3.75, ジンゾー 5 and 5.75).
- **006 ミョーホントゥスケ広場:** ケ is on the half beat after トゥス, and the second ジャー comes at three quarters.
- **チキパ:** the recordings have 栄養 four times. The form with eight repeats the same spacing, and MIXDEX says so.
- **アッチェレ:** this is the 16 bar form, with a clap on beat 44, before the last 海女. Some recordings slow the end down and take longer.
- **Beat 1:** in 23 of 24 MIXes our first beat is the first beat of the bar of the music. トーマス is open: its clearest recording agrees, the weaker one does not.
- **ビスマルク:** every line starts on beat 1, read from eight recordings. The first version followed one clip whose beat was read half a beat off.
- The list has not been checked by ear as a whole.

## Starts (発動)

A start fills the two bars before beat 0. Two guides describe it that way ([onshitsuha](https://xn--nzwp98desh.com/post/2019/01/06/1741/), [choconono](https://choconono.com/call-practice-standard-mix/)); neither gives the beats, so they were measured.

| MIX | Claps | Words | Heard in |
|---|---|---|---|
| スタンダード, 日本語, アイヌ（ゼンキョウ） | -8, -7, -6.5, -6, -5 | しゃー -4, 行くぞー -2 -1.5 -1 | words in 12 of 13 recordings, and a lesson ([N3EyVAfMQyg](https://www.youtube.com/watch?v=N3EyVAfMQyg&t=47s)) that also calls the claps |
| トーマス | | あー -8, 出発進行 -4 -3.5 -3 -2.5 | TygxRdOWW1g |
| スペイン | | あー -8, バーモス -4 -2 | B1-MEZRhYkQ |
| ドイツ | | あー -8, ゲーエンヴィアー -4 -3 -2 -1 | B1-MEZRhYkQ |
| ミョーホントゥスケ広場（発動付き） | | はい -3, せーの -2 -1 | clear in 4 of 6 recordings |

- The claps are the best of all 210 patterns of 3 to 6 half beats in the clearest live (j66CSWSYIF8) and among the best 21 in all five recordings of スタンダード. They are less clear in 日本語 and アイヌ, where the same pattern is taken from the guides.
- あー、よっしゃ行くぞー is the older form of the 48 groups. No recording here has it.

## Endings (延長)

An ending fills two bars after the MIX. It is only given a rhythm where a recording calls it.

| MIX | Words | Heard in |
|---|---|---|
| スタンダード | ファイボ 16 16.75, ワイパー 18 19.25 | N3EyVAfMQyg |
| 日本語 | 飛 16 16.75, 除去 18 19.5 | N3EyVAfMQyg |
| アイ日可変 | 飛 32 32.75, 除去 34 35.5 | j66CSWSYIF8, v_O_Ep9wSxI |
| 混沌 | 黒雲 32 32.5, 無常 34 34.5, 世界混沌 35.5 36 37 38 | eCE5f3icLF0 |
| ガチ恋口上 | あ 64, い 65, し 66, て 67, るー 68 | bR86NaxoRa0, jc-BOmYtvSs, pqQO3hX7TFg, 5Qozd7q4Rfw |
| スペイン | ボラーレ 15 15.5 16, リンピラ 17 18 18.25, パラブリサス 18.75 to 20.75 | B1-MEZRhYkQ |
| ドイツ | フィリーゲン 15.5 16 16.5, カールハインツシュナイダー 17.5 to 21.25 | B1-MEZRhYkQ |

- In the lesson スタンダード and 日本語 are called once at normal and once at double speed before the ending. MIXDEX puts the ending straight after the normal one.
- When 園長 follows スタンダード, ファイボ ワイパー falls on 17 and 19 instead (FPCw7jpBtcw). That is the rhythm of 園長.
- Not found in any recording: the endings of ホグワーツ, チキパ and ラスカル.

## Voices

`voices.py` makes the calls with VOICEVOX:ずんだもん. A word is said whole at the pace the model gives it, at most a quarter slower (half at full speed), and starts within 5 ms of its beat (`on_beat.py`). Words without a gap are said in one breath. At slow speeds the pauses grow, not the words. Cutting words at every hit, drawing vowels out or stretching the finished sound were all measured as less natural (UTMOS22). The speaking voice has no pitch on a held あー or a single あ, い or ひ: 90 % of an あー was noise. The singing voice of ずんだもん says those, on the note that stayed cleanest at every length. The voice is dry: copies and room sound are heard as an echo.

## Not measured

| MIX | id | Reason |
|---|---|---|
| アンコール | `encore` | Two recordings of encore calls were checked. The call could not be read in either. |
| ヨルバ語mix | `yoruba` | One live recording has it in reverse order, but the call cannot be read there. |
| フィーバーコール | `chape-tora` | No recording found. It belongs to one song. |
| イタリア | `italian` | Two recordings of the same song, best z 2.3. Taken out again. |
| アイヌ語MIX（10小節・本家） | `ainu` | Too weak in the only recordings (z 2.0). |
| 童謡 | `douyou` | Not looked for again. |
| 絶対領域なやつ | `zettai` | Not looked for again. |
| 三角関数 | `sankaku` | Not looked for again. |
| ヒンディー（ヒンドゥー）アッチェレ | `hindi-accele` | Not looked for again. |

## Recordings used

| MIX | Video | Kind | z | First beat at |
|---|---|---|---|---|
| `standard` | [tyA4L0YHc98](https://www.youtube.com/watch?v=tyA4L0YHc98&t=28s) | live | 4.9 | 29.0 s |
| `standard` | [FPCw7jpBtcw](https://www.youtube.com/watch?v=FPCw7jpBtcw&t=15s) | live | 4.5 | 16.0 s |
| `standard` | [j66CSWSYIF8](https://www.youtube.com/watch?v=j66CSWSYIF8&t=12s) | live | 3.8 | 12.2 s |
| `standard` | [evOIsHHUljc](https://www.youtube.com/watch?v=evOIsHHUljc&t=14s) | live | 2.8 | 14.2 s |
| `standard` | [di-g32NcOJM](https://www.youtube.com/watch?v=di-g32NcOJM&t=18s) | live | 2.5 | 18.5 s |
| `japanese` | [FPCw7jpBtcw](https://www.youtube.com/watch?v=FPCw7jpBtcw&t=82s) | live | 6.2 | 82.9 s |
| `japanese` | [tyA4L0YHc98](https://www.youtube.com/watch?v=tyA4L0YHc98&t=94s) | live | 4.8 | 94.8 s |
| `japanese` | [v_O_Ep9wSxI](https://www.youtube.com/watch?v=v_O_Ep9wSxI&t=92s) | live | 3.8 | 92.0 s |
| `japanese` | [pqQO3hX7TFg](https://www.youtube.com/watch?v=pqQO3hX7TFg&t=83s) | live | 3.6 | 83.3 s |
| `japanese` | [di-g32NcOJM](https://www.youtube.com/watch?v=di-g32NcOJM&t=94s) | live | 3.3 | 94.5 s |
| `japanese` | [nP-NN2V0TB0](https://www.youtube.com/watch?v=nP-NN2V0TB0&t=91s) | guide | 3.2 | 91.5 s |
| `world-chaos` | [zokUOLsd6Fc](https://www.youtube.com/watch?v=zokUOLsd6Fc&t=10s) | live | 5.9 | 10.2 s |
| `world-chaos` | [di-g32NcOJM](https://www.youtube.com/watch?v=di-g32NcOJM&t=175s) | live | 4.4 | 175.8 s |
| `world-chaos` | [eCE5f3icLF0](https://www.youtube.com/watch?v=eCE5f3icLF0&t=4s) | guide | 4.2 | 4.6 s |
| `world-chaos` | [nP-NN2V0TB0](https://www.youtube.com/watch?v=nP-NN2V0TB0&t=188s) | guide | 3.8 | 188.7 s |
| `world-chaos` | [3466TtRsovo](https://www.youtube.com/watch?v=3466TtRsovo&t=176s) | live | 3.6 | 176.3 s |
| `world-chaos` | [hpF-VIZrPuI](https://www.youtube.com/watch?v=hpF-VIZrPuI&t=11s) | live | 3.6 | 11.2 s |
| `world-chaos` | [tyA4L0YHc98](https://www.youtube.com/watch?v=tyA4L0YHc98&t=176s) | live | 3.2 | 176.0 s |
| `world-chaos` | [Pt6_WRiskmo](https://www.youtube.com/watch?v=Pt6_WRiskmo&t=17s) | live | 2.7 | 18.0 s |
| `kahen-3ren` | [L26vSXbY3kM](https://www.youtube.com/watch?v=L26vSXbY3kM&t=1s) | live | 8.1 | 1.1 s |
| `kahen-3ren` | [4sctrGKkbeY](https://www.youtube.com/watch?v=4sctrGKkbeY&t=10s) | live | 7.4 | 10.6 s |
| `kahen-3ren` | [kuZ-r4_SPRU](https://www.youtube.com/watch?v=kuZ-r4_SPRU&t=8s) | live | 6.9 | 8.6 s |
| `kahen-3ren` | [y6EpyVQQZ7I](https://www.youtube.com/watch?v=y6EpyVQQZ7I&t=8s) | live | 6.8 | 8.6 s |
| `kahen-3ren` | [DMp2QIHGHL8](https://www.youtube.com/watch?v=DMp2QIHGHL8&t=153s) | live | 6.4 | 153.7 s |
| `kahen-3ren` | [xZt4BZDudY8](https://www.youtube.com/watch?v=xZt4BZDudY8&t=154s) | live | 6.2 | 154.2 s |
| `kahen-3ren` | [nP-NN2V0TB0](https://www.youtube.com/watch?v=nP-NN2V0TB0&t=148s) | guide | 5.6 | 148.2 s |
| `kahen-3ren` | [yI2m6qdlgwg](https://www.youtube.com/watch?v=yI2m6qdlgwg&t=77s) | live | 5.3 | 77.4 s |
| `kahen-3ren` | [cHLwmTfnH14](https://www.youtube.com/watch?v=cHLwmTfnH14&t=155s) | live | 5.2 | 155.5 s |
| `kahen-3ren` | [trhNbUUXyBg](https://www.youtube.com/watch?v=trhNbUUXyBg&t=8s) | live | 2.7 | 8.5 s |
| `ginga` | [tyA4L0YHc98](https://www.youtube.com/watch?v=tyA4L0YHc98&t=223s) | live | 7.3 | 223.8 s |
| `ginga` | [di-g32NcOJM](https://www.youtube.com/watch?v=di-g32NcOJM&t=223s) | live | 5.0 | 223.5 s |
| `ginga` | [3466TtRsovo](https://www.youtube.com/watch?v=3466TtRsovo&t=224s) | live | 5.0 | 224.0 s |
| `ginga` | [4-lkEXQgVc8](https://www.youtube.com/watch?v=4-lkEXQgVc8&t=228s) | live | 3.3 | 228.8 s |
| `myohon-square` | [fbi8ZPtIVYc](https://www.youtube.com/watch?v=fbi8ZPtIVYc&t=4s) | live | 6.0 | 4.7 s |
| `myohon-square` | [pqQO3hX7TFg](https://www.youtube.com/watch?v=pqQO3hX7TFg&t=6s) | live | 4.2 | 6.0 s |
| `myohon-square` | [xZt4BZDudY8](https://www.youtube.com/watch?v=xZt4BZDudY8&t=6s) | live | 3.1 | 6.5 s |
| `myohon-square` | [DMp2QIHGHL8](https://www.youtube.com/watch?v=DMp2QIHGHL8&t=6s) | live | 2.8 | 6.0 s |
| `myohon-square` | [cTJ0rVV0xNA](https://www.youtube.com/watch?v=cTJ0rVV0xNA&t=10s) | live | 2.8 | 10.7 s |
| `myohon-square` | [SEwJxUxnfaY](https://www.youtube.com/watch?v=SEwJxUxnfaY&t=7s) | live | 2.7 | 7.0 s |
| `gachikoi` | [jc-BOmYtvSs](https://www.youtube.com/watch?v=jc-BOmYtvSs&t=3s) | live | 13.4 | 3.9 s |
| `gachikoi` | [bR86NaxoRa0](https://www.youtube.com/watch?v=bR86NaxoRa0&t=7s) | live | 11.8 | 7.8 s |
| `gachikoi` | [pqQO3hX7TFg](https://www.youtube.com/watch?v=pqQO3hX7TFg&t=227s) | live | 7.7 | 227.3 s |
| `gachikoi` | [5Qozd7q4Rfw](https://www.youtube.com/watch?v=5Qozd7q4Rfw&t=2s) | live | 6.1 | 2.8 s |
| `gachikoi` | [evubgZLniiU](https://www.youtube.com/watch?v=evubgZLniiU&t=8s) | live | 4.4 | 8.3 s |
| `gachikoi` | [yI2m6qdlgwg](https://www.youtube.com/watch?v=yI2m6qdlgwg&t=126s) | live | 2.8 | 126.8 s |
| `pan-short` | [EavxmjrfDAI](https://www.youtube.com/watch?v=EavxmjrfDAI&t=10s) | live | 11.5 | 10.9 s |
| `pan-short` | [SrJNVdnWDUM](https://www.youtube.com/watch?v=SrJNVdnWDUM&t=1s) | live | 8.2 | 1.6 s |
| `pan-short` | [tyA4L0YHc98](https://www.youtube.com/watch?v=tyA4L0YHc98&t=155s) | live | 5.5 | 155.4 s |
| `pan-short` | [di-g32NcOJM](https://www.youtube.com/watch?v=di-g32NcOJM&t=155s) | live | 5.0 | 155.2 s |
| `pan-short` | [3466TtRsovo](https://www.youtube.com/watch?v=3466TtRsovo&t=155s) | live | 4.6 | 155.7 s |
| `ainu-nichi` | [j66CSWSYIF8](https://www.youtube.com/watch?v=j66CSWSYIF8&t=159s) | live | 5.9 | 159.6 s |
| `ainu-nichi` | [wLscTeP9KiY](https://www.youtube.com/watch?v=wLscTeP9KiY&t=101s) | guide | 5.7 | 101.2 s |
| `ainu-nichi` | [v_O_Ep9wSxI](https://www.youtube.com/watch?v=v_O_Ep9wSxI&t=161s) | live | 5.0 | 161.4 s |
| `ainu-nichi` | [CCn8H85s_uk](https://www.youtube.com/watch?v=CCn8H85s_uk&t=4s) | live | 2.8 | 4.9 s |
| `enchou` | [B1-MEZRhYkQ](https://www.youtube.com/watch?v=B1-MEZRhYkQ&t=283s) | guide | 5.8 | 283.1 s |
| `enchou` | [FPCw7jpBtcw](https://www.youtube.com/watch?v=FPCw7jpBtcw&t=21s) | live | 4.5 | 21.1 s |
| `tanbo` | [evOIsHHUljc](https://www.youtube.com/watch?v=evOIsHHUljc&t=177s) | live | 8.2 | 177.9 s |
| `tanbo` | [fH5nBzAzsKg](https://www.youtube.com/watch?v=fH5nBzAzsKg&t=7s) | live | 5.7 | 7.9 s |
| `tanbo` | [FPCw7jpBtcw](https://www.youtube.com/watch?v=FPCw7jpBtcw&t=208s) | live | 5.4 | 208.0 s |
| `tata-3` | [uyXOZQvJIqg](https://www.youtube.com/watch?v=uyXOZQvJIqg&t=2s) | guide | 8.7 | 2.5 s |
| `tata-3` | [Iio81ZgH3j4](https://www.youtube.com/watch?v=Iio81ZgH3j4&t=5s) | live | 2.9 | 5.0 s |
| `bismarck` | [P-Sb8IEYlZc](https://www.youtube.com/watch?v=P-Sb8IEYlZc&t=256s) | guide | 8.5 | 256.6 s |
| `bismarck` | [4klVp9MM4tE](https://www.youtube.com/watch?v=4klVp9MM4tE&t=108s) | live | 5.4 | 108.5 s |
| `bismarck` | [EJbvfkSgOXo](https://www.youtube.com/watch?v=EJbvfkSgOXo&t=5s) | live | 4.7 | 5.2 s |
| `bismarck` | [zrEbqXzc1eo](https://www.youtube.com/watch?v=zrEbqXzc1eo&t=1089s) | live | 4.4 | 1090.0 s |
| `bismarck` | [9danqTda6hU](https://www.youtube.com/watch?v=9danqTda6hU&t=87s) | live | 3.4 | 87.1 s |
| `bismarck` | [e4UNlMrQRys](https://www.youtube.com/watch?v=e4UNlMrQRys&t=42s) | live | 3.0 | 42.5 s |
| `bismarck` | [2Ytyo9lrH-8](https://www.youtube.com/watch?v=2Ytyo9lrH-8&t=7s) | live | 2.9 | 7.6 s |
| `thomas` | [TygxRdOWW1g](https://www.youtube.com/watch?v=TygxRdOWW1g&t=9s) | live | 8.9 | 9.2 s |
| `thomas` | [9W_E2N000HQ](https://www.youtube.com/watch?v=9W_E2N000HQ&t=5s) | live | 2.5 | 5.9 s |
| `hogwarts` | [A4cHljV-VZA](https://www.youtube.com/watch?v=A4cHljV-VZA&t=10s) | live | 9.7 | 10.4 s |
| `hogwarts` | [oHu7gIcCKMs](https://www.youtube.com/watch?v=oHu7gIcCKMs&t=9s) | live | 4.2 | 9.4 s |
| `hogwarts` | [pqQO3hX7TFg](https://www.youtube.com/watch?v=pqQO3hX7TFg&t=152s) | live | 4.0 | 152.7 s |
| `ainu-zenkyou` | [FPCw7jpBtcw](https://www.youtube.com/watch?v=FPCw7jpBtcw&t=142s) | live | 4.7 | 142.3 s |
| `ainu-zenkyou` | [yI2m6qdlgwg](https://www.youtube.com/watch?v=yI2m6qdlgwg&t=34s) | guide | 3.3 | 34.7 s |
| `pan` | [EavxmjrfDAI](https://www.youtube.com/watch?v=EavxmjrfDAI&t=10s) | live | 10.7 | 10.9 s |
| `pan` | [B1-MEZRhYkQ](https://www.youtube.com/watch?v=B1-MEZRhYkQ&t=29s) | guide | 8.2 | 29.8 s |
| `pan` | [KoZaFXFJRUA](https://www.youtube.com/watch?v=KoZaFXFJRUA&t=0s) | live | 4.1 | 0.7 s |
| `rascal` | [JiWDdgWfpko](https://www.youtube.com/watch?v=JiWDdgWfpko&t=74s) | guide | 11.1 | 74.7 s |
| `rascal` | [ndYzXTtk_90](https://www.youtube.com/watch?v=ndYzXTtk_90&t=165s) | guide | 8.9 | 165.9 s |
| `spanish-1` | [B1-MEZRhYkQ](https://www.youtube.com/watch?v=B1-MEZRhYkQ&t=187s) | guide | 6.0 | 187.9 s |
| `german` | [B1-MEZRhYkQ](https://www.youtube.com/watch?v=B1-MEZRhYkQ&t=217s) | guide | 5.5 | 217.8 s |
| `accele` | [B1-MEZRhYkQ](https://www.youtube.com/watch?v=B1-MEZRhYkQ&t=311s) | guide | 14.2 | 311.4 s |
| `accele` | [ENUH5uFzOfk](https://www.youtube.com/watch?v=ENUH5uFzOfk&t=24s) | live | 8.4 | 24.7 s |
| `accele` | [-K5ushPZ9-s](https://www.youtube.com/watch?v=-K5ushPZ9-s&t=7s) | live | 4.9 | 7.5 s |
| `accele` | [wLscTeP9KiY](https://www.youtube.com/watch?v=wLscTeP9KiY&t=406s) | guide | 4.4 | 406.7 s |
| `accele` | [v_O_Ep9wSxI](https://www.youtube.com/watch?v=v_O_Ep9wSxI&t=213s) | live | 4.4 | 213.4 s |
| `chikipa-3ren` | [JHl9intrNH4](https://www.youtube.com/watch?v=JHl9intrNH4&t=5s) | live | 10.0 | 5.4 s |
| `chikipa-3ren` | [XT3luu7KXCI](https://www.youtube.com/watch?v=XT3luu7KXCI&t=8s) | live | 6.9 | 8.9 s |
| `chikipa` | [JHl9intrNH4](https://www.youtube.com/watch?v=JHl9intrNH4&t=5s) | live | 10.0 | 5.4 s |
| `chikipa` | [XT3luu7KXCI](https://www.youtube.com/watch?v=XT3luu7KXCI&t=8s) | live | 6.9 | 8.9 s |
| `itsuikuno` | [FPCw7jpBtcw](https://www.youtube.com/watch?v=FPCw7jpBtcw&t=67s) | live | 5.8 | 67.8 s |
