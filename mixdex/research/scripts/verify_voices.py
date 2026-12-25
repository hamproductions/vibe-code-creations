"""Run on Colab. Listen to the VOICEVOX files: is every syllable there, and does its vowel fall on the measured beat?"""
import json
import subprocess
import sys

import numpy as np
import torch
from align import FRAME, OUT, VOCAB
from spoken import morae
from transformers import Wav2Vec2ForCTC

model = Wav2Vec2ForCTC.from_pretrained("MahmoudAshraf/mms-300m-1130-forced-aligner").cuda().eval()
rhythms = json.loads((OUT / "rhythms.json").read_text())
for slug in sys.argv[1:] or [s for s, r in rhythms.items() if r]:
    line = [slug]
    for speed in (50, 75, 100):
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"/content/voices/{slug}-{speed}.m4a", "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
        sound = torch.tensor(np.frombuffer(raw, np.float32).copy())
        with torch.inference_mode():
            heard = model(((sound - sound.mean()) / sound.std())[None].cuda()).logits[0].softmax(-1).cpu().numpy()
        usual = heard.mean(0)
        beat, lags, found = 60 / (rhythms[slug]["bpm"] * speed / 100), [], 0
        count = 0
        for word in [*rhythms[slug]["words"], *rhythms[slug].get("ending", {}).get("words", [])]:
            for (_, letters), at in zip(morae(word["text"]), word["at"]):
                vowel = [c for c in letters if c in "aiueo"]
                if at is None or not vowel:
                    continue
                count += 1
                time = (at + rhythms[slug]["lead"]) * beat
                a, b = int((time - 0.12) / FRAME), int((time + 0.2) / FRAME)
                part = heard[max(0, a):b, VOCAB[vowel[0]]]
                if len(part) and part.max() > max(0.1, 2 * usual[VOCAB[vowel[0]]]):
                    found += 1
                    lags.append((max(0, a) + int(part.argmax())) * FRAME - time)
        line.append(f"{speed}%: {found}/{count} lag {np.median(lags) * 1000:.0f}ms p90 {np.percentile(np.abs(np.array(lags) - np.median(lags)), 90) * 1000:.0f}ms")
    print(" | ".join(line), flush=True)
