"""Run on Colab next to a VOICEVOX engine. Zundamon calls every MIX, each hit on its beat.

Whole words are said with the model's own melody and flow. Only the time between hits is changed: a little by length, the rest
by silence, so nothing is stretched. One dry voice: no copies, no room, because both are heard as an echo.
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
STYLE, MELODY, LIFT = 3, 1.15, 0.06
LONGEST, SHOUT, LAST = 1.6, 3.2, 1.15
SHORT_PAUSE = 0.045
TYPICAL, WEAK, WEAK_TO, TRIES, GROW = 0.05, 0.4, 0.7, 4, 1.3
EVEN, MOST_GAIN = 0.75, 3.0
PRE, RUN_UP = 0.05, 0.14


def post(path, body=None, **query):
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else b""
    request = urllib.request.Request(f"{ENGINE}{path}?{urllib.parse.urlencode(query)}", data=data, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


def spoken(text):
    """How the model says the word by itself. Unusual words are given to it sound by sound."""
    query = json.loads(post("/audio_query", text=text, speaker=STYLE))
    if sum(len(phrase["moras"]) for phrase in query["accent_phrases"]) != len(morae(text)):
        kana, vowel = "", "ア"
        for sound, letters in morae(text):
            kana += vowel if sound == "ー" else sound
            vowel = {"a": "ア", "i": "イ", "u": "ウ", "e": "エ", "o": "オ"}.get(letters[-1:], vowel)
        first = 2 if kana[1:2] in tuple("ァィゥェォャュョ") else 1
        query["accent_phrases"] = json.loads(post("/accent_phrases", text=kana[:first] + "'" + kana[first:], speaker=STYLE, is_kana="true"))
    return query


def faded(sound, rise, fall):
    sound = sound.copy()
    for size, part in ((int(rise * RATE), slice(None)), (int(fall * RATE), slice(None, None, -1))):
        size = min(size, len(sound))
        sound[part][:size] *= np.linspace(0, 1, size)
    return sound


def say(word, following, spb):
    """One word with every hit in its place. Returns the sound and the second of its first vowel.

    The model says the word in one breath, and the pieces are moved apart afterwards. With a pause inside the word, or a vowel
    at its start, the model swallows the vowel. So there is no pause, and a vowel or a weak sound at the start gets a run-up (マ) that is cut off.
    """
    query = spoken(word["text"])
    moras = [mora for part in query["accent_phrases"] for mora in part["moras"]]
    assert len(moras) == len(word["at"]), (word["text"], len(moras))
    heads = [i for i, at in enumerate(word["at"]) if at is not None]
    heights = [mora["pitch"] for mora in moras if mora["pitch"] > 0]
    middle = float(np.mean(heights)) if heights else math.log(300)
    for mora in moras:
        if mora["pitch"] > 0:
            mora["pitch"] = middle + (mora["pitch"] - middle) * MELODY + LIFT
    ma = [{"text": "マ", "consonant": "m", "consonant_length": 0.06, "vowel": "a", "vowel_length": RUN_UP, "pitch": middle + LIFT}]
    run_up = [] if moras[0]["consonant"] else ma
    first = moras[0]["consonant_length"] or 0
    grown = [1.0] * len(heads)
    for _ in range(TRIES):
        said, cuts, clock, joined = [], [], PRE + (0.06 + RUN_UP) * len(run_up), False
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
            if not last and 0 < wanted - inner - length <= SHORT_PAUSE:
                length = wanted - inner
            for mora in part:
                mora["vowel_length"] *= length / own
            opening = part[0]["consonant_length"] or 0
            cuts.append({"from": clock, "vowel": clock + opening, "to": clock + opening + inner + length, "at": (word["at"][head] - word["at"][heads[0]]) * spb, "joined": joined})
            joined = not last and wanted - inner - length < 0.001
            clock = cuts[-1]["to"]
            said += part
        query |= {"accent_phrases": [{"moras": run_up + said, "accent": 1, "pause_mora": None, "is_interrogative": False}], "prePhonemeLength": PRE, "postPhonemeLength": 0.08, "outputSamplingRate": RATE, "outputStereo": False}
        whole, _ = soundfile.read(io.BytesIO(post("/synthesis", query, speaker=STYLE)), dtype="float64")
        levels = np.array([peak(whole[int((cut["vowel"] - 0.02) * RATE):int(cut["to"] * RATE)]) for cut in cuts])
        weak = [k for k, level in enumerate(levels) if level < WEAK * max(TYPICAL, float(np.median(levels)))]
        if not weak:
            break
        if weak[0] == 0:
            run_up = ma
        for k in weak:
            grown[k] *= GROW
            mora = moras[heads[k]]
            if mora["vowel"] in "AIUEO":
                mora |= {"vowel": mora["vowel"].lower(), "pitch": middle + LIFT}
    out = np.zeros(int((first + cuts[-1]["at"] + cuts[-1]["to"] - cuts[-1]["vowel"] + 0.1) * RATE))
    target = max(TYPICAL, float(np.median(levels)))
    lift = np.ones(len(whole))
    for cut, level in zip(cuts, levels):
        lift[int(cut["from"] * RATE):int(cut["to"] * RATE)] = np.clip(target * WEAK_TO / level, 1, MOST_GAIN)
    whole = whole * np.convolve(np.pad(lift, 240, "edge"), np.ones(481) / 481, "valid")
    groups = []
    for k, cut in enumerate(cuts):
        if cut["joined"]:
            groups[-1].append(k)
        else:
            groups.append([k])
    for group in groups:
        start, end, final = cuts[group[0]], cuts[group[-1]], group[-1] + 1 == len(cuts)
        piece = faded(whole[int(start["from"] * RATE):int((end["to"] + (0.08 if final else 0)) * RATE)], 0.006 if start["vowel"] > start["from"] else 0.02, 0.03)
        a = max(0, int((first + start["at"] - (start["vowel"] - start["from"])) * RATE))
        piece = piece[:len(out) - a]
        out[a:a + len(piece)] += piece
    return out, first


def peak(sound):
    return float(np.sqrt(np.convolve(sound ** 2, np.ones(960) / 960, "same").max())) if len(sound) else 0.0


def loudness(sound):
    power = np.convolve(sound ** 2, np.ones(480) / 480, "same")
    return float(np.sqrt(np.mean(power[power > power.max() * 0.05]))) + 1e-9


def render(slug, rhythm, speed):
    spb, words = 60 / (rhythm["bpm"] * speed / 100), rhythm["words"]
    beats = [[at for at in word["at"] if at is not None] for word in words]
    ends = [after[0] for after in beats[1:]] + [beats[-1][-1] + 3]
    total = int(((beats[-1][-1] + rhythm["lead"] + 1) * spb + 1.4) * RATE)
    keys = [(word["text"], tuple(at and round(at - spot[0], 3) for at in word["at"]), round(end - spot[0], 3)) for word, spot, end in zip(words, beats, ends)]
    jobs = {key: n for n, key in reversed(list(enumerate(keys)))}
    with ThreadPoolExecutor(4) as pool:
        made = dict(zip(jobs, pool.map(lambda n: say(words[n], ends[n], spb), jobs.values())))
    usual = float(np.median([loudness(made[key][0]) for key in keys]))
    track = np.zeros(total)
    for key, spot in zip(keys, beats):
        sound, vowel = made[key]
        sound = sound * np.clip((usual / loudness(sound)) ** EVEN, 1 / MOST_GAIN, MOST_GAIN)
        a = int(round(((spot[0] + rhythm["lead"]) * spb - vowel) * RATE))
        sound, a = (sound[-a:], 0) if a < 0 else (sound, a)
        track[a:a + len(sound)] += sound[:max(0, total - a)]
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
