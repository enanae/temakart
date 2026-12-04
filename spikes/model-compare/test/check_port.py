"""Checks that metrics.js gives the same numbers as the Python evaluation.

Makes word-count vectors (TF-IDF, squeezed to 256 numbers so they behave
like embeddings), scores them with ../embedding/eval/metrics.py, and writes
both the vectors and the Python scores for test/check_port.mjs to compare.
Usage: python3 test/check_port.py KIND OUT.json
"""
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE.parent / "embedding" / "eval"))
import metrics  # noqa: E402
from baseline import TfIdf  # noqa: E402
from units import UnitSet, normalise_rows  # noqa: E402

kind, out = sys.argv[1], sys.argv[2]
data = json.loads((HERE.parents[1] / "test-data" / "embedding-bench" / "bench-data.json").read_text())
k = data["kinds"][kind]
tfidf = TfIdf(k["texts"])
projection = np.random.default_rng(0).normal(size=(len(tfidf.vocabulary), 256)).astype(np.float32)
vectors = normalise_rows(tfidf.transform(k["texts"]) @ projection)
query_vectors = normalise_rows(tfidf.transform([q["text"] for q in data["queries"]]) @ projection)
units = UnitSet("check", kind, k["ids"], k["interviewIds"], k["texts"], vectors,
                themes=[frozenset(t) for t in k["themes"]], sentence_kinds=k["sentenceKinds"],
                trap_for=k["trapFor"], written_form=k["writtenForm"],
                theme_templates=[frozenset(t) for t in k["themeTemplates"]], template=k["template"])
search = metrics.theme_search(units, data["queries"], query_vectors)
py = {
    "neighbourLift": metrics.neighbour_agreement(units)["lift"],
    "neighbourLiftBeyondCopies": metrics.neighbour_agreement(units, ignore_copies=True)["lift"],
    "mapDescription": float(np.nanmean([r["average_precision"] for r in search if r["style"] == "description"])),
    "p20Name": float(np.mean([r["precision_top20"] for r in search if r["style"] == "name"])),
    "clusterMean": float(np.mean(list(metrics.cluster_match(units, data["themeCodes"]).values()))),
    "mixing": {f: v["ratio"] for f, v in metrics.written_form_mixing(units).items()},
}
if kind == "sentence":
    py["types"] = {k2: v["share_in_top_n"] for k2, v in metrics.sentence_types_in_search(units, data["queries"], query_vectors).items()}
Path(out).write_text(json.dumps({"python": py, "vectors": vectors.tolist(), "queryVectors": query_vectors.tolist()}))
print("python", json.dumps(py))
