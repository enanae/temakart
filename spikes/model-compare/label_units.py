"""Step 2 of the bench data: attaches answer-key labels to the units.

Writes test-data/embedding-bench/bench-data.json. The browser bench page
reads it, embeds the texts, and scores the vectors against these labels.
The labels come from the synthetic answer key only (never real data).

Usage: python3 label_units.py /tmp/units.json
"""
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "embedding" / "eval"))

import answer_key  # noqa: E402
from units import Labeller, UnitSet  # noqa: E402

OUT = HERE.parents[1] / "test-data" / "embedding-bench" / "bench-data.json"
PROBES = HERE.parent / "embedding" / "probes" / "paraphrase-probes.json"
CLUSTERS, SEEDS = 15, (1, 2, 3)


def kmeans_starts(n):
    """The starting centres the Python evaluation picks, so JS matches it."""
    return [np.random.default_rng(seed).choice(n, CLUSTERS, replace=False).tolist() for seed in SEEDS]


def labelled(kind, rows, labeller):
    units = UnitSet("bench", kind, [r["id"] for r in rows], [r["interviewId"] for r in rows],
                    [r["text"] for r in rows], np.zeros((len(rows), 1)))
    labeller.label(units)
    return {
        "ids": units.ids,
        "interviewIds": units.interview_ids,
        "texts": units.texts,
        "themes": [sorted(t) for t in units.themes],
        "themeTemplates": [sorted(t) for t in units.theme_templates],
        "writtenForm": units.written_form,
        "sentenceKinds": units.sentence_kinds,
        "trapFor": units.trap_for,
        "template": units.template,
        "kmeansStarts": kmeans_starts(len(rows)),
    }


def main(units_file):
    rows = json.loads(Path(units_file).read_text())
    labeller = Labeller()
    themes = answer_key.themes()
    data = {
        "about": "Synthetic interview units with answer-key labels, for the in-browser model bench. Made up; not real data.",
        "themeCodes": [t.code for t in themes],
        "queries": [q for t in themes for q in (
            {"theme": t.code, "style": "name", "text": t.name},
            {"theme": t.code, "style": "description", "text": f"{t.name}. {t.definition}"})],
        "probes": json.loads(PROBES.read_text())["triples"],
        "kinds": {kind: labelled(kind, r, labeller) for kind, r in rows.items()},
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    print(f"Wrote {OUT} ({OUT.stat().st_size // 1024} KB); unmatched sentences: {labeller.unmatched_sentences}")


if __name__ == "__main__":
    main(sys.argv[1])
