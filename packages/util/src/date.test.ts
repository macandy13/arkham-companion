import { describe, expect, it } from 'vitest';
import { localIsoDateTime } from './index';

describe('localIsoDateTime', () => {
  // Built from local components, so each case reads the same in any time zone the tests run in.
  it.each([
    { date: new Date(2026, 11, 26, 11, 31), expected: '2026-12-26 11:31' },
    { date: new Date(2027, 0, 5, 9, 4), expected: '2027-01-05 09:04' },
    { date: new Date(2026, 6, 1, 0, 0), expected: '2026-07-01 00:00' },
    { date: new Date(2026, 9, 31, 23, 59), expected: '2026-10-31 23:59' },
  ])('writes $date as $expected', ({ date, expected }) => {
    expect(localIsoDateTime(date)).toBe(expected);
  });
});
