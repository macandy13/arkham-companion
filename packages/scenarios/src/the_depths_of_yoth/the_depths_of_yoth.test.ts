import { describe, expect, it } from 'vitest';
import {
  campaign,
  boardView,
  byName,
  cardDbWith,
  cardStats,
  dealDamageTo,
  counterValue,
  currentCard,
  gainClues,
  newGame,
  PlayTable,
  removeTokens,
  placeTokens,
  skillTestSuggestion,
  instanceId,
  investigatorId,
  scenarioDeck,
  explorationDeck,
  atLocation,
  pursuit,
  nextToDeck,
  encounterDeck,
  encounterDiscard,
  setAside,
  scenario,
  type CampaignInvestigator,
  type CampaignLog,
  type ChaosToken,
  type Difficulty,
  type ReferenceSide,
  type Command,
  type InstanceId,
  type InvestigatorId,
  type SkillName,
  type GameState,
  type ScenarioContext,
  type ScenarioOutcome,
  type Zone,
  victoryDisplay,
} from '@arkham/engine';
import {
  afterSetup,
  answer,
  cardIn,
  daisyMember,
  investigatorOf,
  logCarrying,
  makeCampaignLog,
  namesIn,
  rejectionOf,
  resolutionSummary,
  rolandMember,
  stateAfter,
  takeWounds,
  tokensOf,
} from '@arkham/engine/test/utils';
import {
  CURRENT_DEPTH,
  DEPTHS_OF_YOTH_CODES,
  DEPTHS_OF_YOTH_RESOLUTIONS,
  SCOUT_CLIMB_DECISION,
  STRANGE_LIQUID_DECISION,
  FORGOTTEN_AGE_CODES,
  FORGOTTEN_AGE_STORY,
  FORGOTTEN_AGE_SUPPLIES,
  THREADS_OF_FATE_CODES,
  YOTH,
  DOOM_OF_EZTLI_CODES,
  depthsOfYothCards,
  depthsOfYothResolutions,
  theDepthsOfYoth,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(depthsOfYothCards, zealotInvestigatorCards),
  scenario: theDepthsOfYoth,
};
const codes = DEPTHS_OF_YOTH_CODES;
const story = FORGOTTEN_AGE_STORY;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
/** The location setup picks with seed 1. */
const brightCanyon = instanceId(`${codes.brightCanyon}#1`);
const yes = { kind: 'flag', value: true } as const;
/** A count record of the log: Yig's Fury marks or the Harbinger's damage. */
const count = (value: number) => ({ kind: 'count', value }) as const;
const exploration = scenarioDeck(explorationDeck);
const setupKey = 'scenario.theDepthsOfYoth.setup';
const advanceAct: Command = { type: 'Advance', deck: 'act' };
const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };
const stepsOfYoth = instanceId(`${codes.stepsOfYoth}#1`);
const hallOfHeresy = instanceId(`${codes.hallOfHeresy}#1`);
/** Steps of Yoth put into play from the exploration deck and each of `who` moved there. */
function toTheSteps(who: readonly InvestigatorId[]): Command[] {
  return [
    { type: 'PutLocationIntoPlay', locationId: stepsOfYoth, mapId: YOTH },
    ...who.map((investigatorId): Command => ({
      type: 'MoveInvestigator',
      investigatorId,
      to: stepsOfYoth,
      ignoreConnections: true,
    })),
  ];
}

/** Roland and Daisy reach Steps of Yoth and act 1 advances. */
const oneLevelDeeper: Command[] = [...toTheSteps([roland, daisy]), advanceAct];

/** A campaign log before The Depths of Yoth with `records`, Roland and `daisy` in the team. */
function logWith(
  records: CampaignLog['story'],
  daisy: CampaignInvestigator = daisyMember,
): CampaignLog {
  return makeCampaignLog({
    investigators: [rolandMember, daisy],
    story: records,
    scenarioIds: [theDepthsOfYoth.id],
  });
}

/** The setup of Roland's and Daisy's game with seed 1 in a campaign whose log is `log`. */
function campaignSetup(log: CampaignLog) {
  return scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
}

/** Roland's and Daisy's game once setup has run with seed 1: in a campaign whose log is `log`. */
function started(log: CampaignLog): GameState {
  return afterSetup(ctx, campaignSetup(log));
}

/**
 * Roland's and Daisy's standalone game on Standard once setup has run with seed 1, the players
 * having chosen `tally` marks under Yig's Fury.
 */
function startedStandalone(tally: number): GameState {
  return afterSetup(
    ctx,
    scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators,
      choices: { [`${setupKey}.yigsFury`]: `${setupKey}.yigsFury${tally}` },
    }),
  );
}

/** The by-hand lines setup leaves the players with a campaign log of `log`. */
function byHandLines(log: CampaignLog): readonly string[] {
  return scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log }).byHand ?? [];
}

/** The name of the current card of `deck`. */
function currentName(state: GameState, deck: 'agenda' | 'act'): string | undefined {
  const card = currentCard(state, deck);
  return card && cardStats(ctx.cards, card.code).name;
}

describe('The Depths of Yoth setup', () => {
  it('leaves the Poisoned weaknesses to the players, and allows mulligans', () => {
    expect(byHandLines(logWith({ [story.yigsFury]: count(3) }))).toContain(`${setupKey}.poisoned`);
    expect(byHandLines(logWith({ [story.yigsFury]: count(3) }))).not.toContain(
      `${setupKey}.noMulligan`,
    );
  });

  it('forbids mulligans by hand when the way is shut', () => {
    expect(
      byHandLines(logWith({ [story.yigsFury]: count(3), [story.theWayIsShut]: yes })),
    ).toContain(`${setupKey}.noMulligan`);
  });

  it('puts one of the nine locations other than Steps of Yoth into play at random, Roland and Daisy there', () => {
    const state = started(logWith({ [story.yigsFury]: count(3) }));

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: YOTH }).sort()).toEqual([
      'Bright Canyon',
    ]);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([
      brightCanyon,
      brightCanyon,
    ]);
  });

  it('shuffles Steps of Yoth and 4 random others into the exploration deck and sets the other 4 aside with Yig, the relic and the Poisoned weaknesses', () => {
    const state = started(logWith({ [story.yigsFury]: count(3) }));

    expect(namesIn(ctx.cards, state, exploration).sort()).toEqual([
      'Abandoned Site',
      "Bridge over N'kai",
      'Caverns of Yoth',
      'City of the Serpents',
      'Steps of Yoth',
    ]);
    expect(namesIn(ctx.cards, state, { kind: 'setAside' }).sort()).toEqual([
      'Broken Passage',
      'Crumbling Precipice',
      'Forked Path',
      'Hall of Heresy',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Relic of Ages',
      'Yig',
    ]);
  });

  it('builds the encounter deck from the six gathered sets, every copy of Pit Warden in it and Yig left out', () => {
    const deck = namesIn(ctx.cards, started(logWith({ [story.yigsFury]: count(3) })), {
      kind: 'encounterDeck',
    }).sort();

    expect(deck).toHaveLength(40);
    expect(deck.filter((name) => name === 'Pit Warden')).toHaveLength(3);
    expect(deck).not.toContain('Yig');
  });

  it('starts the current depth level at 1', () => {
    const state = started(logWith({ [story.yigsFury]: count(3) }));

    expect(counterValue(state, CURRENT_DEPTH)).toBe(1);
  });
});

describe('The Depths of Yoth setup by Yig’s Fury', () => {
  it('removes each Pit Warden from the game and leaves Yig out when Yig’s Fury is 0', () => {
    const state = started(logWith({}));

    expect(namesIn(ctx.cards, state, { kind: 'outOfGame' }).sort()).toEqual([
      'Pit Warden',
      'Pit Warden',
      'Pit Warden',
    ]);
    expect(Object.values(state.cards).some(({ code }) => code === codes.yig)).toBe(false);
    expect(currentName(state, 'agenda')).toBe('The Descent Begins');
  });

  it.each<{ tally: number; agenda: string }>([
    { tally: 1, agenda: 'The Descent Begins' },
    { tally: 5, agenda: 'The Descent Begins' },
    { tally: 6, agenda: 'Horrific Descent' },
    { tally: 10, agenda: 'Horrific Descent' },
    { tally: 11, agenda: 'Endless Caverns' },
    { tally: 14, agenda: 'Endless Caverns' },
    { tally: 15, agenda: 'City of Blood' },
    { tally: 17, agenda: 'City of Blood' },
    { tally: 18, agenda: 'Fury That Shakes the Earth' },
    { tally: 20, agenda: 'Fury That Shakes the Earth' },
    { tally: 21, agenda: 'The Red Depths' },
  ])('begins the game at $agenda when Yig’s Fury is $tally', ({ tally, agenda }) => {
    const state = started(logWith({ [story.yigsFury]: count(tally) }));

    expect(currentName(state, 'agenda')).toBe(agenda);
  });

  it.each<{ tally: number; agenda: string }>([
    { tally: 0, agenda: 'The Descent Begins' },
    { tally: 10, agenda: 'Horrific Descent' },
    { tally: 21, agenda: 'The Red Depths' },
  ])(
    'begins a standalone game at $agenda when the players choose $tally marks',
    ({ tally, agenda }) => {
      expect(currentName(startedStandalone(tally), 'agenda')).toBe(agenda);
    },
  );

  it('asks the players of a standalone game to choose Yig’s Fury, of 0, 5, 10, 14, 17, 20 or 21 marks', () => {
    const questions = scenario.setupChoicesOf(theDepthsOfYoth.setup, {
      facts: scenario.setupFacts(theDepthsOfYoth, { difficulty: 'standard', playerCount: 2 }),
      choices: {},
    });

    expect(
      questions.map(({ key, options }) => ({ key, options: options.map((o) => o.key) })),
    ).toEqual([
      {
        key: `${setupKey}.yigsFury`,
        options: [0, 5, 10, 14, 17, 20, 21].map((tally) => `${setupKey}.yigsFury${tally}`),
      },
    ]);
  });

  it.each<{ tally: number; zone: Zone }>([
    { tally: 20, zone: setAside },
    { tally: 21, zone: pursuit },
  ])('puts Yig $zone.kind when Yig’s Fury is $tally', ({ tally, zone }) => {
    const state = started(logWith({ [story.yigsFury]: count(tally) }));

    expect(namesIn(ctx.cards, state, zone)).toContain('Yig');
  });
});

