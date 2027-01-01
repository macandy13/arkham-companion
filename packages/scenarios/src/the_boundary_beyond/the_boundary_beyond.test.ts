import { describe, expect, it } from 'vitest';
import {
  atLocation,
  beneath,
  boardView,
  campaign,
  cardCode,
  cardDbWith,
  cardStats,
  decisionId,
  effectiveValue,
  emptyState,
  engagedWith,
  execute,
  explorationDeck,
  explore,
  instanceId,
  investigatorId,
  PlayTable,
  resolutionId,
  scenario,
  scenarioDeck,
  requireInvestigator,
  skillTestSuggestion,
  skillValues,
  threatAreaOf,
  type CampaignLog,
  type CardCode,
  type ChaosToken,
  type Command,
  type Decision,
  trait,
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
  investigationDifficulty,
  daisyMember,
  makeCampaignLog,
  deferredCommands,
  pendingIds,
  rejectionOf,
  resolutionSummary,
  rolandMember,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  BOUNDARY_BEYOND_CODES,
  BOUNDARY_BEYOND_RESOLUTIONS,
  boundaryBeyondCards,
  boundaryBeyondResolutions,
  FORGOTTEN_AGE_STORY,
  MEXICO_CITY,
  theBoundaryBeyond,
} from '../index';
import { DOOM_OF_EZTLI_CODES } from '../the_doom_of_eztli/cards';
import { FORGOTTEN_AGE_CODES } from '../the_forgotten_age/encounter_sets';
import { handcuffs, laboratoryAssistant } from '../player_cards';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(boundaryBeyondCards, [
    ...zealotInvestigatorCards,
    handcuffs,
    laboratoryAssistant,
  ]),
  scenario: theBoundaryBeyond,
};
const codes = BOUNDARY_BEYOND_CODES;
const story = FORGOTTEN_AGE_STORY;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const yes = { kind: 'flag', value: true } as const;
const exploration = scenarioDeck(explorationDeck);
const setupKey = (name: string) => `scenario.theBoundaryBeyond.setup.${name}`;

const zocalo = instanceId(`${codes.zocalo}#1`);
const templeRuins = instanceId(`${codes.templeRuins}#1`);
const coyoacan = instanceId(`${codes.coyoacan}#1`);
const xochimilco = instanceId(`${codes.xochimilco}#1`);
const chapultepecPark = instanceId(`${codes.chapultepecPark}#1`);
const cathedral = instanceId(`${codes.metropolitanCathedral}#1`);

/** Who digs for a weakness as Templo Mayor (04175) is placed on the Temple Ruins by nobody: Roland. */
const rolandDigsForAWeakness = answer(`pick:${templeRuins}`, roland);

const crossingTheThreshold = instanceId(`${codes.crossingTheThreshold}#1`);
/** Act 1 advanced by hand asks who takes its reverse side's willpower test: Roland, who passes. */
const rolandCrossesTheThreshold = [
  answer(`pick:${crossingTheThreshold}`, roland),
  answer(`test:${crossingTheThreshold}`, 'pass'),
];

/**
 * The setup of Roland's and Daisy's game, Roland leading: standalone on `difficulty` without
 * `campaign`, else in a campaign whose log is `campaign`.
 */
function setupOf(campaignLog?: CampaignLog, difficulty: Difficulty = 'standard') {
  const investigators = [
    { id: roland, code: rolandBanks.code },
    { id: daisy, code: daisyWalker.code },
  ];
  return campaignLog
    ? scenario.compileSetup(ctx, { seed: 1, investigators, campaign: campaignLog })
    : scenario.compileSetup(ctx, { seed: 1, difficulty, investigators });
}

/** Roland's and Daisy's standalone game on `difficulty`, everyone left in the Zócalo. */
function started(difficulty: Difficulty = 'standard'): GameState {
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setupOf(undefined, difficulty)).state,
    answer(`setupByHand:${setupKey('zocaloOrCoyoacan')}`, 'done'),
    answer(`setupByHand:${setupKey('poisoned')}`, 'done'),
  );
}

/** A campaign log for this scenario with `story` records and `chaosBag`. */
function logWith(records: CampaignLog['story'], chaosBag?: readonly ChaosToken[]): CampaignLog {
  return makeCampaignLog({
    investigators: [rolandMember, daisyMember],
    story: records,
    scenarioIds: [theBoundaryBeyond.id],
    ...(chaosBag && { chaosBag }),
  });
}

/** Card names in `zone`, sorted. */
function namesIn(state: GameState, zone: Zone): string[] {
  return codesIn(state, zone)
    .map((code) => cardStats(ctx.cards, cardCode(code)).name)
    .sort();
}

describe('The Boundary Beyond setup', () => {
  it('puts Mexico City’s six Present-Day locations into play, Roland and Daisy in the Zócalo', () => {
    const state = started();

    expect(namesIn(state, { kind: 'location', mapId: MEXICO_CITY })).toEqual([
      'Chapultepec Park',
      'Coyoacán',
      'Metropolitan Cathedral',
      'Temple Ruins',
      'Xochimilco',
      'Zócalo',
    ]);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([zocalo, zocalo]);
  });

  it('shuffles the twelve Ancient locations and one copy of four treacheries into the exploration deck', () => {
    expect(namesIn(started(), exploration)).toEqual([
      'A Tear in Time',
      'Canals of Tenochtitlán',
      'Canals of Tenochtitlán',
      'Chapultepec Hill',
      'Chapultepec Hill',
      'Lake Xochimilco',
      'Lake Xochimilco',
      'Lost in Time',
      'Sacred Woods',
      'Sacred Woods',
      'Temples of Tenochtitlán',
      'Temples of Tenochtitlán',
      'Templo Mayor',
      'Templo Mayor',
      'Timeline Destabilization',
      'Window to Another Time',
    ]);
  });

  it('sets aside Padma Amrita, the four Poisoned weaknesses and the Harbinger of Valusia', () => {
    expect(namesIn(started(), { kind: 'setAside' })).toEqual([
      'Harbinger of Valusia',
      'Padma Amrita',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
    ]);
  });

  it('builds a standalone encounter deck with the Pnakotic Brotherhood and the Guardians of Time, the bag holding 1 cultist and 1 tablet', () => {
    const deck = namesIn(started(), { kind: 'encounterDeck' });

    expect(deck).toContain('Brotherhood Cultist');
    expect(deck).toContain('Eztli Guardian');
    expect(deck).not.toContain('Fang of Yig');
    expect(deck.filter((name) => name === 'Window to Another Time')).toHaveLength(2);
    expect(deck.filter((name) => name === 'A Tear in Time')).toHaveLength(2);
    expect(deck).not.toContain('Padma Amrita');
    expect(deck).not.toContain('Poisoned');
  });

  it.each<{ bag: string; chaosBag: ChaosToken[]; joins: string; missing: string }>([
    {
      bag: '2 cultist tokens',
      chaosBag: ['0', 'cultist', 'cultist', 'tablet', 'tablet'],
      joins: 'Brotherhood Cultist',
      missing: 'Eztli Guardian',
    },
    {
      bag: '1 cultist and 2 tablet tokens',
      chaosBag: ['0', 'cultist', 'tablet', 'tablet'],
      joins: 'Fang of Yig',
      missing: 'Brotherhood Cultist',
    },
    {
      bag: '1 cultist and 1 tablet token',
      chaosBag: ['0', 'cultist', 'tablet'],
      joins: 'Eztli Guardian',
      missing: 'Fang of Yig',
    },
  ])(
    'gathers the sets for a campaign bag with $bag: $joins, no $missing',
    ({ chaosBag, joins, missing }) => {
      const setup = setupOf(logWith({}, chaosBag));
      const deck = namesIn(execute(ctx, emptyState(), setup).state, { kind: 'encounterDeck' });

      expect(deck).toContain(joins);
      expect(deck).not.toContain(missing);
    },
  );

  it('gathers the Dark Cult with 2 cultist tokens in the bag', () => {
    const setup = setupOf(logWith({}, ['cultist', 'cultist']));
    const deck = namesIn(execute(ctx, emptyState(), setup).state, { kind: 'encounterDeck' });

    expect(deck).toContain('Acolyte');
  });

  it.each([
    { record: story.ichtacaIsInTheDark, line: 'twoFewerCards' },
    { record: story.foundTheMissingRelic, line: 'swapRelic' },
    { record: story.relicIsMissing, line: 'removeRelic' },
    { record: story.rescuedAlejandro, line: 'twoExtraResources' },
    { record: story.outOfGas, line: 'noMulligan' },
  ])('asks the players to do $line by hand when the log says $record', ({ record, line }) => {
    expect(setupOf(logWith({ [record]: yes })).byHand).toEqual([
      setupKey(line),
      setupKey('zocaloOrCoyoacan'),
      setupKey('poisoned'),
    ]);
  });
});

