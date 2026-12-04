"""Checks our ONNX copies against the original sentence-transformers model.

For about 300 texts (synthetic interview paragraphs, the hand-written
probes, and a few English and dialect sentences) it embeds each text with:
  1. the original model, in PyTorch, through sentence-transformers;
  2. our 32-bit ONNX file;
  3. our 8-bit ONNX file (what the browser loads);
  4. optionally, the vectors the browser itself made (browser-vectors.json,
     written by harness/browser-check.mjs), which also tests the tokenizer.
and reports how close each copy is to the original (cosine similarity, where
1.0 means the same direction), and whether nearest-neighbour order is kept.

Usage: python verify.py texts TEXTS.json       (texts for the browser check)
       python verify.py v1|v2 OUT_DIR [browser-vectors.json]
Exits with an error if a copy is further from the original than the limits.
"""
import json
import sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
from sentence_transformers import SentenceTransformer
from transformers import AutoTokenizer

from convert import MODELS

HERE = Path(__file__).resolve().parent
BENCH = HERE.parents[1] / "test-data" / "embedding-bench" / "bench-data.json"
# Limits: the 32-bit export must be the same model; the 8-bit copy may move
# vectors a little, as MiniLM's 8-bit copy does.
LIMITS = {"fp32": 0.9999, "q8": 0.97}


def texts():
    data = json.loads(BENCH.read_text())
    paragraphs = data["kinds"]["paragraph"]["texts"][::5][:240]
    probes = [t for p in data["probes"] for t in (p["anchor"], p["paraphrase"], p["trap"], p["paraphrase_bokmal"])]
    return paragraphs + probes + ["This is a Norwegian boy", "Dette er en norsk gutt", "Eg veit ikkje kva eg skal seie."]


def onnx_embed(path, tokenizer, items, batch=16):
    session = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])
    rows = []
    for start in range(0, len(items), batch):
        enc = tokenizer(items[start:start + batch], padding=True, truncation=True, max_length=512, return_tensors="np")
        feed = {k: enc[k].astype(np.int64) for k in ("input_ids", "attention_mask", "token_type_ids")}
        hidden = session.run(["last_hidden_state"], feed)[0]
        mask = feed["attention_mask"][..., None].astype(np.float32)
        rows.append((hidden * mask).sum(1) / mask.sum(1))
    return normalise(np.concatenate(rows))


def normalise(m):
    return m / np.linalg.norm(m, axis=1, keepdims=True)


def compare(name, reference, copy):
    cos = (reference * copy).sum(1)
    # Does each text keep the same nearest neighbour as in the original?
    sims_ref, sims_copy = reference @ reference.T, copy @ copy.T
    np.fill_diagonal(sims_ref, -2)
    np.fill_diagonal(sims_copy, -2)
    same_nn = float((sims_ref.argmax(1) == sims_copy.argmax(1)).mean())
    return {"copy": name, "texts": len(cos), "min_cosine": float(cos.min()), "mean_cosine": float(cos.mean()),
            "same_nearest_neighbour": same_nn}


def main(version, out_dir, browser_file=None):
    repo, revision = MODELS[version]
    target = Path(out_dir) / f"nb-sbert-{version}-base"
    items = texts()
    original = normalise(SentenceTransformer(repo, revision=revision, device="cpu").encode(
        items, batch_size=16, convert_to_numpy=True))
    tokenizer = AutoTokenizer.from_pretrained(str(target))
    report = [compare("onnx fp32", original, onnx_embed(target / "onnx" / "model.onnx", tokenizer, items)),
              compare("onnx q8", original, onnx_embed(target / "onnx" / "model_quantized.onnx", tokenizer, items))]
    if browser_file:
        browser = json.loads(Path(browser_file).read_text())
        assert browser["texts"] == items, "browser embedded other texts"
        report.append(compare("browser q8 (transformers.js)", original,
                              normalise(np.array(browser["vectors"], dtype=np.float32))))
    print(json.dumps(report, indent=2))
    (Path(out_dir) / f"verify-{version}.json").write_text(json.dumps(report, indent=2))
    failed = [r for r in report if r["min_cosine"] < LIMITS["fp32" if "fp32" in r["copy"] else "q8"]]
    if failed:
        sys.exit(f"Too far from the original: {failed}")


if __name__ == "__main__":
    if sys.argv[1] == "texts":  # write the texts for the browser check
        Path(sys.argv[2]).write_text(json.dumps(texts(), ensure_ascii=False))
    else:
        main(*sys.argv[1:])
