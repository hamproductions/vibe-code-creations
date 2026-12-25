"""Run on Colab next to a VOICEVOX engine. Zundamon calls every MIX: each hit on its beat, each pitch as the crowd has it (melody.py)."""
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
STYLE, HEIGHT, REACH = 3, 330, 1.15
VOWEL = {"a": "ア", "i": "イ", "u": "ウ", "e": "エ", "o": "オ"}


def post(path, body=None, **query):
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else b""
    request = urllib.request.Request(f"{ENGINE}{path}?{urllib.parse.urlencode(query)}", data=data, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


def syllables(word, curve):
    """Every mora as VOICEVOX kana with its beat and its height. Sounds without a hit of their own share the time of the hit before."""
    parts, places = morae(word["text"]), word["at"]
    heads = [i for i, at in enumerate(places) if at is not None]
    out, vowel = [], "ア"
    for n, head in enumerate(heads):
        stop = heads[n + 1] if n + 1 < len(heads) else len(parts)
        end = places[heads[n + 1]] if n + 1 < len(heads) else word["end"]
        marks = []
        for kana, letters in parts[head:stop]:
            marks.append(vowel if kana == "ー" else kana)
            vowel = VOWEL.get(letters[-1:], vowel)
        length = end - places[head]
        while length / len(marks) > 0.55 and marks[-1] not in "ンッ":
            marks.append(vowel)
        start_pitch, end_pitch = curve[n]
        share = np.arange(len(marks)) / len(marks)
        if len(marks) > 1 and length <= 1.01:
            share = np.concatenate([[0], 0.45 + 0.55 * np.arange(len(marks) - 1) / (len(marks) - 1)])
        out += [(mark, places[head] + part * length, start_pitch + (end_pitch - start_pitch) * part) for mark, part in zip(marks, share)]
    return out


def phrases(words, curve):
    """Words that touch are said in one breath."""
    groups, used = [], 0
    for word in words:
        hits = sum(at is not None for at in word["at"])
        made, used = syllables(word, curve[used:used + hits]), used + hits
        joined = groups and made[0][1] - groups[-1]["end"] < 0.12 and made[0][1] - groups[-1]["parts"][0][1] < 12
        if not joined:
            groups.append({"parts": []})
        groups[-1]["parts"] += made
        groups[-1]["end"] = word["end"]
    return groups


def whole(seconds):
    return max(1, round(seconds * FRAMES)) / FRAMES


def speak(group, spb):
    kana, beats, pitches = zip(*group["parts"])
    at = np.array([*beats, group["end"]]) * spb
    text = kana[0] + "'" + "".join(kana[1:])
    made = json.loads(post("/accent_phrases", text=text, speaker=STYLE, is_kana="true"))
    moras = [mora for phrase in made for mora in phrase["moras"]]
    assert len(moras) == len(kana), (text, len(moras), len(kana))
    lengths, clock, first = np.maximum(np.diff(at), 0.045), 0.0, 0.0
    for i, (mora, length) in enumerate(zip(moras, lengths)):
        own = whole(min(mora["consonant_length"] or 0, 0.1 if i == 0 else lengths[i - 1] * 0.5)) if mora["consonant"] else 0
        following = moras[i + 1] if i + 1 < len(moras) else None
        steal = min(following["consonant_length"] or 0, length * 0.5) if following and following["consonant"] else 0
        mora["consonant_length"] = own if mora["consonant"] else None
        clock += own
        first = clock if i == 0 else first
        target = at[i + 1] - at[0] - steal - (clock - first) if following else length
        mora["vowel_length"] = whole(max(0.03, target))
        clock += mora["vowel_length"]
        mora["pitch"] = 0 if mora["vowel"] == "cl" else math.log(HEIGHT) + pitches[i] * REACH * math.log(2) / 12
    query = {"accent_phrases": made, "speedScale": 1, "pitchScale": 0, "intonationScale": 1, "volumeScale": 1, "prePhonemeLength": 0.064, "postPhonemeLength": 0.1,
             "pauseLength": None, "pauseLengthScale": 1, "outputSamplingRate": RATE, "outputStereo": False}
    sound, _ = soundfile.read(io.BytesIO(post("/synthesis", query, speaker=STYLE, enable_interrogative_upspeak="false")), dtype="float64")
    return sound, whole(0.064) + first


def loudness(sound):
    power = signal.convolve(sound ** 2, np.ones(480) / 480, "same")
    return float(np.sqrt(np.mean(power[power > power.max() * 0.05]))) + 1e-9


def render(slug, rhythm, curve, speed):
    spb = 60 / (rhythm["bpm"] * speed / 100)
    groups = phrases(rhythm["words"], curve)
    total = int(((max(g["end"] for g in groups) + rhythm["lead"]) * spb + 0.6) * RATE)
    track = np.zeros(total)
    with ThreadPoolExecutor(3) as pool:
        for group, (sound, vowel) in zip(groups, pool.map(lambda g: speak(g, spb), groups)):
            a = int(round(((group["parts"][0][1] + rhythm["lead"]) * spb - vowel) * RATE))
            sound, a = (sound[-a:], 0) if a < 0 else (sound, a)
            sound = sound[:total - a]
            track[a:a + len(sound)] += sound
    track *= 0.22 / loudness(track)
    track = np.tanh(track / 0.95) * 0.95
    wav = OUT / f"{slug}-{speed}.wav"
    soundfile.write(wav, track, RATE, subtype="PCM_16")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav, "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", wav.with_suffix(".m4a")], check=True)
    return wav.with_suffix(".m4a").stat().st_size


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    rhythms = json.loads(Path("/content/out/rhythms.json").read_text())
    melody = json.loads(Path("/content/out/melody.json").read_text())
    names = {s["id"]: (p["name"], s["name"]) for p in json.loads(urllib.request.urlopen(f"{ENGINE}/speakers").read()) for s in p["styles"]}
    print("VOICE", names[STYLE], flush=True)
    for slug in sys.argv[1:] or [s for s, item in rhythms.items() if item]:
        sizes = [render(slug, rhythms[slug], melody[slug]["curve"], speed) for speed in SPEEDS]
        print(slug, [round(s / 1000) for s in sizes], "kB", flush=True)
    print("VOICES_DONE", flush=True)
