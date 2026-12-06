// Design round 16: transcripts chosen in the file picker (several .txt or
// .docx files, or a REFI-QDA project) become one spreadsheet in memory, so
// they go on exactly as a spreadsheet does: the column check, de-
// identification as step 1, and "Remember on this computer". A spreadsheet
// chosen with the transcripts gives their variables: one row per file, the
// file name (without its extension) in the first column.
import { docxText } from './docx.js';
import { qdpxTranscripts } from './qdpx.js';
import { readSheets, writeSheets } from './workbook.js';
import { transcriptRows } from '../core/transcripts.js';

const kindOf = (name) => name.toLocaleLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? '';
const TRANSCRIPT = new Set(['txt', 'docx', 'qdpx']);

export const isTranscript = (name) => TRANSCRIPT.has(kindOf(name));

function variablesFrom(arrayBuffer) {
  const [sheet] = readSheets(arrayBuffer);
  if (!sheet) return {};
  const [key, ...others] = sheet.columns;
  return Object.fromEntries(sheet.rows.map((row) => [String(row[key]).trim().replace(/\.[^.]+$/, '').toLocaleLowerCase(),
    Object.fromEntries(others.map((c) => [c, String(row[c] ?? '').trim()]))]));
}

async function textOf(name, bytes) {
  try {
    if (kindOf(name) === 'docx') return await docxText(bytes);
    return new TextDecoder('utf-8').decode(bytes);
  } catch (error) {
    throw new Error(`“${name}” could not be read: ${error.message}`);
  }
}

// files: [{ name, bytes: ArrayBuffer }]. Returns { bytes, name, summary,
// codes }: an xlsx file of the answers, a name for it, what was found, and
// the codes a REFI-QDA project had put on them ({ codings: [{ row, code,
// from, to }], definitions, tree }, rows counted from 0 after the header).
export async function transcriptsAsSheet(files) {
  const transcripts = [];
  let variables = {};
  let definitions = {};
  const tree = [];
  for (const { name, bytes } of files) {
    if (kindOf(name) === 'qdpx') {
      let project;
      try { project = await qdpxTranscripts(bytes); } catch (error) { throw new Error(`“${name}” could not be read: ${error.message}`); }
      transcripts.push(...project.files);
      variables = { ...variables, ...project.variables };
      definitions = { ...definitions, ...project.definitions };
      tree.push(...project.tree);
    } else if (isTranscript(name)) {
      transcripts.push({ name, text: await textOf(name, bytes) });
    } else {
      variables = { ...variables, ...variablesFrom(bytes) };
    }
  }
  if (!transcripts.length) throw new Error('no transcripts were chosen');
  const { rows, codings, summary } = transcriptRows(transcripts, variables);
  if (!summary.answers) throw new Error('no answers were found in the transcripts');
  // Not the file names: they often hold the person's name.
  const name = `${summary.interviews} interview ${summary.interviews === 1 ? 'transcript' : 'transcripts'}.xlsx`;
  const codes = codings.length ? { codings, definitions, tree } : null;
  return { bytes: writeSheets([{ name: 'Answers', rows }]).buffer, name, summary, codes };
}
