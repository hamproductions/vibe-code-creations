"""Run on Colab. Put the hand corrections on the snapped patterns and test the result on every recording again."""
import json
from pathlib import Path

import numpy as np
from align import FINE, OUT
from consensus import load
from readings import CORRECTED, REJECTED
from verify import best_bar

plan = json.loads(Path("/content/plan.json").read_text())
for path in sorted(OUT.glob("snapped-*.json")):
    report = json.loads(path.read_text())
    slug, found = report["slug"], [tuple(f) for f in report["found"]]
    old = np.array(report["template"])
    new = old.copy()
    for (row, word), beats in CORRECTED.get(slug, {}).items():
        spots = [k for k, f in enumerate(found) if f[:2] == (row, word)]
        assert len(spots) == len(beats), (slug, row, word, len(spots))
        new[spots] = beats
    assert (np.diff(new) > 0).all(), (slug, [found[k][3] for k in np.flatnonzero(np.diff(new) <= 0)])
    results = []
    for take, result in zip(plan[slug], report["takes"]):
        loaded = load(take, found)
        at, z, lead, _ = best_bar(loaded, new)
        times = loaded["beats"]["times"]
        spots = at + np.round(new * FINE).astype(int)
        heard = np.mean([loaded["gain"][k][max(0, s - 2):s + 3].max() > 0.7 for k, s in enumerate(spots) if 2 < s < loaded["gain"].shape[1] - 3])
        results.append(f"{result['z']}->{z:.2f}")
        result |= {"z": round(z, 2), "lead": round(lead, 2), "heard": round(float(heard), 2), "zero_s": round(float(np.interp(at / FINE, np.arange(len(times)), times)), 3)}
    report["template"], report["rejected"] = [round(float(b), 3) for b in new], REJECTED.get(slug)
    (OUT / f"verified-{slug}.json").write_text(json.dumps(report, ensure_ascii=False))
    print(slug, " ".join(results), "moved", int((np.abs(new - old) > 0.01).sum()), "of", len(new), "REJECTED" if slug in REJECTED else "", flush=True)
