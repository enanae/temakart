"""Turns bokmål answers into nynorsk or dialect spelling.

Transcribers often write what they hear, so some respondents get dialect
spelling. Others write or speak nynorsk. Both are made by word-for-word
replacement, which gives plausible but imperfect text, much like real,
mixed transcripts.
"""

import re

NYNORSK = {
    "jeg": "eg", "ikke": "ikkje", "hva": "kva", "hvordan": "korleis",
    "hvor": "kor", "noe": "noko", "noen": "nokon", "mye": "mykje",
    "også": "òg", "hjemme": "heime", "hjem": "heim", "fikk": "fekk",
    "synes": "synest", "bare": "berre", "mer": "meir", "hvis": "viss",
    "fra": "frå", "venner": "vener", "vennene": "venene", "uke": "veke",
    "uka": "veka", "uker": "veker", "ukene": "vekene",
    "vanskelig": "vanskeleg", "egentlig": "eigentleg",
    "ordentlige": "ordentlege", "ordentlig": "ordentleg",
    "penger": "pengar", "pengene": "pengane", "jobber": "jobbar",
    "leser": "les", "sitter": "sit", "kommer": "kjem", "komme": "kome",
    "sier": "seier", "vet": "veit", "tror": "trur", "hele": "heile",
    "helt": "heilt", "selv": "sjølv", "sånn": "slik", "hver": "kvar",
    "hverandre": "kvarandre", "hørte": "høyrde", "hørt": "høyrt",
    "tenker": "tenkjer", "tenke": "tenkje", "ønske": "ønskje",
    "ble": "vart", "gjør": "gjer", "gjøre": "gjere", "tida": "tida",
    "siden": "sidan", "måneden": "månaden", "forelesningen": "førelesinga",
    "forelesningene": "førelesingane", "forelesninger": "førelesingar",
    "forelesning": "førelesing", "foreleseren": "førelesaren",
    "forelesere": "førelesarar", "foreleserne": "førelesarane",
    "faglæreren": "faglæraren", "faglærerne": "faglærarane",
    "innleveringene": "innleveringane", "innleveringer": "innleveringar",
    "oppgave": "oppgåve", "oppgaven": "oppgåva", "kvelder": "kveldar",
    "helgene": "helgane", "helger": "helgar", "dager": "dagar",
    "dagene": "dagane", "timer": "timar", "ganger": "gonger",
    "gang": "gong", "alene": "åleine", "eneste": "einaste", "en": "ein",
    "et": "eit", "dem": "dei", "de": "dei", "hun": "ho", "man": "ein",
    "nå": "no", "ennå": "enno", "enda": "enno", "sammen": "saman",
    "sammenligner": "samanliknar", "særlig": "særleg", "dårlig": "dårleg",
    "mulig": "mogleg", "umulig": "umogleg", "tydelige": "tydelege",
    "hvorfor": "kvifor", "fortsatt": "framleis", "foreldrene": "foreldra",
    "bruker": "brukar", "forvirrende": "forvirrande",
    "spennende": "spennande", "krevende": "krevjande",
    "avgjørende": "avgjerande", "stressende": "stressande",
    "snakker": "snakkar", "sjekker": "sjekkar", "pendler": "pendlar",
    "liker": "likar", "venter": "ventar", "handler": "handlar",
    "stresser": "stressar", "later": "lèt", "prøver": "prøver",
    "mange": "mange", "lite": "lite", "nesten": "nesten", "ingen": "ingen",
    "deler": "deler", "spiser": "et", "ringer": "ringjer",
    "følte": "kjende", "føler": "kjenner", "føle": "kjenne",
    "følge": "følgje", "skriver": "skriv", "forklarte": "forklarte",
    "måtte": "måtte", "vil": "vil", "fått": "fått", "betyr": "tyder",
    "ut": "ut", "dyrt": "dyrt", "første": "første", "klokka": "klokka",
    "litt": "litt", "veldig": "veldig", "vært": "vore", "være": "vere",
    "blitt": "blitt", "skjer": "skjer", "lærer": "lærer", "hjulpet": "hjelpt",
    "ingenting": "ingenting", "enn": "enn", "uten": "utan",
    "etterpå": "etterpå", "stykker": "stykke", "varierer": "varierer",
    "rolige": "rolege", "vanlig": "vanleg", "tilfeldige": "tilfeldige",
    "hyggelige": "hyggelege", "dyna": "dyna", "kaldt": "kaldt",
    "faktisk": "faktisk", "allerede": "allereie", "skummelt": "skummelt",
    "tilbake": "tilbake", "mandag": "måndag", "onsdag": "onsdag",
    "lørdag": "laurdag", "torsdag": "torsdag", "fredag": "fredag",
    "tirsdag": "tysdag", "fredagene": "fredagane", "onsdager": "onsdagar",
    "spørsmål": "spørsmål", "gjelder": "gjeld", "sitte": "sitje",
    "sittende": "sitjande", "hendene": "hendene", "hjertebank": "hjartebank",
    "spurte": "spurde", "lurer": "lurer", "bildene": "bileta",
    "hjelpe": "hjelpe", "selvstudium": "sjølvstudium",
    "omgitt": "omgjeven", "allikevel": "likevel", "kjenner": "kjenner",
    "fadderuka": "fadderveka", "regningene": "rekningane",
    "regnestykke": "reknestykke", "nettbanken": "nettbanken",
    "stiger": "stig", "mest": "mest", "gir": "gir", "lider": "lid",
    "går": "går", "lese": "lese", "skrev": "skreiv", "sa": "sa",
}

