import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  encounterDeck,
  encounterDiscard,
  engagedWith,
  effectiveValue,
  explore,
  explorationDeck,
  instanceId,
  investigatorId,
  mapId,
  neighbours,
  newGame,
  placeLocation,
  PlayTable,
  scenarioDeck,
  setAside,
  type GameState,
  type InstanceId,
  type EngineContext,
  type GameBuilder,
} from '@arkham/engine';
import {
  answer,
  cardIn,
  cluesAndDoomOn,
  pendingIds,
  stateAfter,
  tokensOf,
  logCarrying,
} from '@arkham/engine/test/utils';
import {
  ANCIENT_HALL_DECISION,
  BURIAL_PIT_DECISION,
  ENTRYWAY_DECISION,
  INTO_THE_RUINS_DECISION,
  SECRET_PASSAGE_DECISION,
  DOOM_OF_EZTLI_CODES,
  doomOfEztliCards,
} from './cards';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';

describe('Burial Pit', () => {
  const alice = investigatorId('alice');
  const camp = instanceId('camp');
  const burialPit = instanceId('burial_pit');
  /**
   * Alice at a camp printing Burial Pit's triangle explored and found it; she puts it onto the
   * map, which asks her what it costs. Three blank treacheries wait in the encounter deck, the
   * third so the deck never runs out.
   */
  const placed = (): { context: EngineContext; state: GameState } => {
    const { context, state } = newGame()
      .withLocation(camp, blankLocation('camp', { symbol: 'star', connectsTo: ['triangle'] }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withCard(instanceId('top_card'), blankTreachery('top_card'), encounterDeck)
      .withCard(instanceId('second_card'), blankTreachery('second_card'), encounterDeck)
      .withCard(instanceId('deck_card'), blankTreachery('deck_card'), encounterDeck)
      .withCard(
        burialPit,
        cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.burialPit),
        scenarioDeck(explorationDeck),
      )
      .start();
    return {
      context,
      state: stateAfter(
        context,
        state,
        explore(alice, explorationDeck),
        placeLocation(burialPit, mapId('main'), { column: 1, row: 0 }),
      ),
    };
  };

  it('asks alice, who put it into play by exploring, to draw or place doom', () => {
    const { state } = placed();

    expect(pendingIds(state)).toEqual([BURIAL_PIT_DECISION]);
  });

  it('moves alice into Burial Pit before asking', () => {
    const { state } = placed();

    expect(state.investigators.find(({ id }) => id === alice)?.locationId).toBe(burialPit);
  });

  it.each([
    { optionId: 'doom', doom: 2, drawn: [] },
    { optionId: 'mixed', doom: 1, drawn: ['top_card'] },
    { optionId: 'draw', doom: 0, drawn: ['top_card', 'second_card'] },
  ])(
    'places $doom doom on Burial Pit and draws $drawn when alice picks $optionId',
    ({ optionId, doom, drawn }) => {
      const { context, state } = placed();

      const after = stateAfter(context, state, answer(BURIAL_PIT_DECISION, optionId));
      const drawnCards = ['top_card', 'second_card'].filter(
        (id) => after.cards[instanceId(id)]?.zone.kind !== 'encounterDeck',
      );

      expect(after.cards[burialPit]?.tokens.doom ?? 0).toBe(doom);
      expect(drawnCards).toEqual(drawn);
    },
  );
});

describe('Ancient Hall', () => {
  const alice = investigatorId('alice');
  const ancientHall = instanceId('ancient_hall');
  /**
   * Alice in Ancient Hall, which holds `clues` clues; she ends her turn and the round runs to its
   * end, where she holds `resources` resources (one fewer to start with, as the upkeep phase gives
   * her 1).
   */
  const roundEndedWith = ({ clues, resources }: { clues: number; resources: number }) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(ancientHall, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.ancientHall), {
          revealed: true,
          clues,
        })
        .withInvestigator(alice, { locationId: ancientHall, tokens: { resource: resources - 1 } }),
    );
    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();
    return table;
  };

  it('asks the lead whether to flip a clue or have alice, holding 3 resources, cancel it', () => {
    const table = roundEndedWith({ clues: 2, resources: 3 });

    expect(pendingIds(table.state)).toEqual([ANCIENT_HALL_DECISION]);
  });

  it.each([
    { pick: 'flip', hall: { clue: 1, doom: 1 }, resourcesLeft: 3 },
    { pick: 'cancel', hall: { clue: 2, doom: 0 }, resourcesLeft: 0 },
  ])(
    'leaves $hall on Ancient Hall and alice $resourcesLeft resources when the lead picks $pick',
    ({ pick, hall, resourcesLeft }) => {
      const table = roundEndedWith({ clues: 2, resources: 3 });

      table.answerDecision(ANCIENT_HALL_DECISION, `scenario.theDoomOfEztli.ancientHall.${pick}`);

      expect(cluesAndDoomOn(table.state, ancientHall)).toEqual(hall);
      expect(tokensOf(table.state, alice).resource).toBe(resourcesLeft);
    },
  );

  it('flips a clue without asking when alice holds only 2 resources', () => {
    const table = roundEndedWith({ clues: 2, resources: 2 });

    expect(pendingIds(table.state)).toEqual([]);
    expect(cluesAndDoomOn(table.state, ancientHall)).toEqual({ clue: 1, doom: 1 });
  });

  it('does nothing when the hall holds no clue', () => {
    const table = roundEndedWith({ clues: 0, resources: 3 });

    expect(pendingIds(table.state)).toEqual([]);
    expect(cluesAndDoomOn(table.state, ancientHall)).toEqual({ clue: 0, doom: 0 });
  });
});

