"""Builds a made-up survey export in the same LAYOUT as a real autumn 2026
survey on interdisciplinarity (one row per respondent, 69 columns: system
columns, study year and programme, 0/1 choice columns, short free-text
fields, 36 agree/disagree statements stored as text '1'-'5', two open
questions on advantages and disadvantages, then age, gender and consent).

Every answer text is from answers.txt, prior_studies.txt and
own_programme.txt, written by hand for this file. The statements and the
column names are made up too. Counts and shares follow the real file's
shape, measured in aggregate only.

Run: python3 build_survey.py <out.xlsx>   (seeded, same output every time)
"""
import random
import sys
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path

import openpyxl

HERE = Path(__file__).parent
SEED = 2026

# Programme code -> (respondents, weights for study year 1..5).
PROGRAMMES = {
    'tvp': (57, [34, 11, 12, 0, 0]),
    'Sosialantropologi (bachelor)': (45, [26, 9, 9, 1, 0]),
    'Pedagogikk (bachelor)': (45, [17, 16, 10, 2, 0]),
    'Kriminologi (bachelor)': (34, [19, 9, 5, 1, 0]),
    'utv': (28, [10, 6, 11, 1, 0]),
    'mko': (22, [5, 7, 3, 4, 3]),
    'fil': (21, [9, 7, 5, 0, 0]),
    'mus': (20, [7, 11, 2, 0, 0]),
    'bio': (14, [2, 6, 6, 0, 0]),
    'inf': (12, [3, 1, 0, 7, 1]),
    'Geografi (bachelor)': (5, [2, 3, 0, 0, 0]),
    'lek': (5, [3, 1, 1, 0, 0]),
    'oko': (4, [3, 1, 0, 0, 0]),
    'ret': (3, [1, 2, 0, 0, 0]),
}
# Answer bank codes -> programme values in the file.
BANK_CODE = {'tvp': 'tvp', 'ant': 'Sosialantropologi (bachelor)', 'ped': 'Pedagogikk (bachelor)',
             'krim': 'Kriminologi (bachelor)', 'utv': 'utv', 'mko': 'mko', 'fil': 'fil', 'mus': 'mus',
             'bio': 'bio', 'inf': 'inf', 'geo': 'Geografi (bachelor)', 'lek': 'lek', 'øko': 'oko', 'ret': 'ret'}

YEAR_QUESTION = 'Hvor langt har du kommet i studiet ditt? Velg det som passer best.'
STATEMENTS = [  # 36 made-up agree/disagree statements, 1 = helt uenig, 5 = helt enig
    'Jeg vet hva ulike fag er gode og mindre gode til.',
    'Jeg kjenner til hvordan andre fag samler inn og bruker data.',
    'Jeg kan beskrive hva som skiller kunnskap i mitt fag fra kunnskap i andre fag.',
    'Jeg legger merke til hva folk fra andre fag overser når de løser en oppgave.',
    'Jeg tenker over at ulike fag kan forklare det samme fenomenet ulikt.',
    'Når jeg står fast, leter jeg etter hjelp i litteratur fra andre fag.',
    'Jeg låner begreper eller metoder fra andre fag i mine egne oppgaver.',
    'Jeg spør medstudenter fra andre fag om råd når jeg jobber med eget fag.',
    'Jeg følger med på nyheter og forskning utenfor mitt eget fagområde.',
    'Jeg ser hvordan naturvitenskap og samfunnsvitenskap kan belyse hverandre.',
    'Etter en oppgave tenker jeg over hva jeg kunne gjort annerledes.',
    'Jeg går gjennom arbeidet mitt for å finne ut hva som kan bli bedre.',
    'Jeg bruker erfaringer fra tidligere oppgaver når jeg planlegger nye.',
    'Studiene har endret hvordan jeg ser på meg selv.',
    'Studiene har fått meg til å revurdere noe jeg var sikker på.',
    'Jeg gjør ting på andre måter nå enn før jeg begynte å studere.',
    'Jeg har oppdaget at noe jeg trodde var sant, ikke stemte.',
    'Jeg kan forklare noe fra mitt fag slik at folk uten bakgrunn i faget forstår det.',
    'Jeg kan gjengi hovedpoengene i en vanskelig teori med egne ord.',
    'Jeg kan diskutere teorier med studenter fra andre fag uten å miste dem underveis.',
    'Jeg samarbeider godt med studenter som har andre ferdigheter enn meg.',
    'Jeg bidrar til at gruppen når målene vi har satt oss.',
    'Jeg trives i grupper der oppgaven krever kunnskap fra flere fag.',
    'Jeg jobber godt sammen med studenter fra andre studieprogram.',
    'Jeg leser skjønnlitteratur på fritiden.',
    'Jeg leser populærvitenskap på fritiden.',
    'Jeg leser gjerne bøker eller artikler om fortiden.',
    'Jeg foretrekker tekster som handler om noe jeg kjenner fra eget liv.',
    'En god bok kan holde på meg i timevis.',
    'Jeg liker å skrive for å finne ut hva jeg mener.',
    'Når jeg har skrevet om noe, forstår jeg det på en ny måte.',
    'Kunnskap fra andre fag kan hjelpe oss å løse viktige problemer.',
    'Noen fag gir mer nyttig kunnskap enn andre.',
    'Noen fag er viktigere enn andre for å forstå verden.',
    'Alle fag har noe interessant ved seg.',
    'Alle fag kan bidra til at samfunnet utvikler seg.',
]
# Base weights for answers 1..5 per statement, in the spirit of the real
# shares (most answers 3-4, a few statements leaning strongly to 5).
LEAN = {31: [1, 2, 7, 27, 63], 34: [2, 6, 15, 27, 50], 35: [2, 4, 15, 29, 50],
        11: [0, 4, 19, 41, 36], 7: [18, 31, 30, 12, 9], 3: [7, 23, 38, 25, 7]}
