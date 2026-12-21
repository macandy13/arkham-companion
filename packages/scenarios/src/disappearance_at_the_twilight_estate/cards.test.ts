import { describe, expect, it } from 'vitest';
import {
  encounterSetCode,
  perInvestigator,
  type CardStats,
  type LocationSymbol,
} from '@arkham/engine';
import { cardIn } from '@arkham/engine/test/utils';
import { twilightEstateCardDefs, twilightEstateCards } from './cards';

/** The card with `code` in the prologue's card data. */
const cardOf = (code: string): CardStats => cardIn(twilightEstateCards, code);

describe('Disappearance at the Twilight Estate card data', () => {
  it.each([
    { code: '05078', name: 'Entry Hall', symbol: 'square', shroud: 3, clues: 0, connectsTo: ['t'] },
    {
      code: '05079',
      name: 'Victorian Halls',
      symbol: 't',
      shroud: 4,
      clues: 0,
      connectsTo: ['square', 'star', 'triangle', 'heart'],
    },
    {
      code: '05080',
      name: 'Trophy Room',
      symbol: 'triangle',
      shroud: 2,
      clues: 1,
      connectsTo: ['t', 'diamond'],
    },
    {
      code: '05081',
      name: 'Billiards Room',
      symbol: 'diamond',
      shroud: 3,
      clues: 1,
      connectsTo: ['triangle'],
    },
    {
      code: '05082',
      name: 'Master Bedroom',
      symbol: 'heart',
      shroud: 3,
      clues: 1,
      connectsTo: ['t', 'moon'],
    },
    { code: '05083', name: 'Balcony', symbol: 'moon', shroud: 1, clues: 1, connectsTo: ['heart'] },
    { code: '05084', name: 'Office', symbol: 'star', shroud: 4, clues: 2, connectsTo: ['t'] },
  ])(
    'gives the Spectral $name its symbol $symbol, shroud $shroud, $clues clues per investigator and connections to $connectsTo',
    ({ code, symbol, shroud, clues, connectsTo }) => {
      const card = cardOf(code);

      expect(card.symbol).toBe(symbol);
      expect(card.shroud).toBe(shroud);
      expect(card.clues).toEqual(perInvestigator(clues));
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );

  it('connects each room to a room that connects back to it', () => {
    const locations = twilightEstateCardDefs.filter((card) => card.typeCode === 'location');
    const symbolsConnectingTo = (symbol: LocationSymbol | undefined) =>
      locations
        .filter((card) => symbol !== undefined && card.connectsTo?.includes(symbol))
        .map((card) => card.symbol);

    const oneWay = locations.flatMap((card) =>
      (card.connectsTo ?? [])
        .filter((target) => !symbolsConnectingTo(card.symbol).includes(target))
        .map((target) => `${card.name} → ${target}`),
    );

    expect(oneWay).toEqual([]);
  });

  it('keeps the investigators out of the Entry Hall while it is unrevealed, and lets them resign there', () => {
    const entryHall = cardOf('05078');

    expect(entryHall.restrictions).toEqual([{ cannot: 'moveInto', of: 'self', unrevealed: true }]);
    expect(entryHall.actions).toHaveLength(1);
  });

  it.each([
    { set: 'the_watcher', copies: 3, cards: 'The Spectral Watcher, 2 Watcher’s Grasp' },
    { set: 'spectral_predators', copies: 5, cards: 'Nether Mist, 2 Shadow Hound, 2 Whispers' },
    { set: 'trapped_spirits', copies: 4, cards: '2 Wraith, 2 Trapped Spirits' },
    { set: 'realm_of_death', copies: 4, cards: '2 Realm of Torment, 2 Shapes in the Mist' },
    { set: 'inexorable_fate', copies: 6, cards: '3 Terror in the Night, 3 Fate of All Fools' },
    { set: 'chilling_cold', copies: 4, cards: '2 Crypt Chill, 2 Obscuring Fog' },
  ])('has $copies enemy and treachery copies in set $set: $cards', ({ set, copies }) => {
    const encounterCards = twilightEstateCardDefs.filter(
      (card) =>
        card.encounterCode === encounterSetCode(set) &&
        (card.typeCode === 'enemy' || card.typeCode === 'treachery'),
    );

    expect(encounterCards.reduce((sum, card) => sum + (card.quantity ?? 1), 0)).toBe(copies);
  });

  it('marks every treachery for the players to resolve by hand', () => {
    const treacheries = twilightEstateCardDefs.filter(
      (card) =>
        card.typeCode === 'treachery' && card.encounterCode !== encounterSetCode('chilling_cold'),
    );

    expect(treacheries.filter((card) => card.byHand !== true).map((card) => card.name)).toEqual([]);
  });
});
