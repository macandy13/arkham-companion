import { describe, expect, it } from 'vitest';
import {
  byName,
  encounterDeck,
  encounterSetCode,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  resignAction,
  type CardStats,
  type LocationSymbol,
} from '@arkham/engine';
import { cardIn, deferredCommands } from '@arkham/engine/test/utils';
import {
  BILLIARDS_ROOM_DECISION,
  TWILIGHT_ESTATE_CODES,
  twilightEstateCardDefs,
  twilightEstateCards,
} from './cards';

/** The card with `code` in the prologue's card data. */
const cardOf = (code: string): CardStats => cardIn(twilightEstateCards, code);

describe('Disappearance at the Twilight Estate card data', () => {
  it.each([
    { code: '05078', name: 'Entry Hall', symbol: 'square', connectsTo: ['t'] },
    {
      code: '05079',
      name: 'Victorian Halls',
      symbol: 't',
      connectsTo: ['square', 'star', 'triangle', 'heart'],
    },
    {
      code: '05080',
      name: 'Trophy Room',
      symbol: 'triangle',
      connectsTo: ['t', 'diamond'],
    },
    {
      code: '05081',
      name: 'Billiards Room',
      symbol: 'diamond',
      connectsTo: ['triangle'],
    },
    {
      code: '05082',
      name: 'Master Bedroom',
      symbol: 'heart',
      connectsTo: ['t', 'moon'],
    },
    { code: '05083', name: 'Balcony', symbol: 'moon', connectsTo: ['heart'] },
    { code: '05084', name: 'Office', symbol: 'star', connectsTo: ['t'] },
  ])(
    'gives the Spectral $name its symbol $symbol and connections to $connectsTo',
    ({ code, symbol, connectsTo }) => {
      const card = cardOf(code);

      expect(card.symbol).toBe(symbol);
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
    const entryHall = cardOf(TWILIGHT_ESTATE_CODES.entryHall);

    expect(entryHall.restrictions).toEqual([{ cannot: 'moveInto', of: 'self', unrevealed: true }]);
    expect(entryHall.actions).toEqual([resignAction()]);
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

  it('marks every treachery but Realm of Torment and Shapes in the Mist for the players to resolve by hand', () => {
    const treacheries = twilightEstateCardDefs.filter(
      (card) =>
        card.typeCode === 'treachery' && card.encounterCode !== encounterSetCode('chilling_cold'),
    );

    expect(treacheries.filter((card) => card.byHand !== true).map((card) => card.name)).toEqual([
      'Realm of Torment',
      'Shapes in the Mist',
    ]);
  });
});

describe('Disappearance at the Twilight Estate haunted abilities', () => {
  const alice = investigatorId('alice');
  const room = instanceId('room');
  /** Alice, with 3 actions and 2 clues, in the room `code`, which holds no clues, on her turn. */
  const aliceIn = (code: string) =>
    newGame()
      .withLocation(room, cardOf(code), { revealed: true, clues: 0 })
      .withInvestigator(alice, { locationId: room, tokens: { clue: 2 } })
      .withTurnOf(alice);

  it.each([
    { name: 'Victorian Halls', code: TWILIGHT_ESTATE_CODES.victorianHalls, actions: 2, clues: 2 },
    { name: 'Master Bedroom', code: TWILIGHT_ESTATE_CODES.masterBedroom, actions: 3, clues: 1 },
  ])(
    'leaves alice $actions actions and $clues clues as Shapes in the Mist haunts her in the $name',
    ({ code, actions, clues }) => {
      const table = PlayTable.start(
        aliceIn(code).withCard(
          instanceId('shapes'),
          cardOf(TWILIGHT_ESTATE_CODES.shapesInTheMist),
          encounterDeck,
        ),
      );

      table.drawEncounterCard(alice);
      table.resolveRevelation(byName('Shapes in the Mist'));

      expect(table.board.investigator(alice)).toMatchObject({ actions, clues });
    },
  );

  it('moves 1 of alice’s clues onto the Master Bedroom after a Shadow Hound engaged with her attacks', () => {
    const table = PlayTable.start(
      aliceIn(TWILIGHT_ESTATE_CODES.masterBedroom).withCard(
        instanceId('hound'),
        cardOf(TWILIGHT_ESTATE_CODES.shadowHound),
        engagedWith(alice),
      ),
    );
    table.endTurn(alice);
    table.nextPhase();
    table.resolveEnemyAttacks();

    expect(table.board.investigator(alice).clues).toBe(1);
    expect(table.board.location(room).clues).toBe(1);
  });

  it('hands the asset discard to the players when alice fails to investigate the Billiards Room and picks it', () => {
    const table = PlayTable.start(aliceIn(TWILIGHT_ESTATE_CODES.billiardsRoom));
    table.investigate(alice, { result: 'fail' });

    table.answerDecision(
      BILLIARDS_ROOM_DECISION,
      'scenario.disappearanceAtTheTwilightEstate.billiardsRoom.asset',
    );

    expect(table.board.investigator(alice).damage).toBe(0);
    expect(deferredCommands(table.events).map(({ type }) => type)).toEqual(['DiscardAsset']);
  });

  it('deals alice 1 damage when she fails to investigate the Billiards Room and picks the damage', () => {
    const table = PlayTable.start(aliceIn(TWILIGHT_ESTATE_CODES.billiardsRoom));
    table.investigate(alice, { result: 'fail' });

    table.answerDecision(
      BILLIARDS_ROOM_DECISION,
      'scenario.disappearanceAtTheTwilightEstate.billiardsRoom.damage',
    );
    table.takeWounds(alice, { damage: 1 });

    expect(table.board.investigator(alice).damage).toBe(1);
  });

  it('has alice choose and discard 1 card from her hand when she fails to investigate the Office', () => {
    const table = PlayTable.start(aliceIn(TWILIGHT_ESTATE_CODES.office));

    table.investigate(alice, { result: 'fail' });

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromHand', investigatorId: alice, amount: 1 },
    ]);
  });
});

describe('Realm of Torment in alice’s threat area, alice in the Victorian Halls ("Haunted – Lose 1 action")', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const halls = instanceId('halls');
  const realm = instanceId('realm');
  const tormented = () =>
    PlayTable.start(
      newGame()
        .withLocation(halls, cardOf(TWILIGHT_ESTATE_CODES.victorianHalls), { revealed: true })
        .withInvestigator(alice, { locationId: halls })
        .withInvestigator(bob, { locationId: halls })
        .withCard(realm, cardOf(TWILIGHT_ESTATE_CODES.realmOfTorment), {
          kind: 'threatArea',
          investigatorId: alice,
        })
        .withTurnOf(bob),
    );

  it('costs alice 1 action as her turn begins', () => {
    const table = tormented();
    table.endTurn(bob);

    table.startTurn(alice);

    expect(table.board.investigator(alice).actions).toBe(2);
  });

  it.each([
    { result: 'pass' as const, zone: 'encounterDiscard' },
    { result: 'fail' as const, zone: 'threatArea' },
  ])(
    'is in the $zone after alice tests willpower with a $result as her turn ends',
    ({ result, zone }) => {
      const table = tormented();
      table.endTurn(bob);
      table.startTurn(alice);

      table.endTurn(alice);
      table.resolveTest(result);

      expect(table.state.cards[realm]?.zone.kind).toBe(zone);
    },
  );
});
