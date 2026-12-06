"""Builds a made-up test file in the same hand-made table layout as the real
longitudinal survey (faculty x advantages/disadvantages across, year of study
down, three students per row). All text comes from the synthetic interview set.
Run: python3 build_cross_tab.py <studentintervjuer.xlsx> <fasit.xlsx> <out.xlsx>
"""
import random
import sys
from collections import defaultdict

import openpyxl

FACULTIES = [("Humaniora", "HF"), ("Samfunnsvitenskap", "SV"), ("Naturvitenskap og teknologi", "MN")]
ADVANTAGE = {"T4.1", "T4.2", "T4.3"}
DISADVANTAGE = {"T1", "T2", "T3", "T5", "T6", "T7", "T8"}
# Short answers, as many survey answers are (round 11 measured the real
# file only in aggregate: median 15 words, a tenth of 4 words or fewer, a
# fifth under 8, about one in eight a list). All made up for this file.
SHORT_ADV = ["Nye perspektiver", "Lære av andre", "Bredere forståelse", "Samarbeid", "Nye venner",
             "Ser faget mitt utenfra", "Flere måter å tenke på", "Gøy", "Nettverk", "Lærte å forklare",
             "Bedre til å lytte", "Mer kreativ", "Forstår andre fag bedre", "Motivasjon", "Relevant for jobb"]
SHORT_DIS = ["Misforståelser", "Tidkrevende", "Uklar vurdering", "Ujevn innsats", "Ingen", "Vet ikke",
             "Vanskelig å møtes", "Ulikt fagspråk", "Mye koordinering", "Gratispassasjerer", "Stress",
             "Lite støtte fra faglærer", "Usikker på hva som telles", "Føltes som pynt", "Mindre tid til eget fag"]
MEDIUM_ADV = ["Jeg fikk se problemet fra flere sider enn før.", "Det var lærerikt å jobbe med folk fra andre fag.",
              "Vi fant løsninger ingen av oss ville funnet alene.", "Jeg ble tryggere på mitt eget fag.",
              "Fikk øve på å forklare uten fagsjargong.", "Bedre forberedt på arbeidslivet etter dette."]
MEDIUM_DIS = ["Det tok lang tid å bli enige om noe.", "Noen gjorde mye mer enn andre i gruppa.",
              "Vi snakket forbi hverandre i starten.", "Vurderingen passet ikke for alle fagene.",
              "Vanskelig å finne tid som passet alle.", "Følte at mitt fag ble mindre viktig."]
CODES = {"T1": "fagspråk", "T2": "skjev arbeidsfordeling", "T3": "uklar vurdering",
         "T4.1": "personlig vekst", "T4.2": "lære samarbeid", "T4.3": "praktisk nytte",
         "T5": "pynt", "T6": "faglig identitet", "T7": "praktiske hindre", "T8": "status mellom fag"}


def rows_of(path, sheet):
    ws = openpyxl.load_workbook(path, read_only=True)[sheet]
    rows = list(ws.iter_rows(values_only=True))
    return [dict(zip(rows[0], r)) for r in rows[1:]]


def sentences_by_interview(fasit):
    by = defaultdict(list)
    for s in rows_of(fasit, "Per setning"):
        themes = {t.strip() for t in (s["Temaer"] or "").split(",") if t.strip()}
        by[s["SvarID"].rsplit("-", 1)[0]].append((s["Setning"], themes))
    return by


# The theme a made-up phrase is about, so the coding sheet codes short
# answers too. Phrases left out (such as "Ingen", "Gøy") get no code.
PHRASE_THEMES = {
    "Nye perspektiver": "T4.1", "Lære av andre": "T4.2", "Bredere forståelse": "T4.1", "Samarbeid": "T4.2",
    "Nye venner": "T4.1", "Ser faget mitt utenfra": "T4.1", "Flere måter å tenke på": "T4.1",
    "Nettverk": "T4.3", "Lærte å forklare": "T4.2", "Bedre til å lytte": "T4.2", "Mer kreativ": "T4.1",
    "Forstår andre fag bedre": "T4.1", "Motivasjon": "T4.1", "Relevant for jobb": "T4.3",
    "Misforståelser": "T1", "Tidkrevende": "T7", "Uklar vurdering": "T3", "Ujevn innsats": "T2",
    "Vanskelig å møtes": "T7", "Ulikt fagspråk": "T1", "Mye koordinering": "T7", "Gratispassasjerer": "T2",
    "Lite støtte fra faglærer": "T7", "Usikker på hva som telles": "T3", "Føltes som pynt": "T5",
    "Mindre tid til eget fag": "T6",
    "Jeg fikk se problemet fra flere sider enn før.": "T4.1", "Det var lærerikt å jobbe med folk fra andre fag.": "T4.2",
    "Vi fant løsninger ingen av oss ville funnet alene.": "T4.3", "Jeg ble tryggere på mitt eget fag.": "T4.1",
    "Fikk øve på å forklare uten fagsjargong.": "T4.2", "Bedre forberedt på arbeidslivet etter dette.": "T4.3",
    "Det tok lang tid å bli enige om noe.": "T7", "Noen gjorde mye mer enn andre i gruppa.": "T2",
    "Vi snakket forbi hverandre i starten.": "T1", "Vurderingen passet ikke for alle fagene.": "T3",
    "Vanskelig å finne tid som passet alle.": "T7", "Følte at mitt fag ble mindre viktig.": "T8",
}


