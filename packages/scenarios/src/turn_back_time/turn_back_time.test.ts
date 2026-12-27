import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankLocation,
  explore,
  mapId,
  newGame,
  placeLocation,
  setAside,
  boardView,
  PlayTable,
  campaign,
  cardCode,
  cardDbWith,
  cardStats,
  currentCard,
  emptyState,
  execute,
  explorationDeck,
  instanceId,
  investigatorId,
  playAreaOf,
  scenario,
  scenarioDeck,
  skillTestSuggestion,
  type CampaignLog,
  type Command,
  type ChaosToken,
  type Difficulty,
  type GameState,
  type InvestigatorId,
  type ScenarioContext,
  type ScenarioOutcome,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  cardIn,
  codesIn,
  daisyMember,
  makeCampaignLog,
  resolutionSummary,
  rolandMember,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  FORGOTTEN_AGE_STORY,
  TEMPLE_RUINS,
  TURN_BACK_TIME_CODES,
  TURN_BACK_TIME_RESOLUTIONS,
  theUntamedWilds,
  turnBackTime,
  turnBackTimeCards,
  turnBackTimeResolutions,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(turnBackTimeCards, zealotInvestigatorCards),
  scenario: turnBackTime,
};
const codes = TURN_BACK_TIME_CODES;
const story = FORGOTTEN_AGE_STORY;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const entryway = instanceId(`${codes.entryway}#1`);
const chamberOfTime = instanceId(`${codes.chamberOfTime}#1`);
const yig = instanceId(`${codes.yig}#1`);
const relic = instanceId(`${codes.relicOfAgesRepossessThePast}#1`);
const exploration = scenarioDeck(explorationDeck);
const setupKey = 'scenario.turnBackTime.setup';
const advanceAct: Command = { type: 'Advance', deck: 'act' };

/** The campaign log after Shattered Aeons' Resolution 5, Roland and Daisy in the team. */
const log: CampaignLog = makeCampaignLog({
  investigators: [rolandMember, daisyMember],
  story: { [story.turnedBackTime]: { kind: 'flag', value: true } },
  chaosBag: ['0', '-1', 'skull'],
  scenarioIds: [turnBackTime.id],
});

/** Roland's and Daisy's campaign game once setup has run with seed 1 and its by-hand lines are done. */
function started(): GameState {
  const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    ...(setup.byHand ?? []).map((key) => answer(`setupByHand:${key}`, 'done')),
  );
}

/** Card names in `zone`, sorted. */
function namesIn(state: GameState, zone: Zone): string[] {
  return codesIn(state, zone)
    .map((code) => cardStats(ctx.cards, cardCode(code)).name)
    .sort();
}

/** The name of the current card of `deck`. */
function currentName(state: GameState, deck: 'agenda' | 'act'): string | undefined {
  const card = currentCard(state, deck);
  return card && cardStats(ctx.cards, card.code).name;
}

describe('Turn Back Time setup', () => {
  it('puts the Entryway into play, Roland and Daisy there', () => {
    const state = started();

    expect(namesIn(state, { kind: 'location', mapId: TEMPLE_RUINS })).toEqual(['Entryway']);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([entryway, entryway]);
  });

  it('starts at The Doom of Eztli’s agenda 1, Something Stirs…, and the new act 1, Into the Ruins Once Again', () => {
    const state = started();

    expect(currentName(state, 'agenda')).toBe('Something Stirs…');
    expect(currentName(state, 'act')).toBe('Into the Ruins Once Again');
  });

  it('shuffles the five Ancient locations, Ill Omen, Deep Dark, Final Mistake, Entombed and Crypt Chill into the exploration deck', () => {
    expect(namesIn(started(), exploration)).toEqual([
      'Ancient Hall',
      'Burial Pit',
      'Crypt Chill',
      'Deep Dark',
      'Entombed',
      'Final Mistake',
      'Grand Chamber',
      'Ill Omen',
      'Secret Passage',
      'Underground Ruins',
    ]);
  });

  it('sets aside the Chamber of Time, the Harbinger of Valusia, the Relic of Ages, Yig and the four Poisoned weaknesses', () => {
    expect(namesIn(started(), { kind: 'setAside' })).toEqual([
      'Chamber of Time',
      'Harbinger of Valusia',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Relic of Ages',
      'Yig',
    ]);
  });

  it('sets aside the Relic of Ages the players take from its owner’s deck, Repossess the Past, not …A Device, of Some Sort', () => {
    const state = started();

    expect(codesIn(state, { kind: 'setAside' })).toContain(codes.relicOfAgesRepossessThePast);
    expect(Object.values(state.cards).map(({ code }) => code)).not.toContain(codes.relicOfAges);
  });

  it('leaves crossing off the log, the relics and the Poisoned weaknesses in decks to the players', () => {
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });

    expect(setup.byHand).toEqual([
      `${setupKey}.crossOff`,
      `${setupKey}.relics`,
      `${setupKey}.poisoned`,
    ]);
  });

  it('adds an elder thing token to the campaign’s bag', () => {
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });

    expect(execute(ctx, emptyState(), setup).state.chaosBag).toEqual([
      '0',
      '-1',
      'skull',
      'elderThing',
    ]);
  });

  it('starts a standalone game with The Forgotten Age’s campaign setup bag, as The Untamed Wilds does', () => {
    const setup = scenario.compileSetup(ctx, { seed: 1, difficulty: 'hard', investigators });

    expect(execute(ctx, emptyState(), setup).state.chaosBag).toEqual(theUntamedWilds.chaosBag.hard);
  });
});

