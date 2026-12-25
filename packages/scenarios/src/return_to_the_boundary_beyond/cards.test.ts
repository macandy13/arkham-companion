import { describe, expect, it } from 'vitest';
import { cardIn } from '@arkham/engine/test/utils';
import { returnToTheBoundaryBeyondCards } from './cards';

describe('Return to The Boundary Beyond card data', () => {
  it.each([
    { code: '53039', name: 'Temple Ruins', symbol: 'circle', connectsTo: ['diamond', 'star'] },
    { code: '53040', name: 'Metropolitan Cathedral', symbol: 'square', connectsTo: ['diamond'] },
    { code: '53041', name: 'Chapultepec Park', symbol: 'triangle', connectsTo: ['star'] },
    {
      code: '53042',
      name: 'Zócalo',
      symbol: 'diamond',
      connectsTo: ['heart', 'square', 'star', 'circle'],
    },
    { code: '53043', name: 'Xochimilco', symbol: 'heart', connectsTo: ['diamond', 'star'] },
    {
      code: '53044',
      name: 'Coyoacán',
      symbol: 'star',
      connectsTo: ['diamond', 'triangle', 'circle', 'heart'],
    },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(returnToTheBoundaryBeyondCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );
});