describe('The Boundary Beyond Explore actions', () => {
  const canals = instanceId(`${codes.canalsOfTenochtitlanResources}#1`);
  const sacredWoods = instanceId(`${codes.sacredWoodsDeck}#1`);

  /** Roland's turn in the investigation phase of the standalone game, `top` on the exploration deck. */
  function rolandsTurn(top: InstanceId): PlayTable {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: [
        { id: roland, code: rolandBanks.code },
        { id: daisy, code: daisyWalker.code },
      ],
    });
    table.play(answer(`setupByHand:${setupKey('zocaloOrCoyoacan')}`, 'done'));
    table.play(answer(`setupByHand:${setupKey('poisoned')}`, 'done'));
    table.play({ type: 'MoveCard', cardId: top, to: exploration, index: 0 });
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('places the diamond Canals of Tenochtitlán with 4 resources on the diamond Zócalo, which goes beneath', () => {
    const table = rolandsTurn(canals);

    table.useCardAction(roland, zocalo);

    expect(table.state.cards[zocalo]).toMatchObject({
      code: codes.canalsOfTenochtitlanResources,
      tokens: { resource: 4 },
    });
    expect(codesIn(table.state, beneath(zocalo))).toEqual([codes.zocalo]);
    expect(table.state.investigators[0]?.locationId).toBe(zocalo);
  });

  it('leaves Crossing the Threshold current when Roland explores the star Sacred Woods, set next to the deck, then A Tear in Time', () => {
    const table = rolandsTurn(sacredWoods);
    table.play({
      type: 'MoveCard',
      cardId: instanceId(`${codes.aTearInTime}#1`),
      to: exploration,
      index: 1,
    });

    table.useCardAction(roland, zocalo);

    expect(codesIn(table.state, { kind: 'actDeck' })[0]).toBe(codes.crossingTheThreshold);
  });

  it.each<{ outcome: 'pass' | 'fail'; then: string; weakness: Partial<Command>[] }>([
    { outcome: 'pass', then: 'takes no weakness', weakness: [] },
    {
      outcome: 'fail',
      then: 'shuffles a random basic Madness or Injury weakness into her deck',
      weakness: [
        {
          type: 'TakeRandomBasicWeakness',
          investigatorId: daisy,
          trait: trait('Madness'),
          orTrait: trait('Injury'),
          into: 'deck',
        },
      ],
    },
  ])(
    'has Daisy, whose exploration advanced act 1, test willpower (4): on a $outcome she $then',
    ({ outcome, weakness }) => {
      const table = PlayTable.from(ctx, setupOf());
      table.answerDecision(
        decisionId(`setupByHand:${setupKey('zocaloOrCoyoacan')}`),
        'setup by hand done',
      );
      table.answerDecision(decisionId(`setupByHand:${setupKey('poisoned')}`), 'setup by hand done');
      table.play({ type: 'MoveCard', cardId: canals, to: exploration, index: 0 });
      table.nextPhase();
      table.startTurn(daisy);

      table.useCardAction(daisy, zocalo);
      const [asked] = table.state.pending;
      const before = table.events.length;
      table.resolveTest(outcome);

      expect(asked).toMatchObject({
        decider: { kind: 'investigator', investigatorId: daisy },
        skillTest: { skill: 'willpower', difficulty: 4 },
      });
      expect(deferredCommands(table.events.slice(before))).toMatchObject(weakness);
      expect(codesIn(table.state, { kind: 'actDeck' })[0]).toBe(codes.pastAndPresent);
    },
  );

  it('leaves the Zócalo in place when the explored star Sacred Woods doesn’t match its diamond', () => {
    const table = rolandsTurn(sacredWoods);

    table.useCardAction(roland, zocalo);

    expect(table.state.cards[zocalo]?.code).toBe(codes.zocalo);
  });
  it('spends 2 of Roland’s actions on exploring from the Temple Ruins', () => {
    const table = rolandsTurn(instanceId(`${codes.temploMayorSerpents}#1`));
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: templeRuins });

    table.useCardAction(roland, templeRuins);

    expect(table.state.investigators[0]?.actionsRemaining).toBe(1);
    expect(table.state.cards[templeRuins]?.code).toBe(codes.temploMayorSerpents);
  });

  it('spends 3 of Roland’s 5 resources on exploring from Xochimilco, Lake Xochimilco dealing him 1 direct horror', () => {
    const table = rolandsTurn(instanceId(`${codes.lakeXochimilcoHorror}#1`));
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: xochimilco });

    table.useCardAction(roland, xochimilco);

    expect(table.state.investigators[0]?.tokens).toMatchObject({ resource: 2, horror: 1 });
    expect(table.state.cards[xochimilco]?.code).toBe(codes.lakeXochimilcoHorror);
  });

  it('lets Roland explore from Chapultepec Park once he passes a willpower test', () => {
    const table = rolandsTurn(instanceId(`${codes.chapultepecHillDiscard}#1`));
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: chapultepecPark,
      ignoreConnections: true,
    });

    table.useCardAction(roland, chapultepecPark);
    table.resolveTest('pass');

    expect(table.state.cards[chapultepecPark]?.code).toBe(codes.chapultepecHillDiscard);
  });

  it('leaves Chapultepec Park in place and deals Roland 1 horror when he fails its willpower test', () => {
    const table = rolandsTurn(instanceId(`${codes.chapultepecHillDiscard}#1`));
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: chapultepecPark,
      ignoreConnections: true,
    });

    table.useCardAction(roland, chapultepecPark);
    table.resolveTest('fail');
    table.takeWounds(roland);

    expect(table.state.cards[chapultepecPark]?.code).toBe(codes.chapultepecPark);
    expect(table.state.investigators[0]?.tokens.horror).toBe(1);
  });

  it('lets Roland take 1 horror in the Cathedral to draw 2 cards, which the players draw', () => {
    const table = rolandsTurn(sacredWoods);
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: cathedral,
      ignoreConnections: true,
    });

    table.useCardAction(roland, cathedral, 0);
    table.takeWounds(roland);

    expect(table.state.investigators[0]?.tokens.horror).toBe(1);
    expect(table.events).toContainEqual(
      expect.objectContaining({
        type: 'CommandDeferred',
        command: expect.objectContaining({ type: 'DrawCards', investigatorId: roland, amount: 2 }),
      }),
    );
  });

  it('deals Roland 1 direct damage as Temples of Tenochtitlán covers the Cathedral he explored from', () => {
    const table = rolandsTurn(instanceId(`${codes.templesOfTenochtitlanDamage}#1`));
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: cathedral });

    table.useCardAction(roland, cathedral, 1);

    expect(table.state.investigators[0]?.tokens.damage).toBe(1);
  });

  it('takes Roland’s remaining actions as Lake Xochimilco covers Xochimilco', () => {
    const table = rolandsTurn(instanceId(`${codes.lakeXochimilcoActions}#1`));
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: xochimilco });

    table.useCardAction(roland, xochimilco);

    expect(table.state.investigators[0]?.actionsRemaining).toBe(0);
  });

  it('lets Roland take 1 horror to explore from Coyoacán, the star Sacred Woods covering it', () => {
    const table = rolandsTurn(sacredWoods);
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: coyoacan });

    table.useCardAction(roland, coyoacan);
    table.answerOnly('scenario.theBoundaryBeyond.coyoacan.horror');
    table.takeWounds(roland);

    expect(table.state.investigators[0]?.tokens.horror).toBe(1);
    expect(table.state.cards[coyoacan]?.code).toBe(codes.sacredWoodsDeck);
  });

  describe('with a Serpent of Tenochtitlán engaged with Roland', () => {
    const serpent = instanceId(`${codes.serpentOfTenochtitlan}#1`);
    /** Roland on his turn in `place`, the Serpent engaged with him. */
    function rolandWithTheSerpentAt(place: InstanceId): PlayTable {
      const table = rolandsTurn(sacredWoods);
      table.moveTo(roland, place, { free: true });
      table.play({ type: 'MoveCard', cardId: serpent, to: engagedWith(roland) });
      return table;
    }

    it('has Roland take the Cathedral’s 1 horror before the attack, and draw after it', () => {
      const table = rolandWithTheSerpentAt(cathedral);

      table.useCardAction(roland, cathedral, 0);
      table.takeWounds(roland);

      expect(table.board.investigator(roland).horror).toBe(1);
      expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${serpent}`]);
      expect(deferredCommands(table.events)).toEqual([]);
      table.play(answer(`attackOfOpportunity:${serpent}`, 'skip'));
      expect(deferredCommands(table.events)).toMatchObject([{ type: 'DrawCards', amount: 2 }]);
    });

    it('has Roland discard cards with a total cost of 5 at the Zócalo before the attack, and explore after it', () => {
      const table = rolandsTurn(canals);
      table.play({ type: 'MoveCard', cardId: serpent, to: engagedWith(roland) });

      table.useCardAction(roland, zocalo);

      expect(deferredCommands(table.events)).toMatchObject([
        { type: 'DiscardHandWorth', investigatorId: roland, atLeast: 5, of: 'cost' },
      ]);
      expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${serpent}`]);
      expect(table.state.cards[zocalo]?.code).toBe(codes.zocalo);
      table.play(answer(`attackOfOpportunity:${serpent}`, 'skip'));
      expect(table.state.cards[zocalo]?.code).toBe(codes.canalsOfTenochtitlanResources);
    });

    it('has Roland take Coyoacán’s 1 damage or 1 horror before the attack, and explore after it', () => {
      const table = rolandWithTheSerpentAt(coyoacan);

      table.useCardAction(roland, coyoacan);
      table.answerOnly('scenario.theBoundaryBeyond.coyoacan.damage');
      table.takeWounds(roland);

      expect(table.board.investigator(roland).damage).toBe(1);
      expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${serpent}`]);
      expect(table.state.cards[coyoacan]?.code).toBe(codes.coyoacan);
      table.play(answer(`attackOfOpportunity:${serpent}`, 'skip'));
      expect(table.state.cards[coyoacan]?.code).toBe(codes.sacredWoodsDeck);
    });
  });
});

describe('The Boundary Beyond agenda 2, The Barrier Is Thin', () => {
  const lakeXochimilco = instanceId(`${codes.lakeXochimilcoHorror}#1`);
  const temploMayorWithClues = instanceId(`${codes.temploMayorWeakness}#1`);

  /**
   * The standalone game at agenda 2 with Lake Xochimilco (no clues left on it) on top of
   * Xochimilco, Templo Mayor with its clues on top of the Temple Ruins, and Roland holding 2 clues.
   */
  function atAgendaTwo(): GameState {
    const explored = stateAfter(
      ctx,
      started(),
      {
        type: 'CoverLocation',
        locationId: xochimilco,
        deck: explorationDeck,
        topId: lakeXochimilco,
      },
      {
        type: 'CoverLocation',
        locationId: templeRuins,
        deck: explorationDeck,
        topId: temploMayorWithClues,
      },
      rolandDigsForAWeakness,
      { type: 'Advance', deck: 'agenda' },
    );
    return {
      ...explored,
      cards: {
        ...explored.cards,
        [xochimilco]: { ...explored.cards[xochimilco]!, tokens: {} },
      },
      investigators: explored.investigators.map((investigator) =>
        investigator.id === roland
          ? { ...investigator, tokens: { ...investigator.tokens, clue: 2 } }
          : investigator,
      ),
    };
  }

  /**
   * Agenda 2 advanced, the lead picking the first of the matching Ancient locations each
   * Present-Day location asks for (`cover:<location>`).
   */
  function advanced(): GameState {
    let state = stateAfter(ctx, atAgendaTwo(), { type: 'Advance', deck: 'agenda' });
    for (let cover = state.pending[0]; cover?.id.startsWith('cover:'); cover = state.pending[0])
      state = stateAfter(ctx, state, answer(cover.id, cover.options[0]!.id));
    return state;
  }

  it('adds the clue-less Lake Xochimilco to the victory display, not Templo Mayor with its clues, an Ancient location covering Xochimilco anew', () => {
    const state = advanced();

    expect(namesIn(state, { kind: 'victoryDisplay' })).toEqual(['Lake Xochimilco']);
    expect(state.cards[templeRuins]?.code).toBe(codes.temploMayorWeakness);
    expect(state.cards[xochimilco]?.code).toBe(codes.lakeXochimilcoActions);
  });

  it('covers each of the six Present-Day locations with an Ancient location of its symbol', () => {
    const state = advanced();

    expect(namesIn(state, { kind: 'location', mapId: MEXICO_CITY })).toEqual([
      'Canals of Tenochtitlán',
      'Chapultepec Hill',
      'Lake Xochimilco',
      'Sacred Woods',
      'Temples of Tenochtitlán',
      'Templo Mayor',
    ]);
  });

  it('takes Roland’s clues and spawns Padma Amrita in Templo Mayor, on the Temple Ruins’ place', () => {
    const state = advanced();

    expect(state.investigators[0]?.tokens.clue ?? 0).toBe(0);
    expect(state.cards[instanceId(`${codes.padmaAmrita}#1`)]?.zone).toEqual(
      atLocation(templeRuins),
    );
  });

  it('brings the act deck to act 3, The Return Trip, and the agenda deck to agenda 3, Time Collapsing', () => {
    const state = advanced();

    expect(codesIn(state, { kind: 'actDeck' })).toEqual([codes.theReturnTrip]);
    expect(codesIn(state, { kind: 'agendaDeck' })).toEqual([codes.timeCollapsing]);
  });
});

