# Story 3.1: Local embedding spike

This folder answers one question for the first clickable version: **can a
browser turn about 200 Norwegian interviews into a map of meaning, on the
user's own computer, fast enough and well enough, without sending any text
anywhere?**

Short answer: **yes**, with one model and one unit size as the default, and
with some honest limits that are listed at the end.

## Recommendation

1. **Model: `paraphrase-multilingual-MiniLM-L12-v2`** (int8, 118 MB download,
   cached by the browser after the first visit). It was the best of the two
   at putting sentences about the same theme next to each other when they do
   not share words, and the best at matching a nynorsk or dialect paraphrase
   to its bokmål meaning. It is also the fastest.
2. **Unit: the paragraph** (an answer split at blank lines; a short answer
   stays whole). Sentences are a good "zoom in" option. Whole interviews
   should not be a map unit at all.
3. **No text leaves the machine.** In the test, the page made 46 requests, all
   of them plain downloads from our own local server. None carried data, and
   no request to any other host was even attempted.
4. **Speed is fine.** All 1,367 paragraphs took 16 seconds; all 2,966
   sentences took 24 seconds. Loading the model took about 3 seconds.
5. **Keep `multilingual-e5-small` as the second choice.** It did slightly
   better when the user types a theme description and searches whole
   answers, and it finds a few more hinted-at (implicit) sentences. If the
   tool later leans on typed search more than on the map, test it again.

## What we measured, from the ground up

### What an embedding is, in this tool

A model reads a piece of text and turns it into a list of 384 numbers. Think
of the list as a position in a space with 384 directions. Texts that mean
similar things should end up near each other. "Near" is measured as the angle
between the two positions (cosine similarity): 1 means same direction, 0 means
unrelated.

The map the user will see is a flattened picture of this space. So the
question "is the model good?" becomes "are the points next to each other
about the same thing?".

### The candidates

| Candidate | What it is | Max text length |
| --- | --- | --- |
| `multilingual-e5-small` | Microsoft's small multilingual model, 100 languages including Norwegian | 512 tokens (roughly 350 words) |
| `paraphrase-multilingual-MiniLM-L12-v2` | sentence-transformers model trained to find paraphrases, 50+ languages including Norwegian | 128 tokens (roughly 90 words) |
| TF-IDF baseline | Plain word counting. Not a candidate. It shows how far you get by matching shared words only | none |

