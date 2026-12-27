"""Run on Colab. Test a laid-out rhythm against recordings, and show where they would rather have the words.

python measure.py [<slug> ...] reads /content/jobs.json: {slug: [{"video", "from", "to", "at", "near", "bpm"}]}. "at" is the second of the video at
which the audio file starts, "near" the second at which the captions show the first word. starts.json may hold other rhythms to try: {"slug#a": {"at": "0 0.5, 1"}}.
Trust the score of a whole rhythm. The learned places are only a hint while there are fewer than three recordings.
"""
import json
import os
import sys
from multiprocessing import Pool

import numpy as np
from align import FINE, OUT
from consensus import load, slide
from learn import shapes, GAP_COST, MOVES, MOVE_COST, ODD_COST, SPREAD_COST
from spoken import bunched, morae

RHYTHMS = json.loads(open("/content/out/rhythms.json").read())
JOBS = json.loads(open("/content/jobs.json").read())
STARTS = json.loads(open("/content/starts.json").read()) if os.path.exists("/content/starts.json") else {}


def called(slug, scale=1.0):
    found, sizes, places = [], [], []
    words = [word for word in RHYTHMS.get(slug.split("#")[0], {"words": []})["words"] if word["token"] >= 0]
    if slug in STARTS:
        if "text" in STARTS[slug]:
            words = [{"text": t} for t in STARTS[slug]["text"].split()]
        for word, hits in zip(words, STARTS[slug]["at"].split(","), strict=True):
            hits = [float(x) for x in hits.split()]
            heads = [m for m, (_, letters) in enumerate(morae(word["text"])) if letters and m not in bunched(word["text"])]
            hits = hits if len(hits) == len(heads) else [hits[0] + n * (-hits[1] if len(hits) == 2 and hits[1] < 0 else 0.5) for n in range(len(heads))]
            word["at"] = [dict(zip(heads, hits)).get(m) for m in range(len(morae(word["text"])))]
    for w, word in enumerate(words):
        parts = morae(word["text"])
        heads = [m for m, at in enumerate(word["at"]) if at is not None]
        found += [(0, w, m, *parts[m]) for m in heads]
        sizes.append((word["text"], len(heads)))
        places += [word["at"][m] * scale for m in heads]
    return found, sizes, np.array(places, float)


def fit(take, template):
    """Best place on any beat, how far it stands out, and on which beat of the bar beat 0 falls."""
    curve = slide(take["soft"], template - template.min())
    if not len(curve):
        return 0, -9.0, 0
    first = int(round(template.min() * FINE))
    near = np.abs(((np.arange(len(curve)) - first) % FINE + FINE / 2) % FINE - FINE / 2) <= 2
    if "near" in take:
        times = take["beats"]["times"]
        middle = np.interp(take["near"] - take.get("at", 0) , times, np.arange(len(times))) * FINE
        near &= np.abs(np.arange(len(curve)) - middle - (template.min() > 0) * 0) <= take.get("reach", 2.0) / 60 * take["beats"]["bpm"] * FINE
    pick = int(np.where(near, curve, -1e9).argmax())
    away = np.abs(np.arange(len(curve)) - pick) > FINE * 0.75
    rest = curve[away] if away.sum() > 2 * FINE else curve
    zero = pick - first
    return zero, float((curve[pick] - rest.mean()) / (rest.std() + 1e-6)), (round(zero / FINE) - take["beats"]["phase"]) % 4


