import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  effectiveValue,
  engagedWith,
  explore,
  explorationDeck,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  placeLocation,
  PlayTable,
  scenarioDeck,
  setAside,
  victoryDisplay,
  type InvestigatorId,
} from '@arkham/engine';
import { cardIn, rejectionOf, stateAfter } from '@arkham/engine/test/utils';
import { DOOM_OF_EZTLI_CODES } from '../the_doom_of_eztli/cards';
import { RETURN_TO_THE_DOOM_OF_EZTLI_CODES, returnToTheDoomOfEztliCards } from './cards';

describe('Return to The Doom of Eztli card data', () => {
  it.each([
    {
      code: '53019',
      name: 'Entryway',
      symbol: 'circle',
      connectsTo: ['square', 'diamond', 'star'],
    },
    {
      code: '53020',
      name: 'Sealed Passage',
      symbol: 'diamond',
      connectsTo: ['circle', 'square', 'star'],
    },
    {
      code: '53021',
      name: 'Mosaic Chamber',
      symbol: 'heart',
      connectsTo: ['square', 'plus', 't', 'triangle'],
    },
    {
      code: '53022',
      name: 'Tomb of the Ancients',
      symbol: 'triangle',
      connectsTo: ['heart', 'plus', 't', 'hourglass'],
    },
    {
      code: '53023',
      name: 'Throne Room',
      symbol: 'plus',
      connectsTo: ['star', 'heart', 't', 'triangle'],
    },
    {
      code: '53024',
      name: 'Snake Pit',
      symbol: 't',
      connectsTo: ['heart', 'plus', 'triangle', 'hourglass'],
    },
    {
      code: '53025',
      name: 'Ancient Hall',
      symbol: 'square',
      connectsTo: ['circle', 'diamond', 'heart'],
    },
    {
      code: '53026',
      name: 'Grand Chamber',
      symbol: 'star',
      connectsTo: ['circle', 'diamond', 'plus'],
    },
    {
      code: '53027',
      name: 'Chamber of Time',
      symbol: 'hourglass',
      connectsTo: ['tilde', 'triangle', 't'],
    },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(returnToTheDoomOfEztliCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );

  it('spends act 2’s clues (Magic and Science, 04058) only at the new Chamber of Time (53027)', () => {
    expect(cardIn(returnToTheDoomOfEztliCards, '04058').advance).toMatchObject({
      kind: 'spendClues',
      location: '53027',
    });
  });
});

describe('Harbinger of Valusia, The Sleeper Returns', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const hall = instanceId('hall');
  const harbinger = instanceId('harbinger');
  const harbingerCard = cardIn(
    returnToTheDoomOfEztliCards,
    RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia,
  );

  /** Alice alone in the hall, engaged with the Harbinger (health 10 for her), which holds `tokens`. */
  const aliceFacingTheHarbinger = (tokens: { resource: number; damage: number }) =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(harbinger, harbingerCard, engagedWith(alice), { tokens })
        .withTurnOf(alice),
    );

  /** The fight and evade values of the Harbinger, holding `damage`, in a game of `investigators`. */
  const valuesWith = (damage: number, investigators: readonly InvestigatorId[]) => {
    const table = investigators.reduce(
      (builder, id) => builder.withInvestigator(id, { locationId: hall }),
      newGame().withLocation(hall, blankLocation('hall'), { revealed: true }),
    );
    const { context, state } = table
      .withCard(harbinger, harbingerCard, engagedWith(alice), { tokens: { damage } })
      .start();
    return {
      fight: effectiveValue(context, state, state.cards[harbinger]!, 'fight'),
      evade: effectiveValue(context, state, state.cards[harbinger]!, 'evade'),
    };
  };

  it.each([
    { investigators: [alice], damage: 4, fight: 2, evade: 4 },
    { investigators: [alice], damage: 5, fight: 4, evade: 2 },
    { investigators: [alice, bob], damage: 9, fight: 2, evade: 4 },
    { investigators: [alice, bob], damage: 10, fight: 4, evade: 2 },
  ])(
    'has fight $fight and evade $evade with $damage damage in a game of $investigators',
    ({ investigators, damage, fight, evade }) => {
      expect(valuesWith(damage, investigators)).toEqual({ fight, evade });
    },
  );

  it.each([
    {
      attempt: 'a successful attack',
      take: (table: PlayTable) => table.fight(alice, harbinger),
      resources: 1,
    },
    {
      attempt: 'a failed attack',
      take: (table: PlayTable) => table.fight(alice, harbinger, { result: 'fail' }),
      resources: 0,
    },
    {
      attempt: 'a successful evasion attempt',
      take: (table: PlayTable) => table.evade(alice, harbinger),
      resources: 1,
    },
    {
      attempt: 'a failed evasion attempt',
      take: (table: PlayTable) => table.evade(alice, harbinger, { result: 'fail' }),
      resources: 0,
    },
  ])('holds $resources resources after $attempt', ({ take, resources }) => {
    const table = aliceFacingTheHarbinger({ resource: 0, damage: 0 });

    take(table);

    expect(table.state.cards[harbinger]?.tokens.resource ?? 0).toBe(resources);
  });

  it('vanishes at its second resource for alice alone with its 3 damage and the attack’s 1, without its resources', () => {
    const table = aliceFacingTheHarbinger({ resource: 1, damage: 3 });

    table.fight(alice, harbinger, { damage: 1 });

    expect(table.state.cards[harbinger]?.zone).toEqual(setAside);
    expect(table.state.cards[harbinger]?.tokens.damage).toBe(4);
    expect(table.state.cards[harbinger]?.tokens.resource ?? 0).toBe(0);
  });

  it('vanishes with its 3 damage once alice, alone, has evaded it for its second resource', () => {
    const table = aliceFacingTheHarbinger({ resource: 1, damage: 3 });

    table.evade(alice, harbinger);

    expect(table.state.cards[harbinger]?.zone).toEqual(setAside);
    expect(table.state.cards[harbinger]?.tokens.damage).toBe(3);
    expect(table.state.cards[harbinger]?.tokens.resource ?? 0).toBe(0);
  });

  it.each([
    { before: 2, place: 'engaged with alice', zone: engagedWith(alice) },
    { before: 3, place: 'set aside', zone: setAside },
  ])(
    'is $place after alice attacks it holding $before resources in a game with bob',
    ({ before, zone }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall })
          .withInvestigator(bob, { locationId: hall })
          .withCard(harbinger, harbingerCard, engagedWith(alice), { tokens: { resource: before } })
          .withTurnOf(alice),
      );

      table.fight(alice, harbinger, { damage: 1 });

      expect(table.state.cards[harbinger]?.zone).toEqual(zone);
    },
  );

  it('is defeated, not set aside, by the attack that deals its last damage', () => {
    const table = aliceFacingTheHarbinger({ resource: 1, damage: 9 });

    table.fight(alice, harbinger, { damage: 1 });

    expect(table.state.cards[harbinger]?.zone).toEqual(victoryDisplay);
  });

  it('does not retaliate while exhausted when alice fails to attack it', () => {
    const table = aliceFacingTheHarbinger({ resource: 0, damage: 0 });
    table.play({ type: 'ExhaustCard', cardId: harbinger });

    table.fight(alice, harbinger, { result: 'fail' });

    expect(table.state.pending).toEqual([]);
  });
});

