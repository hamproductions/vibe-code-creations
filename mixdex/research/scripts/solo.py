"""Run on Colab. Test a rhythm on a clip where somebody calls the MIX, with or without music: python solo.py <slug> ...

The tempo is free, so no beat tracker is needed: every tempo and every start is tried, and the letters heard decide. After that every word may move by itself.
all.json holds the rhythms to try, also those written.py leaves out. solo.json holds the clips: {slug: [{"video", "from", "to", "bpm", "at"}]}, where "at"
is another rhythm to try: [[word, "0 0.5 1"]]. Words that stay where they were laid confirm the rhythm. --fit moves words and their sounds until they fit.
Take a rhythm only with z >= 2.4, three words in four in their place, and captions or a title that name the MIX.
"""
import json
import sys
from multiprocessing import Pool

import numpy as np
from align import FRAME, OUT, VOCAB, VOWELS, fit_tempo
from spoken import bunched, morae

RHYTHMS = json.load(open("/content/all.json"))
JOBS = json.load(open("/content/solo.json"))


def spread(x, reach):
    return np.max(np.stack([np.roll(x, s, 0) - 0.08 * abs(s) for s in range(-reach, reach + 1)]), 0)


def hearing(data, a, b):
    """For every frame and letter how much more likely it is than usual here, and how sharply the voice starts."""
    size = min(len(data["voice"]), len(data["mix"]))
    logp = np.maximum(data["voice"][:size], data["mix"][:size] + np.log(0.5)).astype(np.float32)[int(a / FRAME) : int(b / FRAME)]
    usual = np.log(np.exp(logp).mean(0) + 1e-3)
    level = np.interp(np.arange(len(logp)) * FRAME + a, np.arange(len(data["voice_level"])) / 200, data["voice_level"])
    level = np.clip((level - np.median(level)) / (np.percentile(level, 90) - np.percentile(level, 10) + 1e-6) * 2, -2, 1.5)
    return np.clip(spread(logp - usual, 2), -2.5, 4), level


def support(proof, level, letters, opens):
    vowel = ([c for c in letters if c in VOWELS] or [letters[-1]])[-1]
    out = proof[:, VOCAB[vowel]].copy()
    consonant = [c for c in letters if c not in VOWELS and c in VOCAB]
    if consonant:
        lead = proof[:, VOCAB[consonant[0]]]
        out += 0.6 * np.maximum(np.roll(lead, 2), np.roll(lead, 4))
    rise = np.roll(level, -2) - np.roll(level, 3)
    return out + 0.5 * level + (0.6 if opens else 0.2) * np.clip(rise, -1.5, 1.5)


def words_of(slug, job):
    if "at" in job:
        return [(text, [float(x) for x in at.split()]) for text, at in job["at"]]
    return [(w["text"], w["at"]) for w in RHYTHMS[slug]["words"] if w["token"] >= 0]


def laid(words):
    """[(text, heads, beats)] of the sounds that are hit."""
    out = []
    for text, at in words:
        parts = morae(text)
        heads = [m for m, (_, letters) in enumerate(parts) if letters and m not in bunched(text)]
        at = [x for x in at if x is not None]
        out.append([text, [parts[m][1] for m in heads], np.array(at[: len(heads)], float)])
    return out


def shapes(at):
    n = len(at)
    if n == 1:
        return [np.zeros(1)]
    even = [np.arange(n) * step for step in (0.25, 1 / 3, 0.5, 0.75, 1.0)]
    more = {2: [[0, 1.5]], 3: [[0, 0.5, 0.75], [0, 0.25, 0.75], [0, 0.5, 1.5], [0, 1, 1.5]], 4: [[0, 0.5, 0.75, 1.25], [0, 0.5, 1.5, 2], [0, 1, 1.5, 2]], 5: [[0, 0.25, 0.5, 1, 1.25], [0, 0.5, 1, 1.25, 1.5]]}.get(n, [])
    return [at - at[0], *even, *map(np.array, more)]


def whole(gains, words, low, high, step=0.5):
    beats = np.concatenate([w[2] for w in words]); first, size, best = beats.min(), gains.shape[1], []
    for bpm in np.arange(low, high, step):
        at = np.round((beats - first) * 60 / bpm / FRAME).astype(int); room = size - at.max()
        if room < 10:
            continue
        curve = np.mean([gains[k, x : x + room] for k, x in enumerate(at)], 0); t = int(curve.argmax())
        best.append((float(curve[t]), float(bpm), t, float((curve[t] - curve.mean()) / (curve.std() + 1e-6))))
    return max(best) if best else None, best


