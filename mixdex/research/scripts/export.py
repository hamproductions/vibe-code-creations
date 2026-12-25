"""Run on Colab. Turn the tested patterns into the data MIXDEX plays: words, holds, claps, and which recordings agree."""
import json
import sys
from pathlib import Path

import numpy as np
from align import FINE, OUT, loudness
from consensus import load
from readings import STARTER
from spoken import blocks, morae, rows

GOOD_Z, SHIFT = 2.4, 0.26


def agrees(take):
    return take["z"] >= GOOD_Z and (take["blind_z"] is None or (take["blind_z"] >= 2 and abs(take["blind_shift"]) <= SHIFT))


def hold(takes, zeros, last, following):
    """Beats until the voices fall away after the last syllable of a word."""
    lengths = []
    for take, zero in zip(takes, zeros):
        level = take["loud"]
        at, stop = round((zero + last) * FINE), round((zero + following) * FINE)
        part = level[at:min(stop, len(level))]
        if len(part) < 3:
            continue
        top, floor = part[:6].max(), np.percentile(level, 15)
        quiet = np.flatnonzero(part[3:] < floor + 0.4 * (top - floor))
        lengths.append((quiet[0] + 3 if len(quiet) else len(part)) / FINE)
    return float(np.median(lengths)) if lengths else 0.5


def claps(takes, zeros, before, after):
    """A sharp noise between two words, on a beat, that most recordings share."""
    spots = np.arange(np.ceil(before), after - 0.2, 1.0)
    if not len(spots):
        return None
    score = np.zeros(len(spots))
    for take, zero in zip(takes, zeros):
        beats = take["beats"]["times"]
        times = np.interp(zero + spots, np.arange(len(beats)), beats)
        flux = take["snap"]
        score += [flux[max(0, int((t - 0.03) * 200)):int((t + 0.05) * 200)].max() / (np.median(flux) + 1e-6) for t in times]
    return float(spots[score.argmax()]) if len(spots) > 1 else float(spots[0])


def export(slug, plan):
    report = json.loads((OUT / f"verified-{slug}.json").read_text())
    if report.get("rejected"):
        return None
    kept = [(t, r) for t, r in zip(plan, report["takes"]) if agrees(r)]
    if not kept:
        return None
    found = [tuple(f) for f in report["found"]]
    takes, zeros = [], []
    for take, result in kept:
        loaded = load(take, found)
        data = np.load(OUT / f"{take['video']}.npz")
        loaded["loud"], loaded["snap"] = loudness(data, loaded["beats"])[0], data["drum_flux"]
        takes.append(loaded)
        zeros.append(float(np.interp(result["zero_s"], loaded["beats"]["times"], np.arange(len(loaded["beats"]["times"])))))
    place = {f[:3]: b for f, b in zip(found, report["template"])}
    words, clap_beats, number = [], [], blocks(slug)
    flat = [(r, w, word) for r, row in enumerate(rows(slug)) for w, word in enumerate(row)]
    for index, (r, w, word) in enumerate(flat):
        if word in "+@":
            continue
        at = [place.get((r, w, m)) for m in range(len(morae(word)))]
        words.append({"token": number[index], "text": word, "ro": "".join(l for _, l in morae(word)), "at": at})
    onsets = [[a for a in word["at"] if a is not None] for word in words]
    for i, word in enumerate(words):
        following = onsets[i + 1][0] if i + 1 < len(words) else onsets[i][-1] + 4
        word["end"] = round(min(following, onsets[i][-1] + max(0.4, hold(takes, zeros, onsets[i][-1], following))), 2)
    order = [i for i, (*_, word) in enumerate(flat) if word not in "+@"]
    for index, (*_, word) in enumerate(flat):
        if word == "+":
            left = [n for n, i in enumerate(order) if i < index]
            right = [n for n, i in enumerate(order) if i > index]
            beat = claps(takes, zeros, onsets[left[-1]][-1] + 0.4, onsets[right[0]][0])
            if beat is not None:
                clap_beats.append(beat)
    off = np.array([r["off"] for _, r in kept])
    lagless = off - np.median(off, 1, keepdims=True)
    bpms = [r["bpm"] for _, r in kept]
    last = max(o[-1] for o in onsets)
    if slug in STARTER["for"]:
        words = [{"token": -1, "text": text, "ro": "".join(l for _, l in morae(text)), "at": at, "end": end} for text, at, end in STARTER["words"]] + words
    return {
        "beats": int(np.ceil((last + 0.5) / 4) * 4), "bpm": round(float(np.median(bpms))), "bpmRange": [round(min(bpms)), round(max(bpms))],
        "takes": len({t["video"] for t, _ in kept}), "spread": round(float(np.median(np.abs(lagless))), 3), "lead": 1 + max(0, int(-np.floor(words[0]["at"][0]))), "words": words, "claps": clap_beats,
        "proof": [{"video": t["video"], "kind": t["kind"], "z": r["z"], "lead": r["lead"], "blind_z": r["blind_z"], "blind_shift": r["blind_shift"], "bpm": r["bpm"], "zero": r["zero_s"]} for t, r in kept],
    }


if __name__ == "__main__":
    plan = json.loads(Path("/content/plan.json").read_text())
    done = {slug: export(slug, plan[slug]) for slug in sys.argv[1:] or plan if (OUT / f"verified-{slug}.json").exists()}
    (OUT / "rhythms.json").write_text(json.dumps(done, ensure_ascii=False))
    for slug, item in done.items():
        print(slug, item and (item["takes"], item["bpm"], item["beats"], item["spread"], "claps", item["claps"], [p["z"] for p in item["proof"]]))
