import { describe, expect, it } from 'vitest';
import { cardIn } from '@arkham/engine/test/utils';
import { returnToTheCityOfArchivesCards } from './cards';

describe('Return to The City of Archives card data', () => {
  it.each([
    {
      code: '53055',
      name: 'Halls of Pnakotus (Southern Corridors)',
      symbol: 'plus',
      connectsTo: ['square', 'diamond', 'heart', 'hourglass'],
    },
    { code: '53056', name: 'Cyclopean Vaults', symbol: 'hourglass', connectsTo: ['plus', 'heart'] },
    {
      code: '53057',
      name: 'Alien Conservatory',
      symbol: 'heart',
      connectsTo: ['plus', 'hourglass'],
    },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(returnToTheCityOfArchivesCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );

  it.each([
    { code: '04249', name: 'Halls of Pnakotus (Eastern Corridors)' },
    { code: '04250', name: 'Halls of Pnakotus (Western Corridors)' },
  ])(
    'connects $name ($code) back to the Southern Corridors’ plus, the “and vice versa” of their text',
    ({ code }) => {
      expect(cardIn(returnToTheCityOfArchivesCards, code).connectsTo).toContain('plus');
    },
  );
});
