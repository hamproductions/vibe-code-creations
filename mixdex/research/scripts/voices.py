"""Run on Colab next to a VOICEVOX engine. Five fans call every measured MIX, each vowel on its measured beat.

The shouting sound (strain, room) follows genba-simulator/scripts/audio/voices, which was checked for noise and clarity.
"""
import io
import json
import math
import subprocess
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile
from scipy import signal
from spoken import morae

ENGINE = "http://127.0.0.1:50021"
OUT = Path("/content/voices")
RATE, FRAMES = 24000, 93.75
SPEEDS = (50, 75, 100)
BASE_HZ = 205
FANS = ((40, 0.0, 1.0, 0.8, 0.0), (12, 0.4, 0.62, 0.8, -0.55), (39, -0.5, 0.6, 0.7, 0.55), (53, 0.8, 0.5, 0.75, -0.9), (11, -0.9, 0.5, 0.75, 0.9))
CONTOUR = (0.5, 2.5, 1.5, -3.0)
VOWEL = {"a": "ア", "i": "イ", "u": "ウ", "e": "エ", "o": "オ"}


def post(path, body=None, **query):
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else b""
    request = urllib.request.Request(f"{ENGINE}{path}?{urllib.parse.urlencode(query)}", data=data, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


def full_times(word):
    """A beat for every mora. Long marks and small tsu share the time between the syllables around them."""
    kana = [k for k, _ in morae(word["text"])]
    at, sounding = list(word["at"]), [i for i, a in enumerate(word["at"]) if a is not None]
    for i, value in enumerate(at):
        if value is None:
            before = [s for s in sounding if s < i][-1]
            after = [s for s in sounding if s > i]
            right, index = (at[after[0]], after[0]) if after else (word["end"], len(at))
            at[i] = word["at"][before] + (right - word["at"][before]) * (i - before) / (index - before)
    spoken, vowel = [], "ア"
    for k, (mark, letters) in zip(kana, morae(word["text"])):
        spoken.append(vowel if mark == "ー" else mark)
        vowel = VOWEL.get(letters[-1:], vowel)
    return spoken, at


def phrases(words):
    """Words that touch are said in one breath."""
    groups = []
    for word in words:
        spoken, at = full_times(word)
        if groups and word["at"][0] - groups[-1]["end"] < 0.12 and word["at"][0] - groups[-1]["at"][0] < 12:
            groups[-1]["kana"] += spoken
            groups[-1]["at"] += at
            groups[-1]["end"] = word["end"]
        else:
            groups.append({"kana": list(spoken), "at": list(at), "end": word["end"]})
    return groups


def whole(seconds):
    return max(1, round(seconds * FRAMES)) / FRAMES


def speak(group, spb, fan, rng):
    style, semitones, *_ = fan
    kana, at = group["kana"], np.array([*group["at"], group["end"]]) * spb
    text = kana[0] + "'" + "".join(kana[1:])
    made = json.loads(post("/accent_phrases", text=text, speaker=style, is_kana="true"))
    moras = [mora for phrase in made for mora in phrase["moras"]]
    assert len(moras) == len(kana), (text, len(moras), len(kana))
    lengths = np.maximum(np.diff(at), 0.045)
    clock, vowels = 0.0, []
    hertz = BASE_HZ * 2 ** ((semitones + rng.normal(0, 0.1)) / 12)
    for i, (mora, length) in enumerate(zip(moras, lengths)):
        own = whole(min(mora["consonant_length"] or 0, 0.1 if i == 0 else lengths[i - 1] * 0.5)) if mora["consonant"] else 0
        following = moras[i + 1] if i + 1 < len(moras) else None
        steal = min(following["consonant_length"] or 0, length * 0.5) if following and following["consonant"] else 0
        mora["consonant_length"] = own if mora["consonant"] else None
        clock += own
        vowels.append(clock)
        target = at[i + 1] - at[0] - steal - (clock - vowels[0]) if following else length
        mora["vowel_length"] = whole(max(0.03, target))
        clock += mora["vowel_length"]
        shape = np.interp((i + 0.5) / len(moras), np.linspace(0, 1, len(CONTOUR)), CONTOUR) + (0.9 if i % 2 else 0)
        mora["pitch"] = math.log(hertz) + (shape + rng.normal(0, 0.08)) * math.log(2) / 12
    query = {"accent_phrases": made, "speedScale": 1, "pitchScale": 0, "intonationScale": 1, "volumeScale": 1, "prePhonemeLength": 0.064, "postPhonemeLength": 0.1,
             "pauseLength": None, "pauseLengthScale": 1, "outputSamplingRate": RATE, "outputStereo": False}
    sound, _ = soundfile.read(io.BytesIO(post("/synthesis", query, speaker=style, enable_interrogative_upspeak="false")), dtype="float64")
    return sound, whole(0.064) + vowels[0]


def loudness(sound):
    power = signal.convolve(sound ** 2, np.ones(480) / 480, "same")
    return float(np.sqrt(np.mean(power[power > power.max() * 0.05]))) + 1e-9


def strain(sound, amount):
    size = len(sound) + 2048
    bins = np.fft.rfftfreq(size, 1 / RATE)
    lift = np.interp(bins, [0, 130, 260, 700, 1400, 3400, 5200, 9000, 12000], [-40, -9, -4 * amount, 0, 5 * amount, 8 * amount, 4 * amount, 0, -6])
    pushed = np.fft.irfft(np.fft.rfft(sound, size) * 10 ** (lift / 20), size)[:len(sound)]
    dense = signal.resample_poly(pushed / loudness(pushed), 4, 1)
    lean = 0.28 * amount
    body = signal.resample_poly(np.tanh(dense * (0.55 + 0.9 * amount) + lean) - np.tanh(lean), 1, 4)[:len(sound)]
    body = signal.sosfilt(signal.butter(2, 140, "highpass", fs=RATE, output="sos"), body)
    fade = np.clip((len(body) - np.arange(len(body))) / (0.03 * RATE), 0, 1)
    return body * fade / loudness(body)


def room(seconds=0.26):
    rng = np.random.default_rng(5)
    clock = np.arange(int(seconds * RATE)) / RATE
    tail = np.zeros((2, len(clock)))
    spray = rng.normal(0, 1, tail.shape) * np.clip((clock - 0.008) / 0.02, 0, 1)
    for low, high, share in ((180, 900, 1), (900, 2600, 0.75), (2600, 7000, 0.45)):
        tail += signal.sosfilt(signal.butter(2, [low, high], "bandpass", fs=RATE, output="sos"), spray) * np.exp(-6.9 * clock / (seconds * share))
    return tail / np.sqrt((tail ** 2).sum() / 2)


ROOM = room()


def render(slug, rhythm, speed):
    spb = 60 / (rhythm["bpm"] * speed / 100)
    groups = phrases(rhythm["words"])
    total = int(((max(g["end"] for g in groups) + rhythm["lead"]) * spb + 0.6) * RATE)
    mixed = np.zeros((2, total))

    def one(job):
        n, group, f, fan = job
        rng = np.random.default_rng([n, f])
        sound, vowel = speak(group, spb, fan, rng)
        late = 0.0 if f == 0 else float(np.clip(rng.normal(0.006, 0.006), -0.008, 0.02))
        return (group["at"][0] + rhythm["lead"]) * spb - vowel + late, strain(sound, fan[3]) * fan[2], fan[4]

    jobs = [(n, group, f, fan) for n, group in enumerate(groups) for f, fan in enumerate(FANS)]
    with ThreadPoolExecutor(3) as pool:
        for start, sound, side in pool.map(one, jobs):
            a = int(round(start * RATE))
            sound, a = (sound[-a:], 0) if a < 0 else (sound, a)
            sound = sound[:total - a]
            for ear, sign in enumerate((-1, 1)):
                mixed[ear, a:a + len(sound)] += sound * math.sqrt((1 + sign * side) / 2)
    wet = np.stack([signal.fftconvolve(mixed[e], ROOM[e])[:total] for e in range(2)])
    mixed = mixed + 0.15 * wet
    mixed *= 0.2 / loudness(mixed.mean(0))
    mixed = np.tanh(mixed / 0.9) * 0.9
    wav = OUT / f"{slug}-{speed}.wav"
    soundfile.write(wav, mixed.T, RATE, subtype="PCM_16")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav, "-c:a", "aac", "-b:a", "56k", "-movflags", "+faststart", wav.with_suffix(".m4a")], check=True)
    return wav.with_suffix(".m4a").stat().st_size


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    rhythms = json.loads(Path("/content/out/rhythms.json").read_text())
    names = {s["id"]: p["name"] for p in json.loads(urllib.request.urlopen(f"{ENGINE}/speakers").read()) for s in p["styles"]}
    print("CREDITS", [names[fan[0]] for fan in FANS], flush=True)
    for slug in sys.argv[1:] or [s for s, item in rhythms.items() if item]:
        sizes = [render(slug, rhythms[slug], speed) for speed in SPEEDS]
        print(slug, [round(s / 1000) for s in sizes], "kB", flush=True)
    print("VOICES_DONE", flush=True)
