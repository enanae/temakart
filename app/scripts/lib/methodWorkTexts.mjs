// Plan 8, part 1: what a student could have written in the 15 method
// variants no teacher had judged, about the made-up interviews. Only text
// and which codes go where; the work itself is done in lib/methodWork.mjs.
// Everything here is made up, and written from the sentence bank that wrote
// the interviews (test-data/generator/text_bank.py).

// The topics of the codes in lib/madeUpCodes.mjs: a planted theme, or one
// of three more (G1 to G3) for codes that belong to none.
const TOPIC_OF_LOOSE_CODE = {
  'mixed group': 'G1', 'groups set by the teacher': 'G1', 'external partner': 'G1', 'only one from my programme': 'G1', 'supervision helped': 'G1',
  'career not decided yet': 'G2', 'depends on the job': 'G2', 'useful for work later': 'G2', 'own field in a wider context': 'G2', 'practical understanding': 'G2', 'more practice, less theory': 'G2', 'more viewpoints': 'G2', 'more confident in own field': 'G2',
  'broad programme': 'G3', 'more interdisciplinary than expected': 'G3', 'electives from other faculties': 'G3', 'pass or fail, little pressure': 'G3', 'focus on finishing': 'G3', 'hard to put into words': 'G3',
  // short survey answers on advantages and disadvantages
  'several perspectives': 'G2', 'new ideas and creativity': 'G2', 'breadth of knowledge': 'G2', 'network across faculties': 'G2', 'only advantages': 'G3',
  'learning other fields\' methods': 'T4.2', 'communicating outside my bubble': 'T4.2', 'solving big problems together': 'T4.3', 'hard to find a shared language': 'T1',
  'takes time': 'T7', 'the system does not support it': 'T7', 'superficial knowledge': 'T6', 'unclear responsibility': 'T2', 'some fields get more room': 'T8',
};
export const topicOf = ({ code, theme }) => theme || TOPIC_OF_LOOSE_CODE[code] || '';

// Answers with nothing to code: "Nei, det var vel det" and "Vet ikke".
export const NON_ANSWERS = ['nothing to add', 'no clear answer'];