Both models run in the browser with
[transformers.js](https://github.com/huggingface/transformers.js) on top of
ONNX Runtime Web (WebAssembly). Both are int8 versions, 118 MB each.

Larger models (such as `multilingual-e5-base`, BGE-M3 or a Norwegian model
from the National Library) could not be tested, because the sandbox could not
reach Hugging Face. See "Limits" below.

### The data and the answer key

The synthetic dataset from story 1.2: 200 interviews, 1,195 non-empty answers,
in bokmål, nynorsk and two dialects. The answer key says which of the 11
planted themes and sub-themes each interview, answer and sentence carries, and
which sentences are only hints (implicit) or traps (share words with a theme
but do not express it).

The page never reads the answer key. Only the evaluation scripts in `eval/`
do, after the page has made the vectors.

### A problem with the test data, and how we worked around it

The first results looked too good: every model, **including plain word
counting**, had 86 to 89 percent of a sentence's nearest neighbours about the
same theme. The reason is that the synthetic data is built from 171 sentence
templates. The same sentence, with small changes, appears in many interviews.
Finding copies needs no understanding.

So every neighbour score below comes in a "beyond copies" version: a
neighbour built from the same template does not count. This is the number
that says something about meaning. (We recover the templates by re-running the
seeded generator with a small wrapper; see `eval/templates.py`.)

For the same reason the dialect test on the dataset was too easy: a dialect
sentence and its bokmål twin share most words. So we also wrote 12
**paraphrase probes** by hand (`probes/paraphrase-probes.json`). Each has:

- an anchor sentence in bokmål,
- a paraphrase with the same meaning but other words, in nynorsk or dialect,
- the same paraphrase in bokmål, to separate "other words" from "other
  written form",
- a trap that shares words with the anchor but means something else.

### Results

#### 1. Are neighbours about the same thing? (beyond copies)

"Lift" means: how many times more often a neighbour shares a theme than you
would expect by picking at random. 1.0 is no better than chance.

| Unit | MiniLM | e5-small | Word counting |
| --- | ---: | ---: | ---: |
| Sentence | **4.0** | 3.0 | 1.9 |
| Paragraph | **3.9** | 3.2 | 1.5 |
| Answer | **2.3** | 2.2 | 1.8 |
| Whole interview | 1.2 | 1.2 | 1.0 |

Both models clearly beat word counting, so they do capture meaning beyond
shared words. MiniLM is best for sentences and paragraphs. Whole interviews
are barely better than chance: an interview carries about two themes on
average, so its single point is a blur of several topics.

#### 2. Hand-written paraphrase probes (12)

A probe is passed when the paraphrase is closer to the anchor than the
word-sharing trap is.

| | MiniLM | e5-small | Word counting |
| --- | ---: | ---: | ---: |
| Passed, paraphrase in nynorsk or dialect | **5 of 12** | 2 of 12 | 0 of 12 |
| Passed, same paraphrase in bokmål | **6 of 12** | 4 of 12 | 0 of 12 |

Two things to take from this:

- **The written form costs a little, not a lot.** Moving the paraphrase from
  bokmål to nynorsk or dialect lowered its similarity to the anchor from 0.48
  to 0.39 for MiniLM (and from 0.90 to 0.85 for e5, which squeezes all its
  scores into a narrow band near 1). It lost one probe for MiniLM and two for
  e5.
- **Shared words still pull hard.** Even in bokmål, both small models often
  rated the word-sharing trap closer than the true paraphrase. The traps were
  written to be hard, and 12 probes is a small sample, but the lesson for the
  design is real: the map will sometimes place sentences together because
  they share words, not meaning. The user needs to see the text behind the
  points (need 3 from story 1.1).

On the dataset itself, nynorsk and dialect sentences found their bokmål twin
as nearest neighbour almost as often as bokmål sentences did (89 to 92
percent against 94 percent), and their neighbours shared a theme nearly as
often (0.85 against 0.88 for MiniLM). Nynorsk sentences
huddle a little with other nynorsk sentences (about twice as often as chance),
but less than with word counting.

#### 3. Typed theme search

We searched with each theme's name, and with its name plus a one-sentence
definition, and checked how high the true units ranked (mean average
precision; higher is better).

| Unit | MiniLM (name / description) | e5-small | Word counting |
| --- | --- | --- | --- |
| Sentence | 0.19 / 0.29 | 0.16 / 0.26 | 0.13 / 0.29 |
| Paragraph | 0.28 / 0.37 | 0.21 / 0.39 | 0.20 / 0.40 |
| Answer | 0.29 / 0.39 | 0.22 / 0.43 | 0.21 / 0.42 |

Typed search works, but here the models do **not** beat word counting. The
definitions use the same words as the explicit template sentences, so word
matching does well. Where the models help is with hinted-at sentences: e5
put 14 percent of implicit sentences in the top results, MiniLM 9 percent,
word counting 7 percent. Traps landed there about as often as implicit
sentences (10 to 13 percent).

Design consequence: search should rank, not decide. A "more like these"
search from sentences the user has already tagged will likely work better
than a typed definition, and is worth testing in sprint 2.

#### 4. Suggested clusters

We split the units into 15 clusters and checked, for each planted theme, how
well the best-matching cluster covers it (F1, from 0 to 1).

| Unit | MiniLM | e5-small | Word counting |
| --- | ---: | ---: | ---: |
| Sentence | 0.26 | 0.23 | 0.18 |
| Paragraph | 0.35 | **0.39** | 0.25 |
| Answer | 0.34 | 0.37 | 0.26 |

The strong themes (T1 clashing language, T2 uneven workload, T3 unclear
assessment) and the cooperation benefit (T4.2) come out as recognisable
clusters at answer level (F1 around 0.45 to 0.7). The weak
themes (T6, T7, T8) do not form clusters of their own; a user would need
search to find them. That matches how the data was planted.

#### 5. Speed

Measured in headless Chromium in the cloud sandbox (4 CPU cores, no GPU),
which is roughly comparable to an ordinary laptop.

| Unit | Count | MiniLM, 4 threads | e5-small, 4 threads | MiniLM, 1 thread |
| --- | ---: | ---: | ---: | ---: |
| Sentence | 2,966 | 24 s | 28 s | 65 s |
| Paragraph | 1,367 | 16 s | 20 s | not measured |
| Answer | 1,195 | 18 s | 21 s | 58 s |
| Whole interview | 200 | 9 s | 24 s | not measured |

Model load (from local disk, already downloaded): about 3 seconds. The first
visit also downloads 118 MB for the model plus a 17 MB tokenizer; after that
the browser keeps them.

**Hosting note:** using several CPU threads needs the page to be served with
two security headers (`Cross-Origin-Opener-Policy: same-origin` and
`Cross-Origin-Embedder-Policy: require-corp`). Without them the browser falls
back to one thread, which is about 2.5 to 3 times slower. Some free hosts
(for example GitHub Pages) cannot set headers; there are workarounds, but it
should be part of the hosting decision.

#### 6. Length limits

MiniLM reads at most 128 tokens. Of the 1,367 paragraphs, 2 were cut. Of the
1,195 answers, 29 were cut. Of the 200 whole interviews, 176 were cut. e5
reads up to 512 tokens and cut 8 interviews. Real transcripts tend to have
longer answers than this synthetic set, which is another reason to embed
paragraphs (and to split very long paragraphs) rather than whole answers.

#### 7. Privacy check

`harness/run-spike.mjs` blocks and logs every request to any host other than
the local server, and records every request the page makes. Result for the
whole run (both models, all units, theme queries and probes):

- 46 requests, all `GET`, all to `127.0.0.1`.
- 0 requests with a body (nothing was sent, only files fetched).
- 0 attempts to reach any other host.

The requests were for the page, its script, the WebAssembly runtime, the
model and tokenizer files, and the synthetic Excel file. See
`results/network.json`.

This works because transformers.js is configured with remote models turned
off and with the WebAssembly runtime served from our own folder (by default
it would fetch both from the internet). The real app must keep these
settings; `src/embedder.js` shows how.

## Limits of this spike

- **The test data is easier than real interviews.** It is built from
  templates, so the "beyond copies" scores and the 12 hand-written probes are
  the numbers to trust, and the probe set is small. A Norwegian speaker
  writing 30 to 50 more probes (especially in real dialect, not word-swapped
  dialect) would make the dialect answer much firmer.
- **Only small models were tested.** Hugging Face is blocked in the cloud
  sandbox, so the two models came from npm packages that carry copies of
  the Hugging Face files. Their checksums are pinned in
  `scripts/fetch-models.sh`, but we could not compare them with Hugging Face
  directly. Before shipping, download the model from Hugging Face, check the
  sums, and serve the files from our own host.
- **No GPU (WebGPU) test.** The sandbox has no GPU. On a laptop with WebGPU,
  larger models may become fast enough.
- **One browser.** Chromium only. Firefox and Safari should be checked in
  story 4.3.
- **The map itself (flattening 384 directions into 2) was not tested.** That
  belongs to stories 2.2 and 4.1.

## How to run it

Needs Node 20+, Python 3.11+ with `numpy` and `openpyxl`, and Playwright with
Chromium (for the automatic run).

```
cd spikes/embedding
npm install
npm run fetch-models          # downloads and checks the two models (236 MB)
npm run build                 # bundles src/ into dist/spike.js
npm test                      # unit tests for the text splitting
python3 eval/make_queries.py  # theme search queries from the answer key
npm run spike                 # runs everything in headless Chromium, about 8 minutes
python3 eval/evaluate.py      # scores against the answer key
```

To click through the page by hand: `npm run serve`, then open
<http://127.0.0.1:8000/>.

## Files

| Path | What it does |
| --- | --- |
| `index.html`, `src/` | The test page. `units.js` splits text into units, `embedder.js` runs the model locally, `dataset.js` reads the Excel file |
| `harness/` | A small local web server and the Playwright script that drives the page and logs the network |
| `eval/` | Python scripts that score the vectors against the answer key |
| `probes/` | The 12 hand-written paraphrase probes |
| `model-configs/` | The small config files the models need next to the model file |
| `results/` | `tables.md` (all numbers), `metrics.json`, `timings.json`, `network.json`. The vectors themselves are not committed |