describe('The Boundary Beyond act 3, The Return Trip', () => {
  it('ends the game with Resolution 1 once Padma Amrita is defeated', () => {
    const atActThree = stateAfter(
      ctx,
      started(),
      {
        type: 'MoveCard',
        cardId: instanceId(`${codes.padmaAmrita}#1`),
        to: atLocation(templeRuins),
      },
      { type: 'Advance', deck: 'act', to: instanceId(`${codes.theReturnTrip}#1`) },
      ...rolandCrossesTheThreshold,
    );

    const ended = stateAfter(ctx, atActThree, {
      type: 'DefeatEnemy',
      enemyId: instanceId(`${codes.padmaAmrita}#1`),
    });

    expect(ended.meta).toMatchObject({
      ended: true,
      resolution: BOUNDARY_BEYOND_RESOLUTIONS.backThroughTheRift,
    });
  });
});

describe('The Boundary Beyond skull token in Roland’s intellect test', () => {
  const templeRuinsTest = {
    investigatorId: roland,
    skill: 'intellect',
    difficulty: 2,
    locationId: templeRuins,
  } as const;

  /** The change the skull makes to Roland's test with him at `locationId`. */
  function skullChange(state: GameState): number {
    const suggestion = skillTestSuggestion(ctx, state, templeRuinsTest, { tokens: ['skull'] });
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  /** The game on `difficulty` with Roland moved to the Temple Ruins, covered by Templo Mayor when `ancient`. */
  function rolandAtTheRuins(difficulty: Difficulty, ancient: boolean): GameState {
    let state = stateAfter(ctx, started(difficulty), {
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: templeRuins,
    });
    if (ancient)
      state = stateAfter(ctx, state, {
        type: 'CoverLocation',
        locationId: templeRuins,
        deck: explorationDeck,
        topId: instanceId(`${codes.temploMayorWeakness}#1`),
      });
    return state;
  }

  it.each<{ difficulty: Difficulty; ancient: boolean; change: number }>([
    { difficulty: 'standard', ancient: false, change: -1 },
    { difficulty: 'standard', ancient: true, change: -3 },
    { difficulty: 'hard', ancient: false, change: -2 },
    { difficulty: 'hard', ancient: true, change: -4 },
  ])(
    'reads $change on $difficulty, Roland at an Ancient location: $ancient',
    ({ difficulty, ancient, change }) => {
      expect(skullChange(rolandAtTheRuins(difficulty, ancient))).toBe(change);
    },
  );
});

describe('The Boundary Beyond resolutions', () => {
  /** The ended standalone game with `inDisplay` Ancient locations in the victory display, at act `act`. */
  function endedWith(inDisplay: InstanceId[], act: 'act 2' | 'act 3'): GameState {
    let state = started();
    const to = act === 'act 3' ? { to: instanceId(`${codes.theReturnTrip}#1`) } : {};
    state = stateAfter(
      ctx,
      state,
      { type: 'Advance', deck: 'act', ...to },
      ...rolandCrossesTheThreshold,
    );
    for (const card of inDisplay)
      state = stateAfter(ctx, state, {
        type: 'MoveCard',
        cardId: card,
        to: { kind: 'victoryDisplay' },
      });
    return { ...state, meta: { ...state.meta, ended: true } };
  }

  const threeAncient = [
    instanceId(`${codes.temploMayorSerpents}#1`),
    instanceId(`${codes.sacredWoodsDeck}#1`),
    instanceId(`${codes.chapultepecHillHex}#1`),
  ];

  it('records 3 paths known and Ichtaca’s confidence for Resolution 1 with three Tenochtitlán locations in the victory display', () => {
    expect(
      resolutionSummary(
        campaign.proposeResolution(
          ctx,
          endedWith(threeAncient, 'act 3'),
          boundaryBeyondResolutions,
          {
            kind: 'resolution',
            id: resolutionId('R1'),
          },
        ),
      ),
    ).toEqual([
      `${story.pathsKnown}: 3`,
      // 1 experience for each of the three paths, for Roland and for Daisy.
      'AwardXp 3',
      'AwardXp 3',
      `${story.ichtacaHasConfidence}: true`,
      'scenario.theBoundaryBeyond.resolution.poisoned',
    ]);
  });

  it('records 1 path known and no confidence for Resolution 2 with one Tenochtitlán location in the victory display', () => {
    const changes = resolutionSummary(
      campaign.proposeResolution(
        ctx,
        endedWith([instanceId(`${codes.temploMayorSerpents}#1`)], 'act 3'),
        boundaryBeyondResolutions,
        { kind: 'resolution', id: BOUNDARY_BEYOND_RESOLUTIONS.leftBehind },
      ),
    );

    expect(changes).toContain(`${story.pathsKnown}: 1`);
    expect(changes).not.toContain(`${story.ichtacaHasConfidence}: true`);
  });

  it('counts the clue-less Templo Mayor in play as a second path, with its experience, without a resolution at act 2', () => {
    const covered = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'act' },
      ...rolandCrossesTheThreshold,
      {
        type: 'MoveCard',
        cardId: instanceId(`${codes.sacredWoodsDeck}#1`),
        to: { kind: 'victoryDisplay' },
      },
      {
        type: 'CoverLocation',
        locationId: templeRuins,
        deck: explorationDeck,
        topId: instanceId(`${codes.temploMayorSerpents}#1`),
      },
    );
    const clueless: GameState = {
      ...covered,
      cards: { ...covered.cards, [templeRuins]: { ...covered.cards[templeRuins]!, tokens: {} } },
      meta: { ...covered.meta, ended: true as const },
    };

    expect(
      resolutionSummary(
        campaign.proposeResolution(ctx, clueless, boundaryBeyondResolutions, {
          kind: 'noResolution',
        }),
      ),
    ).toEqual([
      `${story.pathsKnown}: 2`,
      // 1 experience each for Sacred Woods in the victory display, then for Templo Mayor in play.
      'AwardXp 1',
      'AwardXp 1',
      'AwardXp 1',
      'AwardXp 1',
      'scenario.theBoundaryBeyond.resolution.poisoned',
    ]);
  });
});

