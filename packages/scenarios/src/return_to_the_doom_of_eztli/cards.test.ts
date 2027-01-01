import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankAct,
  blankEnemy,
  blankLocation,
  blankTreachery,
  campaign,
  cardDbFrom,
  effectiveValue,
  encounterDiscard,
  engagedWith,
  explore,
  explorationDeck,
  instanceId,
  investigatorId,
  mapId,
  move,
  neighbours,
  newGame,
  placeLocation,
  PlayTable,
  scenarioDeck,
  self,
  setAside,
  threatAreaOf,
  victoryDisplay,
  whenAdvanced,
  type InstanceId,
  type InvestigatorId,
  type Zone,
} from '@arkham/engine';
import {
  cardIn,
  idsIn,
  logCarrying,
  rejectionOf,
  resolutionSummary,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  DOOM_OF_EZTLI_CODES,
  DOOM_OF_EZTLI_RESOLUTIONS,
  TEMPLE_RUINS,
} from '../the_doom_of_eztli/cards';
import { doomOfEztliResolutions } from '../the_doom_of_eztli/resolutions';
import {
  FORGOTTEN_AGE_CODES,
  forgottenAgeEncounterCardDefs,
} from '../the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import {
  FORGOTTEN_AGE_SUPPLIES,
  RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES,
} from '../the_forgotten_age/supplies';
import { RETURN_TO_THE_DOOM_OF_EZTLI_CODES, returnToTheDoomOfEztliCards } from './cards';

/** The location `investigator` is at. */
const whereIs = (table: PlayTable, investigator: InvestigatorId) =>
  table.state.investigators.find(({ id }) => id === investigator)?.locationId;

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

  it('lays the line out from the new Chamber of Time (53027) to the new Entryway (53019) as act 2 advances', () => {
    const chamberOfTime = instanceId('chamber_of_time');
    const hall = instanceId('hall');
    const entryway = instanceId('entryway');
    const table = PlayTable.start(
      newGame()
        .withLocation(entryway, cardIn(returnToTheDoomOfEztliCards, '53019'), {
          revealed: true,
          map: TEMPLE_RUINS,
          at: { column: 6, row: 0 },
        })
        .withLocation(hall, blankLocation('hall'), {
          map: TEMPLE_RUINS,
          at: { column: 6, row: 3 },
        })
        .withLocation(chamberOfTime, cardIn(returnToTheDoomOfEztliCards, '53027'), {
          revealed: true,
          map: TEMPLE_RUINS,
          at: { column: 6, row: 6 },
        })
        .withInvestigator(investigatorId('alice'), { locationId: chamberOfTime })
        .withAct(instanceId('magic_and_science'), cardIn(returnToTheDoomOfEztliCards, '04058'))
        .withAct(instanceId('escape_the_ruins'), cardIn(returnToTheDoomOfEztliCards, '04059')),
    );

    table.play({ type: 'Advance', deck: 'act' });

    expect(table.state.board.maps[TEMPLE_RUINS]?.layout).toEqual({
      chamber_of_time: { column: 0, row: 0 },
      hall: { column: 3, row: 0 },
      entryway: { column: 6, row: 0 },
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
  const { compass } = FORGOTTEN_AGE_SUPPLIES;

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

  /** Alice in Ancient Hall with bob in round 1, 3 doom on it unless told otherwise; who has a compass is given. */
  const withACompass = ({
    alices,
    bobs,
    doom = 3,
  }: {
    alices: boolean;
    bobs: boolean;
    doom?: number;
  }) =>
    PlayTable.start(
      newGame()
        .withLocation(ancientHall, ancientHallCard, { revealed: true, clues: 1, doom })
        .withInvestigator(alice, { locationId: ancientHall })
        .withInvestigator(bob, { locationId: ancientHall })
        .withCampaign(logCarrying({ alice: alices ? [compass] : [], bob: bobs ? [compass] : [] }))
        .withTurnOf(alice),
    );
  const compassFlip = 1;

  it('turns 1 of its 3 doom into a clue without an action for alice, who has a compass', () => {
    const table = withACompass({ alices: true, bobs: false });

    table.useCardAction(alice, ancientHall, compassFlip);

    expect(table.state.cards[ancientHall]?.tokens).toMatchObject({ doom: 2, clue: 2 });
    expect(table.board.investigator(alice).actions).toBe(3);
  });

  it.each([
    { reason: 'when only bob has a compass', alices: false, bobs: true, doom: 3 },
    {
      reason: 'without doom to turn, though she has a compass',
      alices: true,
      bobs: false,
      doom: 0,
    },
  ])('refuses alice the free flip $reason', ({ alices, bobs, doom }) => {
    const table = withACompass({ alices, bobs, doom });

    expect(rejectionOf(() => table.useCardAction(alice, ancientHall, compassFlip)).code).toBe(
      'cardActionConditionUnmet',
    );
  });

  it('offers alice the free flip in a standalone game that doesn’t know who has a compass', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(ancientHall, ancientHallCard, { revealed: true, clues: 1, doom: 3 })
        .withInvestigator(alice, { locationId: ancientHall })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, ancientHall, compassFlip);

    expect(table.state.cards[ancientHall]?.tokens).toMatchObject({ doom: 2, clue: 2 });
  });

  it('refuses bob the free flip in the round alice took it, and lets him take it in the next', () => {
    const table = withACompass({ alices: true, bobs: true });
    table.useCardAction(alice, ancientHall, compassFlip);

    const refused = rejectionOf(() => table.useCardAction(bob, ancientHall, compassFlip));
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    while (table.state.meta.round === 1) table.nextPhase();
    table.useCardAction(bob, ancientHall, compassFlip);

    expect(refused.code).toBe('cardActionLimitReached');
    expect(table.state.cards[ancientHall]?.tokens.doom).toBe(1);
  });
});

