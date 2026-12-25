import { describe, expect, it } from 'vitest';
import { cardIn } from '@arkham/engine/test/utils';
import { returnToHeartOfTheEldersPartOneCards } from './cards';

describe('Return to Heart of the Elders, Part 1 card data', () => {
  it('spends 2 clues per investigator to advance the new act 1, A Familiar Pattern (53046)', () => {
    expect(cardIn(returnToHeartOfTheEldersPartOneCards, '53046').advance).toMatchObject({
      kind: 'spendClues',
      clues: { fixed: 0, perInvestigator: 2 },
    });
  });
});
