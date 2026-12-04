# Our own browser copy of NB-SBERT

The model bench (`../model-compare/`, report
https://claude.ai/artifact/1MoBpG2tjSZ8fWvFS2v2Jn) recommends NB-SBERT base
as the "most accurate for Norwegian" model. The only browser copy on Hugging
Face was made by a private person, so this folder makes our own from the
National Library of Norway's official files and checks it.

## Licence

Both models are published by the National Library of Norway (NbAiLab) under
the **Apache License 2.0** (stated on each model card, read 2026-12-04). That
allows us to convert, ship and serve the files, as long as we keep the licence
and say that we changed the format. `SOURCE.txt` in each output says so.

| Model | Revision | Licence |
| --- | --- | --- |
| [NbAiLab/nb-sbert-base](https://huggingface.co/NbAiLab/nb-sbert-base) | `08d5129ef1505324e7b3440701709e3d5f80d8ca` | Apache-2.0 |
| [NbAiLab/nb-sbert-v2-base](https://huggingface.co/NbAiLab/nb-sbert-v2-base) | `e339220279a5eb53b297c2991aea87b6141ac6f4` | Apache-2.0 |

v2 (April 2026) is the National Library's newer version of the same model,
trained the same way from NB-BERT base. It is converted and measured too, so
we can pick the better one.

## How the copy is made

The GitHub Actions workflow `.github/workflows/nb-sbert-onnx.yml` runs this on
a GitHub runner, because the cloud sandbox cannot reach Hugging Face:

1. `convert.py` downloads the official files at the pinned revision, exports
   the BERT encoder to ONNX with `torch.onnx.export` (opset 14), and makes the
   8-bit copy with ONNX Runtime's `quantize_dynamic` (8-bit weights). The
   layout is what transformers.js expects (`onnx/model_quantized.onnx` + the
   tokenizer and config files). Pooling (the mean of the token vectors) stays
   outside the file, as for MiniLM. Every file gets a SHA-256 checksum in
   `SHA256SUMS`.
2. `verify.py texts` writes about 300 check texts: made-up interview
   paragraphs, the hand-written probes, and a few English and nynorsk
   sentences.
3. `../model-compare/harness/local-speed.mjs` loads our 8-bit copy in headless
   Chromium with transformers.js, exactly as the app does, runs the full
   bench, and embeds the check texts.
4. `verify.py v1|v2` compares the 32-bit file, the 8-bit file and the
   browser's own vectors with the original model run by sentence-transformers.
   It fails the run if the 32-bit copy is not the same model (lowest cosine
   below 0.9999) or the 8-bit copy moves any text too far (below 0.97).
5. The files (without the large 32-bit file) are kept as the workflow artifact
   `nb-sbert-<v>-base-onnx` for 90 days, with the check results.

## Results

See the run summary on the workflow's page. It lists the cosine checks, the bench
scores and the checksums.