describe('Return to Entryway', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const entryway = instanceId('entryway');
  const camp = instanceId('camp');
  const trap = instanceId('trap');
  const ghoul = instanceId('ghoul');
  const sidePassage = instanceId('side_passage');
  const deepPassage = instanceId('deep_passage');
  const { torches } = FORGOTTEN_AGE_SUPPLIES;
  const checkForTorches = 1;

  /** Alice on her turn at the camp, the Entryway revealed elsewhere. */
  const aliceAtTheCamp = () =>
    newGame()
      .withLocation(
        entryway,
        cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.entryway),
        { revealed: true },
      )
      .withLocation(camp, blankLocation('camp'), { revealed: true })
      .withInvestigator(alice, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withTurnOf(alice);

  it('has alice at the camp, who has torches, pick between the trap and the ghoul on top, discards the ghoul and shuffles the exploration deck for an action', () => {
    const table = PlayTable.start(
      aliceAtTheCamp()
        .withCard(trap, blankTreachery('trap'), scenarioDeck(explorationDeck))
        .withCard(ghoul, blankEnemy('ghoul'), scenarioDeck(explorationDeck))
        .withCampaign(logCarrying({ alice: [torches] })),
    );

    table.useCardAction(alice, entryway, checkForTorches);
    expect(table.state.pending).toMatchObject([
      { decider: { investigatorId: alice }, options: [{ target: trap }, { target: ghoul }] },
    ]);
    table.answerOnly('ghoul');

    expect(table.state.cards[ghoul]?.zone).toEqual(encounterDiscard);
    expect(table.state.cards[trap]?.zone).toEqual(scenarioDeck(explorationDeck));
    expect(table.events.at(-1)).toMatchObject({
      type: 'DeckShuffled',
      zone: scenarioDeck(explorationDeck),
    });
    expect(table.board.investigator(alice).actions).toBe(2);
  });

  it('discards nothing but shuffles the exploration deck when alice, who has torches, finds two locations on top', () => {
    const table = PlayTable.start(
      aliceAtTheCamp()
        .withCard(sidePassage, blankLocation('side_passage'), scenarioDeck(explorationDeck))
        .withCard(deepPassage, blankLocation('deep_passage'), scenarioDeck(explorationDeck))
        .withCard(ghoul, blankEnemy('ghoul'), scenarioDeck(explorationDeck))
        .withCampaign(logCarrying({ alice: [torches] })),
    );

    table.useCardAction(alice, entryway, checkForTorches);

    expect(table.state.pending).toEqual([]);
    expect(table.state.cards[ghoul]?.zone).toEqual(scenarioDeck(explorationDeck));
    expect(table.events.at(-1)).toMatchObject({
      type: 'DeckShuffled',
      zone: scenarioDeck(explorationDeck),
    });
  });

  it('refuses the check, and with it the shuffle, to alice when only bob has torches', () => {
    const table = PlayTable.start(
      aliceAtTheCamp()
        .withInvestigator(bob, { locationId: camp })
        .withCard(ghoul, blankEnemy('ghoul'), scenarioDeck(explorationDeck))
        .withCampaign(logCarrying({ alice: [], bob: [torches] })),
    );

    expect(rejectionOf(() => table.useCardAction(alice, entryway, checkForTorches)).code).toBe(
      'cardActionConditionUnmet',
    );
  });

  it('offers alice the check in a standalone game that doesn’t know who has torches', () => {
    const table = PlayTable.start(
      aliceAtTheCamp().withCard(ghoul, blankEnemy('ghoul'), scenarioDeck(explorationDeck)),
    );

    table.useCardAction(alice, entryway, checkForTorches);

    expect(table.state.cards[ghoul]?.zone).toEqual(encounterDiscard);
  });
});

