import { describe, expect, it } from 'vitest';
import { cardIn } from '@arkham/engine/test/utils';
import { untamedWildsCards } from './cards';

describe('The Untamed Wilds card data', () => {
  it.each([
    {
      code: '04050',
      name: 'Expedition Camp',
      symbol: 'circle',
      connectsTo: ['square', 'diamond', 'moon'],
    },
    {
      code: '04069',
      name: 'Path of Thorns',
      symbol: 'square',
      connectsTo: ['circle', 'diamond', 'triangle', 'tilde'],
    },
    {
      code: '04070',
      name: 'River Canyon',
      symbol: 'diamond',
      connectsTo: ['circle', 'moon', 'heart', 'triangle', 'square'],
    },
    {
      code: '04071',
      name: 'Rope Bridge',
      symbol: 'moon',
      connectsTo: ['circle', 'diamond', 'heart', 't'],
    },
    {
      code: '04072',
      name: "Serpent's Haven",
      symbol: 'triangle',
      connectsTo: ['tilde', 'square', 'diamond', 'hourglass'],
    },
    {
      code: '04073',
      name: 'Circuitous Trail',
      symbol: 'heart',
      connectsTo: ['hourglass', 'diamond', 'moon', 't'],
    },
    {
      code: '04074',
      name: 'Temple of the Fang',
      symbol: 'tilde',
      connectsTo: ['square', 'triangle', 'double_slash'],
    },
    {
      code: '04075',
      name: 'Overgrown Ruins',
      symbol: 't',
      connectsTo: ['moon', 'heart', 'double_slash'],
    },
    {
      code: '04053',
      name: 'Ruins of Eztli',
      symbol: 'hourglass',
      connectsTo: ['triangle', 'heart'],
    },
  ])(
    'gives the $name its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(untamedWildsCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );

  it('gives the single-sided Ruins of Eztli no back picture', () => {
    expect(cardIn(untamedWildsCards, '04053').backImageSrc).toBeUndefined();
  });
});
