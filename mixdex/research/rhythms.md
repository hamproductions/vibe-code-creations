# Measured rhythms

Last measured on 2026-12-28. **98 MIXes have a rhythm from a recording.** 51 more follow a written version, and MIXDEX links the page on each of them. Three longer versions (10 bars) use the rhythm of their MIX with its ending. The other 34 keep their words, without a rhythm and without a voice.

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
| アイヌ語MIX（ゼンキョウ） | `ainu-zenkyou` | 16 | 2 | 4.7 | 181 to 190 |
| パン | `pan` | 64 | 3 | 10.7 | 161 to 201 |
| ラスカルmix | `rascal` | 64 | 2 | 11.1 | 194 to 194 |
| スペイン（1連で終わるやつ） | `spanish-1` | 16 | 1 | 6.0 | 160 to 160 |
| ドイツ | `german` | 16 | 1 | 5.5 | 161 to 161 |
| アッチェレ終幕ジャパ可変 | `accele` | 64 | 5 | 14.2 | 160 to 187 |
| チキパMIX（3連） | `chikipa-3ren` | 48 | 2 | 10.0 | 144 to 176 |
| いつ行くの？ | `itsuikuno` | 48 | 1 | 5.8 | 190 to 190 |
| チキパ | `chikipa` | 48 | 2 | 7.2 | 200 to 200 |
| ジャパニーズ（倍速表裏） | `jp-baisoku` | 16 | 2 | 4.0 | 136 to 190 |
| 日本語MIX（虎火発動） | `jp-torahi` | 32 | 5 | 5.8 | 160 to 186 |
| ドイツ3連 | `german-3` | 52 | 1 | 3.7 | 205 to 205 |
| キャプテン翼可変3連 | `tsubasa` | 64 | 4 | 5.9 | 180 to 209 |
| スペイン（2連～3連） | `spanish-3` | 32 | 1 | 2.8 | 176 to 176 |
| 絶対領域なやつ | `zettai` | 64 | 2 | 4.5 | 170 to 185 |
| イタリア | `italian` | 16 | 2 | 4.7 | 169 to 169 |
| 阿修羅混沌 | `ashura-konton` | 32 | 1 | 5.4 | 180 to 180 |
| アルティメットMIX | `ultimate` | 64 | 3 | 14.6 | 181 to 190 |
| 中国 | `chinese` | 16 | 1 | 2.8 | 160 to 160 |
| ディアステ | `deastage` | 16 | 1 | 3.6 | 183 to 183 |
| 妄キャリ | `moucarry` | 36 | 1 | 4.0 | 183 to 183 |
| 桜並木の口上（蜂蜜★皇帝） | `sakura-namiki` | 52 | 1 | 4.5 | 158 to 158 |
| 童謡 | `douyou` | 64 | 1 | 3.4 | 184 to 184 |
| 森光子 口上 | `morimitsuko` | 64 | 1 | 7.3 | 210 to 210 |
| サクマー（drop） | `sakuma` | 48 | 1 | 7.4 | 187 to 187 |
| 干支 | `eto` | 32 | 1 | 8.3 | 186 to 186 |
| 花火 | `hanabi` | 16 | 1 | 2.9 | 200 to 200 |
| ガチ恋（まねケチャありきたりな言葉で） | `gachikoi-mane` | 80 | 1 | 2.7 | 173 to 173 |
| まねケチャ君が笑えば（深瀬加入期） | `manekecha-kimi` | 16 | 1 | 4.0 | 179 to 179 |
| アイヌ（倍速可変） | `ainu-baisoku` | 16 | 1 | 3.9 | 186 to 186 |
| アイヌ語MIX（10小節・本家） | `ainu` | 20 | 1 | 2.6 | 199 to 199 |
| 時折マーメイド | `mermaid` | 64 | 1 | 2.9 | 189 to 189 |
| ミョーホンドライバー広場 | `myohon-driver` | 24 | 1 | 4.7 | 172 to 172 |
| ダンソンMIX | `danson` | 24 | 1 | 2.8 | 190 to 190 |
| どんぐりたけしMIX | `donguri` | 16 | 1 | 2.8 | 190 to 190 |
| 勘定奉行MIX | `kanjo` | 32 | 1 | 3.0 | 200 to 200 |
| サンリオMIX | `sanrio` | 40 | 1 | 4.4 | 184 to 184 |
| ﾃﾞﾝｼｬMIX | `densha` | 64 | 1 | 3.9 | 190 to 190 |
| 繋がりタイガー | `tsunagari` | 64 | 1 | 3.1 | 210 to 210 |
| 修造口上 | `shuzo` | 64 | 1 | 6.0 | 200 to 200 |
| ぷんぷく侍 | `punpuku` | 32 | 1 | 4.4 | 192 to 192 |
| ポケモン口上 | `pokemon` | 72 | 1 | 7.1 | 165 to 165 |
| ロケット団口上 | `rocket` | 32 | 1 | 5.1 | 185 to 185 |
| ガチ恋あいうえお | `gachikoi-aiueo` | 64 | 1 | 6.5 | 165 to 165 |
| ガチ恋ヨルバ（逆打ち） | `yoruba-gachikoi` | 40 | 1 | 3.8 | 195 to 195 |
| ねるねるねるねMIX | `nerune` | 32 | 1 | 3.1 | 170 to 170 |
| 中国版アッチェレ終幕ジャパ可変 | `chinese-accele` | 64 | 1 | 10.1 | 175 to 175 |
| 可変3連（ワイパーキャンセル） | `kahen-waipa` | 64 | 2 | 9.8 | 177 to 200 |
| 林先生MIX | `hayashi` | 48 | 3 | 6.8 | 180 to 188 |
| 麺MIX | `men` | 32 | 1 | 5.1 | 170 to 170 |
| 極意 | `gokui` | 36 | 1 | 6.1 | 186 to 186 |
| テイルズ | `tales` | 16 | 1 | 6.4 | 186 to 186 |
| ガチ恋（ショート） | `gachikoi-short` | 32 | 1 | 6.5 | 170 to 170 |
| ガチ恋可変3連 | `gachikoi-kahen` | 64 | 2 | 6.5 | 181 to 181 |
| スタジャパアイヌ混合 | `blend` | 32 | 1 | 4.2 | 170 to 170 |
| ジャパニーズ3倍速可変 | `jp-3x` | 32 | 2 | 6.4 | 170 to 170 |
| チスパ可変 | `kahen-unnamed` | 32 | 3 | 6.2 | 188 to 208 |
| マザコン | `mazakon` | 64 | 1 | 6.4 | 170 to 170 |
| 中華料理MIX | `chuka` | 32 | 1 | 5.7 | 196 to 196 |
| 文明堂 | `bunmeido` | 32 | 1 | 6.0 | 196 to 196 |
| ナナランド | `nanaland` | 16 | 1 | 5.8 | 186 to 186 |
| ナナランド（ジャパニーズ） | `nanaland-jp` | 16 | 1 | 6.2 | 182 to 182 |
| G.O.D（神激） | `god` | 16 | 1 | 2.9 | 170 to 170 |
| ロシア | `russian` | 16 | 1 | 4.3 | 186 to 186 |
| チェルガ口上 | `cheruga` | 32 | 2 | 7.5 | 170 to 170 |
| ガチ恋口上（真） | `gachikoi-shin` | 64 | 2 | 6.8 | 170 to 170 |
| 裏イタリア | `italian-ura` | 36 | 1 | 4.9 | 186 to 186 |
| 可変3連2 | `kahen-2` | 64 | 1 | 5.4 | 206 to 206 |
| 米MIX | `kome` | 32 | 1 | 4.3 | 170 to 170 |
| パン2 | `pan-2` | 32 | 1 | 5.3 | 168 to 168 |
| ピザMIX | `pizza` | 20 | 1 | 4.3 | 186 to 186 |
| ポルトガル語MIX | `portuguese` | 16 | 2 | 5.4 | 186 to 186 |
| 七福神 | `shichifuku` | 16 | 1 | 5.4 | 186 to 186 |
| スタンダード3連 | `standard-3` | 48 | 1 | 4.8 | 186 to 186 |
| 裏スタンダード | `standard-ura` | 32 | 1 | 4.8 | 186 to 186 |
| 闇MIX | `yami` | 16 | 1 | 5.1 | 182 to 182 |

