"""Is the sound on the beat the loud one? python stress.py <folder with the voices> <rhythms.json>

Counts the pairs of sounds, the first on a beat and the second right behind it, where the second one is louder.
"""
import json
import math
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

RATE, WINDOW, STEP = 8000, 240, 80


def loudest(samples):
    return max((math.sqrt(float(np.mean(samples[n : n + WINDOW] ** 2))) for n in range(0, max(1, len(samples) - WINDOW), STEP)), default=0) if len(samples) else 0


def pairs(path, rhythm):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(RATE), "-"], capture_output=True, check=True).stdout
    sound, beat, found = np.frombuffer(raw, np.int16).astype(float), 60 / rhythm["bpm"], []
    for word in rhythm["words"]:
        at = [one for one in word["at"] if one is not None]
        ends = [min(after, one + 0.5) for one, after in zip(at, [*at[1:], at[-1] + 0.5])]
        level = [loudest(sound[int((one + rhythm["lead"]) * beat * RATE) : int((end + rhythm["lead"]) * beat * RATE)]) for one, end in zip(at, ends)]
        found += [(level[n] / (level[n + 1] + 1), word["text"]) for n in range(len(at) - 1) if at[n] % 1 == 0 and at[n + 1] % 1 and at[n + 1] - at[n] < 1]
    return found


if __name__ == "__main__":
    folder, rhythms = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text())
    slugs = [slug for slug in rhythms if (folder / f"{slug}-100.m4a").exists()]
    with ProcessPoolExecutor(3) as pool:
        rows = [(ratio, slug, text) for slug, found in zip(slugs, pool.map(pairs, [folder / f"{slug}-100.m4a" for slug in slugs], [rhythms[slug] for slug in slugs])) for ratio, text in found]
    behind = sorted(row for row in rows if row[0] < 0.95)
    print(len(slugs), "files,", len(rows), "pairs, louder behind the beat:", len(behind), f"({100 * len(behind) / len(rows):.0f}%)")
    print("\n".join(f"{ratio:.2f} {slug} {text}" for ratio, slug, text in behind[:20]))
