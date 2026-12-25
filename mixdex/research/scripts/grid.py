"""Run on Colab. Test the rhythms on the beat (hits.py) against the measured, dragged ones in every video, word by word."""
import json
import sys

import numpy as np
from align import FINE
from consensus import load
from hits import hits
from spoken import bunched, morae, rows
from verify import best_bar

measured = json.loads(open("/content/r.json").read())
plan = json.loads(open("/content/check.json").read())
for slug in sys.argv[1:] or plan:
    keys, found, on, drag = [], [], [], []
    old = [w["at"] for w in measured[slug]["words"] if w["token"] >= 0]
    n = 0
    for r, row in enumerate(rows(slug)):
        for w, word in enumerate(row):
            if word in "+@":
                continue
            tails, beats, k = bunched(word), hits(slug)[n], 0
            for m, (kana, letters) in enumerate(morae(word)):
                if letters and m not in tails:
                    found.append((r, w, m, kana, letters))
                    on.append(beats[k])
                    drag.append(old[n][m])
                    k += 1
            assert k == len(beats), (slug, word, k, beats)
            keys.append((r, w, word))
            n += 1
    assert n == len(hits(slug)), (slug, n)
    on, drag, columns = np.array(on), np.array(drag), []
    for take in plan[slug]:
        loaded = load(take, found)
        zero, z, *_ = best_bar(loaded, on)
        dragged = best_bar(loaded, drag)
        print(f"{slug} {take['video']} on the beat z {z:.2f} | dragged z {dragged[1]:.2f} | bpm {loaded['beats']['bpm']:.1f}")
        if z < 2:
            continue
        gain, shifts, column = loaded["soft"], np.arange(-10, 11), []
        for r, w, _ in keys:
            ks = [k for k, f in enumerate(found) if f[:2] == (r, w)]
            spots = zero + np.round(on[ks] * FINE).astype(int)
            curve = np.array([np.mean([gain[k, s + d] if 0 <= s + d < gain.shape[1] else -3 for k, s in zip(ks, spots)]) for d in shifts]) - 0.03 * np.abs(shifts)
            best = curve.argmax()
            column.append(f"{shifts[best] / FINE:+.2f}" + ("*" if curve[best] - curve[10] > 0.8 else " "))
        columns.append(column)
    for i, (*_, word) in enumerate(keys):
        if any("*" in c[i] for c in columns):
            print(f"    {word:<10} beat {hits(slug)[i][0]:<5} " + "  ".join(c[i] for c in columns))
