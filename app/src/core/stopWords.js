// Epic C3: common Norwegian words that say little on their own (stop
// words), left out of word frequencies by default. Bokmål and nynorsk,
// with some spoken and dialect forms from the transcripts (æ, itj, dæm, and
// "a" for "she", added 2026-12-06). The person can add and take
// out words; the list's version goes in the audit trail. 2026-12-09 (walk
// round 17): the degree adverbs ganske, veldig, helt and svært join litt
// and mye, since "ganske" ranked fourth in a summative word list.
export const STOP_WORDS_VERSION = '2026-12-09';

export const STOP_WORDS = Object.freeze(`
alle andre at av bare begge ble bli blir blitt både da dag de deg dei deim deira deires dem den denne der dere deres det dette di din disse dit ditt du dykk dykkar då
eg ein eit eitt eller elles en enn er et ett etter for fordi fra frå før ga gikk gjorde gjøre gjort god ha hadde han hans har hennar henne hennes her hjå ho hoe honom hoss hossen hun hva hvem hver hvilke hvilken hvis hvor hvordan hvorfor
i ikke ikkje ingen inn inni ja jeg kan kom korleis korso kun kunne kva kvar kvarhelst kven kvi kvifor man mange me med medan meg meget mellom men mens mer mest mi min mine mitt mot mye mykje må måtte
ned nei no noe noen noka noko nokon nokor nokre nå når og også om opp oss over på sa samme seg selv si sia sidan siden sin sine sitt sjøl skal skulle slik slike so som somme somt så sånn
til um upp ut uten var vart varte ved vere verte vi vil ville vore vors vort vår være vært å ehm hmm altså liksom egentlig jo vel nok litt ganske veldig helt svært
berre æ e itj dæm dokker mæ dæ sæ ka kem kor a`.split(/\s+/).filter(Boolean));

// Round 4, R18: words that fill spoken answers (tja, øh, asså). Hedges and
// fillers can be the data, for example in a study of uncertainty, so this
// list is off until the person ticks it, shown in full, and its use goes
// in the audit trail. Words already in STOP_WORDS (ehm, liksom) are not
// repeated here.
export const FILLERS_VERSION = '2026-12-05';
export const SPOKEN_FILLERS = Object.freeze('eh æh øh mm mhm hm nja tja asså ass typ sant ærlig skjønner'.split(' '));
