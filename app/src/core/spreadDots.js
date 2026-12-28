// Moves dots that lie on top of each other just far enough apart to be seen
// and pressed one by one (overlap removal: Dwyer, Marriott and Stuckey 2005).
// Before 28 Dec 2026 several answers could look like one dot: 8 of 8
// simulated users met dots they could not reach.
const ROUNDS = 80;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // spreads identical places evenly

// The dots by the square of the grid they lie in. Squares are one gap wide,
// so a dot can only touch dots in its own square and the eight around it.
function gridOf(positions, gap) {
  const grid = new Map();
  for (let i = 0; i < positions.length / 2; i++) {
    const key = squareKey(squareOf(positions[2 * i], gap), squareOf(positions[2 * i + 1], gap));
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(i);
  }
  return grid;
}

const squareOf = (place, gap) => Math.floor(place / gap);
const squareKey = (column, row) => column * 100003 + row;

function* touching(positions, gap) {
  const grid = gridOf(positions, gap);
  for (let i = 0; i < positions.length / 2; i++) {
    const column = squareOf(positions[2 * i], gap);
    const row = squareOf(positions[2 * i + 1], gap);
    for (let c = column - 1; c <= column + 1; c++) {
      for (let r = row - 1; r <= row + 1; r++) {
        for (const j of grid.get(squareKey(c, r)) ?? []) if (j > i) yield [i, j];
      }
    }
  }
}

// Both dots move half of what is missing between them. True if they moved.
function moveApart(positions, i, j, gap) {
  let dx = positions[2 * j] - positions[2 * i];
  let dy = positions[2 * j + 1] - positions[2 * i + 1];
  let between = Math.hypot(dx, dy);
  if (between >= gap) return false;
  if (between < gap * 1e-3) {
    [dx, dy, between] = [Math.cos(j * GOLDEN_ANGLE), Math.sin(j * GOLDEN_ANGLE), 1];
    positions[2 * i] -= (dx * gap) / 2; positions[2 * i + 1] -= (dy * gap) / 2;
    positions[2 * j] += (dx * gap) / 2; positions[2 * j + 1] += (dy * gap) / 2;
    return true;
  }
  const move = (gap - between) / 2 / between;
  positions[2 * i] -= dx * move; positions[2 * i + 1] -= dy * move;
  positions[2 * j] += dx * move; positions[2 * j + 1] += dy * move;
  return true;
}

// positions: [x0, y0, x1, y1, ...]; gap: the least distance wanted between
// two dots. Changes positions in place and returns them. In a very full map
// some dots may still touch.
export function spreadDots(positions, gap) {
  for (let round = 0; round < ROUNDS; round++) {
    let moved = false;
    for (const [i, j] of touching(positions, gap)) moved = moveApart(positions, i, j, gap) || moved;
    if (!moved) break;
  }
  return positions;
}