describe('The Boundary Beyond agenda 1, The Boundary, Broken, and the Harbinger of Valusia', () => {
  const harbinger = instanceId(`${DOOM_OF_EZTLI_CODES.harbingerOfValusia}#1`);
  /**
   * Roland's and Daisy's campaign game, everyone in the Zócalo, from a log with `fury` marks under
   * Yig's Fury that says the Harbinger is still alive with 2 damage when `alive`, agenda 1 just
   * advanced.
   */
  function advancedWith({ alive, fury }: { alive: boolean; fury: number }): GameState {
    const log = logWith({
      [story.harbingerIsStillAlive]: { kind: 'flag', value: alive },
      [story.harbingerDamage]: { kind: 'count', value: 2 },
      [story.yigsFury]: { kind: 'count', value: fury },
    });
    const state = stateAfter(
      ctx,
      execute(ctx, emptyState(), setupOf(log)).state,
      answer(`setupByHand:${setupKey('zocaloOrCoyoacan')}`, 'done'),
      answer(`setupByHand:${setupKey('poisoned')}`, 'done'),
    );
    return stateAfter(ctx, state, { type: 'Advance', deck: 'agenda' });
  }

  it('spawns the set-aside Harbinger with its 2 logged damage at the lead investigator’s location with 6 marks of Yig’s Fury', () => {
    const harbingerNow = advancedWith({ alive: true, fury: 6 }).cards[harbinger];

    // Roland and Daisy both wait there, so the lead still chooses whom it engages.
    expect(harbingerNow?.zone).toEqual(atLocation(zocalo));
    expect(harbingerNow?.tokens.damage).toBe(2);
  });

  it('spawns the Harbinger at the location farthest from all investigators, Chapultepec Park two moves from the Zócalo, with 5 marks', () => {
    const harbingerNow = advancedWith({ alive: true, fury: 5 }).cards[harbinger];

    expect(harbingerNow?.zone).toEqual(atLocation(chapultepecPark));
    expect(harbingerNow?.tokens.damage).toBe(2);
  });

  it('leaves the Harbinger set aside when the log has it crossed out', () => {
    expect(advancedWith({ alive: false, fury: 6 }).cards[harbinger]?.zone).toEqual({
      kind: 'setAside',
    });
  });
});

describe('The Boundary Beyond Window to Another Time', () => {
  const temploMayor = instanceId(`${codes.temploMayorWeakness}#1`);

  /**
   * Roland's turn, the Temple Ruins covered by Templo Mayor when `temploMayorInPlay`, Roland
   * drawing a Window to Another Time from the encounter deck.
   */
  function rolandDrawsTheWindow(temploMayorInPlay: boolean): PlayTable {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: [
        { id: roland, code: rolandBanks.code },
        { id: daisy, code: daisyWalker.code },
      ],
    });
    table.play(answer(`setupByHand:${setupKey('zocaloOrCoyoacan')}`, 'done'));
    table.play(answer(`setupByHand:${setupKey('poisoned')}`, 'done'));
    if (temploMayorInPlay)
      table.play({
        type: 'CoverLocation',
        locationId: templeRuins,
        deck: explorationDeck,
        topId: temploMayor,
      });
    if (temploMayorInPlay) table.play(rolandDigsForAWeakness);
    const window = instanceId(
      idsIn(table.state, { kind: 'encounterDeck' }).find((id) =>
        id.startsWith(codes.windowToAnotherTime),
      )!,
    );
    table.play({ type: 'MoveCard', cardId: window, to: { kind: 'encounterDeck' }, index: 0 });
    table.drawEncounterCard(roland);
    table.resolveRevelation(window);
    return table;
  }

  it('shuffles the chosen Templo Mayor back into the exploration deck, the Temple Ruins taking its place', () => {
    const table = rolandDrawsTheWindow(true);

    table.answerOnly('scenario.theBoundaryBeyond.windowToAnotherTime.shuffleBack');

    expect(table.state.cards[templeRuins]?.code).toBe(codes.templeRuins);
    expect(idsIn(table.state, exploration)).toContain(temploMayor);
  });

  it('places 1 doom on the agenda without asking while no Ancient location is in play', () => {
    const table = rolandDrawsTheWindow(false);

    expect(table.board.agenda?.doom).toBe(1);
  });
});

describe('The Boundary Beyond encounter cards and Ancient locations', () => {
  const temploMayor = instanceId(`${codes.temploMayorWeakness}#1`);
  const serpent = instanceId(`${codes.serpentOfTenochtitlan}#1`);
  const hand = instanceId(`${codes.handOfTheBrotherhood}#1`);

  /** Roland's turn in the standalone game on `difficulty`, Templo Mayor covering the Temple Ruins. */
  function rolandsTurnWithTemploMayor(difficulty: Difficulty = 'standard'): PlayTable {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      difficulty,
      investigators: [
        { id: roland, code: rolandBanks.code },
        { id: daisy, code: daisyWalker.code },
      ],
    });
    table.play(answer(`setupByHand:${setupKey('zocaloOrCoyoacan')}`, 'done'));
    table.play(answer(`setupByHand:${setupKey('poisoned')}`, 'done'));
    table.play({
      type: 'CoverLocation',
      locationId: templeRuins,
      deck: explorationDeck,
      topId: temploMayor,
    });
    table.play(rolandDigsForAWeakness);
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('tests Roland’s willpower against 2 for Timeline Destabilization with one Ancient location in play, and shuffles it into the exploration deck when he fails', () => {
    const table = rolandsTurnWithTemploMayor();
    const timeline = instanceId(
      idsIn(table.state, { kind: 'encounterDeck' }).find((id) =>
        id.startsWith(codes.timelineDestabilization),
      )!,
    );
    table.play({ type: 'MoveCard', cardId: timeline, to: { kind: 'encounterDeck' }, index: 0 });
    table.drawEncounterCard(roland);
    table.resolveRevelation(timeline);

    expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'willpower', difficulty: 2 });

    table.resolveTest('fail');
    table.takeWounds(roland);

    expect(table.state.investigators[0]?.tokens).toMatchObject({ damage: 1, horror: 1 });
    expect(idsIn(table.state, exploration)).toContain(timeline);
  });

  it.each<{ difficulty: Difficulty; outcome: 'pass' | 'fail'; clues: number }>([
    { difficulty: 'standard', outcome: 'fail', clues: 1 },
    { difficulty: 'standard', outcome: 'pass', clues: 0 },
    { difficulty: 'hard', outcome: 'pass', clues: 1 },
  ])(
    'places $clues clue on Templo Mayor, the nearest Ancient location, for the elder thing on $difficulty when Roland answers $outcome',
    ({ difficulty, outcome, clues }) => {
      const table = rolandsTurnWithTemploMayor(difficulty);
      const cluesBefore = table.state.cards[templeRuins]!.tokens.clue ?? 0;

      table.investigate(roland, { result: 'open' });
      table.resolveTest(outcome, { revealed: ['elderThing'] });

      expect(table.state.cards[templeRuins]!.tokens.clue).toBe(cluesBefore + clues);
    },
  );

  it('places the doom of Temples of Tenochtitlán, covering the Cathedral without an explorer, on the Serpent in the next-door Zócalo, not the Hand in Chapultepec Park', () => {
    const state = stateAfter(
      ctx,
      started(),
      { type: 'MoveCard', cardId: serpent, to: atLocation(zocalo) },
      { type: 'MoveCard', cardId: hand, to: atLocation(chapultepecPark) },
      {
        type: 'CoverLocation',
        locationId: cathedral,
        deck: explorationDeck,
        topId: instanceId(`${codes.templesOfTenochtitlanDoom}#1`),
      },
    );

    expect(state.cards[serpent]?.tokens.doom).toBe(1);
    expect(state.cards[hand]?.tokens.doom ?? 0).toBe(0);
  });

  it.each<{ side: 'easyStandard' | 'hardExpert'; elderThing: number }>([
    { side: 'easyStandard', elderThing: -4 },
    { side: 'hardExpert', elderThing: -4 },
  ])(
    'has the cultist and the tablet reveal another token and reads the elder thing as $elderThing on $side',
    ({ side, elderThing }) => {
      const tokens = theBoundaryBeyond.reference?.[side];

      expect(tokens?.cultist?.revealsAnother).toBeDefined();
      expect(tokens?.tablet?.revealsAnother).toBeDefined();
      expect(tokens?.elderThing?.modifier).toBe(elderThing);
    },
  );
});

describe('The Boundary Beyond Ancient locations’ lasting texts', () => {
  const serpent = instanceId(`${codes.serpentOfTenochtitlan}#1`);

  /**
   * The standalone game with `ancient` covering `presentDay`, no explorer there. The place keeps
   * the Present-Day location's id, the Ancient location's card now on it.
   */
  function covered(presentDay: InstanceId, ancient: CardCode, state = started()): GameState {
    return stateAfter(ctx, state, {
      type: 'CoverLocation',
      locationId: presentDay,
      deck: explorationDeck,
      topId: instanceId(`${ancient}#1`),
    });
  }

  it.each<{ from: string; zone: Zone }>([
    { from: 'the encounter deck', zone: { kind: 'encounterDeck' } },
    { from: 'the encounter discard pile, shuffled back first', zone: { kind: 'encounterDiscard' } },
  ])(
    'digs to the Serpent of Tenochtitlán, the standalone deck’s only Serpent enemy, from $from and spawns it in Templo Mayor over the Temple Ruins',
    ({ zone }) => {
      const serpentPlaced = stateAfter(ctx, started(), {
        type: 'MoveCard',
        cardId: serpent,
        to: zone,
      });

      const state = covered(templeRuins, codes.temploMayorSerpents, serpentPlaced);

      expect(state.cards[serpent]?.zone).toEqual(atLocation(templeRuins));
    },
  );

  describe('Canals of Tenochtitlán (shroud 5) over the Zócalo, the Serpent of Tenochtitlán (evade 3) in it', () => {
    const serpentInCanals = () =>
      stateAfter(ctx, covered(zocalo, codes.canalsOfTenochtitlanExhausted), {
        type: 'MoveCard',
        cardId: serpent,
        to: atLocation(zocalo),
      });

    it('gives the Serpent +2 evade', () => {
      const state = serpentInCanals();

      expect(effectiveValue(ctx, state, state.cards[serpent]!, 'evade')).toBe(5);
    });

    it.each([
      { serpent: 'ready', exhausted: false, shroud: 5 },
      { serpent: 'exhausted', exhausted: true, shroud: 2 },
    ])('has shroud $shroud with the $serpent Serpent there', ({ exhausted, shroud }) => {
      const state = exhausted
        ? stateAfter(ctx, serpentInCanals(), { type: 'ExhaustCard', cardId: serpent })
        : serpentInCanals();

      expect(effectiveValue(ctx, state, state.cards[zocalo]!, 'shroud')).toBe(shroud);
    });
  });

  describe('Canals of Tenochtitlán (shroud 2) with its resources, over the Zócalo', () => {
    it('enters with 4 resources, so shroud 2 + 4', () => {
      const state = covered(zocalo, codes.canalsOfTenochtitlanResources);

      expect(state.cards[zocalo]?.tokens.resource).toBe(4);
      expect(effectiveValue(ctx, state, state.cards[zocalo]!, 'shroud')).toBe(6);
    });

    it('drops 1 resource, and so 1 shroud, as the round ends', () => {
      const table = PlayTable.setUp(ctx, {
        seed: 1,
        difficulty: 'standard',
        investigators: [
          { id: roland, code: rolandBanks.code },
          { id: daisy, code: daisyWalker.code },
        ],
      });
      table.play(answer(`setupByHand:${setupKey('zocaloOrCoyoacan')}`, 'done'));
      table.play(answer(`setupByHand:${setupKey('poisoned')}`, 'done'));
      table.play({
        type: 'CoverLocation',
        locationId: zocalo,
        deck: explorationDeck,
        topId: instanceId(`${codes.canalsOfTenochtitlanResources}#1`),
      });
      table.nextPhase();
      for (const investigator of [roland, daisy]) {
        table.startTurn(investigator);
        table.endTurn(investigator);
      }
      while (table.state.meta.round === 1) table.nextPhase();

      expect(table.state.cards[zocalo]?.tokens.resource).toBe(3);
      expect(effectiveValue(ctx, table.state, table.state.cards[zocalo]!, 'shroud')).toBe(5);
    });
  });

  it.each([
    { where: 'on Chapultepec Hill over Chapultepec Park', at: chapultepecPark, willpower: 1 },
    { where: 'in the Zócalo', at: zocalo, willpower: 3 },
  ])('gives Roland (willpower 3) willpower $willpower $where', ({ at, willpower }) => {
    const onTheMap = covered(chapultepecPark, codes.chapultepecHillHex);
    const state =
      at === zocalo
        ? onTheMap
        : stateAfter(ctx, onTheMap, {
            type: 'MoveInvestigator',
            investigatorId: roland,
            to: at,
            ignoreConnections: true,
          });

    expect(skillValues(ctx, state, requireInvestigator(state, roland)).willpower).toBe(willpower);
  });
});

