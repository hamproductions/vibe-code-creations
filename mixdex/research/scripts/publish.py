"""Run on Colab. Put the hits on the words, test them in every video at hand, and write what MIXDEX plays."""
import json

import numpy as np
from align import FINE, OUT
from consensus import load
from hits import HITS_AT, hits
from spoken import bunched, morae, rows
from verify import best_bar

GOOD_Z = 2.4
old = json.loads(open("/content/r.json").read())
plan = json.loads(open("/content/check.json").read())
out = {}
for slug in HITS_AT:
    item, found, beats = old[slug], [], []
    keys = [(r, w, word) for r, row in enumerate(rows(slug)) for w, word in enumerate(row) if word not in "+@"]
    spoken = [w for w in item["words"] if w["token"] >= 0]
    new = []
    for (r, w, word), places, was in zip(keys, hits(slug), spoken):
        at, k = [None] * len(morae(word)), 0
        for m, (kana, letters) in enumerate(morae(word)):
            if letters and m not in bunched(word):
                at[m] = places[k]
                found.append((r, w, m, kana, letters))
                beats.append(places[k])
                k += 1
        last = [a for a in was["at"] if a is not None][-1]
        new.append({**was, "at": at, "end": places[-1] + max(0.45, was["end"] - last)})
    for word, following in zip(new, new[1:]):
        word["end"] = round(min(word["end"], following["at"][0]), 2)
    new[-1]["end"] = round(new[-1]["end"], 2)
    template, proof = np.array(beats), {}
    for take in plan.get(slug, []):
        loaded = load(take, found)
        zero, z, lead, _ = best_bar(loaded, template)
        times = loaded["beats"]["times"]
        if z >= GOOD_Z:
            proof[take["video"]] = {"video": take["video"], "kind": take["kind"], "z": round(z, 2), "lead": round(lead, 2), "bpm": round(loaded["beats"]["bpm"], 2),
                                    "zero": round(float(np.interp(zero / FINE, np.arange(len(times)), times)), 3)}
    for before in item["proof"]:
        proof.setdefault(before["video"], {key: before[key] for key in ("video", "kind", "z", "lead", "bpm", "zero")} | {"before_hits": True})
    bpms = [p["bpm"] for p in proof.values()]
    starter = [w for w in item["words"] if w["token"] < 0]
    out[slug] = {"beats": int(np.ceil((beats[-1] + 0.5) / 4) * 4), "bpm": round(float(np.median(bpms))), "bpmRange": [round(min(bpms)), round(max(bpms))], "takes": len(proof),
                 "lead": item["lead"], "words": starter + new, "claps": item["claps"], "proof": list(proof.values())}
    print(slug, out[slug]["takes"], out[slug]["bpm"], [(p["video"][:4], p["z"], "old" if p.get("before_hits") else "new") for p in proof.values()], flush=True)
(OUT / "rhythms.json").write_text(json.dumps(out, ensure_ascii=False))
