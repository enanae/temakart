"""Writes the dataset workbook and the answer-key workbook."""

from collections import Counter

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

from text_bank import NEUTRAL, PARENT_THEMES, QUESTIONS, THEMES

HEADER_FILL = PatternFill("solid", fgColor="E8E4DA")
WRAP = Alignment(wrap_text=True, vertical="top")


# ---------------------------------------------------------------------------
# Dataset (what a user loads)
# ---------------------------------------------------------------------------

def write_dataset(interviews, path):
    wb = Workbook()
    _answers_sheet(wb.active, interviews)
    _whole_interviews_sheet(wb.create_sheet("Hele intervjuer"), interviews)
    _guide_sheet(wb.create_sheet("Intervjuguide"))
    _about_sheet(wb.create_sheet("Om datasettet"), ABOUT_DATASET)
    wb.save(path)


def _background(r):
    return [r.gender, r.age, r.program.name, r.program.faculty, r.city, r.year, r.level,
            r.experience, r.interviewer, r.interview_date]


BACKGROUND_HEADERS = ["Kjønn", "Alder", "Studieprogram", "Fakultet", "Studiested", "Studieår",
                      "Studienivå", "Tverrfaglig erfaring", "Intervjuer", "Intervjudato"]


def _answers_sheet(ws, interviews):
    ws.title = "Svar"
    headers = ["SvarID", "IntervjuID", "Spørsmålsnr", "Spørsmål", "Svar",
               *BACKGROUND_HEADERS, "Merknad"]
    rows = [[a.answer_id, r.interview_id, a.question, QUESTIONS[a.question],
             a.text, *_background(r), a.note]
            for r, answers in interviews for a in answers]
    _fill(ws, headers, rows, widths={"Spørsmål": 40, "Svar": 90},
          wrap={"Spørsmål", "Svar"})


def _whole_interviews_sheet(ws, interviews):
    headers = ["IntervjuID", *BACKGROUND_HEADERS, "Transkripsjon"]
    rows = []
    for r, answers in interviews:
        turns = []
        for a in answers:
            turns.append(f"I: {QUESTIONS[a.question]}")
            turns.append(f"R: {a.text}" if a.sentences else f"[{a.note}]")
        rows.append([r.interview_id, *_background(r), "\n\n".join(turns)])
    _fill(ws, headers, rows, widths={"Transkripsjon": 110}, wrap={"Transkripsjon"})


def _guide_sheet(ws):
    _fill(ws, ["Spørsmålsnr", "Spørsmål"], [[n, q] for n, q in QUESTIONS.items()],
          widths={"Spørsmål": 80})


def _about_sheet(ws, lines):
    ws.column_dimensions["A"].width = 110
    for i, line in enumerate(lines, start=1):
        cell = ws.cell(row=i, column=1, value=line)
        cell.alignment = WRAP
        if i == 1:
            cell.font = Font(bold=True, size=13)


ABOUT_DATASET = [
    "Syntetiske studentintervjuer om tverrfaglighet (testdata)",
    "Alle intervjuene i denne fila er laget av en datamaskin. Ingen av personene finnes, og ingen ekte intervjuer er brukt.",
    "Tenkt studie: en kvalitativ intervjustudie om hvordan studenter ved seks norske studiesteder opplever tverrfaglighet i høyere utdanning, høsten 2026.",
    "200 intervjuer, 6 spørsmål hver (se fanen Intervjuguide). Fanen Svar har én rad per svar. Fanen Hele intervjuer har én rad per intervju.",
    "Svarene er skrevet på bokmål, nynorsk og dialekt, slik transkripsjoner ofte blir. I = intervjuer, R = respondent.",
    "Noen svar mangler eller har transkripsjonsmerker som (ler), (pause) og [uhørbart], slik som i ekte data.",
    "Fasiten over hvilke temaer som er plantet ligger i en egen fil (fasit_temaer.xlsx), slik at verktøyet ikke ser den.",
]


# ---------------------------------------------------------------------------
# Answer key
# ---------------------------------------------------------------------------

