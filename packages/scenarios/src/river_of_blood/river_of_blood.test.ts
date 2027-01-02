import { describe, expect, it } from 'vitest';
import {
  optionId,
  campaign,
  cardDbWith,
  cardStats,
  decisionId,
  emptyState,
  execute,
  instanceId,
  investigatorCode,
  investigatorId,
  PlayTable,
  scenario,
  skillTestSuggestion,
  threatAreaOf,
  zoneKey,
  type CardCode,
  type ChaosToken,
  type Difficulty,
  type Command,
  type GameState,
  type ScenarioOutcome,
  type ResolutionId,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  investigatorSeats,
  namesIn,
  runFrom,
  standardInvestigatorCards,
  startScenario,
} from '@arkham/engine/test/utils';
import {
  BLOOD_STORY,
  CHILDREN_OF_BLOOD_CODES,
  RIVER_OF_BLOOD_CODES,
  riverOfBlood,
  riverOfBloodCards,
  riverOfBloodResolutions,
  RIVER_OF_BLOOD_RESOLUTIONS,
  WATERFRONT,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(riverOfBloodCards, standardInvestigatorCards),
  scenario: riverOfBlood,
};

/** A standalone game of River of Blood on `difficulty` with `players` standard investigators. */
function started(difficulty: Difficulty, players: number): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty,
    investigators: investigatorSeats(players),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** The trait each location in play has for its time of day, Dawn or Dusk. */
function timesOfDay(state: GameState): string[] {
  const ids = state.order[zoneKey({ kind: 'location', mapId: WATERFRONT })] ?? [];
  return [
    ...new Set(
      ids.flatMap((id) =>
        cardStats(ctx.cards, state.cards[id]!.code).traits.filter(
          (trait) => trait === 'Dawn' || trait === 'Dusk',
        ),
      ),
    ),
  ];
}

describe('River of Blood’s set-aside The Blood Blight', () => {
  it('leaves the game with the tank, whose threat area holds it as they are defeated, not for the encounter discard', () => {
    const tank = investigatorId('tank');
    const tanksBloodBlight = instanceId(`${CHILDREN_OF_BLOOD_CODES.theBloodBlight}#1`);

    const table = PlayTable.setUp(ctx, { seed: 1, investigators: investigatorSeats(2) });
    table.answerDecision(
      decisionId('setupByHand:scenario.riverOfBlood.setup.beneathTheLairs'),
      'setup by hand done',
    );
    table.play({ type: 'MoveCard', cardId: tanksBloodBlight, to: threatAreaOf(tank) });

    table.play({ type: 'DefeatInvestigator', investigatorId: tank });

    expect(table.state.cards[tanksBloodBlight]?.zone).toEqual({ kind: 'outOfGame' });
    expect(namesIn(ctx.cards, table.state, { kind: 'encounterDiscard' })).toEqual([]);
  });
});

