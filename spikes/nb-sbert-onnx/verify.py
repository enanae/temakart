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
# Limits (lowest and mean cosine allowed): the 32-bit export must be the same
# model. The 8-bit copy moves vectors a little. Its limits are set just below
# what the private copy used in the bench reached (mean 0.963, lowest 0.892
# on 2026-12-04), so ours must be at least about as close to the original.
LIMITS = {"fp32": (0.9999, 0.9999), "q8": (0.88, 0.95)}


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
    model = SentenceTransformer(repo, revision=revision, device="cpu")
    # NB-SBERT v1 cuts texts at 75 tokens by default; the browser reads up to
    # 512. Compare like with like, and report the default cut separately.
    default_cut = model.max_seq_length
    model.max_seq_length = 512
    original = normalise(model.encode(items, batch_size=16, convert_to_numpy=True))
    tokenizer = AutoTokenizer.from_pretrained(str(target))
    report = [compare(f"onnx {path.stem}", original, onnx_embed(path, tokenizer, items))
              for path in sorted((target / "onnx").glob("*.onnx"))]
    if default_cut < 512:
        model.max_seq_length = default_cut
        cut = normalise(model.encode(items, batch_size=16, convert_to_numpy=True))
        report.append(compare(f"original, cut at its default {default_cut} tokens", original, cut))
    if version == "v1":  # the private copy the bench used, for reference
        from huggingface_hub import hf_hub_download
        other = hf_hub_download("lebchen/nb-sbert-base-onnx", "onnx/model_quantized.onnx")
        report.append(compare("lebchen q8 (used in the bench)", original, onnx_embed(other, tokenizer, items)))
    if browser_file:
        browser = json.loads(Path(browser_file).read_text())
        assert browser["texts"] == items, "browser embedded other texts"
        report.append(compare("browser q8 (transformers.js)", original,
                              normalise(np.array(browser["vectors"], dtype=np.float32))))
    print(json.dumps(report, indent=2))
    (Path(out_dir) / f"verify-{version}.json").write_text(json.dumps(report, indent=2))
    # The run fails if the 32-bit export, or the browser's own vectors from
    # the 8-bit file the app loads, are too far from the original.
    # The 8-bit rows run by native ONNX Runtime are for information only: on
    # some x86 processors native ONNX Runtime adds up signed 8-bit weights
    # with an instruction that overflows, and returns nonsense (seen on a
    # GitHub runner on 2026-12-04, for the private copy too). The browser runs
    # WebAssembly, which gives the same answer on every processor.
    checked = {"onnx model": "fp32", "browser q8 (transformers.js)": "q8"}
    failed = [r for r in report if r["copy"] in checked and (
        r["min_cosine"] < LIMITS[checked[r["copy"]]][0] or r["mean_cosine"] < LIMITS[checked[r["copy"]]][1])]
    if failed:
        sys.exit(f"Too far from the original: {failed}")


if __name__ == "__main__":
    if sys.argv[1] == "texts":  # write the texts for the browser check
        Path(sys.argv[2]).write_text(json.dumps(texts(), ensure_ascii=False))
    else:
        main(*sys.argv[1:])
