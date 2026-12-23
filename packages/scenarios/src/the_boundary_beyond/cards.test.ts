import { describe, expect, it } from 'vitest';
import { cardIn } from '@arkham/engine/test/utils';
import { boundaryBeyondCards } from './cards';

describe('The Boundary Beyond card data', () => {
  it.each([
    { code: '04168', name: 'Temple Ruins', symbol: 'circle', connectsTo: ['diamond', 'star'] },
    { code: '04169', name: 'Metropolitan Cathedral', symbol: 'square', connectsTo: ['diamond'] },
    { code: '04170', name: 'Chapultepec Park', symbol: 'triangle', connectsTo: ['star'] },
    {
      code: '04171',
      name: 'Zócalo',
      symbol: 'diamond',
      connectsTo: ['heart', 'square', 'star', 'circle'],
    },
    { code: '04172', name: 'Xochimilco', symbol: 'heart', connectsTo: ['diamond', 'star'] },
    {
      code: '04173',
      name: 'Coyoacán',
      symbol: 'star',
      connectsTo: ['diamond', 'triangle', 'circle', 'heart'],
    },
    { code: '04174', name: 'Templo Mayor', symbol: 'circle', connectsTo: ['square', 'triangle'] },
    { code: '04175', name: 'Templo Mayor', symbol: 'circle', connectsTo: ['square', 'triangle'] },
    {
      code: '04176',
      name: 'Temples of Tenochtitlán',
      symbol: 'square',
      connectsTo: ['diamond', 'circle'],
    },
    {
      code: '04177',
      name: 'Temples of Tenochtitlán',
      symbol: 'square',
      connectsTo: ['diamond', 'circle'],
    },
    { code: '04178', name: 'Chapultepec Hill', symbol: 'triangle', connectsTo: ['star', 'circle'] },
    { code: '04179', name: 'Chapultepec Hill', symbol: 'triangle', connectsTo: ['star', 'circle'] },
    {
      code: '04180',
      name: 'Canals of Tenochtitlán',
      symbol: 'diamond',
      connectsTo: ['heart', 'square'],
    },
    {
      code: '04181',
      name: 'Canals of Tenochtitlán',
      symbol: 'diamond',
      connectsTo: ['heart', 'square'],
    },
    { code: '04182', name: 'Lake Xochimilco', symbol: 'heart', connectsTo: ['diamond', 'star'] },
    { code: '04183', name: 'Lake Xochimilco', symbol: 'heart', connectsTo: ['diamond', 'star'] },
    { code: '04184', name: 'Sacred Woods', symbol: 'star', connectsTo: ['heart', 'triangle'] },
    { code: '04185', name: 'Sacred Woods', symbol: 'star', connectsTo: ['heart', 'triangle'] },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(boundaryBeyondCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );
});
