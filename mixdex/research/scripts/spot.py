"""Run on Colab. Find where a MIX is chanted inside long videos: python spot.py <slug,slug> <video> ...

Slides a window over the letter probabilities. A place counts when the words of the MIX read there better than the same syllables in random order.
"""
import random
import sys

import numpy as np
import torch
import torchaudio
from align import FRAME, OUT, VOCAB
from spoken import morae, rows

HOP, SHUFFLES, LINES = 0.75, 6, 4
SPEED = (0.17, 0.25)


def score(piece, text):
    path, scores = torchaudio.functional.forced_align(piece[None], torch.tensor([text], dtype=torch.int32), blank=0)
    return float(scores[0].sum()) / len(text)


for video in sys.argv[2:]:
    data = np.load(OUT / f"{video}.npz")
    logs = torch.tensor(np.logaddexp(data["voice"], data["mix"]).astype(np.float32)) - float(np.log(2))
    for slug in sys.argv[1].split(","):
        parts = [letters for row in rows(slug)[:LINES] for word in row if word not in "+@" for _, letters in morae(word) if letters]
        dice = random.Random(1)
        texts = [parts] + [dice.sample(parts, len(parts)) for _ in range(SHUFFLES)]
        texts = [[VOCAB[c] for part in text for c in part] for text in texts]
        found = []
        for speed in SPEED:
            size = int(len(parts) * speed / FRAME)
            for at in range(0, max(1, len(logs) - size), int(HOP / FRAME)):
                piece = logs[at:at + size]
                if len(piece) < 2 * len(texts[0]):
                    continue
                real, *mixed = [score(piece, text) for text in texts]
                found.append(((real - np.mean(mixed)), at * FRAME, speed))
        found.sort(reverse=True)
        spread, tops = np.std([f[0] for f in found]) + 1e-6, []
        for gain, at, _ in found:
            if all(abs(at - other) > 5 for _, other in tops):
                tops.append((gain, at))
            if len(tops) == 4:
                break
        print(f"{video} {slug:<12} " + "  ".join(f"{int(at // 60)}:{at % 60:04.1f} +{gain:.2f} z{gain / spread:.1f}" for gain, at in tops), flush=True)
