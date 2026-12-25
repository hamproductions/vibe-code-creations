"""Run on Colab. Find a MIX in recordings and place every mora on the beat.

The crowd is noisy, so letters are not read one recording at a time. The letter probabilities are first
expressed as evidence per slot of the beat grid, and the best path through the grid is searched. Recordings of
the same MIX can then be added up, slot by slot, before the search is repeated.
"""
import json
import sys
from pathlib import Path

import numpy as np
from spoken import morae, rows

OUT = Path("/content/out")
FRAME = 0.02
FINE = 12
SLOT = 4
VOWELS = "aiueo"
VOCAB = json.loads((OUT / "vocab.json").read_text())
MAX_GAP = 20


def sounds(slug, only=None, name=None):
    """[(row, word, mora, kana, letters)] for every mora that has a sound of its own."""
    found = []
    for r, row in enumerate(rows(slug)):
        if only and r not in only:
            continue
        for w, word in enumerate(row):
            if word == "+":
                continue
            found += [(r, w, m, kana, letters) for m, (kana, letters) in enumerate(morae(word.replace("@", name or ""))) if letters]
    return found


def grid(data, window, margin=2.0):
    """Beats inside the window as a function beat number -> time, at 120 to 240 beats a minute."""
    a, b = window
    tracked = [data[f"final{i}_beats"] for i in range(3)]
    near = [t[(t > a - margin) & (t < b + margin)] for t in tracked]
    base = near[0]
    step = np.median(np.diff(base))
    index = np.concatenate([[0], np.cumsum(np.maximum(1, np.round(np.diff(base) / step)))]).astype(int)
    agree = [np.mean([np.min(np.abs(other - t)) < 0.045 for t in base]) if len(other) else 0 for other in near[1:]]
    close = [np.argsort(np.abs(index - i))[:max(5, int((np.abs(index - i) <= 6).sum()))] for i in index]
    smooth = np.array([np.polyval(np.polyfit(index[k], base[k], 1), i) for i, k in zip(index, close)])
    factor = 1
    while 60 / step * factor < 120:
        factor *= 2
    numbers = np.arange(index[0] * factor, index[-1] * factor + 1)
    times = np.interp(numbers / factor, index, smooth)
    flux, lags = data["drum_flux"], np.arange(-10, 11)
    inside = [t for t in times if 20 < t * 200 < len(flux) - 20]
    pulse = [np.mean([flux[int(round(t * 200)) + lag] for t in inside]) for lag in lags]
    times = times + lags[int(np.argmax(pulse))] / 200
    downs = np.concatenate([data[f"final{i}_downbeats"] for i in range(3)])
    downs = downs[(downs > a - margin) & (downs < b + margin)]
    votes = np.bincount(np.array([int(np.argmin(np.abs(times - d))) % 4 for d in downs], int), minlength=4)
    return {"times": times, "bpm": 60 / (np.polyfit(np.arange(len(times)), times, 1)[0]), "phase": int(votes.argmax()), "phase_votes": votes.tolist(),
            "agree": float(np.mean(agree)), "jitter_ms": float(np.median(np.abs(base - smooth)) * 1000)}


def evidence(data, beats, blend=0.5):
    """For every 1/12 beat and letter: how much more likely the letter is than usual in this recording."""
    voice, mix = data["voice"].astype(np.float32), data["mix"].astype(np.float32)
    size = min(len(voice), len(mix))
    logp = np.maximum(voice[:size], mix[:size] + np.log(blend))
    times = beats["times"]
    fine = np.interp(np.arange(0, (len(times) - 1) * FINE + 1) / FINE, np.arange(len(times)), times)
    a, b = int(max(0, times[0] / FRAME)), int(times[-1] / FRAME)
    usual = np.log(np.exp(logp[a:b]).mean(0) + 1e-4)
    level = np.stack([np.interp(fine, np.arange(size) * FRAME, logp[:, c]) for c in range(logp.shape[1])], 1)
    half = max(1, round(0.03 / np.median(np.diff(fine))))
    spread = np.max(np.stack([np.roll(level, s, 0) for s in range(-half, half + 1)]), 0)
    return np.clip(spread - usual, -2.5, 4.0)