describe('The Boundary Beyond act 2, Past and Present', () => {
  const temploMayor = instanceId(`${codes.temploMayorSerpents}#1`);

  /**
   * Act 2 advanced with Templo Mayor, its clues still on it, covering the Temple Ruins; the lead
   * picks the first matching Ancient location for each Present-Day location, and Roland to dig for
   * the weakness of the other Templo Mayor.
   */
  function advanced(): GameState {
    let state = stateAfter(
      ctx,
      started(),
      { type: 'CoverLocation', locationId: templeRuins, deck: explorationDeck, topId: temploMayor },
      { type: 'Advance', deck: 'act' },
      ...rolandCrossesTheThreshold,
      { type: 'Advance', deck: 'act' },
    );
    const answerTo = (asked?: Decision) => {
      if (asked?.id === rolandDigsForAWeakness.decisionId) return rolandDigsForAWeakness;
      return asked?.id.startsWith('cover:') ? answer(asked.id, asked.options[0]!.id) : undefined;
    };
    for (let next = answerTo(state.pending[0]); next; next = answerTo(state.pending[0]))
      state = stateAfter(ctx, state, next);
    return state;
  }

  it('adds Templo Mayor to the victory display though clues are still on it', () => {
    expect(namesIn(advanced(), { kind: 'victoryDisplay' })).toEqual(['Templo Mayor']);
  });

  it('removes the agenda deck, agenda 3, Time Collapsing, becoming current beside act 3', () => {
    const state = advanced();

    expect(codesIn(state, { kind: 'agendaDeck' })).toEqual([codes.timeCollapsing]);
    expect(codesIn(state, { kind: 'actDeck' })).toEqual([codes.theReturnTrip]);
  });
});

describe('The Boundary Beyond act 2, Past and Present, advancing on 6 cleared Tenochtitlán locations', () => {
  /** Each Present-Day location and the Ancient location of its symbol placed on top of it. */
  const ancientOnTop: readonly [InstanceId, InstanceId][] = [
    [templeRuins, instanceId(`${codes.temploMayorSerpents}#1`)],
    [cathedral, instanceId(`${codes.templesOfTenochtitlanDamage}#1`)],
    [chapultepecPark, instanceId(`${codes.chapultepecHillDiscard}#1`)],
    [zocalo, instanceId(`${codes.canalsOfTenochtitlanResources}#1`)],
    [xochimilco, instanceId(`${codes.lakeXochimilcoActions}#1`)],
    [coyoacan, instanceId(`${codes.sacredWoodsDeck}#1`)],
  ];
  /** Act 2 current, the six Present-Day locations covered by Tenochtitlán ones holding their clues. */
  const allCovered = () =>
    stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'act' },
      ...rolandCrossesTheThreshold,
      ...ancientOnTop.map(
        ([locationId, topId]) =>
          ({ type: 'CoverLocation', locationId, deck: explorationDeck, topId }) as const,
      ),
    );
  /** Roland moves to each of `places` in turn and discovers every clue on the Tenochtitlán location covering it. */
  const rolandClears = (game: GameState, places: readonly InstanceId[]) =>
    places.reduce(
      (state, locationId) =>
        stateAfter(
          ctx,
          state,
          {
            type: 'MoveInvestigator',
            investigatorId: roland,
            to: locationId,
            ignoreConnections: true,
          },
          {
            type: 'DiscoverClues',
            investigatorId: roland,
            locationId,
            amount: state.cards[locationId]?.tokens.clue ?? 0,
          },
        ),
      game,
    );

  it('stays current with 5 of the 6 Tenochtitlán locations cleared, the Sacred Woods over Coyoacán still holding clues', () => {
    const cleared = rolandClears(allCovered(), [
      templeRuins,
      cathedral,
      chapultepecPark,
      zocalo,
      xochimilco,
    ]);

    expect(codesIn(cleared, { kind: 'actDeck' })[0]).toBe(codes.pastAndPresent);
  });

  it('advances as Roland discovers the last clue on the sixth Tenochtitlán location, the Sacred Woods over Coyoacán', () => {
    const cleared = rolandClears(
      allCovered(),
      ancientOnTop.map(([place]) => place),
    );
    // Act 2's reverse side places the other Templo Mayor.
    const advanced = stateAfter(ctx, cleared, rolandDigsForAWeakness);

    expect(codesIn(advanced, { kind: 'actDeck' })).toEqual([codes.theReturnTrip]);
  });
});

describe('The Boundary Beyond act 3, The Return Trip, spending clues in Templo Mayor', () => {
  const returnTrip = instanceId(`${codes.theReturnTrip}#1`);
  /**
   * Roland's turn with act 3 current, the Templo Mayor `version` on top of the Temple Ruins and
   * Roland there; Daisy at `daisyAt` (she starts in the Zócalo). Each holds 2 clues: 4, the 2 per
   * investigator the act asks, between them.
   */
  function rolandsTurnInTemploMayor(version: CardCode, daisyAt: InstanceId): PlayTable {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: [
        { id: roland, code: rolandBanks.code },
        { id: daisy, code: daisyWalker.code },
      ],
    });
    table.play(answer(`setupByHand:${setupKey('zocaloOrCoyoacan')}`, 'done'));
    table.play(answer(`setupByHand:${setupKey('poisoned')}`, 'done'));
    const commands: Command[] = [
      { type: 'Advance', deck: 'act', to: returnTrip },
      ...rolandCrossesTheThreshold,
      {
        type: 'CoverLocation',
        locationId: templeRuins,
        deck: explorationDeck,
        topId: instanceId(`${version}#1`),
      },
      ...(version === codes.temploMayorWeakness ? [rolandDigsForAWeakness] : []),
      {
        type: 'MoveInvestigator',
        investigatorId: roland,
        to: templeRuins,
        ignoreConnections: true,
      },
      { type: 'AdjustInvestigator', investigatorId: roland, token: 'clue', delta: 2 },
      { type: 'AdjustInvestigator', investigatorId: daisy, token: 'clue', delta: 2 },
    ];
    commands.forEach((command) => table.play(command));
    if (daisyAt !== zocalo)
      table.play({
        type: 'MoveInvestigator',
        investigatorId: daisy,
        to: daisyAt,
        ignoreConnections: true,
      });
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it.each([
    { version: codes.temploMayorSerpents, name: 'with the Serpents' },
    { version: codes.temploMayorWeakness, name: 'with the weakness' },
  ])(
    'ends the game with Resolution 1 as Roland and Daisy spend 4 clues in Templo Mayor $name',
    ({ version }) => {
      const table = rolandsTurnInTemploMayor(version, templeRuins);

      table.spendCluesToAdvanceAct();

      expect(table.state.meta).toMatchObject({
        ended: true,
        resolution: BOUNDARY_BEYOND_RESOLUTIONS.backThroughTheRift,
      });
    },
  );

  it('refuses the spend as unpaid while Daisy, with half the clues, waits in the Zócalo', () => {
    const table = rolandsTurnInTemploMayor(codes.temploMayorWeakness, zocalo);

    expect(rejectionOf(() => table.spendCluesToAdvanceAct())).toMatchObject({
      code: 'cardActionCostUnpaid',
      cardId: returnTrip,
      investigatorId: roland,
    });
  });
});

describe('The Boundary Beyond agenda 3, Time Collapsing', () => {
  it('ends the game with Resolution 2 as it advances', () => {
    const ended = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'agenda', to: instanceId(`${codes.timeCollapsing}#1`) },
      { type: 'Advance', deck: 'agenda' },
    );

    expect(ended.meta).toMatchObject({
      ended: true,
      resolution: BOUNDARY_BEYOND_RESOLUTIONS.leftBehind,
    });
  });
});

