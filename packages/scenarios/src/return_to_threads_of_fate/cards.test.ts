import { describe, expect, it } from 'vitest';
import { cardIn } from '@arkham/engine/test/utils';
import { returnToThreadsOfFateCards } from './cards';

describe('Return to Threads of Fate card data', () => {
  it.each([
    {
      code: '53029b',
      name: 'The Hastings Estate',
      symbol: 'square',
      connectsTo: ['diamond', 'circle'],
    },
    { code: '53034b', name: 'Loading Docks', symbol: 'tilde', connectsTo: ['circle'] },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(returnToThreadsOfFateCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );
});