NYNORSK.update({
    "føles": "kjennest", "snakket": "snakka", "flere": "fleire",
    "rådgiver": "rådgjevar", "trenger": "treng", "finner": "finn",
    "sykler": "syklar", "sto": "stod", "videre": "vidare",
    "tilbakemeldingen": "tilbakemeldinga", "virker": "verkar",
    "virket": "verka", "emner": "emne", "hvert": "kvart",
    "hvilke": "kva for", "håper": "håpar", "fant": "fann",
    "karakterene": "karakterane", "holder": "held", "dekker": "dekkjer",
    "tjene": "tene", "sover": "søv", "forsinket": "forseinka",
    "avgjør": "avgjer", "fester": "festar", "opptatt": "oppteken",
    "pausene": "pausane", "forening": "foreining", "drikker": "drikk",
    "studenter": "studentar", "studentene": "studentar", "hørt": "høyrt",
    "riktig": "rett", "forbudt": "forbode", "regler": "reglar",
    "tekster": "tekstar", "hjelpemidler": "hjelpemiddel", "vei": "veg",
    "rekke": "rekkje", "tar": "tek", "trives": "trivst", "henger": "heng",
    "morsom": "morosam", "savnet": "sakna", "linjeforeningen": "linjeforeininga",
    "fordeler": "fordelar", "smitter": "smittar", "trener": "trenar",
    "gleder": "gler", "levert": "levert", "leverte": "leverte",
    "sluttet": "slutta", "begynt": "byrja", "flyttet": "flytta",
    "prøvd": "prøvt", "kroner": "kroner", "kjøkken": "kjøkken",
    "bosituasjonen": "busituasjonen", "bor": "bur", "bo": "bu",
    "boliger": "bustader", "bolig": "bustad", "studentbolig": "studentbustad",
    "studentboliger": "studentbustader", "dyrt": "dyrt", "spise": "ete",
    "verken": "verken", "sjekke": "sjekke", "sier": "seier", "kveld": "kveld",
    "huske": "hugse", "lest": "lese", "noensinne": "nokon gong",
    "skrevet": "skrive", "funker": "fungerer", "nærmer": "nærmar",
    "begynner": "byrjar", "skjelve": "skjelve", "turte": "torde",
    "ligger": "ligg", "burde": "burde", "spoler": "spolar", "lagt": "lagt",
    "pendler": "pendlar", "hjemmet": "heimen", "lunsj": "lunsj",
    "sammenheng": "samanheng", "timeplanen": "timeplanen", "tidligere": "tidlegare",
    "lengre": "lengre", "åpningstider": "opningstider", "kantina": "kantina",
    "stort": "stort", "sett": "sett", "ganske": "ganske", "fornøyd": "nøgd",
    "praksis": "praksis", "mindre": "mindre", "fadderuka": "fadderveka",
    "omtrent": "omlag", "cirka": "cirka", "rundt": "rundt",
})