/** Ends alice's turn and the rest of round 1, bob's turn in it too, and starts bob's turn in round 2. */
function bobsTurnInRoundTwo(table: PlayTable): void {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  table.endTurn(alice);
  table.startTurn(bob);
  table.endTurn(bob);
  while (table.state.meta.round === 1 || table.state.meta.phase !== 'investigation')
    table.nextPhase();
  table.startTurn(bob);
}

describe('Mosaic Chamber', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const mosaicChamber = instanceId('mosaic_chamber');
  const camp = instanceId('camp');
  const crypt = instanceId('crypt');
  const { canteen } = FORGOTTEN_AGE_SUPPLIES;

  /** Alice on her turn in Mosaic Chamber with bob; the camp holds `campDoom` doom, the crypt `cryptDoom`. */
  const aliceAtTheBasin = ({
    carrying,
    campDoom = 1,
    cryptDoom = 2,
  }: {
    carrying: Parameters<typeof logCarrying>[0];
    campDoom?: number;
    cryptDoom?: number;
  }) =>
    PlayTable.start(
      newGame()
        .withLocation(
          mosaicChamber,
          cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.mosaicChamber),
          { revealed: true, clues: 1 },
        )
        .withLocation(camp, blankLocation('camp'), { revealed: true, doom: campDoom })
        .withLocation(crypt, blankLocation('crypt'), { revealed: true, doom: cryptDoom })
        .withInvestigator(alice, { locationId: mosaicChamber })
        .withInvestigator(bob, { locationId: mosaicChamber })
        .withCampaign(logCarrying(carrying))
        .withTurnOf(alice),
    );

  it('has alice, who has a canteen, pick between the camp and the crypt, which hold doom, and takes 1 doom from the crypt for an action', () => {
    const table = aliceAtTheBasin({ carrying: { alice: [canteen], bob: [] } });

    table.useCardAction(alice, mosaicChamber);
    expect(table.state.pending).toMatchObject([
      { decider: { investigatorId: alice }, options: [{ target: camp }, { target: crypt }] },
    ]);
    table.answerOnly('crypt');

    expect(table.state.cards[camp]?.tokens.doom).toBe(1);
    expect(table.state.cards[crypt]?.tokens.doom).toBe(1);
    expect(table.board.investigator(alice).actions).toBe(2);
  });

  it.each([
    {
      reason: 'when only bob has a canteen',
      carrying: { alice: [], bob: [canteen] },
      campDoom: 1,
    },
    {
      reason: 'when no location holds doom',
      carrying: { alice: [canteen], bob: [] },
      campDoom: 0,
    },
  ])('refuses alice its action $reason', ({ carrying, campDoom }) => {
    const table = aliceAtTheBasin({ carrying, campDoom, cryptDoom: 0 });

    expect(rejectionOf(() => table.useCardAction(alice, mosaicChamber)).code).toBe(
      'cardActionConditionUnmet',
    );
  });

  it('offers alice its action in a standalone game that doesn’t know who has a canteen', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          mosaicChamber,
          cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.mosaicChamber),
          { revealed: true, clues: 1, doom: 2 },
        )
        .withInvestigator(alice, { locationId: mosaicChamber })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, mosaicChamber);

    expect(table.state.cards[mosaicChamber]?.tokens.doom).toBe(1);
  });

  it('refuses bob, who has a canteen too, its action the round after alice has taken it', () => {
    const table = aliceAtTheBasin({
      carrying: { alice: [canteen], bob: [canteen] },
      campDoom: 0,
    });
    table.useCardAction(alice, mosaicChamber);
    bobsTurnInRoundTwo(table);

    expect(table.state.cards[crypt]?.tokens.doom).toBe(1);
    expect(rejectionOf(() => table.useCardAction(bob, mosaicChamber)).code).toBe(
      'cardActionLimitReached',
    );
  });
});

