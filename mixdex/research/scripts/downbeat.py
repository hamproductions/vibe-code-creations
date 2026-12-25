"""Run on Colab. Where is beat 1 of the music under the published hits?

The words do not decide the bar here. Each column says how much speaks for a bar line 0, 1, 2 or 3 beats after our beat 0:
the downbeats of the tracker, chord changes in bass and harmony, kick and snare. The first column should win.
"""
import sys

import numpy as np
from align import FINE, OUT
from average import plan
from consensus import load, slide
from hits import HITS_AT, hits
from learn import spoken_hits

GOOD_Z, AROUND, SPAN = 2.4, 16, 2


def share(values):
    return " ".join(f"{100 * value / max(1e-9, sum(values)):3.0f}" for value in values)


def change(notes, times, step):
    """How different the harmony is in the two beats before and after each beat."""
    slot = lambda time: int(np.clip(time * 100, 0, len(notes) - 1))
    out = []
    for time in times:
        before = notes[slot(time - SPAN * step):slot(time) + 1].mean(0)
        after = notes[slot(time):slot(time + SPAN * step) + 1].mean(0)
        out.append(1 - float(before @ after / (np.linalg.norm(before) * np.linalg.norm(after) + 1e-9)))
    return np.array(out)


def attack(flux, times):
    return np.array([flux[max(0, int((t - 0.03) * 200)):int((t + 0.05) * 200) + 1].max(initial=0) for t in times])


def look(take, found, template):
    loaded = load({**take, "bar": 0}, found)
    beats, curve = loaded["beats"], slide(loaded["soft"], template - template.min())
    if not len(curve):
        return None
    pick = int(curve.argmax())
    rest = curve[np.abs(np.arange(len(curve)) - pick) > FINE * 0.75]
    z = (curve[pick] - rest.mean()) / rest.std()
    if z < GOOD_Z:
        return None
    zero, step = pick / FINE - template.min(), beats["times"][1] - beats["times"][0]
    start = beats["times"][0] + round(zero) * step
    data = np.load(OUT / f"{take['video']}.npz")
    near = np.arange(-AROUND, int(template.max()) + AROUND + 1)
    times = start + near * step
    inside = (times > 1) & (times < float(data["seconds"]) - 1)
    near, times = near[inside], times[inside]
    downs = np.concatenate([data[f"final{i}_downbeats"] for i in range(3)])
    downs = downs[(downs > times[0]) & (downs < times[-1])]
    tracker = np.bincount(np.round((downs - start) / step).astype(int) % 4, minlength=4)
    by_beat = lambda values: np.array([values[near % 4 == beat].mean() for beat in range(4)])
    chords = by_beat(change(data["chroma"], times, step) + change(data["bass"], times, step))
    return z, zero % 1, beats["bpm"], start, tracker, chords, by_beat(attack(data["kick"], times)), by_beat(attack(data["snare"], times))


for slug in sys.argv[1:] or HITS_AT:
    if not plan.get(slug):
        continue
    found, _ = spoken_hits(slug)
    template = np.array([beat for word in hits(slug) for beat in word])
    print(f"## {slug} {HITS_AT[slug][:34]}")
    votes, music = np.zeros(4), np.zeros(4)
    for take in plan[slug]:
        seen = look(take, found, template)
        if not seen:
            continue
        z, late, bpm, start, tracker, chords, kick, snare = seen
        votes, music = votes + tracker / max(1, tracker.sum()), music + chords / chords.sum()
        print(f"  {take['video'][:5]} z{z:4.1f} at{late:.2f} {bpm:.0f}bpm {start:6.1f}s | tracker {share(tracker)} | chords {share(chords)} | kick {share(kick)} | snare {share(snare)}", flush=True)
    print(f"  MEAN tracker {share(votes)} | chords {share(music)}", flush=True)
