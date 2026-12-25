"""Run on Colab. Test a reading against each recording by itself: does it fit, where, and on which beat of the bar?"""
import json
import os
import sys
from pathlib import Path

import numpy as np
from align import FINE, sounds
from consensus import NUDGES, OUT, kind, load, read, shapes, slide, words_of
from readings import PINNED, READINGS

NUDGE_COST, SHAPE_COST = 0.6, 0.4
TRIM = os.environ.get("TRIM") == "1"


def in_bar(curve, phase, begin):
    """Only offsets that put beat 0 of the reading on a bar line, a twelfth or two early or late."""
    at = (np.arange(len(curve)) - phase * FINE) / FINE + begin
    return np.abs((at + 2) % 4 - 2) <= 0.17


def fit(takes, begins, found, rounds=5, pinned=False):
    """Shapes of the words from all recordings together, words held to the reading unless the sound clearly moves them."""
    words = words_of(found)
    template = np.concatenate([b + np.arange(len(ks)) * 0.5 for b, (*_, ks) in zip(begins, words)])
    for round_ in range(rounds + 1):
        pile, weight = 0, 0
        width = int((template.max() + 6) * FINE)
        for take in takes:
            at, z = best_bar(take, template)[:2]
            power = float(np.clip(z - 1, 0.1, 5) ** 2)
            spots = at + np.arange(-2 * FINE, width)
            ok = (spots >= 0) & (spots < take["soft"].shape[1])
            layer = np.zeros((len(found), len(spots)))
            layer[:, ok] = take["gain" if round_ == rounds else "soft"][:, spots[ok]]
            pile, weight = pile + layer * power, weight + power
        pile = pile / weight
        if round_ == rounds:
            return trim(pile, template) if TRIM else template
        common = shared(pile, begins, words, found)
        fresh, edge = template.copy(), -9.0
        for n, (*_, ks) in enumerate(words):
            ceiling = begins[n + 1] - 0.15 if n + 1 < len(words) else begins[n] + 4
            options = []
            for nudge in NUDGES[:1 if pinned else 5]:
                for shape in shapes(kind(ks, found)):
                    at = begins[n] + nudge + shape
                    if at[0] > edge and at[-1] < ceiling:
                        odd = not np.array_equal(shape, common[kind(ks, found)])
                        options.append((read(pile, ks, at, 2) - (NUDGE_COST * bool(nudge) + SHAPE_COST * odd) * len(ks) ** 0.5, tuple(at)))
            if options:
                fresh[ks] = max(options)[1]
            else:
                room = max(0.3, ceiling - begins[n])
                fresh[ks] = max(edge + 0.1, begins[n]) + np.arange(len(ks)) * room / len(ks)
            edge = fresh[ks][-1] + 0.05
        template = fresh


def trim(pile, template, reach=5, pull=3.2):
    """Last step: move every mora to where the sound is, a third of a beat at most, on twelfths of a beat."""
    smooth = pile + 0.6 * (np.roll(pile, 1, 1) + np.roll(pile, -1, 1))
    placed, edge = [], -9.0
    for k, beat in enumerate(template):
        slots = round((beat + 2) * FINE) + np.arange(-reach, reach + 1)
        after = template[k + 1] if k + 1 < len(template) else beat + 1
        spots = slots / FINE - 2
        ok = (slots >= 0) & (slots < pile.shape[1]) & (spots > edge + 0.12) & (spots < after - 0.05)
        if not ok.any():
            placed.append(max(beat, edge + 0.16))
        else:
            value = smooth[k][slots[ok]] - pull * np.abs(spots[ok] - beat) * 2
            placed.append(float(spots[ok][value.argmax()]))
        edge = placed[-1]
    return np.array(placed)


def shared(pile, begins, words, found):
    best = {}
    for size in {kind(ks, found) for *_, ks in words}:
        group = [(b, ks, (begins[i + 1] if i + 1 < len(words) else b + 4) - b) for i, (b, (*_, ks)) in enumerate(zip(begins, words)) if kind(ks, found) == size]
        best[size] = max(shapes(size), key=lambda sh: sum(read(pile, ks, b + sh, 2) if sh[-1] < room - 0.15 else -3 * len(size) for b, ks, room in group))
    return best


def best_bar(take, template):
    """Offset of beat 0 on a bar line with the best fit, and how far it stands out from all other offsets."""
    lift = template - template.min()
    curve = slide(take["soft"], lift)
    if not len(curve):
        return 0, -9.0, 0.0, -9.0
    allowed = in_bar(curve, take["beats"]["phase"], -template.min())
    pick = int(np.where(allowed, curve, -1e9).argmax())
    away = np.abs(np.arange(len(curve)) - pick) > FINE * 0.75
    rest = curve[away] if away.sum() > 2 * FINE else curve
    spread = rest.std() + 1e-6
    return pick - int(round(template.min() * FINE)), float((curve[pick] - rest.mean()) / spread), float((curve[pick] - rest.max()) / spread), float(curve[pick])


def judge(slug, takes, begins):
    found, pinned = sounds(slug), slug in PINNED
    loaded = [load(t, found) for t in takes]
    template = fit(loaded, np.asarray(begins, float), found, pinned=pinned)
    out = {"slug": slug, "template": [round(float(x), 3) for x in template], "found": [list(f) for f in found], "takes": []}
    for take in loaded:
        at, z, lead, _ = best_bar(take, template)
        others = [t for t in loaded if t is not take]
        blind = best_bar(take, fit(others, np.asarray(begins, float), found, pinned=pinned)) if others else None
        spots = at + np.round(template * FINE).astype(int)
        own = []
        for k, s in enumerate(spots):
            near = np.arange(max(0, s - 3), min(take["gain"].shape[1], s + 4))
            if not len(near):
                own.append(0.0)
                continue
            power = np.exp(1.5 * (take["gain"][k][near] - take["gain"][k][near].max()))
            own.append(float((near * power).sum() / power.sum() - s) / FINE)
        beats = take["beats"]
        heard = float(np.mean([take["gain"][k][max(0, s - 2):s + 3].max() > 0.7 for k, s in enumerate(spots) if s + 3 < take["gain"].shape[1] and s > 2]))
        out["takes"].append({"video": take["video"], "z": round(z, 2), "lead": round(lead, 2), "blind_z": round(blind[1], 2) if blind else None,
                             "blind_shift": round((blind[0] - at) / FINE, 2) if blind else None, "heard": round(heard, 2), "bpm": round(beats["bpm"], 2), "agree": round(beats["agree"], 2),
                             "zero_s": round(float(np.interp(at / FINE, np.arange(len(beats["times"])), beats["times"])), 3), "lag": round(float(np.median(own)), 3), "off": [round(o, 3) for o in own]})
    return out


def show(r):
    print(f"\n## {r['slug']}")
    for t in r["takes"]:
        print("  ", {k: v for k, v in t.items() if k != "off"})
    line, last = "", None
    for (row, w, m, kana, _), b in zip(r["found"], r["template"]):
        line += f"\n   {row:2d}: " if row != last else ("  " if m == 0 else "")
        line += f"{kana}{b:g} "
        last = row
    print(line, flush=True)


if __name__ == "__main__":
    plan = json.loads(Path(sys.argv[1]).read_text())
    for slug in sys.argv[2:] or [s for s in READINGS if s in plan]:
        report = judge(slug, plan[slug], READINGS[slug])
        show(report)
        (OUT / f"{os.environ.get('NAME', 'verified')}-{slug}.json").write_text(json.dumps(report, ensure_ascii=False))