describe('Return to Ancient Hall', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const camp = instanceId('camp');
  const ancientHall = instanceId('ancient_hall');
  const ancientHallCard = cardIn(
    returnToTheDoomOfEztliCards,
    RETURN_TO_THE_DOOM_OF_EZTLI_CODES.ancientHall,
  );

  it.each([
    { investigators: [alice], doom: 1 },
    { investigators: [alice, bob], doom: 2 },
  ])(
    'enters play with $doom doom as alice explores it in a game of $investigators',
    ({ investigators, doom }) => {
      const atTheCamp = investigators.reduce(
        (builder, id) => builder.withInvestigator(id, { locationId: camp }),
        newGame().withLocation(
          camp,
          blankLocation('camp', { symbol: 'star', connectsTo: ['square'] }),
          { revealed: true },
        ),
      );
      const { context, state } = atTheCamp
        .withScenarioDecks([explorationDeck])
        .withCard(ancientHall, ancientHallCard, scenarioDeck(explorationDeck))
        .start();

      const after = stateAfter(
        context,
        state,
        explore(alice, explorationDeck),
        placeLocation(ancientHall, mapId('main'), { column: 1, row: 0 }),
      );

      expect(after.cards[ancientHall]?.tokens.doom).toBe(doom);
    },
  );

  /** Alice on her turn in Ancient Hall, which holds `doom` doom and 1 clue. */
  const aliceInAncientHall = (doom: number) =>
    PlayTable.start(
      newGame()
        .withLocation(ancientHall, ancientHallCard, { revealed: true, clues: 1, doom })
        .withInvestigator(alice, { locationId: ancientHall })
        .withTurnOf(alice),
    );

  it('turns 1 of its 2 doom into a clue for 1 of alice’s 3 actions', () => {
    const table = aliceInAncientHall(2);

    table.useCardAction(alice, ancientHall);

    expect(table.state.cards[ancientHall]?.tokens).toMatchObject({ doom: 1, clue: 2 });
    expect(table.board.investigator(alice).actions).toBe(2);
  });

  it('offers alice no flip without doom on it', () => {
    const table = aliceInAncientHall(0);

    expect(rejectionOf(() => table.useCardAction(alice, ancientHall)).code).toBe(
      'cardActionConditionUnmet',
    );
  });
});

describe('Return to Chamber of Time', () => {
  const alice = investigatorId('alice');
  const camp = instanceId('camp');
  const chamberOfTime = instanceId('chamber_of_time');
  const relicOfAges = instanceId('relic_of_ages');

  it('takes the set-aside Relic of Ages and 1 doom as alice puts it into play by exploring', () => {
    const { context, state } = newGame()
      .withLocation(camp, blankLocation('camp', { symbol: 'star', connectsTo: ['hourglass'] }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withCard(
        relicOfAges,
        cardIn(returnToTheDoomOfEztliCards, DOOM_OF_EZTLI_CODES.relicOfAges),
        setAside,
      )
      .withCard(
        chamberOfTime,
        cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.chamberOfTime),
        scenarioDeck(explorationDeck),
      )
      .start();

    const after = stateAfter(
      context,
      state,
      explore(alice, explorationDeck),
      placeLocation(chamberOfTime, mapId('main'), { column: 1, row: 0 }),
    );

    expect(after.cards[relicOfAges]?.zone).toEqual({ kind: 'attachedTo', hostId: chamberOfTime });
    expect(after.cards[chamberOfTime]?.tokens.doom).toBe(1);
  });
});
