"""Run on Colab next to a VOICEVOX engine (pip install pykakasi). Does speech recognition hear the words? python listen.py <folder with the voices> [<slug> ...]

Every different word is cut out of its file once for each speed and heard by two recognisers. The control is the same word said plainly by the same voice:
a word counts as unclear only where both miss it in our file and at least one gets the plain one. Writes /content/listen.json.
Words of one breath run into each other, so a cut word can carry a bit of the one before it. Say a suspicious word alone before repairing it.
"""
import io
import json
import re
import subprocess
import sys
import unicodedata
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import pykakasi
import soundfile
import torch
import voices
from transformers import AutoModelForSpeechSeq2Seq, AutoProcessor, Wav2Vec2ForCTC, Wav2Vec2Processor

RATE, CLEAR = 16000, 0.25
WHISPER, HIRAGANA = "openai/whisper-large-v3-turbo", "vumichien/wav2vec2-large-xlsr-japanese-hiragana"
ROWS = {"ア": "アカガサザタダナハバパマヤラワァャ", "イ": "イキギシジチヂニヒビピミリィ", "ウ": "ウクグスズツヅヌフブプムユルゥュヴ", "エ": "エケゲセゼテデネヘベペメレェ", "オ": "オコゴソゾトドノホボポモヨロヲォョ"}
VOWEL = {kana: vowel for vowel, row in ROWS.items() for kana in row}
DIGITS = dict(zip("0123456789", ("ゼロ", "イチ", "ニ", "サン", "ヨン", "ゴ", "ロク", "ナナ", "ハチ", "キュー")))
kakasi = pykakasi.kakasi()


def kana(text):
    """Katakana without long vowels and small っ, so that spelling does not count as a mistake: also not a digit, or は and へ for ワ and エ."""
    text = "".join(DIGITS.get(sign, sign) for sign in unicodedata.normalize("NFKC", text))
    text = "".join({"は": "ワ", "へ": "エ"}.get(part["orig"], part["kana"]) for part in kakasi.convert(text)).translate(str.maketrans("ォァゥ", "オアウ"))
    out = ""
    for sound in re.sub(r"[^ァ-ヴー]", "", text):
        before = VOWEL.get(out[-1:])
        longer = sound == "ー" or before and (sound == before or (before, sound) in (("オ", "ウ"), ("エ", "イ")))
        out += "" if longer else sound
    return out.translate(str.maketrans("ヂヅヲ", "ジズオ", "ッ"))


def missed(wanted, heard):
    """Share of the sounds that are wrong."""
    a, b = kana(wanted), kana(heard)
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        old, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            old, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, old + (x != y))
    return row[-1] / max(1, len(a))


def ready(sound):
    quiet = np.zeros(4800, np.float32)
    return np.concatenate([quiet, sound * (0.12 / max(1e-4, float(np.sqrt(np.mean(sound**2))))), quiet]).astype(np.float32)


def plain(text):
    query = json.loads(voices.post("/audio_query", text=text, speaker=voices.STYLE))
    sound, rate = soundfile.read(io.BytesIO(voices.post("/synthesis", query, speaker=voices.STYLE)), dtype="float32")
    return ready(np.interp(np.arange(0, len(sound), rate / RATE), np.arange(len(sound)), sound))


def cut(folder, slug, rhythm, speed, wanted):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{folder}/{slug}-{speed}.m4a", "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-"], capture_output=True, check=True).stdout
    sound, beat, words = np.frombuffer(raw, np.float32), 60 / (rhythm["bpm"] * speed / 100), voices.whole(rhythm)
    for n in wanted:
        last = [at for at in words[n]["at"] if at is not None][-1]
        after = voices.start_of(words[n + 1]) if n + 1 < len(words) else last + 3
        first = (voices.start_of(words[n]) + rhythm["lead"]) * beat - 0.1
        until = min((after + rhythm["lead"]) * beat - 0.07, (last + rhythm["lead"]) * beat + 0.9)
        yield ready(sound[max(0, int(first * RATE)) : int(until * RATE)])


def whisper(clips, size=16):
    processor, out = AutoProcessor.from_pretrained(WHISPER), []
    model = AutoModelForSpeechSeq2Seq.from_pretrained(WHISPER, torch_dtype=torch.float16).cuda().eval()
    for n in range(0, len(clips), size):
        features = processor.feature_extractor(clips[n : n + size], sampling_rate=RATE, return_tensors="pt", device="cuda").input_features.cuda().half()
        with torch.inference_mode():
            out += processor.batch_decode(model.generate(features, language="ja", task="transcribe", max_new_tokens=24), skip_special_tokens=True)
    return out


def hiragana(clips, size=16):
    processor, model = Wav2Vec2Processor.from_pretrained(HIRAGANA), Wav2Vec2ForCTC.from_pretrained(HIRAGANA).cuda().eval()
    order, out = sorted(range(len(clips)), key=lambda n: len(clips[n])), {}
    for at in range(0, len(order), size):
        some = order[at : at + size]
        batch = processor([clips[n] for n in some], sampling_rate=RATE, return_tensors="pt", padding=True)
        with torch.inference_mode():
            letters = model(batch.input_values.cuda(), attention_mask=batch.attention_mask.cuda()).logits.argmax(-1)
        out |= dict(zip(some, processor.batch_decode(letters)))
    return [out[n] for n in range(len(clips))]


if __name__ == "__main__":
    folder, rhythms, places = sys.argv[1], json.loads(open("/content/out/rhythms.json").read()), {}
    for slug in sys.argv[2:] or rhythms:
        for n, word in enumerate(voices.whole(rhythms[slug])):
            places.setdefault(word["text"], (slug, n))
    jobs = [(slug, speed, [(text, n) for text, (home, n) in places.items() if home == slug]) for slug in {home for home, _ in places.values()} for speed in voices.SPEEDS]
    said = [(text, speed, slug) for slug, speed, found in jobs for text, _ in found]
    clips = [clip for slug, speed, found in jobs for clip in cut(folder, slug, rhythms[slug], speed, [n for _, n in found])]
    with ThreadPoolExecutor(4) as pool:
        control = list(pool.map(plain, places))
    print(len(clips), "clips of", len(places), "words", flush=True)
    heard = [min(pair, key=lambda one, text=text: missed(text, one)) for pair, text in zip(zip(whisper(clips + control), hiragana(clips + control)), [text for text, *_ in said] + list(places))]
    usual = {text: missed(text, one) <= CLEAR for text, one in zip(places, heard[len(clips) :])}
    rows = [{"word": text, "speed": speed, "slug": slug, "heard": one, "clear": missed(text, one) <= CLEAR, "control": usual[text]} for (text, speed, slug), one in zip(said, heard)]
    open("/content/listen.json", "w").write(json.dumps(rows, ensure_ascii=False))
    fair = [row for row in rows if row["control"]]
    print(sum(row["clear"] for row in fair), "of", len(fair), "clear;", len(usual) - sum(usual.values()), "words are not understood even when said plainly")
    print("LISTEN_END")
