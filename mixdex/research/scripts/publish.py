"""Run on Colab. Put the hits on the words, test them in every video at hand, and write what MIXDEX plays."""
import json

import numpy as np
from align import FINE, OUT
from consensus import load
from hits import CLAPS, HITS_AT, LONG_FORM, hits
from spoken import blocks, bunched, morae, rows
from verify import best_bar

GOOD_Z = 2.4
HOLD, LAST_HOLD = 0.7, 1.5
UNPROVEN = {"ainu"}
old = {slug: item for slug, item in json.loads(open("/content/r.json").read()).items() if item}
plan = json.loads(open("/content/check.json").read())


def romaji(parts):
    text, doubled = "", False
    for kana, letters in parts:
        text += ("t" if letters.startswith("ch") else letters[:1]) + letters if doubled else letters
        doubled = kana == "ッ"
    return text


def spoken_words(slug):
    """Every word with the MIXDEX block it belongs to, its hits, and the place of each hit among its sounds."""
    words, found, beats, number = [], [], [], blocks(slug)
    flat = [(r, w, word) for r, row in enumerate(rows(slug)) for w, word in enumerate(row)]
    called = [(n, *spot) for n, spot in enumerate(flat) if spot[2] not in "+@"]
    for (n, r, w, word), places in zip(called, hits(slug), strict=True):
        parts = morae(word)
        heads = [m for m, (_, letters) in enumerate(parts) if letters and m not in bunched(word)]
        at = [None] * len(parts)
        for m, place in zip(heads, places, strict=True):
            at[m] = place
            found.append((r, w, m, *parts[m]))
            beats.append(place)
        words.append({"token": number[n], "text": word, "ro": romaji(parts), "at": at})
    return words, found, np.array(beats)


def with_ends(slug, words):
    """A word ends where the crowd lets go: as measured, else a short hold, and never after the next word."""
    before = [w for w in old.get(slug, {}).get("words", []) if w["token"] >= 0]
    for n, word in enumerate(words):
        last = [a for a in word["at"] if a is not None][-1]
        hold = LAST_HOLD if n + 1 == len(words) else HOLD
        if before:
            hold = max(0.45, before[n]["end"] - [a for a in before[n]["at"] if a is not None][-1])
        following = min([beat for beat in CLAPS.get(slug, []) if beat > last] + [words[n + 1]["at"][0] if n + 1 < len(words) else last + 4])
        if word["text"] == "アー":
            hold = 4
        word["end"] = round(min(last + hold, following), 2)
    return words


out = {}
for slug in HITS_AT:
    if slug in UNPROVEN:
        continue
    words, found, template = spoken_words(slug)
    proof = {}
    for take in [t for t in plan.get(slug, []) if (OUT / f"{t['video']}.npz").exists()]:
        loaded = load(take, found)
        zero, z, lead, _ = best_bar(loaded, template)
        times = loaded["beats"]["times"]
        if z >= GOOD_Z and z > proof.get(take["video"], {"z": 0})["z"]:
            proof[take["video"]] = {"video": take["video"], "kind": take["kind"], "z": round(z, 2), "lead": round(lead, 2), "bpm": round(loaded["beats"]["bpm"], 2),
                                    "zero": round(float(np.interp(zero / FINE, np.arange(len(times)), times)), 3)}
    for before in old.get(slug, {}).get("proof", []):
        proof.setdefault(before["video"], {key: before[key] for key in ("video", "kind", "z", "lead", "bpm", "zero")} | {"before_hits": True})
    short, until = LONG_FORM.get(slug, (None, None))
    if short:
        proof = {p["video"]: p for p in out[short]["proof"]}
    bpms = [p["bpm"] for p in proof.values()]
    starter = [w for w in old.get(slug, {}).get("words", []) if w["token"] < 0]
    first = (starter or words)[0]["at"][0]
    out[slug] = {"beats": int(np.ceil((template[-1] + 0.5) / 4) * 4), "bpm": round(float(np.median(bpms))), "bpmRange": [round(min(bpms)), round(max(bpms))], "takes": len(proof),
                 "lead": 1 + max(0, int(-np.floor(first))), "words": starter + with_ends(slug, words), "claps": CLAPS.get(slug, []), "proof": list(proof.values()), **({"measuredTo": until} if until else {})}
    print(slug, out[slug]["takes"], out[slug]["bpm"], [(p["video"][:4], p["z"], "old" if p.get("before_hits") else "new") for p in proof.values()], flush=True)
(OUT / "rhythms.json").write_text(json.dumps(out, ensure_ascii=False))
