"""Run on Colab. Read how the crowd's pitch moves: for every hit, its height at the start and at the end, in semitones."""
import json
import sys

import numpy as np
import pyworld
import soundfile
from align import FINE, OUT
from consensus import load
from hits import HITS_AT, hits
from spoken import bunched, morae, rows
from verify import best_bar

STARTER = [("シャー", [-4.0]), ("イクゾー", [-1.75, -1.5, -1.0])]
plan = json.loads(open("/content/check.json").read())
out = {}


def pitch(video, start, end):
    sound, rate = soundfile.read(OUT / f"{video}.voice.flac")
    first = max(0, int(start * rate))
    found, times = pyworld.harvest(sound[first:int(end * rate)].astype(np.float64), rate, f0_floor=110, f0_ceil=620, frame_period=5)
    return np.where(found > 0, 12 * np.log2(np.maximum(found, 1) / 220), np.nan), times + first / rate


for slug in [s for s in plan if s in HITS_AT]:
    found, beats, spans, n = [], [], [], 0
    words = [(r, w, word) for r, row in enumerate(rows(slug)) for w, word in enumerate(row) if word not in "+@"]
    for (r, w, word), places in zip(words, hits(slug)):
        k = 0
        for m, (kana, letters) in enumerate(morae(word)):
            if letters and m not in bunched(word):
                found.append((r, w, m, kana, letters))
                beats.append(places[k])
                k += 1
    template = np.array(beats)
    extra = [b for _, places in STARTER for b in places] if slug in ("standard", "japanese") else []
    ask = np.array([*extra, *beats])
    ends = np.minimum(np.append(ask[1:], ask[-1] + 2), ask + 1.6)
    curves = []
    for take in plan[slug]:
        loaded = load(take, found)
        zero, z, *_ = best_bar(loaded, template)
        if z < 2.4:
            continue
        times = loaded["beats"]["times"]
        at = lambda beat: np.interp(zero / FINE + beat, np.arange(-40, len(times) + 40), times[0] + (np.arange(-40, len(times) + 40)) * (times[1] - times[0]))
        height, clock = pitch(take["video"], at(ask[0]) - 0.2, at(ends[-1]) + 0.2)
        rowsof = []
        for start, end in zip(ask, ends):
            a, b = at(start), at(end)
            part = lambda lo, hi: height[(clock >= lo) & (clock < hi)]
            head, tail = part(a + 0.01, a + min(0.13, (b - a) * 0.6)), part(b - min(0.14, (b - a) * 0.5), b - 0.02)
            rowsof.append([np.nanmedian(x) if np.isfinite(x).sum() >= 4 else np.nan for x in (head, tail)])
        curve = np.array(rowsof)
        middle = np.nanmedian(curve)
        curve = curve - middle
        curve = curve - 12 * np.round(curve / 12 * 0.85)
        curves.append(np.where(np.abs(curve) > 8, np.nan, curve))
    if not curves:
        print(slug, "no pitch")
        continue
    stack = np.array(curves)
    centre = np.nanmedian(stack, 0)
    known = np.isfinite(centre).mean()
    flat = centre.reshape(-1)
    spots = np.flatnonzero(np.isfinite(flat))
    flat = np.interp(np.arange(len(flat)), spots, flat[spots])
    agree = float(np.nanmedian(np.abs(stack - centre))) if len(curves) > 1 else None
    out[slug] = {"takes": len(curves), "known": round(float(known), 2), "apart": agree and round(agree, 2), "starter": len(extra), "curve": [[round(float(x), 2) for x in pair] for pair in flat.reshape(-1, 2)]}
    print(slug, "videos", len(curves), "read", out[slug]["known"], "apart", out[slug]["apart"], " ".join(f"{a:+.0f}{b:+.0f}" for a, b in out[slug]["curve"][:14]))
(OUT / "melody.json").write_text(json.dumps(out))
