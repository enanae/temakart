"""Makes made-up interview transcripts from the synthetic data set, for
testing how the app brings in transcripts (design round 16).

Writes to test-data/transcripts/: the first 12 interviews as text files
(INT-001.txt ...), 3 more as Word files (INT-013.docx ...), and
variables.xlsx with their background variables (one row per file). The
first 4 text files also carry two variables as header lines. Everything is
synthetic: nobody in it exists.

Run from the repository root: python3 test-data/generator/transcripts.py
"""
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'transcripts'
TEXT_FILES, WORD_FILES = 12, 3


def read_interviews():
    book = openpyxl.load_workbook(ROOT / 'studentintervjuer_tverrfaglighet.xlsx', read_only=True)
    rows = list(book['Hele intervjuer'].iter_rows(values_only=True))
    header = rows[0]
    return [dict(zip(header, row)) for row in rows[1:TEXT_FILES + WORD_FILES + 1]]


def write_docx(path, paragraphs):
    body = ''.join(f'<w:p><w:r><w:t xml:space="preserve">{escape(p)}</w:t></w:r></w:p>' for p in paragraphs)
    document = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
                f'<w:body>{body}</w:body></w:document>')
    types = ('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
             '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
             '<Default Extension="xml" ContentType="application/xml"/>'
             '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
    rels = ('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', types)
        z.writestr('_rels/.rels', rels)
        z.writestr('word/document.xml', document)


def main():
    OUT.mkdir(exist_ok=True)
    interviews = read_interviews()
    variables = openpyxl.Workbook()
    sheet = variables.active
    sheet.title = 'Variables'
    sheet.append(['File', 'Faculty', 'Study year', 'Gender'])
    for n, row in enumerate(interviews):
        name = row['IntervjuID']
        transcript = row['Transkripsjon'].strip()
        if n < TEXT_FILES:
            head = f"Faculty: {row['Fakultet']}\nStudy year: {row['Studieår']}\n\n" if n < 4 else ''
            (OUT / f'{name}.txt').write_text(head + transcript + '\n', encoding='utf-8')
            file_name = f'{name}.txt'
        else:
            write_docx(OUT / f'{name}.docx', [p for p in transcript.split('\n\n') if p.strip()])
            file_name = f'{name}.docx'
        sheet.append([file_name, row['Fakultet'], row['Studieår'], row['Kjønn']])
    variables.save(OUT / 'variables.xlsx')


if __name__ == '__main__':
    main()