describe('Grand Chamber', () => {
  const alice = investigatorId('alice');
  const grandChamber = instanceId('grand_chamber');

  it('flips its only clue to doom before alice, passing by 1, can discover it', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(grandChamber, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.grandChamber), {
          revealed: true,
          clues: 1,
        })
        .withInvestigator(alice, { locationId: grandChamber })
        .withTurnOf(alice),
    );

    table.investigate(alice, { result: { succeededBy: 1 } });

    expect(cluesAndDoomOn(table.state, grandChamber)).toEqual({ clue: 0, doom: 1 });
    expect(tokensOf(table.state, alice).clue).toBe(0);
  });
});

describe('Secret Passage', () => {
  const alice = investigatorId('alice');
  const hall = instanceId('hall');
  const secretPassage = instanceId('secret_passage');
  const bob = investigatorId('bob');
  const { rope } = FORGOTTEN_AGE_SUPPLIES;
  /**
   * Alice in a hall next to the revealed Secret Passage, where bob is, moves in on her turn, in the
   * game `played` makes of the table: a standalone one that doesn't know their supplies unless given.
   */
  const aliceEntered = (played: (table: GameBuilder) => GameBuilder = (table) => table) => {
    const table = PlayTable.start(
      played(
        newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withLocation(
            secretPassage,
            cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.secretPassage),
            {
              revealed: true,
            },
          )
          .withConnection(hall, secretPassage)
          .withInvestigator(alice, { locationId: hall })
          .withInvestigator(bob, { locationId: secretPassage })
          .withTurnOf(alice),
      ),
    );
    table.moveTo(alice, secretPassage);
    return table;
  };

  it('asks alice, who entered it, to take wounds, place doom or show a rope', () => {
    const table = aliceEntered();

    expect(pendingIds(table.state)).toEqual([SECRET_PASSAGE_DECISION]);
  });

  it('gives alice 1 damage and 1 horror when she picks the wounds', () => {
    const table = aliceEntered();

    table.answerDecision(SECRET_PASSAGE_DECISION, 'scenario.theDoomOfEztli.secretPassage.wounds');
    table.takeWounds(alice);

    expect(tokensOf(table.state, alice)).toMatchObject({ damage: 1, horror: 1 });
    expect(cluesAndDoomOn(table.state, secretPassage).doom).toBe(0);
  });

  it.each([
    { pick: 'doom', doom: 1 },
    { pick: 'rope', doom: 0 },
  ])('places $doom doom on it and no wounds on alice when she picks $pick', ({ pick, doom }) => {
    const table = aliceEntered();

    table.answerDecision(SECRET_PASSAGE_DECISION, `scenario.theDoomOfEztli.secretPassage.${pick}`);

    expect(cluesAndDoomOn(table.state, secretPassage).doom).toBe(doom);
    expect(tokensOf(table.state, alice)).toMatchObject({ damage: 0, horror: 0 });
  });

  it.each([
    { carrier: 'alice', carrying: { alice: [rope], bob: [] } },
    { carrier: 'bob, who is there,', carrying: { alice: [], bob: [rope] } },
  ])('does nothing to alice when $carrier has a rope by the campaign log', ({ carrying }) => {
    const table = aliceEntered((game) => game.withCampaign(logCarrying(carrying)));

    expect(table.state.pending).toEqual([]);
    expect(cluesAndDoomOn(table.state, secretPassage).doom).toBe(0);
  });

  it('asks alice for wounds or doom, not for a rope, when only carol, back in the hall, has one by the campaign log', () => {
    const table = aliceEntered((game) =>
      game
        .withInvestigator(investigatorId('carol'), { locationId: hall })
        .withCampaign(logCarrying({ alice: [], bob: [], carol: [rope] })),
    );

    expect(table.state.pending).toMatchObject([
      { id: SECRET_PASSAGE_DECISION, options: [{ id: 'wounds' }, { id: 'doom' }] },
    ]);
  });
});

