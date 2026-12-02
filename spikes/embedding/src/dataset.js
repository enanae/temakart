// Reads the interview spreadsheet in the browser. The file never leaves the
// page: SheetJS parses the bytes in memory.
import * as XLSX from 'xlsx';

const ANSWER_SHEET = 'Svar';
const COLUMNS = { answerId: 'SvarID', interviewId: 'IntervjuID', text: 'Svar' };

export function readAnswers(arrayBuffer) {
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  const sheet = workbook.Sheets[ANSWER_SHEET];
  if (!sheet) throw new Error(`The file has no sheet called "${ANSWER_SHEET}"`);
  return XLSX.utils
    .sheet_to_json(sheet, { defval: '' })
    .map((row) => ({
      answerId: String(row[COLUMNS.answerId]),
      interviewId: String(row[COLUMNS.interviewId]),
      text: String(row[COLUMNS.text] ?? '').trim(),
    }))
    .filter((a) => a.text.length > 0);
}
