"""Run on Colab next to a VOICEVOX engine. Is every word on its beat? Adds up the lengths sent to the model, for every MIX and speed."""
import io
import json
import sys

import numpy as np
import soundfile
import voices

LIMIT = 15
sent = []
ask = voices.post
rhythms = json.loads(open("/content/out/rhythms.json").read())


def listen(path, body=None, **query):
    """Keep what is sent to the synthesis and answer with noise, so that nothing has to be rendered."""
    if path != "/synthesis":
        return ask(path, body, **query)
    sent.append(json.loads(json.dumps(body)))
    sound = io.BytesIO()
    soundfile.write(sound, np.random.randn(voices.RATE * 12) * 0.1, voices.RATE, format="WAV")
    return sound.getvalue()


def onsets(count):
    """Second of every vowel of the last breath, without the run-up."""
    clock, out = 0.0, []
    for mora in [mora for part in sent[-1]["accent_phrases"] for mora in part["moras"]]:
        out.append(clock + round((mora["consonant_length"] or 0) / voices.FRAME) * voices.FRAME)
        clock = out[-1] + round(mora["vowel_length"] / voices.FRAME) * voices.FRAME
    return np.array(out[-count:]) - out[-count]


voices.post = listen
late = 0
for slug in sys.argv[1:] or rhythms:
    words = voices.whole(rhythms[slug])
    beats = [[at for at in word["at"] if at is not None] for word in words]
    for speed in voices.SPEEDS:
        spb = 60 / (rhythms[slug]["bpm"] * speed / 100)
        groups = voices.breaths(words, beats, spb)
        starts = [beats[group[0]][0] for group in groups]
        first, inner = [], []
        for group, start, end in zip(groups, starts, starts[1:] + [beats[-1][-1] + 3]):
            if voices.is_sung(words[group[0]], end, spb):
                continue
            voices.say([words[n] for n in group], end, spb, voices.SLOWEST[speed])
            places = [(at, m == 0) for n in group for m, at in enumerate(words[n]["at"])]
            for second, (at, opens) in zip(onsets(len(places)), places):
                if at is not None:
                    (first if opens else inner).append(abs(second - (at - start) * spb) * 1000)
        late += sum(off > LIMIT for off in first)
        print(f"{slug} {speed}%: words off by at most {max(first):.0f} ms, other hits {np.median(inner or [0]):.0f} ms, p90 {np.percentile(inner or [0], 90):.0f} ms", flush=True)
print("words more than", LIMIT, "ms off:", late)