describe('Snake Pit', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const camp = instanceId('camp');
  const well = instanceId('well');
  const snakePit = instanceId('snake_pit');
  const vipers = ['viper_1', 'viper_2', 'viper_3'].map(instanceId);
  const { binoculars } = FORGOTTEN_AGE_SUPPLIES;
  const move = 'scenario.returnToTheDoomOfEztli.snakePit.move';
  const stay = 'scenario.returnToTheDoomOfEztli.snakePit.stay';

  /** The camp, which leads to Snake Pit, the only card to explore, a well and 3 set-aside vipers. */
  const theCamp = () => {
    const viper = cardIn(cardDbFrom(forgottenAgeEncounterCardDefs), FORGOTTEN_AGE_CODES.pitViper);
    return vipers.reduce(
      (game, id) => game.withCard(id, viper, setAside),
      newGame()
        .withLocation(camp, blankLocation('camp', { symbol: 'star', connectsTo: ['t'] }), {
          revealed: true,
        })
        .withLocation(well, blankLocation('well'), { revealed: true })
        .withScenarioDecks([explorationDeck])
        .withCard(
          snakePit,
          cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.snakePit),
          scenarioDeck(explorationDeck),
        ),
    );
  };

  /** Alice, on her turn, explores Snake Pit and the players put it into play. */
  const aliceExplores = (game: ReturnType<typeof theCamp>) => {
    const table = PlayTable.start(game.withTurnOf(alice));
    table.play(explore(alice, explorationDeck));
    table.play(placeLocation(snakePit, mapId('main'), { column: 1, row: 0 }));
    return table;
  };

  const vipersIn = (table: PlayTable, zone: Zone) => idsIn(table.state, zone).length;

  it.each([
    { investigators: ['alice'], spawned: 1 },
    { investigators: ['alice', 'bob'], spawned: 2 },
    { investigators: ['alice', 'bob', 'carol', 'dave'], spawned: 3 },
  ])(
    'spawns $spawned of the 3 set-aside Pit Vipers in a game of $investigators, which engage alice as she must move there without binoculars',
    ({ investigators, spawned }) => {
      const game = investigators.reduce(
        (builder, name) => builder.withInvestigator(investigatorId(name), { locationId: camp }),
        theCamp(),
      );
      const nobodysBinoculars = Object.fromEntries(investigators.map((name) => [name, []]));

      const table = aliceExplores(game.withCampaign(logCarrying(nobodysBinoculars)));

      expect(table.state.pending).toEqual([]);
      expect(whereIs(table, alice)).toBe(snakePit);
      expect(vipersIn(table, engagedWith(alice))).toBe(spawned);
      expect(vipersIn(table, setAside)).toBe(3 - spawned);
    },
  );

  /** Alice at the camp explores Snake Pit while bob, who has binoculars, is at `bobAt`. */
  const withBobsBinoculars = (bobAt: InstanceId) =>
    aliceExplores(
      theCamp()
        .withInvestigator(alice, { locationId: camp })
        .withInvestigator(bob, { locationId: bobAt })
        .withCampaign(logCarrying({ alice: [], bob: [binoculars] })),
    );

  it.each([
    { choice: 'stays at the camp', option: stay, aliceAt: camp, vipersAt: atLocation(snakePit) },
    { choice: 'moves there', option: move, aliceAt: snakePit, vipersAt: engagedWith(alice) },
  ])(
    'asks alice with bob’s binoculars at the camp, the 2 vipers lying there already: she $choice',
    ({ option, aliceAt, vipersAt }) => {
      const table = withBobsBinoculars(camp);
      expect(whereIs(table, alice)).toBe(camp);
      expect(vipersIn(table, atLocation(snakePit))).toBe(2);

      table.answerOnly(option);

      expect(whereIs(table, alice)).toBe(aliceAt);
      expect(vipersIn(table, vipersAt)).toBe(2);
    },
  );

  it('moves alice there without asking while bob, who has binoculars, is at the well', () => {
    const table = withBobsBinoculars(well);

    expect(table.state.pending).toEqual([]);
    expect(whereIs(table, alice)).toBe(snakePit);
  });

  it('lets alice stay in a standalone game that doesn’t know who has binoculars', () => {
    const table = aliceExplores(theCamp().withInvestigator(alice, { locationId: camp }));

    table.answerOnly(stay);

    expect(whereIs(table, alice)).toBe(camp);
  });
});

