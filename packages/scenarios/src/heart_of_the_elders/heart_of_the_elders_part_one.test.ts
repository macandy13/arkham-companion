import { describe, expect, it } from 'vitest';
import {
  campaign,
  atLocation,
  attachedTo,
  cardCode,
  cardDbWith,
  dealDamageTo,
  decisionId,
  cardStats,
  emptyState,
  execute,
  explorationDeck,
  gainClues,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  placeLocation,
  placeTokens,
  scenario,
  scenarioDeck,
  skillTestSuggestion,
  threatAreaOf,
  type CampaignLog,
  type CardCode,
  type Difficulty,
  type GameState,
  type InstanceId,
  type InvestigatorId,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  idsIn,
  daisyMember,
  makeCampaignLog,
  rejectionOf,
  cardIn,
  resolutionSummary,
  rolandMember,
  stateAfter,
  takeWounds,
} from '@arkham/engine/test/utils';
import {
  DOOM_OF_EZTLI_CODES,
  FORGOTTEN_AGE_CODES,
  FORGOTTEN_AGE_STORY,
  FORGOTTEN_AGE_SUPPLIES,
  HEART_OF_THE_ELDERS_CODES,
  HEART_OF_THE_ELDERS_RESOLUTIONS,
  heartOfTheEldersCards,
  heartOfTheEldersPartOne,
  heartOfTheEldersPartOneResolutions,
  PILLARS_OF_JUDGMENT,
  doomOfEztliCards,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(heartOfTheEldersCards, zealotInvestigatorCards),
  scenario: heartOfTheEldersPartOne,
};
const codes = HEART_OF_THE_ELDERS_CODES;
const story = FORGOTTEN_AGE_STORY;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const yes = { kind: 'flag', value: true } as const;
const exploration = scenarioDeck(explorationDeck);
const setupKey = (name: string) => `scenario.heartOfTheEldersPartOne.setup.${name}`;
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];

const mouth = instanceId(`${codes.mouthOfKnYan}#1`);
const searchForThePattern = instanceId(`${codes.searchForThePattern}#1`);
const theWingedSerpent = instanceId(`${codes.theWingedSerpent}#1`);
const firstBasilisk = instanceId(`${codes.basilisk}#1`);
const secondBasilisk = instanceId(`${codes.basilisk}#2`);
const timeWrackedWoods = instanceId(`${codes.timeWrackedWoods}#1`);
const heartCard = (code: CardCode) => cardIn(heartOfTheEldersCards, code);

/** The choice of a standalone game that no path is known, so no pillar token waits. */
const noPathKnown = { [setupKey('pathsKnown')]: setupKey('pathsKnown0') };

/** The setup of Roland's and Daisy's game, Roland leading: standalone with no path known without `log`. */
function setupOf(log?: CampaignLog, difficulty: Difficulty = 'standard') {
  return log
    ? scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log })
    : scenario.compileSetup(ctx, { seed: 1, difficulty, investigators, choices: noPathKnown });
}

/** The game once its setup has run, each by-hand setup line marked done. */
function started(log?: CampaignLog, difficulty: Difficulty = 'standard'): GameState {
  const setup = setupOf(log, difficulty);
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    ...(setup.byHand ?? []).map((key) => answer(`setupByHand:${key}`, 'done')),
  );
}

/** The standalone game on a table, its by-hand setup lines marked done. */
function standaloneTable(difficulty: Difficulty = 'standard'): PlayTable {
  const table = PlayTable.setUp(ctx, { seed: 1, difficulty, investigators, choices: noPathKnown });
  for (const line of ['consult', 'fromTheLog'])
    table.play(answer(`setupByHand:${setupKey(line)}`, 'done'));
  return table;
}

/** A campaign log for this scenario with `records`, Roland and Daisy in the team. */
function logWith(records: CampaignLog['story']): CampaignLog {
  return makeCampaignLog({
    investigators: [rolandMember, daisyMember],
    story: records,
    scenarioIds: [heartOfTheEldersPartOne.id],
  });
}

/** Card names in `zone`, sorted. */
function namesIn(state: GameState, zone: Zone): string[] {
  return codesIn(state, zone)
    .map((code) => cardStats(ctx.cards, cardCode(code)).name)
    .sort();
}