describe('Turn Back Time reference card in Roland’s test at the Entryway', () => {
  /** The game on `difficulty` with 2 doom on the Entryway and 1 on the Chamber of Time, both in play. */
  function withDoom(difficulty: Difficulty): GameState {
    const state = stateAfter(ctx, started(), {
      type: 'PutLocationIntoPlay',
      locationId: chamberOfTime,
      mapId: TEMPLE_RUINS,
    });
    return {
      ...state,
      meta: { ...state.meta, difficulty },
      cards: {
        ...state.cards,
        [entryway]: { ...state.cards[entryway]!, tokens: { doom: 2 } },
        [chamberOfTime]: { ...state.cards[chamberOfTime]!, tokens: { doom: 1 } },
      },
    };
  }

  it.each<{ difficulty: Difficulty; token: ChaosToken; change: number; reads: string }>([
    { difficulty: 'standard', token: 'skull', change: -2, reads: 'the 2 locations with doom' },
    { difficulty: 'expert', token: 'skull', change: -3, reads: 'the 3 doom on locations' },
    { difficulty: 'standard', token: 'elderThing', change: -4, reads: 'its printed -4' },
    { difficulty: 'expert', token: 'elderThing', change: -6, reads: 'its printed -6' },
  ])('reads the $token as $change on $difficulty: $reads', ({ difficulty, token, change }) => {
    const suggestion = skillTestSuggestion(
      ctx,
      withDoom(difficulty),
      { investigatorId: roland, skill: 'willpower', difficulty: 3, locationId: entryway },
      { tokens: [token] },
    );

    expect(suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change).toBe(change);
  });

  it.each<{ difficulty: Difficulty; outcome: 'pass' | 'fail'; doom: number }>([
    { difficulty: 'standard', outcome: 'fail', doom: 1 },
    { difficulty: 'standard', outcome: 'pass', doom: 0 },
    { difficulty: 'hard', outcome: 'pass', doom: 1 },
  ])(
    'places $doom doom on the Entryway for the elder thing on $difficulty when Roland answers $outcome',
    ({ difficulty, outcome, doom }) => {
      const table = PlayTable.setUp(ctx, { seed: 1, difficulty, investigators });
      for (const key of ['crossOff', 'relics', 'poisoned'])
        table.play(answer(`setupByHand:${setupKey}.${key}`, 'done'));
      table.nextPhase();
      table.startTurn(roland);

      table.investigate(roland, { result: 'open' });
      table.resolveTest(outcome, { revealed: ['elderThing'] });

      expect(table.state.cards[entryway]!.tokens.doom ?? 0).toBe(doom);
    },
  );
});

describe('Turn Back Time act 1', () => {
  it('shuffles the set-aside Chamber of Time into the exploration deck as it advances', () => {
    const state = stateAfter(ctx, started(), advanceAct);

    expect(namesIn(state, exploration)).toContain('Chamber of Time');
    expect(currentName(state, 'act')).toBe('The Chamber of Still Remains');
  });

  it('goes to the victory display as it advances', () => {
    const state = stateAfter(ctx, started(), advanceAct);

    expect(namesIn(state, { kind: 'victoryDisplay' })).toEqual(['Into the Ruins Once Again']);
  });
});

