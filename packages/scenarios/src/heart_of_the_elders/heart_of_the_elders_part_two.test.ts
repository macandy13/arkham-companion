import { describe, expect, it } from 'vitest';
import { DOOM_OF_EZTLI_CODES } from '../the_doom_of_eztli/cards';
import {
  atLocation,
  campaign,
  cardCode,
  cardDbWith,
  cardStats,
  emptyState,
  encounterDeck,
  execute,
  explorationDeck,
  instanceId,
  investigatorId,
  explore,
  PlayTable,
  placeDoomOn,
  placeLocation,
  scenario,
  scenarioDeck,
  type CampaignLog,
  type Command,
  type GameState,
  type InstanceId,
  type ScenarioOutcome,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  daisyMember,
  idsIn,
  makeCampaignLog,
  resolutionSummary,
  rolandMember,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  FORGOTTEN_AGE_CODES,
  FORGOTTEN_AGE_STORY,
  HEART_OF_THE_ELDERS_CODES,
  HEART_OF_THE_ELDERS_PART_TWO_CODES,
  HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS,
  KNYAN,
  heartOfTheEldersPartTwo,
  heartOfTheEldersPartTwoCards,
  heartOfTheEldersPartTwoResolutions,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

import { SCOUT_DECISION } from './part_two_cards';

const ctx: ScenarioContext = {
  cards: cardDbWith(heartOfTheEldersPartTwoCards, zealotInvestigatorCards),
  scenario: heartOfTheEldersPartTwo,
};
const codes = HEART_OF_THE_ELDERS_PART_TWO_CODES;
const story = FORGOTTEN_AGE_STORY;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const yes = { kind: 'flag', value: true } as const;
const exploration = scenarioDeck(explorationDeck);
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];

const theDepthsBeneath = instanceId(`${codes.theDepthsBeneath}#1`);
const descentToYoth = instanceId(`${codes.descentToYoth}#1`);
const theLonelyCaverns = instanceId(`${codes.theLonelyCaverns}#1`);
const fromTheLog = 'scenario.heartOfTheEldersPartTwo.setup.fromTheLog';

/** A campaign log before Part 2 with `records`, Roland and Daisy in the team. */
function logWith(records: CampaignLog['story']): CampaignLog {
  return makeCampaignLog({
    investigators: [rolandMember, daisyMember],
    story: records,
    scenarioIds: [heartOfTheEldersPartTwo.id],
  });
}

/** Roland's and Daisy's game once its setup has run, standalone without `log`. */
function started(log?: CampaignLog): GameState {
  const setup = log
    ? scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log })
    : scenario.compileSetup(ctx, { seed: 1, difficulty: 'standard', investigators });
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

describe('Heart of the Elders, Part 2 setup', () => {
  it('puts the Mouth of K’n-yan into play on The Depths Beneath side, Roland and Daisy there with its 2 clues', () => {
    const state = started();

    expect(state.cards[theDepthsBeneath]).toMatchObject({
      zone: { kind: 'location' },
      tokens: { clue: 2 },
    });
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([
      theDepthsBeneath,
      theDepthsBeneath,
    ]);
  });

  it('adds the cards the jungle watches lists to the victory display: both Basilisks and a Pit Viper', () => {
    const state = started(
      logWith({
        [story.theJungleWatches]: {
          kind: 'list',
          entries: ['Basilisk', 'Pit Viper', 'Basilisk'],
        },
      }),
    );

    expect(namesIn(state, { kind: 'victoryDisplay' })).toEqual([
      'Basilisk',
      'Basilisk',
      'Pit Viper',
    ]);
  });

  it('leaves the victory display empty in a standalone game', () => {
    expect(namesIn(started(), { kind: 'victoryDisplay' })).toEqual([]);
  });

  it('shuffles the five other K’n-yan locations and four treacheries into the exploration deck', () => {
    expect(namesIn(started(), exploration)).toEqual([
      'Crystal Pillars',
      'Dark Hollow',
      'Deep Dark',
      'Final Mistake',
      'Hall of Idolatry',
      'No Turning Back',
      'Perilous Gulch',
      'Pitfall',
      'Vast Passages',
    ]);
  });

  it('sets aside Descent to Yoth, the four Poisoned weaknesses and the Harbinger of Valusia', () => {
    expect(namesIn(started(), { kind: 'setAside' })).toEqual([
      'Descent to Yoth',
      'Harbinger of Valusia',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
    ]);
  });

  it('builds the encounter deck with the copies of Pitfall, No Turning Back and Deep Dark the exploration deck left', () => {
    const deck = codesIn(started(), { kind: 'encounterDeck' });

    expect(deck.filter((code) => code === HEART_OF_THE_ELDERS_CODES.pitfall)).toHaveLength(2);
    expect(deck.filter((code) => code === codes.noTurningBack)).toHaveLength(2);
    expect(deck.filter((code) => code === FORGOTTEN_AGE_CODES.deepDark)).toHaveLength(2);
  });
});

