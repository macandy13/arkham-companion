import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  emptyState,
  execute,
  placeDoomOnAgenda,
  placeTokens,
  scenario,
  type CampaignLog,
  type CardCode,
  type GameState,
  type ResolutionId,
  type ScenarioContext,
} from '@arkham/engine';
import {
  campaignMember,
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
  ARKHAM_MAP,
  CIRCLE_STORY,
  CLUTCHES_OF_CHAOS_CODES,
  CLUTCHES_OF_CHAOS_RESOLUTIONS,
  clutchesOfChaosCards,
  clutchesOfChaosResolutions,
  inTheClutchesOfChaos,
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
 * A game of In the Clutches of Chaos with `players` investigators (2 unless given), set up with
 * `seed` (1 unless given): in a campaign whose log holds `story`, or standalone without one.
 */
function started({
  story,
  players = 2,
  seed = 1,
}: { story?: CampaignLog['story']; players?: number; seed?: number } = {}): GameState {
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
    const state = started();

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: ARKHAM_MAP }).sort()).toEqual([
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
      const state = started({ story });

      const inPlay = codesIn(state, { kind: 'location', mapId: ARKHAM_MAP });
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
    const deck = namesIn(ctx.cards, started({ story }), { kind: 'encounterDeck' });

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
      const state = started({ players });

      expect(totalBreaches(state)).toBe(breaches);
      expect(Math.max(...Object.values(breachesByLocation(state)))).toBeLessThanOrEqual(most);
    },
  );

  it('picks one of the two versions of each neighbourhood with the seed', () => {
    const versionsInPlay = (seed: number) =>
      codesIn(started({ seed }), { kind: 'location', mapId: ARKHAM_MAP }).sort().join();

    expect(new Set([1, 2, 3, 4, 5].map(versionsInPlay)).size).toBeGreaterThan(1);
  });
});

describe('In the Clutches of Chaos agenda and acts', () => {
  it('places 1 breach on 3 different random locations instead of doom on the agenda with 2 investigators', () => {
    const state = started();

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
    const after = runFrom(ctx, started({ story }), [{ type: 'Advance', deck: 'agenda' }]).state;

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
      const state = started({ story });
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

describe('In the Clutches of Chaos resolutions', () => {
  /** What `ending` asks or proposes with `answers` given. */
  function proposalOf(ending: ResolutionId, answers: readonly number[]) {
    const ended = runFrom(ctx, started(), [{ type: 'EndScenario', resolution: ending }]).state;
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

  it.each<{ ending: ResolutionId; answer: number; records: string }>([
    {
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDefeated,
      answer: 3,
      records: CIRCLE_STORY.anetteTaughtYouTheSpellsOfOld,
    },
    {
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDefeated,
      answer: 3,
      records: CIRCLE_STORY.assumedControlOfTheSilverTwilightLodge,
    },
    {
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDefeated,
      answer: 0,
      records: CIRCLE_STORY.continuedAlone,
    },
    {
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDoomDrawsCloser,
      answer: -1,
      records: CIRCLE_STORY.doomDrawsEverCloser,
    },
    {
      ending: CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDoomDrawsCloser,
      answer: -1,
      records: CIRCLE_STORY.doomDrawsEverCloser,
    },
  ])('records $records after $ending', ({ ending, answer, records }) => {
    const proposal = proposalOf(ending, answer < 0 ? [] : [answer]);

    expect(recordedBy(proposal)).toEqual([records]);
  });
});
