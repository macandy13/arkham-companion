import { describe, expect, it } from 'vitest';
import { cardIn } from '@arkham/engine/test/utils';
import { extracurricularActivityCards } from './cards';

describe('Extracurricular Activity card data', () => {
  it.each([
    {
      code: '02048',
      name: 'Miskatonic Quad',
      symbol: 'plus',
      connectsTo: ['triangle', 'hourglass', 'square', 'diamond', 'circle'],
    },
    {
      code: '02049',
      name: 'Humanities Building',
      symbol: 'square',
      connectsTo: ['plus', 'triangle'],
    },
    { code: '02050', name: 'Orne Library', symbol: 'triangle', connectsTo: ['plus', 'square'] },
    {
      code: '02051',
      name: 'Student Union',
      symbol: 'diamond',
      connectsTo: ['plus', 'double_slash'],
    },
    { code: '02052', name: 'Dormitories', symbol: 'double_slash', connectsTo: ['diamond'] },
    { code: '02053', name: 'Administration Building', symbol: 'circle', connectsTo: ['plus', 't'] },
    {
      code: '02054',
      name: 'Faculty Offices (The Night is Still Young)',
      symbol: 't',
      connectsTo: ['circle'],
    },
    {
      code: '02055',
      name: 'Faculty Offices (The Hour is Late)',
      symbol: 't',
      connectsTo: ['circle'],
    },
    { code: '02056', name: 'Science Building', symbol: 'hourglass', connectsTo: ['plus', 'tilde'] },
    { code: '02057', name: 'Alchemy Labs', symbol: 'tilde', connectsTo: ['hourglass'] },
  ])(
    'gives the $name its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(extracurricularActivityCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );
});