describe('Heart of the Elders, Part 2 acts', () => {
  it('shuffles Descent to Yoth into the exploration deck as act 1 advances', () => {
    const state = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });

    expect(state.cards[descentToYoth]?.zone).toEqual(exploration);
  });

  it.each<{ log: string; records: CampaignLog['story']; resolution: string }>([
    {
      log: 'the investigators rescued Alejandro',
      records: { [story.rescuedAlejandro]: yes },
      resolution: HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS.rescuedAlejandro,
    },
    {
      log: 'Alejandro is missing',
      records: { [story.alejandroIsMissing]: yes },
      resolution: HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS.alejandroMissing,
    },
  ])('ends the game with $resolution as act 2 advances when $log', ({ records, resolution }) => {
    const state = stateAfter(
      ctx,
      started(logWith(records)),
      { type: 'Advance', deck: 'act' },
      answer(`pick:${codes.cavernOfTheForgottenAge}#1`, roland),
      answer(SCOUT_DECISION, 'chalk'),
      { type: 'Advance', deck: 'act' },
    );

    expect(state.meta).toMatchObject({ ended: true, resolution });
  });
});

describe('Heart of the Elders, Part 2 agendas', () => {
  it('leaves the doom on The Depths Beneath as agenda 1 advances', () => {
    const state = stateAfter(ctx, started(), placeDoomOn(theDepthsBeneath, 1), {
      type: 'Advance',
      deck: 'agenda',
    });

    expect(state.cards[theDepthsBeneath]?.tokens.doom).toBe(1);
  });

  it('defeats Roland and Daisy with 1 physical trauma each as agenda 2 advances, ending the game without a resolution', () => {
    const { state, events } = execute(
      ctx,
      stateAfter(ctx, started(), { type: 'Advance', deck: 'agenda' }),
      { type: 'Advance', deck: 'agenda' },
    );

    expect(events.filter((event) => event.type === 'InvestigatorDefeated')).toEqual([
      {
        type: 'InvestigatorDefeated',
        investigatorId: roland,
        cause: 'cardEffect',
        trauma: 'physical',
      },
      {
        type: 'InvestigatorDefeated',
        investigatorId: daisy,
        cause: 'cardEffect',
        trauma: 'physical',
      },
    ]);
    expect(state.meta.ended).toBe(true);
  });

  it.each([
    { clues: 'its 2 clues', taken: 0, offered: false },
    { clues: 'no clues, Roland having taken both', taken: 2, offered: true },
  ])(
    'offers Roland agenda 1’s Explore at The Depths Beneath with $clues: $offered',
    ({ taken, offered }) => {
      const table = PlayTable.setUp(ctx, { seed: 1, difficulty: 'standard', investigators });
      table.play(answer(`setupByHand:${fromTheLog}`, 'done'));
      table.nextPhase();
      table.startTurn(roland);
      if (taken > 0) table.investigate(roland, { clues: taken });

      expect(
        table.board.cardActions(roland).some(({ cardId }) => cardId === theLonelyCaverns),
      ).toBe(offered);
    },
  );
});

describe('Heart of the Elders, Part 2 agenda 1 and the Harbinger of Valusia', () => {
  const harbinger = instanceId(`${DOOM_OF_EZTLI_CODES.harbingerOfValusia}#1`);
  /** The game from a log with 8 marks of Yig’s Fury and the Harbinger at 3 damage, alive when `alive`, agenda 1 advanced. */
  function advancedWith(alive: boolean): GameState {
    const state = started(
      logWith({
        [story.harbingerIsStillAlive]: { kind: 'flag', value: alive },
        [story.harbingerDamage]: { kind: 'count', value: 3 },
        [story.yigsFury]: { kind: 'count', value: 8 },
      }),
    );
    return stateAfter(ctx, state, { type: 'Advance', deck: 'agenda' });
  }

  it('spawns the Harbinger with its 3 logged damage at The Depths Beneath, the only location: farthest and the lead’s alike', () => {
    const harbingerNow = advancedWith(true).cards[harbinger];

    expect(harbingerNow?.zone).toEqual(atLocation(theDepthsBeneath));
    expect(harbingerNow?.tokens.damage).toBe(3);
  });

  it('leaves the Harbinger set aside when the log has it crossed out', () => {
    expect(advancedWith(false).cards[harbinger]?.zone).toEqual({ kind: 'setAside' });
  });
});