def one(task):
    slug, job, fit = task
    data = np.load(OUT / f"{job['video']}.npz")
    a, b = job.get("from", 0), min(job.get("to", 999), float(data["seconds"]))
    proof, level = hearing(data, a, b)
    words = laid(words_of(slug, job))
    gains = np.array([support(proof, level, letters, n == 0) for _, sounds, at in words for n, letters in enumerate(sounds[: len(at)])])
    low, high = (job["bpm"] * 0.97, job["bpm"] * 1.03) if job.get("bpm") else (125, 225)
    top, every = whole(gains, words, low, high)
    if not top:
        return slug, job, None
    first_try = top
    rounds, log = (4 if fit else 1), {}
    edges = np.cumsum([0] + [len(w[2]) for w in words]); size = gains.shape[1]
    for turn in range(rounds):
        _, bpm, t, _ = top; first = min(w[2][0] for w in words); spb = 60 / bpm; moved = []; fresh = []
        for w, (text, sounds, at) in enumerate(words):
            ks = np.arange(edges[w], edges[w + 1]); value = lambda beats: np.mean([gains[k, min(size - 1, max(0, int(round(t + (x - first) * spb / FRAME))))] for k, x in zip(ks, beats)])
            here = value(at); options = [(here, 0.0, 0)]
            floor = fresh[-1][-1] + 0.2 if fresh else -9; roof = words[w + 1][2][0] - 0.2 if w + 1 < len(words) else 999
            for n, shape in enumerate(shapes(at) if fit else [at - at[0]]):
                for s in np.arange(-18, 19) / 12:
                    new = at[0] + s + shape
                    if fit and (new[0] < floor or new[-1] > roof + 1.5):
                        continue
                    options.append((value(new) - 0.15 * abs(s) - (0.25 if n else 0), s, n))
            v, s, n = max(options); moved.append([text, at, round(float(s), 2), round(float(v - here), 1), round(float(here), 1)])
            fresh.append(at[0] + s + (shapes(at)[n] if fit else at - at[0]) if v - here > 0.4 else at)
        if fit and turn < rounds - 1:
            words = [[text, sounds, np.array(at)] for (text, sounds, _), at in zip(words, fresh)]
            top, _ = whole(gains, words, bpm * 0.985, bpm * 1.015, 0.25)
    score, bpm, t, z = top; first = min(w[2][0] for w in words); zero = a + t * FRAME - first * 60 / bpm
    other = max([x for x in every if abs(x[1] / first_try[1] - 1) > 0.06 or abs(x[2] - first_try[2]) > 25] or [(0, 0, 0, 0)])
    near = np.concatenate([data[f"final{i}_beats"] for i in range(3)]); last = max(w[2][-1] for w in words)
    near = near[(near > zero - 2) & (near < zero + last * 60 / bpm + 2)]
    song = fit_tempo(near, 120, 230) if len(near) > 20 else (0, 0, 0)
    off = ((zero - song[2]) * song[0] / 60 + 0.5) % 1 - 0.5 if song[1] > 0.8 else None
    return slug, job, {"score": round(score, 2), "z": round(z, 2), "z0": round(first_try[3], 2), "other": round(other[0], 2), "bpm": round(bpm, 1), "zero": round(zero, 2), "song": [round(song[0], 1), round(song[1], 2)], "off": None if off is None else round(float(off), 2), "words": moved}


if __name__ == "__main__":
    fit = "--fit" in sys.argv
    tasks = [(s, j, fit) for s in ([x for x in sys.argv[1:] if x != "--fit"] or JOBS) for j in JOBS.get(s, []) if (OUT / f"{j['video']}.npz").exists()]
    keep = OUT / ("solo_fit.json" if fit else "solo.json"); kept = json.loads(keep.read_text()) if keep.exists() else {}
    with Pool(2) as pool:
        for slug, job, r in pool.imap(one, tasks):
            if r:
                kept[f"{slug} {job['video'][:-2]}"] = {**r, "words": [[w[0], [round(float(x), 2) for x in w[1]], *w[2:]] for w in r["words"]]}; keep.write_text(json.dumps(kept, ensure_ascii=False))
            if not r:
                print("SHORT", slug, job["video"]); continue
            print(f"{slug} {job['video'][:-2]} z{r['z']} (first {r['z0']}) score {r['score']} next {r['other']} | {r['bpm']} bpm from {r['zero']} s | song {r['song']} off {r['off']}")
            show = lambda t, at, s, g, v: (f"{t}[" + " ".join(f"{x:.2f}".rstrip("0").rstrip(".") for x in at) + "]" if fit else f"{t}@{at[0]:g}" + (f"[{s:+g} {g}]" if abs(s) >= 0.25 and g > 0.4 else "")) + ("?" if v < 0.3 else "")
            print("   " + " ".join(show(*w) for w in r["words"]), flush=True)
    print("SOLO_END")