describe('The Boundary Beyond’s Serpent of Tenochtitlán', () => {
  const serpent = instanceId(`${codes.serpentOfTenochtitlan}#1`);
  const serpentIn = (location: InstanceId): Command => ({
    type: 'MoveCard',
    cardId: serpent,
    to: atLocation(location),
  });
  /** Lake Xochimilco, an Ancient location, over Xochimilco with 4 clues, no explorer there. */
  const lakeOverXochimilco: Command = {
    type: 'CoverLocation',
    locationId: xochimilco,
    deck: explorationDeck,
    topId: instanceId(`${codes.lakeXochimilcoHorror}#1`),
  };
  const clue = { type: 'MoveTokens', token: 'clue' } as const;

  it.each<{ where: string; moves: Command[]; keywords: string[] }>([
    {
      where: 'at the Ancient Lake Xochimilco with clues on it',
      moves: [lakeOverXochimilco, serpentIn(xochimilco)],
      keywords: ['alert', 'retaliate'],
    },
    {
      where: 'at Lake Xochimilco once its clues are gone',
      moves: [
        lakeOverXochimilco,
        serpentIn(xochimilco),
        { ...clue, amount: 'all', from: { card: xochimilco }, to: 'pool' },
      ],
      keywords: ['hunter'],
    },
    {
      where: 'at the Present-Day Xochimilco, though 1 clue is on it',
      moves: [
        serpentIn(xochimilco),
        { ...clue, amount: 1, from: 'pool', to: { card: xochimilco } },
      ],
      keywords: ['hunter'],
    },
    {
      where: 'engaged with Roland, who is in the Zócalo, while Lake Xochimilco has clues',
      moves: [lakeOverXochimilco, { type: 'MoveCard', cardId: serpent, to: engagedWith(roland) }],
      keywords: ['hunter'],
    },
  ])('has only $keywords $where', ({ moves, keywords }) => {
    const state = stateAfter(ctx, started(), ...moves);

    const stats = boardView(ctx, state).enemyStats(serpent);
    expect(stats.keywords.map(({ name }) => name).sort()).toEqual(keywords);
  });

  it('poisons Roland, its attack dealing him 1 damage', () => {
    const state = stateAfter(
      ctx,
      started(),
      { type: 'MoveCard', cardId: serpent, to: engagedWith(roland) },
      { type: 'EnemyAttacks', enemyId: serpent, investigatorId: roland },
      answer(`cardAttack:${serpent}:${roland}`, 'attack'),
    );

    expect(codesIn(state, threatAreaOf(roland))).toEqual([FORGOTTEN_AGE_CODES.poisoned]);
  });
});

describe('The Boundary Beyond’s Padma Amrita', () => {
  const padma = instanceId(`${codes.padmaAmrita}#1`);

  /** Padma attacked Roland, holding `clues`, once: she is engaged with him in the Zócalo. */
  function afterHerAttackOnRoland(clues: 0 | 1 | 2): PlayTable {
    const table = PlayTable.from(ctx, setupOf());
    table.play(answer(`setupByHand:${setupKey('zocaloOrCoyoacan')}`, 'done'));
    table.play(answer(`setupByHand:${setupKey('poisoned')}`, 'done'));
    table.play({ type: 'MoveCard', cardId: padma, to: engagedWith(roland) });
    if (clues > 0)
      table.play({
        type: 'MoveTokens',
        token: 'clue',
        amount: clues,
        from: 'pool',
        to: { investigator: roland },
      });
    table.play({ type: 'EnemyAttacks', enemyId: padma, investigatorId: roland });
    table.play(answer(`cardAttack:${padma}:${roland}`, 'attack'));
    return table;
  }

  it.each<{ clues: 1 | 2; left: 0 | 1 }>([
    { clues: 1, left: 0 },
    { clues: 2, left: 1 },
  ])(
    'turns 1 of Roland’s $clues clues to doom after she attacks him, with no horror',
    ({ clues, left }) => {
      const { state } = afterHerAttackOnRoland(clues);

      const { tokens } = requireInvestigator(state, roland);
      expect({ clue: tokens.clue ?? 0, doom: tokens.doom, horror: tokens.horror ?? 0 }).toEqual({
        clue: left,
        doom: 1,
        horror: 0,
      });
      expect(state.pending).toEqual([]);
    },
  );

  it('has Roland take 3 horror after she attacks him without a clue', () => {
    const table = afterHerAttackOnRoland(0);
    table.takeWounds(roland);

    const { tokens } = requireInvestigator(table.state, roland);
    expect({ doom: tokens.doom ?? 0, horror: tokens.horror }).toEqual({ doom: 0, horror: 3 });
  });

  it('keeps the clues of the Ancient Lake Xochimilco from being discovered while she is ready, not once she is exhausted', () => {
    const herInTheZocalo = stateAfter(
      ctx,
      started(),
      {
        type: 'CoverLocation',
        locationId: xochimilco,
        deck: explorationDeck,
        topId: instanceId(`${codes.lakeXochimilcoHorror}#1`),
      },
      { type: 'MoveCard', cardId: padma, to: engagedWith(daisy) },
    );
    const forbiddenAtTheLake = (state: GameState) =>
      boardView(ctx, state).location(xochimilco).forbidden;

    expect(forbiddenAtTheLake(herInTheZocalo)).toEqual(['discoverClues']);
    const exhausted = stateAfter(ctx, herInTheZocalo, { type: 'ExhaustCard', cardId: padma });
    expect(forbiddenAtTheLake(exhausted)).toBeUndefined();
  });
});

describe('The Boundary Beyond’s Hands of the Brotherhood', () => {
  const readyHand = instanceId(`${codes.handOfTheBrotherhood}#1`);
  const exhaustedHand = instanceId(`${codes.handOfTheBrotherhood}#2`);
  /** The doom on the ready Hand and on the exhausted one. */
  const doomOnTheHands = ({ cards }: GameState) => ({
    ready: cards[readyHand]?.tokens.doom ?? 0,
    exhausted: cards[exhaustedHand]?.tokens.doom ?? 0,
  });

  /**
   * Roland at Xochimilco with 4 clues, those the Ancient Lake Xochimilco enters play with on top of
   * it if `ancient`, else 4 from the pool; a ready and an exhausted Hand in the Chapultepec Park.
   */
  function rolandAtXochimilco(ancient: boolean): GameState {
    const fourClues: Command = ancient
      ? {
          type: 'CoverLocation',
          locationId: xochimilco,
          deck: explorationDeck,
          topId: instanceId(`${codes.lakeXochimilcoHorror}#1`),
        }
      : { type: 'MoveTokens', token: 'clue', amount: 4, from: 'pool', to: { card: xochimilco } };
    return stateAfter(
      ctx,
      started(),
      fourClues,
      { type: 'MoveInvestigator', investigatorId: roland, to: xochimilco, ignoreConnections: true },
      { type: 'MoveCard', cardId: readyHand, to: atLocation(chapultepecPark) },
      { type: 'MoveCard', cardId: exhaustedHand, to: atLocation(chapultepecPark) },
      { type: 'ExhaustCard', cardId: exhaustedHand },
    );
  }

  it.each<{ from: string; ancient: boolean; onTheReadyOne: 0 | 1 }>([
    { from: 'the Ancient Lake Xochimilco', ancient: true, onTheReadyOne: 1 },
    { from: 'the Present-Day Xochimilco', ancient: false, onTheReadyOne: 0 },
  ])(
    'have $onTheReadyOne doom on the ready one and none on the exhausted one after Roland discovers all 4 clues of $from',
    ({ ancient, onTheReadyOne }) => {
      const after = stateAfter(ctx, rolandAtXochimilco(ancient), {
        type: 'DiscoverClues',
        investigatorId: roland,
        locationId: xochimilco,
        amount: 4,
      });

      expect(doomOnTheHands(after)).toEqual({ ready: onTheReadyOne, exhausted: 0 });
    },
  );

  it.each([
    { where: 'the connecting Coyoacán', at: coyoacan, explores: false },
    { where: 'the Chapultepec Park two locations away', at: chapultepecPark, explores: true },
  ])(
    'let Roland in the Zócalo explore with a ready one in $where: $explores',
    ({ at, explores }) => {
      const table = PlayTable.from(ctx, setupOf());
      table.play(answer(`setupByHand:${setupKey('zocaloOrCoyoacan')}`, 'done'));
      table.play(answer(`setupByHand:${setupKey('poisoned')}`, 'done'));
      table.play({ type: 'MoveCard', cardId: readyHand, to: atLocation(at) });
      table.nextPhase();
      table.startTurn(roland);

      expect(table.board.cardActions(roland).some(({ cardId }) => cardId === zocalo)).toBe(
        explores,
      );
    },
  );
});

/** `who` walks from the Zócalo to `place` without spending actions: to Chapultepec Park through Coyoacán. */
function walkFromTheZocalo(table: PlayTable, who: InvestigatorId, place: InstanceId): void {
  if (place === chapultepecPark) table.moveTo(who, coyoacan, { free: true });
  table.moveTo(who, place, { free: true });
}

/** Roland in `place` with the Ancient `top` on it, on his turn with 3 actions. */
function rolandAt(place: InstanceId, top: CardCode): PlayTable {
  const table = PlayTable.from(ctx, setupOf());
  table.answerDecision(
    decisionId(`setupByHand:${setupKey('zocaloOrCoyoacan')}`),
    'setup by hand done',
  );
  table.answerDecision(decisionId(`setupByHand:${setupKey('poisoned')}`), 'setup by hand done');
  table.play({
    type: 'CoverLocation',
    locationId: place,
    deck: explorationDeck,
    topId: instanceId(`${top}#1`),
  });
  if (top === codes.temploMayorWeakness) table.play(rolandDigsForAWeakness);
  table.nextPhase();
  table.startTurn(roland);
  walkFromTheZocalo(table, roland, place);
  return table;
}

