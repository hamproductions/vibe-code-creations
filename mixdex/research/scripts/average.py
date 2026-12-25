"""Run on Colab. Where does every hit fall on average? Adds up what all videos of a MIX say about each hit, on twelfths of a beat.

Every video counts the same, so one odd crowd is outvoted. Prints the published place, the average place and how many videos agree with it.
"""
import json
import sys

import numpy as np
from align import FINE, OUT
from consensus import load
from hits import hits
from spoken import bunched, morae, rows
from verify import best_bar

GOOD_Z, REACH, AGREE = 2.2, 9, 2
MOVES, ODD, BETTER = (-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75), 0.35, 0.6
plan = {}
for source in ("/content/check.json", "/content/plan.json"):
    for slug, takes in json.loads(open(source).read()).items():
        known = {take["video"] for take in plan.get(slug, [])}
        plan.setdefault(slug, []).extend(take for take in takes if take["video"] not in known and (OUT / f"{take['video']}.npz").exists())


def judge(words, places, found, takes):
    """Move the hits of one word together: only a shape that most videos prefer, and that is clearly better on average, is worth taking."""
    first = 0
    for n, ((r, w, word), now) in enumerate(zip(words, places)):
        ks = np.arange(first, first + len(now))
        first += len(now)
        floor = places[n - 1][-1] + 0.2 if n else -1.5
        roof = places[n + 1][0] - 0.2 if n + 1 < len(places) else now[-1] + 2
        cost = lambda shape: ODD * sum(at * 2 % 1 != 0 for at in shape)

        def values(shape):
            return np.array([sum(soft[k, np.clip(zero + round(at * FINE), 0, soft.shape[1] - 1)] for k, at in zip(ks, shape)) for _, soft, zero, _ in takes])

        shapes = [[]]
        for at in now:
            shapes = [s + [at + m] for s in shapes for m in MOVES if (at + m >= (s[-1] + 0.25 if s else floor)) and at + m <= roof]
        scored = [(values(shape).mean() - cost(shape), shape) for shape in shapes[:4000]]
        best = max(scored)
        old = values(now)
        gain = (best[0] - old.mean() + cost(now)) / len(now) ** 0.5
        votes = int((values(best[1]) > old + 0.2).sum())
        if best[1] != list(now) and gain > BETTER and votes * 2 > len(takes):
            print(f"   {word} {' '.join(f'{x:g}' for x in now)} -> {' '.join(f'{x:g}' for x in best[1])}  gain {gain:.2f}  {votes}/{len(takes)}", flush=True)


for slug in sys.argv[1:] if __name__ == "__main__" else []:
    found, beats, names = [], [], []
    words = [(r, w, word) for r, row in enumerate(rows(slug)) for w, word in enumerate(row) if word not in "+@"]
    for (r, w, word), places in zip(words, hits(slug)):
        heads = [m for m, (_, letters) in enumerate(morae(word)) if letters and m not in bunched(word)]
        for m, place in zip(heads, places, strict=True):
            found.append((r, w, m, *morae(word)[m]))
            beats.append(place)
            names.append((word, morae(word)[m][0]))
    template, takes = np.array(beats), []
    for take in plan[slug]:
        loaded = load(take, found)
        zero, z, *_ = best_bar(loaded, template)
        if z >= GOOD_Z:
            takes.append((take["video"][:4], loaded["soft"], zero, z))
    print(f"## {slug} {len(takes)} of {len(plan[slug])}: " + " ".join(f"{v} {z:.1f}" for v, _, _, z in takes))
    line, before = "", None
    for k, (word, kana) in enumerate(names):
        low = max(-REACH, int((template[k - 1] - template[k]) * FINE) + 2) if k else -REACH
        high = min(REACH, int((template[k + 1] - template[k]) * FINE) + 5) if k + 1 < len(template) else REACH
        spots = np.arange(low, high + 1)
        curves = np.array([soft[k, np.clip(zero + round(template[k] * FINE) + spots, 0, soft.shape[1] - 1)] for _, soft, zero, _ in takes])
        mean = curves.mean(0)
        top = spots[mean >= mean.max() - 0.05].mean()
        agree = sum(abs(spots[c >= c.max() - 0.05] - top).min() <= AGREE for c in curves)
        line += ("\n  " if word != before and (k == 0 or found[k][0] != found[k - 1][0]) else "") + f" {kana}{template[k]:g}"
        if abs(top) >= 2:
            line += f"[{template[k] + top / FINE:.2f} {agree}/{len(takes)} {mean.max() - mean[spots == 0][0]:+.1f}]"
        before = word
    print(line, flush=True)
    judge(words, hits(slug), found, takes)
