import { describe, expect, it } from 'vitest';
import {
  attachedTo,
  campaign,
  cardDbWith,
  emptyState,
  execute,
  gainClues,
  requireInvestigator,
  instanceId,
  investigatorId,
  neighbours,
  newGame,
  placeDoomOnAgenda,
  placeTokens,
  removeTokens,
  scenario,
  PlayTable,
  skillTestSuggestion,
  boardView,
  currentCard,
  type CampaignLog,
  type CardCode,
  type Difficulty,
  type GameState,
  type InstanceId,
  type ResolutionId,
  type ScenarioContext,
  type SkillTestResult,
} from '@arkham/engine';
import {
  answer,
  campaignMember,
  cardIn,
  codesIn,
  investigators,
  investigatorSeats,
  makeCampaignLog,
  namesIn,
  onlyCopyOf,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  CLUTCHES_OF_CHAOS_MAP,
  CIRCLE_STORY,
  CLUTCHES_OF_CHAOS_CODES,
  CLUTCHES_OF_CHAOS_RESOLUTIONS,
  clutchesOfChaosCards,
  clutchesOfChaosResolutions,
  CLUTCHES_OF_CHAOS_SETS,
  inTheClutchesOfChaos,
  PRIMORDIAL_GATEWAY_DECISION,
  theCircleUndone,
  unionAndDisillusion,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(clutchesOfChaosCards, standardInvestigatorCards),
  scenario: inTheClutchesOfChaos,
};
const codes = CLUTCHES_OF_CHAOS_CODES;

/** "Anette Mason is possessed by evil." in the log: her version of the scenario. */
const anettePossessed: CampaignLog['story'] = {
  [CIRCLE_STORY.anetteMasonIsPossessedByEvil]: { kind: 'flag', value: true },
};

/**
 * A game of In the Clutches of Chaos with `players` investigators, set up with `seed`: in a
 * campaign whose log holds `story`, or standalone when it is `undefined`.
 */
function started({
  story,
  players,
  seed,
}: {
  story: CampaignLog['story'] | undefined;
  players: number;
  seed: number;
}): GameState {
  const seats = investigatorSeats(players);
  const setup =
    story === undefined
      ? scenario.compileSetup(ctx, { seed, difficulty: 'standard', investigators: seats })
      : scenario.compileSetup(ctx, {
          seed,
          investigators: seats,
          campaign: makeCampaignLog({
            investigators: investigators(players).map(({ code, name, health, sanity }) =>
              campaignMember(code, name, health, sanity),
            ),
            story,
            scenarioIds: [inTheClutchesOfChaos.id],
            position: 0,
          }),
        });
  return execute(ctx, emptyState(), setup).state;
}

/** The breaches on each location in play, by its name, leaving out those with none. */
function breachesByLocation(state: GameState): Record<string, number> {
  return Object.fromEntries(
    Object.values(state.cards)
      .filter((card) => card.zone.kind === 'location' && (card.tokens.breach ?? 0) > 0)
      .map((card) => [ctx.cards.get(card.code)!.name, card.tokens.breach!]),
  );
}

/** The total of `breachesByLocation`. */
function totalBreaches(state: GameState): number {
  return Object.values(breachesByLocation(state)).reduce((sum, count) => sum + count, 0);
}