describe('Turn Back Time act 2', () => {
  /** The game at act 2, with the Chamber of Time in play and Roland in it. */
  function rolandInTheChamber(): GameState {
    return stateAfter(
      ctx,
      started(),
      advanceAct,
      { type: 'PutLocationIntoPlay', locationId: chamberOfTime, mapId: TEMPLE_RUINS },
      {
        type: 'MoveInvestigator',
        investigatorId: roland,
        to: chamberOfTime,
        ignoreConnections: true,
      },
    );
  }

  it.each<{ cluesOf: string; holder: InvestigatorId; held: number }>([
    { cluesOf: 'Roland, in the Chamber', holder: roland, held: 4 },
    { cluesOf: 'Daisy, at the Entryway', holder: daisy, held: 0 },
  ])('counts $held clues towards its 4 when $cluesOf holds 4', ({ holder, held }) => {
    const state = stateAfter(ctx, rolandInTheChamber(), {
      type: 'AdjustInvestigator',
      investigatorId: holder,
      token: 'clue',
      delta: 4,
    });

    expect(boardView(ctx, state).act?.advance).toMatchObject({ held, threshold: 4 });
  });

  it('asks the lead which of Roland and Daisy, both in the Chamber, takes the Relic of Ages, and gives it to Daisy', () => {
    const bothInTheChamber = stateAfter(ctx, rolandInTheChamber(), {
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: chamberOfTime,
      ignoreConnections: true,
    });
    const asked = stateAfter(ctx, bothInTheChamber, advanceAct);

    const state = stateAfter(ctx, asked, answer(asked.pending[0]!.id, 'daisy'));

    expect(asked.pending[0]!.options.map(({ id }) => id)).toEqual(['roland', 'daisy']);
    expect(state.cards[relic]?.zone).toEqual(playAreaOf(daisy));
  });

  it('gives the Relic of Ages to Roland even after the players attached it to the Chamber by hand, as the Chamber’s forced ability says', () => {
    const attached = stateAfter(ctx, rolandInTheChamber(), {
      type: 'MoveCard',
      cardId: relic,
      to: { kind: 'attachedTo', hostId: chamberOfTime },
    });

    const state = stateAfter(ctx, attached, advanceAct);

    expect(state.cards[relic]?.zone).toEqual(playAreaOf(roland));
  });

  it('gives the Relic of Ages to Roland, the only investigator in the Chamber of Time, as it advances', () => {
    const state = stateAfter(ctx, rolandInTheChamber(), advanceAct);

    expect(state.cards[relic]?.zone).toEqual(playAreaOf(roland));
  });

  it('spawns Yig in the Chamber of Time as it advances', () => {
    const state = stateAfter(ctx, rolandInTheChamber(), advanceAct);

    expect(namesIn(state, atLocation(chamberOfTime))).toContain('Yig');
  });

  it('goes to the victory display beside act 1 and leaves Moment of Doom current', () => {
    const state = stateAfter(ctx, rolandInTheChamber(), advanceAct);

    expect(namesIn(state, { kind: 'victoryDisplay' })).toEqual([
      'Into the Ruins Once Again',
      'The Chamber of Still Remains',
    ]);
    expect(currentName(state, 'act')).toBe('Moment of Doom');
  });
});

describe('Turn Back Time act 3', () => {
  it('ends the game with Resolution 1 once Yig is defeated', () => {
    const state = stateAfter(
      ctx,
      started(),
      advanceAct,
      { type: 'PutLocationIntoPlay', locationId: chamberOfTime, mapId: TEMPLE_RUINS },
      {
        type: 'MoveInvestigator',
        investigatorId: roland,
        to: chamberOfTime,
        ignoreConnections: true,
      },
      advanceAct,
      { type: 'DefeatEnemy', enemyId: yig },
    );

    expect(state.meta).toMatchObject({
      ended: true,
      resolution: TURN_BACK_TIME_RESOLUTIONS.sealedTheRelicOfAgesForever,
    });
  });
});

describe('Turn Back Time resolutions', () => {
  /** Roland's and Daisy's game, ended with the Chamber of Time (Victory 2) in the victory display. */
  function ended(): GameState {
    const state = stateAfter(ctx, started(), {
      type: 'MoveCard',
      cardId: chamberOfTime,
      to: { kind: 'victoryDisplay' },
    });
    return { ...state, meta: { ...state.meta, ended: true } };
  }

  it('seals the Relic of Ages forever with Resolution 1, earns the Chamber’s 2 victory points and wins the campaign, setup’s elder thing token staying in the bag', () => {
    const outcome: ScenarioOutcome = {
      kind: 'resolution',
      id: TURN_BACK_TIME_RESOLUTIONS.sealedTheRelicOfAgesForever,
    };

    expect(
      resolutionSummary(campaign.proposeResolution(ctx, ended(), turnBackTimeResolutions, outcome)),
    ).toEqual([
      'AddChaosToken',
      `${story.sealedTheRelicOfAgesForever}: true`,
      'AwardXp 2',
      'AwardXp 2',
      'EndCampaign',
    ]);
  });

  it('unweaves the fabric of time without a resolution, drives Roland and Daisy insane and loses the campaign, setup’s elder thing token staying in the bag', () => {
    expect(
      resolutionSummary(
        campaign.proposeResolution(ctx, ended(), turnBackTimeResolutions, {
          kind: 'noResolution',
        }),
      ),
    ).toEqual([
      'AddChaosToken',
      `${story.fabricOfTimeUnwoven}: true`,
      'MarkInsane',
      'MarkInsane',
      'EndCampaign',
    ]);
  });
});

describe('Turn Back Time’s Chamber of Time', () => {
  const alice = investigatorId('alice');
  const camp = instanceId('camp');
  const chamberOfTime = instanceId('chamber_of_time');
  const relicOfAges = instanceId('relic_of_ages');

  it('takes the set-aside Relic of Ages (Repossess the Past) as alice puts it into play by exploring', () => {
    const { context, state } = newGame()
      .withLocation(camp, blankLocation('camp', { symbol: 'star', connectsTo: ['hourglass'] }), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: camp })
      .withScenarioDecks([explorationDeck])
      .withCard(
        relicOfAges,
        cardIn(turnBackTimeCards, TURN_BACK_TIME_CODES.relicOfAgesRepossessThePast),
        setAside,
      )
      .withCard(
        chamberOfTime,
        cardIn(turnBackTimeCards, TURN_BACK_TIME_CODES.chamberOfTime),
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