Only one recording: スペイン（1連で終わるやつ）、ドイツ、いつ行くの？、ドイツ3連、スペイン（2連～3連）、阿修羅混沌、中国、ディアステ、妄キャリ、桜並木の口上（蜂蜜★皇帝）、童謡、森光子 口上、サクマー（drop）、干支、花火、ガチ恋（まねケチャありきたりな言葉で）、まねケチャ君が笑えば（深瀬加入期）、アイヌ（倍速可変）、アイヌ語MIX（10小節・本家）、時折マーメイド、ミョーホンドライバー広場、ダンソンMIX、どんぐりたけしMIX、勘定奉行MIX、サンリオMIX、ﾃﾞﾝｼｬMIX、繋がりタイガー、修造口上、ぷんぷく侍、ポケモン口上、ロケット団口上、ガチ恋あいうえお、ガチ恋ヨルバ（逆打ち）、ねるねるねるねMIX、中国版アッチェレ終幕ジャパ可変、麺MIX、タケミンオリジナルパーフェクト、極意、テイルズ、ガチ恋（ショート）、スタジャパアイヌ混合、マザコン、中華料理MIX、文明堂、ナナランド、ナナランド（ジャパニーズ）、G.O.D（神激）、ロシア、イタリア3連、裏イタリア、可変3連2、米MIX、ハングル、黒服、パン2、ピザMIX、七福神、スタンダード3連、裏スタンダード、ベトナム、闇MIX。

