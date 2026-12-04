"""Generate the synthetic Norwegian student interview dataset and its answer key.

Topic of the imagined study: how students experience interdisciplinarity
(tverrfaglighet) in higher education.

Run:  python3 generate.py OUTPUT_DIR
Writes studentintervjuer_tverrfaglighet.xlsx (the data a user would load) and
fasit_temaer.xlsx (the answer key, kept apart so the app never sees it).
The random seed is fixed, so the same files come out every time.
"""

import random
import re
import sys
from dataclasses import dataclass, field
from datetime import date, timedelta
from pathlib import Path

from text_bank import (CONNECTORS, LAST_WORD_INTRO, NEUTRAL, OPENERS,
                       QUESTIONS, TAILS, THEMES)
from written_forms import convert
from workbooks import write_answer_key, write_dataset

SEED = 20261202
INTERVIEW_COUNT = 200
MAX_THEMES_PER_ANSWER = 2

THEME_BY_CODE = {t.code: t for t in THEMES}


HUM = "Humaniora"
SAMF = "Samfunnsvitenskap"
NAT = "Naturvitenskap og teknologi"
HELSE = "Medisin og helsefag"
UTD = "Utdanningsvitenskap"
JUS = "Rettsvitenskap"


@dataclass(frozen=True)
class Program:
    name: str          # as written in the data
    spoken: str        # as a student says it: "Jeg går andre året på ..."
    faculty: str
    years: int
    soft: bool = False        # social science, humanities or education
    profession: bool = False  # leads to a specific profession, with placements


PROGRAMS = [
    Program("Historie", "historie", HUM, 3, soft=True),
    Program("Filosofi", "filosofi", HUM, 3, soft=True),
    Program("Nordisk språk og litteratur", "nordisk", HUM, 5, soft=True),
    Program("Arkeologi", "arkeologi", HUM, 3, soft=True),
    Program("Sosiologi", "sosiologi", SAMF, 3, soft=True),
    Program("Psykologi", "psykologi", SAMF, 5, soft=True, profession=True),
    Program("Statsvitenskap", "statsvitenskap", SAMF, 5, soft=True),
    Program("Økonomi og administrasjon", "økonomi og administrasjon", SAMF, 3),
    Program("Informatikk", "informatikk", NAT, 5),
    Program("Biologi", "biologi", NAT, 3),
    Program("Kjemi", "kjemi", NAT, 5),
    Program("Bygg (ingeniør)", "bygg", NAT, 3, profession=True),
    Program("Industriell design", "industriell design", NAT, 5),
    Program("Medisin", "medisin", HELSE, 5, profession=True),
    Program("Sykepleie", "sykepleie", HELSE, 3, profession=True),
    Program("Sosialt arbeid", "sosialt arbeid", HELSE, 3, soft=True, profession=True),
    Program("Grunnskolelærer", "lærerutdanninga", UTD, 5, soft=True, profession=True),
    Program("Rettsvitenskap", "jussen", JUS, 5, profession=True),
]
# Which faculty each kind of benefit (sub-theme of T4) is planted in.
BENEFIT_FACULTY = {"T4.1": HUM, "T4.2": SAMF, "T4.3": NAT}
CITIES = {"Oslo": 30, "Bergen": 20, "Trondheim": 20, "Tromsø": 10,
          "Stavanger": 10, "Kristiansand": 10}
EXPERIENCE = {"Obligatorisk tverrfaglig emne": 45,
              "Valgfritt tverrfaglig emne": 30,
              "Tverrfaglig prosjekt med ekstern oppdragsgiver": 25}
YEAR_WORDS = {1: "første", 2: "andre", 3: "tredje", 4: "fjerde", 5: "femte"}
INTERVIEWERS = ["IA", "KL", "MS"]
TALKATIVENESS = {"kort": 25, "middels": 50, "lang": 25}
PROPER_NOUNS = {"Canvas", "Canvas-siden", "Teams"}
TRAP_CHANCE = 0.5  # how often a trap sentence is allowed into the neutral pool