describe('Chamber of Time', () => {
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
      .withCard(relicOfAges, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.relicOfAges), setAside)
      .withCard(
        chamberOfTime,
        cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.chamberOfTime),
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

describe('Harbinger of Valusia', () => {
  const alice = investigatorId('alice');
  const ancientHall = instanceId('ancient_hall');
  const harbinger = instanceId('harbinger');

  /** Alice alone at the Ancient Hall, engaged with the Harbinger (health 10 for her), which holds `tokens`. */
  const aliceFacingTheHarbinger = (tokens: { resource: number; damage: number }) =>
    PlayTable.start(
      newGame()
        .withLocation(ancientHall, blankLocation('Ancient Hall'), { revealed: true })
        .withInvestigator(alice, { locationId: ancientHall })
        .withCard(
          harbinger,
          cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.harbingerOfValusia),
          engagedWith(alice),
          { tokens },
        )
        .withTurnOf(alice),
    );

  it.each([
    { action: 'attacks', act: (table: PlayTable) => table.fight(alice, harbinger) },
    { action: 'evades', act: (table: PlayTable) => table.evade(alice, harbinger) },
  ])('takes 1 resource after alice successfully $action it', ({ act }) => {
    const table = aliceFacingTheHarbinger({ resource: 0, damage: 0 });

    act(table);

    expect(table.state.cards[harbinger]?.tokens.resource).toBe(1);
  });

  it('takes no resource when alice fails to evade it', () => {
    const table = aliceFacingTheHarbinger({ resource: 0, damage: 0 });

    table.evade(alice, harbinger, { result: 'fail' });

    expect(table.state.cards[harbinger]?.tokens.resource ?? 0).toBe(0);
  });

  it('vanishes with its 3 damage, without the attack’s damage or its resources, at its second resource for alice alone', () => {
    const table = aliceFacingTheHarbinger({ resource: 1, damage: 3 });

    table.fight(alice, harbinger);

    expect(table.state.cards[harbinger]).toMatchObject({ zone: setAside, tokens: { damage: 3 } });
    expect(table.state.cards[harbinger]?.tokens.resource ?? 0).toBe(0);
  });

  it('vanishes instead of being defeated by alice’s 3-damage attack on its last 3 health', () => {
    const table = aliceFacingTheHarbinger({ resource: 1, damage: 7 });

    table.fight(alice, harbinger, { damage: 3 });

    expect(table.state.cards[harbinger]).toMatchObject({ zone: setAside, tokens: { damage: 7 } });
  });

  it('retaliates while exhausted when alice fails to attack it', () => {
    const table = aliceFacingTheHarbinger({ resource: 0, damage: 0 });
    table.play({ type: 'ExhaustCard', cardId: harbinger });

    table.fight(alice, harbinger, { result: 'fail' });

    expect(table.state.pending.map(({ id }) => id)).toEqual([`retaliate:${harbinger}`]);
  });
});