def support(proof, found):
    """Evidence of every mora at every fine slot: its vowel, and its consonant just before."""
    out = np.zeros((len(found), len(proof)))
    for k, (*_, letters) in enumerate(found):
        vowel = [c for c in letters if c in VOWELS] or [letters[-1]]
        out[k] = proof[:, VOCAB[vowel[-1]]]
        consonant = [c for c in letters if c not in VOWELS]
        if consonant and consonant[0] != vowel[-1]:
            lead = np.maximum(proof[:, VOCAB[consonant[0]]], np.roll(proof[:, VOCAB[consonant[0]]], 1))
            out[k] += 0.6 * np.maximum(lead, np.roll(lead, 2))
    return out


def search(gain, found, coarse=FINE // SLOT, shift=0):
    """Best places for all morae on quarter-beat slots. Long silences and rushed syllables cost a little."""
    slots = gain[:, shift::coarse]
    count, size = slots.shape
    gaps = np.arange(1, MAX_GAP + 1)
    best, back = slots[0].copy(), np.zeros((count, size), int)
    for k in range(1, count):
        fresh_word = found[k][:2] != found[k - 1][:2]
        price = 0.10 * gaps + (0.0 if fresh_word else 0.25 * np.maximum(0, gaps - 2)) + np.where(gaps == 1, 0.2, 0)
        options = np.full((MAX_GAP, size), -1e9)
        for g in gaps:
            options[g - 1, g:] = best[:-g] - price[g - 1]
        back[k] = options.argmax(0)
        best = options.max(0) + slots[k]
    end = int(best.argmax())
    places = [end]
    for k in range(count - 1, 0, -1):
        places.append(places[-1] - gaps[back[k][places[-1]]])
    return float(best.max()) / count, np.array(places[::-1]) * coarse + shift


def polish(gain, places, reach=3):
    """Exact place of every mora in 1/12 beat, near its slot."""
    exact = []
    for k, at in enumerate(places):
        spots = np.arange(max(0, at - reach), min(gain.shape[1], at + reach + 1))
        weight = np.exp(gain[k][spots] - gain[k][spots].max())
        exact.append(float((spots * weight).sum() / weight.sum()) / FINE)
    return np.array(exact)


def locate(name, slug, window, only=None, oshi=None, decoys=12, seed=0):
    data = np.load(OUT / f"{name}.npz")
    beats = grid(data, window)
    found = sounds(slug, only, oshi)
    gain = support(evidence(data, beats), found)
    score, places = search(gain, found)
    rng, fake = np.random.default_rng(seed), []
    for _ in range(decoys):
        fake.append(search(gain[rng.permutation(len(found))], found)[0])
    return {"name": name, "slug": slug, "window": window, "found": found, "gain": gain, "beats": beats, "score": score, "places": places,
            "exact": polish(gain, places), "z": (score - np.mean(fake)) / (np.std(fake) + 1e-6), "decoy": float(np.mean(fake)), "decoy_top": float(np.max(fake))}


def show(result):
    beats, exact, found = result["beats"], result["exact"], result["found"]
    first = np.floor(result["places"][0] / FINE)
    first -= (first - beats["phase"]) % 4
    print(f"\n{result['name']} {result['slug']} score {result['score']:.2f} decoy {result['decoy']:.2f} top {result['decoy_top']:.2f} z {result['z']:.1f} bpm {beats['bpm']:.1f} agree {beats['agree']:.2f} votes {beats['phase_votes']} jitter {beats['jitter_ms']:.0f}ms start {np.interp(first, np.arange(len(beats['times'])), beats['times']):.2f}s")
    text, line, last = rows(result["slug"]), "", None
    for (r, w, m, kana, _), at, slot in zip(found, exact, result["places"]):
        if last != r:
            line += f"\n   row {r}: "
        if (last, None) != (r, None) or m == 0:
            line += " "
        line += f"{kana}{at - first:.2f} "
        last = r
    print(line)


if __name__ == "__main__":
    for job in sys.argv[1:]:
        name, slug, a, b = job.split(",")
        show(locate(name, slug, (float(a), float(b))))