describe('The Depths of Yoth setup of the Harbinger of Valusia', () => {
  const harbinger = instanceId(`${DOOM_OF_EZTLI_CODES.harbingerOfValusia}#1`);

  it.each<{ tally: number; agenda: string; zone: Zone }>([
    { tally: 3, agenda: 'agenda 1', zone: setAside },
    { tally: 18, agenda: 'agenda 5', zone: pursuit },
  ])(
    'puts the Harbinger, still alive with 3 damage, $zone.kind when the game begins at $agenda',
    ({ tally, zone }) => {
      const state = started(
        logWith({
          [story.yigsFury]: count(tally),
          [story.harbingerIsStillAlive]: yes,
          [story.harbingerDamage]: count(3),
        }),
      );

      expect(state.cards[harbinger]).toMatchObject({ zone, tokens: { damage: 3 } });
    },
  );

  it('leaves the Harbinger out when the log has it defeated', () => {
    const state = started(
      logWith({
        [story.yigsFury]: count(3),
        [story.harbingerIsStillAlive]: { kind: 'flag', value: false },
      }),
    );

    expect(state.cards[harbinger]).toBeUndefined();
  });
});

describe('The Depths of Yoth agendas bringing an enemy back from the pursuit area', () => {
  const yig = instanceId(`${codes.yig}#1`);
  const pitWarden = instanceId(`${codes.pitWarden}#1`);
  const harbinger = instanceId(`${DOOM_OF_EZTLI_CODES.harbingerOfValusia}#1`);
  const harbingerAlive = {
    [story.harbingerIsStillAlive]: yes,
    [story.harbingerDamage]: count(2),
  };

  it('spawns Yig, evade 4, not the Pit Warden, evade 1, at Bright Canyon as agenda 1 advances', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(3) })),
      { type: 'MoveCard', cardId: yig, to: pursuit },
      { type: 'MoveCard', cardId: pitWarden, to: pursuit },
      advanceAgenda,
    );

    expect(state.cards[yig]?.zone).toEqual(atLocation(brightCanyon));
    expect(state.cards[pitWarden]?.zone).toEqual(pursuit);
  });

  it('spawns Yig at Bright Canyon, where level 1 began, not at Steps of Yoth, without asking', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(3) })),
      { type: 'PutLocationIntoPlay', locationId: stepsOfYoth, mapId: YOTH },
      { type: 'MoveCard', cardId: yig, to: pursuit },
      advanceAgenda,
    );

    expect(state.pending).toEqual([]);
    expect(state.cards[yig]?.zone).toEqual(atLocation(brightCanyon));
  });

  it('spawns Yig at Hall of Heresy, where level 2 began, not at Steps of Yoth, found again', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(3) })),
      ...toTheSteps([roland, daisy]),
      advanceAct,
      { type: 'PutLocationIntoPlay', locationId: stepsOfYoth, mapId: YOTH },
      { type: 'MoveCard', cardId: yig, to: pursuit },
      advanceAgenda,
    );

    expect(state.pending).toEqual([]);
    expect(state.cards[yig]?.zone).toEqual(atLocation(hallOfHeresy));
  });

  it('asks the lead investigator where Yig spawns once Bright Canyon was moved off its place by hand', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(3) })),
      { type: 'PutLocationIntoPlay', locationId: stepsOfYoth, mapId: YOTH },
      { type: 'MoveLocationOnMap', locationId: brightCanyon, at: { column: 0, row: 0 } },
      { type: 'MoveCard', cardId: yig, to: pursuit },
      advanceAgenda,
    );

    expect(state.pending).toMatchObject([{ kind: 'chooseLocation', decider: { kind: 'lead' } }]);
    expect(state.cards[yig]?.zone).toEqual(pursuit);
  });

  it('spawns nothing as agenda 1 advances with no enemy in pursuit', () => {
    const state = stateAfter(ctx, started(logWith({ [story.yigsFury]: count(3) })), advanceAgenda);

    expect(state.cards[yig]?.zone).toEqual(setAside);
    expect(currentName(state, 'agenda')).toBe('Horrific Descent');
  });

  it('moves the set-aside Harbinger into pursuit as agenda 4 advances, then spawns it, evade 3, with its 2 damage engaged with Roland, over the Pit Warden', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(15), ...harbingerAlive })),
      { type: 'MoveCard', cardId: pitWarden, to: pursuit },
      advanceAgenda,
      answer(`engage:${harbinger}`, 'roland'),
    );

    expect(state.cards[harbinger]).toMatchObject({
      zone: { kind: 'engaged', investigatorId: roland },
      tokens: { damage: 2 },
    });
    expect(state.cards[pitWarden]?.zone).toEqual(pursuit);
  });

  it('spawns the Harbinger from pursuit engaged with Roland, then the set-aside Yig at Bright Canyon, as agenda 5 advances', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(18), ...harbingerAlive })),
      advanceAgenda,
      answer(`engage:${harbinger}`, 'roland'),
    );

    expect(state.cards[harbinger]?.zone).toEqual({ kind: 'engaged', investigatorId: roland });
    expect(state.cards[yig]?.zone).toEqual(atLocation(brightCanyon));
  });
});

describe('The Depths of Yoth agenda 2, Horrific Descent, advancing', () => {
  const withCanteen = { [FORGOTTEN_AGE_SUPPLIES.canteen]: 1 };
  const yig = instanceId(`${codes.yig}#1`);

  /** The campaign game with `log` at agenda 2, which then advances. */
  function agenda2AdvancesWith(log: CampaignLog, ...before: Command[]): PlayTable {
    const table = PlayTable.from(ctx, campaignSetup(log));
    table.doSetupByHand();
    table.play(advanceAgenda);
    for (const command of before) table.play(command);
    table.play(advanceAgenda);
    return table;
  }

  /** Agenda 2 advances with Daisy carrying `supplies` and Roland, the lead, nothing. */
  const agenda2Advances = (supplies: CampaignInvestigator['supplies'], ...before: Command[]) =>
    agenda2AdvancesWith(
      logWith({ [story.yigsFury]: count(3) }, { ...daisyMember, supplies }),
      ...before,
    );

  it('spawns Yig from the pursuit area at Bright Canyon first, then asks about the strange liquid', () => {
    const table = agenda2Advances(withCanteen, { type: 'MoveCard', cardId: yig, to: pursuit });

    expect(table.state.cards[yig]?.zone).toEqual(atLocation(brightCanyon));
    expect(table.state.pending).toMatchObject([{ id: STRANGE_LIQUID_DECISION }]);
  });

  it('asks Daisy, the only one with a canteen, whether she collects the strange liquid, with nothing in pursuit', () => {
    const table = agenda2Advances(withCanteen);

    expect(table.state.pending).toMatchObject([
      { id: STRANGE_LIQUID_DECISION, decider: { investigatorId: daisy } },
    ]);
  });

  it('remembers that they collected a strange liquid, as a reminder on the table until the scenario ends, when Daisy collects it', () => {
    const table = agenda2Advances(withCanteen);

    table.answerDecision(STRANGE_LIQUID_DECISION, 'scenario.theDepthsOfYoth.strangeLiquid.collect');

    expect(table.state.meta.reminders).toMatchObject([
      {
        on: 'table',
        text: 'scenario.theDepthsOfYoth.strangeLiquid.remembered',
        textIsKey: true,
        ends: 'scenario',
      },
    ]);
    expect(currentName(table.state, 'agenda')).toBe('Endless Caverns');
  });

  it('has Roland, the lead, pick which of the two with a canteen decides about the strange liquid', () => {
    const log: CampaignLog = {
      ...logWith({ [story.yigsFury]: count(3) }),
      investigators: [
        { ...rolandMember, supplies: withCanteen },
        { ...daisyMember, supplies: withCanteen },
      ],
    };
    const table = agenda2AdvancesWith(log);
    expect(table.state.pending).toMatchObject([
      { decider: { kind: 'lead' }, options: [{ target: roland }, { target: daisy }] },
    ]);

    table.play(answer(table.state.pending[0]?.id ?? '', daisy));

    expect(table.state.pending).toMatchObject([
      { id: STRANGE_LIQUID_DECISION, decider: { investigatorId: daisy } },
    ]);
  });

  it('neither asks nor remembers anything when nobody has a canteen', () => {
    const table = agenda2Advances({});

    expect(table.state.pending).toEqual([]);
    expect(table.state.meta.reminders).toBeUndefined();
    expect(currentName(table.state, 'agenda')).toBe('Endless Caverns');
  });

  it('remembers nothing when Daisy leaves the liquid alone', () => {
    const table = agenda2Advances(withCanteen);

    table.answerDecision(STRANGE_LIQUID_DECISION, 'scenario.theDepthsOfYoth.strangeLiquid.leave');

    expect(table.state.meta.reminders).toBeUndefined();
    expect(currentName(table.state, 'agenda')).toBe('Endless Caverns');
  });
});

describe('The Depths of Yoth agenda 3, Endless Caverns, advancing', () => {
  const withRope = { [FORGOTTEN_AGE_SUPPLIES.rope]: 1 };
  const yig = instanceId(`${codes.yig}#1`);

  /** The campaign game, begun at agenda 3 (11 marks), Daisy carrying a rope and Roland, the lead, nothing, with Yig in pursuit as the agenda advances. */
  function agenda3Advances(): PlayTable {
    const log = logWith({ [story.yigsFury]: count(11) }, { ...daisyMember, supplies: withRope });
    const table = PlayTable.from(ctx, campaignSetup(log));
    table.doSetupByHand();
    table.play({ type: 'MoveCard', cardId: yig, to: pursuit });
    table.play(advanceAgenda);
    return table;
  }
  const chooseAsScout = (table: PlayTable, scout: InvestigatorId) =>
    table.play(answer(table.state.pending[0]?.id ?? '', scout));

  it('spawns Yig from the pursuit area at Bright Canyon first, then has Roland, the lead, pick the scout among both', () => {
    const table = agenda3Advances();

    expect(table.state.cards[yig]?.zone).toEqual(atLocation(brightCanyon));
    expect(table.state.pending).toMatchObject([
      { decider: { kind: 'lead' }, options: [{ target: roland }, { target: daisy }] },
    ]);
  });

  it('asks nothing of Daisy, who has a rope, as the scout', () => {
    const table = agenda3Advances();

    chooseAsScout(table, daisy);

    expect(table.state.pending).toEqual([]);
    expect(table.state.traumaSufferedInGame).toBeUndefined();
    expect(currentName(table.state, 'agenda')).toBe('City of Blood');
  });

  it.each<{
    skill: 'combat' | 'agility';
    result: 'pass' | 'fail';
    suffers: string;
    trauma: GameState['traumaSufferedInGame'];
  }>([
    { skill: 'combat', result: 'pass', suffers: 'no trauma', trauma: undefined },
    {
      skill: 'combat',
      result: 'fail',
      suffers: '1 physical trauma',
      trauma: [{ code: rolandMember.code, trauma: 'physical' }],
    },
    {
      skill: 'agility',
      result: 'fail',
      suffers: '1 physical trauma',
      trauma: [{ code: rolandMember.code, trauma: 'physical' }],
    },
  ])(
    'tests $skill (5) for Roland, a scout without a rope while Daisy has one: a $result means $suffers',
    ({ skill, result, trauma }) => {
      const table = agenda3Advances();

      chooseAsScout(table, roland);
      table.answerDecision(SCOUT_CLIMB_DECISION, `skill.${skill}`);
      expect(table.state.pending).toMatchObject([
        { decider: { investigatorId: roland }, skillTest: { skill, difficulty: 5 } },
      ]);
      table.resolveTest(result);

      expect(table.state.traumaSufferedInGame).toEqual(trauma);
      expect(table.state.pending).toEqual([]);
    },
  );

  it('has Daisy climb as the scout in a standalone game, where nobody has supplies', () => {
    const asked = stateAfter(ctx, startedStandalone(14), advanceAgenda);

    const state = stateAfter(ctx, asked, answer(asked.pending[0]?.id ?? '', daisy));

    expect(state.pending).toMatchObject([
      { id: SCOUT_CLIMB_DECISION, decider: { investigatorId: daisy } },
    ]);
  });
});

