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

// Returns [{ name, grid, origin, headerRow, columns, rows, dataRows }] for
// every sheet that has data.
export function readSheets(arrayBuffer) {
  const [data, type] = toSheetJsInput(arrayBuffer);
  const workbook = XLSX.read(data, { type });
  return workbook.SheetNames
    .map((name) => {
      const worksheet = workbook.Sheets[name];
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