describe('Underground Ruins', () => {
  const alice = investigatorId('alice');
  const undergroundRuins = instanceId('underground_ruins');
  const harbinger = instanceId('harbinger');

  it('takes 1 doom as the Harbinger engaged with alice there vanishes', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          undergroundRuins,
          cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.undergroundRuins),
          { revealed: true },
        )
        .withInvestigator(alice, { locationId: undergroundRuins })
        .withCard(
          harbinger,
          cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.harbingerOfValusia),
          engagedWith(alice),
          { tokens: { resource: 1 } },
        )
        .withTurnOf(alice),
    );

    table.evade(alice, harbinger);

    expect(table.state.cards[harbinger]?.zone).toEqual(setAside);
    expect(cluesAndDoomOn(table.state, undergroundRuins).doom).toBe(1);
  });
});

describe('Entryway', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const entryway = instanceId('entryway');
  const topTrap = instanceId('top_trap');
  const sidePassage = instanceId('side_passage');
  const thirdTrap = instanceId('third_trap');

  /**
   * Alice, at the Entryway with bob, takes its torches action. The exploration deck holds, from the top, a
   * treachery, a location and another treachery. The game is the one `played` makes of the table, a
   * standalone one that doesn't know her supplies unless given.
   */
  const aliceChecksForTorches = (
    played: (table: GameBuilder) => GameBuilder = (table) => table,
  ) => {
    const table = PlayTable.start(
      played(
        newGame()
          .withLocation(entryway, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.entryway), {
            revealed: true,
          })
          .withInvestigator(alice, { locationId: entryway })
          .withInvestigator(bob, { locationId: entryway })
          .withScenarioDecks([explorationDeck])
          .withCard(topTrap, blankTreachery('top_trap'), scenarioDeck(explorationDeck))
          .withCard(sidePassage, blankLocation('side_passage'), scenarioDeck(explorationDeck))
          .withCard(thirdTrap, blankTreachery('third_trap'), scenarioDeck(explorationDeck))
          .withTurnOf(alice),
      ),
    );
    table.useCardAction(alice, entryway, 1);
    return table;
  };

  it('discards only the treachery among the top 2 cards when alice has torches, then shuffles the exploration deck', () => {
    const table = aliceChecksForTorches();

    table.answerDecision(ENTRYWAY_DECISION, 'scenario.theDoomOfEztli.entryway.torches');

    expect(table.state.cards[topTrap]?.zone).toEqual(encounterDiscard);
    expect(table.state.cards[sidePassage]?.zone).toEqual(scenarioDeck(explorationDeck));
    expect(table.state.cards[thirdTrap]?.zone).toEqual(scenarioDeck(explorationDeck));
    expect(table.events.at(-1)).toMatchObject({
      type: 'DeckShuffled',
      zone: scenarioDeck(explorationDeck),
    });
  });

  it('discards nothing but still shuffles the exploration deck and costs alice the action when she has no torches', () => {
    const table = aliceChecksForTorches();

    table.answerDecision(ENTRYWAY_DECISION, 'scenario.theDoomOfEztli.entryway.none');

    expect(table.state.cards[topTrap]?.zone).toEqual(scenarioDeck(explorationDeck));
    expect(table.events.at(-1)).toMatchObject({
      type: 'DeckShuffled',
      zone: scenarioDeck(explorationDeck),
    });
    expect(table.board.investigator(alice).actions).toBe(2);
  });

  const { torches } = FORGOTTEN_AGE_SUPPLIES;
  it.each([
    {
      does: 'discards the treachery',
      carrier: 'alice',
      carrying: { alice: [torches], bob: [] },
      topTrapIn: encounterDiscard,
    },
    {
      does: 'discards nothing',
      carrier: 'only bob',
      carrying: { alice: [], bob: [torches] },
      topTrapIn: scenarioDeck(explorationDeck),
    },
  ])(
    '$does without asking when $carrier has torches by the campaign log, and shuffles the exploration deck',
    ({ carrying, topTrapIn }) => {
      const table = aliceChecksForTorches((game) => game.withCampaign(logCarrying(carrying)));

      expect(table.state.pending).toEqual([]);
      expect(table.state.cards[topTrap]?.zone).toEqual(topTrapIn);
      expect(table.events.at(-1)).toMatchObject({
        type: 'DeckShuffled',
        zone: scenarioDeck(explorationDeck),
      });
    },
  );
});

