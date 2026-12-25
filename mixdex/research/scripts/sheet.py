"""Run on Colab. Draw the voices of a recording with bar lines, the letters heard, and the measured syllables on top."""
import json
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import soundfile
import torch
import torchaudio
from align import OUT, VOCAB, grid
from spoken import morae

LETTER = {k: c for c, k in VOCAB.items()}
ROMAN = lambda kana: next((letters for _, letters in morae(kana)), kana)


def sheet(target, take, template=None, found=None, zero=None, bars=4, dpi=58):
    data = np.load(OUT / f"{take['video']}.npz")
    beats = grid(data, take["window"], take["margin"])
    times, period = beats["times"], 60 / beats["bpm"]
    sound, rate = soundfile.read(OUT / f"{take['video']}.voice.flac")
    if zero is None:
        zero = next(times[n] for n in range(len(times)) if (n - beats["phase"]) % 4 == 0 and times[n] >= take["window"][0] - period * 4)
        length = (take["window"][1] - zero) / period
    else:
        length = max(template) + 3
    count = int(np.ceil(length / (4 * bars)))
    figure, axes = plt.subplots(count, 1, figsize=(17, 2.7 * count), squeeze=False)
    heard = np.maximum(data["voice"], data["mix"].astype(float) - 0.7).astype(float)
    for r, axis in enumerate(axes[:, 0]):
        start = zero + (r * 4 * bars - 1) * period
        end = start + period * (4 * bars + 1.5)
        from_ = max(0, start)
        part = torch.tensor(sound[int(from_ * rate):int(end * rate)], dtype=torch.float32)
        mel = torchaudio.transforms.MelSpectrogram(rate, 1024, hop_length=128, n_mels=70, f_min=150, f_max=5500)(part).numpy()
        mel = np.log(mel + 2e-4 * mel.max())
        axis.imshow(mel, origin="lower", aspect="auto", extent=[from_, from_ + len(part) / rate, 0, 70], cmap="gray_r", vmin=np.percentile(mel, 35))
        for i in range(int(from_ * 50), min(len(heard), int(end * 50))):
            for c in np.flatnonzero(heard[i] > np.log(0.15)):
                if c > 3 and heard[i, c] >= heard[max(0, i - 3):i + 4, c].max():
                    vowel = LETTER[c] in "aiueo"
                    axis.text(i * 0.02, 72 if vowel else 80, LETTER[c], ha="center", fontsize=10, color="b" if vowel else "g")
        for n in range(-1, 4 * bars + 2):
            at = zero + (r * 4 * bars + n) * period
            axis.axvline(at, c="r", lw=2 if n % 4 == 0 else 0.6, ls="-" if n % 4 == 0 else "--")
            axis.text(at, -9, f"{r * bars + n // 4 + 1}" if n % 4 == 0 else f".{n % 4 + 1}", ha="center", fontsize=9, color="r")
        for place, item in zip(template if template is not None else [], found or []):
            at = zero + place * period
            if start <= at <= end:
                axis.plot([at, at], [88, 95], c="k", lw=2.2 if item[2] == 0 else 1)
                axis.text(at, 97, ROMAN(item[3]), ha="left", fontsize=11, weight="bold" if item[2] == 0 else "normal")
        axis.set(xlim=(start, end), ylim=(0, 108), xticks=[], yticks=[])
    axes[0, 0].set_title(f"{target} | {take['video']} | bar 1 at {zero:.2f}s | {beats['bpm']:.1f} BPM", fontsize=11)
    plt.tight_layout()
    plt.savefig(f"/content/sheet-{target}.png", dpi=dpi)
    plt.close(figure)


if __name__ == "__main__":
    plan = json.loads(open("/content/plan.json").read())
    for job in sys.argv[1:]:
        slug, index = job.split(":")
        report = json.loads((OUT / f"verified-{slug}.json").read_text())
        sheet(f"{slug}-{index}", plan[slug][int(index)], report["template"], report["found"], report["takes"][int(index)]["zero_s"])