def write_answer_key(interviews, path):
    wb = Workbook()
    _about_sheet(wb.active, ABOUT_KEY)
    wb.active.title = "Les meg"
    _themes_sheet(wb.create_sheet("Temaer"), interviews)
    _per_interview_sheet(wb.create_sheet("Per intervju"), interviews)
    _per_answer_sheet(wb.create_sheet("Per svar"), interviews)
    _per_sentence_sheet(wb.create_sheet("Per setning"), interviews)
    _links_sheet(wb.create_sheet("Plantede sammenhenger"), interviews)
    _benefit_by_faculty_sheet(wb.create_sheet("Gevinst per fakultet"), interviews)
    _traps_sheet(wb.create_sheet("Feller"))
    wb.save(path)


ABOUT_KEY = [
    "Fasit for de syntetiske studentintervjuene",
    "Denne fila sier hvilke temaer som er plantet i datasettet, og hvor. Den brukes til å sjekke om klyngene i verktøyet finner temaene.",
    "Temaer: de 8 plantede temaene, med definisjon, styrke og hvor ofte de faktisk forekommer. T4 (gevinster ved tverrfaglighet) er delt i tre undertemaer: T4.1 personlig vekst, T4.2 samarbeid og T4.3 praktisk anvendelse.",
    "Gevinst per fakultet: undertemaene i T4 er plantet slik at humaniora oftest nevner personlig vekst, samfunnsvitenskap oftest samarbeid og naturvitenskap og teknologi oftest praktisk anvendelse. Et godt verktøy bør la brukeren oppdage dette ved å filtrere på Fakultet.",
    "Styrke betyr hvor vanlig temaet er. Sterke temaer finnes i rundt en tredjedel av intervjuene, det svakeste i bare noen få. Et godt verktøy bør finne de sterke lett og de svake med litt leting.",
    "Per intervju, Per svar og Per setning: hvilke temaer som finnes i hver enhet. Bruk den enheten dere tester (helt intervju, svar/avsnitt eller setning). Koblingsnøkkelen er IntervjuID og SvarID.",
    "Eksplisitt setning: nevner temaet rett ut (f.eks. «Vi manglet et felles vokabular»). Implisitt setning: hinter bare (f.eks. «Jeg nikket og smilte, men forsto bare halvparten»). Implisitte setninger er vanskeligere å finne og tester om modellen forstår mening og ikke bare ord.",
    "Felle: en setning som deler ord med et tema uten å handle om det (f.eks. «mange nye begreper i starten» handler ikke om fagspråk som kolliderer). Disse bør IKKE havne i temaets klynge.",
    "Plantede sammenhenger: noen temaer er gjort vanligere i visse grupper (f.eks. uro for egen faglig identitet blant masterstudenter), slik at man kan teste filtrering på bakgrunnsvariabler.",
    "Nynorsk og dialekt er laget ved å bytte ut ord automatisk. Det gir troverdig, men ikke perfekt språk.",
]


def _theme_counts(interviews):
    per_interview, per_answer, per_sentence, implicit = Counter(), Counter(), Counter(), Counter()
    by_question = {t.code: Counter() for t in THEMES}
    for r, answers in interviews:
        per_interview.update(r.themes)
        for a in answers:
            per_answer.update(a.themes)
            for code in a.themes:
                by_question[code][a.question] += 1
            for s in a.sentences:
                per_sentence.update(s.themes)
                if s.kind == "implicit":
                    implicit.update(s.themes)
    return per_interview, per_answer, per_sentence, implicit, by_question


def _themes_sheet(ws, interviews):
    n = len(interviews)
    per_interview, per_answer, per_sentence, implicit, by_question = _theme_counts(interviews)
    headers = ["Kode", "Overtema", "Navn", "Definisjon", "Styrke", "Intervjuer med temaet",
               "Andel av intervjuene", "Svar med temaet", "Setninger med temaet",
               "Av disse implisitte", "Spørsmål der det oftest kommer",
               "Eksempel, eksplisitt", "Eksempel, implisitt"]
    rows = []
    for t in THEMES:
        if t.parent and t.parent not in [row[0] for row in rows]:
            rows.append(_parent_row(t.parent, interviews))
        top = ", ".join(f"S{q}" for q, _ in by_question[t.code].most_common(2))
        rows.append([
            t.code, t.parent, t.name, t.definition, t.strength, per_interview[t.code],
            f"{per_interview[t.code] / n:.0%}", per_answer[t.code],
            per_sentence[t.code], implicit[t.code], top,
            _example(t, "explicit"), _example(t, "implicit"),
        ])
    _fill(ws, headers, rows, widths={"Navn": 30, "Definisjon": 50,
          "Eksempel, eksplisitt": 50, "Eksempel, implisitt": 50},
          wrap={"Navn", "Definisjon", "Eksempel, eksplisitt", "Eksempel, implisitt"})


