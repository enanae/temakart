# Story H10: a static embedding model (model2vec type)

A static model looks each word piece up in a table and averages the rows, so
it reads very fast. The question: does it find similar Norwegian paragraphs
well enough to offer in the app?

`bench.py` measures it on the made-up interview units
(`test-data/embedding-bench/bench-data.json`) with the model bench's score,
the neighbour lift, beside multilingual MiniLM run the same way in Python.
The workflow `.github/workflows/static-model-bench.yml` runs it on a GitHub
runner (2 cores), because the cloud sandbox cannot reach Hugging Face.

## Result (run 47558655824, 5 Dec 2026)

Model: `minishlab/potion-multilingual-128M` at revision
`73908c3438cf03b6a01bcb9611d62b23d0726f08`, licence MIT. Table of 500,353 word
pieces × 256 numbers: 489 MB as shipped (float32, also the ONNX file), about
122 MB if we made an 8-bit copy.

| Neighbour lift (beyond copies in brackets) | Paragraphs | Answers | Sentences | Read 1,367 paragraphs |
| --- | --- | --- | --- | --- |
| potion-multilingual-128M (static) | 5.95 (2.84) | 2.74 (2.09) | 9.26 (2.85) | 0.08 s |
| paraphrase-multilingual-MiniLM-L12-v2 | 5.84 (3.92) | 2.72 (2.31) | 9.41 (4.08) | 8.4 s |

The plain lift is as good as MiniLM's, but only because the static model
finds paragraphs built from the same sentence template, which share words.
Once those copies are left out, which is what matters for real interviews,
it finds a shared theme clearly less often (2.84 against 3.92 for paragraphs).

**Decision: not offered.** It is 100 times faster, but reading is not the slow
part for 200 interviews, it is weaker at meaning, and its file is four times
MiniLM's download. The Computer tools screen lists it under "Not offered" with
this reason.
