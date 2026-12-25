"""Run on Colab. Learn the hits of a new MIX from a rough reading: python learn.py <slug> "<first beat of every word>"

Each word may move and stretch on the quarter grid where the sound of all videos together asks for it; plain places are cheaper.
Then every video is tested with a rhythm learned from the other videos only (blind).
"""
import itertools
import json
import sys

import numpy as np
from align import FINE, OUT
from consensus import load
from spoken import bunched, morae, rows
from verify import best_bar

MOVES = (0, -0.25, 0.25, -0.5, 0.5, -0.75, 0.75, -1, 1)
GAPS = {1: (0.5, 0.75, 1, 1.5, 0.25), 2: (0.5, 0.75, 1, 0.25, 1.5), 3: (0.5, 0.75, 1, 0.25)}
MOVE_COST, ODD_COST, GAP_COST, SPREAD_COST = 0.5, 0.35, 0.15, 0.25


def spoken_hits(slug):
    found, sizes = [], []
    for r, row in enumerate(rows(slug)):
        for w, word in enumerate(row):
            if word in "+@":
                continue
            parts = morae(word)
            heads = [m for m, (_, letters) in enumerate(parts) if letters and m not in bunched(word)]
            found += [(r, w, m, *parts[m]) for m in heads]
            sizes.append((word, len(heads)))
    return found, sizes


def shapes(count):
    if count == 1:
        return [(0.0,)]
    options = GAPS.get(count - 1, (0.5, 0.75, 0.25, 1) if count < 7 else (0.5, 0.25))
    return [tuple(np.concatenate([[0], np.cumsum(gaps)])) for gaps in itertools.product(options, repeat=count - 1)]


def learn(takes, starts, sizes, rounds=5):
    template = np.concatenate([s + np.arange(n) * 0.5 for s, (_, n) in zip(starts, sizes)]).astype(float)
    edges = np.cumsum([0] + [n for _, n in sizes])
    for _ in range(rounds):
        fits = [best_bar(t, template) for t in takes]
        weight = np.array([np.clip(z - 1, 0.1, 5) for _, z, *_ in fits])
        length = int((template.max() + 6) * FINE)
        pile = np.zeros((len(template), length + 2 * FINE))
        for take, (zero, *_), power in zip(takes, fits, weight):
            spots = np.clip(zero - 2 * FINE + np.arange(pile.shape[1]), 0, take["soft"].shape[1] - 1)
            pile += take["soft"][:, spots] * power
        pile /= weight.sum()
        fresh = template.copy()
        for n, (_, count) in enumerate(sizes):
            ks = np.arange(edges[n], edges[n + 1])
            floor = fresh[ks[0] - 1] + 0.25 if n else -1.5
            roof = starts[n + 1] - 0.25 if n + 1 < len(sizes) else starts[n] + 6
            best = (-1e9, None)
            for move in MOVES:
                for shape in shapes(count):
                    at = starts[n] + move + np.array(shape)
                    if at[0] < floor or at[-1] > roof:
                        continue
                    cost = MOVE_COST * abs(move) + ODD_COST * (at * 2 % 1 != 0).sum() + GAP_COST * (np.diff(at) != 0.5).sum() + SPREAD_COST * np.maximum(0, np.diff(at) - 1).sum()
                    value = pile[ks, np.round((at + 2) * FINE).astype(int)].sum() - cost
                    if value > best[0]:
                        best = (value, at)
            if best[1] is not None:
                fresh[ks] = best[1]
        if np.allclose(fresh, template):
            break
        template = fresh
    return template


if __name__ == "__main__":
    plan = json.loads(open("/content/check.json").read())
    for slug, text in zip(sys.argv[1::2], sys.argv[2::2]):
        starts = [float(x) for x in text.split()]
        found, sizes = spoken_hits(slug)
        assert len(starts) == len(sizes), (slug, len(starts), len(sizes))
        takes = [load(t, found) for t in plan[slug] if (OUT / f"{t['video']}.npz").exists()]
        template, report = learn(takes, starts, sizes), []
        for n, take in enumerate(takes):
            zero, z, lead, _ = best_bar(take, template)
            others = takes[:n] + takes[n + 1:]
            blind = best_bar(take, learn(others, starts, sizes)) if others else None
            times = take["beats"]["times"]
            shift = f" blind z{blind[1]:.1f} {(blind[0] - zero) / FINE:+.1f}" if blind else ""
            report.append(f"{take['video'][:5]} z{z:.1f} lead {lead:.1f}{shift} at {np.interp(zero / FINE, np.arange(len(times)), times):.1f}s {take['beats']['bpm']:.0f}bpm agree {take['beats']['agree']:.2f}")
        print(f"## {slug}\n   " + "\n   ".join(report))
        edges = np.cumsum([0] + [n for _, n in sizes])
        print("   " + ", ".join(" ".join(f"{x:g}" for x in template[a:b]) for a, b in zip(edges, edges[1:])))
        print("   " + " ".join(f"{word}{template[a]:g}" for (word, _), a in zip(sizes, edges)), flush=True)
