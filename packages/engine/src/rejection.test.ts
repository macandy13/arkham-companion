import { describe, expect, it } from 'vitest';
import { CommandRejected, requirePositiveAmount, requireTokenDelta } from './rejection';

function rejectionOf(check: () => void): unknown {
  try {
    check();
  } catch (error) {
    if (error instanceof CommandRejected) return error.rejection;
    throw error;
  }
  return undefined;
}

describe('requirePositiveAmount', () => {
  it.each([1, 3])('accepts %d', (amount) => {
    expect(rejectionOf(() => requirePositiveAmount(amount))).toBeUndefined();
  });

  it.each([0, -1, 1.5])('rejects %d as an invalid token delta', (amount) => {
    expect(rejectionOf(() => requirePositiveAmount(amount))).toEqual({
      code: 'invalidTokenDelta',
      delta: amount,
    });
  });
});

describe('requireTokenDelta', () => {
  it.each([1, -2])('accepts %d', (delta) => {
    expect(rejectionOf(() => requireTokenDelta(delta))).toBeUndefined();
  });

  it.each([0, 0.5])('rejects %d as an invalid token delta', (delta) => {
    expect(rejectionOf(() => requireTokenDelta(delta))).toEqual({
      code: 'invalidTokenDelta',
      delta,
    });
  });
});