const jungleAndTreacheries = [
  'Ants!',
  'Circuitous Trail',
  'Lost in the Wilds',
  'Low on Supplies',
  'Path of Thorns',
  'Pitfall',
  'River Canyon',
  'Rope Bridge',
  "Serpent's Haven",
  'Time-Wracked Woods',
];
const ruins = ['Overgrown Ruins', 'Stone Altar', 'Temple of the Fang'];

describe('Heart of the Elders, Part 1 setup', () => {
  it('puts the Mouth of K’n-yan into play alone, Roland and Daisy there', () => {
    const state = started();

    expect(namesIn(state, { kind: 'location', mapId: PILLARS_OF_JUDGMENT })).toEqual([
      "Mouth of K'n-yan",
    ]);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([mouth, mouth]);
  });

  it('shuffles the six Jungle locations, four treacheries and one of the three Ruins into the exploration deck', () => {
    const deck = namesIn(started(), exploration);
    const ruinsInDeck = deck.filter((name) => ruins.includes(name));

    expect(deck.filter((name) => !ruins.includes(name))).toEqual(jungleAndTreacheries);
    expect(ruinsInDeck).toHaveLength(1);
  });

  it('puts one of the three Ruins into play instead when the investigators mapped out the way forward', () => {
    const state = started(logWith({ [story.mappedOutTheWayForward]: yes }));
    const inPlay = namesIn(state, { kind: 'location', mapId: PILLARS_OF_JUDGMENT });

    expect(namesIn(state, exploration)).toEqual(jungleAndTreacheries);
    expect(inPlay).toHaveLength(2);
    expect(inPlay.filter((name) => ruins.includes(name))).toHaveLength(1);
  });

  it('places 3 pillar tokens on the Mouth of K’n-yan when 3 paths are known', () => {
    const state = started(logWith({ [story.pathsKnown]: { kind: 'count', value: 3 } }));

    expect(state.cards[mouth]?.tokens.resource).toBe(3);
  });

  it('asks the players of a standalone game how many paths are known, from 0 to 5', () => {
    const questions = scenario.setupChoicesOf(heartOfTheEldersPartOne.setup, {
      facts: scenario.setupFacts(heartOfTheEldersPartOne, {
        difficulty: 'standard',
        playerCount: 2,
      }),
      choices: {},
    });

    expect(
      questions.map(({ key, options }) => ({ key, options: options.map((o) => o.key) })),
    ).toEqual([
      {
        key: setupKey('pathsKnown'),
        options: [0, 1, 2, 3, 4, 5].map((paths) => setupKey(`pathsKnown${paths}`)),
      },
    ]);
  });

  it.each<{ paths: number }>([{ paths: 0 }, { paths: 5 }])(
    'places $paths pillar tokens on the Mouth of K’n-yan in a standalone game with $paths paths chosen',
    ({ paths }) => {
      const setup = scenario.compileSetup(ctx, {
        seed: 1,
        difficulty: 'standard',
        investigators,
        choices: { [setupKey('pathsKnown')]: setupKey(`pathsKnown${paths}`) },
      });

      const { state } = execute(ctx, emptyState(), setup);

      expect(state.cards[mouth]?.tokens.resource ?? 0).toBe(paths);
    },
  );

  it('sets aside The Winged Serpent and the four Poisoned weaknesses', () => {
    expect(namesIn(started(), { kind: 'setAside' })).toEqual([
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'The Winged Serpent',
    ]);
  });

  it('builds the encounter deck without the cards the exploration deck took', () => {
    const deck = namesIn(started(), { kind: 'encounterDeck' });

    expect(deck.filter((name) => name === 'Pitfall')).toHaveLength(2);
    expect(deck.filter((name) => name === 'Ants!')).toHaveLength(2);
    expect(deck.filter((name) => name === 'Basilisk')).toHaveLength(2);
    expect(deck).toContain('Poisonous Spores');
    expect(deck).not.toContain('Poisoned');
  });

  it.each([
    { record: story.outOfGasInTheJungle, line: 'noMulligan' },
    { record: story.reachedOpeningTheMaw, line: 'reachedActTwo' },
  ])('asks the players to do $line by hand when the log says $record', ({ record, line }) => {
    expect(setupOf(logWith({ [record]: yes })).byHand).toEqual([
      setupKey('consult'),
      setupKey('fromTheLog'),
      setupKey(line),
    ]);
  });

  it('asks each investigator with a canteen to take 1 clue by hand', () => {
    const withCanteen = makeCampaignLog({
      investigators: [
        { ...rolandMember, supplies: { [FORGOTTEN_AGE_SUPPLIES.canteen]: 1 } },
        daisyMember,
      ],
      scenarioIds: [heartOfTheEldersPartOne.id],
    });

    expect(setupOf(withCanteen).byHand).toEqual([
      setupKey('consult'),
      setupKey('fromTheLog'),
      setupKey('canteenClue'),
    ]);
  });
});

