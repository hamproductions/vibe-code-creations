"""Run on the Mac. Write the measured rhythms into the app: python3 app_data.py rhythms.json <folder with *.info.json>"""
import json
import sys
from pathlib import Path

from hits import ENDINGS, SAME

APP = Path(__file__).parents[2] / "app/src/data/rhythm.json"
CLIPS = 2
STARTER = {"シャー": "しゃー", "イクゾー": "行くぞー", "アー": "あー", "シュッパツシンコー": "出発進行", "バーモス": "バーモス", "ゲーエンヴィアー": "ゲーエンヴィアー", "ハイ": "はい", "セーノ": "せーの"}

# Blocks that are said as several words, cut in MIXDEX's own writing. A bar separates words, a space separates blocks.
WRITTEN = {
    "japanese": "化|繊",
    "world-chaos": "ワールド|カオス 金剛|山 翔|襲|叉",
    "kahen-3ren": "人造|ファイヤ|ファイボ|ワイパー タイガー|タイガー|タタタタ|タイガー チャペ|アペ|カラ|キナ チャペ|アペ|カラ|キナ ミョーホン|トゥスケ|👏|ワイパー ファイ|ヤー|ファイ|ヤー|虎|虎|カラ|キナ "
                  "チャペ|アペ|ファーマー|海女|海女|ジャスパー 虎|タイガー 虎|タイガー 人造|繊維 イェッ|タイガー",
    "ginga": "銀河に|轟く|歌声と 地球に|花咲く|その笑顔 お前が|好きだと|輝き|叫ぶ 行くぜ|全力|どこまでも 光の|ごとく|駆け巡る",
    "myohon-square": "ミョーホン|トゥスケ 化繊|飛|除去 ジャー|ジャー",
    "pan-short": "ポケモン|パン フレッシュ|ブレッド 伊藤|パン 松|たか子！ 松|たか子 ヤマザキ|春の|パン|まつり!",
    "bismarck": "高まる|低まる ニーハイ|オーハイ 缶|チューハイ",
    "tata-3": "タイガ|ファイヤ タタタタ|タイガ サイバ|ファイバ ササササ|サイバ ダイバ|バイバ ダダダダ|ダイバ ジャージャ|ジャージャ ジャジャジャジャ|ジャージャ ファイボ|ワイパ ワワワワ|ワイパ "
              "ファーマ|ジャスパ ジャジャジャジャ|ジャスパ ホワイパ|クーパ クククク|クーパ ライガ|ファイタ ララララ|ライガ サイダ|ファインダ ササササ|サイダ ドライバ|ベイベ ドドドド|ドライバ ジャッジャ|バリボ",
    "pan": "パン|パン|パン ポケモン|パン フレッシュ|ブレッド 伊藤|パン 松|たか子 松|たか子 ヤマザキ|春の パン|祭り フランス|パン メロン|パン アンパン|からの ドキンの|妹",
    "rascal": "ラスカル|ラスカル|ラスカル|ラスカル あ～|👏|👏|丸の内 清川|みれぴに ガチ恋|加速が|止まらない 三生|オタク|ラスカルズ たけうち|まさやって|知ってる？",
    "chikipa-3ren": "カプサイシンって|知ってるー？",
    "itsuikuno": "ウーハイ|ウーハイ ウーハイ|ウーハイ まだ|行かない ウーハイ|ウーハイ ウーハイ|ウーハイ まだ|行かない しゃー|行くぞ",
    "tanbo": "農|林|業 水|産|業 魚の|様子も 田んぼの|様子が",
}


def written(slug, words):
    """Kana is only for the voices. On screen every word keeps the writing of the catalog."""
    count = {}
    for word in words:
        count[word["token"]] = count.get(word["token"], 0) + 1
    split = [token for token in count if token >= 0 and count[token] > 1]
    blocks = [block.split("|") for block in WRITTEN.get(SAME.get(slug, slug), "").split()]
    assert len(split) == len(blocks), (slug, len(split), len(blocks))
    for token, block in zip(split, blocks):
        parts = [part for part in block if part != "👏"]
        mine = [word for word in words if word["token"] == token]
        assert len(parts) == len(mine), (slug, block)
        for word, part in zip(mine, parts):
            word["text"] = part
    return {token: "".join(block) for token, block in zip(split, blocks)}


def shown(word):
    text = STARTER[word["text"]] if word["token"] < 0 else word["text"]
    return {**word, "text": text, "at": [at for at in word["at"] if at is not None]}


rhythms, infos = json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2])
out, checks = {}, {}
for slug, item in rhythms.items():
    if not item:
        continue
    clips, channels = [], set()
    known = [proof for proof in sorted(item["proof"], key=lambda p: -p["z"]) if (infos / f"{proof['video']}.info.json").exists()]
    titles = {proof["video"]: json.loads((infos / f"{proof['video']}.info.json").read_text()) for proof in known}
    first_of_channel = [p for p in known if not (titles[p["video"]]["uploader"] in channels or channels.add(titles[p["video"]]["uploader"]))]
    calls_ending = ENDINGS.get(slug, [[]])[-1]
    shown_first = [*first_of_channel, *[p for p in known if p not in first_of_channel]]
    picked = shown_first[:CLIPS]
    if calls_ending and not any(p["video"] in calls_ending for p in picked):
        picked += [p for p in shown_first if p["video"] in calls_ending][:1]
    for proof in picked:
        info, beat = titles[proof["video"]], 60 / proof["bpm"]
        clips.append({"video": proof["video"], "title": info["title"], "channel": info["uploader"], "kind": proof["kind"], "start": round(max(0, proof["zero"] - 8 * beat), 2),
                      "end": round(proof["zero"] + item.get("measuredTo", item["beats"] + 1) * beat, 2), "beatZero": proof["zero"], "bpm": proof["bpm"]}
                     | ({"endingEnd": round(proof["zero"] + item["ending"]["beats"] * beat, 2)} if proof["video"] in calls_ending else {}))
    words = [shown(word) for word in item["words"]]
    checks[slug] = written(slug, words)
    out[slug] = {key: item[key] for key in ("beats", "bpm", "bpmRange", "takes", "lead")} | {"words": words, "claps": item["claps"], "clips": clips} | ({"measuredTo": item["measuredTo"]} if "measuredTo" in item else {}) \
        | ({"ending": {**item["ending"], "words": [shown(word) for word in item["ending"]["words"]]}} if "ending" in item else {})
APP.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")).replace('},"', '},\n"') + "\n")
if len(sys.argv) > 3:
    catalog = {mix["slug"]: mix["sequence"] for mix in json.loads(Path(sys.argv[3]).read_text())}
    for slug, blocks in checks.items():
        for token, text in blocks.items():
            assert text == catalog[slug][token], (slug, text, catalog[slug][token])
print(len(out), "MIXes", APP.stat().st_size, "bytes", sorted(out))