def themes_of(phrases):
    return {PHRASE_THEMES[p] for p in phrases if p in PHRASE_THEMES}


def pick(sentences, wanted, rng, short_pool, medium_pool):
    """One survey answer: empty, a few words, one short sentence, a list, or
    one to three sentences from the student's synthetic interview."""
    roll = rng.random()
    if roll < 0.04:
        return "", set()
    if roll < 0.22:
        phrase = rng.choice(short_pool if roll < 0.15 else medium_pool)
        return phrase, themes_of([phrase])
    hits = [(t, th & wanted) for t, th in sentences if th & wanted] or [(t, set()) for t, _ in sentences]
    if roll < 0.36:
        items = rng.sample(short_pool, rng.choice([2, 3, 3, 4]))
        themes = themes_of(items)
        if hits and rng.random() < 0.4:
            items[-1], extra = rng.choice(hits)
            themes |= extra
        return "- " + "\n- ".join(items), themes
    if not hits:
        phrase = rng.choice(short_pool)
        return phrase, themes_of([phrase])
    chosen = rng.sample(hits, min(len(hits), rng.choice([1, 1, 1, 2, 2, 3, 3])))
    return " ".join(t for t, _ in chosen), set().union(*(th for _, th in chosen))


def students(data, fasit, rng):
    by = sentences_by_interview(fasit)
    people = {r["IntervjuID"]: r for r in rows_of(data, "Hele intervjuer")}
    out = defaultdict(list)
    for pid, p in people.items():
        short = dict(FACULTIES).get(p["Fakultet"])
        if not short:
            continue
        year = min(int(p["Studieår"]), 3)
        adv, adv_th = pick(by[pid], ADVANTAGE, rng, SHORT_ADV, MEDIUM_ADV)
        dis, dis_th = pick(by[pid], DISADVANTAGE, rng, SHORT_DIS, MEDIUM_DIS)
        if rng.random() < 0.02 and adv:
            dis, dis_th = adv, adv_th  # same text in both boxes, like a few real students
        out[(year, short)].append((adv, dis, adv_th | dis_th))
    return out


def write(groups, path, with_codes):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Initial coding" if with_codes else "Raw data"
    width = 3 if with_codes else 2
    ws["A2"] = "Made-up free text on a longitudinal survey (TEST DATA). Categorized by faculty and year of study"
    ws["A3"] = "Student by discipline"
    ws["A4"] = "Added to overview: several waves (not recorded per answer)"
    for i, year in enumerate((1, 2, 3)):
        ws.cell(7 + i, 1, f"{year} year")
        ws.cell(7 + i, 2, ", ".join(f"{s}: {len(groups[(year, s)])} participants" for _, s in FACULTIES))
    ws.cell(10, 2, f"Total: {sum(len(v) for v in groups.values())} participants")
    for f, (_, short) in enumerate(FACULTIES):
        col = 2 + f * width
        ws.cell(12, col, "advantages")
        ws.cell(12, col + 1, "disadvantages")
        if with_codes:
            ws.cell(12, col + 2, "KODER")
        ws.cell(13, col, short)
    row = 14
    for year in (1, 2, 3):
        ws.cell(row, 1, f"{year}.year")
        height = max(len(groups[(year, s)]) for _, s in FACULTIES)
        for f, (_, short) in enumerate(FACULTIES):
            col = 2 + f * width
            for k, (adv, dis, themes) in enumerate(groups[(year, short)]):
                ws.cell(row + k, col, adv or None)
                ws.cell(row + k, col + 1, dis or None)
                if with_codes and short == "HF" and year == 1:
                    ws.cell(row + k, col + 2, ", ".join(CODES[t] for t in sorted(themes)) or None)
        row += height + 1
    return wb, ws


def main(data, fasit, out):
    rng = random.Random(20261203)
    groups = students(data, fasit, rng)
    wb, _ = write(groups, out, with_codes=False)
    _, coded = write(groups, out, with_codes=True)
    coded_copy = wb.create_sheet("Initial coding")
    for r in coded.iter_rows():
        for c in r:
            if c.value is not None:
                coded_copy.cell(c.row, c.column, c.value)
    wb.save(out)
    for key in sorted(groups):
        print(key, len(groups[key]))


if __name__ == "__main__":
    main(*sys.argv[1:4])
