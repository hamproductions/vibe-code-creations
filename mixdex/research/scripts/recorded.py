"""Recordings that a laid-out rhythm was tested on (measure.py). A MIX in here counts as measured.

TAKES: the recordings in which the rhythm stands out with z >= 2.4: video, live or guide, z, second of beat 0, tempo.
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
}
TAKES = {
    "chikipa": [("XOkwZFLcJ5w", "live", 7.19, 97.519, 199.88), ("fflj6SjuEio", "live", 2.83, 450.341, 199.5)],
    "jp-baisoku": [("umrBaUsOI74", "guide", 3.95, 13.336, 135.78), ("UL5e_rINdb8", "live", 2.88, 40.536, 190.11)],
    "jp-torahi": [("xZt4BZDudY8", "live", 5.84, 83.185, 169.02), ("xiGcUdb5dDg", "live", 4.76, 98.081, 185.93), ("cHLwmTfnH14", "live", 4.22, 84.506, 169.02), ("DMp2QIHGHL8", "live", 3.94, 82.82, 169.05), ("XOkwZFLcJ5w", "live", 3.2, 170.34, 159.6)],
    "german-3": [("jMrs0-L-X9A", "live", 3.71, 403.838, 204.58)],
    "tsubasa": [("1jSrK4A_eck", "live", 5.21, 142.248, 180.8), ("fflj6SjuEio", "live", 3.33, 390.587, 208.94), ("XOkwZFLcJ5w", "live", 2.74, 262.614, 185.07)],
    "spanish-3": [("evOIsHHUljc", "live", 2.79, 233.894, 175.8)],
    "zettai": [("uXb3ouNfznc", "live", 4.55, 869.33, 169.93), ("XVasbtcex9M", "live", 2.77, 149.186, 184.54)],
    "italian": [("cHLwmTfnH14", "live", 2.94, 210.912, 168.96), ("DIdvgZMTJ10", "live", 2.66, 209.155, 169.25)],
    "ashura-konton": [("gI0P6iL3KLA", "guide", 5.42, 6.612, 180.06)],
    "ultimate": [("3kyx386yLAA", "guide", 14.62, 15.555, 189.83), ("1jSrK4A_eck", "live", 6.26, 84.156, 180.72), ("K8zJ2shxPuk", "live", 5.81, 5.606, 182.09)],
    "chinese": [("OWuOJ3h2h7U", "guide", 2.78, 222.161, 159.9)],
    "deastage": [("k9C_UMV4Gzc", "guide", 3.64, 259.78, 183.05)],
    "moucarry": [("Wgzaf5MDy0M", "live", 3.95, 206.682, 182.97)],
    "sakura-namiki": [("2XJA3A3b8uQ", "live", 3.95, 6.723, 158.09)],
    "douyou": [("5CjtkKPXhjs", "live", 3.37, 138.732, 184.02)],
    "morimitsuko": [("tsUpK4dIJDA", "guide", 7.29, 161.616, 209.91)],
    "sakuma": [("tsUpK4dIJDA", "guide", 7.39, 457.025, 186.71)],
    "eto": [("tsUpK4dIJDA", "guide", 8.35, 490.665, 186.19)],
    "hanabi": [("tsUpK4dIJDA", "guide", 2.92, 518.756, 200.2)],
    "gachikoi-mane": [("uarzti8i_gI", "live", 2.72, 28.483, 172.98)],
    "manekecha-kimi": [("FO87_k8LxaM", "live", 4.01, 133.652, 179.42)],
    "ainu-baisoku": [("xiGcUdb5dDg", "live", 3.87, 242.588, 185.67)],
    "ainu": [("uXb3ouNfznc", "live", 2.61, 512.192, 199.38)],
    "mermaid": [("V1id8db2Vto", "live", 2.91, 126.648, 188.78)],
    "myohon-driver": [("eS2OZo6GsQk", "live", 4.68, 3.351, 172.02)],
}
HITS = {
    "jp-torahi": "0 0.5, 1 1.5, 2 2.5, 3 3.5, 4 4.5, 5 5.5, 6 6.5, 7 7.5, 8 8.5, 9 9.5, 10 10.5, 11 11.5, 12 13, 14.25, 17 17.5, 19 19.5, 21 21.5, 23 23.5, 25 25.75, 27 27.5, 30 30.5",
    "italian": "1 1.25 1.5, 3 3.75, 5 5.25 5.5 6 6.25, 7.5 7.75 8.25, 9.5 9.75 10 10.75, 11.5 12 12.25 12.5 12.75, 13 13.5 13.75 14 15 15.5",
    "zettai": "0, 2, 4, 6 6.5, 8 9 9.5 10 10.5, 12 13 13.5 14, 16 17 17.5, 20 21 22, 24 24.5 25 25.5 26, 28 28.5 29 30, 32 33 33.5 34 34.5 35, 36.5 37 37.5 38, 40 40.5 41 42, 44 44.5 45 45.5, 48 49 49.5 50, 52 53 53.5 54, 54.5 55 55.5 56, 60 61 61.5 62",
    "yoruba-gachikoi": "0 0.5 1 1.5 2 2.5 3 3.5, 8 8.5 9 9.5 10 10.5 11 11.5 12, 16, 17.5 18 18.5 19 19.5, 20 20.5 21, 22 22.5 23, 23.5 24 24.5 25 25.5, 26, 28 28.5 29 29.5 30 30.5 31, 32 32.5, 34 34.5 35 35.5, 37 37.5 38 38.5",
    "douyou": "0, 1 1.5, 2, 3.5, 4, 5 5.5, 6, 7.5, 8 8.5 9 9.5 10, 12 12.5 13 13.5 14, 16 16.5 17 17.5, 19 19.5, 20 20.5 21 21.5 22, 23 23.5, 24 25 26 27, 29 30, 32 33 33.5 34 34.5 35, 36 36.5 37 37.5 38, 40 40.5 41 41.5, 44 44.5 45 45.5 46 46.5, 48 48.5, 50 50.5 51, 52 52.5 53, 54 54.5 55, 56 57 58, 60 61 62",
    "eto": "1, 3 3.5, 5 5.5, 7, 8, 9 9.5, 10 10.5, 11, 13 13.5, 14, 17 17.5, 19 19.5 20, 21 21.5, 23 23.5, 24 24.5, 25 25.5 25.75, 26 26.5, 27 27.5, 29 29.5, 30",
    "myohon-driver": "0 1, 2 2.5 3, 4 4.5, 5 5.5, 6 6.5, 8 9, 10 11, 12 12.5 13 13.5 14, 16 16.5 17 17.5 18 18.5 19 19.5, 20 20.5 21 22",
}

CLAPS = {"douyou": [28]}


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
        yield {"video": video, "title": title, "channel": channel, "kind": kind, "start": round(max(0, zero - (item["lead"] + 1) * beat), 2),
               "end": round(zero + (item["beats"] + 1) * beat, 2), "beatZero": round(zero, 3), "bpm": bpm,
               **({"endingEnd": round(zero + item["ending"]["beats"] * beat, 2)} if video in ENDINGS.get(slug, [[]])[-1] else {})}


def confirm(slug, item):
    """Turns a laid-out rhythm into a measured one."""
    if slug in HITS:
        moved(slug, item)
    if slug not in TAKES:
        return item
    tempos = [take[4] for take in TAKES[slug]]
    item = {key: value for key, value in item.items() if key != "takenFrom"}
    return {**item, "bpm": round(sorted(tempos)[len(tempos) // 2]), "bpmRange": [round(min(tempos)), round(max(tempos))], "takes": len(tempos), "clips": list(clips(slug, item))}


if __name__ == "__main__":
    for name, takes in TAKES.items():
        assert all(take[0] in VIDEOS and take[1] in ("live", "guide") and take[2] >= 2.4 for take in takes), name
    print(len(TAKES), "MIXes checked in", sum(map(len, TAKES.values())), "recordings")