describe('In the Clutches of Chaos setup', () => {
  it('puts the eight Arkham neighbourhoods into play, with each investigator in Southside', () => {
    const state = started({ story: undefined, players: 2, seed: 1 });

    expect(
      namesIn(ctx.cards, state, { kind: 'location', mapId: CLUTCHES_OF_CHAOS_MAP }).sort(),
    ).toEqual([
      'French Hill',
      "Hangman's Hill",
      'Merchant District',
      'Rivertown',
      'Silver Twilight Lodge',
      'South Church',
      'Southside',
      'Uptown',
    ]);
    const southside = state.investigators[0]!.locationId!;
    expect(ctx.cards.get(state.cards[southside]!.code)!.name).toBe('Southside');
    expect(state.investigators.map((investigator) => investigator.locationId)).toEqual([
      southside,
      southside,
    ]);
  });

  it.each<{
    side: string;
    story: CampaignLog['story'] | undefined;
    act: CardCode;
    hangmansHill: CardCode;
    lodge: CardCode;
    boss: CardCode;
  }>([
    {
      side: 'Carl Sanford, standalone',
      story: undefined,
      act: codes.darkKnowledgeTwo,
      hangmansHill: codes.hangmansHillShrouded,
      lodge: codes.silverTwilightLodgeWhereItAllEnds,
      boss: codes.carlSanford,
    },
    {
      side: 'Anette Mason, possessed by evil',
      story: anettePossessed,
      act: codes.darkKnowledgeOne,
      hangmansHill: codes.hangmansHillWhereItAllEnds,
      lodge: codes.silverTwilightLodgeShrouded,
      boss: codes.anetteMason,
    },
  ])(
    "plays $side's version: its act, Hangman's Hill and Silver Twilight Lodge, and its boss and the Piper set aside",
    ({ story, act, hangmansHill, lodge, boss }) => {
      const state = started({ story, players: 2, seed: 1 });

      const inPlay = codesIn(state, { kind: 'location', mapId: CLUTCHES_OF_CHAOS_MAP });
      expect(state.cards[state.act.current!]!.code).toBe(act);
      expect(inPlay).toEqual(expect.arrayContaining([hangmansHill, lodge]));
      expect(codesIn(state, { kind: 'setAside' }).sort()).toEqual(
        [boss, codes.piperOfAzathoth].sort(),
      );
    },
  );

  it.each<{ side: string; story: CampaignLog['story'] | undefined; has: string; hasNot: string }>([
    { side: 'Carl Sanford', story: undefined, has: 'Lodge Enforcer', hasNot: 'Witness of Chaos' },
    {
      side: 'Anette Mason',
      story: anettePossessed,
      has: 'Witness of Chaos',
      hasNot: 'Lodge Enforcer',
    },
  ])("builds $side's encounter deck with $has and without $hasNot", ({ story, has, hasNot }) => {
    const deck = namesIn(ctx.cards, started({ story, players: 2, seed: 1 }), {
      kind: 'encounterDeck',
    });

    expect(deck).toContain(has);
    expect(deck).not.toContain(hasNot);
    expect(deck).toContain('Chaos Manifest');
    expect(deck).not.toContain('Piper of Azathoth');
  });

  it.each<{ players: number; breaches: number; most: number }>([
    { players: 1, breaches: 2, most: 1 },
    { players: 2, breaches: 4, most: 2 },
    { players: 3, breaches: 6, most: 3 },
    { players: 4, breaches: 9, most: 3 },
  ])(
    'places $breaches breaches on random locations with $players investigators, at most $most on one',
    ({ players, breaches, most }) => {
      const state = started({ story: undefined, players, seed: 1 });

      expect(totalBreaches(state)).toBe(breaches);
      expect(Math.max(...Object.values(breachesByLocation(state)))).toBeLessThanOrEqual(most);
    },
  );

  it("takes only The Midnight Masks' 2 False Leads and 3 Hunting Shadows into Carl Sanford's encounter deck", () => {
    const deck = namesIn(ctx.cards, started({ story: undefined, players: 2, seed: 1 }), {
      kind: 'encounterDeck',
    });
    const midnightMasks = new Set(
      ctx.cards.encounterSet(CLUTCHES_OF_CHAOS_SETS.theMidnightMasks).map((card) => card.name),
    );

    expect(deck.filter((name) => midnightMasks.has(name)).sort()).toEqual([
      'False Lead',
      'False Lead',
      'Hunting Shadow',
      'Hunting Shadow',
      'Hunting Shadow',
    ]);
  });

  it.each<{ from: string; to: string[] }>([
    {
      from: 'Southside',
      to: ['French Hill', 'Merchant District', 'Rivertown', 'South Church', 'Uptown'],
    },
    { from: 'Uptown', to: ["Hangman's Hill", 'Merchant District', 'Southside'] },
    { from: 'French Hill', to: ['Rivertown', 'Silver Twilight Lodge', 'Southside'] },
    { from: "Hangman's Hill", to: ['Uptown'] },
    { from: 'Silver Twilight Lodge', to: ['French Hill'] },
  ])('connects $from to $to', ({ from, to }) => {
    const state = started({ story: undefined, players: 2, seed: 1 });
    const name = (id: InstanceId) => ctx.cards.get(state.cards[id]!.code)!.name;
    const location = Object.keys(state.cards)
      .map((id) => instanceId(id))
      .find((id) => state.cards[id]!.zone.kind === 'location' && name(id) === from)!;

    expect(neighbours(ctx, state, location).map(name).sort()).toEqual(to);
  });

  it('picks one of the two versions of each neighbourhood with the seed', () => {
    const versionsInPlay = (seed: number) =>
      codesIn(started({ story: undefined, players: 2, seed }), {
        kind: 'location',
        mapId: CLUTCHES_OF_CHAOS_MAP,
      })
        .sort()
        .join();

    expect(new Set([1, 2, 3, 4, 5].map(versionsInPlay)).size).toBeGreaterThan(1);
  });
});