describe('Heart of the Elders, Part 1 acts', () => {
  /** Roland's turn in the investigation phase of the standalone game, at act 2 with `pillars` pillar tokens and 2 clues each. */
  function atActTwo(pillars: number): PlayTable {
    const table = standaloneTable();
    table.play(placeTokens(mouth, 'resource', pillars));
    table.play({ type: 'Advance', deck: 'act' });
    table.play(gainClues(2, roland));
    table.play(gainClues(2, daisy));
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('turns act 1 over into The Winged Serpent at the Mouth of K’n-yan', () => {
    const state = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });

    expect(state.cards[theWingedSerpent]?.zone).toEqual(atLocation(mouth));
    expect(state.cards[searchForThePattern]?.zone).toEqual({ kind: 'outOfGame' });
  });

  it('adds a pillar token for 1 clue from Roland and 1 from Daisy at the Mouth', () => {
    const table = atActTwo(2);

    table.useCardAction(roland, instanceId(`${codes.openingTheMaw}#1`), 0, [
      [roland, 1],
      [daisy, 1],
    ]);

    expect(table.state.cards[mouth]?.tokens.resource).toBe(3);
    expect(table.state.investigators.map(({ tokens }) => tokens.clue)).toEqual([1, 1]);
  });

  it('lets The Winged Serpent, ready and engaged with Roland at the Mouth, make no attack of opportunity as he acts', () => {
    const table = atActTwo(2);
    expect(table.state.cards[theWingedSerpent]).toMatchObject({
      zone: atLocation(mouth),
      exhausted: false,
    });

    table.useCardAction(roland, instanceId(`${codes.openingTheMaw}#1`), 0, [
      [roland, 1],
      [daisy, 1],
    ]);

    expect(table.state.pending).toEqual([]);
  });

  it('exhausts The Winged Serpent as a pillar token is placed, and leaves it so through the round’s upkeep phase', () => {
    const table = atActTwo(2);

    table.useCardAction(roland, instanceId(`${codes.openingTheMaw}#1`), 0, [
      [roland, 1],
      [daisy, 1],
    ]);
    expect(table.state.cards[theWingedSerpent]?.exhausted).toBe(true);

    table.endTurn(roland);
    table.startTurn(daisy);
    table.endTurn(daisy);
    while (table.state.meta.round === 1) table.nextPhase();
    expect(table.state.cards[theWingedSerpent]?.exhausted).toBe(true);
  });

  it('exhausts The Winged Serpent away from the Mouth too as a pillar token is placed there', () => {
    const table = atActTwo(2);
    table.play(placeLocation(timeWrackedWoods, PILLARS_OF_JUDGMENT, { column: 0, row: 4 }));
    table.moveEnemy(theWingedSerpent, timeWrackedWoods);

    table.play(placeTokens(mouth, 'resource', 1));

    expect(table.state.cards[theWingedSerpent]).toMatchObject({
      zone: atLocation(timeWrackedWoods),
      exhausted: true,
    });
  });

  it('leaves The Winged Serpent at the Mouth after 8 damage, as it cannot be defeated', () => {
    const state = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'act' },
      dealDamageTo(theWingedSerpent, 8),
    );

    expect(state.cards[theWingedSerpent]?.zone).toEqual(atLocation(mouth));
  });

  it('ends the game with Resolution 1 once the sixth pillar token is placed', () => {
    const table = atActTwo(5);

    table.useCardAction(roland, instanceId(`${codes.openingTheMaw}#1`));

    expect(table.state.meta).toMatchObject({
      ended: true,
      resolution: HEART_OF_THE_ELDERS_RESOLUTIONS.enteredKnYan,
    });
  });

  it('leaves no question which of two Basilisks to shuffle in once the sixth pillar token ends it', () => {
    const table = atActTwo(5);
    const inEncounterDeck = (code: CardCode) =>
      Object.values(table.state.cards).filter(
        (card) => card.code === code && card.zone.kind === 'encounterDeck',
      );
    for (const { id } of inEncounterDeck(codes.basilisk))
      table.play({ type: 'MoveCard', cardId: id, to: atLocation(mouth) });

    table.useCardAction(roland, instanceId(`${codes.openingTheMaw}#1`));

    expect(table.events).toContainEqual(
      expect.objectContaining({
        type: 'DecisionRequested',
        decision: expect.objectContaining({
          options: [
            expect.objectContaining({ label: "Basilisk (Mouth of K'n-yan) 1" }),
            expect.objectContaining({ label: "Basilisk (Mouth of K'n-yan) 2" }),
          ],
        }),
      }),
    );
    expect(table.state.pending).toEqual([]);
  });
});