def _parent_row(parent, interviews):
    def has(codes):
        return any(c.startswith(parent + ".") for c in codes)
    n_interviews = sum(has(r.themes) for r, _ in interviews)
    answers = [a for _, A in interviews for a in A]
    sentences = [s for a in answers for s in a.sentences]
    return [parent, "", PARENT_THEMES[parent],
            "Overtema. Summen av undertemaene under (et intervju kan ha flere).",
            "middels", n_interviews, f"{n_interviews / len(interviews):.0%}",
            sum(has(a.themes) for a in answers), sum(has(s.themes) for s in sentences),
            sum(has(s.themes) and s.kind == "implicit" for s in sentences), "", "", ""]


def _benefit_by_faculty_sheet(ws, interviews):
    faculties = sorted({r.program.faculty for r, _ in interviews})
    codes = [t.code for t in THEMES if t.parent == "T4"]
    names = {t.code: t.name for t in THEMES}
    rows = []
    for faculty in faculties:
        group = [r for r, _ in interviews if r.program.faculty == faculty]
        row = [faculty, len(group)]
        for code in codes:
            hits = sum(code in r.themes for r in group)
            row.append(f"{hits} ({hits / len(group):.0%})")
        rows.append(row)
    _fill(ws, ["Fakultet", "Intervjuer", *(f"{c} {names[c]}" for c in codes)], rows,
          widths={"Fakultet": 28, **{f"{c} {names[c]}": 34 for c in codes}})


def _example(theme, kind):
    for s in theme.sentences:
        if s.kind == kind and not s.only_q:
            return s.template
    return ""


def _per_interview_sheet(ws, interviews):
    headers = ["IntervjuID", "Temaer", "Antall temaer", "Målform", "Pratsomhet",
               "Studieprogram", "Fakultet", "Studieår", "Studienivå", "Tverrfaglig erfaring"]
    rows = [[r.interview_id, ", ".join(r.themes) or "(ingen)", len(r.themes),
             r.written_form, r.talkativeness, r.program.name, r.program.faculty, r.year, r.level,
             r.experience] for r, _ in interviews]
    _fill(ws, headers, rows)


def _per_answer_sheet(ws, interviews):
    headers = ["SvarID", "IntervjuID", "Spørsmålsnr", "Temaer",
               "Temaer bare antydet (implisitt)", "Inneholder felle for",
               "Antall setninger", "Antall ord", "Antall avsnitt"]
    rows = []
    for r, answers in interviews:
        for a in answers:
            explicit = {c for s in a.sentences if s.kind == "explicit" for c in s.themes}
            only_implicit = [c for c in a.themes if c not in explicit]
            traps = sorted({s.trap_for for s in a.sentences if s.kind == "trap"})
            rows.append([a.answer_id, r.interview_id, a.question,
                         ", ".join(a.themes) or "(ingen)", ", ".join(only_implicit),
                         ", ".join(traps), len(a.sentences), len(a.text.split()),
                         len(a.paragraph_breaks) + 1 if a.sentences else 0])
    _fill(ws, headers, rows)


KIND_NAMES = {"explicit": "eksplisitt", "implicit": "implisitt",
              "trap": "felle", "neutral": "nøytral"}


def _per_sentence_sheet(ws, interviews):
    headers = ["SvarID", "Setning nr", "Avsnitt nr", "Setning", "Temaer", "Type",
               "Felle for"]
    rows = []
    for _, answers in interviews:
        for a in answers:
            paragraph = 1
            for i, s in enumerate(a.sentences):
                if i in a.paragraph_breaks:
                    paragraph += 1
                rows.append([a.answer_id, i + 1, paragraph, s.text,
                             ", ".join(s.themes), KIND_NAMES[s.kind], s.trap_for])
    _fill(ws, headers, rows, widths={"Setning": 90}, wrap={"Setning"})


