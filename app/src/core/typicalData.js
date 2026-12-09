// Design round A3 (9 Dec 2026; Ane: help students choose a procedure
// without advice, and the shape of the data shows what fits). Under each
// procedure on the method page, one line in one form: the material its
// authors' own studies or method texts work from, with the source. A fact
// about the procedure, never about the person's file: no thresholds and no
// judging words (seven method experts, A3 round; wording written by the
// same panel and trimmed to the material). The person's own file is
// described once, above the procedures.
const THEIR_DATA = Object.freeze({
  'abd/timmermans': ['ethnographic fieldnotes and interviews, revisited against existing theory', 'Timmermans and Tavory 2012'],
  'fw/gale': ['semi-structured interview transcripts, also documents, diaries and fieldnotes', 'Gale et al. 2013'],
  'gt/classic': ['field observations and interviews, and any other material: “all is data”', 'Glaser 1978'],
  'gt/computational': ['large digitised text corpora, such as decades of organisational documents', 'Nelson 2020'],
  'gt/constructivist': ['intensive interviews, fieldnotes, and elicited or existing texts', 'Charmaz 2014'],
  'gt/straussian': ['interviews and field observations, with documents alongside', 'Strauss and Corbin 1990'],
  'gt/tjora': ['in-depth interviews, focus groups and observation fieldnotes', 'Tjora 2021'],
  'phen/akerlind': ['semi-structured interview transcripts, each read as a whole account', 'Åkerlind 2005, 2012'],
  'phen/marton': ['individual interviews, also written responses and group interviews', 'Marton 1986; Marton and Booth 1997'],
  'dca/hsiehShannon': ['interviews, focus groups, open-ended survey questions, observations and print media', 'Hsieh and Shannon 2005'],
  'dca/mayringDeductive': ['interview transcripts, documents and open questionnaire answers', 'Mayring 2014'],
  'qca/eloKyngas': ['interviews, observations and documents, spoken, written or electronic', 'Elo and Kyngäs 2008'],
  'qca/graneheim': ['interview transcripts and narratives, also observation notes', 'Graneheim and Lundman 2004'],
  'qca/malterud': ['interviews and focus groups, also observation notes and written texts', 'Malterud 2012'],
  'qca/mayringInductive': ['interview transcripts, documents and open questionnaire answers', 'Mayring 2014'],
  'sum/hsiehShannon': ['articles, web pages and other texts in which words are counted', 'Hsieh and Shannon 2005'],
  'quant/emergent': ['media content, transcripts and open-ended survey responses', 'Neuendorf 2017'],
  'quant/krippendorff': ['texts, images and media messages, from archives to large corpora', 'Krippendorff 2019'],
  'hyb/fereday': ['interview and focus group transcripts, and organisational documents', 'Fereday and Muir-Cochrane 2006'],
  'ta/codebook': ['mostly interview transcripts, also focus groups and diaries', 'King 2012'],
  'ta/reflexive': ['interviews, focus groups and qualitative surveys with written answers', 'Braun and Clarke 2021; Braun et al. 2021'],
  'ta/reliability': ['interview transcripts, observations, documents and other recorded material', 'Boyatzis 1998'],
});

// The line for one procedure, or '' when it has none (own tools).
// shownName: the words already on the procedure's card; a source they
// already name is not repeated.
export const theirData = (methodId, kindId, shownName = '') => {
  const line = THEIR_DATA[`${methodId}/${kindId}`];
  if (!line) return '';
  const [material, source] = line;
  return `Written for: ${material}${shownName.includes(source) ? '' : ` (${source})`}.`;
};

export const KINDS_WITH_DATA = Object.keys(THEIR_DATA);
