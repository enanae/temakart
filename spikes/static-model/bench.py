"""Story H10: measures static embedding models (model2vec type) on the
made-up interview units, beside multilingual MiniLM, the app's default.

A static model looks each word piece up in a table and averages the rows:
no transformer runs, so it is very fast. The question is whether it finds
similar Norwegian paragraphs well enough to offer.

Same data and same score as the model bench (spikes/model-compare): the
neighbour lift, how much more often a paragraph's 10 nearest paragraphs
from other interviews share a planted theme than chance, also when
neighbours built from the same sentence template are not counted. Both
models run here in Python, so the comparison is like for like.

Usage: python bench.py OUT.json
"""
import json
import os
import sys
import time
from pathlib import Path
from types import SimpleNamespace

import numpy as np
from huggingface_hub import HfApi

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "embedding" / "eval"))
from metrics import neighbour_agreement  # noqa: E402

DATA = HERE.parents[1] / "test-data" / "embedding-bench" / "bench-data.json"
STATIC = os.environ.get("STATIC_MODELS", "minishlab/potion-multilingual-128M").split(",")
REFERENCE = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"


def units_of(kind):
    return SimpleNamespace(
        texts=kind["texts"],
        interview_ids=kind["interviewIds"],
        themes=[set(t) for t in kind["themes"]],
        theme_templates=[set(t) for t in kind["themeTemplates"]],
    )


def scores(encode, data):
    out = {}
    for name, kind in data["kinds"].items():
        units = units_of(kind)
        start = time.perf_counter()
        vectors = np.asarray(encode(units.texts), dtype=np.float32)
        seconds = time.perf_counter() - start
        vectors /= np.linalg.norm(vectors, axis=1, keepdims=True) + 1e-12
        units.vectors = vectors
        out[name] = {
            "units": len(units.texts),
            "seconds": round(seconds, 2),
            "neighbourLift": round(neighbour_agreement(units)["lift"], 2),
            "neighbourLiftBeyondCopies": round(neighbour_agreement(units, ignore_copies=True)["lift"], 2),
        }
    return out


def about(repo):
    info = HfApi().model_info(repo, files_metadata=True)
    files = {s.rfilename: s.size for s in info.siblings if s.size}
    return {
        "revision": info.sha,
        "licence": (info.card_data or {}).get("license") if info.card_data else None,
        "files": files,
    }


def main(out_path):
    data = json.loads(DATA.read_text())
    from model2vec import StaticModel
    from sentence_transformers import SentenceTransformer

    results = {}
    for repo in STATIC:
        meta = about(repo)
        model = StaticModel.from_pretrained(repo)
        table = model.embedding
        meta["tableShape"] = list(table.shape)
        meta["tableMbFloat32"] = round(table.shape[0] * table.shape[1] * 4 / 2**20)
        meta["tableMbInt8"] = round(table.shape[0] * table.shape[1] / 2**20)
        results[repo] = {"about": meta, "scores": scores(lambda t: model.encode(t), data)}
        print(repo, json.dumps(results[repo]["scores"]), flush=True)
    reference = SentenceTransformer(REFERENCE, device="cpu")
    results[REFERENCE] = {"about": about(REFERENCE), "scores": scores(lambda t: reference.encode(t, batch_size=16), data)}
    print(REFERENCE, json.dumps(results[REFERENCE]["scores"]), flush=True)
    Path(out_path).write_text(json.dumps(results, indent=2))


if __name__ == "__main__":
    main(sys.argv[1])