const T = (name, difference, analysis, condensate, memo) => ({ name, difference, analysis, condensate, memo });
export const TOPICS = {
  T1: T('Language between fields', 'What it takes to understand the words the others use. Not disagreement about the task itself.',
    ['Words were the first obstacle. Students found that a term they took for granted meant something else to the others, and that they used the first weeks to find this out.',
      'Several kept quiet about it. They nodded, or were embarrassed to ask, so the misunderstanding came to light late, often in the report itself.'],
    'I sit in a meeting where everyone uses words I think I know. It takes weeks before I see that we mean different things by them. I do not always dare to ask, because I feel stupid, and when I explain my own field I have to start from the very beginning.',
    'Is this about language, or about not daring to ask? Both are here. The students who asked early describe the group more warmly.'),
  T2: T('Sharing the work', 'Who did what in the group, and how it felt when it was not shared. Not how the work was graded.',
    ['When the work was unevenly shared, students explained it by the course: it was compulsory for some and optional for others.',
      'Few raised it with the group. They finished the others\' parts at night and wished for an agreement that somebody else had made them write.'],
    'I end up with the parts nobody has taken. I see that the course matters more to me than to the others, and I find it hard to say so. Next time I want us to agree on who does what before we start.',
    'Uneven work is told as something that happens to the group, not as something anybody chose. Look for students who say it was they who did little.'),
  T3: T('Unclear assessment', 'Not knowing who grades, by what standard, or why the grade was what it was.',
    ['Students did not know whose standards applied. The criteria were general, the supervisors gave different advice, and the examiner came from one of the fields.',
      'What they ask for is modest: one person who is responsible, and criteria that all the fields stand behind.'],
    'I do not know who will read what I write, or what they think a good paper is. One supervisor wants more theory, the other more data. When the grade comes, nobody can tell me why.',
    'This is a question of responsibility more than of criteria. Compare with the students who had one person to ask.'),
  'T4.1': T('Growing as a person', 'A change in how the student sees themselves, their field or the world. Not skills for work.',
    ['Some describe a change in themselves: they noticed assumptions they had taken for knowledge, and became slower to judge.',
      'The change is told as something that came afterwards, when they were back among their own.'],
    'I thought my own way of seeing things was simply how things are. Working with the others, I saw it from outside. I have become more careful about being certain.',
    'They speak of the other fields as a mirror. Is this the same as learning to cooperate? I think not: here nothing is said about getting work done.'),
  'T4.2': T('Learning to cooperate', 'What the student became better at in working with others, often with later work in mind.',
    ['Students count cooperation as something they learned, also when the group did not work well.',
      'They connect it to working life: employers will ask for it, and they have an example to tell.'],
    'I have practised working with people who think differently from me. I listen more, and I trust that others can do things I cannot. I think this is what I will need at work.',
    'Interesting that students with a difficult group also say they learned this. The conflict may be part of how they learned it.'),
  'T4.3': T('Real problems', 'The task was a problem from outside the university, or was tried out in practice.',
    ['A problem from outside gave the group something to agree on. It mattered less whose method was used when someone waited for the answer.',
      'Theory made sense to them when it met something that could be tested.'],
    'We solve something that somebody actually needs. Then it is easier to see why we need each other\'s fields, and what I have read gets a use.',
    'With an outside partner there is less talk of whose standards apply. The partner may work as a third party.'),
  T5: T('Interdisciplinarity on paper', 'The course is called interdisciplinary, but the student sees no real connection between the fields.',
    ['Some doubt that the interdisciplinarity is meant. The lecturers came one by one, and it was left to the students to connect what they said.',
      'They read it as a decision from above, and as a word that looks good in a strategy.'],
    'We sit in the same room, but we do not work together. Nobody can tell me why the course exists. I would rather they did it properly or let it be.',
    'The disappointment is with the organisation, not with the idea. Several say they would have liked the real thing.'),
  T6: T('Who I am in my field', 'Worry about losing depth, or about not being able to say what one is trained as.',
    ['For some, the breadth came at a cost. They were unsure what they are trained as, and missed going deep in one field.',
      'They look at it from outside, through the employer who will ask what they can do.'],
    'When people ask what I study, I do not know what to say. I know a little about a lot. I wish I had become properly good at one thing first.',
    'The opposite of growing as a person? The same meeting between fields makes some more certain of their own field and others less.'),
  T7: T('Practical obstacles', 'Timetables, places and rules that made it hard to meet and work.',
    ['The programmes were not built to be combined. Timetables, exams and campuses decided when the group could meet, and that was often late in the evening.',
      'These obstacles are small one by one, and take the time the group needed to get to know each other.'],
    'We never find a time that suits everyone. We are on two campuses with two learning platforms, and we end up meeting at eight in the evening.',
    'Easy to overlook because it sounds trivial. But it may explain why groups never got to know each other.'),
  T8: T('Status between fields', 'Some fields had more to say than others, whatever the task was.',
    ['Not every field counted the same in the group. Some students were listened to because of what they study.',
      'Those who were not listened to describe it as something they accepted rather than something they fought.'],
    'What I say from my field is brushed aside. The same two people have the last word. I stop saying things after a while.',
    'Few students, but strong wording. Check that I am not making more of it because it makes me angry.'),
  G1: T('How the group was put together', 'Who was in the group, who put it together and who helped it.',
    ['Most groups were put together by the course leader, with students from three or more programmes.', 'Being the only one from a programme meant having to answer for a whole field.'],
    'I am put in a group with people I do not know. I am the only one from my programme, so I speak for all of it. A supervisor who asks how we are doing helps.', 'Background to the rest more than a finding of its own.'),
  G2: T('What it is good for later', 'What the student expects to use, in general terms, in studies or work.',
    ['Students expect to have use for it, but say so in general words.', 'They hope for a wider view, and are not sure which job will ask for it.'],
    'I see my own field in a larger whole. I think it will be useful, but I cannot say exactly for what.', 'General praise. Compare with the concrete examples under real problems.'),
  G3: T('Interdisciplinarity in the programme today', 'How much the programme already mixes fields, as the student describes it.',
    ['How interdisciplinary the studies are varies: some have a broad programme, others a single course.', 'Many had not thought about it before they were asked.'],
    'I had not thought of my studies as interdisciplinary before you asked. There are some electives, and the rest is my own field.', 'Mostly answers to the first question. Useful as context.'),
};

// ---- qualitative content analysis ----

const tree = (key, name, difference, analysis, condensate, topics) => ({ key, name, difference, analysis, condensate, topics });

// Elo and Kyngäs (2008): subcategories under main categories.
export const ELO = [
  tree('O', 'Obstacles in working across fields', 'What stood in the way of working together, whether in the group or around it.',
    ['The obstacles come in two kinds. Some arise between the students: words, work and who is listened to. Others are set before the group meets: how the work is assessed and when anyone is free.', 'Students describe the first kind at length and the second in passing, but the second takes the time they needed for the first.'], '', ['T1', 'T2', 'T3', 'T7', 'T8']),
  tree('L', 'What students take with them', 'What students say they learned or will use.',
    ['Students take with them a skill, a change in themselves and a sense of use. The three are seldom told together by the same student.', 'What they learned is often told next to what went wrong.'], '', ['T4.1', 'T4.2', 'T4.3', 'G2']),
  tree('F', 'Interdisciplinarity between idea and programme', 'How interdisciplinarity is organised, and what it does to the student\'s place in a field.',
    ['Students separate the idea, which most like, from the way it is organised.', 'Where the organisation is weak, the student is left to make the connection, and some lose sight of their own field.'], '', ['T5', 'T6', 'G1', 'G3']),
];

