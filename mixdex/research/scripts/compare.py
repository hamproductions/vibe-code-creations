"""Run on Colab. For every word of a finished pattern: is this crowd early or late against it? Several videos show whose habit it is."""
import json
import sys

import numpy as np
from align import FINE
from consensus import load
from spoken import morae, rows
from verify import best_bar

rhythms = json.loads(open("/content/r.json").read())
plan = json.loads(open("/content/check.json").read())
for slug in sys.argv[1:] or plan:
    words = [w for w in rhythms[slug]["words"] if w["token"] >= 0]
    keys = [(r, w) for r, row in enumerate(rows(slug)) for w, word in enumerate(row) if word not in "+@"]
    found, beats = [], []
    for key, word in zip(keys, words):
        for m, ((kana, letters), at) in enumerate(zip(morae(word["text"]), word["at"])):
            if at is not None:
                found.append((*key, m, kana, letters))
                beats.append(at)
    template, table = np.array(beats), []
    for take in plan[slug]:
        loaded = load(take, found)
        zero, z, lead, _ = best_bar(loaded, template)
        gain, shifts, line = loaded["soft"], np.arange(-12, 13), []
        for key in keys:
            ks = [k for k, f in enumerate(found) if f[:2] == key]
            spots = zero + np.round(template[ks] * FINE).astype(int)
            curve = np.array([np.mean([gain[k, s + d] if 0 <= s + d < gain.shape[1] else -3 for k, s in zip(ks, spots)]) for d in shifts])
            curve = curve - 0.02 * np.abs(shifts)
            best = int(shifts[curve.argmax()])
            line.append((best / FINE, float(curve.max() - curve[12])))
        times = loaded["beats"]["times"]
        table.append(line)
        print(f"{slug} {take['video']} z {z:.2f} lead {lead:.2f} at {np.interp(zero / FINE, np.arange(len(times)), times):.2f}s bpm {loaded['beats']['bpm']:.1f}")
    for i, (key, word) in enumerate(zip(keys, words)):
        cells = [f"{t[i][0]:+.2f}{'*' if t[i][1] > 0.8 else ' '}" for t in table]
        print(f"   {word['text']:<8} at {word['at'][0]:<6} " + "  ".join(cells))
