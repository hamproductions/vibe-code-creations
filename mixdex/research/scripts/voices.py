"""Run on Colab next to a VOICEVOX engine. One voice calls every MIX.

Words that follow each other without a gap are said in one breath, like the crowd does. Every word starts exactly on its beat.
It is said whole, a little slower or much faster than the model would say it, but never cut into pieces and never drawn out:
both sound like a robot. At slow speeds the pauses grow, not the words. One dry voice: copies and room sound are heard as an echo.
The speaking voice loses its pitch on a held あー and on a single あ, い or ひ and turns into a hoarse noise, so the singing voice
of the same character says those. The model stresses the second sound of トラ or アマ, which lies behind the beat. Such words get their
accent on the first sound, and in every word the sound on the beat is the loud one. A whispered vowel, as in キタ,
is voiced on the beat, or the beat would be empty. In スト and シテ the hiss goes on through the beat and carries it, as in a crowd.
"""
import io
import json
import math
import subprocess
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile
from spoken import morae

ENGINE = "http://127.0.0.1:50021"
OUT = Path("/content/voices")
RATE = 24000
FRAME, SHORTEST = 256 / 24000, 3
SPEEDS = (50, 75, 100)
STYLE, MELODY, LIFT = 3, 1.2, 0.06
FASTEST, SLOWEST = 0.6, {100: 1.5, 75: 1.25, 50: 1.25}
TEACHER, SINGER, KEY, FALL, SUNG_LEVEL = 6000, 3003, 66, 5, 0.65
SUNG = {"アー": "ア", "ア": "ア", "イ": "イ", "シ": "シ", "テ": "テ", "ルー": "ル", "ヒ": "ヒ"}
UNKNOWN = {"スゥ": "ス"}
SHORTEST_NOTE, LONGEST_NOTE, BREATH, ROOM_TO_SING = 0.2, 1.5, 0.05, 0.3
SHORT_PAUSE, TIGHT = 0.03, 0.95
TYPICAL, WEAK_TO = 0.05, 0.6
EVEN, MOST_GAIN = 0.75, 3.0
STRESS, VOICED_LENGTH, VOICE_TOP = 1.25, 0.08, 3000
HISS = ("s", "sh", "ts", "ch")
PRE, RUN_UP = 5 * 256 / 24000, 13 * 256 / 24000
RUN_UP_SOUND = {"a": "マ", "i": "ミ", "u": "ム", "e": "メ", "o": "モ"}
# Said without the raised melody: two recognisers understand these words only then (listen.py).
CALM = {
    "アグ", "アペ", "アマ", "アルティフィシャル", "アーティフィシャル", "アーボ", "イエスクレイパー", "イシェオウォエニヤン", "イレアライェアジェサラ", "インビテーション", "ウィースペ", "ウシ", "オシト",
    "オシヨ", "オレト", "オーコー", "キタリユー", "キョーゴー", "クレルヒトワイル", "シベー", "ジンセイアラスカ", "ストストストスト", "チスパ", "チャペ", "ティグリス", "ナウダ",
    "ナニヌネノ", "ニルティヤ", "ハイニー", "パエゼデレ", "ピンガー", "ファールフライ", "フェイ", "ベリエ", "ライ", "ララ", "レンザオ", "レンナ", "ヴンダーランド",
}


