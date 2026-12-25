"""Run on Colab. Is the tempo of every recording right? Tries the published hits at other tempos, on any beat, and reports where another one reads much better.

A tempo that is 4 % off moves the end of a 16 beat call by more than half a beat, so a wrong one bends the rhythm learned from it.
"""
import json
import sys

import numpy as np
from align import FINE, OUT, evidence, grid, loudness, support
from consensus import SOFT, slide
from hits import hits
from learn import spoken_hits

plan = json.loads(open("/content/check.json").read())


def reading(data, found, template, window, bpm):
    """(z, second of beat 0) of the best place for these hits at this tempo."""
    period = 60 / bpm
    times = max(0, window[0] - 4 * period) + np.arange(int((window[1] - window[0]) / period) + 10) * period
    beats = {"times": times, "bpm": bpm}
    gain = support(evidence(data, beats), found, loudness(data, beats))
    soft = np.maximum.reduce([np.roll(gain, s, 1) + np.log(SOFT[s + 2]) for s in range(-2, 3)])
    curve = slide(soft, template - template.min())
    if len(curve) < FINE * 3:
        return -9.0, 0.0
    at = int(curve.argmax())
    rest = curve[np.abs(np.arange(len(curve)) - at) > FINE * 0.75]
    return float((curve[at] - rest.mean()) / (rest.std() + 1e-6)), float(times[0] + (at / FINE - template.min()) * period)


if __name__ == "__main__":
    for slug in sys.argv[1:]:
        found, _ = spoken_hits(slug)
        template = np.array([beat for word in hits(slug) for beat in word])
        for take in plan[slug]:
            path = OUT / f"{take['video']}.npz"
            if not path.exists():
                continue
            data = np.load(path)
            bpm = grid(data, take["window"], take.get("margin", 2.0))["bpm"]
            now, at = reading(data, found, template, take["window"], bpm)
            tries = [(*reading(data, found, template, take["window"], bpm * ratio), bpm * ratio) for ratio in np.arange(0.93, 1.0701, 0.01)]
            best = max(tries)
            note = "  <-- CHECK" if best[0] > now + 1 and abs(best[2] / bpm - 1) > 0.012 else ""
            print(f"{slug:<14}{take['video'][:5]} bpm {bpm:.1f} z {now:.1f} at {at:.1f}s | best {best[2]:.1f} z {best[0]:.1f} at {best[1]:.1f}s{note}", flush=True)
