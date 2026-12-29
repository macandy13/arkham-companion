import { describe, expect, it } from 'vitest';
import { cardSteps } from './map';

describe('cardSteps', () => {
  it.each([
    { columns: 0, rows: 0, cell: { column: 0, row: 0 } },
    { columns: 2, rows: 1, cell: { column: 6, row: 3 } },
    { columns: 1, rows: 0.5, cell: { column: 3, row: 2 } },
    { columns: 0, rows: 2.5, cell: { column: 0, row: 8 } },
  ])('puts $columns card steps across and $rows down at $cell', ({ columns, rows, cell }) => {
    expect(cardSteps(columns, rows)).toEqual(cell);
  });
});
