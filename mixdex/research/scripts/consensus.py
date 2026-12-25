"""Run on Colab. Learn one rhythm from several recordings of a MIX and test it on recordings left out."""
import json
import sys
from pathlib import Path

import numpy as np
from readings import READINGS
from align import FINE, OUT, evidence, grid, loudness, search, sounds, support

SOFT = np.array([0.5, 0.85, 1.0, 0.85, 0.5])
EVEN = (0.25, 1 / 3, 0.5, 2 / 3, 1.0)
EXTRA = {2: ((0, 1.5), (0, 0.75)), 3: ((0, 0.25, 2 / 3), (0, 0.25, 0.75), (0, 0.5, 0.75), (0, 0.5, 1.5), (0, 1, 1.5), (0, 0.75, 1), (0, 0.25, 1))}
NUDGES = (0, -0.25, 0.25, -0.5, 0.5, -1, 1)
NUDGE_COST = 0.35
SHAPE_COST = 0.3


def load(take, found):
    data = np.load(OUT / f"{take['video']}.npz")
    beats = grid(data, take["window"], take.get("margin", 2.0), take.get("bpm"))
    beats["phase"] = (beats["phase"] + take.get("bar", 0)) % 4
    gain = support(evidence(data, beats), found, loudness(data, beats))
    soft = np.maximum.reduce([np.roll(gain, s, 1) + np.log(SOFT[s + 2]) for s in range(-2, 3)])
    return {**take, "beats": beats, "gain": gain, "soft": soft}


def slide(soft, template):
    """Mean evidence of the template at every fine offset."""
    places = np.round(template * FINE).astype(int)
    places = places - places.min()
    size = soft.shape[1] - places.max()
    if size < FINE * 4:
        return np.array([])
    return np.mean([soft[k, at:at + size] for k, at in enumerate(places)], 0)


def peak(soft, template):
    curve = slide(soft, template)
    if not len(curve):
        return {"at": 0, "z": -9.0, "second": 0.0, "score": -9.0}
    at = int(curve.argmax())
    away = np.abs(np.arange(len(curve)) - at) > FINE * 0.75
    rest = curve[away] if away.sum() > FINE * 2 else curve
    return {"at": at, "z": float((curve[at] - rest.mean()) / (rest.std() + 1e-6)), "second": float((curve[at] - rest.max()) / (rest.std() + 1e-6)), "score": float(curve[at])}


def words_of(found):
    """[(row, word, [mora indexes])] in order."""
    groups = {}
    for k, item in enumerate(found):
        groups.setdefault(item[:2], []).append(k)
    return [(*key, np.array(ks)) for key, ks in groups.items()]


def starts(words):
    """Plain guesses for where the words begin: a fixed step per word, or a fixed length per line."""
    order = sorted({r for r, *_ in words})
    in_row = {r: sum(1 for q, *_ in words if q == r) for r in order}
    seen = {r: 0 for r in order}
    slot = []
    for r, *_ in words:
        slot.append((order.index(r), seen[r] / in_row[r]))
        seen[r] += 1
    for step in (1, 2, 4):
        yield np.arange(len(words)) * float(step)
    for length in (2, 4, 8):
        yield np.array([(r + part) * length for r, part in slot])


def shapes(beatless):
    """Spacings of a word. Silent morae (long marks, small tsu) take time, so spacing follows the mora numbers."""
    numbers = np.asarray(beatless, float) - beatless[0]
    yield from (numbers * step for step in EVEN)
    yield from (np.array(shape, float) for shape in EXTRA.get(len(beatless), ()))


def kind(ks, found):
    return tuple(found[k][2] - found[ks[0]][2] for k in ks)


def pile_up(takes, template, margin=2):
    """The recordings added up slot by slot at their best offsets."""
    width = int((template.max() - template.min() + 2 * margin + 2) * FINE)
    pile, weight = np.zeros((len(template), width)), 0.0
    for take in takes:
        best = peak(take["soft"], template)
        power = min(max(best["z"], 0.1), 6)
        spots = np.arange(best["at"] - margin * FINE, best["at"] - margin * FINE + width)
        inside = (spots >= 0) & (spots < take["soft"].shape[1])
        pile[:, inside] += take["soft"][:, spots[inside]] * power
        weight += power
    return pile / weight, margin - template.min()