def learn(takes, begin, sizes, rounds=4):
    template, edges = begin.copy(), np.cumsum([0] + [n for _, n in sizes])
    starts = begin[edges[:-1]]
    length = int((begin.max() + 8) * FINE)
    strict = float(os.environ.get("STRICT", 2.5)) / max(1, len(takes)) ** 0.5
    for _ in range(rounds):
        fits = [fit(take, template) for take in takes]
        power = np.array([np.clip(z - 1, 0.1, 5) for _, z, _ in fits])
        pile = sum(take["soft"][:, np.clip(zero - 2 * FINE + np.arange(length + 2 * FINE), 0, take["soft"].shape[1] - 1)] * p for take, (zero, *_), p in zip(takes, fits, power)) / power.sum()
        fresh = template.copy()
        for n, (_, count) in enumerate(sizes):
            ks = np.arange(edges[n], edges[n + 1])
            floor = fresh[ks[0] - 1] + 0.25 if n else -1.5
            roof = starts[n + 1] - 0.25 if n + 1 < len(sizes) else starts[n] + 6
            laid = begin[ks] - begin[ks][0]
            options = [(MOVE_COST * abs(m), starts[n] + m + np.array(s)) for m in (0, -0.5, 0.5, -1, 1, -1.5, 1.5) for s in [*(shapes(count) if count <= 7 else []), laid]]
            best = (-1e9, None)
            for cost, at in options:
                if at[0] < floor or at[-1] > max(roof, starts[n] + laid[-1]):
                    continue
                gaps = np.diff(at)
                cost += ODD_COST * (at * 2 % 1 != 0).sum() + GAP_COST * (gaps != 0.5).sum() + SPREAD_COST * np.maximum(0, gaps - 1).sum()
                cost += 0 if np.allclose(at - at[0], laid) else 0.4
                value = pile[ks, np.round((at + 2) * FINE).astype(int)].sum() - cost * strict
                if value > best[0]:
                    best = (value, at)
            if best[1] is not None:
                fresh[ks] = best[1]
        if np.allclose(fresh, template):
            break
        template = fresh
    return template


def second(take, zero):
    times = take["beats"]["times"]
    return float(np.interp(zero / FINE, np.arange(len(times)), times)) + take.get("at", 0)


def judge(slug):
    lines, best = [f"## {slug}"], None
    for scale in ((1.0,) if slug in STARTS else (1.0, 0.5, 2.0)):
        found, sizes, template = called(slug, scale)
        takes = []
        for job in JOBS[slug]:
            if (OUT / f"{job['video']}.npz").exists():
                try:
                    takes.append(load({**job, "window": (job["from"] - job.get("at", 0), job["to"] - job.get("at", 0))}, found))
                except ValueError:
                    lines.append(f"   {job['video']} has no beats to count on")
        if not takes:
            continue
        fits = [fit(take, template) for take in takes]
        lines.append(f"   x{scale:g} " + " | ".join(f"{t['video'][:16]} z{z:.1f} bar{bar} {second(t, zero):.1f}s {t['beats']['bpm']:.0f}bpm agree {t['beats']['agree']:.2f}" for t, (zero, z, bar) in zip(takes, fits)))
        value = max((z for _, z, _ in fits), default=-9)
        if takes and (best is None or value > best[0] + 0.4):
            best = (value, scale, found, sizes, template, takes)
    if best is None:
        return "\n".join(lines + ["   no recording"])
    _, scale, found, sizes, template, takes = best
    learned = learn(takes, template, sizes)
    after = []
    for n, take in enumerate(takes):
        zero, z, bar = fit(take, learned)
        others = takes[:n] + takes[n + 1:]
        blind = fit(take, learn(others, template, sizes))[1] if others else None
        after.append(f"{take['video'][:16]} z{z:.1f} bar{bar} {second(take, zero):.2f}s" + (f" blind {blind:.1f}" if blind is not None else ""))
    edges = np.cumsum([0] + [n for _, n in sizes])
    lines.append(f"   learned x{scale:g}: " + " | ".join(after))
    lines.append("   " + "  ".join(f"{word}[" + " ".join(f"{x:g}" for x in learned[a:b]) + "]" for (word, _), a, b in zip(sizes, edges, edges[1:])))
    return "\n".join(lines)


if __name__ == "__main__":
    slugs = sys.argv[1:] or list(JOBS)
    with Pool(int(os.environ.get("CORES", 2))) as pool:
        for text in pool.imap(judge, [s for s in slugs if any((OUT / f"{j['video']}.npz").exists() for j in JOBS[s])]):
            print(text, flush=True)
    print("MEASURE_DONE", flush=True)