describe('Tomb of the Ancients', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const tomb = instanceId('tomb');
  const stairs = instanceId('stairs');
  const well = instanceId('well');
  const bridge = instanceId('bridge');
  const cave = instanceId('cave');
  const { rope } = FORGOTTEN_AGE_SUPPLIES;

  /**
   * Alice on her turn and bob in the tomb, from which a path leads to the stairs, the unrevealed
   * well, the bridge 3 connections away and the cave 4 away.
   */
  const aliceInTheTomb = (carrying: Parameters<typeof logCarrying>[0]) =>
    PlayTable.start(
      newGame()
        .withLocation(
          tomb,
          cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.tombOfTheAncients),
          { revealed: true },
        )
        .withLocation(stairs, blankLocation('stairs'), { revealed: true })
        .withLocation(well, blankLocation('well'))
        .withLocation(bridge, blankLocation('bridge'), { revealed: true })
        .withLocation(cave, blankLocation('cave'), { revealed: true })
        .withConnection(tomb, stairs)
        .withConnection(stairs, well)
        .withConnection(well, bridge)
        .withConnection(bridge, cave)
        .withInvestigator(alice, { locationId: tomb })
        .withInvestigator(bob, { locationId: tomb })
        .withCampaign(logCarrying(carrying))
        .withTurnOf(alice),
    );

  it('moves alice to the stairs or the bridge with bob’s rope, and connects the bridge and the tomb both ways until the round ends', () => {
    const table = aliceInTheTomb({ alice: [], bob: [rope] });

    table.useCardAction(alice, tomb);
    expect(table.state.pending).toMatchObject([
      { decider: { investigatorId: alice }, options: [{ target: stairs }, { target: bridge }] },
    ]);
    table.answerOnly('bridge');

    expect(whereIs(table, alice)).toBe(bridge);
    expect(table.board.investigator(alice).actions).toBe(2);
    table.moveTo(alice, tomb);
    table.moveTo(alice, bridge);
    expect(whereIs(table, alice)).toBe(bridge);
    bobsTurnInRoundTwo(table);
    expect(rejectionOf(() => table.moveTo(bob, bridge)).code).toBe('notConnected');
  });

  it('leaves an Entombed alice in the tomb but still connects the bridge, as she cannot move', () => {
    const entombed = instanceId('entombed');
    const table = PlayTable.start(
      newGame()
        .withLocation(
          tomb,
          cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.tombOfTheAncients),
          { revealed: true },
        )
        .withLocation(stairs, blankLocation('stairs'), { revealed: true })
        .withLocation(bridge, blankLocation('bridge'), { revealed: true })
        .withConnection(tomb, stairs)
        .withConnection(stairs, bridge)
        .withInvestigator(alice, { locationId: tomb })
        .withCard(
          entombed,
          cardIn(cardDbFrom(forgottenAgeEncounterCardDefs), FORGOTTEN_AGE_CODES.entombed),
          threatAreaOf(alice),
        )
        .withCampaign(logCarrying({ alice: [rope] }))
        .withTurnOf(alice),
    );

    table.useCardAction(alice, tomb);
    table.answerOnly('bridge');

    expect(whereIs(table, alice)).toBe(tomb);
    expect(neighbours(table.ctx, table.state, tomb)).toContain(bridge);
  });

  it('refuses bob the action in the round alice took it, and lets him take it in the next', () => {
    const table = aliceInTheTomb({ alice: [], bob: [rope] });
    table.useCardAction(alice, tomb);
    table.answerOnly('stairs');

    table.endTurn(alice);
    table.startTurn(bob);
    const refused = rejectionOf(() => table.useCardAction(bob, tomb));
    table.endTurn(bob);
    while (table.state.meta.round === 1 || table.state.meta.phase !== 'investigation')
      table.nextPhase();
    table.startTurn(bob);
    table.useCardAction(bob, tomb);
    table.answerOnly('bridge');

    expect(refused.code).toBe('cardActionLimitReached');
    expect(whereIs(table, bob)).toBe(bridge);
  });

  it('offers alice the action in a standalone game that doesn’t know who has rope', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          tomb,
          cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.tombOfTheAncients),
          { revealed: true },
        )
        .withLocation(stairs, blankLocation('stairs'), { revealed: true })
        .withConnection(tomb, stairs)
        .withInvestigator(alice, { locationId: tomb })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, tomb);

    expect(whereIs(table, alice)).toBe(stairs);
  });

  it('refuses alice the action when only bob, who has left for the stairs, has rope', () => {
    const table = aliceInTheTomb({ alice: [], bob: [rope] });
    table.endTurn(alice);
    table.startTurn(bob);
    table.moveTo(bob, stairs);
    table.endTurn(bob);
    while (table.state.meta.round === 1 || table.state.meta.phase !== 'investigation')
      table.nextPhase();
    table.startTurn(alice);

    expect(rejectionOf(() => table.useCardAction(alice, tomb)).code).toBe(
      'cardActionConditionUnmet',
    );
  });
});