def read(pile, ks, at, shift):
    slots = np.round((at + shift) * FINE).astype(int)
    if slots[0] < 0 or slots[-1] >= pile.shape[1]:
        return -1e8
    return pile[ks, slots].sum()


def settle(takes, begins, found, rounds=4):
    """Pick a simple shape for every word, and move a word off its regular place only if the sound insists."""
    words = words_of(found)
    template = np.concatenate([start + np.arange(len(ks)) * 0.5 for start, (*_, ks) in zip(begins, words)])
    begins = begins.copy()
    for _ in range(rounds):
        pile, shift = pile_up(takes, template)
        common = {}
        for size in {kind(ks, found) for *_, ks in words}:
            group = [(start, ks) for start, (*_, ks) in zip(begins, words) if kind(ks, found) == size]
            common[size] = max(shapes(size), key=lambda shape: sum(read(pile, ks, start + shape, shift) for start, ks in group))
        edge = -9.0
        fresh = template.copy()
        for n, (*_, ks) in enumerate(words):
            ceiling = begins[n + 1] + 1 if n + 1 < len(words) else begins[n] + 8
            best, choice = -1e9, None
            for nudge in NUDGES:
                for shape in shapes(kind(ks, found)):
                    at = begins[n] + nudge + shape
                    if at[0] <= edge or at[-1] >= ceiling:
                        continue
                    odd = not np.array_equal(shape, common[kind(ks, found)])
                    value = read(pile, ks, at, shift) - (NUDGE_COST * bool(nudge) + SHAPE_COST * odd) * len(ks) ** 0.5
                    if value > best:
                        best, choice = value, at
            if choice is None:
                choice = np.maximum(edge + 0.25, begins[n]) + np.arange(len(ks)) * 0.25
            fresh[ks] = choice
            edge = choice[-1] + 0.1
        if np.allclose(fresh, template):
            break
        template = fresh
    return template


def total(takes, template):
    return float(np.mean([min(12, peak(t["soft"], template)["z"]) for t in takes]))


def refine(takes, template, found, reach=1.0):
    """Add the recordings up at their best offsets and search the sum again near the template."""
    width = int((template.max() - template.min() + 4) * FINE)
    pile, weight = np.zeros((len(found), width)), 0
    for take in takes:
        best = peak(take["soft"], template)
        if best["z"] < 1.5:
            continue
        first = best["at"] - 2 * FINE
        spots = np.arange(first, first + width)
        inside = (spots >= 0) & (spots < take["gain"].shape[1])
        pile[:, inside] += take["gain"][:, spots[inside]] * min(best["z"], 6)
        weight += min(best["z"], 6)
    if not weight:
        return template
    pile /= weight
    centre = (template - template.min() + 2) * FINE
    fence = np.abs(np.arange(width)[None] - centre[:, None]) > reach * FINE
    fenced = np.where(fence, -6, pile)
    tries = [search(fenced, found, shift=s) for s in range(3)]
    places = max(tries, key=lambda pair: pair[0])[1]
    return places / FINE - 2


def learn(takes, found, seeds=()):
    words = words_of(found)
    plain = [settle(takes, np.asarray(begins, float), found) for begins in [*starts(words), *seeds]]
    regular = max(plain, key=lambda t: total(takes, t))
    guesses = [search(take["gain"], found, shift=shift)[1] / FINE for take in takes for shift in range(3)]
    free = max((refine(takes, g, found, 0.6) for g in sorted(guesses, key=lambda g: -total(takes, g))[:3]), key=lambda t: total(takes, t))
    scores = total(takes, regular), total(takes, free)
    chosen = regular if scores[0] >= 0.8 * scores[1] else free
    return chosen - chosen.min(), {"regular": round(scores[0], 2), "free": round(scores[1], 2)}


