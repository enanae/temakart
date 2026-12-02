"""Scores the hand-written paraphrase probes.

A model passes a probe when the paraphrase (same meaning, other words,
nynorsk or dialect) is closer to the anchor than the trap (shared words,
other meaning) is. Comparing the nynorsk/dialect paraphrase with the same
paraphrase in bokmål shows how much the written form alone costs.
"""
import json

import numpy as np

from baseline import TfIdf
from units import EMBEDDINGS_DIR, normalise_rows

TEXTS_PER_PROBE = 4  # anchor, paraphrase, trap, paraphrase in bokmål


def _score(triples, vectors):
    rows = []
    for i, triple in enumerate(triples):
        anchor, paraphrase, trap, paraphrase_bokmal = vectors[TEXTS_PER_PROBE * i: TEXTS_PER_PROBE * (i + 1)]
        to_paraphrase, to_trap = float(anchor @ paraphrase), float(anchor @ trap)
        to_bokmal = float(anchor @ paraphrase_bokmal)
        rows.append({"theme": triple["theme"], "form": triple["form"],
                     "passed": to_paraphrase > to_trap, "passed_in_bokmal": to_bokmal > to_trap,
                     "similarity_paraphrase": to_paraphrase, "similarity_paraphrase_bokmal": to_bokmal,
                     "similarity_trap": to_trap})
    return {"passed": sum(r["passed"] for r in rows), "passed_in_bokmal": sum(r["passed_in_bokmal"] for r in rows),
            "total": len(rows), "triples": rows}


def score_model(model):
    data = json.loads((EMBEDDINGS_DIR / model / "probes.json").read_text())
    return _score(data["triples"], normalise_rows(np.array(data["vectors"], dtype=np.float32)))


def score_baseline(model, corpus_texts):
    data = json.loads((EMBEDDINGS_DIR / model / "probes.json").read_text())
    texts = [t for triple in data["triples"]
             for t in (triple["anchor"], triple["paraphrase"], triple["trap"], triple["paraphrase_bokmal"])]
    return _score(data["triples"], TfIdf(corpus_texts + texts).transform(texts))
