// Reads a spreadsheet (xlsx, xls, ods or csv) in the browser. The bytes are
// parsed in memory by SheetJS; nothing is uploaded.
import * as XLSX from 'xlsx';

// Returns [{ name, columns, rows }] for every sheet that has data.
export function readSheets(arrayBuffer) {
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });
  return workbook.SheetNames
    .map((name) => {
      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[name], { defval: '' });
      const columns = rows.length ? Object.keys(rows[0]) : [];
      return { name, columns, rows };
    })
    .filter((sheet) => sheet.rows.length > 0);
}
