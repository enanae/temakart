// Reads a spreadsheet (xlsx, xls, ods or csv) in the browser. The bytes are
// parsed in memory by SheetJS; nothing is uploaded.
import * as XLSX from 'xlsx';
import { sheetFromGrid } from './grid.js';

const ZIP = [0x50, 0x4b]; // xlsx and ods
const OLE = [0xd0, 0xcf, 0x11, 0xe0]; // old xls
const startsWith = (bytes, magic) => magic.every((b, i) => bytes[i] === b);

// SheetJS reads a text file without a byte-order mark as Latin-1, which
// garbles æ, ø and å. Text that is valid UTF-8 is decoded first instead.
export function toSheetJsInput(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  if (startsWith(bytes, ZIP) || startsWith(bytes, OLE)) return [arrayBuffer, 'array'];
  try {
    return [new TextDecoder('utf-8', { fatal: true }).decode(bytes), 'string'];
  } catch {
    return [arrayBuffer, 'array']; // not UTF-8: let SheetJS guess, as before
  }
}

// Where a sheet's used area starts, so cell names (D15) match Excel even
// when the sheet does not start at A1.
function originOf(worksheet) {
  if (!worksheet['!ref']) return { row: 0, col: 0 };
  const { s } = XLSX.utils.decode_range(worksheet['!ref']);
  return { row: s.r, col: s.c };
}

// Dates are kept as numbers in xlsx files (46267.39 is 2026-09-02 09:22),
// so a date cell is written as the date it shows (epic "Read a survey
// export as it is", gap 5). The date stays as typed, with no time zone.
const EXCEL_DAY_ZERO = Date.UTC(1899, 11, 30);
const DAY_MS = 86400000;
const pad = (n) => String(n).padStart(2, '0');
// A number format that shows a date or time (d, m, y, h, s outside quotes
// and brackets), not General or a plain number.
export const isDateFormat = (format) => /[dmyhs]/i.test(String(format).replace(/"[^"]*"|\[[^\]]*\]|general/gi, ''));
export function excelDate(serial) {
  const at = new Date(EXCEL_DAY_ZERO + Math.round(serial * DAY_MS / 60000) * 60000);
  const day = `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}`;
  return Number.isInteger(serial) ? day : `${day} ${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}`;
}
function datesAsText(worksheet) {
  for (const [address, cell] of Object.entries(worksheet)) {
    if (address[0] === '!' || cell?.t !== 'n' || !cell.z || !isDateFormat(cell.z)) continue;
    const shown = excelDate(cell.v);
    Object.assign(cell, { t: 's', v: shown, w: shown });
  }
}

// Returns [{ name, grid, origin, headerRow, columns, rows, dataRows }] for
// every sheet that has data.
export function readSheets(arrayBuffer) {
  const [data, type] = toSheetJsInput(arrayBuffer);
  const workbook = XLSX.read(data, { type, cellNF: true });
  return workbook.SheetNames
    .map((name) => {
      const worksheet = workbook.Sheets[name];
      datesAsText(worksheet);
      const grid = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '', blankrows: true });
      return { ...sheetFromGrid(name, grid), origin: originOf(worksheet) };
    })
    .filter((sheet) => sheet.rows.length > 0);
}

// Epic F: writes sheets ([{ name, rows }], rows as arrays of cells) as an
// xlsx file, in this browser. Returns the bytes.
export function writeSheets(sheets) {
  const workbook = XLSX.utils.book_new();
  for (const { name, rows } of sheets) {
    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const widths = rows[0]?.map((_, col) => Math.min(80, Math.max(12, ...rows.map((r) => String(r[col] ?? '').length))));
    if (widths) worksheet['!cols'] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(workbook, worksheet, name);
  }
  return new Uint8Array(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }));
}