- **Written scores beat a crowd that drags.** 音質派 publishes scores of the basic MIXes ([beginner guide](https://xn--nzwp98desh.com/post/2019/01/06/1741/)). ガチ恋口上 matches them sound by sound. 日本語MIX did not: the measurement had put ラ and all of 火 three quarters of a beat late, because crowds come in late and an "h" is heard late. The score has 虎 on beat 2 and 火 on beat 4, and that fits better in 5 of 5 recordings. Compare with a score before trusting a quarter-beat shift.
- **Short words** of two sounds (トラ, アマ, チャペ) take half a beat between them, in every MIX. Words that end on a long vowel (タイガー) keep the later second sound.
- **虎火発動** ends 除 29, 去 30, and **ゼンキョウ** has ミョーホントゥスケ on the four beats of bar 4, as in the scores.
- **006 ミョーホントゥスケ広場:** ケ is on the half beat after トゥス, and the second ジャー comes at three quarters.
- **チキパ:** the long form does not take longer. The caller and the crowd share the eight 栄養, one on every beat from 33 to 40, and カプサイシン comes on 40 as in the short form. Two captioned recordings show it (z 7.2 and 2.8). An earlier version repeated 栄養 every two beats and ran eight beats too long.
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
| スタンダード | ファイ 16, ボ 17, ワイ 18, パー 19 | N3EyVAfMQyg, score |
| 日本語 | と 16, び 17, じょ 18, きょ 19 | N3EyVAfMQyg, score |
| アイ日可変 | と 32, び 33, じょ 34, きょ 35 | j66CSWSYIF8, v_O_Ep9wSxI |
| 混沌 | 黒雲 32 32.5, 無常 34 34.5, 世界混沌 35.5 36 37 38 | eCE5f3icLF0 |
| ガチ恋口上 | あ 64, い 65, し 66, て 67, るー 68 | bR86NaxoRa0, jc-BOmYtvSs, pqQO3hX7TFg, 5Qozd7q4Rfw |
| スペイン | ボラーレ 15 15.5 16, リンピラ 17 18 18.25, パラブリサス 18.75 to 20.75 | B1-MEZRhYkQ |
| ドイツ | フィリーゲン 15.5 16 16.5, カールハインツシュナイダー 17.5 to 21.25 | B1-MEZRhYkQ |

- チキパ: 栄養過多で 48 to 50, 脂肪肝 51 to 52, in XOkwZFLcJ5w and fflj6SjuEio.
- In the lesson スタンダード and 日本語 are called once at normal and once at double speed before the ending. MIXDEX puts the ending straight after the normal one.
- When 園長 follows スタンダード, ファイボ ワイパー falls on 17 and 19 instead (FPCw7jpBtcw). That is the rhythm of 園長.
- Not found in any recording: the endings of ホグワーツ and ラスカル.

## Voices

`voices.py` makes the calls with VOICEVOX:ずんだもん. A word is said whole at the pace the model gives it, at most a quarter slower (half at full speed), and starts within 5 ms of its beat (`on_beat.py`). Words without a gap are said in one breath. At slow speeds the pauses grow, not the words. Cutting words at every hit, drawing vowels out or stretching the finished sound were all measured as less natural (UTMOS22). The speaking voice has no pitch on a held あー or a single あ, い or ひ: 90 % of an あー was noise. The singing voice of ずんだもん says those, on the note that stayed cleanest at every length. The voice is dry: copies and room sound are heard as an echo.

The sound on the beat is the loud one. ずんだもん stresses the second sound of トラ or アマ by herself, which puts the stress behind the beat: this was so in 54 % of all pairs of sounds. `stress` in `voices.py` turns it around, and short words get their accent on the first sound. 8 % are left, all of them whispered シ or ス. `stress.py` over all files is the check after every change of the voice. A whispered キ or ク on a beat is said with its vowel, so that the first sound of ギンガニ or スカイ is heard.

`listen.py` lets two speech recognisers hear every different word at every speed (2026-12-28). They never hear 197 of the 1084 words right, even when ずんだもん says them plainly, so those say nothing. Of the other 887 words, 84 % of the clips were clear, now 86 %. Two causes were found by saying the unclear words alone in ten ways:

- **The raised melody** (`MELODY`, `LIFT`) blurs some words. The 26 words in `CALM` are said without it. ナニヌネノ, ジンセイアラスカ, ファールフライ and チャペ got clearer.
- **The run-up** before a word that starts with a vowel was always マ, and イーブイ came out as アイブイ. It has the vowel of the word now.

Of the 135 words this touched, 35 were heard better and 9 worse, and 30 stayed unclear at every speed.

**Third round (2026-12-28).** Those words were said again with other accents, phrase splits, a firmer first consonant and another run-up (`SAID`, `FIRM`, `RUN_UP_WITH`, more words in `CALM`), about 6,000 clips heard by both recognisers.

- Six of the 30 were mistakes of the check. It counted は for ワ, digits and small vowels as errors (ゴー, ヨー, ヨースイロ, デンワワニバン). シ and ルー are single held sounds of アイシテルー, and that phrase is heard as 愛してる.
- 27 words were repaired in 35 MIXes: 8 of their 81 clips were understood, now 38. The words that were not touched stayed the same (672 and 671 of 804).
- **Four are left** that are not understood at any speed: ウィースペ (heard as ビースペ), タケウティン (たけうきん), チスパ (ジスパ) and レンザオ. The 9 that had got worse are back where they were, or better.
- **Test a word inside its breath, not alone.** アペ, キョーゴー and レンナ were clear alone and lost again after the word before them. The settings that won inside the phrase are the ones in use.

Leaving out the stress on the beat would make some more clear, but the stress matters more.

### Other voices, tried and stopped on 2026-12-28

A crowd of shouting men with a ダミ声 was tried and stopped. ずんだもん stays. None of it is in the app.

- **Effects on a calm VOICEVOX voice do not become a shout.** Growl, drive and a hoarse voice rebuilt pulse by pulse were all rejected by ear, also when every number looked right. Start from a source that already shouts.
- **[Irodori-TTS v5](https://huggingface.co/Aratako/Irodori-TTS-v5-Small)** (MIT licence, Japanese) does shout from a description. What worked: a voice caption that asks for a rough, worn-out throat, `[guttural shouting]` with `<forceful>`, style and tag scales of 6 to 7, and the best take as reference for the next one. Pick from many seeds. The very roughest takes lose words.
- **Its "s" is weak**, サイバー comes out as ファイバー. Let it shout one word several times, and compare every word with rivals of the same length (`saibaa`, `faibaa`, `haibaa`). Shorter rivals always win and make right words look wrong. Cutting by loudness drops the quiet "s" and "sh".
- **How long real crowds hold a word** (five recordings of スタンダード, six of 日本語 for the start): しゃー is one steady tone of 1.9 beats, 行くぞー stops on beat 1, a normal word stops half a beat after its last hit, ジャージャー stops one beat after the second ジャー. A real caller lets あー climb by about six semitones.
- **Loudness:** the published files are at -16 LUFS. Everything else has to match that, or it is heard as too loud.
- Takes, settings and scripts are kept outside the repository in `~/.local/state/mixdex/voice-recipe/`.

## Rhythms from a written version

A MIX without a clear recording gets a rhythm only when a page writes it line by line (`written.py`). On the pages of 音質派 a line is two bars long, and the measured MIXes agree with that. The data names the page (`written`), and the app links it.

- `variants.py`: versions of a measured MIX, word by word on the beats of the matching line.
- `derived.py` and `added.py`: all others. Single words are laid out like スタンダード, sentences like ガチ恋口上.
- `recorded.py`: the recordings such a rhythm was tested in. A MIX in `TAKES` counts as measured. `HITS` holds better places where the recordings ask for them.
- `measure.py` does the test: the best place on any beat near the captions, and how far it stands out.

**No guesses.** Until 2026-12-28 every MIX had a rhythm, also 49 with neither a recording nor a written version. The owner rejected that. Those rhythms and their voices are gone: `written.py` leaves them out, and a unit test fails when a rhythm has no recording and no page.

**Lines start on the bar.** いつ行くの began half a beat early because one crowd did. On the bar it scores the same (5.8). サンリオ 3.2 to 4.4, ねるねるねるね 2.7 to 3.1, 桜並木 4.1 to 4.5 and 童謡 3.3 to 3.4 got better on the beat. イタリア is late in both recordings of one crowd (2.9 against 2.4); MIXDEX has it on the beat, as written.

## New MIXes and popular ones

`added.py` holds 49 MIXes that the first list did not have. Their words come from the pages it names. MIXes about sex, drugs or attacks on named people were left out, and so were calls that only fit one song.

What is popular was taken from the yearly vote of 音質派 (今年の流行mix・口上大賞, 2018 to 2025). Every winner that is a MIX of words is in MIXDEX now, apart from 小池百合子口上, 名古屋式アイアイ and お会計.

The words and the lines of the MIXes without a recording were compared with all 571 posts of the site. **Every line on the site is two bars long.** 裏ヨルバ and ヨルバ語3連 were eight beats too short because of that, and イジヤ came two beats late in ヨルバ.

## Short guides of one MIX each

The channel 全日本チェキ券足りない連合「全チェキ」 has about 430 shorts, most of them one MIX called by one or two people with its name and words on the screen. They settled 34 MIXes on 2026-12-28, 16 of them from the 49 that had been guesses. Most have no music, so `solo.py` leaves the tempo free. It tries every tempo and every start, and then lets every word move by itself.

- Such a clip proves the distances between the words. The tempo is only the caller's, and it is marked `alone` in `recorded.py` so that it does not count.
- 林先生MIX is called 林修MIX by most people. Its rhythm is that of いつ行くの, and its claps come on 9, 9½, 10 and 11.
- Words were corrected to what is called: ロシア has シンテス and no バーバラ, 神激 has セレネ, 文明堂 begins with お前が1番, 3倍速 says センイ in full. ナナランド is three MIXes; nobody calls the アイヌ one in a clip, so it has words only.
- イタリア is on the beat in its clip as well, as decided against the late crowd.
- There are clips of MIXes that MIXDEX does not have, for example 裏ロシア, 大蛇丸, お酒, 桜 and 七大罪.

## Looked for, not clear enough

| MIX | id | What was found |
|---|---|---|
| ファボリアスター | `favoria`, `kahen-favoria` | Three captioned recordings, best z 1.8 |
| 混沌（折り返し） | `konton-gyaku` | Four captioned recordings, best z 2.1, at the place the captions show |
| ナナランド | `nanaland` | First third only, z 2.0 |
| いろは唄 | `iroha` | One lesson, z 2.0 |
| 睡蓮花 | `suirenka` | One, z 1.9 |
| まねケチャきみわずらい | `manekecha-kimiwazurai` | One, z 1.7 |
| ゴージャス | `gorgeous` | One titled clip, z 2.7, but half a beat off the music and 4 words of 19 elsewhere |
| 宮本武蔵 | `musashi` | Official live videos, no clear call |
| ヒンディーアッチェレ | `hindi-accele` | One captioned recording, z 1.3 |
| アンコール | `encore` | One titled crowd: every アンコール takes four beats, on 0, 1 and 2 (z 6.8). Where しゃー行くぞ follows is not clear, three places score the same. |
| 吉幾三 | `yoshiikuzo` | One titled clip in a car, z 2.4 at the tempo of the music, 4 of 6 words elsewhere |
| 三角関数、日体大、世界平和、転調、うんち3連 | `sankaku`, `nittaidai`, `world-peace`, `tenchou`, `tata-3-full` | Titled clips, z 3 to 5, but only part of the words in place or only part of the MIX called |
| タイ | `thai` | Only the first half is called, in a crowd |
| フィーバーコール | `chape-tora` | No recording found |
| ドイツキャンセル裏ドイツキャンセルイタリア | `german-cancel` | One crowd, z 2.6 at the wrong bar |
| 意味不アニメ、意味不愛してる | `anime`, `aishiteru` | One each. Three or more tempos fit equally well, because every sound is the same. |
| 日体大 | `nittaidai` | Two, z 2.2 and 2.4 at a tempo that is not the song's |
| 可変3連（4連） | `kahen-4ren` | One without captions, z 3.0, not at the place the site names |
| フランス語MIX | `french` | One, z 2.3 |

A recording counts only when its captions or its title name the MIX. どんぐりたけし once reached z 3.1 in a crowd that called ドイツキャンセル.

Where to look first: the 音質派 channels, the summary videos of 真っ白なキャンバス, UtaGe!, Lion net girl, SOMOSOMO and embellir, and 揃えよう!イェッタイガー. Some have a caption file with times.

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
| `itsuikuno` | [FPCw7jpBtcw](https://www.youtube.com/watch?v=FPCw7jpBtcw&t=67s) | live | 5.8 | 67.8 s |
| `chikipa` | [XOkwZFLcJ5w](https://www.youtube.com/watch?v=XOkwZFLcJ5w&t=96s) | live | 7.2 | 97.5 s |
| `chikipa` | [fflj6SjuEio](https://www.youtube.com/watch?v=fflj6SjuEio&t=449s) | live | 2.8 | 450.3 s |
| `jp-baisoku` | [umrBaUsOI74](https://www.youtube.com/watch?v=umrBaUsOI74&t=12s) | guide | 4.0 | 13.3 s |
| `jp-baisoku` | [UL5e_rINdb8](https://www.youtube.com/watch?v=UL5e_rINdb8&t=39s) | live | 2.9 | 40.5 s |
| `jp-torahi` | [xZt4BZDudY8](https://www.youtube.com/watch?v=xZt4BZDudY8&t=82s) | live | 5.8 | 83.2 s |
| `jp-torahi` | [xiGcUdb5dDg](https://www.youtube.com/watch?v=xiGcUdb5dDg&t=97s) | live | 4.8 | 98.1 s |
| `jp-torahi` | [cHLwmTfnH14](https://www.youtube.com/watch?v=cHLwmTfnH14&t=83s) | live | 4.2 | 84.5 s |
| `jp-torahi` | [DMp2QIHGHL8](https://www.youtube.com/watch?v=DMp2QIHGHL8&t=81s) | live | 3.9 | 82.8 s |
| `jp-torahi` | [XOkwZFLcJ5w](https://www.youtube.com/watch?v=XOkwZFLcJ5w&t=169s) | live | 3.2 | 170.3 s |
| `german-3` | [jMrs0-L-X9A](https://www.youtube.com/watch?v=jMrs0-L-X9A&t=402s) | live | 3.7 | 403.8 s |
| `tsubasa` | [1jSrK4A_eck](https://www.youtube.com/watch?v=1jSrK4A_eck&t=141s) | live | 5.2 | 142.2 s |
| `tsubasa` | [fflj6SjuEio](https://www.youtube.com/watch?v=fflj6SjuEio&t=389s) | live | 3.3 | 390.6 s |
| `tsubasa` | [XOkwZFLcJ5w](https://www.youtube.com/watch?v=XOkwZFLcJ5w&t=261s) | live | 2.7 | 262.6 s |
| `spanish-3` | [evOIsHHUljc](https://www.youtube.com/watch?v=evOIsHHUljc&t=232s) | live | 2.8 | 233.9 s |
| `zettai` | [uXb3ouNfznc](https://www.youtube.com/watch?v=uXb3ouNfznc&t=868s) | live | 4.5 | 869.3 s |
| `zettai` | [XVasbtcex9M](https://www.youtube.com/watch?v=XVasbtcex9M&t=148s) | live | 2.8 | 149.2 s |
| `italian` | [cHLwmTfnH14](https://www.youtube.com/watch?v=cHLwmTfnH14&t=209s) | live | 2.4 | 210.9 s |
| `ashura-konton` | [gI0P6iL3KLA](https://www.youtube.com/watch?v=gI0P6iL3KLA&t=5s) | guide | 5.4 | 6.6 s |
| `ultimate` | [3kyx386yLAA](https://www.youtube.com/watch?v=3kyx386yLAA&t=14s) | guide | 14.6 | 15.6 s |
| `ultimate` | [1jSrK4A_eck](https://www.youtube.com/watch?v=1jSrK4A_eck&t=83s) | live | 6.3 | 84.2 s |
| `ultimate` | [K8zJ2shxPuk](https://www.youtube.com/watch?v=K8zJ2shxPuk&t=4s) | live | 5.8 | 5.6 s |
| `chinese` | [OWuOJ3h2h7U](https://www.youtube.com/watch?v=OWuOJ3h2h7U&t=221s) | guide | 2.8 | 222.2 s |
| `deastage` | [k9C_UMV4Gzc](https://www.youtube.com/watch?v=k9C_UMV4Gzc&t=258s) | guide | 3.6 | 259.8 s |
| `moucarry` | [Wgzaf5MDy0M](https://www.youtube.com/watch?v=Wgzaf5MDy0M&t=205s) | live | 4.0 | 206.7 s |
| `sakura-namiki` | [2XJA3A3b8uQ](https://www.youtube.com/watch?v=2XJA3A3b8uQ&t=5s) | live | 4.5 | 6.7 s |
| `douyou` | [5CjtkKPXhjs](https://www.youtube.com/watch?v=5CjtkKPXhjs&t=137s) | live | 3.4 | 138.7 s |
| `morimitsuko` | [tsUpK4dIJDA](https://www.youtube.com/watch?v=tsUpK4dIJDA&t=160s) | guide | 7.3 | 161.6 s |
| `sakuma` | [tsUpK4dIJDA](https://www.youtube.com/watch?v=tsUpK4dIJDA&t=456s) | guide | 7.4 | 457.0 s |
| `eto` | [tsUpK4dIJDA](https://www.youtube.com/watch?v=tsUpK4dIJDA&t=489s) | guide | 8.3 | 490.7 s |
| `hanabi` | [tsUpK4dIJDA](https://www.youtube.com/watch?v=tsUpK4dIJDA&t=517s) | guide | 2.9 | 518.8 s |
| `gachikoi-mane` | [uarzti8i_gI](https://www.youtube.com/watch?v=uarzti8i_gI&t=27s) | live | 2.7 | 28.5 s |
| `manekecha-kimi` | [FO87_k8LxaM](https://www.youtube.com/watch?v=FO87_k8LxaM&t=132s) | live | 4.0 | 133.7 s |
| `ainu-baisoku` | [xiGcUdb5dDg](https://www.youtube.com/watch?v=xiGcUdb5dDg&t=241s) | live | 3.9 | 242.6 s |
| `ainu` | [uXb3ouNfznc](https://www.youtube.com/watch?v=uXb3ouNfznc&t=511s) | live | 2.6 | 512.2 s |
| `mermaid` | [V1id8db2Vto](https://www.youtube.com/watch?v=V1id8db2Vto&t=125s) | live | 2.9 | 126.6 s |
| `myohon-driver` | [eS2OZo6GsQk](https://www.youtube.com/watch?v=eS2OZo6GsQk&t=2s) | live | 4.7 | 3.4 s |
| `danson` | [FPCw7jpBtcw](https://www.youtube.com/watch?v=FPCw7jpBtcw&t=51s) | live | 2.8 | 53.0 s |
| `donguri` | [jMrs0-L-X9A](https://www.youtube.com/watch?v=jMrs0-L-X9A&t=170s) | live | 2.8 | 171.5 s |
| `kanjo` | [xSdwEU_1bgE](https://www.youtube.com/watch?v=xSdwEU_1bgE&t=0s) | live | 3.0 | 0.8 s |
| `sanrio` | [5CjtkKPXhjs](https://www.youtube.com/watch?v=5CjtkKPXhjs&t=69s) | live | 4.4 | 70.9 s |
| `densha` | [jMrs0-L-X9A](https://www.youtube.com/watch?v=jMrs0-L-X9A&t=356s) | live | 3.9 | 357.6 s |
| `tsunagari` | [jMrs0-L-X9A](https://www.youtube.com/watch?v=jMrs0-L-X9A&t=65s) | live | 3.1 | 66.2 s |
| `shuzo` | [jMrs0-L-X9A](https://www.youtube.com/watch?v=jMrs0-L-X9A&t=278s) | live | 6.0 | 279.9 s |
| `punpuku` | [jwaF4Vg4tKY](https://www.youtube.com/watch?v=jwaF4Vg4tKY&t=55s) | live | 4.4 | 56.7 s |
| `pokemon` | [tsUpK4dIJDA](https://www.youtube.com/watch?v=tsUpK4dIJDA&t=195s) | guide | 7.1 | 196.9 s |
| `rocket` | [tsUpK4dIJDA](https://www.youtube.com/watch?v=tsUpK4dIJDA&t=303s) | guide | 5.1 | 304.6 s |
| `gachikoi-aiueo` | [tsUpK4dIJDA](https://www.youtube.com/watch?v=tsUpK4dIJDA&t=48s) | guide | 6.5 | 49.1 s |
| `yoruba-gachikoi` | [JiWDdgWfpko](https://www.youtube.com/watch?v=JiWDdgWfpko&t=54s) | live | 3.8 | 55.0 s |
| `nerune` | [mOMZw4hNqd8](https://www.youtube.com/watch?v=mOMZw4hNqd8&t=2s) | guide | 3.1 | 3.3 s |
| `chinese-accele` | [wc4Uz2hR7x0](https://www.youtube.com/watch?v=wc4Uz2hR7x0&t=0s) | guide | 10.1 | 0.1 s |
| `kahen-waipa` | [fUf9ggsT81M](https://www.youtube.com/watch?v=fUf9ggsT81M&t=91s) | guide | 9.8 | 92.4 s |
| `kahen-waipa` | [fflj6SjuEio](https://www.youtube.com/watch?v=fflj6SjuEio&t=515s) | live | 6.8 | 516.6 s |
| `tsubasa` | [TeW1KNa1JNc](https://www.youtube.com/watch?v=TeW1KNa1JNc&t=192s) | live | 5.9 | 193.4 s |
| `italian` | [XxKgWIk9S6M](https://www.youtube.com/watch?v=XxKgWIk9S6M&t=5s) | alone | 4.7 | 6.1 s |
| `hayashi` | [echMZbunLMM](https://www.youtube.com/watch?v=echMZbunLMM&t=0s) | alone | 4.7 | 0.9 s |
| `hayashi` | [vblmhpwxP4g](https://www.youtube.com/watch?v=vblmhpwxP4g&t=2s) | guide | 5.2 | 3.6 s |
| `hayashi` | [AbB53_SDqHE](https://www.youtube.com/watch?v=AbB53_SDqHE&t=12s) | guide | 6.8 | 13.3 s |
| `men` | [xPyjO526EEk](https://www.youtube.com/watch?v=xPyjO526EEk&t=0s) | alone | 5.1 | 0.4 s |
| `takemin` | [pCBy0ulSI1o](https://www.youtube.com/watch?v=pCBy0ulSI1o&t=2s) | alone | 5.0 | 3.4 s |
| `gokui` | [ZYUGw38Huvs](https://www.youtube.com/watch?v=ZYUGw38Huvs&t=4s) | alone | 6.1 | 5.3 s |
| `tales` | [l2XQKgfDjWc](https://www.youtube.com/watch?v=l2XQKgfDjWc&t=6s) | alone | 6.4 | 7.3 s |
| `gachikoi-short` | [iG42IVW6hKY](https://www.youtube.com/watch?v=iG42IVW6hKY&t=1s) | alone | 6.5 | 2.8 s |
| `gachikoi-kahen` | [0gtK7upRXaQ](https://www.youtube.com/watch?v=0gtK7upRXaQ&t=0s) | alone | 6.5 | 1.7 s |
| `gachikoi-kahen` | [qz1NIN5zOAk](https://www.youtube.com/watch?v=qz1NIN5zOAk&t=1s) | guide | 5.4 | 2.9 s |
| `blend` | [6thbZJMZL8M](https://www.youtube.com/watch?v=6thbZJMZL8M&t=1s) | alone | 4.2 | 2.0 s |
| `jp-3x` | [RqD88Zhzqos](https://www.youtube.com/watch?v=RqD88Zhzqos&t=0s) | alone | 4.9 | 1.3 s |
| `jp-3x` | [4zgPDgnwX_0](https://www.youtube.com/watch?v=4zgPDgnwX_0&t=3s) | alone | 6.4 | 4.8 s |
| `kahen-unnamed` | [0Ru3na4HbPQ](https://www.youtube.com/watch?v=0Ru3na4HbPQ&t=0s) | guide | 6.2 | 1.4 s |
| `kahen-unnamed` | [5oQHXMFJg2w](https://www.youtube.com/watch?v=5oQHXMFJg2w&t=7s) | guide | 5.2 | 8.3 s |
| `kahen-unnamed` | [xhlWweeWB1U](https://www.youtube.com/watch?v=xhlWweeWB1U&t=1s) | alone | 5.8 | 2.2 s |
| `mazakon` | [culsLU5grF0](https://www.youtube.com/watch?v=culsLU5grF0&t=1s) | alone | 6.4 | 2.8 s |
| `chuka` | [-JVSEzruz0w](https://www.youtube.com/watch?v=-JVSEzruz0w&t=4s) | guide | 5.7 | 5.7 s |
| `bunmeido` | [dErdj2z_MpI](https://www.youtube.com/watch?v=dErdj2z_MpI&t=2s) | guide | 6.0 | 3.5 s |
| `nanaland` | [BISVSV8Kp9o](https://www.youtube.com/watch?v=BISVSV8Kp9o&t=6s) | alone | 5.8 | 7.4 s |
| `nanaland-jp` | [oxs9fB8lu88](https://www.youtube.com/watch?v=oxs9fB8lu88&t=4s) | guide | 6.2 | 5.6 s |
| `god` | [Jj_CCnKa8W4](https://www.youtube.com/watch?v=Jj_CCnKa8W4&t=1s) | guide | 2.9 | 2.8 s |
| `russian` | [f1LjOjId494](https://www.youtube.com/watch?v=f1LjOjId494&t=5s) | alone | 4.3 | 6.5 s |
| `aiai` | [4KeMwihCWqs](https://www.youtube.com/watch?v=4KeMwihCWqs&t=2s) | alone | 2.8 | 3.1 s |
| `aiai` | [uPwqByRr4P0](https://www.youtube.com/watch?v=uPwqByRr4P0&t=19s) | guide | 2.5 | 20.8 s |
| `cheruga` | [D4nWJcek1Ds](https://www.youtube.com/watch?v=D4nWJcek1Ds&t=7s) | alone | 7.5 | 8.1 s |
| `cheruga` | [uoHSE3uBAQo](https://www.youtube.com/watch?v=uoHSE3uBAQo&t=1s) | alone | 5.2 | 2.0 s |
| `gachikoi-shin` | [VdLQ9y_BkTI](https://www.youtube.com/watch?v=VdLQ9y_BkTI&t=1s) | alone | 6.8 | 2.4 s |
| `gachikoi-shin` | [UEUZsElhZ30](https://www.youtube.com/watch?v=UEUZsElhZ30&t=0s) | alone | 6.2 | 1.4 s |
| `italian-3` | [kJ5bW_-zW1c](https://www.youtube.com/watch?v=kJ5bW_-zW1c&t=4s) | alone | 5.2 | 5.3 s |
| `italian-ura` | [hwVqPOb5iKQ](https://www.youtube.com/watch?v=hwVqPOb5iKQ&t=4s) | alone | 4.9 | 5.8 s |
| `kahen-2` | [QF8Lev3rkSg](https://www.youtube.com/watch?v=QF8Lev3rkSg&t=0s) | guide | 5.4 | 1.9 s |
| `kome` | [DnmBGAzovgU](https://www.youtube.com/watch?v=DnmBGAzovgU&t=0s) | alone | 4.3 | 1.8 s |
| `korean` | [UL1xvhnz_Bo](https://www.youtube.com/watch?v=UL1xvhnz_Bo&t=6s) | alone | 6.4 | 7.6 s |
| `kurofuku` | [Qi9ZypUQTIg](https://www.youtube.com/watch?v=Qi9ZypUQTIg&t=7s) | alone | 6.0 | 8.7 s |
| `pan-2` | [B385VWNWHOM](https://www.youtube.com/watch?v=B385VWNWHOM&t=0s) | alone | 5.3 | 1.5 s |
| `pizza` | [GXGZkX21lf0](https://www.youtube.com/watch?v=GXGZkX21lf0&t=6s) | alone | 4.3 | 7.2 s |
| `portuguese` | [aO2L5saUquU](https://www.youtube.com/watch?v=aO2L5saUquU&t=4s) | alone | 5.4 | 5.4 s |
| `portuguese` | [yRE2FqwvGj4](https://www.youtube.com/watch?v=yRE2FqwvGj4&t=5s) | alone | 4.2 | 6.8 s |
| `shichifuku` | [NiMwXvbWGEU](https://www.youtube.com/watch?v=NiMwXvbWGEU&t=4s) | alone | 5.4 | 5.6 s |
| `standard-3` | [DDlbS4I5j1Y](https://www.youtube.com/watch?v=DDlbS4I5j1Y&t=4s) | alone | 4.8 | 5.4 s |
| `standard-ura` | [NBQDa0iY6OU](https://www.youtube.com/watch?v=NBQDa0iY6OU&t=4s) | alone | 4.8 | 5.3 s |
| `vietnamese` | [x1Eu5VKqZhk](https://www.youtube.com/watch?v=x1Eu5VKqZhk&t=1s) | alone | 6.1 | 2.6 s |
| `yami` | [85kgnFfLeKA](https://www.youtube.com/watch?v=85kgnFfLeKA&t=5s) | guide | 5.1 | 6.8 s |
