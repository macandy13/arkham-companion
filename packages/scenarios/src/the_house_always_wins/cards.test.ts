import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankLocation,
  byName,
  encounterDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  type LocationSymbol,
} from '@arkham/engine';
import { cardIn, deferredCommands } from '@arkham/engine/test/utils';
import { HOUSE_ALWAYS_WINS_CODES, theHouseAlwaysWinsCards } from './cards';
import { DUNWICH_CODES } from '../the_dunwich_legacy/encounter_sets';
import { handcuffs } from '../player_cards';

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
});

describe('The House Always Wins Arousing Suspicions, drawn by alice with 3 resources at the field', () => {
  const alice = investigatorId('alice');
  const field = instanceId('field');
  const mobster = instanceId('mobster');
  const cardOf = (code: string) => cardIn(theHouseAlwaysWinsCards, code);

  it.each<{
    mobsterAt: string;
    handcuffed: boolean;
    mobsterDoom: number | undefined;
    resources: number;
  }>([
    { mobsterAt: 'field', handcuffed: false, mobsterDoom: 1, resources: 3 },
    { mobsterAt: 'elsewhere', handcuffed: false, mobsterDoom: undefined, resources: 1 },
    { mobsterAt: 'field', handcuffed: true, mobsterDoom: undefined, resources: 1 },
  ])(
    'places $mobsterDoom doom on a Mobster (a Criminal) at the $mobsterAt, in Handcuffs: $handcuffed, and leaves alice $resources resources',
    ({ mobsterAt, handcuffed, mobsterDoom, resources }) => {
      const table = PlayTable.start(
        newGame()
          .withCardData(handcuffs)
          .withLocation(field, blankLocation('field'), { revealed: true })
          .withLocation(instanceId('elsewhere'), blankLocation('elsewhere'), { revealed: true })
          .withInvestigator(alice, { locationId: field, tokens: { resource: 3 } })
          .withCard(mobster, cardOf(DUNWICH_CODES.mobster), atLocation(instanceId(mobsterAt)))
          .withCard(
            instanceId('arousing_suspicions'),
            cardOf(HOUSE_ALWAYS_WINS_CODES.arousingSuspicions),
            encounterDeck,
          ),
      );

      if (handcuffed)
        table.play({ type: 'AttachPlayerCard', hostId: mobster, code: handcuffs.code });
      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Arousing Suspicions'));

      expect(table.state.cards[mobster]?.tokens.doom).toBe(mobsterDoom);
      expect(table.board.investigator(alice).resources).toBe(resources);
    },
  );
});

describe('the VIP Area', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const vip = instanceId('vip_area');
  const bar = instanceId('bar');

  it('gives alice there no upkeep card or resource, and bob in the bar both', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(vip, cardIn(theHouseAlwaysWinsCards, HOUSE_ALWAYS_WINS_CODES.vipArea), {
          revealed: true,
        })
        .withLocation(bar, blankLocation('bar'), { revealed: true })
        .withInvestigator(alice, { locationId: vip, tokens: { resource: 2 } })
        .withInvestigator(bob, { locationId: bar, tokens: { resource: 2 } })
        .withTurnOf(alice),
    );
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);

    table.nextPhase();
    table.nextPhase();

    expect([deferredCommands(table.events), table.board.perInvestigator('resources')]).toEqual([
      [{ type: 'DrawCards', investigatorId: bob, amount: 1 }],
      { alice: 2, bob: 3 },
    ]);
  });
});