describe('The Boundary Beyond’s Ancient locations while Roland is there', () => {
  it.each([
    { damage: 6, left: 3, difficulty: 1 },
    { damage: 5, left: 4, difficulty: 3 },
  ])(
    'test $difficulty at the Temples of Tenochtitlán (shroud 3) with $left remaining health',
    ({ damage, difficulty }) => {
      const table = rolandAt(cathedral, codes.templesOfTenochtitlanDamage);
      table.takeDamage(roland, damage);

      expect(investigationDifficulty(table, roland)).toBe(difficulty);
    },
  );

  it.each([
    { horror: 2, left: 3, difficulty: 2 },
    { horror: 1, left: 4, difficulty: 4 },
  ])(
    'test $difficulty at Lake Xochimilco (shroud 4) with $left remaining sanity',
    ({ horror, difficulty }) => {
      const table = rolandAt(xochimilco, codes.lakeXochimilcoHorror);
      table.takeHorror(roland, horror);

      expect(investigationDifficulty(table, roland)).toBe(difficulty);
    },
  );

  it('test 6 at the other Lake Xochimilco (shroud 2) with 2 actions left after the investigation’s', () => {
    const table = rolandAt(xochimilco, codes.lakeXochimilcoActions);

    expect(investigationDifficulty(table, roland)).toBe(6);
  });

  it('test the printed 6 at the Sacred Woods that lose shroud for each asset though Roland controls the Laboratory Assistant, as the players subtract it', () => {
    const table = rolandAt(coyoacan, codes.sacredWoodsAssets);
    table.play({
      type: 'PutAssetIntoPlay',
      investigatorId: roland,
      code: laboratoryAssistant.code,
    });

    expect(investigationDifficulty(table, roland)).toBe(6);
  });

  it('make each card he plays cost 2 more at the Sacred Woods with shroud 6', () => {
    const { board } = rolandAt(coyoacan, codes.sacredWoodsAssets);

    expect(board.investigator(roland).cardCostChange).toBe(2);
  });
});

