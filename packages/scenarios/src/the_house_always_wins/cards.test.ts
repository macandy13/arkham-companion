import { describe, expect, it } from 'vitest';
import type { LocationSymbol } from '@arkham/engine';
import { cardIn } from '@arkham/engine/test/utils';
import { HOUSE_ALWAYS_WINS_CODES, theHouseAlwaysWinsCards } from './cards';

describe('The House Always Wins card data', () => {
  it.each<{ code: string; name: string; symbol: LocationSymbol; connectsTo: LocationSymbol[] }>([
    { code: '02070', name: 'La Bella Luna', symbol: 'moon', connectsTo: ['circle'] },
    {
      code: '02071',
      name: 'Clover Club Lounge',
      symbol: 'circle',
      connectsTo: ['moon', 'square', 'triangle'],
    },
    {
      code: '02072',
      name: 'Clover Club Bar',
      symbol: 'square',
      connectsTo: ['triangle', 'circle'],
    },
    {
      code: '02073',
      name: 'Clover Club Cardroom',
      symbol: 'triangle',
      connectsTo: ['circle', 'square', 'diamond'],
    },
    {
      code: '02074',
      name: 'Darkened Hall',
      symbol: 'diamond',
      connectsTo: ['triangle', 't', 'hourglass', 'plus', 'tilde'],
    },
    { code: '02075', name: 'Art Gallery', symbol: 'hourglass', connectsTo: ['diamond'] },
    { code: '02076', name: 'VIP Area', symbol: 'plus', connectsTo: ['diamond'] },
    { code: '02077', name: 'Back Alley', symbol: 'tilde', connectsTo: ['diamond'] },
  ])(
    'gives the $name its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(theHouseAlwaysWinsCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );

  it.each([
    { code: '02075', name: 'Art Gallery' },
    { code: '02076', name: 'VIP Area' },
    { code: '02077', name: 'Back Alley' },
  ])(
    'gives the $name the unrevealed side of a Back Hall Doorway: symbol t, connecting to the Darkened Hall',
    ({ code }) => {
      const card = cardIn(theHouseAlwaysWinsCards, code);

      expect(card).toMatchObject({ unrevealedName: 'Back Hall Doorway', unrevealedSymbol: 't' });
      expect(card.unrevealedConnectsTo ?? card.connectsTo).toEqual(['diamond']);
    },
  );

  it('connects the unrevealed Darkened Hall only to the Cardroom', () => {
    expect(
      cardIn(theHouseAlwaysWinsCards, HOUSE_ALWAYS_WINS_CODES.darkenedHall).unrevealedConnectsTo,
    ).toEqual(['triangle']);
  });

  it('gives the Clover Club Pit Boss 3 fight, 4 health, 3 evade, Hunter and prey on the highest intellect', () => {
    const pitBoss = cardIn(theHouseAlwaysWinsCards, HOUSE_ALWAYS_WINS_CODES.cloverClubPitBoss);

    expect(pitBoss).toMatchObject({ fight: 3, health: { fixed: 4, perInvestigator: 0 }, evade: 3 });
    expect(pitBoss.keywords).toEqual([
      expect.objectContaining({ name: 'prey' }),
      { name: 'hunter' },
    ]);
  });
});