describe('Escape the Ruins, act 3, its line of locations', () => {
  const chamberOfTime = instanceId('chamber_of_time');
  const hall = instanceId('hall');
  const entryway = instanceId('entryway');
  /**
   * Act 3 in play and the locations laid out in a line, the Chamber of Time left, a hall in the
   * middle and the Entryway right, a card step of gap before it; the Chamber of Time and the
   * Entryway print a connection to each other, the hall none.
   */
  const inALine = () =>
    newGame()
      .withAct(
        instanceId('escape_the_ruins'),
        cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.escapeTheRuins),
      )
      .withLocation(
        chamberOfTime,
        blankLocation('chamber_of_time', { symbol: 'hourglass', connectsTo: ['circle'] }),
        { revealed: true, at: { column: 0, row: 0 } },
      )
      .withLocation(hall, blankLocation('hall', { symbol: 'square' }), {
        revealed: true,
        at: { column: 3, row: 0 },
      })
      .withLocation(
        entryway,
        blankLocation('entryway', { symbol: 'circle', connectsTo: ['hourglass'] }),
        { revealed: true, at: { column: 9, row: 0 } },
      )
      .start();

  it.each([
    { from: chamberOfTime, connected: [hall] },
    { from: hall, connected: [chamberOfTime, entryway] },
    { from: entryway, connected: [hall] },
  ])('connects $from only to its neighbours in the line: $connected', ({ from, connected }) => {
    const { context, state } = inALine();

    expect([...neighbours(context, state, from)].sort()).toEqual([...connected].sort());
  });
});

describe('Something Stirs…, agenda 1', () => {
  const alice = investigatorId('alice');
  const hall = instanceId('hall');
  const ruins = instanceId('ruins');
  const harbinger = instanceId('harbinger');

  /**
   * Alice in the hall, with `ruinsDoom` doom on the ruins and 1 on the hall; the Harbinger waits
   * set aside and The Temple Warden comes next.
   */
  const advanced = (ruinsDoom: number) => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true, doom: 1 })
      .withLocation(ruins, blankLocation('ruins'), { revealed: true, doom: ruinsDoom })
      .withInvestigator(alice, { locationId: hall })
      .withAgenda(
        instanceId('something_stirs'),
        cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.somethingStirs),
      )
      .withAgenda(
        instanceId('the_temple_warden'),
        cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.theTempleWarden),
      )
      .withCard(
        harbinger,
        cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.harbingerOfValusia),
        setAside,
      )
      .start();
    return { context, state: stateAfter(context, state, { type: 'Advance', deck: 'agenda' }) };
  };

  it('spawns the set-aside Harbinger in the ruins, which hold the most doom, as it advances', () => {
    const { state } = advanced(2);

    expect(state.cards[harbinger]?.zone).toEqual({ kind: 'atLocation', locationId: ruins });
  });

  it('asks the lead where the Harbinger spawns when the hall and the ruins hold 1 doom each', () => {
    const { context, state } = advanced(1);
    expect(state.pending).toMatchObject([{ decider: { kind: 'lead' } }]);

    const spawned = stateAfter(context, state, answer(pendingIds(state)[0]!, hall));

    expect(spawned.cards[harbinger]?.zone).toEqual(engagedWith(alice));
  });
});

