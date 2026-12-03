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
SHORT_ADV = ["Nye perspektiver", "Lære av andre", "Bredere forståelse", "Samarbeid"]
SHORT_DIS = ["Misforståelser", "Tidkrevende", "Uklar vurdering", "Ujevn innsats"]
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


def pick(sentences, wanted, rng, short_pool):
    hits = [(t, th & wanted) for t, th in sentences if th & wanted]
    roll = rng.random()
    if not hits or roll < 0.08:
        return ("", set()) if roll < 0.04 else (rng.choice(short_pool), set())
    chosen = rng.sample(hits, min(len(hits), rng.choice([1, 1, 2, 3])))
    sep = "\n- " if len(chosen) > 1 and rng.random() < 0.3 else " "
    text = ("- " if sep == "\n- " else "") + sep.join(t for t, _ in chosen)
    return text, set().union(*(th for _, th in chosen))


def students(data, fasit, rng):
    by = sentences_by_interview(fasit)
    people = {r["IntervjuID"]: r for r in rows_of(data, "Hele intervjuer")}
    out = defaultdict(list)
    for pid, p in people.items():
        short = dict(FACULTIES).get(p["Fakultet"])
        if not short:
            continue
        year = min(int(p["Studieår"]), 3)
        adv, adv_th = pick(by[pid], ADVANTAGE, rng, SHORT_ADV)
        dis, dis_th = pick(by[pid], DISADVANTAGE, rng, SHORT_DIS)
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
