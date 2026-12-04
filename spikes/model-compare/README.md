# Story H10: which sentence embedding models to offer

A browser bench that loads one sentence embedding model at a time with
transformers.js, embeds the synthetic interview units, and scores them
against the synthetic answer key. Only made-up data; never the real dataset.

Report (plain English, with the recommendation):
https://claude.ai/artifact/1MoBpG2tjSZ8fWvFS2v2Jn

Short answer: keep multilingual MiniLM as the default, and offer NB-SBERT base
(National Library of Norway) as "most accurate for Norwegian" on 8 GB+
laptops, after we make and pin our own browser copy of it.

## Files

| File | What it does |
| --- | --- |
| `models.js` | The candidates, as transformers.js loads them from Hugging Face |
| `metrics.js` | Port of `../embedding/eval/metrics.py` to the browser |
| `bench.js` | Loads a model, measures load time, speed, WebAssembly and JS memory, scores each unit kind |
| `export_units.mjs`, `label_units.py` | Build `test-data/embedding-bench/bench-data.json` (units + answer-key labels) |
| `test/check_port.py`, `test/check_port.mjs` | Check that `metrics.js` gives the Python numbers (within 2 %, ties between identical texts) |
| `harness/local-speed.mjs` | Speed check in the cloud sandbox with the checksum-pinned MiniLM copy |
| `summarise.py` | `results/bench-results.json` to `results/tables.md` |
| `results/` | Raw results from the run on 2026-12-04 (Claude app browser, Apple M-series Mac, one WebAssembly thread) |

## How it was run

In the Claude desktop app's built-in browser, on a huggingface.co page, each
model in its own iframe so its WebAssembly memory could be measured alone:

```js
const base = 'https://cdn.jsdelivr.net/gh/enanae/temakart@<commit>/';
const b = await import(base + 'spikes/model-compare/bench.js');
b.start({ model: 'nb-sbert-q8', dataUrl: base + 'test-data/embedding-bench/bench-data.json',
  transformersUrl: 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2' });
// window.__bench.status / .step / .result
```

Speed comes from a second pass (`speedUnits: 300`), back to back for all
models, because the first runs were partly made while the browser pane was
hidden, which slows it down. `results/speed-results.json` holds that pass.

## Findings that matter for the app

- `model_q4` files of EmbeddingGemma need GatherBlockQuantized, which the
  WebAssembly runtime lacks; `model_no_gather_q4` runs but reads under one
  paragraph a second.
- For the base-size XLM-R models (MPNet, E5 base) the WebAssembly heap alone is
  about 730 MB. Their word table is the same kind as MiniLM's, so the
  vocabulary trim from the memory work (app PR 58) could apply.
- The only browser copy of NB-SBERT is `lebchen/nb-sbert-base-onnx`, made by a
  private person. Convert `NbAiLab/nb-sbert-base` ourselves before shipping.