# Words with a reading of their own: AquesTalk kana, ' behind the accent, / between phrases. As many sounds as the word has.
SAID = {
    "アペ": "アペ'", "イレアライェアジェサラ": "イレアライェア'/ジェ'サラ", "インビテーション": "インビテエ'ション", "ウシ": "ウシ'", "ウダーン": "ウダ'アン", "ウツドン": "ウツドン'",
    "ウーハイ": "ウ'ウハイ", "エリモティオネ": "エリモティ'オネ", "キョーゴー": "キョオゴオ'", "クリトリマタントゥー": "ク'リトリマタントゥウ", "ケレシメシ": "ケ'レシメシ", "ゴッデス": "ゴ'ッデス",
    "ショーロンポー": "ショ'オロンポオ", "タケウティン": "タ'ケウティン", "チーグル": "チイグル'", "ディグル": "ディグ'ル", "ニルティヤ": "ニル'ティア", "ハイシェンハイシェンレンザオフオ": "ハイシェンハ'イシェンレンザオフオ",
    "ピンガー": "ピンガ'ア", "ベリエ": "ベ'リイェ", "レンザオ": "レンザオ'", "レンナ": "レンナ'", "ヴンダーランド": "ブンダアラ'ンド",
}
# How much longer the first consonant of a word is held.
FIRM = {
    "ゴッデス": 2.4, "ショーロンポー": 1.6, "タケウティン": 1.6, "ニルティヤ": 1.6, "ハイシェンハイシェンレンザオフオ": 1.6, "ピンガー": 2.4, "ベリエ": 1.6, "レンザオ": 2.4, "ヴンダーランド": 1.6,
}
# The consonant of the run-up, where an m blurs the vowel after it.
RUN_UP_WITH = {"ウシ": "h", "ウーハイ": "w", "エリモティオネ": "g"}


