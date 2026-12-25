"""Run on Colab. For every recording: split stems, track beats, and store letter probabilities of the voices."""
import json
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import soundfile
import torch
import torchaudio
from beat_this.inference import File2Beats
from demucs.apply import apply_model
from demucs.pretrained import get_model
from transformers import AutoProcessor, Wav2Vec2ForCTC

ALIGNER = "MahmoudAshraf/mms-300m-1130-forced-aligner"
RATE = 44100
SOURCE, OUT = Path("/content/audio"), Path("/content/out")
OUT.mkdir(exist_ok=True)
device = "cuda" if torch.cuda.is_available() else "cpu"
torch.set_num_threads(8)

separator = get_model("htdemucs").to(device).eval()
processor = AutoProcessor.from_pretrained(ALIGNER)
aligner = Wav2Vec2ForCTC.from_pretrained(ALIGNER).to(device).eval()
trackers = {name: File2Beats(checkpoint_path=name, device=device, dbn=False) for name in ("final0", "final1", "final2")}

(OUT / "vocab.json").write_text(json.dumps(processor.tokenizer.get_vocab()))


def letters(mono16):
    mono16 = (mono16 - mono16.mean()) / (mono16.std() + 1e-7)
    size, pad, parts = 20 * 16000, 2 * 16000, []
    padded = np.pad(mono16, (pad, pad + size))
    for start in range(0, len(mono16), size):
        piece = torch.tensor(padded[start:start + size + 2 * pad], dtype=torch.float32)[None].to(device)
        with torch.inference_mode():
            logits = aligner(piece).logits[0].log_softmax(-1).cpu().numpy()
        parts.append(logits[pad // 320:pad // 320 + size // 320])
    return np.concatenate(parts)[:len(mono16) // 320].astype(np.float16)


def notes(sound, low, high):
    """How loud each of the twelve notes is, every 10 ms. Chord changes show where a bar starts (downbeat.py)."""
    spec = torch.stft(torch.tensor(sound), 8192, RATE // 100, window=torch.hann_window(8192), return_complex=True).abs().numpy()
    freqs = np.arange(spec.shape[0]) * RATE / 8192
    inside = (freqs > low) & (freqs < high)
    note = np.round(12 * np.log2(freqs[inside] / 440)).astype(int) % 12
    return np.stack([np.sqrt(spec[inside][note == n]).sum(0) for n in range(12)], 1).astype(np.float32)


def envelope(mono, rate, low, high):
    hop = rate // 200
    spec = torch.stft(torch.tensor(mono, dtype=torch.float32), 1024, hop, window=torch.hann_window(1024), return_complex=True).abs()
    freqs = torch.linspace(0, rate / 2, spec.shape[0])
    band = torch.log1p(100 * spec[(freqs >= low) & (freqs < high)])
    flux = torch.relu(band[:, 2:] - band[:, :-2]).mean(0)
    level = band.mean(0)
    return np.pad(flux.numpy(), (1, 1)).astype(np.float32), level.numpy().astype(np.float32)


wanted = [a for a in sys.argv[1:] if a != "--"] or [path.stem for path in SOURCE.glob("*.m4a")]
for name in wanted:
    target = OUT / f"{name}.npz"
    if target.exists():
        continue
    began = time.time()
    wav = OUT / f"{name}.wav"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", SOURCE / f"{name}.m4a", "-ar", str(RATE), "-ac", "2", wav], check=True)
    audio, _ = soundfile.read(wav, dtype="float32")
    mix = torch.tensor(audio.T)
    mean, std = mix.mean(), mix.std() + 1e-7
    with torch.inference_mode():
        stems = apply_model(separator, ((mix - mean) / std)[None], device=device, split=True, overlap=0.1, shifts=0)[0].cpu() * std + mean
    stem = dict(zip(separator.sources, stems.mean(1).numpy()))
    beats = {key: tracker(str(wav)) for key, tracker in trackers.items()}
    down = lambda data: torchaudio.functional.resample(torch.tensor(data), RATE, 16000).numpy()
    voice, mono = down(stem["vocals"]), down(audio.mean(1))
    voice_flux, voice_level = envelope(stem["vocals"], RATE, 300, 6000)
    drum_flux, _ = envelope(stem["drums"], RATE, 30, 9000)
    harmony = stem["bass"] + stem["other"]
    kick, snare = envelope(stem["drums"], RATE, 30, 130)[0], envelope(stem["drums"], RATE, 1500, 7000)[0]
    np.savez_compressed(
        target, voice=letters(voice), mix=letters(mono), voice_flux=voice_flux, voice_level=voice_level, drum_flux=drum_flux,
        chroma=notes(harmony, 50, 2000), bass=notes(harmony, 35, 260), kick=kick, snare=snare,
        seconds=len(audio) / RATE, **{f"{key}_{kind}": np.array(value) for key, pair in beats.items() for kind, value in zip(("beats", "downbeats"), pair)},
    )
    soundfile.write(OUT / f"{name}.voice.flac", voice, 16000)
    wav.unlink()
    print(name, f"{len(audio) / RATE:.0f}s audio in {time.time() - began:.0f}s", "beats", len(beats["final0"][0]), flush=True)
print("PREP_DONE", flush=True)