// Malterud (2012): three to six code groups, each with subgroups.
export const MALTERUD = [
  tree('W', 'Finding a common way of working', 'What it takes for the group to understand each other and share the work.',
    ['To work together, the students first had to find out that they did not understand each other. This took time that nobody had set aside.', 'When it was not talked about, the work fell on a few.'], '', ['T1', 'T2', 'T8']),
  tree('S', 'Standards nobody owns', 'What the course asks for, and who answers for it.',
    ['The students met a frame that nobody seemed to be responsible for: criteria, timetable and purpose.', 'They look for one person to ask.'], '', ['T3', 'T5', 'T7', 'G1']),
  tree('N', 'New eyes on oneself and one\'s field', 'What the meeting with other fields did to the student.',
    ['The meeting with others made students see their own field from outside. For some this was a gain, for others a loss of footing.', 'The same experience can be told both ways.'], '', ['T4.1', 'T6', 'G3']),
  tree('U', 'Learning by doing it for real', 'What students can do now, and where it was put to use.',
    ['Students learned to cooperate by having to, and most clearly when someone outside waited for the result.', 'They expect to need it at work.'], '', ['T4.2', 'T4.3', 'G2']),
];

// ---- thematic analysis ----

// Codebook TA (template analysis, King 2012): broad themes with narrower
// ones under them. The first four came from the interview guide.
export const TEMPLATE = [
  tree('A', 'Working in the group', 'What happens between the students while they do the task.', ['In the group, language and work are tangled together: those who do not follow the words also take less of the work, or are seen to.', 'Status decides whose words count.'], '', ['T1', 'T2', 'T8']),
  tree('B', 'The frame around the course', 'What the university has decided or left undecided.', ['The course is held together by the students. Assessment, timetable and purpose were made for single fields.', 'What is missing is less a rule than a person to ask.'], '', ['T3', 'T7', 'T5', 'G1', 'G3']),
  tree('C', 'What it leads to', 'What the student says came out of it.', ['The outcomes students name are personal, social and practical, in that order of how much they say.', 'Real tasks are where the three meet.'], '', ['T4.1', 'T4.2', 'T4.3', 'G2']),
  tree('D', 'My place in a field', 'Whether the student feels at home in one field.', ['Breadth costs some students a clear answer to what they are.', 'They ask to be good in one field first.'], '', ['T6']),
];

// Coding reliability TA: themes are topics that the codebook names, each a
// summary of what was said about it (Braun and Clarke 2021 on Boyatzis).
export const RELIABILITY = ['T1', 'T2', 'T3', 'T4.1', 'T4.2', 'T4.3', 'T5', 'T6', 'T7', 'T8'];

// ---- codes from theory (Akkerman and Bakker 2011) ----