describe('Return to Grand Chamber', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const grandChamber = instanceId('grand_chamber');
  const { map } = FORGOTTEN_AGE_SUPPLIES;

  /** Alice on her turn in the Grand Chamber with bob; it holds `clues`. */
  const aliceInTheGrandChamber = ({
    carrying,
    clues,
  }: {
    carrying: Parameters<typeof logCarrying>[0];
    clues: number;
  }) =>
    PlayTable.start(
      newGame()
        .withLocation(
          grandChamber,
          cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.grandChamber),
          { revealed: true, clues },
        )
        .withInvestigator(alice, { locationId: grandChamber })
        .withInvestigator(bob, { locationId: grandChamber })
        .withCampaign(logCarrying(carrying))
        .withTurnOf(alice),
    );

  it('is worth 1 victory point instead of its vengeance after alice’s action, who has a map, and refuses bob the same action the round after', () => {
    const table = aliceInTheGrandChamber({ carrying: { alice: [map], bob: [map] }, clues: 0 });
    expect(table.board).toMatchObject({ victoryPoints: 0, vengeancePoints: 1 });

    table.useCardAction(alice, grandChamber);

    expect(table.board).toMatchObject({ victoryPoints: 1, vengeancePoints: 0 });
    expect(table.board.investigator(alice).actions).toBe(2);
    bobsTurnInRoundTwo(table);
    expect(table.board).toMatchObject({ victoryPoints: 1, vengeancePoints: 0 });
    expect(rejectionOf(() => table.useCardAction(bob, grandChamber)).code).toBe(
      'cardActionLimitReached',
    );
  });

  it.each([
    {
      gives: 'both investigators 1 experience and no vengeance',
      when: 'after alice took its action',
      takesIt: true,
      brings: ['AwardXp 1', 'AwardXp 1'],
    },
    {
      gives: '1 vengeance and no experience',
      when: 'when nobody took its action',
      takesIt: false,
      brings: [`${FORGOTTEN_AGE_STORY.yigsFury}: 1`],
    },
  ])('gives $gives in resolution 1 $when', ({ takesIt, brings }) => {
    const table = aliceInTheGrandChamber({ carrying: { alice: [map], bob: [] }, clues: 0 });
    if (takesIt) table.useCardAction(alice, grandChamber);
    for (const investigatorId of [bob, alice])
      table.play({ type: 'Resign', investigatorId, immediately: true });

    const changes = campaign.proposeResolution(table.ctx, table.state, doomOfEztliResolutions, {
      kind: 'resolution',
      id: DOOM_OF_EZTLI_RESOLUTIONS.relicRecovered,
    });

    expect(table.state.meta.ended).toBe(true);
    expect(
      resolutionSummary(changes).filter(
        (line) => line.startsWith('AwardXp') || line.startsWith(FORGOTTEN_AGE_STORY.yigsFury),
      ),
    ).toEqual(brings);
  });

  it('offers alice its action in a standalone game that doesn’t know who has a map', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          grandChamber,
          cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.grandChamber),
          { revealed: true, clues: 0 },
        )
        .withInvestigator(alice, { locationId: grandChamber })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, grandChamber);

    expect(table.board.victoryPoints).toBe(1);
  });

  it.each([
    { reason: 'when only bob has a map', carrying: { alice: [], bob: [map] }, clues: 0 },
    {
      reason: 'with a clue there, though she has a map',
      carrying: { alice: [map], bob: [] },
      clues: 1,
    },
  ])('refuses alice its action $reason', ({ carrying, clues }) => {
    const table = aliceInTheGrandChamber({ carrying, clues });

    expect(rejectionOf(() => table.useCardAction(alice, grandChamber)).code).toBe(
      'cardActionConditionUnmet',
    );
  });
});