NYNORSK.update({
    "begreper": "omgrep", "begrepene": "omgrepa", "fagbegrepene": "fagomgrepa",
    "fagene": "faga", "veilederne": "rettleiarane", "veilederen": "rettleiaren",
    "veiledning": "rettleiing", "kriterier": "kriterium", "vurderingskriteriene": "vurderingskriteria",
    "vurderingskriterier": "vurderingskriterium", "arbeidsgivere": "arbeidsgjevarar",
    "ordene": "orda", "mener": "meiner", "mente": "meinte", "betydde": "tydde",
    "trodde": "trudde", "skjønte": "skjøna", "skjønner": "skjønar", "spørre": "spørje",
    "grunnleggende": "grunnleggjande", "møttes": "møttest", "møtes": "møtast",
    "enige": "einige", "uenige": "useinige", "gikk": "gjekk", "selve": "sjølve",
    "oppgavene": "oppgåvene", "skrivingen": "skrivinga", "gratispassasjerer": "gratispassasjerar",
    "ambisjoner": "ambisjonar", "hvem": "kven", "egne": "eigne", "beskjeder": "beskjedar",
    "vitenskapelig": "vitskapleg", "tradisjoner": "tradisjonar", "lærerne": "lærarane",
    "løste": "løyste", "løses": "løysast", "samfunnsproblemer": "samfunnsproblem",
    "jobbtilbud": "jobbtilbod", "annerledes": "annleis", "ledelsen": "leiinga",
    "påklistret": "påklistra", "strategier": "strategiar", "koble": "kople",
    "institutter": "institutt", "merket": "merka", "dybden": "djupna",
    "utdannet": "utdanna", "utdanningen": "utdanninga", "sammensatt": "samansett",
    "eget": "eige", "utvannet": "utvatna", "timeplanene": "timeplanane",
    "passet": "passa", "semesterstruktur": "semesterstruktur", "fakultetene": "fakulteta",
    "læringsplattformer": "læringsplattformer", "møtene": "møta", "viktigere": "viktigare",
    "tydelig": "tydeleg", "styringen": "styringa", "avfeid": "avvist",
    "misforståelser": "mistydingar", "misforståelsene": "mistydingane",
    "innføring": "innføring", "tenker": "tenkjer", "møte": "møte", "møtet": "møtet",
    "forsto": "forstod", "rapporten": "rapporten", "skrevet": "skriven",
    "prosjekter": "prosjekt", "oppdragsgivere": "oppdragsgjevarar",
    "oppdragsgiveren": "oppdragsgjevaren", "forslaget": "framlegget", "vårt": "vårt",
    "virkeligheten": "røynda", "sykepleiere": "sjukepleiarar", "leger": "legar",
    "fysioterapeuter": "fysioterapeutar", "ingeniører": "ingeniørar", "økonomer": "økonomar",
    "jobbintervjuet": "jobbintervjuet", "spurt": "spurd", "nettopp": "nettopp",
    "forelesere": "førelesarar", "forhånd": "førehand", "samling": "samling",
    "studerer": "studerer", "svare": "svare", "lurer": "lurer", "savner": "saknar",
    "stod": "stod", "reising": "reising", "uttelling": "utteljing", "jobben": "jobben",
    "eneste": "einaste", "endte": "enda", "sett": "sett", "imellom": "imellom",
    "begrunnelse": "grunngjeving", "spurte": "spurde", "klokere": "klokare",
    "fornøyde": "nøgde", "bidro": "bidrog", "kjente": "kjende", "bestemte": "bestemte",
    "sittende": "sitjande", "ville": "ville", "bestå": "bestå",
    "fungerte": "fungerte", "hjelp": "hjelp",
    "avtale": "avtale", "arbeidsfordeling": "arbeidsfordeling", "hver": "kvar",
    "enkelt": "einskild", "vurdert": "vurdert", "innsats": "innsats", "innsatsen": "innsatsen",
    "natta": "natta", "innleveringen": "innleveringa", "meldingene": "meldingane",
    "liggende": "liggjande", "ubesvart": "usvart", "dukket": "dukka",
    "sukking": "sukking", "himling": "himling", "øynene": "auga",
    "forsvant": "forsvann", "navnet": "namnet", "prioriterte": "prioriterte",
    "valgte": "valde", "begynte": "byrja", "trodde": "trudde", "regnes": "reknast",
    "gjesteforelesere": "gjesteførelesarar", "innimellom": "innimellom",
    "forløp": "forløp", "pasientforløp": "pasientforløp", "eldre": "eldre",
    "unge": "unge", "reise": "reise", "kollektivt": "kollektivt", "skolehager": "skulehagar",
    "redusere": "redusere", "husker": "hugsar", "detaljene": "detaljane",
    "fordelte": "fordelte", "tidlig": "tidleg", "nye": "nye", "starten": "starten",
    "lære": "lære", "hyggelige": "hyggelege",
    "lette": "lette", "undervisningen": "undervisninga", "forelesningene": "førelesingane",
    "generelle": "generelle", "annenhver": "annakvar", "nyttig": "nyttig",
    "vanlig": "vanleg", "trengte": "trong", "klar": "klar", "planlegge": "planleggje",
    "doktorgrad": "doktorgrad", "kommer": "kjem", "slags": "slags", "ender": "endar",
    "sommerjobb": "sommarjobb", "kommunen": "kommunen", "pensum": "pensum",
    "likt": "likt", "endret": "endra", "strategi": "strategi", "lest": "lese",
})