describe('The Depths of Yoth agendas 5 to 7 bringing an enemy back to Bright Canyon, where the level began, as doom is placed on them, the Pit Warden and Yig in pursuit', () => {
  const yig = instanceId(`${codes.yig}#1`);
  const pitWarden = instanceId(`${codes.pitWarden}#1`);
  const furyThatShakesTheEarth = instanceId(`${codes.furyThatShakesTheEarth}#1`);
  const theRedDepths = instanceId(`${codes.theRedDepths}#1`);
  const vengeance = instanceId(`${codes.vengeance}#1`);
  /** The campaign game begun at agenda 5 (20 marks) or agenda 6 (21), the Pit Warden and Yig in pursuit. */
  const beginningWith = (yigsFury: number): GameState =>
    stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(yigsFury) })),
      { type: 'MoveCard', cardId: yig, to: pursuit },
      { type: 'MoveCard', cardId: pitWarden, to: pursuit },
    );

  it('leaves Yig in pursuit with the second doom on agenda 5', () => {
    const state = stateAfter(
      ctx,
      beginningWith(20),
      placeTokens(furyThatShakesTheEarth, 'doom', 2),
    );

    expect(state.cards[yig]?.zone).toEqual(pursuit);
  });

  it('spawns Yig, evade 4, at Bright Canyon with the third doom on agenda 5', () => {
    const state = stateAfter(
      ctx,
      beginningWith(20),
      placeTokens(furyThatShakesTheEarth, 'doom', 2),
      placeTokens(furyThatShakesTheEarth, 'doom', 1),
    );

    expect(state.cards[yig]?.zone).toEqual(atLocation(brightCanyon));
    expect(state.cards[pitWarden]?.zone).toEqual(pursuit);
  });

  it('brings nothing back with the fourth doom on agenda 5 when the third found no enemy in pursuit', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(20) })),
      placeTokens(furyThatShakesTheEarth, 'doom', 3),
      { type: 'MoveCard', cardId: pitWarden, to: pursuit },
      placeTokens(furyThatShakesTheEarth, 'doom', 1),
    );

    expect(state.cards[pitWarden]?.zone).toEqual(pursuit);
  });

  it('brings nothing back with the fourth doom on agenda 5 once Bright Canyon was moved off its place by hand', () => {
    const state = stateAfter(
      ctx,
      beginningWith(20),
      placeTokens(furyThatShakesTheEarth, 'doom', 3),
      { type: 'MoveLocationOnMap', locationId: brightCanyon, at: { column: 0, row: 0 } },
      placeTokens(furyThatShakesTheEarth, 'doom', 1),
    );

    expect(state.pending).toEqual([]);
    expect(state.cards[pitWarden]?.zone).toEqual(pursuit);
  });

  it('spawns only Yig with 4 doom placed at once on agenda 6', () => {
    const state = stateAfter(ctx, beginningWith(21), placeTokens(theRedDepths, 'doom', 4));

    expect(state.cards[yig]?.zone).toEqual(atLocation(brightCanyon));
    expect(state.cards[pitWarden]?.zone).toEqual(pursuit);
  });

  it('spawns Yig with the first doom on agenda 6, then the Pit Warden with the next', () => {
    const first = stateAfter(ctx, beginningWith(21), placeTokens(theRedDepths, 'doom', 1));
    const next = stateAfter(ctx, first, placeTokens(theRedDepths, 'doom', 1));

    expect(first.cards[yig]?.zone).toEqual(atLocation(brightCanyon));
    expect(first.cards[pitWarden]?.zone).toEqual(pursuit);
    expect(next.cards[pitWarden]?.zone).not.toEqual(pursuit);
  });

  it('spawns Yig, back in pursuit, with doom placed on agenda 7, which gained agenda 6’s ability as that advanced', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(21) })),
      advanceAgenda,
      { type: 'MoveCard', cardId: yig, to: pursuit },
      placeTokens(vengeance, 'doom', 1),
    );

    expect(currentName(state, 'agenda')).toBe('VENGEANCE');
    expect(state.cards[yig]?.zone).toEqual(atLocation(brightCanyon));
  });
});

describe('The Depths of Yoth chaos tokens in Roland’s willpower test at Bright Canyon', () => {
  /** Roland's and Daisy's campaign game on `difficulty`, the current depth level at 3. */
  function atDepthThree(difficulty: Difficulty): GameState {
    return stateAfter(
      ctx,
      started(makeCampaignLog({ ...logWith({ [story.yigsFury]: count(3) }), difficulty })),
      { type: 'ChangeScenarioCounter', name: CURRENT_DEPTH, by: 2 },
    );
  }

  /** The change `token` makes to Roland's willpower test in `state`. */
  function tokenChange(state: GameState, token: ChaosToken): number {
    const suggestion = skillTestSuggestion(
      ctx,
      state,
      { investigatorId: roland, skill: 'willpower', difficulty: 3, locationId: brightCanyon },
      { tokens: [token] },
    );
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  /** `state` after Roland's willpower test against Bright Canyon ends in `outcome`, the app drawing `revealed`. */
  function testedWith(
    state: GameState,
    outcome: 'pass' | 'fail',
    revealed: readonly ChaosToken[],
  ): GameState {
    const asked = stateAfter(ctx, state, {
      type: 'TestSkill',
      investigatorId: roland,
      cardId: brightCanyon,
      test: { skill: 'willpower', difficulty: 3 },
      onPass: [],
      onFail: [],
    });
    return stateAfter(ctx, asked, { ...answer(`test:${brightCanyon}`, outcome), revealed });
  }
  const failedWith = (state: GameState, revealed: readonly ChaosToken[]) =>
    testedWith(state, 'fail', revealed);

  it.each<{ difficulty: Difficulty; token: ChaosToken; change: number }>([
    { difficulty: 'standard', token: 'skull', change: -3 },
    { difficulty: 'hard', token: 'skull', change: -3 },
    { difficulty: 'standard', token: 'elderThing', change: -2 },
    { difficulty: 'hard', token: 'elderThing', change: -4 },
  ])('reads the $token as $change on $difficulty at depth 3', ({ difficulty, token, change }) => {
    expect(tokenChange(atDepthThree(difficulty), token)).toBe(change);
  });

  it.each<{ difficulty: Difficulty; vengeance: number; wardens: number[]; fails: boolean }>([
    { difficulty: 'standard', vengeance: 2, wardens: [1, 2], fails: false },
    { difficulty: 'standard', vengeance: 3, wardens: [1, 2, 3], fails: true },
    { difficulty: 'hard', vengeance: 2, wardens: [1, 2], fails: false },
    { difficulty: 'hard', vengeance: 3, wardens: [1, 2, 3], fails: true },
  ])(
    'fails the test automatically on the elder thing: $fails, on $difficulty with $vengeance Pit Wardens (vengeance 1 each) in the victory display',
    ({ difficulty, wardens, fails }) => {
      const state = stateAfter(
        ctx,
        atDepthThree(difficulty),
        ...wardens.map((copy): Command => ({
          type: 'MoveCard',
          cardId: instanceId(`${codes.pitWarden}#${copy}`),
          to: { kind: 'victoryDisplay' },
        })),
      );

      const { trace } = skillTestSuggestion(
        ctx,
        state,
        { investigatorId: roland, skill: 'willpower', difficulty: 3, locationId: brightCanyon },
        { tokens: ['elderThing'] },
      );

      expect(trace.some(({ source }) => source.kind === 'autoFail')).toBe(fails);
    },
  );

  it('gives Roland 1 horror for a failed test with the skull on Hard', () => {
    const failed = failedWith(atDepthThree('hard'), ['skull']);

    expect(
      stateAfter(ctx, failed, takeWounds(brightCanyon, roland)).investigators[0]?.tokens.horror,
    ).toBe(1);
  });

  it('gives Roland no horror for a failed test with the skull on Standard', () => {
    const failed = failedWith(atDepthThree('standard'), ['skull']);

    expect(failed.pending).toEqual([]);
    expect(failed.investigators[0]?.tokens).not.toHaveProperty('horror');
  });

  it.each<{ side: ReferenceSide; token: 'cultist' | 'tablet' }>([
    { side: 'easyStandard', token: 'cultist' },
    { side: 'easyStandard', token: 'tablet' },
    { side: 'hardExpert', token: 'cultist' },
    { side: 'hardExpert', token: 'tablet' },
  ])('has the $token always reveal another token on $side', ({ side, token }) => {
    expect(theDepthsOfYoth.reference[side][token]?.revealsAnother).toEqual({});
  });

  it.each<{ difficulty: Difficulty }>([{ difficulty: 'standard' }, { difficulty: 'hard' }])(
    'heals 2 of the 3 damage on each Serpent at Bright Canyon or a connecting location for a failed test with the cultist and a 0 on $difficulty',
    ({ difficulty }) => {
      const wardenBesideRoland = instanceId(`${codes.pitWarden}#1`);
      const wardenAtForkedPath = instanceId(`${codes.pitWarden}#2`);
      const wardenAtAbandonedSite = instanceId(`${codes.pitWarden}#3`);
      /** At Bright Canyon, but no Serpent. */
      const eater = instanceId(`${codes.eaterOfTheDepths}#1`);
      const forkedPath = instanceId(`${codes.forkedPath}#1`);
      const abandonedSite = instanceId(`${codes.abandonedSite}#1`);
      const wounded = (enemyId: InstanceId, at: InstanceId): Command[] => [
        { type: 'MoveCard', cardId: enemyId, to: atLocation(at) },
        placeTokens(enemyId, 'damage', 3),
      ];
      const state = stateAfter(
        ctx,
        atDepthThree(difficulty),
        { type: 'PutLocationIntoPlay', locationId: forkedPath, mapId: YOTH },
        { type: 'PutLocationIntoPlay', locationId: abandonedSite, mapId: YOTH },
        ...wounded(wardenBesideRoland, brightCanyon),
        ...wounded(eater, brightCanyon),
        ...wounded(wardenAtForkedPath, forkedPath),
        ...wounded(wardenAtAbandonedSite, abandonedSite),
      );

      const failed = failedWith(state, ['cultist', '0']);

      const damageOn = (enemyId: InstanceId) => failed.cards[enemyId]?.tokens.damage;
      expect({
        besideRoland: damageOn(wardenBesideRoland),
        atForkedPathConnecting: damageOn(wardenAtForkedPath),
        atAbandonedSiteNotConnecting: damageOn(wardenAtAbandonedSite),
        eaterNoSerpent: damageOn(eater),
      }).toEqual({
        besideRoland: 1,
        atForkedPathConnecting: 1,
        atAbandonedSiteNotConnecting: 3,
        eaterNoSerpent: 3,
      });
    },
  );

  it('heals no Serpent beside Roland for a passed test with the cultist and a 0', () => {
    const warden = instanceId(`${codes.pitWarden}#1`);
    const state = stateAfter(
      ctx,
      atDepthThree('standard'),
      { type: 'MoveCard', cardId: warden, to: atLocation(brightCanyon) },
      placeTokens(warden, 'damage', 3),
    );

    const passed = testedWith(state, 'pass', ['cultist', '0']);

    expect(passed.cards[warden]?.tokens.damage).toBe(3);
  });

  it('places 1 clue from the pool on Bright Canyon, which held 4, for a failed test with the tablet and a 0', () => {
    const failed = failedWith(atDepthThree('standard'), ['tablet', '0']);

    expect(failed.cards[brightCanyon]?.tokens.clue).toBe(5);
  });
});

describe('The Depths of Yoth introduction', () => {
  it('sets Ichtaca against the investigators and adds an elder thing for the campaign when they forge their own path', () => {
    const state = started(logWith({ [story.yigsFury]: count(3), [story.forgingOwnPath]: yes }));

    expect(state.storyRecordedInGame).toEqual([story.ichtacaIsSetAgainstYou]);
    expect(state.chaosBagChanges).toEqual([{ token: 'elderThing', change: 'add' }]);
  });

  it('leaves Ichtaca on their side when her faith was restored', () => {
    const state = started(
      logWith({ [story.yigsFury]: count(3), [story.ichtacasFaithRestored]: yes }),
    );

    expect(state.storyRecordedInGame ?? []).toEqual([]);
  });

  it('sets Ichtaca against the investigators when her faith was not restored', () => {
    expect(started(logWith({ [story.yigsFury]: count(3) })).storyRecordedInGame).toEqual([
      story.ichtacaIsSetAgainstYou,
    ]);
  });

  it('has Daisy, who earned Ichtaca, take her out of her deck by hand when her faith was not restored', () => {
    const daisyWithIchtaca = { ...daisyMember, earnedCards: [THREADS_OF_FATE_CODES.ichtaca] };

    expect(byHandLines(logWith({ [story.yigsFury]: count(3) }, daisyWithIchtaca))).toContain(
      `${setupKey}.removeIchtaca`,
    );
  });

  it('lets Ichtaca take the found relic, so the relic is missing again, when nobody carries a pocketknife', () => {
    const state = started(
      logWith({ [story.yigsFury]: count(3), [story.foundTheMissingRelic]: yes }),
    );

    expect(state.storyRecordedInGame).toEqual([
      story.ichtacaIsSetAgainstYou,
      story.foundTheMissingRelic,
      story.relicIsMissing,
    ]);
    expect(state.campaign?.story[story.foundTheMissingRelic]).toEqual({
      kind: 'flag',
      value: false,
    });
    expect(state.campaign?.story[story.relicIsMissing]).toEqual(yes);
  });

  it('has the players take the found relic out of its deck by hand when Ichtaca takes it', () => {
    expect(
      byHandLines(logWith({ [story.yigsFury]: count(3), [story.foundTheMissingRelic]: yes })),
    ).toContain(`${setupKey}.removeRelic`);
  });

  it('keeps the found relic from Ichtaca when Daisy carries a pocketknife', () => {
    const daisyWithPocketknife = {
      ...daisyMember,
      supplies: { [FORGOTTEN_AGE_SUPPLIES.pocketknife]: 1 },
    };

    const state = started(
      logWith(
        { [story.yigsFury]: count(3), [story.foundTheMissingRelic]: yes },
        daisyWithPocketknife,
      ),
    );

    expect(state.storyRecordedInGame).toEqual([story.ichtacaIsSetAgainstYou]);
  });
});

describe('The Depths of Yoth act 1, Journey to the Nexus, advanced with Roland and Daisy at Steps of Yoth', () => {
  it('goes one level deeper and flips back over as it advances', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(3) })),
      ...oneLevelDeeper,
    );

    expect(counterValue(state, CURRENT_DEPTH)).toBe(2);
    expect(currentName(state, 'act')).toBe('Journey to the Nexus');
    expect(state.meta.ended).toBeUndefined();
  });

  it('ends the campaign game with Resolution 2 as it advances to depth 5', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(3) })),
      ...oneLevelDeeper,
      ...oneLevelDeeper,
      ...oneLevelDeeper,
      ...oneLevelDeeper,
    );

    expect(state.meta).toMatchObject({
      ended: true,
      resolution: DEPTHS_OF_YOTH_RESOLUTIONS.theNexusIsNear,
    });
  });

  it('goes on to depth 5 and deeper in a standalone game, which cannot be won', () => {
    const state = stateAfter(
      ctx,
      startedStandalone(5),
      ...oneLevelDeeper,
      ...oneLevelDeeper,
      ...oneLevelDeeper,
      ...oneLevelDeeper,
    );

    expect(counterValue(state, CURRENT_DEPTH)).toBe(5);
    expect(state.meta.ended).toBeUndefined();
  });
});

