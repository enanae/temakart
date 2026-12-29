#!/usr/bin/env python3
"""Backlog 26.6: writes src/core/nameLists.js, the names and places that
De-identify looks for, and which of them are also ordinary words.

  pip download --no-deps faker==40.83.0 spacy-lookups-data==1.0.5 -d /tmp/names
  unzip -qo '/tmp/names/*.whl' -d /tmp/names/x
  python3 scripts/build-names.py /tmp/names/x

Names: the name lists in Faker 40.83.0 (MIT) for the languages below, and
the lists written by hand in scripts/names. A name that is also a word in
Norsk ordbank (CC-BY 4.0), in English or among the app's stop words needs a
capital letter to be found; the list says which (after "|"). Both by-hand
corrections come from reading what the lists found in 35,000 sentences of the
Norwegian Universal Dependencies treebanks.
"""
import ast, gzip, json, os, re, sys

SOURCE = sys.argv[1]
APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FIRST = 'no_NO sv_SE da_DK fi_FI de_DE pl_PL lt_LT lv_LV et_EE tr_TR en_PK en_IN en_KE sw fr_DZ es_ES fr_FR it_IT nl_NL pt_PT en_GB en_US ro_RO hu_HU cs_CZ hr_HR az_AZ vi_VN'.split()
LAST = 'no_NO sv_SE da_DK de_DE fi_FI lt_LT lv_LV tr_TR en_PK en_GB'.split()
NAME = re.compile(r"[^\W\d_]{3,}(?:-[^\W\d_]{2,})?")
ENGLISH_RARE = -16  # log probability
ENGLISH_LESS = 0.5
LATIN = re.compile(r"[A-Za-z\u00C0-\u024F\u1E00-\u1EFF-]+")


def faker_names(locale, wanted):
    """The literal name tuples of one Faker locale, read without running it."""
    path = os.path.join(SOURCE, 'faker/providers/person', locale, '__init__.py')
    found = set()
    for node in ast.walk(ast.parse(open(path, encoding='utf-8').read())):
        if not isinstance(node, ast.Assign) or not isinstance(node.targets[0], ast.Name):
            continue
        name = node.targets[0].id
        if name.startswith(wanted) and 'format' not in name:
            found |= {c.value for c in ast.walk(node.value) if isinstance(c, ast.Constant) and isinstance(c.value, str)}
    return found


def by_hand(name):
    lines = open(os.path.join(APP, 'scripts/names', name), encoding='utf-8')
    return {w for line in lines if not line.startswith('#') for w in line.split()}


def tidy(names):
    return {n.lower() for n in names if NAME.fullmatch(n) and LATIN.fullmatch(n)}


def words():
    """Ordinary words: in Norsk ordbank, a stop word of the app, or a word that
    English writes at least about as often in small letters as with a capital."""
    data = os.path.join(SOURCE, 'spacy_lookups_data/data')
    load = lambda f: json.load(gzip.open(os.path.join(data, f)))
    norwegian = {w for table in load('nb_lemma_exc.json.gz').values() for w in table if w == w.lower()}
    probability = load('en_lexeme_prob.json.gz')
    english = {w for w, p in probability.items() if w.isalpha() and w == w.lower() and p > ENGLISH_RARE and p > probability.get(w.capitalize(), -99) - ENGLISH_LESS}
    text = open(os.path.join(APP, 'src/core/stopWords.js'), encoding='utf-8').read()
    return norwegian | english | set(re.findall(r'\w+', text.lower()))


WORDS = words()
ORDINARY = (WORDS - by_hand('names-first.txt')) | by_hand('also-ordinary.txt')
NEVER = by_hand('left-out.txt')


def listed(names):
    names -= NEVER
    plain = ' '.join(sorted(names - ORDINARY))
    ordinary = ' '.join(sorted(names & ORDINARY))
    genitives = ' '.join(sorted(n + 's' for n in names - ORDINARY if n + 's' in WORDS))
    return f'{plain}|{ordinary}|{genitives}'


first = tidy(by_hand('more-first-names.txt').union(*[faker_names(l, 'first_name') for l in FIRST]))
last = tidy(by_hand('more-surnames.txt').union(*[faker_names(l, 'last_name') for l in LAST])) - first
places = {p.lower() for p in by_hand('more-places.txt') if len(p) > 1}
with open(os.path.join(APP, 'src/core/nameLists.js'), 'w', encoding='utf-8') as out:
    out.write('// Made by scripts/build-names.py, which names the sources. Do not edit by hand.\n')
    out.write('// "names|names that are also ordinary words|names with an s that are ordinary\n// words (dan, dans)", in small letters, one string each.\n')
    notice = open(os.path.join(APP, 'scripts/names/faker-licence.txt'), encoding='utf-8').read().strip()
    out.write(f'/*! Many of the names below are from Faker 40.83.0 (github.com/joke2k/faker), under the MIT licence:\n{notice}\n*/\n')
    for name, some in (('FIRST_NAME_LIST', first), ('SURNAME_LIST', last), ('PLACE_LIST', places)):
        out.write(f"export const {name} = '{listed(some)}';\n")
        print(name, len(some), 'also ordinary', len(some & ORDINARY))
