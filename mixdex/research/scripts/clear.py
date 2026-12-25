"""Run on Colab. Words that are a hoarse noise instead of a voice: python clear.py <folder with m4a>

A voice repeats itself 130 to 1000 times a second and noise does not. Short gaps are normal, they are s, k, h and ch.
"""
import json
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

RATE, FRAME, HOP = 16000, 640, 160
VOICED, LONGEST, SHARE = 0.72, 0.14, 0.3
FOLDER = Path(sys.argv[1] if len(sys.argv) > 1 else "/content/voices")
RHYTHMS = json.loads(Path("/content/out/rhythms.json").read_text())


def repeats(sound):
    """For every 10 ms: how well the sound repeats itself, and its level."""
    window = np.hanning(FRAME)
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(sound, (0, FRAME)), FRAME)[::HOP] * window
    same = lambda x: np.fft.irfft(np.abs(np.fft.rfft(x, 2048)) ** 2)[..., :200]
    curve = same(frames)
    return (curve / (curve[:, :1] + 1e-9) / (same(window) / same(window)[0]).clip(0.1))[:, 16:125].max(1), np.sqrt((frames ** 2).mean(1))


def listen(job):
    slug, speed = job
    item = RHYTHMS[slug]
    words = [*item["words"], *item.get("ending", {}).get("words", [])]
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", FOLDER / f"{slug}-{speed}.m4a", "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-"], capture_output=True, check=True).stdout
    clear, level = repeats(np.frombuffer(raw, np.float32).astype(float))
    top, spb, found = np.percentile(level[level > 0.01], 80), 60 / (item["bpm"] * speed / 100), []
    beats = [[at for at in word["at"] if at is not None] for word in words]
    for n, word in enumerate(words):
        until = beats[n + 1][0] if n + 1 < len(words) else beats[n][-1] + 2
        spots = np.arange(int((beats[n][0] + item["lead"]) * spb * 100), min(int((until + item["lead"]) * spb * 100), len(level)))
        loud = spots[level[spots] > 0.3 * top]
        if len(loud) < 6:
            continue
        run = longest = 0
        for spot in loud:
            run = run + 1 if clear[spot] < VOICED else 0
            longest = max(longest, run)
        found.append((longest / 100, float((clear[loud] < VOICED).mean()), float(np.median(clear[loud])), slug, speed, word["text"]))
    return found


if __name__ == "__main__":
    jobs = [(slug, speed) for slug in RHYTHMS for speed in (100, 75, 50) if (FOLDER / f"{slug}-{speed}.m4a").exists()]
    with ProcessPoolExecutor(2) as pool:
        words = [word for part in pool.map(listen, jobs) for word in part]
    for longest, share, clear, slug, speed, text in sorted(words, reverse=True):
        if longest >= LONGEST and share > SHARE:
            print(f"{text} {slug} {speed}%: {longest:.2f} s without a voice, clear {clear:.2f}")
    print(len(words), "words checked")