describe('The Depths of Yoth act 1b resetting the level, Roland at Steps of Yoth and Daisy left at Bright Canyon', () => {
  const pitWarden = instanceId(`${codes.pitWarden}#1`);
  /** Level 1 as act 1 advances: Bright Canyon with its 4 clues and 2 doom, Roland holding 4 clues. */
  const levelOne = (): GameState =>
    stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(3) })),
      placeTokens(brightCanyon, 'doom', 2),
      ...toTheSteps([roland]),
      gainClues(4, roland),
    );

  it('defeats Daisy, left behind, and takes Roland’s 4 clues', () => {
    const state = stateAfter(ctx, levelOne(), advanceAct);

    expect(state.investigators).toMatchObject([
      { id: roland, status: 'active' },
      { id: daisy, status: 'defeated' },
    ]);
    expect(tokensOf(state, roland).clue).toBe(0);
  });

  it('ends the game with nobody at Steps of Yoth, everyone left behind', () => {
    const state = stateAfter(ctx, started(logWith({ [story.yigsFury]: count(3) })), advanceAct);

    expect(state.investigators.map(({ status }) => status)).toEqual(['defeated', 'defeated']);
    expect(state.meta.ended).toBe(true);
  });

  it('moves the Pit Warden engaged with Roland into pursuit with its 2 damage', () => {
    const state = stateAfter(
      ctx,
      levelOne(),
      { type: 'SpawnEnemy', enemyId: pitWarden, at: stepsOfYoth },
      placeTokens(pitWarden, 'damage', 2),
      advanceAct,
    );

    expect(state.cards[pitWarden]).toMatchObject({ zone: pursuit, tokens: { damage: 2 } });
  });

  it('leaves Bright Canyon out of play unrevealed, without its 4 clues and 2 doom', () => {
    const state = stateAfter(ctx, levelOne(), advanceAct);

    expect(state.cards[brightCanyon]).toMatchObject({ zone: setAside, faceUp: false, tokens: {} });
  });

  it('puts Hall of Heresy, drawn at random, into play revealed in the middle of the map, Roland there', () => {
    const state = stateAfter(ctx, levelOne(), advanceAct);

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: YOTH }).sort()).toEqual([
      'Hall of Heresy',
    ]);
    expect(state.cards[hallOfHeresy]?.faceUp).toBe(true);
    expect(state.board.maps[YOTH]?.layout[hallOfHeresy]).toEqual({ column: 6, row: 6 });
    expect(investigatorOf(state, roland).locationId).toBe(hallOfHeresy);
  });

  it('draws from the level just left too: Bright Canyon, the one Cave not in the victory display, comes back revealed with its 4 clues and no doom', () => {
    const otherCaves = [
      codes.abandonedSite,
      codes.bridgeOverNKai,
      codes.brokenPassage,
      codes.cavernsOfYoth,
      codes.cityOfTheSerpents,
      codes.crumblingPrecipice,
      codes.forkedPath,
      codes.hallOfHeresy,
    ].map((code) => instanceId(`${code}#1`));
    const state = stateAfter(
      ctx,
      levelOne(),
      ...otherCaves.map((cardId): Command => ({ type: 'MoveCard', cardId, to: victoryDisplay })),
      advanceAct,
    );

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: YOTH }).sort()).toEqual([
      'Bright Canyon',
    ]);
    expect(state.cards[brightCanyon]?.faceUp).toBe(true);
    expect(state.cards[brightCanyon]?.tokens).toEqual({ clue: 4 });
  });

  it('starts the next level at Bridge over N’kai, which Daisy had found and nobody placed, both of them there, nobody’s find any more', () => {
    const bridge = instanceId(`${codes.bridgeOverNKai}#1`);
    const otherCaves = [
      codes.abandonedSite,
      codes.brightCanyon,
      codes.brokenPassage,
      codes.cavernsOfYoth,
      codes.cityOfTheSerpents,
      codes.crumblingPrecipice,
      codes.forkedPath,
      codes.hallOfHeresy,
    ].map((code) => instanceId(`${code}#1`));
    const found = stateAfter(ctx, started(logWith({ [story.yigsFury]: count(3) })), {
      type: 'Explore',
      investigatorId: daisy,
      deck: explorationDeck,
    });

    const after = stateAfter(
      ctx,
      found,
      ...toTheSteps([roland, daisy]),
      ...otherCaves.map((cardId): Command => ({ type: 'MoveCard', cardId, to: victoryDisplay })),
      advanceAct,
    );

    expect(found.cards[bridge]).toMatchObject({ zone: setAside, exploredBy: daisy });
    expect(after.cards[bridge]).toMatchObject({
      zone: { kind: 'location', mapId: YOTH },
      faceUp: true,
    });
    expect(after.cards[bridge]?.exploredBy).toBeUndefined();
    expect(after.investigators.map(({ locationId }) => locationId)).toEqual([bridge, bridge]);
  });

  it('resets a crowded level: 4 investigators with 2 clues each at Steps of Yoth, 4 other locations and 5 enemies in play', () => {
    const wendy = investigatorId('wendy');
    const skids = investigatorId('skids');
    const four = [roland, daisy, wendy, skids];
    const fourStart = afterSetup(
      ctx,
      scenario.compileSetup(ctx, {
        seed: 1,
        investigators: [
          ...investigators,
          { id: wendy, code: daisyWalker.code },
          { id: skids, code: rolandBanks.code },
        ],
        campaign: logWith({ [story.yigsFury]: count(3) }),
      }),
    );
    const otherLocations = [codes.hallOfHeresy, codes.forkedPath, codes.abandonedSite];
    const enemies = [1, 2, 3]
      .map((copy) => instanceId(`${codes.pitWarden}#${copy}`))
      .concat(instanceId(`${codes.yig}#1`), instanceId(`${codes.eaterOfTheDepths}#1`));
    const crowded = stateAfter(
      ctx,
      fourStart,
      ...otherLocations.map((code): Command => ({
        type: 'PutLocationIntoPlay',
        locationId: instanceId(`${code}#1`),
        mapId: YOTH,
      })),
      ...toTheSteps(four),
      ...enemies.map((cardId): Command => ({
        type: 'MoveCard',
        cardId,
        to: atLocation(stepsOfYoth),
      })),
      ...four.map((investigator) => gainClues(2, investigator)),
    );

    const after = stateAfter(ctx, crowded, advanceAct);

    expect(enemies.map((id) => after.cards[id]?.zone)).toEqual(enemies.map(() => pursuit));
    expect(namesIn(ctx.cards, after, { kind: 'location', mapId: YOTH })).toHaveLength(1);
    expect(after.investigators.map(({ status }) => status)).toEqual(four.map(() => 'active'));
  });

  it('builds the exploration deck of Steps of Yoth and 4 of the other locations, the last 4 set aside', () => {
    /** The nine locations other than Steps of Yoth, by name. */
    const caves = [
      'Abandoned Site',
      "Bridge over N'kai",
      'Bright Canyon',
      'Broken Passage',
      'Caverns of Yoth',
      'City of the Serpents',
      'Crumbling Precipice',
      'Forked Path',
      'Hall of Heresy',
    ];
    const state = stateAfter(ctx, levelOne(), advanceAct);

    expect(namesIn(ctx.cards, state, exploration).sort()).toEqual([
      'Abandoned Site',
      'Broken Passage',
      'Crumbling Precipice',
      'Forked Path',
      'Steps of Yoth',
    ]);
    expect(
      namesIn(ctx.cards, state, setAside)
        .sort()
        .filter((name) => caves.includes(name)),
    ).toEqual(["Bridge over N'kai", 'Bright Canyon', 'Caverns of Yoth', 'City of the Serpents']);
  });
});

