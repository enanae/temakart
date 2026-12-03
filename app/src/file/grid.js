// Turns a sheet's raw grid (an array of rows, each an array of cells) into
// named columns and row objects. Real spreadsheets often have a title or
// notes above the column names, so the column-name row is found, not assumed.

const SCAN_ROWS = 20;

const cellText = (value) => String(value ?? '').trim();
const filledCount = (row) => row.filter((cell) => cellText(cell) !== '').length;
const isEmptyRow = (row) => filledCount(row) === 0;

// Spreadsheet letters for a column index: 0 -> A, 25 -> Z, 26 -> AA.
export function columnLetter(index) {
  let letters = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  }
  return letters;
}

// The first row that is filled across at least half of the sheet's width
// (and at least two cells). Titles and notes above it fill only one cell.
export function guessHeaderRow(grid) {
  const top = grid.slice(0, SCAN_ROWS);
  const widest = Math.max(0, ...top.map(filledCount));
  const needed = Math.max(2, Math.ceil(widest / 2));
  const found = top.findIndex((row) => filledCount(row) >= needed);
  return found === -1 ? 0 : found;
}

// Unnamed columns get their letter; repeated names get a number.
function columnNames(headerCells, width) {
  const seen = new Map();
  return Array.from({ length: width }, (_, i) => {
    const name = cellText(headerCells[i]) || `Column ${columnLetter(i)}`;
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return count === 1 ? name : `${name} (${count})`;
  });
}

// headerRow: 0-based index of the row that holds the column names.
// dataRows counts every row below it, empty or not, so the screen can say
// how many were left out.
export function sheetFromGrid(name, grid, headerRow = guessHeaderRow(grid)) {
  const width = Math.max(0, ...grid.map((row) => row.length));
  const columns = columnNames(grid[headerRow] ?? [], width);
  const below = grid.slice(headerRow + 1);
  const rows = below
    .filter((row) => !isEmptyRow(row))
    .map((row) => Object.fromEntries(columns.map((column, i) => [column, row[i] ?? ''])));
  return { name, grid, headerRow, columns, rows, dataRows: below.length };
}
