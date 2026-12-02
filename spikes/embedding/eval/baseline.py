"""A word-counting baseline (TF-IDF), to show what the models add.

It only knows which words two texts share. It cannot know that "nynorsk
'ikkje'" and "bokmål 'ikke'" mean the same, or that an implicit sentence is
about a theme. If a model does not beat this, it is not worth its 118 MB.
"""
import re
from collections import Counter

import numpy as np

from units import UnitSet, normalise_rows

WORD = re.compile(r"\w+", re.UNICODE)


def _tokens(text):
    return WORD.findall(text.lower())


class TfIdf:
    def __init__(self, texts):
        document_frequency = Counter(w for t in texts for w in set(_tokens(t)))
        self.vocabulary = {w: i for i, w in enumerate(sorted(document_frequency))}
        n = len(texts)
        self.idf = np.array([np.log((1 + n) / (1 + document_frequency[w])) + 1 for w in sorted(document_frequency)],
                            dtype=np.float32)

    def transform(self, texts):
        matrix = np.zeros((len(texts), len(self.vocabulary)), dtype=np.float32)
        for row, text in enumerate(texts):
            for word, count in Counter(_tokens(text)).items():
                if word in self.vocabulary:
                    matrix[row, self.vocabulary[word]] = count
        return normalise_rows(matrix * self.idf)


def baseline_units(units, query_texts):
    model = TfIdf(units.texts)
    copy = UnitSet("tf-idf baseline", units.kind, units.ids, units.interview_ids, units.texts,
                   model.transform(units.texts))
    return copy, model.transform(query_texts)
