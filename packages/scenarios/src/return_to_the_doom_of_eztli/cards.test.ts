import { describe, expect, it } from 'vitest';
import { cardIn } from '@arkham/engine/test/utils';
import { returnToTheDoomOfEztliCards } from './cards';

describe('Return to The Doom of Eztli card data', () => {
  it.each([
    {
      code: '53019',
      name: 'Entryway',
      symbol: 'circle',
      connectsTo: ['square', 'diamond', 'star'],
    },
    {
      code: '53020',
      name: 'Sealed Passage',
      symbol: 'diamond',
      connectsTo: ['circle', 'square', 'star'],
    },
    {
      code: '53021',
      name: 'Mosaic Chamber',
      symbol: 'heart',
      connectsTo: ['square', 'plus', 't', 'triangle'],
    },
    {
      code: '53022',
      name: 'Tomb of the Ancients',
      symbol: 'triangle',
      connectsTo: ['heart', 'plus', 't', 'hourglass'],
    },
    {
      code: '53023',
      name: 'Throne Room',
      symbol: 'plus',
      connectsTo: ['star', 'heart', 't', 'triangle'],
    },
    {
      code: '53024',
      name: 'Snake Pit',
      symbol: 't',
      connectsTo: ['heart', 'plus', 'triangle', 'hourglass'],
    },
    {
      code: '53025',
      name: 'Ancient Hall',
      symbol: 'square',
      connectsTo: ['circle', 'diamond', 'heart'],
    },
    {
      code: '53026',
      name: 'Grand Chamber',
      symbol: 'star',
      connectsTo: ['circle', 'diamond', 'plus'],
    },
    {
      code: '53027',
      name: 'Chamber of Time',
      symbol: 'hourglass',
      connectsTo: ['double_slash', 'triangle', 't'],
    },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(returnToTheDoomOfEztliCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );

  it('spends act 2’s clues (Magic and Science, 04058) only at the new Chamber of Time (53027)', () => {
    expect(cardIn(returnToTheDoomOfEztliCards, '04058').advance).toMatchObject({
      kind: 'spendClues',
      location: '53027',
    });
  });
});