@dataclass
class Respondent:
    interview_id: str
    gender: str
    age: int
    program: Program
    city: str
    year: int
    experience: str
    interviewer: str
    interview_date: date
    written_form: str
    talkativeness: str
    themes: list = field(default_factory=list)
    theme_questions: dict = field(default_factory=dict)  # code -> [q numbers]

    @property
    def level(self):
        return "Master" if self.year >= 4 else "Bachelor"


@dataclass
class RenderedSentence:
    text: str
    themes: tuple
    kind: str
    trap_for: str


@dataclass
class Answer:
    answer_id: str
    question: int
    sentences: list
    paragraph_breaks: set
    note: str = ""

    @property
    def text(self):
        parts = []
        for i, s in enumerate(self.sentences):
            if i == 0:
                parts.append(s.text)
            elif i in self.paragraph_breaks:
                parts.append("\n\n" + s.text)
            else:
                parts.append(" " + s.text)
        return "".join(parts)

    @property
    def themes(self):
        return sorted({c for s in self.sentences for c in s.themes})


# ---------------------------------------------------------------------------
# Respondents and theme assignment
# ---------------------------------------------------------------------------

def make_respondent(rng, number):
    program = rng.choice(PROGRAMS)
    city = weighted(rng, CITIES)
    year = rng.randint(1, program.years)
    respondent = Respondent(
        interview_id=f"INT-{number:03d}",
        gender=weighted(rng, {"Kvinne": 58, "Mann": 40, "Annet": 2}),
        age=min(34, 18 + year + rng.choice([0, 0, 1, 1, 1, 2, 3, 5, 8])),
        program=program, city=city, year=year,
        experience=weighted(rng, EXPERIENCE),
        interviewer=rng.choice(INTERVIEWERS),
        interview_date=date(2026, 9, 14) + timedelta(days=rng.randint(0, 66)),
        written_form=pick_written_form(rng, city),
        talkativeness=weighted(rng, TALKATIVENESS),
    )
    respondent.themes = [t.code for t in THEMES
                         if rng.random() < theme_chance(t, respondent)]
    load = {q: 0 for q in QUESTIONS}
    for code in respondent.themes:
        questions = pick_questions(rng, THEME_BY_CODE[code], load)
        respondent.theme_questions[code] = questions
        for q in questions:
            load[q] += 1
    respondent.themes = [c for c in respondent.themes if respondent.theme_questions[c]]
    return respondent


def theme_chance(theme, r):
    """Base rate, adjusted to plant links between themes and background."""
    mandatory = r.experience == "Obligatorisk tverrfaglig emne"
    external = r.experience == "Tverrfaglig prosjekt med ekstern oppdragsgiver"
    elective = r.experience == "Valgfritt tverrfaglig emne"
    factor = {
        "T1": 1.4 if r.year <= 2 else 0.7,
        "T4.1": benefit_factor("T4.1", r),
        "T4.2": benefit_factor("T4.2", r),
        "T4.3": benefit_factor("T4.3", r) * (1.6 if external else 1.0),
        "T3": 1.5 if mandatory else 0.7,
        "T5": 1.9 if mandatory else (0.4 if elective else 0.6),
        "T6": 2.5 if r.level == "Master" else 0.6,
        "T7": 1.6 if mandatory else 0.6,
        "T8": 3.0 if r.program.soft or r.program.name == "Sykepleie" else 0.0,
    }.get(theme.code, 1.0)
    return min(theme.base_rate * factor, 0.95)


def benefit_factor(code, r):
    """Each kind of benefit is common in its own faculty and rare in the other two."""
    if r.program.faculty == BENEFIT_FACULTY[code]:
        return 3.5
    if r.program.faculty in BENEFIT_FACULTY.values():
        return 0.4
    return 1.0


def pick_questions(rng, theme, load):
    """Pick the answers where a theme comes up, at most two themes per answer."""
    low, high = theme.mentions
    count = rng.randint(low, high)
    pool = {q: w for q, w in theme.question_weights.items()
            if w > 0 and load[q] < MAX_THEMES_PER_ANSWER}
    chosen = []
    while pool and len(chosen) < count:
        q = weighted(rng, pool)
        chosen.append(q)
        del pool[q]
    return sorted(chosen)


