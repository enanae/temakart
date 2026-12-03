# Made-up test file in the real survey's table layout

`cross-tab-test.xlsx` copies the LAYOUT of the real longitudinal survey file
(never its text): title rows, a header row with advantages | disadvantages per
faculty (HF, SV, MN), year labels (1.year, 2.year, 3.year) in column A, three
students per row, no student id, no wave per answer. A second sheet,
"Initial coding", adds a KODER column after each faculty pair, filled for HF
year 1 only.

All text is sentences from the synthetic interview set: advantages are
benefit sentences (T4.x), disadvantages are T1-T3 and T5-T8 sentences. About
4% of cells are empty, about 4% are 1-3 word answers, some are lists with line
breaks, and about 2% of students have the same text in both boxes.

Rebuild: `python3 build_cross_tab.py ../studentintervjuer_tverrfaglighet.xlsx ../fasit_temaer.xlsx cross-tab-test.xlsx` (seeded, same output every time).
