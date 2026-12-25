"""Run on the Mac. Write the measured rhythms into the app: python3 app_data.py rhythms.json <folder with *.info.json>"""
import json
import sys
from pathlib import Path

APP = Path(__file__).parents[2] / "app/src/data/rhythm.json"
CLIPS = 2
STARTER = {"シャー": "しゃー", "イクゾー": "行くぞー"}

rhythms, infos = json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2])
out = {}
for slug, item in rhythms.items():
    if not item:
        continue
    clips, seen = [], set()
    for proof in sorted(item["proof"], key=lambda p: -p["z"]):
        if proof["video"] in seen or len(clips) == CLIPS:
            continue
        seen.add(proof["video"])
        info = json.loads((infos / f"{proof['video']}.info.json").read_text())
        beat = 60 / proof["bpm"]
        clips.append({"video": proof["video"], "title": info["title"], "channel": info["uploader"], "kind": proof["kind"], "start": round(max(0, proof["zero"] - 8 * beat), 2),
                      "end": round(proof["zero"] + (item["beats"] + 1) * beat, 2), "beatZero": proof["zero"], "bpm": proof["bpm"]})
    words = [{**word, "text": STARTER[word["text"]] if word["token"] < 0 else word["text"], "at": [at for at in word["at"] if at is not None]} for word in item["words"]]
    out[slug] = {key: item[key] for key in ("beats", "bpm", "bpmRange", "takes", "spread", "lead")} | {"words": words, "claps": item["claps"], "clips": clips}
APP.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")).replace('},"', '},\n"') + "\n")
print(len(out), "MIXes", APP.stat().st_size, "bytes", sorted(out))
