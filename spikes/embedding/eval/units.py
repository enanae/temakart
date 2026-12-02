"""Loads the embedded units and attaches answer-key labels to them."""
import json
import re
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

import answer_key
from templates import template_of_sentence

EMBEDDINGS_DIR = Path(__file__).resolve().parent.parent / "results" / "embeddings"


@dataclass
class UnitSet:
    model: str
    kind: str
    ids: list
    interview_ids: list
    texts: list
    vectors: np.ndarray  # one L2-normalised row per unit
    themes: list = field(default_factory=list)  # frozenset per unit
    sentence_kinds: list = field(default_factory=list)  # sentences only
    trap_for: list = field(default_factory=list)  # sentences only
    written_form: list = field(default_factory=list)
    # Ids of the sentence templates behind the unit's themed sentences. Two
    # units that share one are partly copies of each other.
    theme_templates: list = field(default_factory=list)
    template: list = field(default_factory=list)  # sentences only


def normalise_rows(matrix):
    norms = np.linalg.norm(matrix, axis=1, keepdims=True)
    return matrix / np.where(norms == 0, 1, norms)


def _normalise_text(text):
    return re.sub(r"\s+", " ", text).strip().lower()


def load(model, kind):
    data = json.loads((EMBEDDINGS_DIR / model / f"{kind}.json").read_text())
    return UnitSet(
        model=model,
        kind=kind,
        ids=[u["id"] for u in data["units"]],
        interview_ids=[u["interviewId"] for u in data["units"]],
        texts=data["texts"],
        vectors=normalise_rows(np.array(data["vectors"], dtype=np.float32)),
    )


def load_queries(model):
    data = json.loads((EMBEDDINGS_DIR / model / "queries.json").read_text())
    return data["queries"], normalise_rows(np.array(data["vectors"], dtype=np.float32))


def interview_means(answers):
    """Represents each interview as the average of its answer vectors."""
    order = list(dict.fromkeys(answers.interview_ids))
    index = {iid: i for i, iid in enumerate(order)}
    sums = np.zeros((len(order), answers.vectors.shape[1]), dtype=np.float32)
    for iid, vector in zip(answers.interview_ids, answers.vectors):
        sums[index[iid]] += vector
    texts = {iid: [] for iid in order}
    for iid, text in zip(answers.interview_ids, answers.texts):
        texts[iid].append(text)
    return UnitSet(answers.model, "interview (mean of answers)", order, order,
                   ["\n\n".join(texts[i]) for i in order], normalise_rows(sums))


class Labeller:
    """Looks up answer-key labels for any unit kind."""

    def __init__(self):
        self.interview_themes = answer_key.interview_themes()
        self.answer_themes = answer_key.answer_themes()
        self.form = answer_key.interview_written_form()
        self.templates = template_of_sentence()
        self.sentences_by_paragraph = {}
        for s in answer_key.sentences():
            self.sentences_by_paragraph.setdefault((s.answer_id, s.paragraph), []).append(s)
        self.unmatched_sentences = 0

    def label(self, units):
        units.written_form = [self.form[i] for i in units.interview_ids]
        labeller = {
            "interview": self._interview, "interview (mean of answers)": self._interview,
            "answer": self._answer, "paragraph": self._paragraph, "sentence": self._sentence,
        }[units.kind]
        labelled = [labeller(uid, text) for uid, text in zip(units.ids, units.texts)]
        units.themes = [themes for themes, _, _, _ in labelled]
        units.sentence_kinds = [kind for _, kind, _, _ in labelled]
        units.trap_for = [trap for _, _, trap, _ in labelled]
        units.theme_templates = [frozenset(self._template(s) for s in sents if s.themes)
                                 for _, _, _, sents in labelled]
        units.template = [self._template(sents[0]) if len(sents) == 1 else None for _, _, _, sents in labelled]
        return units

    def _template(self, sentence):
        return self.templates[(sentence.answer_id, sentence.text)]

    def _sentences_where(self, keep):
        return [s for (answer_id, _), sents in self.sentences_by_paragraph.items() if keep(answer_id) for s in sents]

    def _interview(self, uid, _text):
        return self.interview_themes[uid], None, None, self._sentences_where(lambda a: a.startswith(uid + "-"))

    def _answer(self, uid, _text):
        return self.answer_themes[uid], None, None, self._sentences_where(lambda a: a == uid)

    @staticmethod
    def _split_id(uid):
        match = re.fullmatch(r"(.+)-P(\d+)(?:-(\d+))?", uid)
        return match.group(1), int(match.group(2))

    def _paragraph(self, uid, _text):
        answer_id, paragraph = self._split_id(uid)
        sentences = self.sentences_by_paragraph.get((answer_id, paragraph), [])
        return frozenset().union(*(s.themes for s in sentences)), None, None, sentences

    def _sentence(self, uid, text):
        """Finds the answer-key sentence this piece of text belongs to.

        Our splitter sometimes cuts a key sentence in two (for example after
        "..."), so we accept a key sentence that contains our piece.
        """
        answer_id, paragraph = self._split_id(uid)
        piece = _normalise_text(text)
        for s in self.sentences_by_paragraph.get((answer_id, paragraph), []):
            key_text = _normalise_text(s.text)
            if piece == key_text or piece in key_text or key_text in piece:
                return s.themes, s.kind, s.trap_for, [s]
        self.unmatched_sentences += 1
        return frozenset(), "ukjent", None, []
