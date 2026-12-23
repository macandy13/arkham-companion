import { describe, expect, it } from 'vitest';
import {
  atLocation,
  beneath,
  campaign,
  cardCode,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  explorationDeck,
  instanceId,
  investigatorId,
  PlayTable,
  resolutionId,
  scenario,
  scenarioDeck,
  skillTestSuggestion,
  type CampaignLog,
  type ChaosToken,
  type Difficulty,
  type GameState,
  type InstanceId,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  idsIn,
  daisyMember,
  makeCampaignLog,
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
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(boundaryBeyondCards, zealotInvestigatorCards),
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

  it('sets aside Padma Amrita and the four Poisoned weaknesses', () => {
    expect(namesIn(started(), { kind: 'setAside' })).toEqual([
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
    table.play({ type: 'MoveCard', cardId: top, to: exploration, index: 0 });
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('places the diamond Canals of Tenochtitlán with 4 resources on the diamond Zócalo, which goes beneath', () => {
    const table = rolandsTurn(canals);

    table.play({ type: 'UseCardAction', investigatorId: roland, cardId: zocalo, action: 0 });

    expect(table.state.cards[zocalo]).toMatchObject({
      code: codes.canalsOfTenochtitlanResources,
      tokens: { resource: 4 },
    });
    expect(codesIn(table.state, beneath(zocalo))).toEqual([codes.zocalo]);
    expect(table.state.investigators[0]?.locationId).toBe(zocalo);
  });

  it('leaves the Zócalo in place when the explored star Sacred Woods doesn’t match its diamond', () => {
    const table = rolandsTurn(sacredWoods);

    table.play({ type: 'UseCardAction', investigatorId: roland, cardId: zocalo, action: 0 });

    expect(table.state.cards[zocalo]?.code).toBe(codes.zocalo);
  });
  it('lets Roland take 1 horror to explore from Coyoacán, the star Sacred Woods covering it', () => {
    const table = rolandsTurn(sacredWoods);
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: coyoacan });

    table.play({ type: 'UseCardAction', investigatorId: roland, cardId: coyoacan, action: 0 });
    table.answerOnly('scenario.theBoundaryBeyond.coyoacan.horror');
    table.takeWounds(roland);

    expect(table.state.investigators[0]?.tokens.horror).toBe(1);
    expect(table.state.cards[coyoacan]?.code).toBe(codes.sacredWoodsDeck);
  });
});

describe('The Boundary Beyond agenda 2, The Barrier Is Thin', () => {
  const lakeXochimilco = instanceId(`${codes.lakeXochimilcoHorror}#1`);
  const xochimilco = instanceId(`${codes.xochimilco}#1`);

  /**
   * The standalone game at agenda 2 with Lake Xochimilco (no clues left on it) on top of
   * Xochimilco, and Roland holding 2 clues.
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

  it('adds the clue-less Lake Xochimilco to the victory display, an Ancient location covering Xochimilco anew', () => {
    const state = advanced();

    expect(namesIn(state, { kind: 'victoryDisplay' })).toEqual(['Lake Xochimilco']);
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
    if (act === 'act 2') state = stateAfter(ctx, state, { type: 'Advance', deck: 'act' });
    else
      state = stateAfter(ctx, state, {
        type: 'Advance',
        deck: 'act',
        to: instanceId(`${codes.theReturnTrip}#1`),
      });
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
      'AwardXp 3',
      'AwardXp 3',
      `${story.ichtacaHasConfidence}: true`,
      'scenario.theBoundaryBeyond.resolution.harbinger',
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
    if (temploMayorInPlay)
      table.play({
        type: 'CoverLocation',
        locationId: templeRuins,
        deck: explorationDeck,
        topId: temploMayor,
      });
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
