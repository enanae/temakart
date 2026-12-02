# Semantic Content Analysis

A browser tool that helps master's students and part-time researchers explore a
set of interviews (for example about 200 Norwegian student interviews in an
Excel file). The tool turns the text into embeddings, shows the interviews as
points on a map, and lets the user build a theme bank by tagging clusters.

## Privacy first

The interview data is treated as yellow or red classified. Interview text must
never leave the user's computer:

- Embeddings are made **in the browser** by a local model. No outside AI
  service sees the text.
- **Never commit real interview data to this repository.** Use only the
  synthetic test dataset. The `.gitignore` blocks common data files
  (`.xlsx`, `.csv` and so on) outside the `test-data/` folder.

## Sprint 1 goal

By the end of sprint 1, a user can load an Excel file of interviews, see them
as points on a map, and tag a cluster with a theme.

The stories, in order:

1. **Wave 1:** simulated user interviews (1.1) and a synthetic Norwegian
   interview dataset (1.2).
2. **Wave 2:** design options for the conversion view (2.1) and the semantic
   map (2.2), and a spike on local in-browser embedding models (3.1).
3. **Wave 3:** load and see (4.1), tag a cluster with a theme (4.2), and a
   simulated user test round (4.3).

The full backlog lives in the project's Sprint 1 backlog document.

## Status

Nothing user-facing is built yet. The embedding spike (3.1) is in
[`spikes/embedding/`](spikes/embedding/README.md): it recommends running
`paraphrase-multilingual-MiniLM-L12-v2` in the browser with transformers.js,
with the paragraph as the default unit.
