import { describe, expect, it } from 'vitest';
import { cardIn } from '@arkham/engine/test/utils';
import { returnToHeartOfTheEldersPartTwoCards } from './cards';

describe('Return to Heart of the Elders, Part 2 card data', () => {
  it.each([
    {
      code: '53049',
      name: "Ruins of K'n-yan",
      symbol: 'triangle',
      connectsTo: ['double_slash', 'circle', 'square'],
    },
    {
      code: '53050',
      name: 'Subterranean Swamp',
      symbol: 'diamond',
      connectsTo: ['double_slash', 'circle', 'moon'],
    },
    {
      code: '53051',
      name: 'Chthonian Depths',
      symbol: 'square',
      connectsTo: ['heart', 'triangle', 'circle'],
    },
    {
      code: '53052',
      name: 'Treacherous Descent',
      symbol: 'moon',
      connectsTo: ['heart', 'diamond', 'circle'],
    },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(returnToHeartOfTheEldersPartTwoCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );
});