DEFAULT_WEIGHTS = [5, 13, 30, 32, 20]

CHOICE_COLUMNS = (['retning.hum', 'retning.real', 'retning.samf'] +
                  ['fordyp.etikk', 'fordyp.politikk', 'fordyp.okonomi'] +
                  ['retning1.eng', 'retning1.fransk', 'retning1.hist', 'retning1.norsk', 'retning1.naturfag',
                   'retning1.relig', 'retning1.samf'] +
                  ['retning2.helse', 'retning2.infor'] +
                  ['retning3.geo', 'retning3.mat', 'retning3.stat'])
HEADERS = (['$submission_id', '$created', YEAR_QUESTION, 'studprog'] + CHOICE_COLUMNS +
           ['annet', 'tidlutd', 'tidlutd.fri', 'tverrerf.ingen', 'tverrerf.litt', 'tverrerf.mye'] +
           STATEMENTS + ['tverr.fordel', 'tverr.ulempe', 'alder', 'kjonn', 'samtykke'])
assert len(HEADERS) == 69

# Days with many answers (a survey handed out in class), then a thin tail.
BURST_DAYS = ['2026-09-02', '2026-09-18', '2026-10-02', '2026-10-05', '2026-10-27']


def read_bank(path):
    records, current, key = [], None, None
    for line in path.read_text(encoding='utf-8').splitlines():
        if line.startswith('#'):
            continue
        if line.startswith('  ') and current:  # continues an answer on a new line
            current[key] += '\n' + line[2:]
            continue
        if not line.strip():
            if current:
                records.append(current)
            current = None
            continue
        if line.startswith('P: '):
            current = {'P': line[3:]}
        elif line[:3] in ('F: ', 'U: '):
            key = line[0]
            current[key] = line[3:]
    if current:
        records.append(current)
    return records


def words(text):
    return len(text.split())


