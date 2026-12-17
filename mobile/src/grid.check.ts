// Checks that the phone and the server agree on cells. Cases come from server/app/grid.py.
// @ts-nocheck
import { readFileSync } from 'node:fs';
import { toCell } from './grid.ts';

const cases = JSON.parse(readFileSync(new URL('./grid.cases.json', import.meta.url), 'utf8'));
for (const [lat, lng, row, col] of cases) {
  const c = toCell(lat, lng);
  if (c.cell_row !== row || c.cell_col !== col) throw new Error(`mismatch at ${lat}, ${lng}`);
}
console.log(`grid ok: ${cases.length} points`);
