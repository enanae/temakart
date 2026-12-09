// Design round 63 (9 Dec 2026, story B6): corrections to the bokmål
// full-form lexicon (Norsk ordbank, public/lexicon/nb-forms.txt.gz). The
// table as packaged leaves out pronouns, prepositions and conjunctions, so
// some of them only find an open-class homograph (vi -> vie, meg -> mige,
// men -> mene). A few forms are filed under an old or wrong lemma (blitt
// -> blive), and a few rare lemmas make common words look ambiguous (dag
// -> dage). The linguist's review of round 63 lists them. The version goes
// in the audit trail and the methods draft beside the lexicon's.
export const FIXES_VERSION = '2026-12-09';

// Closed-class words and a few homographs: always counted as written.
export const NEVER_JOIN = new Set(`
alle andre at av bare begge ble bli blir blitt både da de deg dei dem den denne der dere deres det dette di din disse du då
eg ein eit eller en enn er et ett etter for fordi fra frå før han hans har hun hva hvem hver hvilke hvilken hvis hvor hvordan hvorfor
i ikke ikkje ingen inn ja jeg kan kun kva man me med meg mellom men mens mot må nei noe noen nå når og også om opp oss over på
seg selv si sin sine sitt slik so som så til uten ut ved vi vil vår vårt våre ei by data mye mer mest mange flere flest
alt eneste verdens hverandre heller enda allerede altså nok vel jo liksom egentlig kanskje sikkert gjerne ganske helt veldig litt
`.split(/\s+/).filter(Boolean));

// Forms whose lemma the table gets wrong, or that have one reading in
// practice: the form and the lemma to count it under.
export const FIXED = Object.freeze({
  var: 'være',
  blitt: 'bli',
  syns: 'synes',
  synes: 'synes',
  gir: 'gi',
  ga: 'gi',
  gitt: 'gi',
  sa: 'si',
  sier: 'si',
  sagt: 'si',
  gjør: 'gjøre',
  gjorde: 'gjøre',
  gjort: 'gjøre',
  fikk: 'få',
  får: 'få',
  fått: 'få',
  gikk: 'gå',
  går: 'gå',
  gått: 'gå',
  lært: 'lære',
  lærte: 'lære',
  studerer: 'studere',
  tenker: 'tenke',
  kjenner: 'kjenne',
  samler: 'samle',
  låner: 'låne',
  planlegger: 'planlegge',
  gode: 'god',
  godt: 'god',
  nye: 'ny',
  nytt: 'ny',
  egne: 'egen',
  eget: 'egen',
  ting: 'ting',
  folk: 'folk',
  dag: 'dag',
  dager: 'dag',
  dagen: 'dag',
  dagene: 'dag',
  ord: 'ord',
  råd: 'råd',
  hjelp: 'hjelp',
  fast: 'fast',
  langt: 'langt',
});

// Lemmas that are too rare in student answers to be a reading of a common
// form: never offered as a lemma.
export const DROPPED = new Set(`
dage tinge folke kule mige vie sige ete elle mene neie byde fore ene åe gåre orde gire bar mane datum blive synse ale
`.split(/\s+/).filter(Boolean));

// Words that, just before a form with two readings, settle it: after an
// infinitive marker or a modal the form is a verb; after a subject
// pronoun a present-tense verb; after an article or a possessive a noun.
export const BEFORE_VERB = new Set('jeg du han hun vi de man dere det den som eg dei me'.split(' '));
export const BEFORE_INFINITIVE = new Set('å skal vil kan må kunne skulle ville måtte bør burde'.split(' '));
// Only the perfect: after er, var, blir, ble an adjective is as likely
// (er lett, er fortsatt).
export const BEFORE_PARTICIPLE = new Set('har hadde ha'.split(' '));
export const BEFORE_NOUN = new Set('hvilke hvilken hvilket flere mange noen alle ulike andre disse to tre fire en ei et min mi mitt mine din di ditt dine sin si sitt sine denne dette hver vår vårt ingen enhver'.split(' '));
export const BEFORE_PREPOSITION = new Set('i på av for med fra om mot hos uten etter under over ved gjennom blant'.split(' ')).union(BEFORE_NOUN);