def pick_written_form(rng, city):
    if city == "Trondheim" and rng.random() < 0.35:
        return "dialekt (trøndersk)"
    if city == "Tromsø" and rng.random() < 0.4:
        return "dialekt (nordnorsk)"
    if rng.random() < (0.3 if city == "Bergen" else 0.1):
        return "nynorsk"
    return "bokmål"


# ---------------------------------------------------------------------------
# Composing answers
# ---------------------------------------------------------------------------

class AnswerComposer:
    """Builds one respondent's answers, never repeating a sentence template."""

    SIZE = {  # talkativeness -> (neutral range, theme range)
        "kort": ((1, 1), (1, 1)),
        "middels": ((1, 2), (1, 2)),
        "lang": ((2, 4), (2, 4)),
    }

    def __init__(self, rng, respondent):
        self.rng = rng
        self.r = respondent
        self.used = set()

    def answers(self):
        return [self.answer(q) for q in QUESTIONS]

    def answer(self, q):
        answer_id = f"{self.r.interview_id}-S{q}"
        codes = [c for c in self.r.themes if q in self.r.theme_questions[c]]
        if not codes and q in (2, 3, 4, 5) and self.rng.random() < 0.012:
            return Answer(answer_id, q, [], set(),
                          note="Spørsmålet ble ikke stilt (tidsnød)")
        picked = self.theme_sentences(q, codes) + self.neutral_sentences(q, codes)
        if not picked:
            picked = self.take([s for s in NEUTRAL[q] if self.fits(s, q)], 1)
        if q != 5:
            self.rng.shuffle(picked)
        rendered = [self.render(s, i, q, codes) for i, s in enumerate(picked)]
        return Answer(answer_id, q, rendered, self.paragraph_breaks(len(rendered)))

    def theme_sentences(self, q, codes):
        _, (low, high) = self.SIZE[self.r.talkativeness]
        chosen = []
        for code in codes:
            count = 1 if q == 6 else self.rng.randint(low, high)
            candidates = [s for s in THEME_BY_CODE[code].sentences if self.fits(s, q)]
            if q == 5:
                framed = [s for s in candidates if s.only_q] if not chosen else []
                plain = [s for s in candidates if not s.only_q]
                lead = self.take(framed, 1)
                chosen += lead + self.take(plain, count - len(lead))
            else:
                chosen += self.take(candidates, count)
        return chosen

    def neutral_sentences(self, q, codes):
        (low, high), _ = self.SIZE[self.r.talkativeness]
        if q == 6:
            count = 0 if codes else 1
        elif codes:
            count = self.rng.randint(0, low)
        else:
            count = self.rng.randint(low, high)
        if q == 5:
            count = min(count, 1)
        pool = [s for s in NEUTRAL[q] if self.fits(s, q)
                and (s.kind != "trap" or self.rng.random() < TRAP_CHANCE)]
        return self.take(pool, count)

    def fits(self, sentence, q):
        if sentence.only_q and q not in sentence.only_q:
            return False
        if sentence.needs == "soft" and not self.r.program.soft:
            return False
        if sentence.needs == "not_medicine" and self.r.program.name == "Medisin":
            return False
        if sentence.needs == "profession" and not self.r.program.profession:
            return False
        return True

    def take(self, sentences, count):
        fresh = [s for s in sentences if s.template not in self.used]
        chosen = self.rng.sample(fresh, max(0, min(count, len(fresh))))
        self.used.update(s.template for s in chosen)
        return chosen

    def render(self, sentence, position, q, codes):
        text = expand(self.rng, sentence.template, self.r)
        if position == 0:
            intro = self.rng.choice(LAST_WORD_INTRO) if q == 6 and codes else self.rng.choice(OPENERS)
        else:
            intro = self.rng.choice(CONNECTORS)
        if intro.startswith("Men") and " men " in text:
            intro = ""
        if intro:
            text = intro + (text if intro.endswith(". ") else lower_first(text))
        if self.rng.random() < 0.12:
            text = add_tail(self.rng, text)
        if self.rng.random() < 0.03:
            text += self.rng.choice([" (ler)", " [uhørbart]", " (pause)"])
        text = convert(text, self.r.written_form)
        return RenderedSentence(text, sentence.themes, sentence.kind, sentence.trap_for)

    def paragraph_breaks(self, count):
        if self.r.talkativeness != "lang" or count < 4:
            return set()
        breaks = {self.rng.randint(2, count - 1)}
        if count >= 6 and self.rng.random() < 0.5:
            breaks.add(self.rng.randint(2, count - 1))
        return breaks