describe('In the Clutches of Chaos agenda and acts', () => {
  it('places 1 breach on 3 different random locations instead of doom on the agenda with 2 investigators', () => {
    const state = started({ story: undefined, players: 2, seed: 1 });

    const after = runFrom(ctx, state, [placeDoomOnAgenda(1)]).state;

    expect(after.cards[after.agenda.current!]!.tokens.doom).toBeUndefined();
    expect(totalBreaches(after) - totalBreaches(state)).toBe(3);
  });

  it.each<{ side: string; story: CampaignLog['story'] | undefined; ending: ResolutionId }>([
    {
      side: 'Carl Sanford',
      story: undefined,
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDoomDrawsCloser,
    },
    {
      side: 'Anette Mason',
      story: anettePossessed,
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDoomDrawsCloser,
    },
  ])("ends with $ending when the agenda advances in $side's version", ({ story, ending }) => {
    const after = runFrom(ctx, started({ story, players: 2, seed: 1 }), [
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect([after.meta.ended, after.meta.resolution]).toEqual([true, ending]);
  });

  it.each<{
    side: string;
    story: CampaignLog['story'] | undefined;
    boss: CardCode;
    spawnsAt: CardCode;
    nextAct: CardCode;
  }>([
    {
      side: 'Carl Sanford',
      story: undefined,
      boss: codes.carlSanford,
      spawnsAt: codes.silverTwilightLodgeWhereItAllEnds,
      nextAct: codes.newWorldOrder,
    },
    {
      side: 'Anette Mason',
      story: anettePossessed,
      boss: codes.anetteMason,
      spawnsAt: codes.hangmansHillWhereItAllEnds,
      nextAct: codes.beyondTheGrave,
    },
  ])(
    'spawns $side at her or his location as act 1 advances and moves its 4 breaches to act 2',
    ({ story, boss, spawnsAt, nextAct }) => {
      const state = started({ story, players: 2, seed: 1 });
      const actOne = state.act.current!;

      const after = runFrom(ctx, state, [
        placeTokens(actOne, 'breach', 4),
        { type: 'Advance', deck: 'act' },
      ]).state;

      const bossCard = after.cards[onlyCopyOf(after, boss)]!;
      expect(bossCard.zone).toEqual({
        kind: 'atLocation',
        locationId: onlyCopyOf(after, spawnsAt),
      });
      expect(after.cards[after.act.current!]!.code).toBe(nextAct);
      expect(after.cards[after.act.current!]!.tokens).toEqual({ breach: 4 });
    },
  );
});

describe('In the Clutches of Chaos act 1 objective', () => {
  it.each<{ gained: number; actOne: boolean; clues: { tank: number; seeker: number } }>([
    { gained: 1, actOne: true, clues: { tank: 4, seeker: 1 } },
    { gained: 2, actOne: false, clues: { tank: 0, seeker: 0 } },
  ])(
    'leaves act 1 current: $actOne as the seeker gains $gained clues beside the tank’s 4, the 6 they need spent at once',
    ({ gained, actOne, clues }) => {
      const state = started({ story: undefined, players: 2, seed: 1 });
      const firstAct = state.act.current!;

      const after = runFrom(ctx, state, [
        gainClues(4, investigatorId('tank')),
        gainClues(gained, investigatorId('seeker')),
      ]).state;

      expect([
        after.act.current === firstAct,
        {
          tank: requireInvestigator(after, investigatorId('tank')).tokens.clue ?? 0,
          seeker: requireInvestigator(after, investigatorId('seeker')).tokens.clue ?? 0,
        },
      ]).toEqual([actOne, clues]);
    },
  );
});

describe('In the Clutches of Chaos act 2', () => {
  it.each<{
    side: string;
    story: CampaignLog['story'] | undefined;
    boss: CardCode;
    ending: ResolutionId;
  }>([
    {
      side: 'Carl Sanford',
      story: undefined,
      boss: codes.carlSanford,
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDefeated,
    },
    {
      side: 'Anette Mason',
      story: anettePossessed,
      boss: codes.anetteMason,
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDefeated,
    },
  ])('ends with $ending when $side is defeated on act 2', ({ story, boss, ending }) => {
    const advanced = runFrom(ctx, started({ story, players: 2, seed: 1 }), [
      { type: 'Advance', deck: 'act' },
    ]).state;

    const after = runFrom(ctx, advanced, [
      { type: 'DefeatEnemy', enemyId: onlyCopyOf(advanced, boss) },
    ]).state;

    expect([after.meta.ended, after.meta.resolution]).toEqual([true, ending]);
  });
});

describe('In the Clutches of Chaos resolutions', () => {
  /** What `ending` asks or proposes with `answers` given. */
  function proposalOf(ending: ResolutionId, answers: readonly number[]) {
    const ended = runFrom(ctx, started({ story: undefined, players: 2, seed: 1 }), [
      { type: 'EndScenario', resolution: ending },
    ]).state;
    return campaign.askResolution(
      ctx,
      ended,
      clutchesOfChaosResolutions,
      { kind: 'resolution', id: ending },
      answers,
    );
  }

  /** The story keys a proposal records. */
  function recordedBy(proposal: ReturnType<typeof proposalOf>): string[] {
    return proposal?.kind === 'changes'
      ? proposal.changes.flatMap((change) =>
          change.kind === 'command' && change.command.type === 'RecordStory'
            ? [change.command.key]
            : [],
        )
      : [];
  }

  it('asks the investigators what to tell Anette Mason after Resolution 1', () => {
    const proposal = proposalOf(CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDefeated, []);

    expect(proposal).toEqual({
      kind: 'question',
      question: {
        questionKey: 'scenario.inTheClutchesOfChaos.resolution.anettesFate.question',
        options: ['alone', 'askForHelp', 'underArrest', 'learnSpells'].map(
          (answer) => `scenario.inTheClutchesOfChaos.resolution.anettesFate.${answer}`,
        ),
      },
    });
  });

  it.each<{ ending: ResolutionId; answers: number[]; records: string }>([
    {
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDefeated,
      answers: [3],
      records: CIRCLE_STORY.anetteTaughtYouTheSpellsOfOld,
    },
    {
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDefeated,
      answers: [3],
      records: CIRCLE_STORY.assumedControlOfTheSilverTwilightLodge,
    },
    {
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDefeated,
      answers: [0],
      records: CIRCLE_STORY.continuedAlone,
    },
    {
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDoomDrawsCloser,
      answers: [],
      records: CIRCLE_STORY.doomDrawsEverCloser,
    },
    {
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDoomDrawsCloser,
      answers: [],
      records: CIRCLE_STORY.doomDrawsEverCloser,
    },
  ])('records $records after $ending', ({ ending, answers, records }) => {
    const proposal = proposalOf(ending, answers);

    expect(recordedBy(proposal)).toEqual([records]);
  });

  it.each<{ ending: ResolutionId; answers: number[] }>([
    { ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDefeated, answers: [0] },
    { ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDefeated, answers: [0] },
    { ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDoomDrawsCloser, answers: [] },
    { ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDoomDrawsCloser, answers: [] },
  ])('leaves the deck upgrade after $ending to Twist of Fate', ({ ending, answers }) => {
    const proposal = proposalOf(ending, answers);

    expect(
      proposal?.kind === 'changes' && proposal.changes.filter((change) => change.kind === 'byHand'),
    ).toEqual([]);
  });

  it('records "Doom draws ever closer." when no resolution was reached', () => {
    // The game ends with any resolution; the outcome passed in picks the steps.
    const ended = runFrom(ctx, started({ story: undefined, players: 2, seed: 1 }), [
      {
        type: 'EndScenario',
        resolution: CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDoomDrawsCloser,
      },
    ]).state;

    const proposal = campaign.askResolution(
      ctx,
      ended,
      clutchesOfChaosResolutions,
      { kind: 'noResolution' },
      [],
    );

    expect(recordedBy(proposal)).toEqual([CIRCLE_STORY.doomDrawsEverCloser]);
  });
});

describe('Primordial Gateway', () => {
  const alice = investigatorId('alice');
  const southside = instanceId('southside');
  const gateway = instanceId('gateway');

  const skillTests = [
    { skill: 'intellect', outcome: 'pass', zone: { kind: 'encounterDiscard' } },
    { skill: 'willpower', outcome: 'fail', zone: attachedTo(southside) },
  ] as const;

  it.each([...skillTests])(
    'tests $skill (4) for alice at the gateway in Southside and is $zone.kind after a $outcome',
    ({ skill, outcome, zone }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(southside, cardIn(ctx.cards, codes.southside), { revealed: true })
          .withInvestigator(alice, { locationId: southside })
          .withCard(gateway, cardIn(ctx.cards, codes.primordialGateway), attachedTo(southside))
          .withTurnOf(alice),
      );
      table.useCardAction(alice, gateway);
      table.play(answer(PRIMORDIAL_GATEWAY_DECISION, skill));
      expect(table.state.pending).toMatchObject([{ skillTest: { skill, difficulty: 4 } }]);

      table.resolveTest(outcome);

      expect(table.state.cards[gateway]?.zone).toEqual(zone);
    },
  );
});

describe('In the Clutches of Chaos reference card', () => {
  it.each<{ side: 'easyStandard' | 'hardExpert'; tablet: number; elderThing: number }>([
    { side: 'easyStandard', tablet: -2, elderThing: -3 },
    { side: 'hardExpert', tablet: -3, elderThing: -4 },
  ])(
    'reads the tablet $tablet and the elder thing $elderThing on $side, the cultist revealing another token',
    ({ side, tablet, elderThing }) => {
      const tokens = inTheClutchesOfChaos.reference?.[side];

      expect([
        tokens?.tablet?.modifier,
        tokens?.elderThing?.modifier,
        tokens?.cultist?.revealsAnother !== undefined,
      ]).toEqual([tablet, elderThing, true]);
    },
  );
});

describe('In the Clutches of Chaos chaos tokens in play', () => {
  /**
   * The tank alone in Southside, set up standalone on `difficulty` (seed 1), with exactly
   * `breaches` breaches and `doom` doom on Southside, whatever the setup's random breaches were.
   */
  function tankInSouthside({
    difficulty,
    breaches,
    doom,
  }: {
    difficulty: Difficulty;
    breaches: number;
    doom: number;
  }): { table: PlayTable; southside: InstanceId } {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      difficulty,
      investigators: investigatorSeats(1),
    });
    const southside = table.state.investigators[0]!.locationId!;
    // A move of no tokens is refused, and the setup may have left Southside without breaches.
    const setAside = table.state.cards[southside]?.tokens.breach ?? 0;
    if (setAside > 0) table.play(removeTokens(southside, 'breach', setAside));
    if (breaches > 0) table.play(placeTokens(southside, 'breach', breaches));
    if (doom > 0) table.play(placeTokens(southside, 'doom', doom));
    return { table, southside };
  }

  it.each<{ difficulty: Difficulty; value: number }>([
    { difficulty: 'standard', value: -3 },
    { difficulty: 'hard', value: -4 },
  ])(
    'makes the skull $value on $difficulty with 1 doom and 2 breaches on Southside',
    ({ difficulty, value }) => {
      const { table, southside } = tankInSouthside({ difficulty, breaches: 2, doom: 1 });
      const test = {
        investigatorId: investigatorId('tank'),
        skill: 'intellect',
        difficulty: 2,
        locationId: southside,
      } as const;

      const suggestion = skillTestSuggestion(ctx, table.state, test, { tokens: ['skull'] });

      expect(suggestion.trace.find(({ source }) => source.kind === 'chaosToken')?.change).toBe(
        value,
      );
    },
  );

  it.each<{ breaches: number; value: number }>([
    { breaches: 1, value: -3 },
    { breaches: 3, value: -4 },
  ])(
    'makes the cultist 0 and the skull $value with 1 doom and $breaches breaches on Southside, counting any breach the cultist places',
    ({ breaches, value }) => {
      const { table, southside } = tankInSouthside({ difficulty: 'standard', breaches, doom: 1 });
      const investigation = { skill: 'intellect', difficulty: 2, action: 'investigate' } as const;

      const suggestion = boardView(ctx, table.state).skillTest(
        investigatorId('tank'),
        investigation,
        { tokens: ['cultist', 'skull'] },
        southside,
      );

      expect(
        suggestion.trace
          .filter(({ source }) => source.kind === 'chaosToken')
          .map(({ change }) => change),
      ).toEqual([0, value]);
    },
  );

  it.each<{ before: number; after: number }>([
    { before: 1, after: 2 },
    { before: 2, after: 3 },
    { before: 3, after: 3 },
  ])(
    'leaves $after breaches on Southside as the cultist comes out of an investigation there with $before',
    ({ before, after }) => {
      const { table, southside } = tankInSouthside({
        difficulty: 'standard',
        breaches: before,
        doom: 0,
      });

      table.investigate(investigatorId('tank'), { result: 'open' });
      table.resolveTest('pass', { revealed: ['cultist', '0'] });

      expect(table.state.cards[southside]?.tokens.breach).toBe(after);
    },
  );

  it.each<{ answer: string; result: SkillTestResult; left: number }>([
    { answer: 'fails by 1', result: { failedBy: 1 }, left: 2 },
    { answer: 'fails by 3', result: { failedBy: 3 }, left: 0 },
    { answer: 'fails by 5, more than the act holds', result: { failedBy: 5 }, left: 0 },
    { answer: 'passes', result: 'pass', left: 3 },
  ])(
    'leaves $left of the 3 breaches on act 1 as the tablet comes out of an investigation that $answer',
    ({ result, left }) => {
      const { table } = tankInSouthside({ difficulty: 'standard', breaches: 0, doom: 0 });
      const act = table.state.act.current!;
      table.play(placeTokens(act, 'breach', 3));

      table.investigate(investigatorId('tank'), { result: 'open' });
      table.resolveTest(result, { revealed: ['tablet'] });

      expect(table.state.cards[act]?.tokens.breach ?? 0).toBe(left);
    },
  );

  it('takes the breaches off act 1 in one removal of 3 as the tablet comes out of an investigation that fails by 3', () => {
    const { table } = tankInSouthside({ difficulty: 'standard', breaches: 0, doom: 0 });
    const act = table.state.act.current!;
    table.play(placeTokens(act, 'breach', 3));
    const before = table.events.length;

    table.investigate(investigatorId('tank'), { result: 'open' });
    table.resolveTest({ failedBy: 3 }, { revealed: ['tablet'] });

    expect(
      table.events
        .slice(before)
        .filter((event) => event.type === 'TokensChanged' && event.token === 'breach'),
    ).toEqual([expect.objectContaining({ delta: -3 })]);
  });

  it.each<{ result: 'pass' | 'fail'; placed: number }>([
    { result: 'fail', placed: 1 },
    { result: 'pass', placed: 0 },
  ])(
    'places $placed breach on a random location as the elder thing comes out of an investigation that is a $result',
    ({ result, placed }) => {
      const { table } = tankInSouthside({ difficulty: 'standard', breaches: 0, doom: 0 });
      const breachesBefore = totalBreaches(table.state);

      table.investigate(investigatorId('tank'), { result: 'open' });
      table.resolveTest(result, { revealed: ['elderThing'] });

      expect(totalBreaches(table.state) - breachesBefore).toBe(placed);
    },
  );
});