describe('The Depths of Yoth Children of Valusia', () => {
  const firstChildren = instanceId(`${codes.childrenOfValusia}#1`);
  const secondChildren = instanceId(`${codes.childrenOfValusia}#2`);
  const pitWarden = instanceId(`${codes.pitWarden}#1`);
  const eater = instanceId(`${codes.eaterOfTheDepths}#1`);
  /** Yig's Fury 3 keeps the Pit Wardens in the game: at 0 the setup removes them. */
  const log = logWith({ [story.yigsFury]: count(3) });
  /** The campaign game with the Pit Warden, a Serpent (fight 4, evade 1), and the Eater, no Serpent (fight 5), at Bright Canyon. */
  const serpentAndEater = (): GameState =>
    stateAfter(
      ctx,
      started(log),
      { type: 'MoveCard', cardId: pitWarden, to: atLocation(brightCanyon) },
      { type: 'MoveCard', cardId: eater, to: atLocation(brightCanyon) },
    );
  const nextToTheAgenda = (cardId: InstanceId): Command => ({
    type: 'MoveCard',
    cardId,
    to: nextToDeck('agenda'),
  });

  it('goes next to the agenda deck when Roland draws it', () => {
    const table = PlayTable.from(ctx, campaignSetup(log));
    table.doSetupByHand();
    table.play({ type: 'MoveCard', cardId: firstChildren, to: encounterDeck, index: 0 });

    table.drawEncounterCard(roland);
    table.resolveRevelation(byName('Children of Valusia'));

    expect(table.state.cards[firstChildren]?.zone).toEqual(nextToDeck('agenda'));
  });

  type Copies = { copies: InstanceId[]; fight: number; evade: number };
  it.each<Copies>([
    { copies: [], fight: 4, evade: 1 },
    { copies: [firstChildren], fight: 5, evade: 2 },
    { copies: [firstChildren, secondChildren], fight: 6, evade: 3 },
  ])(
    'gives the Pit Warden fight $fight and evade $evade with $copies.length copies in play',
    ({ copies, fight, evade }) => {
      const state = stateAfter(ctx, serpentAndEater(), ...copies.map(nextToTheAgenda));

      expect(boardView(ctx, state).enemyStats(pitWarden)).toMatchObject({ fight, evade });
    },
  );

  it('leaves the Eater of the Depths, no Serpent, at fight 5 with a copy in play', () => {
    const state = stateAfter(ctx, serpentAndEater(), nextToTheAgenda(firstChildren));

    expect(boardView(ctx, state).enemyStats(eater).fight).toBe(5);
  });

  it('leaves the Pit Warden in pursuit, out of play, at fight 4 and evade 1 with a copy in play', () => {
    const state = stateAfter(
      ctx,
      started(log),
      { type: 'MoveCard', cardId: pitWarden, to: pursuit },
      nextToTheAgenda(firstChildren),
    );

    expect(boardView(ctx, state).enemyStats(pitWarden)).toMatchObject({ fight: 4, evade: 1 });
  });

  it('discards only one of its two copies as the round ends', () => {
    const table = PlayTable.from(ctx, campaignSetup(log));
    table.doSetupByHand();
    table.play(nextToTheAgenda(firstChildren));
    table.play(nextToTheAgenda(secondChildren));
    table.nextPhase();
    table.startTurn(roland);
    table.endTurn(roland);
    table.startTurn(daisy);
    table.endTurn(daisy);

    table.nextPhase();
    table.nextPhase();

    expect([
      table.state.cards[firstChildren]?.zone,
      table.state.cards[secondChildren]?.zone,
    ]).toEqual([encounterDiscard, nextToDeck('agenda')]);
  });
});

describe('The Depths of Yoth act 1’s Explore action', () => {
  const journeyToTheNexus = instanceId(`${codes.journeyToTheNexus}#1`);

  /** Roland's turn in the investigation phase of the campaign game, at Bright Canyon with its 4 clues. */
  function rolandsTurn(): PlayTable {
    const table = PlayTable.from(ctx, campaignSetup(logWith({ [story.yigsFury]: count(3) })));
    table.doSetupByHand();
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('is refused to Roland while Bright Canyon holds clues', () => {
    const table = rolandsTurn();

    expect(() => table.useCardAction(roland, journeyToTheNexus)).toThrow();
  });

  it('is offered to Roland once Bright Canyon’s 4 clues are gone', () => {
    const table = rolandsTurn();
    table.play(removeTokens(brightCanyon, 'clue', 4));

    expect(() => table.useCardAction(roland, journeyToTheNexus)).not.toThrow();
  });
});

describe('The Depths of Yoth cards that read the current depth level', () => {
  const abandonedSite = instanceId(`${codes.abandonedSite}#1`);
  const eaterOfTheDepths = instanceId(`${codes.eaterOfTheDepths}#1`);

  /** The campaign game with Abandoned Site in play, the Eater at Bright Canyon, `deeper` levels down. */
  function atDepth(deeper: number): GameState {
    return stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(3) })),
      { type: 'PutLocationIntoPlay', locationId: abandonedSite, mapId: YOTH },
      { type: 'RevealLocation', locationId: abandonedSite },
      { type: 'SpawnEnemy', enemyId: eaterOfTheDepths, at: brightCanyon },
      { type: 'ChangeScenarioCounter', name: CURRENT_DEPTH, by: deeper },
    );
  }

  it.each<{ depth: number; deeper: number }>([
    { depth: 2, deeper: 1 },
    { depth: 4, deeper: 3 },
  ])(
    'gives Abandoned Site a shroud and the Eater an evade of $depth at depth $depth',
    ({ depth, deeper }) => {
      const board = boardView(ctx, atDepth(deeper));

      expect(board.location(abandonedSite)).toMatchObject({ shroud: depth });
      expect(board.enemyStats(eaterOfTheDepths).evade).toBe(depth);
    },
  );
});

describe('The Depths of Yoth Caverns of Yoth, the starting location or found by Roland’s exploration from Bright Canyon', () => {
  const cavernsOfYoth = instanceId(`${codes.cavernsOfYoth}#1`);

  it('starts with 3 clues, its 1 per investigator and 1 for depth 1, when seed 32 picks it as the start', () => {
    const setup = scenario.compileSetup(ctx, {
      seed: 32,
      investigators,
      campaign: logWith({ [story.yigsFury]: count(3) }),
    });

    expect(setup.cards.find(({ code }) => code === codes.cavernsOfYoth)).toMatchObject({
      zone: { kind: 'location' },
      tokens: { clue: 3 },
    });
  });

  it('gets no clues at setup when seed 1 leaves it in the exploration deck', () => {
    const setup = campaignSetup(logWith({ [story.yigsFury]: count(3) }));
    const caverns = setup.cards.find(({ code }) => code === codes.cavernsOfYoth);

    expect(caverns?.zone).toEqual(exploration);
    expect(caverns?.tokens).toBeUndefined();
  });

  it.each<{ depth: number; deeper: number; clues: number }>([
    { depth: 2, deeper: 1, clues: 4 },
    { depth: 3, deeper: 2, clues: 5 },
  ])(
    'gets its 1 clue per investigator and $depth more at depth $depth, found by Roland’s exploration: $clues clues for Roland and Daisy',
    ({ deeper, clues }) => {
      const state = stateAfter(
        ctx,
        started(logWith({ [story.yigsFury]: count(3) })),
        { type: 'ChangeScenarioCounter', name: CURRENT_DEPTH, by: deeper },
        { type: 'MoveCard', cardId: cavernsOfYoth, to: exploration, index: 0 },
        { type: 'Explore', investigatorId: roland, deck: explorationDeck },
        { type: 'PutLocationIntoPlay', locationId: cavernsOfYoth, mapId: YOTH },
      );

      expect(state.cards[cavernsOfYoth]?.tokens.clue).toBe(clues);
    },
  );
});

describe("The Depths of Yoth Bridge over N'kai, in play", () => {
  const bridgeOverNKai = instanceId(`${codes.bridgeOverNKai}#1`);
  const pitWardens = [instanceId(`${codes.pitWarden}#1`), instanceId(`${codes.pitWarden}#2`)];

  it.each<{ wardens: number; shroud: number }>([
    { wardens: 0, shroud: 2 },
    { wardens: 2, shroud: 4 },
  ])(
    'has shroud $shroud with $wardens Pit Wardens (vengeance 1 each) in the victory display',
    ({ wardens, shroud }) => {
      const state = stateAfter(
        ctx,
        started(logWith({ [story.yigsFury]: count(3) })),
        { type: 'PutLocationIntoPlay', locationId: bridgeOverNKai, mapId: YOTH },
        { type: 'RevealLocation', locationId: bridgeOverNKai },
        ...pitWardens.slice(0, wardens).map((warden): Command => ({
          type: 'MoveCard',
          cardId: warden,
          to: { kind: 'victoryDisplay' },
        })),
      );

      expect(boardView(ctx, state).location(bridgeOverNKai)).toMatchObject({ shroud });
    },
  );
});

