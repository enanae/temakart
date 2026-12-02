"""Reads the answer key (fasit_temaer.xlsx).

Only the evaluation reads this file. The spike page never sees it, in the
same way the real app must never see it.
"""
from dataclasses import dataclass
from pathlib import Path

import openpyxl

KEY_FILE = Path(__file__).resolve().parents[3] / "test-data" / "fasit_temaer.xlsx"


def _rows(sheet_name):
    workbook = openpyxl.load_workbook(KEY_FILE, read_only=True)
    rows = list(workbook[sheet_name].iter_rows(values_only=True))
    header, body = rows[0], rows[1:]
    return [dict(zip(header, row)) for row in body]


def _themes(cell):
    return frozenset(t.strip() for t in str(cell).split(",")) if cell else frozenset()


@dataclass(frozen=True)
class Theme:
    code: str
    name: str
    definition: str
    strength: str


@dataclass(frozen=True)
class Sentence:
    answer_id: str
    paragraph: int
    number: int
    text: str
    themes: frozenset
    kind: str  # eksplisitt, implisitt, felle or nøytral
    trap_for: str | None


def themes():
    return [Theme(r["Kode"], r["Navn"], r["Definisjon"], r["Styrke"]) for r in _rows("Temaer")]


def sentences():
    return [
        Sentence(r["SvarID"], int(r["Avsnitt nr"]), int(r["Setning nr"]), r["Setning"],
                 _themes(r["Temaer"]), r["Type"], r["Felle for"])
        for r in _rows("Per setning")
    ]


def answer_themes():
    return {r["SvarID"]: _themes(r["Temaer"]) for r in _rows("Per svar")}


def interview_themes():
    return {r["IntervjuID"]: _themes(r["Temaer"]) for r in _rows("Per intervju")}


def interview_written_form():
    return {r["IntervjuID"]: r["Målform"] for r in _rows("Per intervju")}
