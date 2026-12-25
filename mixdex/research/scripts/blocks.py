"""Run on Colab. Is a whole phrase a beat off? Moves every run of words by half a beat to two beats and asks all recordings.

average.py moves one word at a time by less than a beat, so a phrase that is one beat late passes there. It must not pass here.
"""
import json
import sys

import numpy as np
from align import FINE, OUT
from consensus import load
from hits import HITS_AT, hits
from learn import spoken_hits
from verify import best_bar

GOOD_Z, LONGEST, GAIN, ROOM = 2.2, 12, 0.5, 0.2
MOVES = (-2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2)
plan = {}
for source in ("/content/check.json", "/content/plan.json"):
    for slug, takes in json.loads(open(source).read()).items():
        known = {take["video"] for take in plan.get(slug, [])}
        plan.setdefault(slug, []).extend(take for take in takes if take["video"] not in known and (OUT / f"{take['video']}.npz").exists())

for slug in sys.argv[1:] or HITS_AT:
    if not plan.get(slug):
        continue
    found, sizes = spoken_hits(slug)
    words = [np.array(word) for word in hits(slug)]
    template, edges = np.concatenate(words), np.cumsum([0] + [len(word) for word in words])
    takes = []
    for take in plan[slug]:
        loaded = load(take, found)
        zero, z, *_ = best_bar(loaded, template)
        if z >= GOOD_Z:
            takes.append((take["video"][:5], loaded["soft"], zero, z))
    print(f"## {slug} {len(takes)} of {len(plan[slug])}: " + " ".join(f"{v} {z:.1f}" for v, _, _, z in takes), flush=True)
    if not takes:
        continue
    value = lambda move: np.array([[soft[k, np.clip(zero + round((at + move) * FINE), 0, soft.shape[1] - 1)] for k, at in enumerate(template)] for _, soft, zero, _ in takes])
    now, better = value(0), []
    for move in MOVES:
        gain = value(move) - now
        for a in range(len(words)):
            for b in range(a + 1, min(len(words), a + LONGEST) + 1):
                before = words[a - 1][-1] + ROOM if a else -9
                after = words[b][0] - ROOM if b < len(words) else 999
                if words[a][0] + move < before or words[b - 1][-1] + move > after:
                    continue
                each = gain[:, edges[a]:edges[b]].mean(1)
                votes = int((each > 0.1).sum())
                if each.mean() > GAIN and votes * 2 > len(takes):
                    better.append((each.mean() * (edges[b] - edges[a]) ** 0.5, a, b, move, each.mean(), votes))
    used = set()
    for _, a, b, move, mean, votes in sorted(better, reverse=True):
        if used.isdisjoint(range(a, b)):
            used |= set(range(a, b))
            print(f"   {' '.join(word for word, _ in sizes[a:b])}  from {words[a][0]:g}: move {move:+g}  gain {mean:.2f}  {votes}/{len(takes)}", flush=True)
