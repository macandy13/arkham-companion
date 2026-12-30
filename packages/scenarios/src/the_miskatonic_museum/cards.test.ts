import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  byName,
  encounterDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  type LocationSymbol,
} from '@arkham/engine';
import { cardIn } from '@arkham/engine/test/utils';
import { MISKATONIC_MUSEUM_CODES, theMiskatonicMuseumCards } from './cards';

const codes = MISKATONIC_MUSEUM_CODES;

describe('The Miskatonic Museum card data', () => {
  it.each<{ code: string; name: string; symbol: LocationSymbol; connectsTo: LocationSymbol[] }>([
    { code: '02126', name: 'Museum Entrance', symbol: 'circle', connectsTo: ['square'] },
    {
      code: '02127',
      name: 'Museum Halls',
      symbol: 'square',
      connectsTo: ['circle', 'diamond', 'triangle'],
    },
    { code: '02128', name: 'Security Office (search)', symbol: 'diamond', connectsTo: ['square'] },
    { code: '02129', name: 'Security Office (look)', symbol: 'diamond', connectsTo: ['square'] },
    {
      code: '02130',
      name: 'Administration Office (resources)',
      symbol: 'triangle',
      connectsTo: ['square'],
    },
    {
      code: '02131',
      name: 'Administration Office (cards)',
      symbol: 'triangle',
      connectsTo: ['square'],
    },
    { code: '02132', name: 'Athabaskan Exhibit', symbol: 'plus', connectsTo: ['square'] },
    { code: '02133', name: 'Medusa Exhibit', symbol: 't', connectsTo: ['square', 'moon'] },
    { code: '02134', name: 'Nature Exhibit', symbol: 'hourglass', connectsTo: ['square', 'tilde'] },
    { code: '02135', name: 'Egyptian Exhibit', symbol: 'moon', connectsTo: ['square', 't'] },
    {
      code: '02136',
      name: 'Hall of the Dead',
      symbol: 'tilde',
      connectsTo: ['square', 'hourglass'],
    },
    { code: '02137', name: 'Restricted Hall', symbol: 'double_slash', connectsTo: ['square'] },
  ])(
    'gives the $name its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(theMiskatonicMuseumCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );

  it('connects the unrevealed Museum Halls only to the Museum Entrance', () => {
    expect(cardIn(theMiskatonicMuseumCards, codes.museumHalls).unrevealedConnectsTo).toEqual([
      'circle',
    ]);
  });

  it.each([
    { code: '02132', name: 'Athabaskan Exhibit' },
    { code: '02133', name: 'Medusa Exhibit' },
    { code: '02134', name: 'Nature Exhibit' },
    { code: '02135', name: 'Egyptian Exhibit' },
    { code: '02136', name: 'Hall of the Dead' },
    { code: '02137', name: 'Restricted Hall' },
  ])(
    'gives the $name the unrevealed side all Exhibit Halls share: a blank disc, connecting to the Museum Halls',
    ({ code }) => {
      expect(cardIn(theMiskatonicMuseumCards, code)).toMatchObject({
        unrevealedSymbol: 'blank',
        unrevealedConnectsTo: ['square'],
      });
    },
  );
});

describe('Ephemeral Exhibits', () => {
  const alice = investigatorId('alice');
  const gallery = instanceId('gallery');

  it.each<{ failedBy: number; actionsLeft: number }>([
    { failedBy: 1, actionsLeft: 2 },
    { failedBy: 2, actionsLeft: 1 },
    { failedBy: 4, actionsLeft: 0 },
  ])(
    'leaves alice $actionsLeft of her 3 actions when she fails its intellect (3) test by $failedBy',
    ({ failedBy, actionsLeft }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(gallery, blankLocation('gallery'), { revealed: true })
          .withInvestigator(alice, { locationId: gallery })
          .withCard(
            instanceId('ephemeral_exhibits'),
            cardIn(theMiskatonicMuseumCards, codes.ephemeralExhibits),
            encounterDeck,
          )
          .withTurnOf(alice),
      );
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Ephemeral Exhibits'));

      table.resolveTest({ failedBy });

      expect(table.board.investigator(alice).actions).toBe(actionsLeft);
    },
  );
});