describe('The Depths of Yoth Bright Canyon, entered by Roland from Abandoned Site', () => {
  const abandonedSite = instanceId(`${codes.abandonedSite}#1`);
  const poisoned = instanceId(`${FORGOTTEN_AGE_CODES.poisoned}#1`);

  /** Roland at the revealed Abandoned Site, Poisoned in his threat area when `isPoisoned`. */
  function rolandAtTheSite(isPoisoned: boolean): PlayTable {
    const log = logWith({ [story.yigsFury]: count(3) });
    const table = PlayTable.from(ctx, campaignSetup(log));
    table.doSetupByHand();
    table.play({ type: 'PutLocationIntoPlay', locationId: abandonedSite, mapId: YOTH });
    table.play({ type: 'RevealLocation', locationId: abandonedSite });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: abandonedSite,
      ignoreConnections: true,
    });
    if (isPoisoned)
      table.play({
        type: 'MoveCard',
        cardId: poisoned,
        to: { kind: 'threatArea', investigatorId: roland },
      });
    return table;
  }
  const backToTheCanyon: Command = {
    type: 'MoveInvestigator',
    investigatorId: roland,
    to: brightCanyon,
    ignoreConnections: true,
  };

  it('deals poisoned Roland 1 damage as he enters', () => {
    const table = rolandAtTheSite(true);
    table.play(backToTheCanyon);
    table.takeWounds(roland);

    expect(table.board.perInvestigator('damage')).toEqual({ roland: 1, daisy: 0 });
  });

  it('deals Roland nothing as he enters, not poisoned', () => {
    const table = rolandAtTheSite(false);
    table.play(backToTheCanyon);

    expect(table.board.perInvestigator('damage')).toEqual({ roland: 0, daisy: 0 });
    expect(table.state.pending).toEqual([]);
  });
});

describe('The Depths of Yoth Yig at Bright Canyon with a Pit Warden, both Serpents', () => {
  const yig = instanceId(`${codes.yig}#1`);
  const pitWarden = instanceId(`${codes.pitWarden}#1`);
  /** Yig's Fury 3 keeps the Pit Wardens in the game. */
  const log = logWith({ [story.yigsFury]: count(3) });
  /** The campaign game with Yig at Bright Canyon and the Pit Warden at `wardenAt`. */
  const yigWithWardenAt = (wardenAt: Zone): GameState =>
    stateAfter(
      ctx,
      started(log),
      { type: 'MoveCard', cardId: yig, to: atLocation(brightCanyon) },
      { type: 'MoveCard', cardId: pitWarden, to: wardenAt },
    );
  const keywordNamesOf = (state: GameState, enemy: InstanceId): string[] =>
    boardView(ctx, state)
      .enemyStats(enemy)
      .keywords.map((keyword) => keyword.name);

  it('deals Yig none of 2 damage while the Pit Warden at its location is ready', () => {
    const state = stateAfter(ctx, yigWithWardenAt(atLocation(brightCanyon)), dealDamageTo(yig, 2));

    expect(state.cards[yig]?.tokens.damage ?? 0).toBe(0);
  });

  it('gives the Pit Warden at Yig’s location alert and retaliate', () => {
    const state = yigWithWardenAt(atLocation(brightCanyon));

    expect(
      keywordNamesOf(state, pitWarden).filter((name) => name === 'alert' || name === 'retaliate'),
    ).toEqual(['alert', 'retaliate']);
  });
});

describe('The Depths of Yoth Serpent’s Ire, drawn by Roland at Bright Canyon', () => {
  const serpentsIre = instanceId(`${codes.serpentsIre}#1`);
  const bathophobia = instanceId(`${codes.bathophobia}#1`);
  const pitWarden = instanceId(`${codes.pitWarden}#1`);
  const harbinger = instanceId(`${DOOM_OF_EZTLI_CODES.harbingerOfValusia}#1`);
  const eater = instanceId(`${codes.eaterOfTheDepths}#1`);
  const children = instanceId(`${codes.childrenOfValusia}#1`);
  const yig = instanceId(`${codes.yig}#1`);
  /** Yig's Fury 3 keeps the Pit Wardens in the game, and the Harbinger is still alive. */
  const log = logWith({
    [story.yigsFury]: count(3),
    [story.harbingerIsStillAlive]: yes,
    [story.harbingerDamage]: count(2),
  });

  /**
   * Roland's draw of Serpent's Ire, with Bathophobia below it for a surge, its revelation
   * resolving, after `before` has laid out the pursuit area.
   */
  function rolandDrawsAfter(...before: Command[]): PlayTable {
    const table = PlayTable.from(ctx, campaignSetup(log));
    table.doSetupByHand();
    for (const command of before) table.play(command);
    table.play({ type: 'MoveCard', cardId: bathophobia, to: encounterDeck, index: 0 });
    table.play({ type: 'MoveCard', cardId: serpentsIre, to: encounterDeck, index: 0 });
    table.drawEncounterCard(roland);
    table.resolveRevelation(serpentsIre);
    return table;
  }
  const intoPursuit = (cardId: InstanceId): Command => ({ type: 'MoveCard', cardId, to: pursuit });
  const outOfPursuit = (cardId: InstanceId): Command => ({
    type: 'MoveCard',
    cardId,
    to: setAside,
  });

  it('surges into Bathophobia with only the Eater of the Depths, no Serpent, in pursuit', () => {
    const table = rolandDrawsAfter(
      outOfPursuit(pitWarden),
      outOfPursuit(harbinger),
      intoPursuit(eater),
    );

    expect(table.state.cards[eater]?.zone).toEqual(pursuit);
    expect(table.state.pending).toMatchObject([{ subject: bathophobia }]);
  });

  it('spawns the Pit Warden, fight 4, not the Harbinger, fight 3, engaged with Roland', () => {
    const table = rolandDrawsAfter(intoPursuit(pitWarden), intoPursuit(harbinger));

    expect(table.state.cards[pitWarden]?.zone).toEqual({ kind: 'engaged', investigatorId: roland });
    expect(table.state.cards[harbinger]?.zone).toEqual(pursuit);
  });

  type Difficulty = { name: string; before: Command[]; difficulty: number };
  it.each<Difficulty>([
    { name: 'its fight 4', before: [], difficulty: 4 },
    {
      name: 'its fight 4 plus 1 from Children of Valusia in play',
      before: [{ type: 'MoveCard', cardId: children, to: nextToDeck('agenda') }],
      difficulty: 5,
    },
  ])(
    'tests Roland’s agility against the spawned Pit Warden’s fight: $name',
    ({ before, difficulty }) => {
      const table = rolandDrawsAfter(intoPursuit(pitWarden), outOfPursuit(harbinger), ...before);

      expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'agility', difficulty });
    },
  );

  it('has the Pit Warden attack Roland for its 1 damage and 1 horror when he fails the test', () => {
    const table = rolandDrawsAfter(intoPursuit(pitWarden), outOfPursuit(harbinger));

    table.resolveTest('fail');

    expect(table.state.pending).toMatchObject([
      {
        prompt: 'decision.cardAttack',
        subject: pitWarden,
        decider: { kind: 'investigator', investigatorId: roland },
        options: [{ amounts: { damage: { default: 1 }, horror: { default: 1 } } }, { id: 'skip' }],
      },
    ]);
  });

  it('puts Yig, massive, at Bright Canyon, not into Roland’s threat area, and tests Roland against its fight 4', () => {
    const table = rolandDrawsAfter(
      outOfPursuit(pitWarden),
      outOfPursuit(harbinger),
      intoPursuit(yig),
    );

    expect(table.state.cards[yig]?.zone).toEqual(atLocation(brightCanyon));
    expect(table.state.pending).toMatchObject([
      {
        decider: { kind: 'investigator', investigatorId: roland },
        skillTest: { skill: 'agility', difficulty: 4 },
      },
    ]);
  });

  it('has Yig attack Roland only, not Daisy at the same location, when Roland fails the test', () => {
    const table = rolandDrawsAfter(
      outOfPursuit(pitWarden),
      outOfPursuit(harbinger),
      intoPursuit(yig),
    );

    table.resolveTest('fail');

    expect(table.state.pending).toMatchObject([
      {
        prompt: 'decision.cardAttack',
        subject: yig,
        decider: { kind: 'investigator', investigatorId: roland },
      },
    ]);
  });

  it('asks the lead investigator between the Pit Warden and Yig, both fight 4', () => {
    const table = rolandDrawsAfter(
      intoPursuit(pitWarden),
      outOfPursuit(harbinger),
      intoPursuit(yig),
    );

    expect(table.state.pending).toMatchObject([
      { decider: { kind: 'lead' }, options: [{ id: pitWarden }, { id: yig }] },
    ]);
  });

  it('leaves Roland unharmed when he passes the test', () => {
    const table = rolandDrawsAfter(intoPursuit(pitWarden), outOfPursuit(harbinger));

    table.resolveTest('pass');

    expect(table.state.pending).toEqual([]);
    expect(table.board.investigator(roland)).toMatchObject({ damage: 0, horror: 0 });
  });
});

describe('The Depths of Yoth Lightless Shadow and Bathophobia, drawn by Roland at depth 3', () => {
  const lightlessShadow = instanceId(`${codes.lightlessShadow}#1`);
  const bathophobia = instanceId(`${codes.bathophobia}#1`);

  /** Roland's draw of `card`, put on top of the encounter deck, at depth 3, its revelation resolving. */
  function rolandDraws(card: InstanceId): PlayTable {
    const table = PlayTable.from(ctx, campaignSetup(logWith({ [story.yigsFury]: count(3) })));
    table.doSetupByHand();
    table.play({ type: 'ChangeScenarioCounter', name: CURRENT_DEPTH, by: 2 });
    table.play({ type: 'MoveCard', cardId: card, to: { kind: 'encounterDeck' }, index: 0 });
    table.drawEncounterCard(roland);
    table.resolveRevelation(card);
    return table;
  }

  it.each<{ name: string; card: InstanceId; skill: SkillName }>([
    { name: 'Lightless Shadow', card: lightlessShadow, skill: 'agility' },
    { name: 'Bathophobia', card: bathophobia, skill: 'willpower' },
  ])('tests Roland’s $skill against 1 + 3 for $name', ({ card, skill }) => {
    const table = rolandDraws(card);

    expect(table.state.pending[0]?.skillTest).toMatchObject({ skill, difficulty: 4 });
  });

  it.each<{ name: string; card: InstanceId; wounds: { damage: number; horror: number } }>([
    { name: 'Lightless Shadow', card: lightlessShadow, wounds: { damage: 2, horror: 0 } },
    { name: 'Bathophobia', card: bathophobia, wounds: { damage: 0, horror: 2 } },
  ])('gives Roland $wounds when he fails $name’s test', ({ card, wounds }) => {
    const table = rolandDraws(card);
    table.resolveTest('fail');
    table.takeWounds(roland);

    expect({
      damage: table.board.perInvestigator('damage'),
      horror: table.board.perInvestigator('horror'),
    }).toEqual({
      damage: { roland: wounds.damage, daisy: 0 },
      horror: { roland: wounds.horror, daisy: 0 },
    });
  });
});

