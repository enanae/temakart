"""Makes our own browser (ONNX) copy of the National Library's NB-SBERT.

Downloads the official files from Hugging Face at a pinned revision, exports
the BERT encoder to ONNX, makes an 8-bit copy for the browser, and writes the
files in the layout transformers.js expects:

    out/<name>/config.json, tokenizer.json, tokenizer_config.json, ...
    out/<name>/onnx/model.onnx            (32-bit, for checking)
    out/<name>/onnx/model_quantized.onnx  (8-bit, what the app loads)
    out/<name>/SHA256SUMS

The pooling step (mean of the token vectors) is not in the ONNX file; the app
and transformers.js do it, as they do for MiniLM. verify.py checks that the
result matches the original sentence-transformers model.

Usage: python convert.py v1|v2 OUT_DIR
"""
import hashlib
import shutil
import sys
from pathlib import Path

import torch
from huggingface_hub import snapshot_download
from onnxruntime.quantization import QuantType, quantize_dynamic
from transformers import AutoModel

# Pinned revisions, read from the Hugging Face API on 2026-12-04.
MODELS = {
    "v1": ("NbAiLab/nb-sbert-base", "08d5129ef1505324e7b3440701709e3d5f80d8ca"),
    "v2": ("NbAiLab/nb-sbert-v2-base", "e339220279a5eb53b297c2991aea87b6141ac6f4"),
}
# Files transformers.js reads next to the model.
COPIED = ["config.json", "tokenizer.json", "tokenizer_config.json", "special_tokens_map.json",
          "modules.json", "1_Pooling/config.json", "config_sentence_transformers.json",
          "sentence_bert_config.json", "README.md"]
OPSET = 14
QUANTISED = {
    "model_quantized.onnx": {"weight_type": QuantType.QInt8, "per_channel": True},
    "model_q8_signed_per_matrix.onnx": {"weight_type": QuantType.QInt8},
    "model_q8_unsigned_per_matrix.onnx": {"weight_type": QuantType.QUInt8},
}


def sha256(path):
    digest = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def export(source, onnx_path):
    model = AutoModel.from_pretrained(source, torch_dtype=torch.float32, attn_implementation="eager").eval()
    ids = torch.tensor([[2, 1000, 2000, 3]], dtype=torch.long)
    inputs = (ids, torch.ones_like(ids), torch.zeros_like(ids))
    axes = {0: "batch", 1: "tokens"}
    with torch.no_grad():
        torch.onnx.export(
            model, inputs, str(onnx_path), opset_version=OPSET, do_constant_folding=True,
            input_names=["input_ids", "attention_mask", "token_type_ids"],
            output_names=["last_hidden_state"],
            dynamic_axes={"input_ids": axes, "attention_mask": axes, "token_type_ids": axes,
                          "last_hidden_state": axes},
            dynamo=False,
        )


def main(version, out_dir):
    repo, revision = MODELS[version]
    source = Path(snapshot_download(repo, revision=revision,
                                    allow_patterns=COPIED + ["model.safetensors"]))
    target = Path(out_dir) / f"nb-sbert-{version}-base"
    (target / "onnx").mkdir(parents=True, exist_ok=True)
    for name in COPIED:
        if (source / name).exists():
            (target / name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(source / name, target / name)
    export(source, target / "onnx" / "model.onnx")
    # 8-bit weights, activations quantised on the fly ("q8" in transformers.js).
    # The first try (unsigned weights, one scale per matrix) moved the vectors
    # too far from the original (mean cosine 0.87), so we make the variants
    # below and verify.py measures each. model_quantized.onnx is the one the
    # app would load: signed weights with one scale per output channel.
    for name, kwargs in QUANTISED.items():
        quantize_dynamic(str(target / "onnx" / "model.onnx"), str(target / "onnx" / name), **kwargs)
    sums = [f"{sha256(p)}  {p.relative_to(target)}" for p in sorted(target.rglob("*")) if p.is_file()]
    (target / "SHA256SUMS").write_text("\n".join(sums) + "\n")
    (target / "SOURCE.txt").write_text(
        f"Converted from https://huggingface.co/{repo} at revision {revision}\n"
        f"Licence: Apache-2.0 (as stated by the National Library of Norway on the model card)\n"
        f"Made by spikes/nb-sbert-onnx/convert.py (torch.onnx.export opset {OPSET}, "
        f"onnxruntime quantize_dynamic QInt8 per channel)\n")
    print(f"Wrote {target}")
    print("\n".join(sums))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
