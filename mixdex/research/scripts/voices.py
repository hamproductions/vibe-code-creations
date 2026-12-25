"""Run on Colab next to a VOICEVOX engine. Zundamon calls every MIX, each hit on its beat.

A sound keeps its natural length at every speed: at half speed the hits move apart and the rest is silence. The melody is
the average over all words and videos (melody.py): a chant stays within about a semitone of one note and falls where a line ends.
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
from spoken import morae

ENGINE = "http://127.0.0.1:50021"
OUT = Path("/content/voices")
RATE, FRAMES = 24000, 93.75
SPEEDS = (50, 75, 100)
STYLE, HEIGHT = 3, 335
TYPICAL = 0.05
VOWEL = {"a": "ア", "i": "イ", "u": "ウ", "e": "エ", "o": "オ"}
ONE, MORE, LAST, HELD, SHOUT = 0.19, 0.29, 0.36, 0.52, 0.85
BREATH = 0.07
WEAK, TRIES, GROW = 0.35, 5, 1.4
WORD = ([0, 1], [0.4, -0.5])
LINE = ([0, 0.25, 0.5, 0.75, 1], [0, 1.2, 0.9, 0, -0.9])
FALL_WORD, FALL_LINE = 0.5, 3.0


def post(path, body=None, **query):
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else b""
    request = urllib.request.Request(f"{ENGINE}{path}?{urllib.parse.urlencode(query)}", data=data, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


def hits_of(words, spb):
    """Every hit: its sounds as VOICEVOX kana, when it starts, how long it lasts, and its pitch at both ends."""
    out, vowel = [], "ア"
    for n, word in enumerate(words):
        parts, places = morae(word["text"]), word["at"]
        heads = [i for i, at in enumerate(places) if at is not None]
        following = words[n + 1]["at"][0] if n + 1 < len(words) else places[heads[-1]] + 8
        shape = LINE if len(heads) >= 4 else WORD
        for k, head in enumerate(heads):
            stop = heads[k + 1] if k + 1 < len(heads) else len(parts)
            marks = []
            for kana, letters in parts[head:stop]:
                marks.append(vowel if kana == "ー" else kana)
                vowel = VOWEL.get(letters[-1:], vowel)
            last = k + 1 == len(heads)
            room = ((following if last else places[heads[k + 1]]) - places[head]) * spb
            line_end = last and following - places[head] >= 1.5
            natural = SHOUT if word["text"] == "アー" else HELD if line_end and marks[-1] in "アイウエオ" else LAST if last and len(marks) > 1 else MORE if len(marks) > 1 else ONE + 0.05 * last
            length = room if room - natural < BREATH else natural
            share = lambda i: float(np.interp(i / max(1, len(heads) - 1), *shape))
            start = share(k)
            end = (share(k + 1) + start) / 2 if not last else start - (FALL_LINE if line_end else FALL_WORD)
            out.append({"marks": marks, "time": places[head] * spb, "length": length, "room": room, "pitch": (start, end), "held": line_end})
    return out


def breaths(hits):
    """Hits that follow each other without a gap are said in one go, up to a few seconds."""
    groups = []
    for hit in hits:
        before = groups[-1][-1] if groups else None
        if before and hit["time"] - before["time"] - before["length"] < 0.6 and hit["time"] - groups[-1][0]["time"] < 6:
            groups[-1].append(hit)
        else:
            groups.append([hit])
    return groups


def whole(seconds):
    return max(1, round(seconds * FRAMES)) / FRAMES


def speak(group):
    """The model swallows some short lone vowels. Those are given more time until they can be heard."""
    for _ in range(TRIES):
        sound, vowel = say(group)
        parts = [sound[int((vowel + hit["time"] - group[0]["time"] - 0.04) * RATE):][:int((hit["length"] + 0.04) * RATE)] for hit in group]
        levels = [float(np.sqrt(np.convolve(part ** 2, np.ones(960) / 960, "same").max())) for part in parts]
        weak = [hit for hit, level in zip(group, levels) if level < WEAK * max(TYPICAL, float(np.median(levels))) and hit["length"] < hit["room"]]
        if not weak:
            break
        for hit in weak:
            hit["length"] = min(hit["room"], hit["length"] * GROW)
    clock, gain = np.arange(len(sound)) / RATE - vowel, np.ones(len(sound))
    for hit, level in zip(group, levels):
        a = hit["time"] - group[0]["time"]
        even = float(np.clip((max(TYPICAL, float(np.median(levels))) / (level + 1e-6)) ** 0.5, 0.8, 1.8))
        gain += (even - 1) * np.interp(clock, [a - 0.06, a - 0.03, a + hit["length"] - 0.02, a + hit["length"] + 0.01], [0, 1, 1, 0])
    return sound * gain, vowel


def say(group):
    text = "".join(hit["marks"][0] + "'" + "".join(hit["marks"][1:]) + ("" if i + 1 == len(group) else "、") for i, hit in enumerate(group))
    made = json.loads(post("/accent_phrases", text=text, speaker=STYLE, is_kana="true"))
    assert len(made) == len(group), (text, len(made), len(group))
    begin, clock, opening, strong = group[0]["time"], 0.0, 0.0, []
    for i, (phrase, hit) in enumerate(zip(made, group)):
        moras, start, end = phrase["moras"], hit["time"] - begin, hit["time"] - begin + hit["length"]
        first = moras[0]
        own = 0.0
        if first["consonant"]:
            own = first["consonant_length"] or 0.05
            own = max(0.12, own * 1.5) if first["consonant"] == "f" else own
            own = whole(own if i == 0 else min(own, max(0.03, (start - (group[i - 1]["time"] - begin)) * 0.45)))
            first["consonant_length"] = own
        if i:
            gap = start + opening - own - clock
            pause = made[i - 1]["pause_mora"]
            if gap >= 1.5 / FRAMES:
                pause["vowel_length"], pause["consonant_length"] = whole(gap), None
                clock += whole(gap)
            else:
                made[i - 1]["pause_mora"] = None
        if first["consonant"] == "f":
            strong.append((clock, clock + own))
        clock += own
        if i == 0:
            opening = clock
        follow = group[i + 1] if i + 1 < len(group) else None
        limit = end
        if follow and follow["time"] - begin - end < BREATH:
            limit = follow["time"] - begin - 0.055
        spare = max(0.05 * len(moras), limit + opening - clock)
        inner = [m["consonant_length"] or 0 for m in moras[1:]]
        vowels = max(0.035 * len(moras), spare - sum(inner))
        weights = np.array([1.0, *[0.75 if m["vowel"] in ("N", "cl") else 0.95 for m in moras[1:]]])
        for j, (mora, part) in enumerate(zip(moras, weights / weights.sum())):
            clock += (inner[j - 1] if j else 0)
            mora["vowel_length"] = whole(vowels * part)
            place = (j + 0.5) / len(moras)
            high, low = hit["pitch"]
            mora["pitch"] = 0 if mora["vowel"] == "cl" else math.log(HEIGHT) + (high + (low - high) * place ** 1.5) * math.log(2) / 12
            clock += mora["vowel_length"]
    query = {"accent_phrases": made, "speedScale": 1, "pitchScale": 0, "intonationScale": 1, "volumeScale": 1, "prePhonemeLength": 0.064, "postPhonemeLength": 0.12,
             "pauseLength": None, "pauseLengthScale": 1, "outputSamplingRate": RATE, "outputStereo": False}
    sound, _ = soundfile.read(io.BytesIO(post("/synthesis", query, speaker=STYLE, enable_interrogative_upspeak="false")), dtype="float64")
    lead = whole(0.064)
    gain = np.ones(len(sound))
    ramp = lambda a, b: np.interp(np.arange(len(sound)) / RATE - lead, [a - 0.006, a + 0.006, b - 0.012, b + 0.004], [0, 1, 1, 0])
    for a, b in strong:
        gain += 1.6 * ramp(a, b)
    for hit in group:
        if hit["length"] > 0.3:
            a = hit["time"] - begin + opening + lead
            seconds = np.arange(len(sound)) / RATE
            inside = (seconds >= a + hit["length"] * 0.45) & (seconds < a + hit["length"] + 0.05)
            gain[inside] *= np.interp(seconds[inside], [a + hit["length"] * 0.45, a + hit["length"]], [1, 0.45 if hit["held"] else 0.65])
    return sound * gain, lead + opening


def loudness(sound):
    power = np.convolve(sound ** 2, np.ones(480) / 480, "same")
    return float(np.sqrt(np.mean(power[power > power.max() * 0.05]))) + 1e-9


def render(slug, rhythm, speed):
    spb = 60 / (rhythm["bpm"] * speed / 100)
    groups = breaths(hits_of(rhythm["words"], spb))
    total = int((groups[-1][-1]["time"] + rhythm["lead"] * spb + 1.2) * RATE)
    track = np.zeros(total)
    with ThreadPoolExecutor(3) as pool:
        for group, (sound, vowel) in zip(groups, pool.map(speak, groups)):
            a = int(round((group[0]["time"] + rhythm["lead"] * spb - vowel) * RATE))
            sound, a = (sound[-a:], 0) if a < 0 else (sound, a)
            sound = sound[:total - a]
            track[a:a + len(sound)] += sound
    track *= 0.22 / loudness(track)
    track = np.tanh(track / 0.95) * 0.95
    wav = OUT / f"{slug}-{speed}.wav"
    soundfile.write(wav, track, RATE, subtype="PCM_16")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav, "-c:a", "aac", "-b:a", "56k", "-movflags", "+faststart", wav.with_suffix(".m4a")], check=True)
    return wav.with_suffix(".m4a").stat().st_size


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    rhythms = json.loads(Path("/content/out/rhythms.json").read_text())
    names = {s["id"]: (p["name"], s["name"]) for p in json.loads(urllib.request.urlopen(f"{ENGINE}/speakers").read()) for s in p["styles"]}
    print("VOICE", names[STYLE], flush=True)
    for slug in sys.argv[1:] or [s for s, item in rhythms.items() if item]:
        print(slug, [round(render(slug, rhythms[slug], speed) / 1000) for speed in SPEEDS], "kB", flush=True)
    print("VOICES_DONE", flush=True)