describe('The Depths of Yoth Bright Canyon’s binoculars', () => {
  const { binoculars } = FORGOTTEN_AGE_SUPPLIES;

  /**
   * The campaign game at depth 1, Roland on his turn and Daisy at Bright Canyon with its 4 clues;
   * by the campaign log those `carriers` names have binoculars.
   */
  function atTheCanyon(carriers: readonly ('Roland' | 'Daisy')[]): PlayTable {
    const having = (name: 'Roland' | 'Daisy') =>
      carriers.includes(name) ? { supplies: { [binoculars]: 1 } } : {};
    const log: CampaignLog = {
      ...logWith({ [story.yigsFury]: count(3) }),
      investigators: [
        { ...rolandMember, ...having('Roland') },
        { ...daisyMember, ...having('Daisy') },
      ],
    };
    const table = PlayTable.from(ctx, campaignSetup(log));
    table.doSetupByHand();
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('has Roland, who has binoculars, discover 2 of the 4 clues for an action', () => {
    const table = atTheCanyon(['Roland']);

    table.useCardAction(roland, brightCanyon);

    expect(table.state.cards[brightCanyon]?.tokens.clue).toBe(2);
    expect(table.board.investigator(roland)).toMatchObject({ clues: 2, actions: 2 });
  });

  it('refuses Roland the action when only Daisy has binoculars', () => {
    const table = atTheCanyon(['Daisy']);

    expect(rejectionOf(() => table.useCardAction(roland, brightCanyon))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('refuses Roland the action with no clue left at Bright Canyon', () => {
    const table = atTheCanyon(['Roland']);
    table.play(removeTokens(brightCanyon, 'clue', 4));

    expect(rejectionOf(() => table.useCardAction(roland, brightCanyon))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('refuses Daisy, who has binoculars too, the action in the next round once Roland took it on this depth level', () => {
    // A game of only Bright Canyon, whose round 2 begins without encounter cards to resolve.
    const table = PlayTable.start(
      newGame()
        .withLocation(brightCanyon, cardIn(ctx.cards, codes.brightCanyon), {
          revealed: true,
          clues: 4,
        })
        .withInvestigator(roland, { locationId: brightCanyon })
        .withInvestigator(daisy, { locationId: brightCanyon })
        .withCampaign(logCarrying({ roland: [binoculars], daisy: [binoculars] }))
        .withTurnOf(roland),
    );
    table.useCardAction(roland, brightCanyon);
    table.endTurn(roland);
    table.startTurn(daisy);
    table.endTurn(daisy);
    while (table.state.meta.round === 1 || table.state.meta.phase !== 'investigation')
      table.nextPhase();
    table.startTurn(daisy);

    expect(rejectionOf(() => table.useCardAction(daisy, brightCanyon))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });

  it('works again for Roland once Bright Canyon was set aside for the next level and is back in play', () => {
    const table = atTheCanyon(['Roland']);
    table.useCardAction(roland, brightCanyon);
    for (const command of toTheSteps([roland, daisy])) table.play(command);
    table.play({ type: 'MoveCard', cardId: brightCanyon, to: setAside });
    table.play({ type: 'PutLocationIntoPlay', locationId: brightCanyon, mapId: YOTH });
    table.play({ type: 'RevealLocation', locationId: brightCanyon });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: brightCanyon,
      ignoreConnections: true,
    });

    table.useCardAction(roland, brightCanyon);

    expect(table.state.cards[brightCanyon]?.tokens.clue).toBe(2);
    expect(table.board.investigator(roland).clues).toBe(4);
  });
});

describe('The Depths of Yoth act 1’s objective and Steps of Yoth’s rope', () => {
  /**
   * The campaign game at depth `depth` (3) with Roland at Steps of Yoth holding `clues` clues and Daisy at
   * Bright Canyon, at the end of round 1, where act 1 asks whether to advance. By the campaign log
   * only `carrier` has rope, 1 unless `ropes` says otherwise; with `both`, Daisy is at Steps of Yoth too,
   * unless `daisyStays` leaves her at Bright Canyon.
   */
  function roundEndAtTheSteps(
    clues: number,
    {
      carrier = 'Roland',
      ropes = 1,
      depth = 3,
      daisyStays = false,
    }: {
      carrier?: 'Roland' | 'Daisy' | 'both';
      ropes?: number;
      depth?: number;
      daisyStays?: boolean;
    } = {},
  ): PlayTable {
    const rope = { supplies: { [FORGOTTEN_AGE_SUPPLIES.rope]: ropes } };
    const log: CampaignLog = {
      ...logWith({ [story.yigsFury]: count(3) }),
      investigators: [
        { ...rolandMember, ...(carrier !== 'Daisy' ? rope : {}) },
        { ...daisyMember, ...(carrier !== 'Roland' ? rope : {}) },
      ],
    };
    const table = PlayTable.from(ctx, campaignSetup(log));
    table.doSetupByHand();
    table.play({ type: 'PutLocationIntoPlay', locationId: stepsOfYoth, mapId: YOTH });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: stepsOfYoth,
      ignoreConnections: true,
    });
    if (carrier === 'both' && !daisyStays)
      table.play({
        type: 'MoveInvestigator',
        investigatorId: daisy,
        to: stepsOfYoth,
        ignoreConnections: true,
      });
    table.play(gainClues(clues, roland));
    if (depth > 1)
      table.play({ type: 'ChangeScenarioCounter', name: CURRENT_DEPTH, by: depth - 1 });
    table.nextPhase();
    table.startTurn(roland);
    table.endTurn(roland);
    table.startTurn(daisy);
    table.endTurn(daisy);
    table.nextPhase();
    table.nextPhase();
    return table;
  }

  it('advances at the end of the round with Roland’s 10 clues kept, and the rope takes them to depth 5 and Resolution 2', () => {
    const table = roundEndAtTheSteps(10);
    expect(table.state.pending.map(({ id }) => id)).toEqual(['journeyToTheNexus']);

    table.play(answer('journeyToTheNexus', 'advance'));
    table.play(answer('ropeAtTheSteps', 'crossOffRope'));

    expect(table.state.investigators[0]?.tokens.clue).toBe(10);
    expect(table.state.meta).toMatchObject({
      ended: true,
      resolution: DEPTHS_OF_YOTH_RESOLUTIONS.theNexusIsNear,
    });
  });

  it('crosses the rope off Roland’s supplies when he uses it', () => {
    const table = roundEndAtTheSteps(10);

    table.play(answer('journeyToTheNexus', 'advance'));
    table.play(answer('ropeAtTheSteps', 'crossOffRope'));

    expect(table.state.supplyChangesInGame).toEqual([
      { code: rolandMember.code, supply: FORGOTTEN_AGE_SUPPLIES.rope, crossedOff: true },
    ]);
  });

  it('has Roland, the lead, pick Daisy to cross off her rope when both have one at Steps of Yoth', () => {
    const table = roundEndAtTheSteps(10, { carrier: 'both', depth: 1 });
    table.play(answer('journeyToTheNexus', 'advance'));
    table.play(answer('ropeAtTheSteps', 'crossOffRope'));

    expect(table.state.pending).toMatchObject([{ decider: { kind: 'lead' } }]);
    table.answerOnly('Daisy Walker');

    expect(table.state.supplyChangesInGame).toEqual([
      { code: daisyMember.code, supply: FORGOTTEN_AGE_SUPPLIES.rope, crossedOff: true },
    ]);
  });

  it('crosses off Roland’s rope without asking whose, when Daisy with hers is still at Bright Canyon', () => {
    const table = roundEndAtTheSteps(10, { carrier: 'both', daisyStays: true, depth: 1 });
    table.play(answer('journeyToTheNexus', 'advance'));
    table.play(answer('ropeAtTheSteps', 'crossOffRope'));

    expect(table.state.supplyChangesInGame).toEqual([
      { code: rolandMember.code, supply: FORGOTTEN_AGE_SUPPLIES.rope, crossedOff: true },
    ]);
  });

  it('asks about rope only once per game, though Roland has a second one', () => {
    const table = roundEndAtTheSteps(10, { ropes: 2, depth: 1 });
    table.play(answer('journeyToTheNexus', 'advance'));
    table.play(answer('ropeAtTheSteps', 'crossOffRope'));
    expect(counterValue(table.state, CURRENT_DEPTH)).toBe(3);

    table.play({ type: 'PutLocationIntoPlay', locationId: stepsOfYoth, mapId: YOTH });
    table.moveTo(roland, stepsOfYoth, { free: true });
    table.play(gainClues(10, roland));
    table.play({ type: 'Advance', deck: 'act' });

    expect(table.state.pending).toEqual([]);
    expect(counterValue(table.state, CURRENT_DEPTH)).toBe(4);
  });

  it('goes only one level deeper without asking about rope with Roland’s 9 clues', () => {
    const table = roundEndAtTheSteps(9);

    table.play(answer('journeyToTheNexus', 'advance'));

    expect(table.state.pending).toEqual([]);
    expect(counterValue(table.state, CURRENT_DEPTH)).toBe(4);
  });

  it('goes only one level deeper without asking about rope with Roland’s 10 clues when only Daisy, still at Bright Canyon, has rope', () => {
    const table = roundEndAtTheSteps(10, { carrier: 'Daisy' });

    table.play(answer('journeyToTheNexus', 'advance'));

    expect(table.state.pending).toEqual([]);
    expect(counterValue(table.state, CURRENT_DEPTH)).toBe(4);
  });

  it('does not ask to advance with Roland’s 5 clues, fewer than 3 per investigator', () => {
    expect(roundEndAtTheSteps(5).state.pending).toEqual([]);
  });
});

describe('The Depths of Yoth agenda 7, Vengeance', () => {
  it('has Roland and Daisy draw 1 more card each in the mythos phase, for its doom and 1 doom at Bright Canyon', () => {
    const log = logWith({ [story.yigsFury]: count(21) });
    const table = PlayTable.from(ctx, campaignSetup(log));
    table.doSetupByHand();
    table.nextPhase();
    for (const investigator of [roland, daisy]) {
      table.startTurn(investigator);
      table.endTurn(investigator);
    }

    while (table.state.meta.phase !== 'upkeep') table.nextPhase();
    table.play(advanceAgenda);
    table.play(placeTokens(brightCanyon, 'doom', 1));

    table.nextPhase();

    expect(table.state.meta.phase).toBe('mythos');
    expect(table.events).toContainEqual({
      type: 'PhaseStepsChanged',
      steps: [
        { id: 'drawEncounterCard', investigatorId: roland },
        { id: 'drawEncounterCard', investigatorId: daisy },
        { id: 'drawEncounterCard', investigatorId: roland },
        { id: 'drawEncounterCard', investigatorId: daisy },
      ],
    });
  });

  it('ends the game with Resolution 1 as it advances', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(21) })),
      advanceAgenda,
      advanceAgenda,
    );

    expect(state.meta).toMatchObject({
      ended: true,
      resolution: DEPTHS_OF_YOTH_RESOLUTIONS.fellIntoTheDepths,
    });
  });
});