describe('Heart of the Elders, Part 1 Mouth of K’n-yan', () => {
  /** Roland's turn in the investigation phase of the standalone game, whose guide gives no supplies. */
  function onRolandsTurn(): PlayTable {
    const table = standaloneTable();
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('lets Roland resign there', () => {
    const table = onRolandsTurn();

    table.useCardAction(roland, mouth);

    expect(table.state.investigators.find(({ id }) => id === roland)?.status).toBe('resigned');
  });

  it('has Roland with a compass put 1 of the top 3 cards of the exploration deck on the bottom, then say which of the other 2 is on top', () => {
    const ropeBridge = instanceId(`${FORGOTTEN_AGE_CODES.ropeBridge}#1`);
    const riverCanyon = instanceId(`${FORGOTTEN_AGE_CODES.riverCanyon}#1`);
    const pathOfThorns = instanceId(`${FORGOTTEN_AGE_CODES.pathOfThorns}#1`);
    const serpentsHaven = instanceId(`${FORGOTTEN_AGE_CODES.serpentsHaven}#1`);
    const table = PlayTable.from(
      ctx,
      setupOf({
        ...logWith({}),
        investigators: [
          { ...rolandMember, supplies: { [FORGOTTEN_AGE_SUPPLIES.compass]: 1 } },
          daisyMember,
        ],
      }),
    );
    for (const { id } of table.state.pending) table.play(answer(id, 'done'));
    table.nextPhase();
    table.startTurn(roland);
    for (const cardId of idsIn(table.state, exploration).map(instanceId))
      table.play({ type: 'MoveCard', cardId, to: { kind: 'setAside' } });
    for (const cardId of [ropeBridge, riverCanyon, pathOfThorns, serpentsHaven])
      table.play({ type: 'MoveCard', cardId, to: exploration });
    const pick = decisionId(`pick:${mouth}`);

    table.useCardAction(roland, mouth, 1);
    expect(table.state.pending).toMatchObject([
      {
        prompt: 'decision.chooseCardForDeckBottom',
        decider: { investigatorId: roland },
        options: [{ target: ropeBridge }, { target: riverCanyon }, { target: pathOfThorns }],
      },
    ]);
    table.answerDecision(pick, 'Rope Bridge');
    table.answerDecision(pick, 'Path of Thorns');

    expect(table.state.pending).toEqual([]);
    expect(idsIn(table.state, exploration)).toEqual([
      pathOfThorns,
      riverCanyon,
      serpentsHaven,
      ropeBridge,
    ]);
  });

  it('refuses the compass action to Roland in a standalone game, where he has no supplies', () => {
    const table = onRolandsTurn();

    expect(rejectionOf(() => table.useCardAction(roland, mouth, 1))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });
});

describe('Heart of the Elders, Part 1 Time-Wracked Woods', () => {
  const victoryDisplay = { kind: 'victoryDisplay' } as const;
  const encounterDiscard = { kind: 'encounterDiscard' } as const;
  const pick = `pick:${timeWrackedWoods}`;
  const inTheVictoryDisplay = {
    'the first Basilisk': [firstBasilisk, heartCard(codes.basilisk)],
    'the second Basilisk': [secondBasilisk, heartCard(codes.basilisk)],
    'an Apex Strangleweed': [instanceId('strangleweed'), heartCard(codes.apexStrangleweed)],
    'the Harbinger of Valusia': [
      instanceId('harbinger'),
      cardIn(doomOfEztliCards, DOOM_OF_EZTLI_CODES.harbingerOfValusia),
    ],
  } as const;

  /**
   * Roland's turn at Time-Wracked Woods, Daisy there too, with the cards `named` in the victory
   * display: a Basilisk is worth 2 vengeance points, an Apex Strangleweed none, and the Harbinger
   * 5, but it is Elite.
   */
  function atTheWoodsWith(...named: (keyof typeof inTheVictoryDisplay)[]): PlayTable {
    let game = newGame()
      .withLocation(timeWrackedWoods, heartCard(codes.timeWrackedWoods), { revealed: true })
      .withInvestigator(roland, { locationId: timeWrackedWoods })
      .withInvestigator(daisy, { locationId: timeWrackedWoods });
    for (const name of named) {
      const [id, card] = inTheVictoryDisplay[name];
      game = game.withCard(id, card, victoryDisplay);
    }
    const table = PlayTable.start(game);
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('puts the one non-Elite card worth vengeance in the encounter discard pile for 2 actions', () => {
    const table = atTheWoodsWith(
      'the first Basilisk',
      'an Apex Strangleweed',
      'the Harbinger of Valusia',
    );

    table.useCardAction(roland, timeWrackedWoods);

    expect(table.state.cards[firstBasilisk]?.zone).toEqual(encounterDiscard);
    expect(table.board.investigator(roland).actions).toBe(1);
  });

  it('has Roland, who takes the action, pick between two Basilisks', () => {
    const table = atTheWoodsWith('the first Basilisk', 'the second Basilisk');

    table.useCardAction(roland, timeWrackedWoods);
    expect(table.state.pending).toMatchObject([{ id: pick, decider: { investigatorId: roland } }]);
    table.play(answer(pick, secondBasilisk));

    expect(table.state.cards[firstBasilisk]?.zone).toEqual(victoryDisplay);
    expect(table.state.cards[secondBasilisk]?.zone).toEqual(encounterDiscard);
  });

  it('refuses the action to Daisy after Roland took it, as the group has one use per game', () => {
    const table = atTheWoodsWith('the first Basilisk', 'the second Basilisk');
    table.useCardAction(roland, timeWrackedWoods);
    table.play(answer(pick, firstBasilisk));
    table.endTurn(roland);
    table.startTurn(daisy);

    expect(rejectionOf(() => table.useCardAction(daisy, timeWrackedWoods))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });

  it('refuses the action with only an Elite card and one without vengeance in the victory display', () => {
    const table = atTheWoodsWith('the Harbinger of Valusia', 'an Apex Strangleweed');

    expect(rejectionOf(() => table.useCardAction(roland, timeWrackedWoods))).toMatchObject({
      code: 'changesNothing',
    });
  });
});

describe('Heart of the Elders, Part 1 agenda 1, The Jungle’s Heart', () => {
  it('shuffles the discarded Basilisk back into the encounter deck as it advances', () => {
    const state = stateAfter(
      ctx,
      started(),
      { type: 'MoveCard', cardId: firstBasilisk, to: { kind: 'encounterDiscard' } },
      { type: 'Advance', deck: 'agenda' },
    );

    expect(codesIn(state, { kind: 'encounterDiscard' })).toEqual([]);
    expect(state.cards[firstBasilisk]?.zone).toEqual({ kind: 'encounterDeck' });
  });

  /**
   * Agenda 1 advanced with the first Basilisk as the deck's only enemy, Daisy at the Woods chosen
   * as lookout, the campaign log listing binoculars for `carrier` alone.
   */
  function daisyIsTheLookout({ carrier }: { carrier: 'Roland' | 'Daisy' }) {
    const binoculars = { supplies: { [FORGOTTEN_AGE_SUPPLIES.binoculars]: 1 } };
    const setup = setupOf({
      ...logWith({}),
      investigators: [
        { ...rolandMember, ...(carrier === 'Roland' ? binoculars : {}) },
        { ...daisyMember, ...(carrier === 'Daisy' ? binoculars : {}) },
      ],
    });
    const table = PlayTable.from(ctx, setup);
    for (const line of setup.byHand ?? []) table.play(answer(`setupByHand:${line}`, 'done'));
    table.play({
      type: 'PutLocationIntoPlay',
      locationId: timeWrackedWoods,
      mapId: PILLARS_OF_JUDGMENT,
    });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: timeWrackedWoods,
      ignoreConnections: true,
    });
    for (const cardId of idsIn(table.state, { kind: 'encounterDeck' }).map(instanceId)) {
      const card = cardStats(ctx.cards, table.state.cards[cardId]?.code ?? cardCode(''));
      if (card.typeCode === 'enemy' && cardId !== firstBasilisk)
        table.play({ type: 'MoveCard', cardId, to: { kind: 'setAside' } });
    }
    table.play({ type: 'Advance', deck: 'agenda' });
    expect(table.state.pending).toMatchObject([
      { decider: { kind: 'lead' }, options: [{ target: roland }, { target: daisy }] },
    ]);
    const deckBefore = idsIn(table.state, { kind: 'encounterDeck' });
    table.answerDecision(table.state.pending[0]?.id ?? decisionId(''), 'Daisy Walker');
    return { table, deckBefore };
  }

  it('discards from the encounter deck until the Basilisk and spawns it at Daisy, the lookout Roland chose, when only Roland has binoculars', () => {
    const { table, deckBefore } = daisyIsTheLookout({ carrier: 'Roland' });
    const above = deckBefore.slice(0, deckBefore.indexOf(firstBasilisk));

    expect(above).not.toEqual([]);
    expect(idsIn(table.state, { kind: 'encounterDiscard' }).sort()).toEqual(above.sort());
    expect(table.state.cards[firstBasilisk]?.zone).toEqual({
      kind: 'engaged',
      investigatorId: daisy,
    });
  });

  it('leaves the encounter deck alone when Daisy, the lookout Roland chose, has binoculars', () => {
    const { table, deckBefore } = daisyIsTheLookout({ carrier: 'Daisy' });

    expect(table.state.pending).toEqual([]);
    expect(idsIn(table.state, { kind: 'encounterDeck' })).toEqual(deckBefore);
  });
});

describe('Heart of the Elders, Part 1 Poisonous Spores on the Mouth of K’n-yan, Roland and Daisy there, Daisy already poisoned', () => {
  const spores = instanceId(`${codes.poisonousSpores}#1`);
  const daisysPoisoned = instanceId(`${FORGOTTEN_AGE_CODES.poisoned}#1`);
  const anotherPoisoned = instanceId(`${FORGOTTEN_AGE_CODES.poisoned}#2`);

  /** The table after the first round ends with the spores on the Mouth. */
  function roundOver(): PlayTable {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators,
      choices: noPathKnown,
    });
    for (const key of setupOf().byHand ?? []) table.play(answer(`setupByHand:${key}`, 'done'));
    table.play({ type: 'MoveCard', cardId: spores, to: attachedTo(mouth) });
    table.play({ type: 'MoveCard', cardId: daisysPoisoned, to: threatAreaOf(daisy) });
    table.nextPhase();
    for (const investigator of [roland, daisy]) {
      table.startTurn(investigator);
      table.endTurn(investigator);
    }
    while (table.state.meta.round === 1 && table.state.pending.length === 0) table.nextPhase();
    return table;
  }

  it('deals Daisy, who is poisoned, 2 horror, leaving her the one Poisoned she had', () => {
    const table = roundOver();
    table.takeWounds(daisy);

    expect(table.board.perInvestigator('horror')).toEqual({ roland: 0, daisy: 2 });
    expect(idsIn(table.state, threatAreaOf(daisy))).toEqual([daisysPoisoned]);
  });

  it('puts a set-aside Poisoned into Roland’s threat area, with no horror, then discards the spores', () => {
    const table = roundOver();
    table.takeWounds(daisy);

    expect(idsIn(table.state, threatAreaOf(roland))).toEqual([anotherPoisoned]);
    expect(table.board.perInvestigator('horror')).toEqual({ roland: 0, daisy: 2 });
    expect(table.state.cards[spores]?.zone).toEqual({ kind: 'encounterDiscard' });
  });
});

