// Plan 4, week 1: codes a person could have given the made-up answers.
// The returning projects in the route check (lib/returning.mjs) used to put
// 91 invented code names on random answers, so a reader saw "conflict in
// writing" on an answer about room bookings. Here each code is tied to the
// words that say it in the made-up files: the sentence bank that wrote the
// 200 interviews (test-data/generator/text_bank.py), the survey table
// (test-data/cross-tab) and the survey export (test-data/survey-autumn).
// Cues are word stems that survive the dialect and nynorsk spellings.
//
// code:      the code, in a student's own plain words
// cue:       what in the answer says it
// condensed: a condensed meaning unit for it (Graneheim and Lundman 2004),
//            for methods that condense before they code
// theme:     the planted theme it belongs to (test-data/README.md), or ''

const C = (theme, code, cue, condensed) => ({ theme, code, cue, condensed });

export const MADE_UP_CODES = [
  // T1 Clashing disciplinary language
  C('T1', 'weeks agreeing on words', /enige om hva ordene|bli enige om begrep/i, 'Spent a long time agreeing on what words meant'),
  C('T1', 'same word, different meaning', /mener de noe (helt|heilt) annet|mente (helt|heilt) forskjellige ting/i, 'The same word meant different things in each field'),
  C('T1', 'talking past each other', /forskjellige språk|snakke forbi|snakket forbi/i, 'It felt like speaking two languages'),
  C('T1', 'afraid to ask about terms', /fagbegrep/i, 'Did not understand the others\' terms and did not ask'),
  C('T1', 'no one translated jargon', /sjargong/i, 'Each field had its jargon and nobody translated'),
  C('T1', 'explaining my own basics', /(forklare|definere) (de|dei|dæm) mest grunnleggende/i, 'Had to explain the basic terms of my field again and again'),
  C('T1', 'vague versus technical', /vagt|svevende ord/i, 'Each side found the other too vague or too technical'),
  C('T1', 'no shared vocabulary', /felles vokabular|ordliste/i, 'Lacked a shared vocabulary'),
  C('T1', 'misunderstandings about concepts', /misforståels/i, 'Misunderstandings were about concepts, not about the matter'),
  C('T1', 'meetings spent on the task wording', /mente med (problemstillingen|oppgaveteksten)/i, 'Half of each meeting went on what the task meant'),
  C('T1', 'nodding without understanding', /nikket og smilte/i, 'Nodded along without understanding'),
  C('T1', 'patchwork report', /lappeteppe/i, 'The report was a patchwork, each part for its own readers'),
  C('T1', 'having to rephrase', /si det på en annen måte|sei det på ein annan måte/i, 'Had to say things another way to be understood'),
  // T2 Uneven workload and group conflict
  C('T2', 'a few did all the work', /hele jobben|heile jobben|med på navnet/i, 'Two or three of us did the whole job'),
  C('T2', 'not a required course for them', /ikke emnet som obligatorisk|ikkje emnet som obligatorisk|itj emnet som obligatorisk/i, 'Students from the other field did not prioritise the course'),
  C('T2', 'conflict over tasks', /konflikt/i, 'A conflict in the group over who did what'),
  C('T2', 'hard to speak up', /vanskelig å si fra|vanskeleg å seie frå|vanskelig å si ifra/i, 'Hard to say something when someone did not contribute'),
  C('T2', 'one person took over', /tok over alt|bestemte alt/i, 'Some took over and the rest watched'),
  C('T2', 'left with the writing', /ble sittende med|blei sitjande med|vart sitjande med/i, 'I was left with the work nobody else took'),
  C('T2', 'free riders', /gratispassasjer|henger seg på/i, 'Group work across fields often has free riders'),
  C('T2', 'different ambitions', /ulike ambisjoner|ville ha A/i, 'Some wanted an A, others only to pass'),
  C('T2', 'slow to start working together', /før samarbeidet i gruppa/i, 'It took weeks before the group worked'),
  C('T2', 'wish for a group agreement', /avtale om arbeidsfordeling/i, 'Wants help to agree on who does what'),
  C('T2', 'wish for individual grades', /egen innsats|eigen innsats|eigen innsats/i, 'Wants each person graded on their own work'),
  C('T2', 'up all night finishing others\' parts', /oppe til (tre|fire)|på natta/i, 'Stayed up at night finishing the others\' parts'),
  C('T2', 'unanswered group chat', /gruppechatten/i, 'Messages in the group chat went unanswered'),
  C('T2', 'stranger at the last meeting', /aldri hadde sett før/i, 'Someone appeared for the first time at the last meeting'),
  C('T2', 'tension in meetings', /sukking|himling/i, 'Sighing and eye-rolling in meetings'),
  // T3 Unclear assessment
  C('T3', 'not knowing who grades', /hvem som skulle vurdere|kven som skulle vurdere|kem som skulle vurder/i, 'Did not know who graded or by what criteria'),
  C('T3', 'examiner from another field', /sensoren/i, 'The examiner judged by the standards of another field'),
  C('T3', 'vague criteria', /kriteriene var så generelle|kriteria var så generelle/i, 'The criteria could mean anything'),
  C('T3', 'supervisors disagree', /beskjeder fra veilederne|ville ha (mer|meir) teori/i, 'Supervisors from each field said different things'),
  C('T3', 'same grade for unequal work', /samme karakter|same karakter/i, 'Everyone got the same grade for unequal work'),
  C('T3', 'unclear what genre to write', /skulle skrive som/i, 'Unclear what kind of text to write'),
  C('T3', 'grade not explained', /hvorfor vi fikk|kvifor vi fekk|koffor vi fikk|uten noen begrunnelse|utan nokon grunngjeving/i, 'Still does not know why we got the grade'),
  C('T3', 'teachers disagree on quality', /ikke enige seg imellom|ikkje einige seg imellom|itj enige seg imellom/i, 'Teachers did not agree on what a good paper was'),
  C('T3', 'wish for one person responsible', /én person hadde ansvaret|ein person hadde ansvaret/i, 'Wants one person to own the assessment'),
  C('T3', 'wish for shared criteria', /tydelige vurderingskriterier/i, 'Wants clear criteria all fields stand behind'),
  C('T3', 'course description no help', /beskrivelsen (fem|mange) ganger|skildringa/i, 'Read the course description many times without getting wiser'),
  // T4.1 New perspectives and personal growth
  C('T4.1', 'aware of own assumptions', /egne antakelser|eigne antakingar/i, 'Became aware of my own assumptions'),
  C('T4.1', 'other ways to see the world', /åpnet øynene|opna auga/i, 'Saw other ways of understanding the world'),
  C('T4.1', 'grown as a person', /vokst/i, 'Grew as a person from meeting others'),
  C('T4.1', 'new view of own field', /nytt blikk|utenfra|utanfrå/i, 'Saw my own field as from outside'),
  C('T4.1', 'more humble', /ydmyk/i, 'Became more humble'),
  C('T4.1', 'more reflective', /reflektert|reflektere/i, 'It is about becoming more reflective'),
  C('T4.1', 'more than one right answer', /flere riktige svar|fleire rette svar/i, 'Better at accepting several right answers'),
  C('T4.1', 'reading outside my field', /aldri ville tatt i/i, 'Now reads things I never would have before'),
  C('T4.1', 'asking new questions of texts', /andre spørsmål til tekstene/i, 'Asks different questions of what I read'),
  C('T4.1', 'what it did to me', /hva det gjorde med meg|kva det gjorde med meg/i, 'Thinks of what the project did to me'),
  // T4.2 Learning to cooperate
  C('T4.2', 'learning to cooperate', /samarbeide med folk som har en/i, 'Learned to work with people from other backgrounds'),
  C('T4.2', 'employers value cooperation', /arbeidsgivere (ser etter|setter pris)/i, 'Employers value people who work across fields'),
  C('T4.2', 'better at listening', /lytte/i, 'Better at listening and meeting people halfway'),
  C('T4.2', 'practice for teamwork at work', /jobbe i team|god trening|øvd på å samarbeide/i, 'Good practice for teams at work'),
  C('T4.2', 'negotiating disagreement', /forhandle/i, 'Learned to negotiate a solution'),
  C('T4.2', 'sharing roles and trusting others', /fordele roller/i, 'Learned to share roles and trust others'),
  C('T4.2', 'wish for training in groups', /trening i samarbeid/i, 'Wants more practice in working in groups'),
  C('T4.2', 'that is how work is', /virkeligheten er/i, 'At work, people with different backgrounds sit together'),
  C('T4.2', 'example for a job interview', /jobbintervjuet/i, 'Had a good example of disagreement for a job interview'),
  // T4.3 Practical use and real problems
  C('T4.3', 'solving a real problem', /ekte problem/i, 'Felt like solving a real problem'),
  C('T4.3', 'external partner project', /mest lærerike/i, 'The project with an outside partner taught me most'),
  C('T4.3', 'theory meets practice', /teorien møter/i, 'Theory makes sense when it meets a concrete problem'),
  C('T4.3', 'big problems need many fields', /ikke løses av ett fag|ikkje løysast av eitt fag/i, 'Big problems cannot be solved by one field'),
  C('T4.3', 'prototype tested', /prototyp/i, 'Our prototype was tested'),
  C('T4.3', 'job thanks to the project', /jobbtilbud|(fikk|fekk) sommarjobb|(fikk|fekk) sommerjobb/i, 'Got a job partly thanks to the project'),
  C('T4.3', 'useful in real life', /brukes i virkeligheten|brukast i røynda/i, 'Saw how what we learn is used'),
  C('T4.3', 'wish for more real clients', /ekte oppdragsgivere/i, 'Wants more projects with real clients'),
  C('T4.3', 'our proposal will be used', /skulle bruke forslaget/i, 'The client said they would use our proposal'),
  C('T4.3', 'tested in the field', /ute i felt/i, 'Tested our solution in the field'),
  // T5 Interdisciplinarity as window dressing
  C('T5', 'decided from above', /ledelsen|universitetet har bestemt/i, 'Interdisciplinarity decided from above without reasons'),
  C('T5', 'course feels tacked on', /påklistret|alibi/i, 'The course felt tacked on'),
  C('T5', 'same room, no real cooperation', /samme rom/i, 'Only sat in the same room'),
  C('T5', 'a buzzword in strategies', /moteord|står i alle strategier|strategidokument/i, 'A buzzword in every strategy'),
  C('T5', 'left to connect it ourselves', /koble det sammen selv/i, 'Each field lectured and we had to connect it'),
  C('T5', 'nobody knows why the course exists', /hvorfor vi har det emnet|kvifor vi har det emnet/i, 'Nobody seems to know why the course exists'),
  C('T5', 'do it properly or drop it', /fugl eller fisk/i, 'Do it properly or drop it'),
  C('T5', 'lecturers had not talked', /ingen av dem hadde snakket/i, 'Lecturers from three institutes had not talked'),
  C('T5', 'fine words, little practice', /fine ord/i, 'Fine words in the description, little in practice'),
  C('T5', 'one joint session only', /én felles samling|ei felles samling/i, 'One joint session, then back to our own'),
  // T6 Worry about disciplinary identity
  C('T6', 'fear of becoming a generalist', /generalist/i, 'Afraid of knowing a little about everything'),
  C('T6', 'unsure what I am trained as', /utdannet som|utdanna som/i, 'Wonders what I am actually trained as'),
  C('T6', 'missing depth in own field', /dybden|djupna/i, 'Misses the depth of my own field'),
  C('T6', 'hard to explain to employers', /forklare arbeidsgivere/i, 'Hard to explain to employers what I can do'),
  C('T6', 'own field first', /bli god i mitt eget fag|trygg i eget fag/i, 'Must be good in my own field first'),
  C('T6', 'hard to say what I study', /hva jeg studerer|kva eg studerer/i, 'Never knows what to answer when asked what I study'),
  C('T6', 'feeling watered down', /utvannet|utvatna/i, 'Felt watered down beside the others'),
  // T7 Practical obstacles
  C('T7', 'timetables clash', /timeplanene våre passet|timeplanane våre passa|felles timeplan/i, 'Our timetables did not fit'),
  C('T7', 'different campuses', /campus|andre siden av byen/i, 'Lots of travel between campuses'),
  C('T7', 'different semester structure', /semesterstruktur/i, 'Exams in the middle of the project for some'),
  C('T7', 'unequal credits', /studiepoeng/i, 'Different credits for the same work'),
  C('T7', 'two learning platforms', /læringsplattform/i, 'Two learning platforms'),
  C('T7', 'late evening meetings', /klokka åtte/i, 'Meetings at eight in the evening'),
  C('T7', 'too few group rooms', /grupperom/i, 'Too few free group rooms'),
  // T8 Status between fields
  C('T8', 'some fields count more', /viktigere enn andre/i, 'Some fields were seen as more important'),
  C('T8', 'medical students took charge', /medisinstudentene tok styringen/i, 'Medical students took charge'),
  C('T8', 'own field dismissed', /avfeid/i, 'What I said from my field was dismissed'),
  C('T8', 'hard sciences taken more seriously', /tatt (mer|meir) på alvor/i, 'Hard sciences taken more seriously'),
  C('T8', 'same two had the last word', /siste ordet/i, 'The same two always had the last word'),
  // Not planted themes: what the answers also say
  C('', 'mixed group', /stykker fra (to|tre|fire|fem|seks)|stykke frå/i, 'Group from several programmes'),
  C('', 'groups set by the teacher', /satt sammen av emneansvarlig/i, 'Groups were put together by the course leader'),
  C('', 'external partner', /kontaktperson/i, 'Had a contact person outside the university'),
  C('', 'only one from my programme', /eneste fra mitt studium|einaste frå/i, 'The only one from my programme in the group'),
  C('', 'supervision helped', /veiledning|rettleiing|veilederen vår/i, 'Supervision was useful'),
  C('', 'more practice, less theory', /mer praksis|meir praksis/i, 'Wants more practice and less theory'),
  C('', 'focus on finishing', /bli ferdig/i, 'Mostly thinks about finishing'),
  C('', 'career not decided yet', /ikke bestemt meg|ikkje bestemt meg|itj bestemt mæ/i, 'Has not decided on a job yet'),
  C('', 'hard to put into words', /sette ord på/i, 'Hard to put into words'),
  C('', 'depends on the job', /kommer vel an på|noen yrker enn andre|nokre yrke/i, 'Depends on the job'),
  C('', 'broad programme', /bredt studium|breitt studium/i, 'A broad programme with several fields'),
  C('', 'more interdisciplinary than expected', /mer tverrfaglig enn jeg trodde|meir tverrfagleg enn eg trudde/i, 'More interdisciplinary than expected'),
  C('', 'electives from other faculties', /valgemner|valemne/i, 'Electives from other faculties'),
  C('', 'pass or fail, little pressure', /bestått eller ikke|bestått eller ikkje/i, 'Pass or fail, so little pressure'),
  C('', 'nothing to add', /^(\S+,\s*)*(nei|næi)\b.*(det var vel det|ikke som jeg kommer på|tror ikke det|dekket det meste)/i, 'Nothing to add'),
  C('', 'more confident in own field', /tryggere på mitt eget fag|tryggare på mitt eige fag/i, 'More confident in my own field'),
  C('', 'own field in a wider context', /større sammenheng|større samanheng/i, 'Sees own field in a wider context'),
  C('', 'more viewpoints', /synsvinkler|perspektiv/i, 'Gets more viewpoints'),
  C('', 'useful for work later', /nyttig for jobb|relevant for jobb/i, 'Useful for work later'),
  C('', 'practical understanding', /praktisk forståelse/i, 'A more practical understanding'),
  // Short survey answers on advantages and disadvantages (survey-autumn)
  C('', 'several perspectives', /flere (vinkler|perspektiv|innfallsvinkl)|fra (mer enn én|flere) kant|nye perspektiv|helhetlig|helhetsforståelse|mer fullstendig|nyanserte/i, 'Sees a problem from several sides'),
  C('', 'new ideas and creativity', /nye ideer|kreativ|tenke nytt|aldri hadde kommet på/i, 'Brings new ideas'),
  C('', 'learning other fields\' methods', /metoder? fra andre fag|nye arbeidsmetoder|lære nye metoder|nye metoder/i, 'Learns methods from other fields'),
  C('', 'breadth of knowledge', /bredde|kunnskapsdeling|sette sammen kunnskap/i, 'Gives breadth of knowledge'),
  C('', 'network across faculties', /nettverk|nye venner/i, 'Builds a network across faculties'),
  C('', 'solving big problems together', /store (problemene|spørsmål|samfunnsutfordringer)|ingen fag har alle|problemløsning/i, 'Big questions need several fields'),
  C('', 'communicating outside my bubble', /kommunis|samtalene/i, 'Learns to communicate across fields'),
  C('', 'takes time', /tidkrevende|tar (lengre )?tid|takes more time|kort tid|i timesvis|bruker halve tiden/i, 'It takes time'),
  C('', 'superficial knowledge', /overfladisk|overflaten|for lite|ufokusert|veldig vidt/i, 'Risk of superficial knowledge'),
  C('', 'unclear responsibility', /hvem som har ansvar|ansvar for hva/i, 'Unclear who is responsible for what'),
  C('', 'some fields get more room', /mer plass enn andre|mindre verdt|ikke blir tatt på alvor/i, 'Some fields count for more in the group'),
  C('', 'hard to find a shared language', /felles språk|hvilke begreper|forklare begreper/i, 'Hard to find a shared language'),
  C('', 'the system does not support it', /lite støtte i systemet|basert på enkeltfag/i, 'The system is built for single fields'),
  C('', 'only advantages', /bare fordeler|ingen spesielle ulemper/i, 'Sees no disadvantages'),
  C('', 'no clear answer', /^\s*(vet ikke|veit ikkje|usikker|ingen formening)\.?\s*$/i, 'No clear answer'),
];

// The codes an answer's text says, in the order the cues are listed, at
// most `most` of them.
export function codesFor(text, most = 3) {
  const found = MADE_UP_CODES.filter((entry) => entry.cue.test(text));
  return found.slice(0, most);
}
