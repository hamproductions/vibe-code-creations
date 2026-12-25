"""Run on Colab. The voices of a recording against the beats: python picture.py out.png <slug>:<video>:<from beat>:<to beat> ...

Needs takes.json from from_app.py. Shows what is called before and after a MIX, where a score alone can mislead.
"""
import json
import sys

import matplotlib
import numpy as np
import soundfile
from align import FRAME, OUT, VOCAB, grid

matplotlib.use("Agg")
import matplotlib.pyplot as plt

TAKES = json.loads(open("/content/takes.json").read())
LETTERS = {number: letter for letter, number in VOCAB.items() if len(letter) == 1 and letter.isalpha()}
SIZE, HOP, HEARD = 512, 80, 0.12


def beat_zero(take):
    """Second of beat 0 on the tracked beats, and the seconds per beat."""
    data = np.load(OUT / f"{take['video']}.npz")
    window = max(3, take["zero"] - 9), min(float(data["seconds"]) - 3, take["zero"] + 14)
    beats = grid(data, window, 2.0, take.get("bpm"))
    near = beats["times"][np.argmin(abs(beats["times"] - take["zero"]))]
    return data, near if abs(near - take["zero"]) < 0.12 else take["zero"], 60 / beats["bpm"]


jobs = [job.split(":") for job in sys.argv[2:]]
figure, axes = plt.subplots(len(jobs), 1, figsize=(19, 3.1 * len(jobs)), squeeze=False)
for axis, (slug, video, low, high) in zip(axes[:, 0], jobs):
    low, high = int(low), int(high)
    data, zero, spb = beat_zero(next(take for take in TAKES[slug] if take["video"].startswith(video)))
    sound, rate = soundfile.read(OUT / f"{next(t['video'] for t in TAKES[slug] if t['video'].startswith(video))}.voice.flac")
    first = max(0, int((zero + low * spb) * rate))
    part = sound[first:int((zero + high * spb) * rate)]
    beat = lambda second: (second - zero) / spb
    frames = np.array([np.abs(np.fft.rfft(part[at:at + SIZE] * np.hanning(SIZE))) for at in range(0, len(part) - SIZE, HOP)])
    level = 20 * np.log10(frames.T + 1e-4)[:130]
    axis.imshow(level, origin="lower", aspect="auto", cmap="magma", extent=[beat(first / rate), beat((first + len(part)) / rate), 0, 130 * rate / SIZE],
                vmin=np.percentile(level, 40), vmax=np.percentile(level, 99.7))
    axis.set(xlim=(low, high), xticks=np.arange(low, high + 1))
    axis.grid(axis="x", color="w", alpha=0.7)
    axis.set_title(f"{slug} {video} {60 / spb:.0f} BPM", loc="left", fontsize=9)
    last = ""
    for frame in range(int(first / rate / FRAME), min(len(data["voice"]), int((zero + high * spb) / FRAME))):
        chances = data["voice"][frame].astype(float)
        best = max(LETTERS, key=lambda number: chances[number])
        if np.exp(chances[best]) > HEARD and LETTERS[best] != last:
            last = LETTERS[best]
            axis.text(beat(frame * FRAME), 3600, last, color="cyan")
plt.tight_layout()
plt.savefig(sys.argv[1], dpi=62)