def place(take, template, reach=3):
    """Exact beat of every mora in one recording, given the shared rhythm."""
    best = peak(take["soft"], template)
    centre = best["at"] + np.round((template - template.min()) * FINE).astype(int)
    exact, sure = [], []
    for k, at in enumerate(centre):
        spots = np.arange(max(0, at - reach), min(take["gain"].shape[1], at + reach + 1))
        power = np.exp(1.5 * (take["gain"][k][spots] - take["gain"][k][spots].max()))
        exact.append(float((spots * power).sum() / power.sum()) / FINE)
        sure.append(float(take["gain"][k][spots].max()))
    return best, np.array(exact), np.array(sure)


def study(slug, takes, seeds=(), only=None, oshi=None):
    found = sounds(slug, only, oshi)
    loaded = [load(t, found) for t in takes]
    template, score = learn(loaded, found, seeds)
    report = {"slug": slug, "found": [[*f[:3], f[3], f[4]] for f in found], "score": score, "takes": []}
    offsets, exacts, sures = [], [], []
    for take in loaded:
        best, exact, sure = place(take, template)
        others = [t for t in loaded if t is not take]
        blind = peak(take["soft"], learn(others, found, seeds)[0]) if len(others) >= 1 else None
        bias = np.median((exact - best["at"] / FINE) - template)
        relative = exact - best["at"] / FINE - bias
        offsets.append(best["at"] / FINE + bias)
        exacts.append(relative)
        sures.append(sure)
        beats = take["beats"]
        start = offsets[-1]
        report["takes"].append({
            "video": take["video"], "window": take["window"], "kind": take.get("kind", "live"), "z": round(best["z"], 2), "lead": round(best["second"], 2), "blind_z": round(blind["z"], 2) if blind else None,
            "blind_shift": round((blind["at"] - best["at"]) / FINE, 2) if blind else None, "bpm": round(float(beats["bpm"]), 1), "agree": round(beats["agree"], 2), "votes": beats["phase_votes"],
            "phase": round(float((start - beats["phase"]) % 4), 2), "start_s": round(float(np.interp(start, np.arange(len(beats["times"])), beats["times"])), 3), "off_ms": round(float(np.median(np.abs(relative - template)) * 60000 / beats["bpm"]), 1),
        })
    good = [i for i, t in enumerate(report["takes"]) if t["z"] >= 3]
    use = good or range(len(loaded))
    stack = np.array([exacts[i] for i in use])
    sureness = np.clip(np.array([sures[i] for i in use]), 0.05, None)
    centre = np.array([weighted_median(stack[:, k], sureness[:, k]) for k in range(len(found))])
    report["template"] = [round(float(x), 3) for x in template]
    report["beat"] = [round(float(x), 3) for x in centre]
    report["spread"] = [round(float(np.median(np.abs(stack[:, k] - centre[k]))), 3) for k in range(len(found))]
    return report


def weighted_median(values, weights):
    order = np.argsort(values)
    reached = np.cumsum(weights[order])
    return values[order][np.searchsorted(reached, reached[-1] / 2)]


def show(report):
    print(f"\n## {report['slug']} score {report['score']} spread {np.median(report['spread']):.3f}")
    for t in report["takes"]:
        print("  ", t)
    line, last = "", None
    for (r, w, m, kana, _), b in zip(report["found"], report["beat"]):
        if r != last:
            line += f"\n   {r:2d}: "
        elif m == 0:
            line += "  "
        line += f"{kana}{b:.2f} "
        last = r
    print(line, flush=True)


if __name__ == "__main__":
    plan = json.loads(Path(sys.argv[1]).read_text())
    for slug in sys.argv[2:] or plan:
        report = study(slug, plan[slug], [READINGS[slug]] if slug in READINGS else ())
        show(report)
        (OUT / f"rhythm-{slug}.json").write_text(json.dumps(report, ensure_ascii=False))
