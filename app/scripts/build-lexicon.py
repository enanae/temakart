#!/usr/bin/env python3
"""Design round 63 (story B6): pack the Norwegian bokmål full-form lexicon.

Source: Norsk ordbank bokmål 2005, updated 2018-06-27 (Språkbanken, the
National Library of Norway), CC-BY 4.0, as packaged in spaCy's
spacy-lookups-data (nb_lemma_exc.json.gz). Run:

  pip download --no-deps spacy-lookups-data==1.0.5 -d /tmp/lk
  unzip -o /tmp/lk/*.whl 'spacy_lookups_data/data/nb_*' -d /tmp/lk
  python3 scripts/build-lexicon.py /tmp/lk/spacy_lookups_data/data/nb_lemma_exc.json.gz

Writes public/lexicon/nb-forms.txt.gz: one line per lemma, "lemma TAB
forms TAB word classes" (n noun, v verb, a adjective, r adverb), each form written as the number of letters to drop from the end
of the lemma followed by the letters to add ("gruppe<TAB>1a,1ene" holds
gruppa and gruppene). Only forms that are not their own only lemma are
kept, and only lower-case single words. Corrections (core/lexiconFixes.js)
are applied in the app, not here, so they stay readable and versioned.
"""
import collections, gzip, json, re, sys, os

src = sys.argv[1]
d = json.load(gzip.open(src))
WORD = re.compile(r"[a-zæøåéèêóòôüäö]+(?:-[a-zæøåéèêóòôüäö]+)*")
forms = collections.defaultdict(set)
pos_of = collections.defaultdict(set)
POS = {'noun': 'n', 'verb': 'v', 'adj': 'a', 'adv': 'r'}
nouns = {l for ls in d['noun'].values() for l in ls if l == l.lower()}
verbs = {l for ls in d['verb'].values() for l in ls if l == l.lower()}
for pos, table in d.items():
    for form, lemmas in table.items():
        if not WORD.fullmatch(form):
            continue
        for lemma in lemmas:
            if lemma != lemma.lower() or not WORD.fullmatch(lemma):
                continue
            # The noun table files some nouns under the verb they come
            # from (samarbeidet, samarbeidene under samarbeide): when the
            # verb's stem is itself a noun, file the noun form under it.
            if pos == 'noun' and lemma in verbs and lemma.endswith('e') and lemma[:-1] in nouns and form.startswith(lemma[:-1]) and form not in d['verb']:
                lemma = lemma[:-1]
            elif pos == 'noun' and lemma in verbs and lemma.endswith('e') and lemma[:-1] in nouns and form.startswith(lemma[:-1]):
                forms[form].add(lemma[:-1])
                pos_of[lemma[:-1]].add('n')
                continue
            forms[form].add(lemma)
            pos_of[lemma].add(POS[pos])
# A form that is itself a lemma is also a form of that lemma (lærer, dag).
lemmas = {l for ls in forms.values() for l in ls}
for form, ls in forms.items():
    if form in lemmas:
        ls.add(form)

by = collections.defaultdict(list)
for form, ls in forms.items():
    if ls == {form}:
        continue
    for lemma in ls:
        if lemma != form:
            by[lemma].append(form)
        else:
            by[lemma].append(form)  # kept so an ambiguous form knows itself

def enc(lemma, form):
    i = 0
    while i < min(len(lemma), len(form)) and lemma[i] == form[i]:
        i += 1
    drop = len(lemma) - i
    return f"{drop if drop else ''}{form[i:]}" if (drop or form[i:]) else '='

lines = [lemma + '\t' + ','.join(sorted(set(enc(lemma, f) for f in fs))) + '\t' + ''.join(sorted(pos_of[lemma])) for lemma, fs in sorted(by.items())]
text = '\n'.join(lines).encode()
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'lexicon', 'nb-forms.txt.gz')
with gzip.GzipFile(out, 'wb', compresslevel=9, mtime=0) as f:
    f.write(text)
print(len(lines), 'lemmas', sum(len(v) for v in by.values()), 'entries', len(text), 'bytes,', os.path.getsize(out), 'gzipped')