def choose_answers(rng, bank):
    """Keeps the target number of answer pairs per programme. Extra pairs
    are dropped at random from the shorter two thirds, so the mix of short
    and long answers stays close to the real file."""
    by_programme = {}
    for record in bank:
        by_programme.setdefault(BANK_CODE[record['P']], []).append(record)
    chosen = {}
    for programme, (count, _) in PROGRAMMES.items():
        records = by_programme[programme]
        extra = len(records) - count
        if extra > 0:
            ranked = sorted(records, key=lambda r: words(r['F']) + words(r['U']))
            pool = [r for r in ranked[: len(ranked) * 2 // 3] if r['F'] != r['U']]
            drop = {id(r) for r in rng.sample(pool, extra)}
            records = [r for r in records if id(r) not in drop]
        assert len(records) == count, programme
        rng.shuffle(records)
        chosen[programme] = records
    return chosen


def created_times(rng, n):
    times = []
    for _ in range(n):
        if rng.random() < 0.45:
            day = datetime.fromisoformat(rng.choice(BURST_DAYS)) + timedelta(hours=10 + rng.random() * 4)
        else:
            day = datetime(2026, 9, 2) + timedelta(days=rng.random() * 60, hours=8 + rng.random() * 14)
        times.append(day.replace(microsecond=0))
    return sorted(times)


def choice_flags(rng, programme):
    on = set()
    if programme == 'tvp':
        on.add(rng.choices(['retning.hum', 'retning.real', 'retning.samf'], [13, 22, 22])[0])
    elif programme == 'fil':
        on.update(rng.sample(['fordyp.etikk', 'fordyp.politikk', 'fordyp.okonomi'], 1 if rng.random() < 0.85 else 2))
    elif programme == 'lek' and rng.random() < 0.8:
        on.add('retning1.naturfag')
    elif programme == 'inf':
        on.add(rng.choice(['retning2.helse', 'retning2.infor']))
    elif programme == 'bio':
        on.add('retning3.stat' if rng.random() < 0.08 else 'retning3.mat')
    return [('1' if c in on else '0') for c in CHOICE_COLUMNS]


def experience(rng):
    level = rng.choices(['ingen', 'litt', 'mye'], [64, 200, 58])[0]
    flags = {'ingen': '0', 'litt': '0', 'mye': '0', level: '1'}
    roll = rng.random()
    if roll < 0.025:  # a few ticked two boxes, one ticked none, as in a real export
        flags['litt'] = '1'
        flags['ingen' if level != 'ingen' else 'mye'] = '1'
    elif roll < 0.028:
        flags = {'ingen': '0', 'litt': '0', 'mye': '0'}
    return [flags['ingen'], flags['litt'], flags['mye']]


def statements(rng):
    lean = rng.gauss(0, 0.6)  # people differ in how much they agree overall
    values = []
    for i in range(len(STATEMENTS)):
        weights = LEAN.get(i, DEFAULT_WEIGHTS)
        score = rng.choices(range(1, 6), weights)[0] + round(lean + rng.gauss(0, 0.3))
        values.append(str(min(5, max(1, score))))
    return values


def age(rng, year):
    if rng.random() < 0.1:
        return str(rng.randint(26, 54))
    return str(max(18, 18 + year + rng.choice([0, 0, 1, 1, 1, 2, 2, 3, 4])))


def gender(rng):
    return rng.choices(['kvinne', 'mann', 'annet', 'vil ikke svare'], [210, 98, 5, 2])[0]


def build(out_path):
    rng = random.Random(SEED)
    chosen = choose_answers(rng, read_bank(HERE / 'answers.txt'))
    prior = [line for line in (HERE / 'prior_studies.txt').read_text(encoding='utf-8').splitlines() if line]
    own = [line for line in (HERE / 'own_programme.txt').read_text(encoding='utf-8').splitlines() if line]
    rng.shuffle(prior)

    people = []
    for programme, (_, year_weights) in PROGRAMMES.items():
        for record in chosen[programme]:
            people.append((programme, rng.choices(range(1, 6), year_weights)[0], record))
    rng.shuffle(people)
    times = created_times(rng, len(people))
    submission_id = 46_900_000 + rng.randint(0, 20_000)
    has_prior = set(rng.sample(range(len(people)), 126))
    blank_statement = {(rng.randrange(len(people)), 2) for _ in range(2)}
    no_consent = set(rng.sample(range(len(people)), 2))

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Tverrfaglighet, høst 2026'
    ws.append(HEADERS)
    own_iter = iter(own)
    prior_iter = iter(prior)
    for i, (programme, year, record) in enumerate(people):
        submission_id += rng.randint(900, 5_000)
        said_prior = i in has_prior
        prior_text = next(prior_iter) if said_prior else ''
        if said_prior and prior_text and rng.random() < 0.07:  # some typed a line break
            prior_text = prior_text.replace(', ', '\n', 1).replace('. ', '.\n', 1)
        row = [submission_id, times[i], f'{year}.år', programme]
        row += choice_flags(rng, programme)
        row += [next(own_iter) if programme == 'mko' else None]
        row += ['ja' if said_prior else 'nei', prior_text or None]
        row += experience(rng)
        answers = statements(rng)
        for (who, column) in blank_statement:
            if who == i:
                answers[column] = None
        row += answers
        row += [record['F'], record['U'], age(rng, year), gender(rng), 'nei' if i in no_consent else 'ja']
        ws.append(row)
    # Two small inconsistencies a real export has: 'ja' with no text, 'nei' with text.
    ja_rows = [r for r in range(2, ws.max_row + 1) if ws.cell(r, 24).value == 'ja']
    nei_rows = [r for r in range(2, ws.max_row + 1) if ws.cell(r, 24).value == 'nei']
    moved = ws.cell(ja_rows[0], 25).value
    ws.cell(ja_rows[0], 25).value = None
    ws.cell(nei_rows[0], 25).value = moved
    wb.save(out_path)
    return people


if __name__ == '__main__':
    people = build(sys.argv[1] if len(sys.argv) > 1 else HERE / 'survey-autumn-test.xlsx')
    print(len(people), 'respondents', Counter(p for p, _, _ in people).most_common())
