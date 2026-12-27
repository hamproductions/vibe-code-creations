"""Run on the Mac. Make the working files for Colab from what is published: python3 from_app.py <folder>

rhythms.json has every sound of every word, for voices.py and the checks. takes.json has the recordings and their first beat.
The starts and endings are read again from hits.py and written into the app too.
"""
import json
import re
import sys
from pathlib import Path

import added
import derived
import recorded
from hits import CLAPS, SAME, hits
from parts import copies, ending, lead, starter
from spoken import blocks, bunched, morae, rows
from variants import VARIANTS, build, ending_of
from written import sourced

ROOT = Path(__file__).parents[2]
APP = ROOT / "app/src/data/rhythm.json"
SHOWN = {"シャー": "しゃー", "イクゾー": "行くぞー", "アー": "あー", "シュッパツシンコー": "出発進行", "ハイ": "はい", "セーノ": "せーの", "ワールド": "ワールド", "カオス": "カオス", "セカイコントン": "世界混沌"}


def sounds(slug, words):
    """The words in kana, with a place for every sound."""
    numbers = blocks(slug)
    called = [(numbers[n], word) for n, word in enumerate(word for row in rows(slug) for word in row) if word not in "+@"]
    for (token, text), beats, word in zip(called, hits(slug), words, strict=True):
        parts = morae(text)
        heads = [m for m, (_, letters) in enumerate(parts) if letters and m not in bunched(text)]
        at = dict(zip(heads, beats, strict=True))
        assert token == word["token"], (slug, text)
        yield {**word, "text": text, "at": [at.get(m) for m in range(len(parts))]}


def shown(word):
    text = word.get("shown") or (SHOWN.get(word["text"], word["text"]) if word["token"] < 0 else word["text"])
    return {**{key: value for key, value in word.items() if key != "shown"}, "text": text, "at": [at for at in word["at"] if at is not None]}


def recordings():
    found = {}
    pattern = r"\| `([\w-]+)` \| \[([\w-]+)\]\([^)]*\) \| (\w+) \| ([\d.]+) \| ([\d.]+) s \|"
    for slug, video, kind, z, zero in re.findall(pattern, (ROOT / "research/rhythms.md").read_text()):
        found.setdefault(slug, []).append({"video": video, "kind": kind, "z": float(z), "zero": float(zero)})
    return found


if __name__ == "__main__":
    out = Path(sys.argv[1])
    published, full, app = json.loads(APP.read_text()), {}, {}
    for slug, item in published.items():
        if slug in SAME or slug in VARIANTS or slug in derived.DERIVED or slug in added.ADDED:
            continue
        base = [word for word in item["words"] if word["token"] >= 0]
        kana, (opening, claps) = list(sounds(slug, base)), starter(slug)
        if [[at for at in word["at"] if at is not None] for word in kana] != [word["at"] for word in base]:
            item = {**item, "beats": recorded.whole_bars(kana)}
            recorded.held(kana, CLAPS.get(slug, []), item["beats"])
            base = [{**word, "at": [at for at in new["at"] if at is not None], "end": new["end"]} for word, new in zip(base, kana)]
        claps, after = [*claps, *CLAPS.get(slug, [])], ending(slug, max(blocks(slug)) + 1) or ending_of(slug, max(blocks(slug)) + 1)
        common = {"claps": claps, "lead": lead(opening + kana, claps)}
        full[slug] = {"beats": item["beats"], "bpm": item["bpm"], "words": opening + kana, **common} | ({"ending": after} if after else {})
        app[slug] = {**item, "words": [shown(word) for word in opening] + base, **common}
        if after:
            app[slug]["ending"] = {**after, "words": [shown(word) for word in after["words"]]}
    full |= dict(copies(full))
    app |= {slug: {**item, "words": [shown(word) for word in item["words"]]} for slug, item in copies(app)}
    bpm = {slug: item["bpm"] for slug, item in full.items()}
    for slug in [*VARIANTS, *derived.DERIVED, *added.ADDED]:
        full[slug] = item = (build if slug in VARIANTS else derived.build if slug in derived.DERIVED else added.build)(slug, bpm)
        app[slug] = {**item, "bpmRange": [item["bpm"]] * 2, "clips": [], "words": [shown(word) for word in item["words"]]}
        if "ending" in item:
            app[slug]["ending"] = {**item["ending"], "words": [shown(word) for word in item["ending"]["words"]]}
    for slug in {**recorded.TAKES, **recorded.HITS}:
        full[slug] = recorded.confirm(slug, full[slug])
        app[slug] = {"bpmRange": app[slug]["bpmRange"], "clips": [], **full[slug], "words": [shown(word) for word in full[slug]["words"]]} | ({"ending": app[slug]["ending"]} if "ending" in app[slug] else {})
    full, app = sourced(full), sourced(app)
    takes = recordings()
    for slug, item in app.items():
        for clip in item["clips"]:
            for take in takes.get(slug, []):
                if take["video"] == clip["video"]:
                    take |= {"zero": clip["beatZero"], "bpm": clip["bpm"]}
    (out / "rhythms.json").write_text(json.dumps(full, ensure_ascii=False))
    (out / "takes.json").write_text(json.dumps(takes, ensure_ascii=False))
    APP.write_text(json.dumps(app, ensure_ascii=False, separators=(",", ":")).replace('},"', '},\n"') + "\n")
    print(len(full), "MIXes")
