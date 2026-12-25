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


def fit_tempo(beats, low=120.0, high=240.0, step=0.1):
    """Tempo and phase of the steady grid that most of these beats lie on. Faster grids fit anything, so they pay a little."""
    options = np.arange(low, high, step)
    turns = np.exp(2j * np.pi * beats[None] * options[:, None] / 60).mean(1)
    pick = int(np.argmax(np.abs(turns) - 0.0004 * options))
    return float(options[pick]), float(abs(turns[pick])), float((np.angle(turns[pick]) / (2 * np.pi)) % 1 * 60 / options[pick])


def song_tempo(beats, seconds):
    """These songs run to a click, so the usual tempo of 12 second pieces is the tempo of the song."""
    pieces = [beats[(beats >= t) & (beats < t + 12)] for t in np.arange(0, seconds, 12)]
    found = [fit_tempo(piece) for piece in pieces if len(piece) > 20]
    return float(np.median([bpm for bpm, focus, _ in found if focus > 0.9] or [bpm for bpm, *_ in found]))


def grid(data, window, margin=2.0, known=None):
    """Beats of the window on a steady tempo between 120 and 240, with the bar phase. `known` is a tempo checked by hand (tempo.py)."""
    a, b = window
    whole = margin >= 1
    reach = max(margin, 6.0) if whole else margin
    everything = np.concatenate([data[f"final{i}_beats"] for i in range(3)])
    near = everything[(everything > a - reach) & (everything < b + reach)]
    if known:
        bpm, focus, phase = fit_tempo(near, known * 0.995, known * 1.005, 0.02)
    elif whole:
        usual = song_tempo(everything, float(data["seconds"]))
        bpm, focus, phase = fit_tempo(near, usual * 0.99, usual * 1.01, 0.02)
    else:
        bpm, _, _ = fit_tempo(near)
        bpm, focus, phase = fit_tempo(near, bpm * 0.99, bpm * 1.01, 0.02)
    period = 60 / bpm
    first, last = int(np.ceil((a - margin - phase) / period)), int((b + margin - phase) / period)
    times = phase + np.arange(first, last + 1) * period
    flux, lags = data["drum_flux"], np.arange(-8, 9)
    inside = [t for t in times if 20 < t * 200 < len(flux) - 20]
    pulse = [np.mean([flux[int(round(t * 200)) + lag] for t in inside]) for lag in lags]
    times = times + lags[int(np.argmax(pulse))] / 200
    downs = np.concatenate([data[f"final{i}_downbeats"] for i in range(3)])
    downs = downs[(downs > a - reach) & (downs < b + reach)]
    votes = np.bincount(np.round((downs - times[0]) / period).astype(int) % 4, minlength=4)
    off = (near - phase) / period
    return {"times": times, "bpm": bpm, "phase": int(votes.argmax()), "phase_votes": votes.tolist(), "agree": focus,
            "jitter_ms": float(np.median(np.abs(off - np.round(off))) * period * 1000)}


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


def loudness(data, beats):
    """For every 1/12 beat: how loud the voices are, and how sharply they start, against the rest of the window."""
    times, level = beats["times"], data["voice_level"]
    fine = np.interp(np.arange(0, (len(times) - 1) * FINE + 1) / FINE, np.arange(len(times)), times)
    at = lambda shift: np.interp(fine + shift, np.arange(len(level)) / 200, level)
    now, rise = (at(0.02) + at(0.06)) / 2, (at(0.03) + at(0.08)) / 2 - (at(-0.05) + at(-0.09)) / 2
    scale = lambda x: np.clip((x - np.median(x)) / (np.percentile(x, 90) - np.percentile(x, 10) + 1e-6) * 2, -2, 1.5)
    return scale(now), scale(rise)


def support(proof, found, loud=None):
    """Evidence of every mora at every fine slot: its vowel, its consonant just before, and a voice being there at all."""
    out = np.zeros((len(found), len(proof)))
    for k, (*_, letters) in enumerate(found):
        vowel = [c for c in letters if c in VOWELS] or [letters[-1]]
        out[k] = proof[:, VOCAB[vowel[-1]]]
        consonant = [c for c in letters if c not in VOWELS]
        if consonant and consonant[0] != vowel[-1]:
            lead = np.maximum(proof[:, VOCAB[consonant[0]]], np.roll(proof[:, VOCAB[consonant[0]]], 1))
            out[k] += 0.6 * np.maximum(lead, np.roll(lead, 2))
        if loud is not None:
            fresh = k == 0 or found[k][:2] != found[k - 1][:2]
            out[k] += 0.7 * loud[0] + (0.7 if fresh else 0.3) * loud[1]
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
    gain = support(evidence(data, beats), found, loudness(data, beats))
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