describe('Heart of the Elders, Part 1 agenda 2, Setting Sun', () => {
  it('makes Roland and Daisy resign, ending the game without a resolution', () => {
    const state = stateAfter(
      ctx,
      started({
        ...logWith({}),
        investigators: [
          { ...rolandMember, supplies: { [FORGOTTEN_AGE_SUPPLIES.binoculars]: 1 } },
          daisyMember,
        ],
      }),
      { type: 'Advance', deck: 'agenda' },
      answer(`pick:${codes.theJunglesHeart}#1`, roland),
      { type: 'Advance', deck: 'agenda' },
    );

    expect(state.investigators.map(({ status }) => status)).toEqual(['resigned', 'resigned']);
    expect(state.meta.ended).toBe(true);
  });
});

describe('Heart of the Elders, Part 1 symbol tokens in Roland’s intellect test at the Mouth of K’n-yan, a Cave', () => {
  it.each<{
    token: 'skull' | 'cultist' | 'tablet' | 'elderThing';
    difficulty: Difficulty;
    change: number;
  }>([
    { token: 'skull', difficulty: 'standard', change: -3 },
    { token: 'skull', difficulty: 'hard', change: -4 },
    { token: 'cultist', difficulty: 'standard', change: -2 },
    { token: 'cultist', difficulty: 'hard', change: -3 },
    { token: 'tablet', difficulty: 'standard', change: -2 },
    { token: 'tablet', difficulty: 'hard', change: -3 },
    { token: 'elderThing', difficulty: 'standard', change: -3 },
    { token: 'elderThing', difficulty: 'hard', change: -4 },
  ])('reads the $token as $change on $difficulty', ({ token, difficulty, change }) => {
    const suggestion = skillTestSuggestion(
      ctx,
      started(undefined, difficulty),
      { investigatorId: roland, skill: 'intellect', difficulty: 2, locationId: mouth },
      { tokens: [token] },
    );

    expect(suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change).toBe(change);
  });
});

