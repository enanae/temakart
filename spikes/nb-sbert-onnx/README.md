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
   It fails the run if the 32-bit copy is not the same model (cosine below
   0.9999), or if the 8-bit copy is less close to the original than the
   private copy the bench used (mean cosine below 0.95, or any text below 0.88).
5. The files (without the large 32-bit file) are kept as the workflow artifact
   `nb-sbert-<v>-base-onnx` for 90 days, with the check results.

## Results

The run summary on the workflow's page lists the cosine checks, the bench
scores and the checksums. What we learned on the way, for NB-SBERT v1:

| Copy | Mean cosine to original | Lowest | Same nearest neighbour |
| --- | --- | --- | --- |
| Our 32-bit export | 1.0000 | 1.0000 | 100 % |
| Our 8-bit, signed weights, one scale per output channel (the one we ship) | 0.964 | 0.914 | 83 % |
| The private 8-bit copy used in the bench | 0.963 | 0.892 | 84 % |
| 8-bit, unsigned weights, one scale per matrix | 0.870 | 0.768 | 79 % |
| 8-bit, signed weights, one scale per matrix | 0.663 | 0.493 | 66 % |
| Original, cut at its default 75 tokens instead of 512 | 0.997 | 0.895 | 92 % |

The 8-bit rows above come from native ONNX Runtime on one GitHub runner. On
another runner the signed 8-bit files gave nonsense natively (cosine about
0.01, the private copy too), because some x86 processors overflow in the fast
8-bit sum native ONNX Runtime uses. The browser runs WebAssembly, which does
not have that problem: its vectors were the same on both runners (mean 0.964).
So the check that decides is the browser's own vectors.

How the 8-bit numbers are stored matters a lot for this model: one scale for a
whole weight matrix loses too much. With one scale per output channel, our copy is as
close to the original as the private copy the bench measured. The original
model cuts texts at 75 tokens; transformers.js reads up to 512, which changes
long paragraphs a little (lowest 0.895).

## Final run: v1 or v2

Run 47362895701 (commit 382c1ac) passed for both versions. Numbers from the
browser (transformers.js in headless Chromium, 4 cores, one thread used),
our 8-bit copy, on the made-up interview data:

| | v1 | v2 |
| --- | --- | --- |
| Neighbour lift beyond copies, paragraphs | 4.36 | 4.33 |
| Neighbour lift, whole answers | 2.41 | 2.45 |
| Neighbour lift, sentences | 4.23 | 4.86 |
| Paragraphs per second | 7.8 | 8.1 |
| Peak model memory in the page (MB) | 475 | 475 |
| Browser vectors vs original, mean cosine (lowest) | 0.964 (0.896) | 0.954 (0.884) |
| `onnx/model_quantized.onnx` SHA-256 | `0dcc2523…95ae56` | `1bdb55d2…16a1e4` |

**Choice: v2.** It ties with v1 on paragraphs and whole answers, is clearly
better on single sentences, costs the same, and is the version the National
Library now maintains. Its 8-bit copy is a little further from its own
original than v1's, but within the limits above.

The peak memory here is measured in headless Chromium on a GitHub runner, so
it is not directly comparable with the 770 MB measured for the private copy
in a desktop browser during the bench.
