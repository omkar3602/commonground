// Turns a position into a cell about 500 m across. This runs on the phone and only the cell is sent.
// Must match server/app/grid.py.
const CELL_DEG = 0.005;

export function toCell(lat: number, lng: number) {
  const row = Math.min(Math.floor(lat / CELL_DEG), 17999);
  const width = CELL_DEG / Math.max(Math.cos(((row + 0.5) * CELL_DEG * Math.PI) / 180), 0.01);
  return { cell_row: row, cell_col: Math.floor(lng / width) };
}
