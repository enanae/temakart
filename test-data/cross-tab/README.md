# Made-up test file in the real survey's table layout

`cross-tab-test.xlsx` copies the LAYOUT of the real longitudinal survey file
(never its text): title rows, a header row with advantages | disadvantages per
faculty (HF, SV, MN), year labels (1.year, 2.year, 3.year) in column A, three
students per row, no student id, no wave per answer. A second sheet,
"Initial coding", adds a KODER column after each faculty pair, filled for HF
year 1 only.

All text is made up. Longer answers are sentences from the synthetic
interview set (advantages are benefit sentences, T4.x; disadvantages are T1-T3
and T5-T8), short ones come from made-up phrase lists in the builder. The mix
follows the real file's shape, measured in aggregate only (design round 11,
6 Dec 2026): median about 15 words, about a tenth of answers of 4 words or
fewer, a quarter under 8, about one in eight a list with line breaks, some
answers the same as another (such as "Ingen"), about 4% empty cells, and about
2% of students with the same text in both boxes. Group sizes are unequal
(8 to 31 students).

Rebuild: `python3 build_cross_tab.py ../studentintervjuer_tverrfaglighet.xlsx ../fasit_temaer.xlsx cross-tab-test.xlsx` (seeded, same output every time).