const B = (mechanism, code, definition, rule, from) => ({ mechanism, code, definition, rule, from });
export const THEORY_SOURCE = 'Akkerman and Bakker (2011)';
export const THEORY_CODES = [
  B('I', 'othering', 'The student defines their own field, or themselves, by how it differs from another.', 'Only when a difference between fields is named. Not dislike of a person.', ['some fields count more', 'hard sciences taken more seriously', 'vague versus technical', 'unsure what I am trained as', 'fear of becoming a generalist', 'feeling watered down', 'own field first', 'missing depth in own field']),
  B('I', 'legitimating coexistence', 'The student accepts that the fields stay different and can still work side by side.', 'Only when the difference is accepted, not when it is complained about.', ['more humble', 'more than one right answer', 'sharing roles and trusting others']),
  B('C', 'communicative connection', 'What does or does not connect the fields in daily work: meetings, messages, shared documents.', 'Code both a connection that works and one that is missing.', ['unanswered group chat', 'talking past each other', 'one joint session only', 'timetables clash', 'late evening meetings']),
  B('C', 'efforts of translation', 'Work done to make the words of one field understood in another.', 'The student must describe an effort or its lack, not only that words differ.', ['weeks agreeing on words', 'same word, different meaning', 'explaining my own basics', 'having to rephrase', 'no one translated jargon', 'misunderstandings about concepts', 'no shared vocabulary', 'afraid to ask about terms', 'meetings spent on the task wording', 'hard to find a shared language']),
  B('C', 'boundary permeability', 'Moving between fields has become easier.', 'Only when something has become easier over time.', ['better at listening', 'learning to cooperate', 'practice for teamwork at work']),
  B('C', 'routinisation', 'Ways of working together that have become, or should become, a habit.', 'Agreements and routines, also the wish for them.', ['wish for a group agreement', 'slow to start working together', 'wish for training in groups']),
  B('R', 'perspective making', 'The student puts their own field\'s view into words and sees it more clearly.', 'About the student\'s own field. A view of the other field is perspective taking.', ['aware of own assumptions', 'new view of own field', 'more reflective', 'more confident in own field', 'own field in a wider context', 'what it did to me']),
  B('R', 'perspective taking', 'The student looks at something through the eyes of another field.', 'The other field\'s view must be used, not only mentioned.', ['other ways to see the world', 'reading outside my field', 'asking new questions of texts', 'more viewpoints', 'grown as a person', 'several perspectives']),
  B('N', 'confrontation', 'A clash that makes the fields reconsider how they work.', 'An open clash. A silent uneven share of the work is not in the theory.', ['conflict over tasks', 'tension in meetings', 'own field dismissed', 'supervisors disagree', 'different ambitions']),
  B('N', 'shared problem space', 'A problem that no field can solve alone brings the fields together.', 'The problem must be shared, not only the assignment.', ['solving a real problem', 'big problems need many fields', 'external partner project', 'theory meets practice', 'solving big problems together']),
  B('N', 'hybridisation', 'Something new is made out of parts from several fields.', 'There must be a result that belongs to no single field.', ['negotiating disagreement', 'prototype tested']),
  B('N', 'crystallisation', 'What was made together is put into use or into the way things are done.', 'Only when someone uses it.', ['our proposal will be used', 'tested in the field', 'useful in real life', 'job thanks to the project']),
  B('N', 'maintaining uniqueness of the fields', 'The fields work together and each keeps what is its own.', 'The student must say that both the joint work and the difference are kept.', []),
  B('N', 'continuous joint work', 'The fields keep working together after the project.', 'Only cooperation that lasts beyond the course.', []),
];
// What the theory does not name, found in the answers no code fits.
export const FOUND_CODES = [
  B('X', 'unclear assessment', 'The student does not know who grades, by what standard, or why.', 'Also the wish for clearer assessment.', ['not knowing who grades', 'examiner from another field', 'vague criteria', 'same grade for unequal work', 'unclear what genre to write', 'grade not explained', 'teachers disagree on quality', 'wish for one person responsible', 'wish for shared criteria', 'course description no help', 'wish for individual grades']),
  B('X', 'uneven share of the work', 'Some did more than others, without an open clash.', 'With an open clash, use confrontation.', ['a few did all the work', 'not a required course for them', 'hard to speak up', 'one person took over', 'left with the writing', 'free riders', 'up all night finishing others\' parts', 'stranger at the last meeting']),
  B('X', 'interdisciplinary in name only', 'The course is called interdisciplinary, but nothing connects the fields.', 'About the course, not about the group.', ['decided from above', 'course feels tacked on', 'same room, no real cooperation', 'a buzzword in strategies', 'left to connect it ourselves', 'nobody knows why the course exists', 'do it properly or drop it', 'lecturers had not talked', 'fine words, little practice', 'patchwork report']),
  B('X', 'practical obstacles', 'Places, platforms and rules that made it hard to work together.', 'Timetables and meeting times go under communicative connection.', ['different campuses', 'different semester structure', 'unequal credits', 'two learning platforms', 'too few group rooms', 'takes time', 'the system does not support it']),
];
export const MECHANISMS = [
  tree('I', 'Identification', 'Finding out how the fields differ, and what one\'s own field is.', ['The theory expects students to define their field anew when they meet another. This holds, but it is more often told as a loss than the theory suggests.', 'Few reach the point where the differences are accepted as they are.'], ''),
  tree('C', 'Coordination', 'Means and routines that let the fields work together without agreeing on everything.', ['Translation is the mechanism with most to say in these interviews. Students describe the effort more often than they describe success.', 'Routines are mostly something they wish for.'], ''),
  tree('R', 'Reflection', 'Seeing one\'s own field and the other from the other side.', ['Reflection supports the theory most clearly: students say that they saw their own field from outside.', 'It is told as something that happens to the student alone, afterwards, and not in the group.'], ''),
  tree('N', 'Transformation', 'A clash or a shared problem changes how the fields work, and something new is made.', ['Transformation is found where there was a problem from outside. Without it, a clash stayed a clash.', 'No student describes work that continued after the course, so the last two mechanisms have no examples here.'], ''),
];
export const BEYOND_THEORY = tree('X', 'Conditions around the meeting', 'What decides whether fields can meet at all. Not named in the theory.', ['The theory is about what happens at the boundary. These students speak as much about the frame around it: who grades, who has the time, and whether the course is meant.', 'I suggest this as an addition to the theory: without a frame somebody is responsible for, the mechanisms do not start.'], '');