describe('Heart of the Elders, Part 1 tablet as Roland investigates the Mouth of K’n-yan', () => {
  const setAsidePoisoned = instanceId(`${FORGOTTEN_AGE_CODES.poisoned}#1`);

  it.each<{ difficulty: Difficulty; poisoned: InvestigatorId; fails: boolean }>([
    { difficulty: 'standard', poisoned: roland, fails: true },
    { difficulty: 'standard', poisoned: daisy, fails: false },
    { difficulty: 'hard', poisoned: roland, fails: true },
    { difficulty: 'hard', poisoned: daisy, fails: false },
  ])(
    'fails Roland’s test automatically: $fails, on $difficulty with $poisoned poisoned',
    ({ difficulty, poisoned, fails }) => {
      const state = stateAfter(ctx, started(undefined, difficulty), {
        type: 'MoveCard',
        cardId: setAsidePoisoned,
        to: threatAreaOf(poisoned),
      });

      const { trace } = skillTestSuggestion(
        ctx,
        state,
        { investigatorId: roland, skill: 'intellect', difficulty: 2, locationId: mouth },
        { tokens: ['tablet'] },
      );

      expect(trace.some(({ source }) => source.kind === 'autoFail')).toBe(fails);
    },
  );

  it.each<{ difficulty: Difficulty; outcome: 'pass' | 'fail'; poisoned: InstanceId[] }>([
    { difficulty: 'hard', outcome: 'fail', poisoned: [setAsidePoisoned] },
    { difficulty: 'hard', outcome: 'pass', poisoned: [] },
    { difficulty: 'standard', outcome: 'fail', poisoned: [] },
  ])(
    'leaves the healthy Roland with $poisoned after a $outcome on $difficulty',
    ({ difficulty, outcome, poisoned }) => {
      const table = standaloneTable(difficulty);
      table.nextPhase();
      table.startTurn(roland);
      table.investigate(roland, { result: 'open' });
      table.resolveTest(outcome, { revealed: ['tablet'] });

      expect(idsIn(table.state, threatAreaOf(roland))).toEqual(poisoned);
    },
  );
});

