"""Recordings that a laid-out rhythm was tested on (measure.py). A MIX in here counts as measured.

TAKES: the recordings in which the rhythm stands out with z >= 2.4: video, live or guide or alone, z, second of beat 0, tempo.
       "alone" is a guide without music (solo.py). It proves the rhythm, but its tempo is only the caller's, so it does not count.
HITS: only where the recordings ask for other places than variants.py or derived.py: one entry for every called word, in their order.
      A MIX with HITS but no TAKES has its lines where the captions of a video show them, but the voices there are too unclear to count.
"""
import math

from hits import ENDINGS, places
from parts import HELD, SHORT
from spoken import bunched, morae

VIDEOS = {
    "1jSrK4A_eck": ("【2019年版】今年流行したmix・口上・コール 10選", "音質派"),
    "2XJA3A3b8uQ": ("【リクエスト企画】蜂蜜★皇帝の桜並木の口上に字幕付けてみました", "あきひろch"),
    "3kyx386yLAA": ("アルティメットmix/寺田心可変三連 リクエスト動画#1", "音質派"),
    "5CjtkKPXhjs": ("【embellir(あんべりー)】ベリーベリー　完全解説動画　スタンダードMIX(英語MIX)(10小節)・意味不アイアイ・サンリオMIX・童謡MIX(フルサイズ)・無限アイアイ・フランス語MIX", "レンズ越しの推し活記録 by ちょこのの"),
    "DIdvgZMTJ10": ("embellir(あんべりー)　フツーに奇跡!!　スタンダードMIX、虎火発動日本語MIX、可変三連MIX、イタリア語MIX(アモーレVer)2026.4.5　中野坂上S.U.B Tokyo　妃Fes", "レンズ越しの推し活記録 by ちょこのの"),
    "DMp2QIHGHL8": ("embellir(あんべりー)　フツーに奇跡!!　スタンダードMIX、虎火発動日本語MIX、可変三連MIX、イタリア語MIX(アモーレVer)2026.4.11　表参道GROUND　Peach'z", "レンズ越しの推し活記録 by ちょこのの"),
    "FO87_k8LxaM": ("まねきケチャ 「キミが笑えば」 コール動画", "にんふう"),
    "K8zJ2shxPuk": ("キミイロプロジェクト 「悶絶コミュニケーションZ」アルティメットMIX", "家虎は害悪"),
    "OWuOJ3h2h7U": ("ファッとして桃源郷/新庄かなえ(CV:三森すずこ) ライブ予習動画", "音質派"),
    "UL5e_rINdb8": ("【3分間耐久】日本語逆打ちMIX　練習動画　アイドルコール", "日本偶像 (Japanese Idol)"),
    "V1id8db2Vto": ("♬未完成ビクトリー 間奏mix時折マーメイド入り　フロレリーサ　※mixブログ貼り付け用音源", "イヨセフ"),
    "Wgzaf5MDy0M": ("妄想キャリブレーション 『悲しみキャリブレーション』【コール ・ Chant MIX】", "ETANARU Idol Mixes"),
    "XOkwZFLcJ5w": ("【真っ白なキャンバス】コール・ＭＩＸまとめ", "こげしょー"),
    "XVasbtcex9M": ("《真っ白なキャンバス》mix・コールまとめ 2022 (mixer向け)", "IK"),
    "cHLwmTfnH14": ("【embellir(あんべりー)】フツーに奇跡!!　完全解説動画　ミョーホントゥスケ広場・スタンダードMIX(英語MIX)・虎火発動ジャパニーズMIX(日本語MIX)・可変三連MIX・イタリア語MIX", "レンズ越しの推し活記録 by ちょこのの"),
    "eS2OZo6GsQk": ("探せ ダイヤモンドリリー ミョーホンドライバー広場", "音質派"),
    "evOIsHHUljc": ("embellir(あんべりー)　ハートLupin　スタンダードMIX(英語)＆園長MIX、ジャパニーズMIX(日本語)、田んぼ口上、裏スぺ　2026.4.5　中野坂上S.U.B Tokyo　妃Fes", "レンズ越しの推し活記録 by ちょこのの"),
    "fflj6SjuEio": ("Lion net girlで打っているMIXをまとめてみました", "マサマサ"),
    "gI0P6iL3KLA": ("阿修羅混沌MIX", "音質派"),
    "jMrs0-L-X9A": ("《UtaGe!》mixまとめ　part2", "IK"),
    "k9C_UMV4Gzc": ("【令和最新版コール・mix】悲しみキャリブレーション/妄想キャリブレーション", "音質派"),
    "tsUpK4dIJDA": ("【2020春版】特殊なコールやMIXを打ってみた。①", "揃えよう!イェッタイガー"),
    "uXb3ouNfznc": ("【4K】SOMOSOMO /「メタパーティーvol.3」※字幕onでMIX有 at 2023.6.24 新宿WALLY (Japanese Idol Group)", "白胡麻担々麺"),
    "uarzti8i_gI": ("ありきたりな言葉で ガチ恋口上", "ユキサカナ"),
    "umrBaUsOI74": ("#いつだって青い春 #いつ春 #mix #TIF #TIF2024全国選抜 ジャパニーズMIX（倍速）", "RaptorM100@ラプターエム"),
    "xZt4BZDudY8": ("embellir(あんべりー)　フツーに奇跡!!　スタンダードMIX、虎火発動日本語MIX、可変三連MIX、イタリア語MIX　2026.3.28　中野坂上S.U.B Tokyo　Tune JACK", "レンズ越しの推し活記録 by ちょこのの"),
    "xiGcUdb5dDg": ("embellir　しっちゃかめっちゃかパラダイス　英語MIX、虎火発動日本語MIX、可変三連MIX(ワイパー)、アイヌ(倍速可変)2026.3.28　中野坂上S.U.B Tokyo　Tune JACK", "レンズ越しの推し活記録 by ちょこのの"),
    "FPCw7jpBtcw": ("アイドルのコール・MIX集「コール〜最後まで言えるかな？2〜」", "日本偶像 (Japanese Idol)"),
    "jwaF4Vg4tKY": ("【2024年版】今年流行したmix・口上・コール 10選", "音質派"),
    "mOMZw4hNqd8": ("ねるねるねるねmix(フル)", "音質派"),
    "JiWDdgWfpko": ("今年一番流行したmixは？", "過激派。音質派サブチャンネル"),
    "TeW1KNa1JNc": ("【mix字幕】白地図の向こうへ/ポポロコネクト 20191028", "音質派"),
    "fUf9ggsT81M": ("【2020年版】今年流行したmix・口上・コール 10選", "音質派"),
    "wc4Uz2hR7x0": ("中国語版 アッチェレ終幕ジャパ可変", "過激派。音質派サブチャンネル"),
    "xSdwEU_1bgE": ("勘定奉行mix ピリラブリューション/UtaGe!", "過激派。音質派サブチャンネル"),
}
SHORTS = {
    "-JVSEzruz0w": "中華料理MIX",
    "0Ru3na4HbPQ": "チスパ可変フルバージョン",
    "0gtK7upRXaQ": "ガチ恋可変三連",
    "4KeMwihCWqs": "意味不アイアイ",
    "4zgPDgnwX_0": "ジャパ三倍速可変",
    "5oQHXMFJg2w": "チスパ可変フル",
    "6thbZJMZL8M": "スタジャパアイヌ混合MIX",
    "85kgnFfLeKA": "闇MIX",
    "AbB53_SDqHE": "林修MIX",
    "B385VWNWHOM": "パンMIX2",
    "BISVSV8Kp9o": "ナナランドMIX",
    "D4nWJcek1Ds": "チェルガ口上",
    "DDlbS4I5j1Y": "スタンダード３連MIX",
    "DnmBGAzovgU": "米MIX",
    "GXGZkX21lf0": "ピザMIX",
    "Jj_CCnKa8W4": "神激MIX",
    "NBQDa0iY6OU": "裏スタンダードMIX",
    "NiMwXvbWGEU": "七福神MIX",
    "QF8Lev3rkSg": "可変三連２",
    "Qi9ZypUQTIg": "黒服MIX",
    "RqD88Zhzqos": "日本語三倍速可変",
    "UEUZsElhZ30": "ガチ恋口上 真",
    "UL1xvhnz_Bo": "ハングルMIX",
    "VdLQ9y_BkTI": "ガチ恋口上真",
    "XxKgWIk9S6M": "イタリア語MIX",
    "ZYUGw38Huvs": "極意MIX",
    "aO2L5saUquU": "ポルトガル語MIX",
    "culsLU5grF0": "マザコン口上",
    "dErdj2z_MpI": "文明堂MIX",
    "echMZbunLMM": "林修MIX",
    "f1LjOjId494": "ロシア語MIX",
    "hwVqPOb5iKQ": "裏イタリア語MIX",
    "iG42IVW6hKY": "ショートガチ恋口上",
    "kJ5bW_-zW1c": "イタリア語３連MIX",
    "l2XQKgfDjWc": "テイルズMIX",
    "oxs9fB8lu88": "ナナランドMIX",
    "pCBy0ulSI1o": "タケミンオリジナルパーフェクト",
    "qz1NIN5zOAk": "ガチ恋可変3連",
    "uPwqByRr4P0": "意味不アイアイ",
    "uoHSE3uBAQo": "チェルガ口上",
    "vblmhpwxP4g": "林修MIX",
    "x1Eu5VKqZhk": "ベトナム語１連",
    "xPyjO526EEk": "麺mix",
    "xhlWweeWB1U": "チスパ可変",
    "yRE2FqwvGj4": "ポルトガル語MIX",
}
VIDEOS |= {video: (title, "全日本チェキ券足りない連合「全チェキ」") for video, title in SHORTS.items()}
TAKES = {
    "chikipa": [("XOkwZFLcJ5w", "live", 7.19, 97.519, 199.88), ("fflj6SjuEio", "live", 2.83, 450.341, 199.5)],
    "jp-baisoku": [("umrBaUsOI74", "guide", 3.95, 13.336, 135.78), ("UL5e_rINdb8", "live", 2.88, 40.536, 190.11)],
    "jp-torahi": [("xZt4BZDudY8", "live", 5.71, 83.185, 169.02), ("xiGcUdb5dDg", "live", 4.86, 98.081, 185.93), ("cHLwmTfnH14", "live", 4.2, 84.506, 169.02), ("DMp2QIHGHL8", "live", 3.97, 82.82, 169.05), ("XOkwZFLcJ5w", "live", 3.38, 170.34, 159.6)],
    "german-3": [("jMrs0-L-X9A", "live", 3.71, 403.838, 204.58)],
    "tsubasa": [("TeW1KNa1JNc", "live", 5.94, 193.368, 180.08), ("1jSrK4A_eck", "live", 5.21, 142.248, 180.8), ("fflj6SjuEio", "live", 3.33, 390.587, 208.94), ("XOkwZFLcJ5w", "live", 2.74, 262.614, 185.07)],
    "spanish-3": [("evOIsHHUljc", "live", 2.79, 233.894, 175.8)],
    "zettai": [("uXb3ouNfznc", "live", 4.55, 869.33, 169.93), ("XVasbtcex9M", "live", 2.77, 149.186, 184.54)],
    "italian": [("cHLwmTfnH14", "live", 2.42, 210.853, 168.96), ("XxKgWIk9S6M", "alone", 4.71, 6.08, 187.0)],
    "ashura-konton": [("gI0P6iL3KLA", "guide", 5.42, 6.612, 180.06)],
    "ultimate": [("3kyx386yLAA", "guide", 14.62, 15.555, 189.83), ("1jSrK4A_eck", "live", 6.26, 84.156, 180.72), ("K8zJ2shxPuk", "live", 5.81, 5.606, 182.09)],
    "chinese": [("OWuOJ3h2h7U", "guide", 3.02, 222.161, 159.9)],
    "deastage": [("k9C_UMV4Gzc", "guide", 3.76, 259.78, 183.05)],
    "moucarry": [("Wgzaf5MDy0M", "live", 3.95, 206.682, 182.97)],
    "sakura-namiki": [("2XJA3A3b8uQ", "live", 4.53, 6.723, 158.09)],
    "douyou": [("5CjtkKPXhjs", "live", 3.37, 138.732, 184.02)],
    "morimitsuko": [("tsUpK4dIJDA", "guide", 7.29, 161.616, 209.91)],
    "sakuma": [("tsUpK4dIJDA", "guide", 6.57, 457.025, 186.71)],
    "eto": [("tsUpK4dIJDA", "guide", 8.35, 490.665, 186.19)],
    "hanabi": [("tsUpK4dIJDA", "guide", 3.11, 518.756, 200.2)],
    "gachikoi-mane": [("uarzti8i_gI", "live", 2.72, 28.483, 172.98)],
    "manekecha-kimi": [("FO87_k8LxaM", "live", 4.01, 133.652, 179.42)],
    "ainu-baisoku": [("xiGcUdb5dDg", "live", 3.87, 242.588, 185.67)],
    "ainu": [("uXb3ouNfznc", "live", 2.72, 512.192, 199.38)],
    "mermaid": [("V1id8db2Vto", "live", 2.99, 126.648, 188.78)],
    "myohon-driver": [("eS2OZo6GsQk", "live", 4.68, 3.351, 172.02)],
    "danson": [("FPCw7jpBtcw", "live", 2.77, 52.992, 190.05)],
    "donguri": [("jMrs0-L-X9A", "live", 2.75, 171.498, 189.59)],
    "kanjo": [("xSdwEU_1bgE", "live", 2.99, 0.819, 200.32)],
    "sanrio": [("5CjtkKPXhjs", "live", 4.41, 70.861, 184.02)],
    "densha": [("jMrs0-L-X9A", "live", 3.93, 357.564, 190.25)],
    "tsunagari": [("jMrs0-L-X9A", "live", 3.13, 66.215, 210.07)],
    "shuzo": [("jMrs0-L-X9A", "live", 6.0, 279.898, 200.06)],
    "punpuku": [("jwaF4Vg4tKY", "live", 4.4, 56.719, 192.32)],
    "pokemon": [("tsUpK4dIJDA", "guide", 7.07, 196.916, 165.17)],
    "rocket": [("tsUpK4dIJDA", "guide", 5.08, 304.585, 185.25)],
    "gachikoi-aiueo": [("tsUpK4dIJDA", "guide", 6.5, 49.093, 165.09)],
    "yoruba-gachikoi": [("JiWDdgWfpko", "live", 3.76, 55.028, 195.03)],
    "nerune": [("mOMZw4hNqd8", "guide", 3.06, 3.313, 170.03)],
    "chinese-accele": [("wc4Uz2hR7x0", "guide", 10.12, 0.113, 174.69)],
    "kahen-waipa": [("fUf9ggsT81M", "guide", 9.77, 92.437, 176.68), ("fflj6SjuEio", "live", 6.76, 516.568, 200.18)],
    "hayashi": [("echMZbunLMM", "alone", 4.69, 0.88, 190.5), ("vblmhpwxP4g", "guide", 5.25, 3.62, 180.0), ("AbB53_SDqHE", "guide", 6.85, 13.32, 187.5)],
    "men": [("xPyjO526EEk", "alone", 5.11, 0.42, 221.0)],
    "takemin": [("pCBy0ulSI1o", "alone", 4.97, 3.41, 196.0)],
    "gokui": [("ZYUGw38Huvs", "alone", 6.07, 5.34, 188.5)],
    "tales": [("l2XQKgfDjWc", "alone", 6.44, 7.28, 185.5)],
    "gachikoi-short": [("iG42IVW6hKY", "alone", 6.54, 2.8, 206.0)],
    "gachikoi-kahen": [("0gtK7upRXaQ", "alone", 6.54, 1.68, 221.5), ("qz1NIN5zOAk", "guide", 5.4, 2.94, 181.0)],
    "blend": [("6thbZJMZL8M", "alone", 4.25, 2.0, 204.5)],
    "jp-3x": [("RqD88Zhzqos", "alone", 4.9, 1.3, 220.0), ("4zgPDgnwX_0", "alone", 6.41, 4.76, 189.0)],
    "kahen-unnamed": [("0Ru3na4HbPQ", "guide", 6.2, 1.36, 207.5), ("5oQHXMFJg2w", "guide", 5.18, 8.26, 188.5), ("xhlWweeWB1U", "alone", 5.85, 2.18, 205.5)],
    "mazakon": [("culsLU5grF0", "alone", 6.39, 2.8, 217.5)],
    "chuka": [("-JVSEzruz0w", "guide", 5.74, 5.74, 196.5)],
    "bunmeido": [("dErdj2z_MpI", "guide", 6.02, 3.54, 196.5)],
    "nanaland": [("BISVSV8Kp9o", "alone", 5.79, 7.43, 183.0)],
    "nanaland-jp": [("oxs9fB8lu88", "guide", 6.19, 5.59, 182.5)],
    "god": [("Jj_CCnKa8W4", "guide", 2.86, 2.77, 170.5)],
    "russian": [("f1LjOjId494", "alone", 4.32, 6.45, 191.5)],
    "aiai": [("4KeMwihCWqs", "alone", 2.75, 3.1, 195.5), ("uPwqByRr4P0", "guide", 2.5, 20.76, 189.0)],
    "cheruga": [("D4nWJcek1Ds", "alone", 7.5, 8.12, 187.0), ("uoHSE3uBAQo", "alone", 5.21, 2.04, 208.5)],
    "gachikoi-shin": [("VdLQ9y_BkTI", "alone", 6.75, 2.38, 217.0), ("UEUZsElhZ30", "alone", 6.19, 1.4, 222.0)],
    "italian-3": [("kJ5bW_-zW1c", "alone", 5.15, 5.33, 192.5)],
    "italian-ura": [("hwVqPOb5iKQ", "alone", 4.89, 5.81, 184.0)],
    "kahen-2": [("QF8Lev3rkSg", "guide", 5.36, 1.92, 206.0)],
    "kome": [("DnmBGAzovgU", "alone", 4.32, 1.76, 221.5)],
    "korean": [("UL1xvhnz_Bo", "alone", 6.44, 7.56, 175.5)],
    "kurofuku": [("Qi9ZypUQTIg", "alone", 6.02, 8.72, 177.5)],
    "pan-2": [("B385VWNWHOM", "alone", 5.26, 1.48, 220.0)],
    "pizza": [("GXGZkX21lf0", "alone", 4.33, 7.21, 182.0)],
    "portuguese": [("aO2L5saUquU", "alone", 5.36, 5.4, 189.5), ("yRE2FqwvGj4", "alone", 4.22, 6.75, 192.5)],
    "shichifuku": [("NiMwXvbWGEU", "alone", 5.36, 5.6, 186.0)],
    "standard-3": [("DDlbS4I5j1Y", "alone", 4.76, 5.4, 185.0)],
    "standard-ura": [("NBQDa0iY6OU", "alone", 4.81, 5.28, 185.0)],
    "vietnamese": [("x1Eu5VKqZhk", "alone", 6.07, 2.64, 188.5)],
    "yami": [("85kgnFfLeKA", "guide", 5.1, 6.85, 182.0)],
}
HITS = {
    "jp-torahi": "0 0.5, 1 1.5, 2 2.5, 3 3.5, 4 4.5, 5 5.5, 6 6.5, 7 7.5, 8 8.5, 9 9.5, 10 10.5, 11 11.5, 12 13, 14, 17 17.5, 19 19.5, 21 21.5, 23 23.5, 25 25.5, 27 27.5, 29 30",
    "italian": "1 1.25 1.5, 3 3.75, 5 5.25 5.5 6 6.25, 7 7.5 8, 9 9.5 10 10.5, 11 11.25 11.5 12 12.5, 13 13.5 13.75 14 15 15.5",
    "zettai": "0, 2, 4, 6 6.5, 8 9 9.5 10 10.5, 12 13 13.5 14, 16 17 17.5, 20 21 22, 24 24.5 25 25.5 26, 28 28.5 29 30, 32 33 33.5 34 34.5 35, 36.5 37 37.5 38, 40 40.5 41 42, 44 44.5 45 45.5, 48 49 49.5 50, 52 53 53.5 54, 54.5 55 55.5 56, 60 61 61.5 62",
    "yoruba-gachikoi": "0 0.5 1 1.5 2 2.5 3 3.5, 8 8.5 9 9.5 10 10.5 11 11.5 12, 16, 17.5 18 18.5 19 19.5, 20 20.5 21, 22 22.5 23, 23.5 24 24.5 25 25.5, 26, 28 28.5 29 29.5 30 30.5 31, 32 32.5, 34 34.5 35 35.5, 37 37.5 38 38.5",
    "douyou": "0, 1 1.5, 2, 3, 4, 5 5.5, 6, 7, 8 8.5 9 9.5 10, 12 12.5 13 13.5 14, 16 16.5 17 17.5, 19 19.5, 20 20.5 21 21.5 22, 23 23.5, 24 25 26 27, 29 30, 32 33 33.5 34 34.5 35, 36 36.5 37 37.5 38, 40 40.5 41 41.5, 44 44.5 45 45.5 46 46.5, 48 48.5, 50 50.5 51, 52 52.5 53, 54 54.5 55, 56 57 58, 60 61 62",
    "eto": "1, 3 3.5, 5 5.5, 7, 8, 9 9.5, 10 10.5, 11, 13 13.5, 14, 17 17.5, 19 19.5 20, 21 21.5, 23 23.5, 24 24.5, 25 25.5 25.75, 26 26.5, 27 27.5, 29 29.5, 30",
    "myohon-driver": "0 1, 2 2.5 3, 4 4.5, 5 5.5, 6 6.5, 8 9, 10 11, 12 12.5 13 13.5 14, 16 16.5 17 17.5 18 18.5 19 19.5, 20 20.5 21 22",
    "sakura-namiki": "0 0.5 1 1.5 2 2.5 3, 4 4.5 5 5.5, 8 8.5 9 9.5 10 10.5, 12 12.5 13 13.5 14, 16 16.5 17 17.5 18 18.5 19, 20 20.5 21 21.5, 24 24.5 25 25.5 26 26.5, 28 28.5 29 29.5 30, 32 32.5 33 33.5 34 34.5 35, 36 36.5 37, 40, 42, 44 44.5 45 45.5, 48 48.5 49",
    "sanrio": "1 1.5, 3 3.5, 5 5.5 6, 8 8.5 9, 10 10.5 11 11.5, 12 12.5 13 13.5, 16 16.5 17, 20 20.5 21 21.5, 24 24.5 25 25.5 26, 28 28.5 29, 32 32.5 33 33.5 34, 36 36.5 37 37.5 38 38.5",
    "nerune": "0 0.5 1 1.5 2 2.5 3 3.5, 4 4.5 5 5.5 6 6.5 7 7.5, 8 8.5 9 9.5 10 10.5 11 11.5, 12 12.5 13, 16 16.5 17 17.5 18 18.5 19, 20 20.5 21 21.5 22 22.5, 26 26.5, 28 28.5 29 29.5",
    "hayashi": "0 0.5, 1, 2 2.5, 3, 4 4.5, 5, 6 6.5, 7, 12 12.5 13 13.5, 16 16.5, 17, 18 18.5, 19, 20 20.5, 21, 22 22.5, 23, 28 28.5 29 29.5, 32 32.5 33 33.5, 36 36.5 37 37.5, 40, 44, 46 46.5 47",
    "men": "0 1 2 3, 4 5 6, 8 8.5 9 9.5 10 10.5 11, 12 12.5 13 13.5, 16 16.5 17.5, 20 20.5 21.5, 24 24.5 26 26.5 27 27.5, 28 28.5 29 29.5 30 30.5 31",
    "chuka": "0 0.5 1 1.5, 2 3, 4 5 6, 8 9, 10 11, 12 13 14, 16 17 18, 20 21 22, 24 25, 26 26.5 27 27.5, 28 28.5 29 29.5",
    "nanaland-jp": "1, 3, 5, 7, 9 9.5, 11, 12, 13 13.5 14 14.5",
    "bunmeido": "0 0.5 1 1.5 2 2.5, 4 5 5.5 6 6.5, 8 9 9.5 10 10.5 11, 12 13 14, 16 17 18, 20 21 22, 24 25 25.5 26 26.5 27, 28 29 30",
    "tales": "1 1.5, 3 3.5, 5 5.5, 7 7.5, 9 9.5, 11 11.5 12, 13 13.5 14 14.5 15",
    "god": "1 1.5 2, 3 3.5, 5 5.5 6, 7 7.5, 9 9.5 10, 11 11.5, 13 13.5 14 14.5",
    "kahen-unnamed": "0 0.5 1, 2 2.5, 4 5 6, 8 8.5 9 9.5 10 10.5, 12 12.5 13 14, 16 16.5 17 17.5 18 18.5, 20 20.5 21 21.5 22 22.5, 24 24.5 25 25.5 26 26.5 27 27.5, 28 28.5 29 29.5 30",
    "blend": "0 0.5 1 1.5 2 2.5, 4 4.5 5 5.5 6, 8 8.5 9 9.5 10 10.5, 12 12.5 13 13.5 14 14.5, 16 16.5 17 17.5 18 18.5, 20 20.25 20.5 21 21.5 22 22.5, 24, 26 26.5, 28 28.5 29 30",
}