describe('The Depths of Yoth resolutions', () => {
  /**
   * Roland's and Daisy's campaign game ended at depth `depth`, its log without Ichtaca's faith
   * restored, so setup set her against them (`ichtacaIsSetAgainstYou`).
   */
  function endedAt(depth: number): GameState {
    const oneLevelDeeper: Command = { type: 'ChangeScenarioCounter', name: CURRENT_DEPTH, by: 1 };
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: count(3) })),
      ...Array.from({ length: depth - 1 }, () => oneLevelDeeper),
    );
    return { ...state, meta: { ...state.meta, ended: true } };
  }
  const fall: ScenarioOutcome = {
    kind: 'resolution',
    id: DEPTHS_OF_YOTH_RESOLUTIONS.fellIntoTheDepths,
  };
  const nexus: ScenarioOutcome = {
    kind: 'resolution',
    id: DEPTHS_OF_YOTH_RESOLUTIONS.theNexusIsNear,
  };
  const resolutionKey = 'scenario.theDepthsOfYoth.resolution';

  it.each<{ depth: number; fall: string[] }>([
    { depth: 1, fall: ['MarkKilled', 'MarkKilled', 'EndCampaign'] },
    {
      depth: 2,
      fall: [
        'AddTrauma physical 2',
        'AddTrauma physical 2',
        `${resolutionKey}.injury`,
        'AwardXp 2',
        'AwardXp 2',
      ],
    },
    { depth: 3, fall: ['AddTrauma physical 1', 'AddTrauma physical 1', 'AwardXp 3', 'AwardXp 3'] },
    { depth: 4, fall: ['AwardXp 4', 'AwardXp 4'] },
  ])('ends the fall at depth $depth with $fall for Roland and Daisy', ({ depth, fall: steps }) => {
    expect(
      resolutionSummary(
        campaign.proposeResolution(ctx, endedAt(depth), depthsOfYothResolutions, fall),
      ),
    ).toEqual([
      `${story.ichtacaIsSetAgainstYou}: true`,
      `${story.fellIntoTheDepths}: true`,
      ...steps,
      `${resolutionKey}.poisoned`,
    ]);
  });

  it('reads no resolution as the fall', () => {
    const none: ScenarioOutcome = { kind: 'noResolution' };

    expect(campaign.proposeResolution(ctx, endedAt(4), depthsOfYothResolutions, none)).toEqual(
      campaign.proposeResolution(ctx, endedAt(4), depthsOfYothResolutions, fall),
    );
  });

  it('records the 2 damage on the Harbinger, still alive in the pursuit area, as the nexus is near', () => {
    const begunAtAgenda5 = started(
      logWith({
        [story.yigsFury]: count(18),
        [story.harbingerIsStillAlive]: yes,
        [story.harbingerDamage]: count(2),
      }),
    );
    const harbinger = instanceId(`${DOOM_OF_EZTLI_CODES.harbingerOfValusia}#1`);
    const ended: GameState = { ...begunAtAgenda5, meta: { ...begunAtAgenda5.meta, ended: true } };

    const summary = resolutionSummary(
      campaign.proposeResolution(ctx, ended, depthsOfYothResolutions, nexus),
    );

    expect(ended.cards[harbinger]?.zone).toEqual(pursuit);
    expect(summary).toContain(`${story.harbingerDamage}: 2`);
    expect(summary).not.toContain(`${resolutionKey}.harbinger`);
  });

  it.each<{ depth: number; xp: string[] }>([
    { depth: 5, xp: ['AwardXp 5', 'AwardXp 5'] },
    { depth: 6, xp: ['AwardXp 5', 'AwardXp 5', 'AwardXp 1', 'AwardXp 1'] },
  ])('records that the nexus is near and awards $xp at depth $depth', ({ depth, xp }) => {
    expect(
      resolutionSummary(
        campaign.proposeResolution(ctx, endedAt(depth), depthsOfYothResolutions, nexus),
      ),
    ).toEqual([
      `${story.ichtacaIsSetAgainstYou}: true`,
      `${story.theNexusIsNear}: true`,
      ...xp,
      `${resolutionKey}.poisoned`,
    ]);
  });
});

describe('The Depths of Yoth Broken Passage’s pickaxe', () => {
  const brokenPassage = instanceId(`${codes.brokenPassage}#1`);

  it.each([
    { carrier: 'Roland', doom: 0 },
    { carrier: 'Daisy', doom: 1 },
  ])(
    'takes $doom doom as Roland explores from there, Daisy beside him, when only $carrier has a pickaxe',
    ({ carrier, doom }) => {
      const having = (name: 'Roland' | 'Daisy') =>
        carrier === name ? { supplies: { [FORGOTTEN_AGE_SUPPLIES.pickaxe]: 1 } } : {};
      const log: CampaignLog = {
        ...logWith({ [story.yigsFury]: count(3) }),
        investigators: [
          { ...rolandMember, ...having('Roland') },
          { ...daisyMember, ...having('Daisy') },
        ],
      };
      const state = stateAfter(
        ctx,
        started(log),
        { type: 'MoveCard', cardId: brokenPassage, to: { kind: 'location', mapId: YOTH } },
        { type: 'MoveInvestigator', investigatorId: roland, to: brokenPassage },
        { type: 'MoveInvestigator', investigatorId: daisy, to: brokenPassage },
        { type: 'Explore', investigatorId: roland, deck: explorationDeck },
      );

      expect(state.cards[brokenPassage]?.tokens.doom ?? 0).toBe(doom);
      expect(state.pending).toEqual([]);
    },
  );
});

describe('The Depths of Yoth Eater of the Depths, drawn by Roland at Bright Canyon', () => {
  const eater = instanceId(`${codes.eaterOfTheDepths}#1`);
  const cavernsOfYoth = instanceId(`${codes.cavernsOfYoth}#1`);
  /** The locations seed 1 leaves set aside. */
  const setAsideLocations = (state: GameState): InstanceId[] =>
    Object.values(state.cards)
      .filter(
        ({ code, zone }) =>
          cardStats(ctx.cards, code).typeCode === 'location' && zone.kind === 'setAside',
      )
      .map(({ id }) => id);
  const rolandDrawsTheEater: Command[] = [
    { type: 'MoveCard', cardId: eater, to: encounterDeck, index: 0 },
    { type: 'DrawCard', from: encounterDeck, investigatorId: roland },
  ];

  it('spawns at one of the 4 set-aside locations, which enters play revealed, the other 3 left aside', () => {
    const before = started(logWith({ [story.yigsFury]: count(3) }));

    const after = stateAfter(ctx, before, ...rolandDrawsTheEater);

    const stillAside = setAsideLocations(after);
    const [arrived] = setAsideLocations(before).filter((id) => !stillAside.includes(id));
    expect(setAsideLocations(before)).toHaveLength(4);
    expect(stillAside).toHaveLength(3);
    expect(after.cards[eater]?.zone).toEqual(atLocation(arrived!));
    expect(after.cards[arrived!]).toMatchObject({
      zone: { kind: 'location', mapId: YOTH },
      faceUp: true,
    });
    expect(after.pending).toEqual([]);
  });

  it('has Caverns of Yoth, the only location set aside, enter play with 3 clues, 1 per investigator and 1 for depth 1', () => {
    const start = started(logWith({ [story.yigsFury]: count(3) }));
    const onlyTheCaverns = stateAfter(
      ctx,
      start,
      ...setAsideLocations(start).map((cardId): Command => ({
        type: 'MoveCard',
        cardId,
        to: exploration,
      })),
      { type: 'MoveCard', cardId: cavernsOfYoth, to: setAside },
    );

    const after = stateAfter(ctx, onlyTheCaverns, ...rolandDrawsTheEater);

    expect(after.cards[eater]?.zone).toEqual(atLocation(cavernsOfYoth));
    expect(after.cards[cavernsOfYoth]?.tokens.clue).toBe(3);
  });
});

describe('The Depths of Yoth Forked Path’s map', () => {
  const forkedPath = instanceId(`${codes.forkedPath}#1`);
  /** The two locations on top of the exploration deck; both connect to Forked Path. */
  const abandonedSite = instanceId(`${codes.abandonedSite}#1`);
  const hallOfHeresy = instanceId(`${codes.hallOfHeresy}#1`);

  it.each([
    { carrier: 'Roland', count: 2, found: ['Abandoned Site', 'Hall of Heresy'] },
    { carrier: 'Daisy', count: 1, found: ['Abandoned Site'] },
  ])(
    'has Roland find $count of the 2 connecting locations as he explores from there, Daisy beside him, when only $carrier has a map',
    ({ carrier, found }) => {
      const having = (name: 'Roland' | 'Daisy') =>
        carrier === name ? { supplies: { [FORGOTTEN_AGE_SUPPLIES.map]: 1 } } : {};
      const log: CampaignLog = {
        ...logWith({ [story.yigsFury]: count(3) }),
        investigators: [
          { ...rolandMember, ...having('Roland') },
          { ...daisyMember, ...having('Daisy') },
        ],
      };
      const state = stateAfter(
        ctx,
        started(log),
        { type: 'MoveCard', cardId: forkedPath, to: { kind: 'location', mapId: YOTH } },
        { type: 'MoveInvestigator', investigatorId: roland, to: forkedPath },
        { type: 'MoveInvestigator', investigatorId: daisy, to: forkedPath },
        { type: 'MoveCard', cardId: hallOfHeresy, to: exploration, index: 0 },
        { type: 'MoveCard', cardId: abandonedSite, to: exploration, index: 0 },
        { type: 'Explore', investigatorId: roland, deck: explorationDeck },
      );

      const foundLocations = Object.values(state.cards)
        .filter(({ exploredBy }) => exploredBy === roland)
        .map(({ code }) => ctx.cards.get(code)?.name);
      expect(new Set(foundLocations)).toEqual(new Set(found));
      expect(state.pending).toEqual([]);
    },
  );
});