describe('Heart of the Elders, Part 1 cultist and elder thing as Roland investigates the Mouth of K’n-yan', () => {
  /** Roland's investigation at the Mouth, its test resolved as `outcome` with `token` revealed. */
  function investigated(token: 'cultist' | 'elderThing', outcome: 'pass' | 'fail'): GameState {
    const table = standaloneTable();
    table.nextPhase();
    table.startTurn(roland);
    table.investigate(roland, { result: 'open' });
    table.resolveTest(outcome, { revealed: [token] });
    return table.state;
  }

  it.each<{ outcome: 'pass' | 'fail'; doom: number }>([
    { outcome: 'fail', doom: 1 },
    { outcome: 'pass', doom: 0 },
  ])(
    'places $doom doom on the Mouth for the cultist when Roland’s test is a $outcome',
    ({ outcome, doom }) => {
      expect(investigated('cultist', outcome).cards[mouth]?.tokens.doom ?? 0).toBe(doom);
    },
  );

  it('deals Roland 1 horror for the elder thing when his test fails', () => {
    const state = stateAfter(ctx, investigated('elderThing', 'fail'), takeWounds(mouth, roland));

    expect(state.investigators.find(({ id }) => id === roland)?.tokens.horror).toBe(1);
  });

  it('asks Roland to take no horror for the elder thing when his test passes', () => {
    expect(investigated('elderThing', 'pass').pending).toEqual([]);
  });
});