describe('Throne Room', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const throneRoom = instanceId('throne_room');
  const { mysteriousScepter } = RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES;

  /** A campaign game: alice on her turn in the Throne Room with bob, which holds `clues` and `doom`. */
  const aliceAtTheThrone = ({ clues, doom }: { clues: number; doom: number }) =>
    PlayTable.start(
      newGame()
        .withLocation(
          throneRoom,
          cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.throneRoom),
          { revealed: true, clues, doom },
        )
        .withInvestigator(alice, { locationId: throneRoom })
        .withInvestigator(bob, { locationId: throneRoom })
        .withCampaign(logCarrying({ alice: [], bob: [] }))
        .withTurnOf(alice),
    );

  it('counts its Vengeance 1 while it holds doom', () => {
    expect(aliceAtTheThrone({ clues: 1, doom: 1 }).board.vengeancePoints).toBe(1);
  });

  it('records the mysterious scepter in alice’s supplies for her action, and refuses bob the same action the round after', () => {
    const table = aliceAtTheThrone({ clues: 0, doom: 0 });

    table.useCardAction(alice, throneRoom);

    expect(table.state.campaign?.investigators).toMatchObject([
      { name: 'alice', supplies: { [mysteriousScepter]: 1 } },
      { name: 'bob', supplies: {} },
    ]);
    expect(table.board.investigator(alice).actions).toBe(2);
    bobsTurnInRoundTwo(table);
    expect(rejectionOf(() => table.useCardAction(bob, throneRoom)).code).toBe(
      'cardActionLimitReached',
    );
  });

  it.each([
    { holding: 'a clue', clues: 1, doom: 0 },
    { holding: 'a doom', clues: 0, doom: 1 },
  ])('refuses alice its action while it holds $holding', ({ clues, doom }) => {
    const table = aliceAtTheThrone({ clues, doom });

    expect(rejectionOf(() => table.useCardAction(alice, throneRoom)).code).toBe(
      'cardActionConditionUnmet',
    );
  });
});