// Fereday and Muir-Cochrane (2006): the summary of each question (stage 3).
export const QUESTION_SUMMARIES = [
  'Most describe one field with some electives or a single interdisciplinary course. A few say that the whole programme is broad. Many had not thought about it before.',
  'Groups were put together by the course leader. The difficulties are about words and about sharing the work. The good experiences have an outside partner.',
  'Teaching is seen as good but general. Assessment is what students are unhappy with: they do not know who grades or by what criteria.',
  'They expect to need cooperation at work. Some have become more certain of their field, others less.',
  'Clear criteria, one responsible person, a common timetable and time at the start to agree on words.',
  'Most have nothing to add. Those who do repeat what mattered most to them.',
];
export const FEREDAY_THEMES = [
  tree('H1', 'The effort of being understood is left to the students', 'Joins the theory\'s translation codes with what students say about assessment.', ['Students translate between fields without anybody asking them to or counting it as work.', 'The same effort is needed towards the examiner, who also comes from one of the fields.'], '', []),
  tree('H2', 'A shared problem does what a shared room does not', 'Joins shared problem space and crystallisation with the courses that are interdisciplinary in name only.', ['Being put together does not make a group. A problem somebody waits for does.', 'Where there was no such problem, students did the work apart and joined it at the end.'], '', []),
  tree('H3', 'Seeing one\'s own field from outside', 'Joins othering with perspective making and taking.', ['Meeting others makes the student\'s own field visible. It gives some a firmer place, and takes it from others.', 'Which way it goes may depend on how sure they were before.'], '', []),
];
export const FEREDAY_CODES = {
  H1: ['communicative connection', 'efforts of translation', 'boundary permeability', 'routinisation', 'unclear assessment', 'uneven share of the work'],
  H2: ['shared problem space', 'crystallisation', 'hybridisation', 'confrontation', 'interdisciplinary in name only', 'practical obstacles'],
  H3: ['othering', 'legitimating coexistence', 'perspective making', 'perspective taking'],
};

// ---- grounded theory ----

const P = (name, from, to) => ({ name, from, to });
const cat = (key, name, topics, difference, analysis, memo, { codes = [], properties = [], open = false } = {}) => ({ key, name, topics, codes, difference, analysis, memo, properties, open });

// Codes the core category takes from the topics they came from.
const CORE_CLASSIC = ['weeks agreeing on words', 'course description no help', 'unclear what genre to write', 'not knowing who grades', 'vague criteria', 'wish for a group agreement', 'meetings spent on the task wording'];
const CORE_STRAUSS = ['negotiating disagreement', 'wish for a group agreement', 'slow to start working together', 'sharing roles and trusting others', 'conflict over tasks', 'weeks agreeing on words', 'better at listening'];

export const CLASSIC = {
  core: 'K',
  categories: [
    cat('K', 'Working out unspoken rules', [], 'What students do when nobody says how things are done here.', ['The students\' main concern is to get through a joint task without knowing whose rules apply. They resolve it by working out the unspoken rules, about words, work and grades.'], 'Almost everything they struggle with is something nobody told them. They are not mainly concerned with interdisciplinarity. They want to know what counts. Core variable?', { codes: CORE_CLASSIC, properties: [P('Openness', 'asked out loud', 'guessed in silence'), P('Timing', 'at the start', 'after the grade')] }),
    cat('tr', 'Translating', ['T1'], 'Making one field\'s words understood in another.', ['Translating is how the rules about words are worked out.'], 'Translating is work, and it is unevenly done. Those with the most unfamiliar field do most of it.', { properties: [P('Effort', 'a quick question', 'weeks of explaining')] }),
    cat('ca', 'Carrying the load', ['T2'], 'Taking on work that others leave.', ['Carrying the load is what happens when the rule about work stays unspoken.'], 'Compared a student who carried the load with one who was carried. Both say that nobody had agreed on anything.', { properties: [P('Share', 'even', 'one does it all')] }),
    cat('gu', 'Guessing what counts', ['T3'], 'Trying to find out how the work will be judged.', ['Guessing what counts goes on until the grade arrives, and sometimes after.'], 'They guess because the people who know do not agree. Compare with translating: here there is no one to ask.', { properties: [P('Certainty', 'knows who grades', 'no idea')] }),
    cat('fl', 'Holding or losing the floor', ['T8'], 'Being heard, or not, because of one\'s field.', ['Who holds the floor decides whose rules win.'], 'Status is an unspoken rule too. This helped me see the core.', { properties: [P('Being heard', 'has the last word', 'stops speaking')], open: true }),
    cat('ti', 'Finding time to meet', ['T7'], 'Getting around timetables, places and rules.', ['With little time to meet, rules are guessed and not talked about.'], 'A condition more than a category of its own? It varies with everything else.', { properties: [P('Overlap', 'same timetable', 'never free together')] }),
    cat('me', 'Doubting that it is meant', ['T5', 'G3'], 'Asking whether the course is serious about joining the fields.', ['Doubt grows where nobody will say what the rules are.'], 'If nobody can say why the course exists, there is no rule to work out. They give up here.', { properties: [P('Belief', 'meant seriously', 'for show')] }),
    cat('st', 'Standing in one\'s own field', ['T6', 'T4.1'], 'Becoming more or less sure of where one belongs.', ['Working out the others\' rules shows the student their own.'], 'The same meeting makes some surer and some less sure. Dimension, not two categories.', { properties: [P('Footing', 'firmer', 'lost')] }),
    cat('us', 'Putting it to use', ['T4.2', 'T4.3', 'G1', 'G2'], 'Using what was worked out, in the project or later.', ['Those who worked out the rules can say what they learned.'], 'Outside partners bring their own clear rules. That may be why these groups do better.', { properties: [P('Use', 'an example for later', 'used by someone now')] }),
  ],
  relations: [['ti', 'is a condition for', 'K'], ['gu', 'is the context of', 'K'], ['tr', 'varies with', 'K'], ['ca', 'is a consequence of', 'K'], ['fl', 'is a contingency of', 'K'], ['st', 'is a consequence of', 'tr'], ['me', 'is a cause of', 'ca'], ['us', 'is a consequence of', 'K']],
  storyline: ['Students who work across fields are mainly concerned with getting through the task without knowing whose rules apply. They resolve this by working out unspoken rules.', 'Working out unspoken rules varies with how much time the group has to meet and with who holds the floor. When it is done out loud, translating becomes a shared job and the student stands firmer in their own field. When it is done in silence, a few carry the load, guess what counts and come to doubt that the course is meant.'],
};