describe('Into the Ruins and Magic and Science, acts 1 and 2', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const camp = instanceId('camp');
  const chamberOfTime = instanceId('chamber_of_time');
  const relicOfAges = instanceId('relic_of_ages');
  const intoTheRuins = instanceId('into_the_ruins');

  /** Alice, the lead, in the Chamber of Time, which holds the Relic of Ages; bob is at `bobAt`. */
  const inTheChamber = (
    played: (table: GameBuilder) => GameBuilder = (table) => table,
    bobAt = chamberOfTime,
  ) =>
    played(newGame())
      .withLocation(camp, blankLocation('camp'), { revealed: true })
      .withLocation(chamberOfTime, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.chamberOfTime), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: chamberOfTime })
      .withInvestigator(bob, { locationId: bobAt })
      .withAct(intoTheRuins, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.intoTheRuins))
      .withAct(
        instanceId('magic_and_science'),
        cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.magicAndScience),
      )
      .withAct(
        instanceId('escape_the_ruins'),
        cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.escapeTheRuins),
      )
      .withCard(relicOfAges, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.relicOfAges), {
        kind: 'attachedTo',
        hostId: chamberOfTime,
      })
      .start();

  it.each([
    { answered: 'chalk', zone: { kind: 'outOfGame' } },
    { answered: 'none', zone: { kind: 'victoryDisplay' } },
  ])(
    'puts act 1 in $zone.kind when the lead answers $answered about the chalk',
    ({ answered, zone }) => {
      const { context, state } = inTheChamber();

      const advanced = stateAfter(
        context,
        state,
        { type: 'Advance', deck: 'act' },
        answer(INTO_THE_RUINS_DECISION, answered),
      );

      expect(advanced.cards[intoTheRuins]?.zone).toEqual(zone);
    },
  );

  it.each([
    {
      carrier: 'bob, at the camp,',
      bobs: [FORGOTTEN_AGE_SUPPLIES.chalk],
      zone: { kind: 'outOfGame' },
    },
    { carrier: 'nobody', bobs: [], zone: { kind: 'victoryDisplay' } },
  ])(
    'puts act 1 in $zone.kind without asking when $carrier has chalk by the campaign log',
    ({ bobs, zone }) => {
      const { context, state } = inTheChamber(
        (game) => game.withCampaign(logCarrying({ alice: [], bob: bobs })),
        camp,
      );

      const advanced = stateAfter(context, state, { type: 'Advance', deck: 'act' });

      expect(advanced.pending).toEqual([]);
      expect(advanced.cards[intoTheRuins]?.zone).toEqual(zone);
    },
  );

  it('gives the Relic of Ages to bob, whom the lead chooses in the Chamber of Time, as act 2 advances', () => {
    const { context, state } = inTheChamber();
    const atActTwo = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'act' },
      answer(INTO_THE_RUINS_DECISION, 'none'),
      { type: 'Advance', deck: 'act' },
    );

    expect(atActTwo.pending).toMatchObject([{ decider: { kind: 'lead' } }]);

    const advanced = stateAfter(context, atActTwo, answer(pendingIds(atActTwo)[0]!, bob));

    expect(advanced.cards[relicOfAges]?.zone).toEqual({ kind: 'playArea', investigatorId: bob });
  });

  it('lays the locations out from the Chamber of Time to the Entryway by their doom as act 2 advances, each connected to its neighbours', () => {
    const entryway = instanceId('entryway');
    const pit = instanceId('pit');
    const table = PlayTable.start(
      newGame()
        .withLocation(entryway, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.entryway), {
          revealed: true,
          at: { column: 6, row: 0 },
        })
        .withLocation(pit, blankLocation('pit'), { doom: 2, at: { column: 6, row: 3 } })
        .withLocation(camp, blankLocation('camp'), { doom: 1, at: { column: 3, row: 3 } })
        .withLocation(chamberOfTime, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.chamberOfTime), {
          revealed: true,
          at: { column: 0, row: 3 },
        })
        .withInvestigator(alice, { locationId: chamberOfTime })
        .withAct(
          instanceId('magic_and_science'),
          cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.magicAndScience),
        )
        .withAct(
          instanceId('escape_the_ruins'),
          cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.escapeTheRuins),
        ),
    );

    table.play({ type: 'Advance', deck: 'act' });

    expect(neighbours(table.ctx, table.state, chamberOfTime)).toEqual([camp]);
    expect(neighbours(table.ctx, table.state, camp)).toEqual([chamberOfTime, pit]);
    expect(neighbours(table.ctx, table.state, pit)).toEqual([camp, entryway]);
  });

  it('advances act 2 without a line when the players advance it with the Chamber of Time still in the exploration deck', () => {
    const entryway = instanceId('entryway');
    const escapeTheRuins = instanceId('escape_the_ruins');
    const table = PlayTable.start(
      newGame()
        .withScenarioDecks([explorationDeck])
        .withLocation(entryway, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.entryway), {
          revealed: true,
        })
        .withCard(
          chamberOfTime,
          cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.chamberOfTime),
          scenarioDeck(explorationDeck),
        )
        .withInvestigator(alice, { locationId: entryway })
        .withAct(
          instanceId('magic_and_science'),
          cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.magicAndScience),
        )
        .withAct(escapeTheRuins, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.escapeTheRuins)),
    );

    table.play({ type: 'Advance', deck: 'act' });

    expect(table.state.act.current).toBe(escapeTheRuins);
  });
});

