import { describe, expect, it } from 'vitest';
import { blankInvestigator } from './blank_cards';
import { heldTokens, withTokenDelta } from './tokens';

describe('heldTokens', () => {
  const investigator = blankInvestigator('alice', { tokens: { clue: 2, resource: 5 } });

  it.each([
    ['clue', 2],
    ['resource', 5],
    ['horror', 0],
  ] as const)('counts %s as %i', (token, count) => {
    expect(heldTokens(investigator, token)).toBe(count);
  });
});

describe('withTokenDelta', () => {
  const investigator = blankInvestigator('alice', { tokens: { damage: 3, resource: 5 } });

  it.each([
    ['adds to a kind held', 'damage', 2, { damage: 5, resource: 5 }],
    ['adds a kind not held yet', 'clue', 1, { damage: 3, resource: 5, clue: 1 }],
    ['leaves out a kind that drops to 0', 'damage', -3, { resource: 5 }],
    ['does not clamp below 0', 'resource', -7, { damage: 3, resource: -2 }],
  ] as const)('%s', (_, token, delta, tokens) => {
    expect(withTokenDelta(investigator, token, delta).tokens).toEqual(tokens);
  });

  it('leaves the holder it was given alone', () => {
    withTokenDelta(investigator, 'damage', 2);

    expect(investigator.tokens).toEqual({ damage: 3, resource: 5 });
  });
});