def expand(rng, template, respondent):
    text = template.replace("{PROGRAM}", respondent.program.spoken)
    text = text.replace("{ÅR}", YEAR_WORDS[respondent.year])
    innermost = re.compile(r"\{([^{}]*)\}")
    while innermost.search(text):
        text = innermost.sub(lambda m: rng.choice(m.group(1).split("|")), text)
    return re.sub(r" {2,}", " ", text)


def lower_first(text):
    first_word = text.split(" ", 1)[0].strip(",.")
    if first_word in PROPER_NOUNS or (len(first_word) > 1 and first_word.isupper()):
        return text
    return text[0].lower() + text[1:]


def add_tail(rng, text):
    if not text.endswith(".") or text.endswith("haha.") or len(text) < 30:
        return text
    tail = rng.choice(TAILS)
    if tail.split()[-1] in text:
        return text
    return text[:-1] + tail + "."


def weighted(rng, weights):
    keys = list(weights)
    return rng.choices(keys, weights=[weights[k] for k in keys])[0]


# ---------------------------------------------------------------------------

# Made-up details that could identify a student, for testing
# de-identification: first names, places, institutions, course codes and
# one indirect detail no rule can find. They are planted afterwards, with
# their own random numbers, so the rest of the data stays as it was.
IDENTIFIERS = [
    "Veilederen vår, Kari, hjalp oss mye.",
    "Jeg jobbet mest med Henrik og Ingrid fra økonomi.",
    "Emneansvarlig Per sa at vi kunne velge tema selv.",
    "Vi tok SOS1001 sammen før prosjektet.",
    "Det minnet meg om EXPHIL1000 første året.",
    "Jeg flyttet hit fra Hammerfest for å studere.",
    "Gruppa møttes på biblioteket i Volda.",
    "Vi hadde et seminar sammen med folk fra NTNU.",
    "En av oss pendlet fra Alta hver uke.",
    "Siden jeg er den eneste samiske studenten i kullet, ble jeg spurt om mye.",
    "Solveig i gruppa tok ansvar for rapporten.",
    "Vi lånte et rom på UiT en gang.",
]
IDENTIFIER_SEED = SEED + 1
IDENTIFIER_SHARE = 0.06


def plant_identifiers(interviews, seed=IDENTIFIER_SEED):
    rng = random.Random(seed)
    for respondent, answers in interviews:
        for answer in answers:
            if answer.sentences and rng.random() < IDENTIFIER_SHARE:
                text = convert(rng.choice(IDENTIFIERS), respondent.written_form)
                answer.sentences.append(RenderedSentence(text, (), "neutral", ""))
    return interviews


def build(seed=SEED, count=INTERVIEW_COUNT):
    rng = random.Random(seed)
    interviews = []
    for number in range(1, count + 1):
        respondent = make_respondent(rng, number)
        interviews.append((respondent, AnswerComposer(rng, respondent).answers()))
    return plant_identifiers(interviews)


def main(out_dir):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    interviews = build()
    write_dataset(interviews, out / "studentintervjuer_tverrfaglighet.xlsx")
    write_answer_key(interviews, out / "fasit_temaer.xlsx")
    print(f"Wrote {len(interviews)} interviews to {out}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "output")