describe('Heart of the Elders, Part 1 skull token in Roland’s intellect test at the Ruins the mapped way forward put into play, not a Cave', () => {
  it.each<{ difficulty: Difficulty; change: number }>([
    { difficulty: 'standard', change: -1 },
    { difficulty: 'hard', change: -2 },
  ])('reads $change on $difficulty', ({ difficulty, change }) => {
    const mapped = makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      story: { [story.mappedOutTheWayForward]: yes },
      scenarioIds: [heartOfTheEldersPartOne.id],
      difficulty,
    });
    const state = started(mapped);
    const ruinsInPlay = instanceId(
      idsIn(state, { kind: 'location', mapId: PILLARS_OF_JUDGMENT }).find((id) => id !== mouth) ??
        '',
    );
    const suggestion = skillTestSuggestion(
      ctx,
      stateAfter(ctx, state, { type: 'MoveInvestigator', investigatorId: roland, to: ruinsInPlay }),
      { investigatorId: roland, skill: 'intellect', difficulty: 2, locationId: ruinsInPlay },
      { tokens: ['skull'] },
    );

    expect(suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change).toBe(change);
  });
});

describe('Heart of the Elders, Part 1 resolutions', () => {
  /** `state` as ended. */
  const ended = (state: GameState): GameState => ({
    ...state,
    meta: { ...state.meta, ended: true },
  });

  it('records the jungle watches with both Basilisks in the victory display, and Time-Wracked Woods’ victory point as experience, for Resolution 1', () => {
    const state = ended(
      stateAfter(
        ctx,
        started(),
        { type: 'MoveCard', cardId: firstBasilisk, to: { kind: 'victoryDisplay' } },
        { type: 'MoveCard', cardId: secondBasilisk, to: { kind: 'victoryDisplay' } },
        { type: 'MoveCard', cardId: timeWrackedWoods, to: { kind: 'victoryDisplay' } },
      ),
    );
    const changes = campaign.proposeResolution(ctx, state, heartOfTheEldersPartOneResolutions, {
      kind: 'resolution',
      id: HEART_OF_THE_ELDERS_RESOLUTIONS.enteredKnYan,
    });

    expect(changes?.[0]).toEqual({
      kind: 'command',
      command: {
        type: 'RecordStory',
        key: story.theJungleWatches,
        value: { kind: 'list', entries: ['Basilisk', 'Basilisk'] },
      },
    });
    expect(resolutionSummary(changes, { skip: ['RecordStory'] })).toEqual([
      'AwardXp 1',
      'AwardXp 1',
      'scenario.heartOfTheEldersPartOne.resolution.poisoned',
      'scenario.heartOfTheEldersPartOne.resolution.noDeckChanges',
    ]);
  });

  it('records 4 paths known and the act 2 reached, then replays, without a resolution at act 2 with 4 pillar tokens', () => {
    const state = ended(
      stateAfter(
        ctx,
        started(),
        { type: 'Advance', deck: 'act' },
        placeTokens(mouth, 'resource', 4),
      ),
    );

    expect(
      resolutionSummary(
        campaign.proposeResolution(ctx, state, heartOfTheEldersPartOneResolutions, {
          kind: 'noResolution',
        }),
      ),
    ).toEqual([
      `${story.pathsKnown}: 4`,
      `${story.reachedOpeningTheMaw}: true`,
      'scenario.heartOfTheEldersPartOne.resolution.poisoned',
      'ReplayScenario',
    ]);
  });

  it('records no act 2 reached when the game ended at act 1, with no pillar tokens', () => {
    expect(
      resolutionSummary(
        campaign.proposeResolution(ctx, ended(started()), heartOfTheEldersPartOneResolutions, {
          kind: 'noResolution',
        }),
      ),
    ).toEqual([
      `${story.pathsKnown}: 0`,
      'scenario.heartOfTheEldersPartOne.resolution.poisoned',
      'ReplayScenario',
    ]);
  });
});
