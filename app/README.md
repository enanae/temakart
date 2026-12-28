# temakart app (first version)

The first clickable version of temakart. It does one thing end to end:

> Load a file, read the answers with their most similar answers beside them
> and close by in space, and make a theme of answers I have confirmed.

Everything runs in the browser. The spreadsheet is read in memory, and the
language model runs on the user's own computer. No interview text is sent
anywhere, and the page shows a live count of what it has sent out.

## What is in it

| Screen | What the user does |
| --- | --- |
| Start | Chooses a spreadsheet (xlsx, xls, ods, csv) or tries the made-up test interviews. A returning person is told their work is saved in this browser |
| Check how we read your table | Only for a survey table laid out for people (groups across the top, section labels such as "1.year" in column A, one student per row inside each group). Says how the sheet was unfolded: a small drawing, the three groups (Faculty, Year, Prompt, each can be renamed), students per group, and how many empty cells were left out. Under it, the top of the sheet: pointing at a cell, or moving with the arrow keys, says what it becomes. "This is wrong" goes to Check the columns |
| Check the columns | Confirms which columns hold the answer, the person and the question (guessed for them), and ticks which background columns to show beside each answer (faculty by default; gender and age off) |
| Finding similar answers | Watches the model load and read each paragraph, inside a line marked "Your computer" |
| Read | Reads one answer with its 5 most similar answers from other people, as a list and as a small map. Tags themes, makes new ones, "Next unread" (key J), "Next similar" (K), "Back" (B), "Only other questions", whole interview one click away. The move buttons sit above the answer (in a bar at the bottom on a phone) so they never move |
| Theme suggestions | Says yes or no (keys Y and N) to answers close to the ones already confirmed. Nothing joins a theme without a yes; a no is remembered. Also where themes are made without an answer (a codebook), renamed, and deleted with Undo. Theme names are unique |
| Outliers | The 5% of paragraphs with no close neighbour from anyone else, leaving out answers that repeat a sentence from someone else |

Focus stays on the control that was pressed after every change, and screen
readers are told which answer opened. Themes seven to twelve are striped
versions of the six highlighters.

Themes, reading progress and the answer being read are kept in the browser
(unit ids, theme names and the file's name only, never interview text) and
come back when the same file is loaded again. So does what is typed in a field
and not used yet, such as a code not applied (src/core/typedText.js,
src/ui/typedFields.js). The file is read again on each
visit: keeping the model's numbers for the text would store something
derived from the interviews in the browser, which is a data protection
choice that has not been made.

Not in this version, on purpose: the whole map, typed search, sub-themes,
comparing groups, export. See the design docs linked from the project.

## Decisions it follows

- **Unit:** the paragraph (an answer split at blank lines).
- **Similar:** meaning, from `paraphrase-multilingual-MiniLM-L12-v2` (int8,
  118 MB), chosen in the embedding spike (`../spikes/embedding/README.md`).
  Shared words are shown underlined as evidence. Answers from the same
  person are never shown as neighbours.
- **Small map:** the answer being read sits in the middle. Each neighbour
  sits as far out as it is different (1 − cosine similarity); its direction
  comes from classical scaling of the group, so neighbours that are alike sit
  on the same side.
- **Brand:** style guide v1 (Figtree, white, highlighter colours only for
  themes a person made, grey for anything the computer suggests).

## Live site

Every merge to `main` builds the app and publishes it on GitHub Pages
(`.github/workflows/pages.yml`). The site holds only the app, the model and
the made-up test interviews; files a user loads stay in their browser.

## Run it

```bash
npm install
npm run fetch-model   # downloads the model once into model-files/ (checksums pinned)
npm run dev           # http://localhost:8000, reloads when you save a file
```

Other commands:

```bash
npm test              # unit tests (node:test)
npm run build         # static site in dist/
node scripts/routes.mjs           # walk every method's route, laptop and phone (BROWSER=webkit, ONLY=qca,ta, SHOTS=folder); runs on every pull request in Chromium and WebKit
taskset -c 0,1 node scripts/perf.mjs   # load and read on 2 cores: time, longest page freeze, peak memory
node scripts/update-check.mjs     # work saved by version 1.0, and by this build, survives an app update; runs in the full route check
```

## How it is put together

```
src/
  main.js              wires the screens together
  file/                reading the spreadsheet and guessing columns
  core/                pure logic: units, neighbours, shared words, local layout,
                       unusual answers, themes, saved sessions
  embed/               the in-browser model, loaded from the app's own files;
                       it runs in a background worker (modelWorker.js), and the
                       page talks to it through modelClient.js
  privacy/             live count of what the page sends out
  ui/                  one module per screen or tab
scripts/build.mjs      bundles the app, copies fonts, the model and the runtime
```

The build cuts large files (model, tokenizer, WebAssembly runtime) into
parts of at most 14 MB, because some hosts limit file size, and the app
joins them again in memory. The model therefore loads the same way on a
laptop and on a hosted page. The runtime uses one thread, because several
threads need server headers that simple static hosts cannot set.

Weak laptops: the model starts and reads inside a background worker, so
the page keeps responding (buttons, scrolling, reload) the whole time.
Measured with scripts/perf.mjs on 2 cores, the longest page freeze went
from 68 s to under 0.1 s. Paragraphs are read 4 at a time (about 15-20 %
faster than 16, because short and long texts are padded less), and a
paragraph that appears more than once is read once. The model is loaded
once per visit and reused for the next file. Device profiles for the
simulated users are in the project's user-profiles/devices.md.

People can press "Start reading now" while the model works: they read and
make themes at once, and the similar answers, theme suggestions and unusual
answers appear when the model is done (the model's progress shows where
they will appear). Leaving the file stops the model, so the processor is
not kept busy for nothing.

"Remember this file on this computer" (off by default, Ane's
decision 2026-12-03) keeps the model's numbers for each paragraph in this
browser's IndexedDB (src/core/rememberedReadings.js), never the text. A
remembered file opens in about 2 seconds. Each paragraph is kept on its own,
found by a fingerprint of the model and that paragraph's exact text, with
nothing about the app's version in it: an app update finds everything again
(scripts/update-check.mjs), and a changed file only re-reads the changed
paragraphs. Unticking the box forgets the file's paragraphs.

With the box ticked the browser also keeps a copy of the file
(src/core/keptFiles.js; Ane chose this on 2026-12-03 so people can reopen
their file after an update in any browser). The copy holds the interview
text, and the box says so. The start page then offers "Open again".

The language model's files are kept in Cache Storage (src/embed/modelStore.js),
so they are not downloaded on every visit. A newer model or runtime gets a
new storage name from the build's sha256 fingerprints, and old copies are
deleted.

"Data stored in this browser" on the start page (src/ui/keptData.js) lists each
saved file's work, file copy and remembered similar answers, and the
language model, each with its size and its own Delete button, plus "Delete
everything temakart keeps". Only temakart's own data is deleted.

Memory: loading peaks at about 1.2 GB in Chrome, most of it the model
runtime itself. To keep it from going higher, the model weights are handed
to transformers.js as a stream that lets go of each downloaded piece once it
is read, and the downloads are released once the model runs.