describe('Sealed Passage', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const passage = instanceId('sealed_passage');
  const chamber = instanceId('chamber_of_time');
  const actOne = instanceId('act_one');
  const actTwo = instanceId('act_two');
  const actThree = instanceId('act_three');
  const exploration = scenarioDeck(explorationDeck);
  const { keyOfEztli } = RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES;

  /**
   * Alice on her turn with bob in the Sealed Passage in act 1, whose reverse side would put a
   * vengeful act 1 into the victory display; the Chamber of Time is in `chamberIn`.
   */
  const passageTable = (chamberIn: Zone) =>
    newGame()
      .withScenarioDecks([explorationDeck])
      .withLocation(
        passage,
        cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.sealedPassage),
        { revealed: true, map: TEMPLE_RUINS },
      )
      .withCard(
        chamber,
        cardIn(returnToTheDoomOfEztliCards, RETURN_TO_THE_DOOM_OF_EZTLI_CODES.chamberOfTime),
        chamberIn,
      )
      .withAct(
        actOne,
        blankAct('act_one', {
          stage: { number: 1 },
          abilities: [whenAdvanced(move(self(), victoryDisplay))],
        }),
      )
      .withAct(actTwo, blankAct('act_two', { stage: { number: 2 } }))
      .withAct(actThree, blankAct('act_three', { stage: { number: 3 } }))
      .withInvestigator(alice, { locationId: passage })
      .withInvestigator(bob, { locationId: passage })
      .withTurnOf(alice);
  const aliceHasTheKey = logCarrying({ alice: [keyOfEztli], bob: [] });

  it.each([
    { chamberIn: setAside, where: 'set aside' },
    { chamberIn: exploration, where: 'in the exploration deck' },
  ])(
    'puts the Chamber of Time, $where, into play with its 4 clues and 1 doom and skips to act 2 for alice’s action',
    ({ chamberIn }) => {
      const table = PlayTable.start(passageTable(chamberIn).withCampaign(aliceHasTheKey));

      table.useCardAction(alice, passage);

      expect(table.state.cards[chamber]).toMatchObject({
        zone: { kind: 'location', mapId: TEMPLE_RUINS },
        faceUp: true,
        tokens: { clue: 4, doom: 1 },
      });
      expect(table.state.act.current).toBe(actTwo);
      expect(table.state.cards[actOne]?.zone).toEqual({ kind: 'outOfGame' });
      expect(table.board.investigator(alice).actions).toBe(2);
    },
  );

  it('connects the passage and the chamber both ways until act 2 is over', () => {
    const table = PlayTable.start(passageTable(setAside).withCampaign(aliceHasTheKey));

    table.useCardAction(alice, passage);
    table.moveTo(alice, chamber);
    table.moveTo(alice, passage);
    bobsTurnInRoundTwo(table);
    expect(neighbours(table.ctx, table.state, passage)).toEqual([chamber]);
    table.play({ type: 'Advance', deck: 'act' });

    expect(neighbours(table.ctx, table.state, passage)).toEqual([]);
  });

  it('stays in act 2 when alice takes its action there, and still finds the chamber', () => {
    const table = PlayTable.start(passageTable(exploration).withCampaign(aliceHasTheKey));
    table.play({ type: 'Advance', deck: 'act' });

    table.useCardAction(alice, passage);

    expect(table.state.act.current).toBe(actTwo);
    expect(neighbours(table.ctx, table.state, passage)).toEqual([chamber]);
  });

  it('shuffles the exploration deck it searched', () => {
    const table = PlayTable.start(
      passageTable(setAside)
        .withCard(instanceId('snake_pit'), blankLocation('snake_pit'), exploration)
        .withCard(instanceId('throne_room'), blankLocation('throne_room'), exploration)
        .withCampaign(aliceHasTheKey),
    );

    table.useCardAction(alice, passage);

    expect(table.events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: exploration }),
    );
  });

  it('connects the passage to a chamber already in play', () => {
    const chamberOnTheMap: Zone = { kind: 'location', mapId: TEMPLE_RUINS };
    const table = PlayTable.start(passageTable(chamberOnTheMap).withCampaign(aliceHasTheKey));

    table.useCardAction(alice, passage);

    expect(neighbours(table.ctx, table.state, passage)).toEqual([chamber]);
  });

  it('lets alice take its action in a standalone game that doesn’t know who has the key', () => {
    const table = PlayTable.start(passageTable(setAside));

    table.useCardAction(alice, passage);

    expect(neighbours(table.ctx, table.state, passage)).toEqual([chamber]);
  });

  it('refuses alice its action when only bob has the Key of Eztli', () => {
    const bobHasTheKey = logCarrying({ alice: [], bob: [keyOfEztli] });
    const table = PlayTable.start(passageTable(setAside).withCampaign(bobHasTheKey));

    expect(rejectionOf(() => table.useCardAction(alice, passage)).code).toBe(
      'cardActionConditionUnmet',
    );
  });

  it('refuses bob, who has the key too, its action the round after alice took it', () => {
    const bothHaveTheKey = logCarrying({ alice: [keyOfEztli], bob: [keyOfEztli] });
    const table = PlayTable.start(passageTable(setAside).withCampaign(bothHaveTheKey));

    table.useCardAction(alice, passage);
    bobsTurnInRoundTwo(table);

    expect(rejectionOf(() => table.useCardAction(bob, passage)).code).toBe(
      'cardActionLimitReached',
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