export const STRAUSS = {
  core: 'K',
  categories: [
    cat('K', 'Negotiating a common way of working', [], 'How the group arrives at a way of working that no field brought with it.', ['The central phenomenon: a group without a way of working has to negotiate one while it works.'], 'Everything else is a condition for this, a way of doing it or what comes of it. Try it as the core category.', { codes: CORE_STRAUSS, properties: [P('Openness', 'talked about', 'left unsaid'), P('Duration', 'the first week', 'never settled')] }),
    cat('la', 'Lacking a common language', ['T1'], 'The words do not mean the same in every field.', ['Lacking a common language is the condition students name first.'], 'Condition for negotiating: without a shared word there is nothing to agree on.', { properties: [P('Distance between fields', 'near', 'far')] }),
    cat('as', 'Meeting unclear standards', ['T3'], 'Nobody says how the work will be judged.', ['Unclear standards make the negotiation harder, since nobody knows what the result is for.'], 'A condition the group cannot change. They negotiate around it.', { properties: [P('Clarity', 'one person responsible', 'nobody responsible')] }),
    cat('fr', 'Working in a frame built for one field', ['T5', 'T7', 'G1', 'G3'], 'Timetables, places and courses that were made for single fields.', ['The frame gives the group little time and little reason to negotiate.'], 'Wider condition. It belongs to the university, not to the group.', { properties: [P('Support', 'planned for', 'left to the students')] }),
    cat('di', 'Dividing instead of joining', ['T2'], 'Splitting the task and doing the parts apart.', ['When the negotiation stops, the task is divided.'], 'An action, not a failure: it is a way of getting finished. The uneven work follows from it.', { properties: [P('Balance', 'even', 'uneven')] }),
    cat('po', 'Taking or yielding the lead', ['T8'], 'Letting one field decide, or being the one who decides.', ['Letting one field lead ends the negotiation quickly, at a price.'], 'Another way of avoiding the negotiation. Few students, look for more.', { properties: [P('Who decides', 'by turns', 'always the same field')], open: true }),
    cat('pr', 'Working towards something real', ['T4.3'], 'Letting an outside problem decide what counts.', ['An outside problem gives the negotiation something to refer to.'], 'Here the partner\'s need replaces the negotiation about whose standard to use.', { properties: [P('Consequence', 'an exercise', 'used by someone')] }),
    cat('co', 'Learning to work with others', ['T4.2', 'G2'], 'What the student can do after the project.', ['Those who negotiated say that they learned to cooperate, also when it was hard.'], 'Consequence. Said both by those who succeeded and by those who did not.', { properties: [P('Told as', 'a skill', 'a story')] }),
    cat('se', 'Seeing one\'s own field anew', ['T4.1', 'T6'], 'What the project did to the student\'s place in their field.', ['Seeing one\'s own field anew follows from having had to explain it.'], 'Consequence with two ends. What decides which way it goes?', { properties: [P('Footing', 'firmer', 'lost')] }),
  ],
  relations: [['la', 'is a condition for', 'K'], ['as', 'is a condition for', 'K'], ['fr', 'is a condition for', 'K'], ['di', 'is an action or interaction in', 'K'], ['po', 'is an action or interaction in', 'K'], ['pr', 'is an action or interaction in', 'K'], ['co', 'is a consequence of', 'K'], ['se', 'is a consequence of', 'K']],
  storyline: ['A group from several fields has no way of working to begin with, and must negotiate one while the task is running. It does so without a common language, under standards nobody owns and in a frame built for one field.', 'Some groups talk it through. Others end the negotiation early, by dividing the task or by letting one field lead. An outside problem makes it easier to go on. Those who kept negotiating say that they learned to work with others, and see their own field anew.'],
};