def _links_sheet(ws, interviews):
    def rate(code, keep):
        group = [r for r, _ in interviews if keep(r)]
        hits = sum(code in r.themes for r in group)
        return f"{hits}/{len(group)} ({hits / len(group):.0%})" if group else "-"

    mandatory = "Obligatorisk tverrfaglig emne"
    external = "Tverrfaglig prosjekt med ekstern oppdragsgiver"
    rows = [
        ["T1 Fagspråk som kolliderer", "Vanligere tidlig i studiet",
         rate("T1", lambda r: r.year <= 2), rate("T1", lambda r: r.year >= 3), "1.-2. år mot 3. år eller senere"],
        ["T3 Uklar vurdering", "Vanligere i obligatoriske tverrfaglige emner",
         rate("T3", lambda r: r.experience == mandatory), rate("T3", lambda r: r.experience != mandatory), "Obligatorisk emne mot alle andre"],
        ["T4.1 Gevinst: personlig vekst", "Vanligst i humaniora (se også fanen Gevinst per fakultet)",
         rate("T4.1", lambda r: r.program.faculty == "Humaniora"), rate("T4.1", lambda r: r.program.faculty != "Humaniora"), "Humaniora mot alle andre"],
        ["T4.2 Gevinst: samarbeid", "Vanligst i samfunnsvitenskap",
         rate("T4.2", lambda r: r.program.faculty == "Samfunnsvitenskap"), rate("T4.2", lambda r: r.program.faculty != "Samfunnsvitenskap"), "Samfunnsvitenskap mot alle andre"],
        ["T4.3 Gevinst: praktisk anvendelse", "Vanligst i naturvitenskap og teknologi, og blant dem med ekstern oppdragsgiver",
         rate("T4.3", lambda r: r.program.faculty == "Naturvitenskap og teknologi"), rate("T4.3", lambda r: r.program.faculty != "Naturvitenskap og teknologi"), "Naturvitenskap og teknologi mot alle andre"],
        ["T5 Tverrfaglighet som pynt", "Vanligere i obligatoriske tverrfaglige emner, sjelden i valgfrie",
         rate("T5", lambda r: r.experience == mandatory), rate("T5", lambda r: r.experience == "Valgfritt tverrfaglig emne"), "Obligatorisk mot valgfritt emne"],
        ["T6 Uro for faglig identitet", "Vanligere blant masterstudenter (4. og 5. år)",
         rate("T6", lambda r: r.level == "Master"), rate("T6", lambda r: r.level == "Bachelor"), "Master mot bachelor"],
        ["T7 Praktiske hindringer", "Vanligere i obligatoriske tverrfaglige emner",
         rate("T7", lambda r: r.experience == mandatory), rate("T7", lambda r: r.experience != mandatory), "Obligatorisk emne mot alle andre"],
        ["T8 Status og hierarki", "Finnes bare blant studenter fra samfunnsfag, humaniora, lærer og sykepleie",
         rate("T8", lambda r: r.program.soft or r.program.name == "Sykepleie"), rate("T8", lambda r: not (r.program.soft or r.program.name == "Sykepleie")), "Disse studiene mot alle andre"],
    ]
    _fill(ws, ["Tema", "Plantet sammenheng", "Gruppe A", "Gruppe B", "Sammenligning"],
          rows, widths={"Plantet sammenheng": 60, "Tema": 30}, wrap={"Plantet sammenheng"})


def _traps_sheet(ws):
    names = {t.code: t.name for t in THEMES}
    rows = [[s.trap_for, names[s.trap_for], q, s.template]
            for q, sentences in NEUTRAL.items() for s in sentences if s.kind == "trap"]
    _fill(ws, ["Felle for", "Tema", "Spørsmålsnr", "Setning (mal)"], rows,
          widths={"Tema": 32, "Setning (mal)": 80}, wrap={"Setning (mal)"})


# ---------------------------------------------------------------------------

def _fill(ws, headers, rows, widths=None, wrap=()):
    widths = widths or {}
    ws.append(headers)
    for cell in ws[1]:
        cell.font = Font(bold=True)
        cell.fill = HEADER_FILL
    for row in rows:
        ws.append(row)
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    for i, header in enumerate(headers, start=1):
        letter = ws.cell(row=1, column=i).column_letter
        ws.column_dimensions[letter].width = widths.get(header, max(12, len(header) + 2))
        if header in wrap:
            for cell in ws[letter][1:]:
                cell.alignment = WRAP
    _format_dates(ws, headers)


def _format_dates(ws, headers):
    if "Intervjudato" not in headers:
        return
    column = headers.index("Intervjudato") + 1
    for row in ws.iter_rows(min_row=2, min_col=column, max_col=column):
        row[0].number_format = "yyyy-mm-dd"