describe('Escape the Ruins, act 3, its evade for Serpents', () => {
  const alice = investigatorId('alice');
  const hall = instanceId('hall');
  const harbinger = instanceId('harbinger');
  const ghoul = instanceId('ghoul');
  const undergroundRuins = instanceId('underground_ruins');

  /**
   * Act 3 in play, alice in the hall, the Harbinger (evade 3) and a ghoul (evade 2) in the parlor
   * or, with `ghoulIn`, the ghoul in Underground Ruins (Vengeance 1, counted while an enemy is
   * there), and a card worth `vengeance` vengeance points in the victory display.
   */
  const withVengeance = (vengeance: number, ghoulIn: InstanceId = instanceId('parlor')) =>
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(instanceId('parlor'), blankLocation('parlor'), { revealed: true })
      .withLocation(
        undergroundRuins,
        cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.undergroundRuins),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: hall })
      .withAct(
        instanceId('escape_the_ruins'),
        cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.escapeTheRuins),
      )
      .withCard(harbinger, cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.harbingerOfValusia), {
        kind: 'atLocation',
        locationId: instanceId('parlor'),
      })
      .withCard(ghoul, blankEnemy('ghoul', { evade: 2 }), {
        kind: 'atLocation',
        locationId: ghoulIn,
      })
      .withCard(
        instanceId('card_worth_vengeance'),
        blankEnemy('card_worth_vengeance', { vengeance }),
        {
          kind: 'victoryDisplay',
        },
      )
      .start();

  it.each([
    { vengeance: 3, harbingerEvade: 4, ghoulEvade: 2 },
    { vengeance: 2, harbingerEvade: 3, ghoulEvade: 2 },
  ])(
    'gives the Harbinger (evade 3) evade $harbingerEvade and the ghoul (evade 2) $ghoulEvade with $vengeance vengeance points in the victory display',
    ({ vengeance, harbingerEvade, ghoulEvade }) => {
      const { context, state } = withVengeance(vengeance);

      expect(effectiveValue(context, state, state.cards[harbinger]!, 'evade')).toBe(harbingerEvade);
      expect(effectiveValue(context, state, state.cards[ghoul]!, 'evade')).toBe(ghoulEvade);
    },
  );

  it('gives the Harbinger evade 4 with 2 vengeance points in the victory display and the ghoul in Underground Ruins', () => {
    const { context, state } = withVengeance(2, undergroundRuins);

    expect(effectiveValue(context, state, state.cards[harbinger]!, 'evade')).toBe(4);
  });
});
