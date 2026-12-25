# Measured rhythms

Measured on 2026-12-25 for the 27 most-called MIXes in [ranking.md](ranking.md). **12 are measured, 15 are not.** MIXDEX plays a rhythm only for the measured ones.

## Method

1. Audio of public videos was analysed on Colab. No recording is in this repository.
2. Voices and drums are split with htdemucs. [Beat This!](https://github.com/CPJKU/beat_this) (three checkpoints) tracks beats, and one steady tempo is fitted, because these songs run to a click.
3. An MMS speech model gives the probability of every letter every 20 ms. Together with loudness this becomes evidence for each twelfth of a beat (`align.py`).
4. A reading taken from the beat sheets (`readings.py`) is tested on every recording. Words move only where the sound insists, and all recordings are added up (`verify.py`).
5. Hand corrections, most of them from an independent reviewer who saw only pictures and numbers, are listed in `readings.py`. Every corrected pattern was tested again (`final.py`). The reviewer did not see the corrected versions.

Free word alignment without a beat grid was tried first and failed on crowd noise.

**z** says how far the pattern stands out from every other position in the same recording. **Blind** is the same test with a pattern learned without that recording. It was run before the hand corrections.

## Results

| MIX | id | Bars | Recordings | Best z | Best blind z | BPM heard |
|---|---|---|---|---|---|---|
| 混沌MIX（ワールドカオス） | `world-chaos` | 8 | 2 | 4.41 | 3.27 | 160 to 186 |
| 可変3連MIX | `kahen-3ren` | 16 | 3 | 7.58 | 6.77 | 169 to 195 |
| 銀河口上 | `ginga` | 12 | 1 | 7.24 | one recording only | 186 to 186 |
| ミョーホントゥスケ広場 | `myohon-square` | 4 | 2 | 4.41 | 4.25 | 169 to 180 |
| ガチ恋口上 | `gachikoi` | 16 | 2 | 6.37 | 3.68 | 180 to 200 |
| パンMIX（短縮） | `pan-short` | 8 | 1 | 5.26 | one recording only | 186 to 186 |
| スタンダードMIX | `standard` | 4 | 3 | 4.72 | 4.75 | 176 to 190 |
| アイ日可変 | `ainu-nichi` | 8 | 1 | 4.93 | 3.56 | 166 to 166 |
| 日本語MIX | `japanese` | 4 | 3 | 6.22 | 4.21 | 166 to 190 |
| 園長 | `enchou` | 4 | 1 | 4.64 | 3.9 | 190 to 190 |
| イタリア | `italian` | 5 | 2 | 3.09 | 2.73 | 169 to 169 |
| 田んぼの様子 | `tanbo` | 12 | 2 | 8.7 | 8.1 | 176 to 190 |

The weakest of the twelve are イタリア (z 3.1) and 園長 (one recording passed). In 混沌 the reviewer rejected the first four ワ on the how-to video. They were accepted because the live recording shows a clear burst for each.

Bars count the MIX itself. The lead-in of スタンダード and 日本語 comes before it, which is why MIXDEX lists them as 8 bars.

The starter call しゃー行くぞー was the same in all seven recordings of スタンダード, 日本語 and アイヌ that were checked: しゃー four beats before the first bar, い at -1.75, く at -1.5, ぞー at -1. What is shouted before it could not be made out.

## Not measured

| MIX | id | Reason |
|---|---|---|
| ビスマルク口上 | `bismarck` | No usable recording. YouTube refused most downloads that day. |
| アッチェレ終幕ジャパ可変 | `accele` | The first half matches the 18-bar form well (z 9.7), but the beat grid drifts in the second half and only one recording has it. Rejected in review. |
| ホグワーツ | `hogwarts` | One recording, and the match fell when misplaced words were corrected. |
| アイヌ語MIX（ゼンキョウ） | `ainu-zenkyou` | Singing covers the calls in the only clear recording. Rejected in review. |
| タタタタタイガー3連 | `tata-3` | No usable recording. YouTube refused most downloads that day. |
| トーマスmix | `thomas` | No usable recording. YouTube refused most downloads that day. |
| スペイン（1連で終わるやつ） | `spanish-1` | No usable recording. YouTube refused most downloads that day. |
| チキパ | `chikipa` | Heard in one compilation only, too unclear to read. |
| 童謡 | `douyou` | No usable recording. YouTube refused most downloads that day. |
| ラスカルmix | `rascal` | No usable recording. YouTube refused most downloads that day. |
| アンコール | `encore` | No usable recording. YouTube refused most downloads that day. |
| ヨルバ語mix | `yoruba` | No usable recording. YouTube refused most downloads that day. |
| 絶対領域なやつ | `zettai` | No usable recording. YouTube refused most downloads that day. |
| 三角関数 | `sankaku` | No usable recording. YouTube refused most downloads that day. |
| ヒンディー（ヒンドゥー）アッチェレ | `hindi-accele` | No usable recording. YouTube refused most downloads that day. |

## Recordings used

| MIX | Video | Kind | z | Bar 1 at |
|---|---|---|---|---|
| `world-chaos` | [eCE5f3icLF0](https://www.youtube.com/watch?v=eCE5f3icLF0&t=4s) | guide | 4.41 | 4.642 s |
| `world-chaos` | [tyA4L0YHc98](https://www.youtube.com/watch?v=tyA4L0YHc98&t=176s) | live | 3.33 | 176.041 s |
| `kahen-3ren` | [DMp2QIHGHL8](https://www.youtube.com/watch?v=DMp2QIHGHL8&t=153s) | live | 7.58 | 153.746 s |
| `kahen-3ren` | [cHLwmTfnH14](https://www.youtube.com/watch?v=cHLwmTfnH14&t=155s) | live | 5.23 | 155.454 s |
| `kahen-3ren` | [yI2m6qdlgwg](https://www.youtube.com/watch?v=yI2m6qdlgwg&t=77s) | live | 5.27 | 77.419 s |
| `ginga` | [tyA4L0YHc98](https://www.youtube.com/watch?v=tyA4L0YHc98&t=223s) | live | 7.24 | 223.774 s |
| `myohon-square` | [DMp2QIHGHL8](https://www.youtube.com/watch?v=DMp2QIHGHL8&t=5s) | live | 2.78 | 5.992 s |
| `myohon-square` | [pqQO3hX7TFg](https://www.youtube.com/watch?v=pqQO3hX7TFg&t=5s) | live | 4.41 | 5.985 s |
| `gachikoi` | [pqQO3hX7TFg](https://www.youtube.com/watch?v=pqQO3hX7TFg&t=227s) | live | 6.37 | 227.311 s |
| `gachikoi` | [yI2m6qdlgwg](https://www.youtube.com/watch?v=yI2m6qdlgwg&t=126s) | live | 2.82 | 126.847 s |
| `pan-short` | [tyA4L0YHc98](https://www.youtube.com/watch?v=tyA4L0YHc98&t=155s) | live | 5.26 | 155.394 s |
| `standard` | [evOIsHHUljc](https://www.youtube.com/watch?v=evOIsHHUljc&t=14s) | live | 2.76 | 14.249 s |
| `standard` | [tyA4L0YHc98](https://www.youtube.com/watch?v=tyA4L0YHc98&t=28s) | live | 4.72 | 28.962 s |
| `standard` | [FPCw7jpBtcw](https://www.youtube.com/watch?v=FPCw7jpBtcw&t=15s) | live | 4.49 | 15.986 s |
| `ainu-nichi` | [v_O_Ep9wSxI](https://www.youtube.com/watch?v=v_O_Ep9wSxI&t=161s) | live | 4.93 | 161.378 s |
| `japanese` | [v_O_Ep9wSxI](https://www.youtube.com/watch?v=v_O_Ep9wSxI&t=92s) | live | 3.83 | 92.028 s |
| `japanese` | [tyA4L0YHc98](https://www.youtube.com/watch?v=tyA4L0YHc98&t=94s) | live | 2.85 | 94.789 s |
| `japanese` | [FPCw7jpBtcw](https://www.youtube.com/watch?v=FPCw7jpBtcw&t=82s) | live | 6.22 | 82.944 s |
| `enchou` | [FPCw7jpBtcw](https://www.youtube.com/watch?v=FPCw7jpBtcw&t=21s) | live | 4.64 | 21.054 s |
| `italian` | [DMp2QIHGHL8](https://www.youtube.com/watch?v=DMp2QIHGHL8&t=209s) | live | 3.09 | 209.091 s |
| `italian` | [cHLwmTfnH14](https://www.youtube.com/watch?v=cHLwmTfnH14&t=210s) | live | 2.73 | 210.855 s |
| `tanbo` | [evOIsHHUljc](https://www.youtube.com/watch?v=evOIsHHUljc&t=177s) | live | 8.7 | 177.89 s |
| `tanbo` | [FPCw7jpBtcw](https://www.youtube.com/watch?v=FPCw7jpBtcw&t=208s) | live | 6.01 | 208.022 s |

## Voices

`voices.py` lets VOICEVOX 0.26.2 say every measured MIX with each vowel on its beat, at 50, 75 and 100% speed. Credits: VOICEVOX:玄野武宏, VOICEVOX:白上虎太郎, VOICEVOX:麒ヶ島宗麟. `verify_voices.py` checks that each syllable is audible and on time.