CLAPS = {"douyou": [28], "hayashi": [9, 9.5, 10, 11, 25, 25.5, 26, 27]}


def held(words, claps, until):
    """A word lasts a short time after its last sound, a long last vowel longer, and never into the next word."""
    for word, after in zip(words, words[1:] + [None]):
        last = max(beat for beat in word["at"] if beat is not None)
        following = min([clap for clap in claps if clap > last] + [after["at"][0] if after else until])
        word["end"] = round(min(last + (HELD if word["text"].endswith("ー") and following - last > 2 else SHORT), following), 2)


def whole_bars(called):
    return math.ceil((max(beat for beat in called[-1]["at"] if beat is not None) + 0.5) / 4) * 4


def moved(slug, item):
    """The words on the places heard in the recordings."""
    called = [word for word in item["words"] if word["token"] >= 0]
    for word, beats in zip(called, places(HITS[slug]), strict=True):
        heads = [m for m, (_, letters) in enumerate(morae(word["text"])) if letters and m not in bunched(word["text"])]
        at = dict(zip(heads, beats, strict=True))
        word["at"] = [at.get(m) for m in range(len(word["at"]))]
    item["claps"] = CLAPS.get(slug, item["claps"])
    item["beats"] = whole_bars(called)
    held(called, item["claps"], item["beats"])


