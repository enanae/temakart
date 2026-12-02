"""Recovers which sentence template each answer-key sentence came from.

The synthetic data is built from about 170 templates, so the same sentence
(with small variations) appears in many interviews. That makes the data
easier than real interviews: even plain word counting finds the copies. To
measure what a model understands beyond copying, the evaluation needs to
know which sentences are copies of each other.

The generator has a fixed random seed, so running it again gives the same
sentences. We run it with a small wrapper that notes the template behind
every sentence it writes. The generator itself is not changed.
"""
import sys
from pathlib import Path

GENERATOR_DIR = Path(__file__).resolve().parents[3] / "test-data" / "generator"


def template_of_sentence():
    """Returns {(answer_id, sentence text): template id}."""
    sys.path.insert(0, str(GENERATOR_DIR))
    import generate  # noqa: E402  (the generator is not a package)

    found = {}
    template_ids = {}
    original_answer, original_render = generate.AnswerComposer.answer, generate.AnswerComposer.render

    def answer(self, q):
        self.current_answer_id = f"{self.r.interview_id}-S{q}"
        return original_answer(self, q)

    def render(self, sentence, position, q, codes):
        rendered = original_render(self, sentence, position, q, codes)
        template_id = template_ids.setdefault(sentence.template, len(template_ids))
        found[(self.current_answer_id, rendered.text)] = template_id
        return rendered

    generate.AnswerComposer.answer, generate.AnswerComposer.render = answer, render
    try:
        generate.build()
    finally:
        generate.AnswerComposer.answer, generate.AnswerComposer.render = original_answer, original_render
    return found
