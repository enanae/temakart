// Reads a spreadsheet (xlsx, xls, ods or csv) in the browser. The bytes are
// parsed in memory by SheetJS; nothing is uploaded.
import * as XLSX from 'xlsx';
import { sheetFromGrid } from './grid.js';

// Returns [{ name, grid, headerRow, columns, rows, dataRows }] for every
// sheet that has data.
export function readSheets(arrayBuffer) {
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  return workbook.SheetNames
    .map((name) => sheetFromGrid(name, XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1, defval: '', blankrows: true })))
    .filter((sheet) => sheet.rows.length > 0);
}
