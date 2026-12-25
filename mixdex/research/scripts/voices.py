"""Run on Colab next to a VOICEVOX engine. A small crowd of Zundamons calls every MIX, each hit on its beat.

Whole words are said with the model's own melody and flow. Only the time between hits is changed: a little by length, the rest
by silence, so nothing is stretched. The crowd is the same call in several styles and heights, slightly apart, in a small room.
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
RATE = 24000
SPEEDS = (50, 75, 100)
CROWD = ((3, 0, 1.15), (7, -60, 1.2), (1, 50, 1.0))
TWINS = (-0.045, 0.03, 0.055)
LIFT, FOLLOWERS, APART, ROOM = 0.06, 0.55, 0.035, 0.28
LONGEST, SHOUT, LAST = 1.6, 3.2, 1.15
SHORT_PAUSE = 0.045
TYPICAL, WEAK, TRIES, GROW = 0.05, 0.35, 4, 1.4
PRE = 0.05


def post(path, body=None, **query):
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else b""
    request = urllib.request.Request(f"{ENGINE}{path}?{urllib.parse.urlencode(query)}", data=data, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


def spoken(text, style):
    """How the model says the word by itself. Unusual words are given to it sound by sound."""
    query = json.loads(post("/audio_query", text=text, speaker=style))
    if sum(len(phrase["moras"]) for phrase in query["accent_phrases"]) != len(morae(text)):
        kana, vowel = "", "ア"
        for sound, letters in morae(text):
            kana += vowel if sound == "ー" else sound
            vowel = {"a": "ア", "i": "イ", "u": "ウ", "e": "エ", "o": "オ"}.get(letters[-1:], vowel)
        first = 2 if kana[1:2] in tuple("ァィゥェォャュョ") else 1
        query["accent_phrases"] = json.loads(post("/accent_phrases", text=kana[:first] + "'" + kana[first:], speaker=style, is_kana="true"))
    return query


def phrase(moras, gap):
    pause = {"text": "、", "consonant": None, "consonant_length": None, "vowel": "pau", "vowel_length": gap, "pitch": 0} if gap > 0 else None
    return {"moras": moras, "accent": 1, "pause_mora": pause, "is_interrogative": False}


def say(word, following, spb, style, cents, melody):
    """One word with every hit in its place. Returns the sound and the second of its first vowel."""
    query = spoken(word["text"], style)
    moras = [mora for part in query["accent_phrases"] for mora in part["moras"]]
    assert len(moras) == len(word["at"]), (word["text"], len(moras))
    heads = [i for i, at in enumerate(word["at"]) if at is not None]
    heights = [mora["pitch"] for mora in moras if mora["pitch"] > 0]
    middle = float(np.mean(heights)) if heights else math.log(300)
    for mora in moras:
        if mora["pitch"] > 0:
            mora["pitch"] = middle + (mora["pitch"] - middle) * melody + cents * math.log(2) / 1200 + LIFT
    grown = [1.0] * len(heads)
    for _ in range(TRIES):
        phrases, starts, clock = [], [], 0.0
        for k, head in enumerate(heads):
            last = k + 1 == len(heads)
            part = [dict(mora) for mora in moras[head:heads[k + 1] if not last else None]]
            room = ((following if last else word["at"][heads[k + 1]]) - word["at"][head]) * spb
            ahead = 0 if last else moras[heads[k + 1]]["consonant_length"] or 0
            inner = sum(mora["consonant_length"] or 0 for mora in part[1:])
            own = sum(mora["vowel_length"] for mora in part)
            most = own * (SHOUT if word["text"] == "アー" else LONGEST) * grown[k]
            wanted = min(room - SHORT_PAUSE, max(own + inner, 0.24) * LAST * grown[k]) if last and word["text"] != "アー" else room - ahead - (SHORT_PAUSE if last else 0)
            length = max(0.05 * len(part), min(wanted - inner, most))
            gap = 0 if last else wanted - inner - length
            if 0 < gap <= SHORT_PAUSE:
                length, gap = length + gap, 0
            for mora in part:
                mora["vowel_length"] *= length / own
            starts.append((clock, clock + inner + length))
            clock += inner + length + max(0, gap) + ahead
            phrases.append(phrase(part, gap))
        query |= {"accent_phrases": phrases, "prePhonemeLength": PRE, "postPhonemeLength": 0.08, "outputSamplingRate": RATE, "outputStereo": False}
        sound, _ = soundfile.read(io.BytesIO(post("/synthesis", query, speaker=style)), dtype="float64")
        vowel = PRE + (moras[0]["consonant_length"] or 0)
        levels = [peak(sound[max(0, int((vowel + a - 0.04) * RATE)):int((vowel + b) * RATE)]) for a, b in starts]
        weak = [k for k, level in enumerate(levels) if level < WEAK * max(TYPICAL, float(np.median(levels)))]
        if not weak:
            break
        for k in weak:
            grown[k] *= GROW
    return sound, vowel


def peak(sound):
    return float(np.sqrt(np.convolve(sound ** 2, np.ones(960) / 960, "same").max())) if len(sound) else 0.0


def loudness(sound):
    power = np.convolve(sound ** 2, np.ones(480) / 480, "same")
    return float(np.sqrt(np.mean(power[power > power.max() * 0.05]))) + 1e-9


def in_room(sound):
    noise = np.random.default_rng(3).normal(size=int(0.28 * RATE))
    tail = noise * np.exp(-np.arange(len(noise)) / RATE / 0.055)
    tail[:int(0.012 * RATE)] = 0
    tail /= np.sqrt((tail ** 2).sum())
    size = 1 << int(np.ceil(np.log2(len(sound) + len(tail))))
    return sound + ROOM * np.fft.irfft(np.fft.rfft(sound, size) * np.fft.rfft(tail, size), size)[:len(sound)]


def twin(sound, change):
    """The same call by someone with a slightly lower or higher voice."""
    return np.interp(np.arange(int(len(sound) / (1 + change))) * (1 + change), np.arange(len(sound)), sound)


def render(slug, rhythm, speed):
    spb, words = 60 / (rhythm["bpm"] * speed / 100), rhythm["words"]
    beats = [[at for at in word["at"] if at is not None] for word in words]
    ends = [after[0] for after in beats[1:]] + [beats[-1][-1] + 3]
    total = int(((beats[-1][-1] + rhythm["lead"] + 1) * spb + 1.4) * RATE)
    dice, made = np.random.default_rng(1), {}
    keys = [(word["text"], tuple(at and round(at - spot[0], 3) for at in word["at"]), round(end - spot[0], 3)) for word, spot, end in zip(words, beats, ends)]
    jobs = [(n, who) for who in range(len(CROWD)) for n in {key: n for n, key in reversed(list(enumerate(keys)))}.values()]
    with ThreadPoolExecutor(4) as pool:
        for (n, who), result in zip(jobs, pool.map(lambda job: say(words[job[0]], ends[job[0]], spb, *CROWD[job[1]]), jobs)):
            made[keys[n], who] = result
    tracks = np.zeros((len(CROWD) + len(TWINS), total))
    for n, key in enumerate(keys):
        for who in range(len(tracks)):
            sound, vowel = made[key, who % len(CROWD)]
            if who >= len(CROWD):
                change = TWINS[who - len(CROWD)]
                sound, vowel = twin(sound, change), vowel / (1 + change)
            late = float(dice.uniform(0, APART)) if who else 0.0
            a = int(round(((beats[n][0] + rhythm["lead"]) * spb - vowel + late) * RATE))
            sound, a = (sound[-a:], 0) if a < 0 else (sound, a)
            tracks[who, a:a + len(sound)] += sound[:max(0, total - a)]
    track = in_room(sum(voice / loudness(voice) * (1 if who == 0 else FOLLOWERS) for who, voice in enumerate(tracks)))
    track = np.tanh(track * 0.22 / loudness(track) / 0.95) * 0.95
    wav = OUT / f"{slug}-{speed}.wav"
    soundfile.write(wav, track, RATE, subtype="PCM_16")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav, "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", wav.with_suffix(".m4a")], check=True)
    return wav.with_suffix(".m4a").stat().st_size


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    rhythms = json.loads(Path("/content/out/rhythms.json").read_text())
    for slug in sys.argv[1:] or [s for s, item in rhythms.items() if item]:
        print(slug, [round(render(slug, rhythms[slug], speed) / 1000) for speed in SPEEDS], "kB", flush=True)
    print("VOICES_DONE", flush=True)