describe('Heart of the Elders, Part 2 locations found by exploring', () => {
  const vastPassages = instanceId(`${codes.vastPassages}#1`);
  const crystalPillars = instanceId(`${codes.crystalPillars}#1`);
  const hallOfIdolatry = instanceId(`${codes.hallOfIdolatry}#1`);

  /** How many cards left the encounter deck from `before` to `after`: those drawn. */
  const drawnFromEncounterDeck = (before: GameState, after: GameState) =>
    idsIn(before, encounterDeck).length - idsIn(after, encounterDeck).length;

  /** `location` put into play by hand below The Depths Beneath, no one exploring. */
  const putIntoPlay = (location: InstanceId) =>
    placeLocation(location, KNYAN, { column: 0, row: 4 });

  /** Roland moves into Crystal Pillars, which the players put into play. */
  const rolandEntersCrystalPillars: Command[] = [
    putIntoPlay(crystalPillars),
    {
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: crystalPillars,
      ignoreConnections: true,
    },
  ];

  it.each<{ display: string; log?: CampaignLog; difficulty: number }>([
    { display: 'an empty victory display', difficulty: 1 },
    {
      display: 'both Basilisks (2 vengeance each) and a Pit Viper (1) in the victory display',
      log: logWith({
        [story.theJungleWatches]: { kind: 'list', entries: ['Basilisk', 'Pit Viper', 'Basilisk'] },
      }),
      difficulty: 6,
    },
  ])(
    'tests Roland’s willpower against $difficulty as he enters Crystal Pillars with $display',
    ({ log, difficulty }) => {
      const state = stateAfter(ctx, started(log), ...rolandEntersCrystalPillars);

      expect(state.pending[0]?.skillTest).toMatchObject({ skill: 'willpower', difficulty });
    },
  );

  it('deals Roland 1 damage and 1 horror when he fails Crystal Pillars’ test', () => {
    const table = PlayTable.setUp(ctx, { seed: 1, difficulty: 'standard', investigators });
    table.play(answer(`setupByHand:${fromTheLog}`, 'done'));
    for (const command of rolandEntersCrystalPillars) table.play(command);

    table.resolveTest('fail');
    table.takeWounds(roland);

    expect(table.state.investigators[0]?.tokens).toMatchObject({ damage: 1, horror: 1 });
  });

  it.each([
    { marks: 4, drawn: 0 },
    { marks: 5, drawn: 1 },
    { marks: 10, drawn: 2 },
  ])(
    'has Roland draw $drawn encounter cards as he explores Hall of Idolatry from Vast Passages with $marks tally marks under Yig’s Fury',
    ({ marks, drawn }) => {
      const inVastPassages = stateAfter(
        ctx,
        started(logWith({ [story.yigsFury]: { kind: 'count', value: marks } })),
        putIntoPlay(vastPassages),
        {
          type: 'MoveInvestigator',
          investigatorId: roland,
          to: vastPassages,
          ignoreConnections: true,
        },
        { type: 'MoveCard', cardId: hallOfIdolatry, to: exploration, index: 0 },
        explore(roland, explorationDeck),
      );

      const found = stateAfter(
        ctx,
        inVastPassages,
        placeLocation(hallOfIdolatry, KNYAN, { column: 1, row: 4 }),
      );

      expect(drawnFromEncounterDeck(inVastPassages, found)).toBe(drawn);
    },
  );

  it('draws nothing with 10 tally marks under Yig’s Fury as Roland explores Vast Passages while Hall of Idolatry, put into play and revealed by hand, is already on the map', () => {
    const hallOnTheMap = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: { kind: 'count', value: 10 } })),
      placeLocation(hallOfIdolatry, KNYAN, { column: 1, row: 4 }),
      { type: 'RevealLocation', locationId: hallOfIdolatry },
      { type: 'MoveCard', cardId: vastPassages, to: exploration, index: 0 },
      explore(roland, explorationDeck),
    );

    const found = stateAfter(ctx, hallOnTheMap, putIntoPlay(vastPassages));

    expect(drawnFromEncounterDeck(hallOnTheMap, found)).toBe(0);
    expect(found.investigators[0]?.locationId).toBe(vastPassages);
  });
});

describe('Heart of the Elders, Part 2 resolutions', () => {
  /** `state` as ended. */
  const ended = (state: GameState): GameState => ({
    ...state,
    meta: { ...state.meta, ended: true },
  });

  it.each<{ outcome: string; ending: ScenarioOutcome }>([
    {
      outcome: 'Resolution 1',
      ending: { kind: 'resolution', id: HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS.rescuedAlejandro },
    },
    {
      outcome: 'Resolution 2',
      ending: { kind: 'resolution', id: HEART_OF_THE_ELDERS_PART_TWO_RESOLUTIONS.alejandroMissing },
    },
    { outcome: 'no resolution', ending: { kind: 'noResolution' } },
  ])(
    'adds the vengeance of the jungle watches’ two Basilisks and Descent to Yoth to Yig’s Fury, and Descent to Yoth’s victory as experience, for $outcome',
    ({ ending }) => {
      const state = ended(
        stateAfter(
          ctx,
          started(
            logWith({
              [story.theJungleWatches]: { kind: 'list', entries: ['Basilisk', 'Basilisk'] },
            }),
          ),
          { type: 'MoveCard', cardId: descentToYoth, to: { kind: 'victoryDisplay' } },
        ),
      );

      expect(
        resolutionSummary(
          campaign.proposeResolution(ctx, state, heartOfTheEldersPartTwoResolutions, ending),
        ),
      ).toEqual([
        `${story.yigsFury}: 6`,
        'AwardXp 2',
        'AwardXp 2',
        'scenario.heartOfTheEldersPartTwo.resolution.poisoned',
      ]);
    },
  );
});