describe('River of Blood setup', () => {
  it.each<{ difficulty: Difficulty; time: string }>([
    { difficulty: 'easy', time: 'Dawn' },
    { difficulty: 'standard', time: 'Dawn' },
    { difficulty: 'hard', time: 'Dusk' },
    { difficulty: 'expert', time: 'Dusk' },
  ])('puts the eight $time locations into play on $difficulty', ({ difficulty, time }) => {
    const state = started(difficulty, 1);

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: WATERFRONT }).sort()).toEqual([
      'Back Alley',
      'Erwin Bridge',
      'Garrison Street',
      'Main Street',
      'River Docks',
      'Unvisited Isle',
      'Water Street',
      'Waterfront Warehouse',
    ]);
    expect(timesOfDay(state)).toEqual([time]);
  });

  it.each<{ difficulty: Difficulty; julia: CardCode; version: string; feeders: string }>([
    {
      difficulty: 'easy',
      julia: RIVER_OF_BLOOD_CODES.juliaSternOnTheRun,
      version: 'On the Run',
      feeders: 'Night Feeder',
    },
    {
      difficulty: 'standard',
      julia: RIVER_OF_BLOOD_CODES.juliaSternStalkingTheStreets,
      version: 'Stalking the Streets',
      feeders: 'Night Feeder',
    },
    {
      difficulty: 'hard',
      julia: RIVER_OF_BLOOD_CODES.juliaSternPreyingUponArkham,
      version: 'Preying Upon Arkham',
      feeders: 'Spawn of Zburamoarte',
    },
    {
      difficulty: 'expert',
      julia: RIVER_OF_BLOOD_CODES.juliaSternPreyingUponArkham,
      version: 'Preying Upon Arkham',
      feeders: 'Spawn of Zburamoarte',
    },
  ])(
    'sets aside Julia Stern ($version) alone and 3 $feeders on $difficulty',
    ({ difficulty, julia, feeders }) => {
      const state = started(difficulty, 1);
      const julias = Object.values(state.cards).filter(
        (card) => cardStats(ctx.cards, card.code).name === 'Julia Stern',
      );

      expect(julias.map((card) => [card.code, card.zone.kind])).toEqual([[julia, 'setAside']]);
      expect(
        namesIn(ctx.cards, state, { kind: 'setAside' }).filter((name) => name === feeders),
      ).toHaveLength(3);
    },
  );

  it.each<{ difficulty: Difficulty; gathered: string; leftOut: string }>([
    { difficulty: 'standard', gathered: 'Feeding Grounds', leftOut: 'Unnatural Strength' },
    { difficulty: 'hard', gathered: 'Unnatural Strength', leftOut: 'Feeding Grounds' },
  ])(
    'shuffles $gathered into the encounter deck on $difficulty, not $leftOut',
    ({ difficulty, gathered, leftOut }) => {
      const deck = namesIn(ctx.cards, started(difficulty, 1), { kind: 'encounterDeck' });

      expect(deck).toContain(gathered);
      expect(deck).toContain('Burning Daylight');
      expect(deck).not.toContain(leftOut);
      expect(deck).not.toContain('Julia Stern');
    },
  );

  it('starts each investigator at Water Street', () => {
    const state = started('standard', 2);

    expect(
      state.investigators.map(
        (inv) => cardStats(ctx.cards, state.cards[inv.locationId!]!.code).name,
      ),
    ).toEqual(['Water Street', 'Water Street']);
  });

  it.each<{ players: number; spawnedAt: string[]; setAside: number; afflicted: number }>([
    { players: 1, spawnedAt: ['Main Street'], setAside: 3, afflicted: 0 },
    { players: 2, spawnedAt: ['Main Street'], setAside: 3, afflicted: 0 },
    { players: 3, spawnedAt: ['Garrison Street', 'Main Street'], setAside: 2, afflicted: 7 },
    { players: 4, spawnedAt: ['Garrison Street', 'Main Street'], setAside: 2, afflicted: 7 },
  ])(
    'with $players investigators spawns Waterfront Civilians at $spawnedAt, sets $setAside aside and shuffles in $afflicted Afflicted cards',
    ({ players, spawnedAt, setAside, afflicted }) => {
      const state = started('standard', players);
      const civilianLocations = Object.values(state.cards).flatMap((card) =>
        cardStats(ctx.cards, card.code).name === 'Waterfront Civilian' &&
        card.zone.kind === 'atLocation'
          ? [cardStats(ctx.cards, state.cards[card.zone.locationId]!.code).name]
          : [],
      );
      const afflictedNames = ['Frenzied Hunger', 'Torturous Transformation', 'Rotting Remains'];

      expect(civilianLocations.sort()).toEqual(spawnedAt);
      expect(
        namesIn(ctx.cards, state, { kind: 'setAside' }).filter(
          (name) => name === 'Waterfront Civilian',
        ),
      ).toHaveLength(setAside);
      expect(
        namesIn(ctx.cards, state, { kind: 'encounterDeck' }).filter((name) =>
          afflictedNames.includes(name),
        ),
      ).toHaveLength(afflicted);
    },
  );

  it('sets the four Blood Blight weaknesses aside, out of the encounter deck', () => {
    const state = started('standard', 1);

    expect(
      namesIn(ctx.cards, state, { kind: 'setAside' }).filter((name) => name === 'The Blood Blight'),
    ).toHaveLength(4);
    expect(namesIn(ctx.cards, state, { kind: 'encounterDeck' })).not.toContain('The Blood Blight');
  });

  it.each<{ difficulty: Difficulty; byHand: string[] }>([
    { difficulty: 'standard', byHand: ['scenario.riverOfBlood.setup.beneathTheLairs'] },
    {
      difficulty: 'hard',
      byHand: [
        'scenario.riverOfBlood.setup.beneathTheLairs',
        'scenario.riverOfBlood.setup.prologueExperience',
      ],
    },
  ])(
    'asks for the Lair cards by hand, and the prologue on $difficulty',
    ({ difficulty, byHand }) => {
      const setup = scenario.compileSetup(ctx, {
        seed: 1,
        difficulty,
        investigators: investigatorSeats(1),
      });

      expect(setup.byHand).toEqual(byHand);
    },
  );
});