export const TJORA = {
  categories: [
    cat('a', 'Not understanding each other\'s words', ['T1'], 'Translation work: making one\'s own field understood by the others. Nobody asks for it, and it takes time.', ['Concept: translation work. Students do a job that is not in any course description: they translate, for each other and for the examiner.', 'As a concept it says more than "language problems": it is work, somebody does it, and it can be left undone.'], 'Translation work? It has to hold also for students who did not have trouble with words.'),
    cat('b', 'Uneven work in the group', ['T2', 'T8'], 'Silent settlement: who works and who decides is settled without being said.', ['Concept: silent settlement. Who works and who decides is settled without being said.', 'It covers both those who took over and those who withdrew.'], 'The groups about work and status say the same: nobody said it aloud.'),
    cat('c', 'A course nobody owns', ['T3', 'T5', 'T7', 'G1', 'G3'], 'Ownerless frame: a course with rules, but no one who answers for them.', ['Concept: ownerless frame. The course has rules, but no one who answers for them.', 'This explains why students ask for one person and not for better rules.'], 'Ownerless. Tested against the students who were satisfied: they had someone to ask.'),
    cat('d', 'Gains told afterwards', ['T4.1', 'T4.2', 'T4.3', 'T6', 'G2'], 'Late learning: the gain is seen when the project is over.', ['Concept: late learning. The gain is seen when the project is over and the student is back in their own field.', 'It also covers the loss: some see only then that their field has become unclear to them.'], 'The gains are in the past tense, the troubles in the present. That is worth a concept.'),
  ],
  storyline: ['The research question was how students experience working across fields. Four concepts answer it: translation work, silent settlement, ownerless frame and late learning.', 'Together they say that interdisciplinary courses ask for work that is neither named nor owned, and that the student discovers what it was good for only afterwards. The concepts were tested against the code groups below them; late learning fits the students with an outside partner least, since they saw the use at once.'],
};

// Computational grounded theory (Nelson 2020): names for clusters, by the
// topic most of the cluster's answers are about.
export const PATTERN_NAMES = { T1: 'Words that do not travel between fields', T2: 'Carrying the group\'s work', T3: 'Grading that nobody explains', 'T4.1': 'Seeing oneself from outside', 'T4.2': 'Cooperation as a skill for work', 'T4.3': 'A task somebody needs', T5: 'Interdisciplinary on paper', T6: 'Unsure of one\'s own field', T7: 'Not finding time to meet', T8: 'Fields that count more', G1: 'Groups put together by the course', G2: 'Useful later, in general', G3: 'What the programme looks like' };

export const PATTERN_REASON = 'It is clear when I read the answers, but the sample had answers that were about something else.';

// ---- phenomenography ----

const way = (key, name, topics, difference, structural, added, cells, analysis) => ({ key, name, topics, difference, structural, added, cells, analysis });
export const DIMENSIONS = ['What the other fields are', 'What counts as doing well', 'Where the student stands'];
export const WAYS = [
  way('w1', 'A course to get through', ['T3', 'T5', 'T7', 'G3', 'G1'], 'Something the university has arranged, which the student must pass.', 'Requirements, grades and timetables. The other fields are in the background.', '', ['part of the arrangement', 'passing', 'outside, waiting for instructions'], ['These students tell about requirements. Asked about working with other fields, they answer about grades, timetables and who decided it.', 'The other fields are there, but nothing in what they say depends on which fields they are.']),
  way('w2', 'Dividing a task between people', ['T2', 'T8'], 'People from different programmes sharing one task.', 'Who does what. That they come from different fields matters for who is free and who decides.', 'The other students come into view, as people to share work with.', ['other people in the group', 'a fair share of the work', 'one of the group'], ['Here the others come into view as people with whom the work is shared. What is told is who did what.', 'That they study something else explains why they were busy, not what they contributed.']),
  way('w3', 'Translating between fields', ['T1'], 'Understanding each other across different words and ways of working.', 'The words and habits of each field. The task is what they are needed for.', 'The others are seen as having a field, with its own language.', ['other languages', 'being understood', 'speaking for a field'], ['The others have a field, and it shows in their words. The student sees that understanding has to be made.', 'The task is still something that comes after the understanding.']),
  way('w4', 'Using several fields on one problem', ['T4.2', 'T4.3', 'G2'], 'Solving a problem that one field cannot solve alone.', 'The problem. The fields are seen as resources for it.', 'The differences between fields are seen as what makes a better answer possible.', ['resources for the problem', 'an answer somebody can use', 'one who contributes'], ['The problem comes first, and the fields are what one needs for it. Differences are talked of as useful.', "The student's own field is one of the resources, and is not itself in question."]),
  way('w5', 'Seeing one\'s own field in a new way', ['T4.1', 'T6'], 'A change in how the student sees their own field and themselves in it.', 'The student\'s own field, seen from the others.', 'The student\'s own field also becomes one among several, and can be questioned.', ['another place to see from', 'understanding more than before', 'in a field, and beside it'], ["The student's own field has become something to look at. What was taken for granted is now one way of seeing among several.", "This way includes the others: to see one's field from outside, one must have understood another."]),
];

// ---- summative content analysis ----