def clips(slug, item):
    for video, kind, _, zero, bpm in TAKES[slug]:
        title, channel = VIDEOS[video]
        beat = 60 / bpm
        yield {"video": video, "title": title, "channel": channel, "kind": "guide" if kind == "alone" else kind, "start": round(max(0, zero - (item["lead"] + 1) * beat), 2),
               "end": round(zero + (item["beats"] + 1) * beat, 2), "beatZero": round(zero, 3), "bpm": bpm,
               **({"endingEnd": round(zero + item["ending"]["beats"] * beat, 2)} if video in ENDINGS.get(slug, [[]])[-1] else {})}


def confirm(slug, item):
    """Turns a laid-out rhythm into a measured one."""
    if slug in HITS:
        moved(slug, item)
    if slug not in TAKES:
        return item
    tempos = [take[4] for take in TAKES[slug] if take[1] != "alone"] or [item["bpm"]]
    item = {key: value for key, value in item.items() if key != "takenFrom"}
    return {**item, "bpm": round(sorted(tempos)[len(tempos) // 2]), "bpmRange": [round(min(tempos)), round(max(tempos))], "takes": len(TAKES[slug]), "clips": list(clips(slug, item))}


if __name__ == "__main__":
    for name, takes in TAKES.items():
        assert all(take[0] in VIDEOS and take[1] in ("live", "guide", "alone") and take[2] >= 2.4 for take in takes), name
    print(len(TAKES), "MIXes checked in", sum(map(len, TAKES.values())), "recordings")