describe('In the Clutches of Chaos neighbourhoods that move their breaches to the act, tank there with 2 breaches', () => {
  const tank = investigatorId('tank');

  /**
   * Round 1's investigation phase of a standalone game or Anette's version (whichever, with the
   * first seed from 1 that does, puts the location `code` on the map), tank alone moved there by
   * hand with exactly 2 breaches on it, tank's turn begun.
   */
  function tankAt(code: CardCode): { table: PlayTable; location: InstanceId } {
    for (const story of [undefined, anettePossessed])
      for (let seed = 1; seed <= 20; seed++) {
        const table = PlayTable.setUp(ctx, {
          seed,
          investigators: investigatorSeats(1),
          ...(story === undefined
            ? { difficulty: 'standard' }
            : {
                campaign: makeCampaignLog({
                  investigators: investigators(1).map(({ code, name, health, sanity }) =>
                    campaignMember(code, name, health, sanity),
                  ),
                  story,
                  scenarioIds: [inTheClutchesOfChaos.id],
                  position: 0,
                }),
              }),
        });
        const location = Object.values(table.state.cards).find(
          (card) => card.code === code && card.zone.kind === 'location',
        )?.id;
        if (location === undefined) continue;
        const breaches = table.state.cards[location]?.tokens.breach ?? 0;
        if (breaches > 0) table.play(removeTokens(location, 'breach', breaches));
        table.play(placeTokens(location, 'breach', 2));
        table.play({
          type: 'MoveInvestigator',
          investigatorId: tank,
          to: location,
          ignoreConnections: true,
        });
        table.nextPhase();
        table.startTurn(tank);
        return { table, location };
      }
    throw new Error(`no seed puts ${code} into play`);
  }

  /** The breaches on `location` and on the current act. */
  function breaches(table: PlayTable, location: InstanceId) {
    return {
      location: table.state.cards[location]?.tokens.breach ?? 0,
      act: currentCard(table.state, 'act')?.tokens.breach ?? 0,
    };
  }

  it.each<{ code: CardCode; name: string; succeededBy: number; moved: number }>([
    { code: codes.frenchHillTwo, name: 'French Hill', succeededBy: 1, moved: 1 },
    { code: codes.rivertownTwo, name: 'Rivertown', succeededBy: 2, moved: 2 },
    { code: codes.uptownTwo, name: 'Uptown', succeededBy: 3, moved: 2 },
  ])(
    'moves $moved breach from the second $name to the act when tank succeeds by $succeededBy',
    ({ code, succeededBy, moved }) => {
      const { table, location } = tankAt(code);
      table.useCardAction(tank, location);
      table.resolveTest({ succeededBy });

      expect(breaches(table, location)).toEqual({ location: 2 - moved, act: moved });
    },
  );

  it('moves 1 breach from the second Merchant District to the act for 2 of tank’s 5 resources, as a fast ability that leaves tank 3 actions', () => {
    const { table, location } = tankAt(codes.merchantDistrictTwo);
    table.useCardAction(tank, location);

    expect(table.board.investigator(tank).resources).toBe(3);
    expect(requireInvestigator(table.state, tank)).toMatchObject({ actionsRemaining: 3 });
    expect(breaches(table, location)).toEqual({ location: 1, act: 1 });
  });

  it.each<{ code: CardCode; name: string; wound: 'damage' | 'horror' }>([
    { code: codes.silverTwilightLodgeShrouded, name: 'Silver Twilight Lodge', wound: 'horror' },
    { code: codes.hangmansHillShrouded, name: 'Hangman’s Hill', wound: 'damage' },
  ])(
    'moves 1 breach from the Shrouded $name to the act for 1 $wound on tank, as a fast ability that leaves tank 3 actions',
    ({ code, wound }) => {
      const { table, location } = tankAt(code);
      table.useCardAction(tank, location);
      table.takeWounds(tank);

      expect(table.board.investigator(tank)[wound]).toBe(1);
      expect(requireInvestigator(table.state, tank)).toMatchObject({ actionsRemaining: 3 });
      expect(breaches(table, location)).toEqual({ location: 1, act: 1 });
    },
  );

  it('offers the Shrouded Silver Twilight Lodge’s fast ability only while a breach is there', () => {
    const { table, location } = tankAt(codes.silverTwilightLodgeShrouded);
    table.play(removeTokens(location, 'breach', 2));

    expect(() => table.useCardAction(tank, location)).toThrow();
  });
});

describe('In the Clutches of Chaos in The Circle Undone', () => {
  it('follows Union and Disillusion', () => {
    const at = theCircleUndone.scenarios.indexOf(inTheClutchesOfChaos.id);

    expect(theCircleUndone.scenarios[at - 1]).toBe(unionAndDisillusion.id);
  });
});
