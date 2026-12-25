"""Run on Colab. Move single hits on the quarter grid where the sound of all videos together clearly prefers it, and say so."""
import json
import sys

import numpy as np
from align import FINE
from consensus import load
from hits import hits
from spoken import bunched, morae, rows
from verify import best_bar

plan = json.loads(open("/content/check.json").read())
GAIN, MOVES = 0.5, (-0.75, -0.5, -0.25, 0.25, 0.5, 0.75)
for slug in sys.argv[1:]:
    found, beats, names = [], [], []
    words = [(r, w, word) for r, row in enumerate(rows(slug)) for w, word in enumerate(row) if word not in "+@"]
    for (r, w, word), places in zip(words, hits(slug)):
        k = 0
        for m, (kana, letters) in enumerate(morae(word)):
            if letters and m not in bunched(word):
                found.append((r, w, m, kana, letters))
                beats.append(places[k])
                names.append((word, kana))
                k += 1
    template = np.array(beats)
    takes = [load(take, found) for take in plan[slug]]
    fits = [best_bar(t, template) for t in takes]
    for take, fit in zip(plan[slug], fits):
        t = takes[plan[slug].index(take)]["beats"]
        print(f"{slug} {take['video']} z {fit[1]:.2f} lead {fit[2]:.2f} at {np.interp(fit[0] / FINE, np.arange(len(t['times'])), t['times']):.2f}s bpm {t['bpm']:.1f}", flush=True)
    good = [(t, f[0], min(f[1], 8)) for t, f in zip(takes, fits) if f[1] >= 2.4]
    if not good:
        continue
    total = sum(g[2] for g in good)

    def value(k, beat):
        out = 0
        for take, zero, weight in good:
            spot = zero + round(beat * FINE)
            out += weight * (take["soft"][k, spot] if 0 <= spot < take["soft"].shape[1] else -3)
        return out / total

    moved = []
    for _ in range(2):
        for k in range(len(template)):
            low = template[k - 1] + 0.2 if k else -1.1
            high = template[k + 1] - 0.2 if k + 1 < len(template) else 1e9
            now = value(k, template[k])
            options = [(value(k, template[k] + move) - GAIN * (1 + abs(move)), move) for move in MOVES if low <= template[k] + move <= high]
            if options and max(options)[0] > now:
                move = max(options)[1]
                moved.append(f"{names[k][0]}:{names[k][1]} {template[k]:g}->{template[k] + move:g}")
                template[k] += move
    print("   moves:", "; ".join(moved) or "none")
    print("   after:", " ".join(f"{best_bar(t, template)[1]:.2f}" for t in takes), "| weak hits:", " ".join(f"{names[k][1]}{template[k]:g}" for k in range(len(template)) if value(k, template[k]) < 0.2), flush=True)