describe('River of Blood chaos bag', () => {
  // prettier-ignore
  it.each<{ difficulty: Difficulty; bag: readonly string[] }>([
    { difficulty: 'easy', bag: [
      '+1', '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
    ] },
    { difficulty: 'standard', bag: [
      '+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
    ] },
    { difficulty: 'hard', bag: [
      '0', '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-5',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign', 'blood',
    ] },
    { difficulty: 'expert', bag: [
      '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-5', '-6', '-8',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign', 'blood', 'blood',
    ] },
  ])('fills the $difficulty bag as the campaign guide lists it', ({ difficulty, bag }) => {
    expect(started(difficulty, 1).chaosBag).toEqual(bag);
  });
});

describe('River of Blood reference card', () => {
  /** The change `token` makes to a willpower 3 test of the only investigator at Water Street. */
  function changeBy(state: GameState, token: ChaosToken): number {
    const [investigator] = state.investigators;
    const test = {
      investigatorId: investigator!.id,
      skill: 'willpower',
      difficulty: 3,
      locationId: investigator!.locationId!,
    } as const;
    const suggestion = skillTestSuggestion(ctx, state, test, { tokens: [token] });
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each<{ difficulty: Difficulty; agenda: number; token: ChaosToken; change: number }>([
    { difficulty: 'standard', agenda: 1, token: 'skull', change: -1 },
    { difficulty: 'easy', agenda: 3, token: 'skull', change: -3 },
    { difficulty: 'hard', agenda: 1, token: 'skull', change: -2 },
    { difficulty: 'expert', agenda: 2, token: 'skull', change: -3 },
    { difficulty: 'standard', agenda: 1, token: 'tablet', change: -2 },
    { difficulty: 'hard', agenda: 1, token: 'tablet', change: -3 },
    { difficulty: 'standard', agenda: 1, token: 'elderThing', change: -3 },
    { difficulty: 'hard', agenda: 1, token: 'elderThing', change: -4 },
  ])(
    'makes the $token $change on $difficulty at agenda $agenda',
    ({ difficulty, agenda, token, change }) => {
      const setUp = started(difficulty, 1);
      const setupDone: Command[] = setUp.pending.map(({ id }) => ({
        type: 'ResolveDecision',
        decisionId: id,
        optionId: optionId('done'),
      }));
      const advances: Command[] = Array.from({ length: agenda - 1 }, () => ({
        type: 'Advance',
        deck: 'agenda',
      }));
      const { state } = runFrom(ctx, setUp, [...setupDone, ...advances]);

      expect(changeBy(state, token)).toBe(change);
    },
  );
});

describe('River of Blood resolutions', () => {
  const tank = investigatorCode('tank');
  const yes = { kind: 'flag', value: true } as const;
  /** Resolution 4, which every resolution ends with: Detective Reynolds, then two steps by hand. */
  const reynoldsJoins = [
    {
      kind: 'choice',
      options: [{ type: 'EarnCard', code: tank, card: RIVER_OF_BLOOD_CODES.detectiveReynolds }],
    },
    { kind: 'byHand', textKey: 'scenario.riverOfBlood.resolution.fangOfZburamoarte' },
    { kind: 'byHand', textKey: 'scenario.riverOfBlood.resolution.sealedBlood' },
  ];
  /** A standalone game with the tank alone and nothing in the victory display, set up. */
  const setUp = () =>
    runFrom(ctx, startScenario(ctx), [
      answer('setupByHand:scenario.riverOfBlood.setup.beneathTheLairs', 'done'),
    ]).state;
  /** That game ended in `resolution`. */
  const endedIn = (resolution: ResolutionId) =>
    runFrom(ctx, setUp(), [{ type: 'EndScenario', resolution }]).state;
  const propose = (game: GameState, outcome?: ScenarioOutcome) =>
    campaign.proposeResolution(ctx, game, riverOfBloodResolutions, outcome);

  it('R1 records that Julia Stern was spared and leaves spending experience on blood to the players', () => {
    expect(propose(endedIn(RIVER_OF_BLOOD_RESOLUTIONS.sparedJulia))).toEqual([
      {
        kind: 'command',
        command: { type: 'RecordStory', key: BLOOD_STORY.sparedJuliaStern, value: yes },
      },
      { kind: 'byHand', textKey: 'scenario.riverOfBlood.resolution.spendToRemoveBlood' },
      ...reynoldsJoins,
    ]);
  });

  it('R2 records that Julia Stern was killed and takes a blood token out of the bag', () => {
    expect(propose(endedIn(RIVER_OF_BLOOD_RESOLUTIONS.killedJulia))).toEqual([
      {
        kind: 'command',
        command: { type: 'RecordStory', key: BLOOD_STORY.killedJuliaStern, value: yes },
      },
      { kind: 'command', command: { type: 'RemoveChaosToken', token: 'blood' } },
      ...reynoldsJoins,
    ]);
  });

  it('R3 records that Julia Stern got away and gives 2 bonus experience', () => {
    expect(propose(endedIn(RIVER_OF_BLOOD_RESOLUTIONS.juliaGotAway))).toEqual([
      {
        kind: 'command',
        command: { type: 'RecordStory', key: BLOOD_STORY.failedToStopJuliaStern, value: yes },
      },
      {
        kind: 'command',
        command: {
          type: 'AwardXp',
          code: tank,
          amount: 2,
          from: { printed: 2, victory: [], perCard: 0 },
        },
      },
      ...reynoldsJoins,
    ]);
  });

  it('without a resolution adds a blood token, The Blood Blight and 3 bonus experience', () => {
    // The players end the scenario by hand and pick "no resolution" (each of them defeated), so
    // the resolution the game itself reached doesn't count.
    const endedWithoutResolution = endedIn(RIVER_OF_BLOOD_RESOLUTIONS.juliaGotAway);

    expect(propose(endedWithoutResolution, { kind: 'noResolution' })).toEqual([
      {
        kind: 'command',
        command: { type: 'RecordStory', key: BLOOD_STORY.failedToStopJuliaStern, value: yes },
      },
      { kind: 'command', command: { type: 'AddChaosToken', token: 'blood' } },
      {
        kind: 'command',
        command: { type: 'EarnCard', code: tank, card: CHILDREN_OF_BLOOD_CODES.theBloodBlight },
      },
      {
        kind: 'command',
        command: {
          type: 'AwardXp',
          code: tank,
          amount: 3,
          from: { printed: 3, victory: [], perCard: 0 },
        },
      },
      ...reynoldsJoins,
    ]);
  });

  it('ends the game in R3 as The Final Night, the last agenda, advances', () => {
    const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };

    const state = runFrom(ctx, setUp(), [
      advanceAgenda,
      advanceAgenda,
      advanceAgenda,
      advanceAgenda,
    ]).state;

    expect(state.meta.ended).toBe(true);
    expect(state.meta.resolution).toBe(RIVER_OF_BLOOD_RESOLUTIONS.juliaGotAway);
  });
});