describe('The Boundary Beyond’s Ancient locations’ actions that discover clues', () => {
  const serpent = instanceId(`${codes.serpentOfTenochtitlan}#1`);
  const hand = instanceId(`${codes.handOfTheBrotherhood}#1`);
  /** The clues Roland holds and those left on `place`. */
  const cluesOf = ({ board }: PlayTable, place: InstanceId) => ({
    roland: board.investigator(roland).clues,
    left: board.location(place).clues,
  });

  it('give Roland 2 of the 4 clues of the Temples of Tenochtitlán for 1 doom on the Hand he picks over the Serpent', () => {
    const table = rolandAt(cathedral, codes.templesOfTenochtitlanDoom);
    table.play({ type: 'MoveCard', cardId: serpent, to: atLocation(xochimilco) });
    table.play({ type: 'MoveCard', cardId: hand, to: atLocation(coyoacan) });
    // A ready Hand would lock the actions next to it.
    table.play({ type: 'ExhaustCard', cardId: hand });

    table.useCardAction(roland, cathedral);
    table.play(answer(`pick:${cathedral}`, hand));

    expect(table.state.cards[hand]?.tokens.doom).toBe(1);
    expect(table.state.cards[serpent]?.tokens.doom ?? 0).toBe(0);
    expect(cluesOf(table, cathedral)).toEqual({ roland: 2, left: 2 });
  });

  it('give Roland, with Words of Power, no clue once the doom is on the Serpent at the Temples of Tenochtitlán', () => {
    const table = rolandAt(cathedral, codes.templesOfTenochtitlanDoom);
    const wordsOfPower = instanceId(`${FORGOTTEN_AGE_CODES.wordsOfPower}#1`);
    // It forbids Roland to discover clues while an enemy with doom is at his location.
    table.play({ type: 'MoveCard', cardId: wordsOfPower, to: threatAreaOf(roland) });
    table.play({ type: 'MoveCard', cardId: serpent, to: atLocation(cathedral) });
    table.play({ type: 'ExhaustCard', cardId: serpent });

    table.useCardAction(roland, cathedral);

    expect(table.state.cards[serpent]?.tokens.doom).toBe(1);
    expect(cluesOf(table, cathedral)).toEqual({ roland: 0, left: 4 });
  });

  it('refuse Roland the Temples of Tenochtitlán’s with no enemy in play to place the doom on', () => {
    const table = rolandAt(cathedral, codes.templesOfTenochtitlanDoom);

    expect(rejectionOf(() => table.useCardAction(roland, cathedral))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('refuse Roland the Temples of Tenochtitlán’s while the only enemy in play, a Serpent in Handcuffs, takes no doom', () => {
    const table = rolandAt(cathedral, codes.templesOfTenochtitlanDoom);
    table.play({ type: 'MoveCard', cardId: serpent, to: atLocation(xochimilco) });
    table.play({ type: 'AttachPlayerCard', hostId: serpent, code: handcuffs.code });

    expect(rejectionOf(() => table.useCardAction(roland, cathedral))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('put the doom of the Temples of Tenochtitlán on the Hand without asking while the Serpent is in Handcuffs', () => {
    const table = rolandAt(cathedral, codes.templesOfTenochtitlanDoom);
    table.play({ type: 'MoveCard', cardId: serpent, to: atLocation(xochimilco) });
    table.play({ type: 'AttachPlayerCard', hostId: serpent, code: handcuffs.code });
    table.play({ type: 'MoveCard', cardId: hand, to: atLocation(coyoacan) });
    // A ready Hand would lock the actions next to it.
    table.play({ type: 'ExhaustCard', cardId: hand });

    table.useCardAction(roland, cathedral);

    expect(table.state.cards[hand]?.tokens.doom).toBe(1);
    expect(cluesOf(table, cathedral)).toEqual({ roland: 2, left: 2 });
  });

  it('tell Roland to shuffle a weakness into his deck for 2 of the 4 clues of Templo Mayor', () => {
    const table = rolandAt(templeRuins, codes.temploMayorWeakness);
    const before = table.events.length;

    table.useCardAction(roland, templeRuins);

    expect(deferredCommands(table.events.slice(before))).toMatchObject([
      { type: 'ShuffleWeaknessIntoDeck', investigatorId: roland },
    ]);
    expect(cluesOf(table, templeRuins)).toEqual({ roland: 2, left: 2 });
  });

  it('tell Roland to discard his hand for 2 of the 4 clues of Chapultepec Hill', () => {
    const table = rolandAt(chapultepecPark, codes.chapultepecHillDiscard);

    table.useCardAction(roland, chapultepecPark);

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardHandDownTo', investigatorId: roland, keep: 0 },
    ]);
    expect(cluesOf(table, chapultepecPark)).toEqual({ roland: 2, left: 2 });
  });

  it('place Roland’s doom on the Serpent engaged with him at the Temples of Tenochtitlán before it attacks him, the clues waiting', () => {
    const table = rolandAt(cathedral, codes.templesOfTenochtitlanDoom);
    table.play({ type: 'MoveCard', cardId: serpent, to: engagedWith(roland) });

    table.useCardAction(roland, cathedral);

    expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${serpent}`]);
    expect(table.state.cards[serpent]?.tokens.doom).toBe(1);
    expect(cluesOf(table, cathedral)).toEqual({ roland: 0, left: 4 });
  });

  it.each([
    {
      cost: 'discard his hand at Chapultepec Hill',
      at: chapultepecPark,
      top: codes.chapultepecHillDiscard,
      told: 'DiscardHandDownTo',
    },
    {
      cost: 'shuffle a weakness into his deck at Templo Mayor',
      at: templeRuins,
      top: codes.temploMayorWeakness,
      told: 'ShuffleWeaknessIntoDeck',
    },
  ])(
    'tell Roland to $cost before the Serpent engaged with him attacks, the clues waiting',
    ({ at, top, told }) => {
      const table = rolandAt(at, top);
      table.play({ type: 'MoveCard', cardId: serpent, to: engagedWith(roland) });
      const before = table.events.length;

      table.useCardAction(roland, at);

      expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${serpent}`]);
      expect(deferredCommands(table.events.slice(before))).toMatchObject([{ type: told }]);
      expect(cluesOf(table, at)).toEqual({ roland: 0, left: 4 });
    },
  );

  it.each([
    { name: 'Temples of Tenochtitlán', at: cathedral, top: codes.templesOfTenochtitlanDoom },
    { name: 'Chapultepec Hill', at: chapultepecPark, top: codes.chapultepecHillDiscard },
    { name: 'Templo Mayor', at: templeRuins, top: codes.temploMayorWeakness },
  ])('refuse Daisy the action of $name in the round Roland has used it', ({ at, top }) => {
    const table = rolandAt(at, top);
    table.play({ type: 'MoveCard', cardId: serpent, to: atLocation(xochimilco) });
    table.useCardAction(roland, at);
    table.endTurn(roland);
    table.startTurn(daisy);
    walkFromTheZocalo(table, daisy, at);

    expect(rejectionOf(() => table.useCardAction(daisy, at))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });

  it('refuse Roland Chapultepec Hill’s while a ready Padma Amrita is in play', () => {
    const table = rolandAt(chapultepecPark, codes.chapultepecHillDiscard);
    const padma = instanceId(`${codes.padmaAmrita}#1`);
    table.play({ type: 'MoveCard', cardId: padma, to: atLocation(xochimilco) });

    expect(rejectionOf(() => table.useCardAction(roland, chapultepecPark))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('give Roland both clues of the Sacred Woods', () => {
    const table = rolandAt(coyoacan, codes.sacredWoodsDeck);

    table.useCardAction(roland, coyoacan);

    expect(cluesOf(table, coyoacan)).toEqual({ roland: 2, left: 0 });
  });

  it.each([
    {
      name: 'Temples of Tenochtitlán',
      at: cathedral,
      top: codes.templesOfTenochtitlanDoom,
      clues: 4,
    },
    { name: 'Chapultepec Hill', at: chapultepecPark, top: codes.chapultepecHillDiscard, clues: 4 },
    { name: 'Templo Mayor', at: templeRuins, top: codes.temploMayorWeakness, clues: 4 },
    { name: 'Sacred Woods', at: coyoacan, top: codes.sacredWoodsDeck, clues: 2 },
  ])('refuse Roland the action of $name once its $clues clues are gone', ({ at, top, clues }) => {
    const table = rolandAt(at, top);
    table.play({ type: 'MoveCard', cardId: serpent, to: atLocation(xochimilco) });
    table.play({ type: 'DiscoverClues', investigatorId: roland, locationId: at, amount: clues });

    expect(rejectionOf(() => table.useCardAction(roland, at))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });
});

describe('The Boundary Beyond’s Templo Mayor with the Serpents', () => {
  const temploMayor = templeRuins;
  /** Roland in the Templo Mayor (2 clues), on his turn, and the Serpent it spawned engaged with him. */
  function rolandAndASerpent(): { table: PlayTable; serpent: InstanceId } {
    const table = rolandAt(temploMayor, codes.temploMayorSerpents);
    const [serpent] = idsIn(table.state, engagedWith(roland));
    if (serpent === undefined) throw new Error('the Templo Mayor spawned no Serpent');
    return { table, serpent: instanceId(serpent) };
  }

  it.each<{ does: string; act: (table: PlayTable, serpent: InstanceId) => void }>([
    { does: 'defeats', act: (table, serpent) => table.fight(roland, serpent, { damage: 10 }) },
    { does: 'evades', act: (table, serpent) => table.evade(roland, serpent) },
  ])('offers Roland 1 of its 2 clues after he $does the Serpent there', ({ act }) => {
    const { table, serpent } = rolandAndASerpent();

    act(table, serpent);
    table.answerOnly('use reaction');

    expect(table.board.investigator(roland).clues).toBe(1);
    expect(table.board.location(temploMayor)).toMatchObject({ clues: 1 });
  });

  it('asks Roland nothing after he evades the Serpent with no clue left there', () => {
    const { table, serpent } = rolandAndASerpent();
    table.play({
      type: 'DiscoverClues',
      investigatorId: roland,
      locationId: temploMayor,
      amount: 2,
    });

    table.evade(roland, serpent);

    expect(table.state.pending).toEqual([]);
  });

  it('asks Roland nothing after he evades it again, readied, in the phase he used it', () => {
    const { table, serpent } = rolandAndASerpent();
    table.evade(roland, serpent);
    table.answerOnly('use reaction');
    table.play({ type: 'ReadyCard', cardId: serpent });

    table.evade(roland, serpent);

    expect(table.state.pending).toEqual([]);
  });
});

describe('The Boundary Beyond’s Chapultepec Hill with the Hex reaction', () => {
  it('offers Roland 1 of its 2 clues after he draws Words of Power, a Hex', () => {
    const wordsOfPower = instanceId(`${FORGOTTEN_AGE_CODES.wordsOfPower}#1`);
    const table = rolandAt(chapultepecPark, codes.chapultepecHillHex);
    table.play({ type: 'MoveCard', cardId: wordsOfPower, to: { kind: 'encounterDeck' }, index: 0 });

    table.drawEncounterCard(roland);
    table.resolveRevelation(wordsOfPower);
    table.answerOnly('use reaction');

    expect(table.board.investigator(roland).clues).toBe(1);
    expect(table.board.location(chapultepecPark)).toMatchObject({ clues: 1 });
  });

  it('offers Roland a clue after he explores Timeline Destabilization, a Hex his failed test shuffles back into the exploration deck', () => {
    const timeline = instanceId(`${codes.timelineDestabilization}#1`);
    const table = rolandAt(chapultepecPark, codes.chapultepecHillHex);
    table.play({ type: 'MoveCard', cardId: timeline, to: exploration, index: 0 });

    // From the exploration deck itself: Chapultepec Hill prints no Explore action.
    table.play(explore(roland, explorationDeck));
    table.resolveRevelation(timeline);
    table.resolveTest('fail');
    table.takeWounds(roland);

    expect(idsIn(table.state, exploration)).toContain(timeline);
    table.answerOnly('use reaction');
    expect(table.board.investigator(roland).clues).toBe(1);
  });

  it('asks Roland nothing after he draws Words of Power with no clue left there', () => {
    const wordsOfPower = instanceId(`${FORGOTTEN_AGE_CODES.wordsOfPower}#1`);
    const table = rolandAt(chapultepecPark, codes.chapultepecHillHex);
    table.play({ type: 'MoveCard', cardId: wordsOfPower, to: { kind: 'encounterDeck' }, index: 0 });
    table.play({
      type: 'DiscoverClues',
      investigatorId: roland,
      locationId: chapultepecPark,
      amount: 2,
    });

    table.drawEncounterCard(roland);
    table.resolveRevelation(wordsOfPower);

    expect(table.state.pending).toEqual([]);
  });
});

describe('The Boundary Beyond’s Xochimilco, where nobody can gain resources', () => {
  it('refuses Roland a resource action there', () => {
    const table = PlayTable.from(ctx, setupOf());
    table.answerDecision(
      decisionId(`setupByHand:${setupKey('zocaloOrCoyoacan')}`),
      'setup by hand done',
    );
    table.answerDecision(decisionId(`setupByHand:${setupKey('poisoned')}`), 'setup by hand done');
    table.nextPhase();
    table.startTurn(roland);
    walkFromTheZocalo(table, roland, xochimilco);

    expect(rejectionOf(() => table.takeResource(roland))).toMatchObject({
      code: 'restrictedFor',
      cannot: 'gain',
      what: 'resources',
      cardId: xochimilco,
    });
  });

  it('gives Roland a resource there again once Lake Xochimilco is on top of it', () => {
    const table = rolandAt(xochimilco, codes.lakeXochimilcoHorror);
    const before = table.board.investigator(roland).resources;

    table.takeResource(roland);

    expect(table.board.investigator(roland).resources).toBe(before + 1);
  });
});

describe('The Boundary Beyond’s Ancient locations that discard player cards as they enter play', () => {
  /** What the players discard as `top` covers `place`, `there` having walked in from the Zócalo. */
  function discardsAs(top: CardCode, place: InstanceId, there: InvestigatorId[]): Command[] {
    const table = PlayTable.from(ctx, setupOf());
    table.answerDecision(
      decisionId(`setupByHand:${setupKey('zocaloOrCoyoacan')}`),
      'setup by hand done',
    );
    table.answerDecision(decisionId(`setupByHand:${setupKey('poisoned')}`), 'setup by hand done');
    table.nextPhase();
    there.forEach((who) => walkFromTheZocalo(table, who, place));
    const before = table.events.length;
    table.play({
      type: 'CoverLocation',
      locationId: place,
      deck: explorationDeck,
      topId: instanceId(`${top}#1`),
    });
    return deferredCommands(table.events.slice(before));
  }

  it.each([
    {
      name: 'Chapultepec Hill',
      place: chapultepecPark,
      top: codes.chapultepecHillDiscard,
      who: 'Roland and Daisy, both there,',
      there: [roland, daisy],
      discards: [
        { type: 'DiscardFromHand', investigatorId: roland, amount: 2, atRandom: true },
        { type: 'DiscardFromHand', investigatorId: daisy, amount: 2, atRandom: true },
      ],
    },
    {
      name: 'Sacred Woods',
      place: coyoacan,
      top: codes.sacredWoodsDeck,
      who: 'Roland, not Daisy in the Zócalo,',
      there: [roland],
      discards: [{ type: 'DiscardFromDeck', investigatorId: roland, amount: 10 }],
    },
  ])('has $who discard as $name enters play', ({ place, top, there, discards }) => {
    expect(discardsAs(top, place, there)).toMatchObject(discards);
  });
});

describe('The Boundary Beyond’s Templo Mayor with the weakness (04175) as it enters play', () => {
  const temploMayor = instanceId(`${codes.temploMayorWeakness}#1`);

  it('has Roland, who explored it, dig for a weakness without asking', () => {
    const table = PlayTable.from(ctx, setupOf());
    table.answerDecision(
      decisionId(`setupByHand:${setupKey('zocaloOrCoyoacan')}`),
      'setup by hand done',
    );
    table.answerDecision(decisionId(`setupByHand:${setupKey('poisoned')}`), 'setup by hand done');
    table.play({ type: 'MoveCard', cardId: temploMayor, to: exploration, index: 0 });
    table.nextPhase();
    table.startTurn(roland);
    walkFromTheZocalo(table, roland, templeRuins);
    const before = table.events.length;

    table.useCardAction(roland, templeRuins);

    // Act 1's reverse side is all that is asked.
    expect(table.state.pending.map(({ id }) => id)).toEqual([`test:${crossingTheThreshold}`]);
    expect(deferredCommands(table.events.slice(before))).toMatchObject([
      { type: 'DigForWeakness', investigatorId: roland },
    ]);
  });

  it('has Daisy dig when nobody explored it and she is picked', () => {
    const table = PlayTable.from(ctx, setupOf());
    table.answerDecision(
      decisionId(`setupByHand:${setupKey('zocaloOrCoyoacan')}`),
      'setup by hand done',
    );
    table.answerDecision(decisionId(`setupByHand:${setupKey('poisoned')}`), 'setup by hand done');
    table.play({
      type: 'CoverLocation',
      locationId: templeRuins,
      deck: explorationDeck,
      topId: temploMayor,
    });
    const before = table.events.length;

    table.play(answer(`pick:${templeRuins}`, daisy));

    expect(deferredCommands(table.events.slice(before))).toMatchObject([
      { type: 'DigForWeakness', investigatorId: daisy },
    ]);
  });
});
