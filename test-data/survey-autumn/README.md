# Made-up survey export in the autumn 2026 survey's layout

`survey-autumn-test.xlsx` copies the LAYOUT of a real autumn 2026 survey on
interdisciplinarity (never its text): one sheet, one row per respondent,
315 respondents, 69 columns, all values stored as text except the id and the
date. Nobody in it exists.

| Columns | What they hold |
| --- | --- |
| `$submission_id`, `$created` | Survey system id and time (Sep to early Nov 2026, in bursts on a few days) |
| study-year question | `1.år` to `5.år` (most in year 1, few in 4 and 5) |
| `studprog` | 14 programmes, a mix of full names and short codes, very unequal (3 to 57) |
| `retning.*`, `fordyp.*`, `retning1-3.*` | 18 tick-box columns as `0`/`1`, each used by one programme only |
| `annet` | Short free text, filled only for one programme (22 rows) |
| `tidlutd`, `tidlutd.fri` | Earlier studies ja/nei, then a short description (126 rows) |
| `tverrerf.ingen/.litt/.mye` | Experience with interdisciplinary work as three `0`/`1` columns (a few rows tick two or none) |
| 36 statements | Agree/disagree, `1` to `5` as text, two cells blank |
| `tverr.fordel`, `tverr.ulempe` | The two open questions: advantages and disadvantages of interdisciplinary work |
| `alder`, `kjonn`, `samtykke` | Age as text, gender, consent (2 said `nei`) |

## The answers

Every answer was written by hand for this file (`answers.txt`,
`prior_studies.txt`, `own_programme.txt`); the statements and column names
are made up too. The answers follow the real file's shape, measured in
aggregate only: median about 15 words, about 13-16% of 4 words or fewer,
about 1 in 10 over 40 words, a few over 150 words, about 10 per question
written as lists or over several lines, some lowercase starts and typos,
a few answers in English, a few "Vet ikke"/"Ingen", and 3 people who wrote
the same in both boxes. Each answer has its own wording: no repeated
answers beyond short ones such as "Vet ikke", and the most frequent
three-word phrase occurs about as often as in the real file. The content
leans by programme (for example pedagogy answers talk about pupils and
school, informatics answers about users and systems).

Rebuild: `python3 build_survey.py survey-autumn-test.xlsx` (seeded, same
output every time). Change answers in the text files, not in Excel.

## What the app does with this layout (8 Dec 2026)

It loads and reaches reading and coding, but:

1. **Two open questions in two columns.** The app reads one answer column,
   so it takes `tverr.fordel` and ignores `tverr.ulempe` unless the user
   switches. It cannot read both as two questions of the same person.
2. **The study programme is not offered as a group.** `studprog` has 14
   values, over the 12-value limit for background columns, so the main
   group to compare is missing. Age is left out for the same reason.
3. **54 background tick boxes.** Every 0/1 column and every statement is
   offered as a group, a long list with sentence-long names.
4. **Tick-box groups are split.** Study direction and experience are
   spread over several 0/1 columns, not one variable with named values.
5. **Dates show as numbers** (`46267.39…`) in the column preview.
6. **No person column is guessed**, though `$submission_id` is one id per
   person.
7. **Rows without consent** (`samtykke` = `nei`) are read like the others.