def post(path, body=None, **query):
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else b""
    request = urllib.request.Request(f"{ENGINE}{path}?{urllib.parse.urlencode(query)}", data=data, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(request, timeout=120) as response:
        return response.read()


@lru_cache(None)
def asked(text):
    """How the model says the word by itself. Unusual words are given to it sound by sound."""
    query = json.loads(post("/audio_query", text=text, speaker=STYLE))
    if text in SAID:
        query["accent_phrases"] = json.loads(post("/accent_phrases", text=SAID[text], speaker=STYLE, is_kana="true"))
        for part in query["accent_phrases"]:
            part["pause_mora"] = None
        assert sum(len(part["moras"]) for part in query["accent_phrases"]) == len(morae(text)), text
        return json.dumps(query)
    if sum(len(phrase["moras"]) for phrase in query["accent_phrases"]) != len(morae(text)):
        kana, vowel = "", "ア"
        for sound, letters in morae(text):
            kana += vowel if sound == "ー" else UNKNOWN.get(sound, sound)
            vowel = {"a": "ア", "i": "イ", "u": "ウ", "e": "エ", "o": "オ"}.get(letters[-1:], vowel)
        first = 2 if kana[1:2] in tuple("ァィゥェォャュョ") else 1
        query["accent_phrases"] = json.loads(post("/accent_phrases", text=kana[:first] + "'" + kana[first:], speaker=STYLE, is_kana="true"))
    if len(morae(text)) == 2 and all(letters for _, letters in morae(text)):
        query["accent_phrases"][0]["accent"] = 1
        query["accent_phrases"] = json.loads(post("/mora_pitch", query["accent_phrases"], speaker=STYLE))
    return json.dumps(query)


def spoken(text):
    query = json.loads(asked(text))
    first = query["accent_phrases"][0]["moras"][0]
    if text in FIRM and first["consonant"]:
        first["consonant_length"] *= FIRM[text]
    return query


def faded(sound, rise, fall):
    sound = sound.copy()
    for size, part in ((int(rise * RATE), slice(None)), (int(fall * RATE), slice(None, None, -1))):
        size = min(size, len(sound))
        sound[part][:size] *= np.linspace(0, 1, size)
    return sound


def natural_length(text):
    return sum((mora["consonant_length"] or 0) + mora["vowel_length"] for part in spoken(text)["accent_phrases"] for mora in part["moras"])


def is_sung(word, following, spb):
    """In the fast lines there is no time to sing, and the word stays in the breath of the others."""
    return word["text"] in SUNG and (following - word["at"][0]) * spb >= ROOM_TO_SING


def breaths(words, beats, spb):
    """Words said in one breath: the next one starts before this one would have ended by itself. At most one bar."""
    groups = [[0]]
    for n in range(1, len(words)):
        after = beats[n + 1][0] if n + 1 < len(words) else math.inf
        sung = is_sung(words[n - 1], beats[n][0], spb) or is_sung(words[n], after, spb)
        close = not sung and (beats[n][0] - beats[n - 1][0]) * spb < natural_length(words[n - 1]["text"]) * TIGHT
        if close and beats[n][-1] - beats[groups[-1][0]][0] < 4:
            groups[-1].append(n)
        else:
            groups.append([n])
    return groups


def settle(part, after, frames):
    """Fit the sounds from one hit to the next into whole frames of the model, so that no error adds up over a breath.

    The part starts with the vowel of the hit and ends with the consonant of the next one.
    """
    consonants = [mora for mora in [*part[1:], *([after] if after else [])] if mora["consonant"]]
    own = sum(mora["vowel_length"] for mora in part) + sum(mora["consonant_length"] for mora in consonants)
    pace = frames * FRAME / own
    for mora in consonants:
        mora["consonant_length"] = max(2, round(mora["consonant_length"] * min(max(pace, 0.5), 1.1) / FRAME)) * FRAME
    free = frames - sum(round(mora["consonant_length"] / FRAME) for mora in consonants)
    while free < SHORTEST * len(part) and any(mora["consonant_length"] > 1.5 * FRAME for mora in consonants):
        longest = max(consonants, key=lambda mora: mora["consonant_length"])
        longest["consonant_length"] -= FRAME
        free += 1
    vowels = np.array([mora["vowel_length"] for mora in part])
    ends = np.round(np.cumsum(vowels) / vowels.sum() * free).astype(int)
    for mora, size in zip(part, np.diff(ends, prepend=0)):
        mora["vowel_length"] = int(size) * FRAME


def stress(hits, levels, beats, opens):
    """A hit on the beat is louder than the one behind the beat that follows it, and a word starts at full strength."""
    for n in range(len(hits) - 1):
        behind = beats[n + 1] % 1 > 0
        if beats[n] % 1 == 0 and not opens[n + 1] and (behind or opens[n]):
            wanted = levels[n + 1] * hits[n + 1] * (STRESS if behind else 1) / (levels[n] * hits[n] + 1e-9)
            if wanted > 1:
                raised = min(wanted, MOST_GAIN)
                hits[n] *= raised
                hits[n + 1] *= raised / wanted


def say(words, following, spb, slowest):
    """The words of one breath. Returns the sound and the second of its first vowel.

    The model swallows a vowel at the start of a word, so it gets a run-up that is cut off: an m with the same vowel.
    """
    query = spoken(words[0]["text"])
    phrases = [part for word in words for part in spoken(word["text"])["accent_phrases"]]
    moras = [mora for part in phrases for mora in part["moras"]]
    places = [at for word in words for at in word["at"]]
    assert len(moras) == len(places), (words, len(moras))
    heads = [i for i, at in enumerate(places) if at is not None]
    hissed = {i for i in heads if moras[i]["vowel"] in "AIUEO" and moras[i]["consonant"] in HISS}
    for i in heads:
        if places[i] % 1 == 0 and moras[i]["vowel"] in "AIUEO" and i not in hissed:
            near = [mora["pitch"] for mora in moras[max(0, i - 2):i + 3] if mora["pitch"] > 0]
            moras[i] |= {"vowel": moras[i]["vowel"].lower(), "pitch": float(np.mean(near)) if near else math.log(300), "vowel_length": max(moras[i]["vowel_length"], VOICED_LENGTH)}
    opening = [mora["consonant_length"] or 0 for mora in moras]
    heights = [mora["pitch"] for mora in moras if mora["pitch"] > 0]
    middle = float(np.mean(heights)) if heights else math.log(300)
    calm = [word["text"] in CALM for word in words for _ in word["at"]]
    for mora, plain in zip(moras, calm):
        if mora["pitch"] > 0 and not plain:
            mora["pitch"] = middle + (mora["pitch"] - middle) * MELODY + LIFT
    length = lambda some: sum((mora["consonant_length"] or 0) + mora["vowel_length"] for mora in some)
    natural = [length(moras[a:b]) - opening[a] + opening[b] for a, b in zip(heads, heads[1:])]
    starts = set(np.cumsum([0] + [len(word["at"]) for word in words]).tolist())
    clock, used, usual = 0, 0, 0.0
    for a, b, own in zip(heads, heads[1:], natural):
        left = round((places[b] - places[heads[0]]) * spb / FRAME) - clock
        frames = left if b in starts else min(left, round(own * slowest / FRAME))
        settle(moras[a:b], moras[b], frames)
        clock, used, usual = clock + frames, used + frames, usual + own / FRAME
    pace = float(np.clip(used / usual, FASTEST, slowest)) if usual else 1.0
    own = length(moras[heads[-1]:]) - (moras[heads[-1]]["consonant_length"] or 0)
    room = (following - places[heads[0]]) * spb - SHORT_PAUSE - clock * FRAME
    settle(moras[heads[-1]:], None, max(SHORTEST, round(min(own * pace, max(room, own * FASTEST)) / FRAME)))
    if moras[0]["consonant"]:
        moras[0]["consonant_length"] = round(moras[0]["consonant_length"] / FRAME) * FRAME
    first = moras[0]["consonant_length"] or 0
    vowel = moras[0]["vowel"].lower() if moras[0]["vowel"].lower() in RUN_UP_SOUND else "a"
    run_up = [] if moras[0]["consonant"] else [{"text": RUN_UP_SOUND[vowel], "consonant": RUN_UP_WITH.get(words[0]["text"], "m"), "consonant_length": 6 * FRAME, "vowel": vowel, "vowel_length": RUN_UP, "pitch": moras[0]["pitch"] or middle}]
    phrases[0]["moras"] = run_up + phrases[0]["moras"]
    phrases[0]["accent"] += len(run_up)
    for part in phrases:
        part["pause_mora"] = None
    query |= {"accent_phrases": phrases, "prePhonemeLength": PRE, "postPhonemeLength": 0.12, "outputSamplingRate": RATE, "outputStereo": False}
    sound, _ = soundfile.read(io.BytesIO(post("/synthesis", query, speaker=STYLE)), dtype="float64")
    before = 0 if not run_up else PRE + 6 * FRAME + RUN_UP
    sound = faded(sound[int(before * RATE):], 0.02 if run_up else 0.004, 0.04)
    vowel = first + (0 if run_up else PRE)
    edges = [vowel - first + length(moras[:head]) for head in heads] + [vowel - first + length(moras)]
    voiced = low(sound)
    levels = np.array([peak((sound if head in hissed else voiced)[int(a * RATE):int(b * RATE)]) for head, a, b in zip(heads, edges, edges[1:])])
    hits = np.clip(max(TYPICAL, float(np.median(levels))) * WEAK_TO / (levels + 1e-9), 1, MOST_GAIN)
    stress(hits, levels, [places[head] for head in heads], [head in starts for head in heads])
    gain = np.ones(len(sound))
    for hit, a, b in zip(hits, edges, edges[1:]):
        gain[int(a * RATE):int(b * RATE)] = hit
    return sound * np.convolve(np.pad(gain, 240, "edge"), np.ones(481) / 481, "valid"), vowel


def sing(lyric, seconds):
    """One syllable on one note that falls at the end like a shout. Returns the sound and the second of its vowel."""
    rest, frames = {"key": None, "frame_length": 15, "lyric": ""}, round(float(np.clip(seconds, SHORTEST_NOTE, LONGEST_NOTE)) / FRAME)
    query = json.loads(post("/sing_frame_audio_query", {"notes": [rest, {"key": KEY, "frame_length": frames, "lyric": lyric}, rest]}, speaker=TEACHER))
    pitch, tail = np.array(query["f0"]), frames // 3
    bend = np.concatenate([np.zeros(len(pitch) - tail - 15), np.linspace(0, 1, tail) ** 1.5 * FALL, np.full(15, FALL)])
    query |= {"f0": (pitch * 2 ** (-bend / 12)).tolist(), "outputSamplingRate": RATE, "outputStereo": False}
    sound, _ = soundfile.read(io.BytesIO(post("/frame_synthesis", query, speaker=SINGER)), dtype="float64")
    level = np.sqrt(np.convolve(sound ** 2, np.ones(480) / 480, "same"))
    loud = np.flatnonzero(level > level.max() * 0.4)
    start = max(0, loud[0] - int(0.03 * RATE))
    return faded(sound[start:loud[-1] + int(0.05 * RATE)], 0.01, 0.08), (loud[0] - start) / RATE


def low(sound):
    """The voice without the hiss of s and sh, which would pass for a loud vowel."""
    spectrum = np.fft.rfft(sound)
    spectrum[int(VOICE_TOP * len(sound) / RATE):] = 0
    return np.fft.irfft(spectrum, len(sound))


def peak(sound):
    return float(np.sqrt(np.convolve(sound ** 2, np.ones(960) / 960, "same").max())) if len(sound) else 0.0


def loudness(sound):
    power = np.convolve(sound ** 2, np.ones(480) / 480, "same")
    return float(np.sqrt(np.mean(power[power > power.max() * 0.05]))) + 1e-9


def speak(words, following, spb, slowest):
    if is_sung(words[0], following, spb):
        return sing(SUNG[words[0]["text"]], (words[0]["end"] - words[0]["at"][0]) * spb - BREATH)
    return say(words, following, spb, slowest)


def whole(rhythm):
    """The MIX with its ending. The player stops before the ending when it is switched off."""
    return [*rhythm["words"], *rhythm.get("ending", {}).get("words", [])]


def start_of(word):
    return next(at for at in word["at"] if at is not None)


def render(slug, rhythm, speed):
    spb, words = 60 / (rhythm["bpm"] * speed / 100), whole(rhythm)
    beats = [[at for at in word["at"] if at is not None] for word in words]
    groups = breaths(words, beats, spb)
    starts = [beats[group[0]][0] for group in groups]
    ends = starts[1:] + [beats[-1][-1] + 3]
    total = int(((beats[-1][-1] + rhythm["lead"] + 1) * spb + 1.4) * RATE)
    keys = [(tuple((words[n]["text"], words[n]["end"] - words[n]["at"][0] if words[n]["text"] in SUNG else 0, *(at and round(at - start, 3) for at in words[n]["at"])) for n in group), round(end - start, 3)) for group, start, end in zip(groups, starts, ends)]
    jobs = {key: n for n, key in reversed(list(enumerate(keys)))}
    with ThreadPoolExecutor(4) as pool:
        made = dict(zip(jobs, pool.map(lambda n: speak([words[k] for k in groups[n]], ends[n], spb, SLOWEST[speed]), jobs.values())))
    usual = float(np.median([loudness(made[key][0]) for key in keys]))
    sung = {key for key, group, end in zip(keys, groups, ends) if is_sung(words[group[0]], end, spb)}
    track = np.zeros(total)
    for key, start in zip(keys, starts):
        sound, vowel = made[key]
        sound = sound * np.clip((usual / loudness(sound)) ** EVEN, 1 / MOST_GAIN, MOST_GAIN)
        if key in sung and words[groups[keys.index(key)][0]]["end"] - start_of(words[groups[keys.index(key)][0]]) > 1:
            sound = sound * SUNG_LEVEL
        a = int(round(((start + rhythm["lead"]) * spb - vowel) * RATE))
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