// forms: what counts as the term besides the word. notAbout, alsoAbout: a use
// that is not about the idea, and the idea said without the term, which the
// blind check is there to find.
const use = (code, cue) => ({ code, cue });
export const TERMS = [
  { word: 'samarbeid', forms: ['samarbeid*'], name: 'Cooperation', notAbout: /medisinstudent/i, alsoAbout: /jobbe i team|fordele roller/i,
    uses: [use('something learned', /viktigste|øvd på|nyttig/i), use('asked for at work', /arbeidsgiver/i), use('missing', /ikke ordentlig|ikkje ordentleg/i), use('slow to begin', /før samarbeid/i), use('something to be taught', /trening i/i), use('being together', /medisinstudent/i)],
    text: ['Cooperation is mostly a good word. It is used for what the student has learned and what employers want, and then it has no object: nobody says what they cooperated on.', 'When the word is about the group itself it turns around. Then it is missing, or came late.'] },
  { word: 'språk', forms: [], name: 'Language', notAbout: null, alsoAbout: /begrep|vokabular/i,
    uses: [use('the largest obstacle', /hinder/i), use('a picture of not understanding', /forskjellige språk/i)],
    text: ['Language is never about Norwegian or English. It stands for not understanding the words of another field.', 'In one use it is an obstacle that could be removed. In the other it is a picture: like speaking two languages.'] },
  { word: 'vurdering', forms: ['vurder*'], name: 'Assessment', notAbout: null, alsoAbout: /karakter/i,
    uses: [use('criteria that say little', /kriteri[ea]/i), use('nobody known to be responsible', /hvem som|kven som|kem som/i), use('one person responsible', /én person|ein person/i), use('the standards of one field', /sensor/i), use('the form of the exam', /mappe|rapport|gruppeeksamen/i), use('own effort', /innsats/i)],
    text: ['Assessment is used neutrally when it names the form of the exam, and as a complaint everywhere else.', 'What students complain about is not strictness. It is that they cannot find out who decides.'] },
];

// ---- abductive analysis ----

export const THEORIES = [
  { name: 'Boundary crossing (Akkerman and Bakker 2011)', predicts: 'Meeting another field makes students see their own field more clearly, and learn from the difference.',
    fits: ['new view of own field', 'aware of own assumptions', 'more confident in own field'], surprised: ['unsure what I am trained as', 'fear of becoming a generalist', 'feeling watered down', 'missing depth in own field'],
    why: 'Meeting other fields made the student less sure of their own, not clearer about it.',
    text: ['The theory expects that a student sees their own field more clearly after meeting another. For these students it became less clear. They had met other fields before they had a firm place in their own.', 'A possible explanation is that boundary crossing needs a side to cross from. Early in the studies there is no such side yet.'] },
  { name: 'Contact hypothesis (Allport 1954)', predicts: 'Cooperation between groups of equal status, towards a common goal and with support from authorities, reduces prejudice.',
    fits: ['negotiating disagreement', 'learning to cooperate', 'better at listening'], surprised: ['some fields count more', 'own field dismissed', 'medical students took charge', 'free riders', 'same two had the last word'],
    why: 'A common goal, and still the fields were ranked or blamed for the work not done.',
    text: ['A common goal was there, and still some fields were ranked below others. The hypothesis also asks for equal status and support from authorities, and both were missing here.', 'The common grade may even have made it worse: it gave students a reason to watch each other\'s effort.'] },
];
export const ABDUCTIVE = [
  tree('m1', 'Meeting without a side to cross from', 'Students who met other fields before they felt at home in their own.', ['This category comes from the answers that surprised the first theory.', 'It proposes that the order matters: first a place in a field, then the meeting.'], '', ['T6', 'G3']),
  tree('m2', 'Common goal, unequal terms', 'The group shares a goal, but not work, status or grade.', ['This category comes from the answers that surprised the second theory.', 'A goal does not help when the terms for reaching it are unequal.'], '', ['T2', 'T8', 'T3']),
  tree('m3', 'Clearer through the others', 'The meeting works as the theories say.', ['Here the theories fit: students see their own field from outside and learn to cooperate.', 'These students more often had a real problem to solve.'], '', ['T4.1', 'T4.2', 'T4.3', 'G2']),
  tree('m4', 'No support for meeting', 'What the university did not do to make the fields meet.', ['Allport asks for support from authorities. Students describe a course without it.', 'Words and timetables were left to the group.'], '', ['T1', 'T5', 'T7', 'G1']),
];
// What would explain the surprises, and which other answers fit or contradict it.
export const EXPLANATIONS = [
  { text: 'If a student needs a place in a field of their own before crossing to others, it would be expected that those who meet other fields first feel less sure of their own.',
    surprised: ['unsure what I am trained as', 'fear of becoming a generalist', 'feeling watered down', 'missing depth in own field'], fits: ['own field first', 'hard to explain to employers', 'superficial knowledge'], contradicted: ['new view of own field', 'more confident in own field'],
    outcome: 'KEPT', why: 'More of the tested answers fit than contradict. The ones that contradict it tell of cooperation that went well, not of a clearer place in their own field.' },
  { text: 'If a common grade makes students watch each other, it would be expected that groups with a common goal still blame each other.',
    surprised: ['free riders', 'some fields count more', 'same two had the last word'], fits: ['same grade for unequal work', 'wish for individual grades'], contradicted: ['learning to cooperate', 'negotiating disagreement'],
    outcome: 'DROPPED', why: 'Several groups with a common grade tell of good cooperation, so the grade alone does not explain it.' },
];