TRONDERSK = {
    "jeg": "æ", "ikke": "itj", "meg": "mæ", "deg": "dæ", "hva": "ka",
    "hvordan": "koss", "hvor": "kor", "noe": "nåkka", "noen": "nån",
    "mye": "my", "veldig": "veldi", "bare": "bærre", "også": "òg",
    "hjemme": "heime", "hjem": "heim", "nå": "no", "egentlig": "egentli",
    "er": "e", "dem": "dæm", "de": "dæm", "hun": "ho", "synes": "syns",
    "tror": "trur", "hvis": "viss", "selv": "sjøl", "hele": "heile",
    "helt": "heilt", "vanskelig": "vanskeli",
    "dårlig": "dårli", "fra": "fra", "mer": "meir", "ingenting": "ingenting",
}

NORDNORSK = {
    "jeg": "æ", "ikke": "ikkje", "meg": "mæ", "deg": "dæ", "hva": "ka",
    "hvordan": "koss", "hvor": "kor", "noe": "nokka", "noen": "nokken",
    "mye": "mykje", "veldig": "veldig", "bare": "bare", "også": "òg",
    "hjemme": "heime", "hjem": "heim", "nå": "no", "er": "e",
    "dem": "dæm", "de": "dæm", "hun": "ho", "synes": "syns",
    "tror": "trur", "hvis": "viss", "selv": "sjøl", "hele": "heile",
    "helt": "heilt",
}

WRITTEN_FORMS = {
    "bokmål": None,
    "nynorsk": NYNORSK,
    "dialekt (trøndersk)": TRONDERSK,
    "dialekt (nordnorsk)": NORDNORSK,
}

_WORD = re.compile(r"[A-Za-zÆØÅæøåÉéÈèÒò]+")


def convert(text, written_form):
    """Return the text in the given written form (bokmål is unchanged)."""
    table = WRITTEN_FORMS[written_form]
    if table is None:
        return text
    return _WORD.sub(lambda m: _swap(m.group(0), table), text)


def _swap(word, table):
    replacement = table.get(word.lower())
    if replacement is None:
        return word
    if word[0].isupper():
        return replacement[0].upper() + replacement[1:]
    return replacement
