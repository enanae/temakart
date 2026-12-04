"""Turns the bench results into the tables used in the report.

Reads results/bench-results.json (one entry per model, as the browser bench
returned it) and writes results/tables.md.

Weak-laptop time: the model runs on one processor core, so what matters is
the speed of one core. A 6-year-old Core i3 or a Celeron core is roughly 2 to
3 times slower than the Apple M-series core the bench ran on (the cloud
sandbox core was 1.35 times slower for MiniLM). We show 2.5 times the
measured time, rounded, as an estimate, not a measurement.

The sentence kind was run for the first four models only, to save time.
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEAK_FACTOR = 2.5


def row(r):
    k = r["kinds"]
    peak = r["peakMB"]["wasm"] + r["peakMB"]["js"] - r["baselineMB"]["js"]
    reading = k["paragraph"]["embedMs"] / 1000
    return {
        "model": r["label"], "key": r["model"], "download": r["downloadMB"], "peak": round(peak),
        "wasm": round(r["peakMB"]["wasm"]),
        "fast_s": round(reading), "weak_min": round(reading * WEAK_FACTOR / 60, 1),
        "lift_par": round(k["paragraph"]["neighbourLiftBeyondCopies"], 2),
        "lift_ans": round(k["answer"]["neighbourLiftBeyondCopies"], 2),
        "lift_sen": round(k["sentence"]["neighbourLiftBeyondCopies"], 2) if "sentence" in k else "-",
        "map_ans": round(k["answer"]["search"]["meanAveragePrecision"]["description"], 2),
        "map_name": round(k["answer"]["search"]["meanAveragePrecision"]["name"], 2),
        "clusters": round(k["answer"]["clusterF1"]["mean"], 2),
        "clusters_par": round(k["paragraph"]["clusterF1"]["mean"], 2),
        "implicit": round(100 * k["sentence"]["sentenceTypesInSearch"]["implisitt"]) if "sentence" in k else "-",
        "traps": round(100 * k["sentence"]["sentenceTypesInSearch"]["felle"]) if "sentence" in k else "-",
        "probes": f'{r["probes"]["passed"]} / {r["probes"]["passedInBokmal"]}',
        "nynorsk": round(k["paragraph"]["writtenFormMixing"]["nynorsk"], 2),
        "dialect": round(k["paragraph"]["writtenFormMixing"]["dialekt"], 2),
    }


COLUMNS = [
    ("model", "Model"), ("download", "Download MB"), ("peak", "Peak tab memory MB"),
    ("fast_s", "Read 1,367 paragraphs, fast laptop (s)"), ("weak_min", "Same, weak laptop estimate (min)"),
    ("lift_par", "Neighbours, paragraph"), ("lift_ans", "Neighbours, answer"), ("lift_sen", "Neighbours, sentence"),
    ("map_ans", "Typed search, description"), ("map_name", "Typed search, name"),
    ("clusters", "Clusters, answer"), ("clusters_par", "Clusters, paragraph"),
    ("implicit", "Implicit sentences found %"), ("traps", "Traps found %"),
    ("probes", "Probes passed nynorsk-dialect / bokmål"), ("nynorsk", "Nynorsk huddling"), ("dialect", "Dialect huddling"),
]


def main():
    results = json.loads((HERE / "results" / "bench-results.json").read_text())
    rows = [row(r["result"]) for r in results if r.get("status") == "done"]
    lines = ["| " + " | ".join(h for _, h in COLUMNS) + " |", "|" + "---|" * len(COLUMNS)]
    lines += ["| " + " | ".join(str(r[c]) for c, _ in COLUMNS) + " |" for r in rows]
    (HERE / "results" / "tables.md").write_text("\n".join(lines) + "\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
