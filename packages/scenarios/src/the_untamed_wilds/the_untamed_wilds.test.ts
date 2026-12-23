import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  explorationDeck,
  instanceId,
  investigatorCode,
  investigatorId,
  scenario,
  scenarioDeck,
  skillTestSuggestion,
  victoryDisplay,
  zoneKey,
  type CardCode,
  type ChaosToken,
  type Difficulty,
  type GameState,
  type InvestigatorSeat,
  type ScenarioContext,
  type ScenarioOutcome,
  type Zone,
} from '@arkham/engine';
import { stateAfter, standardInvestigatorCards } from '@arkham/engine/test/utils';
import {
  FORGOTTEN_AGE_STORY,
  RAINFOREST,
  theUntamedWilds,
  UNTAMED_WILDS_CODES,
  UNTAMED_WILDS_RESOLUTIONS,
  untamedWildsCards,
  untamedWildsResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(untamedWildsCards, standardInvestigatorCards),
  scenario: theUntamedWilds,
};
const story = FORGOTTEN_AGE_STORY;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');
const expeditionCamp = instanceId(`${UNTAMED_WILDS_CODES.expeditionCamp}#1`);

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/** A standalone game of The Untamed Wilds with the tank and the seeker, on `difficulty`. */
function started(difficulty: Difficulty = 'standard'): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty,
    investigators: tankAndSeeker,
  });
  return execute(ctx, emptyState(), setup).state;
}

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return (state.order[zoneKey(zone)] ?? []).map(
    (id) => cardStats(ctx.cards, state.cards[id]!.code).name,
  );
}

describe('The Untamed Wilds setup', () => {
  it('puts the Expedition Camp into play, revealed, with both investigators there', () => {
    const state = started();

    expect(namesIn(state, { kind: 'location', mapId: RAINFOREST })).toEqual(['Expedition Camp']);
    expect(state.cards[expeditionCamp]?.faceUp).toBe(true);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([
      expeditionCamp,
      expeditionCamp,
    ]);
  });

  it('shuffles the five Jungle paths and one copy of five treacheries into the exploration deck', () => {
    expect(namesIn(started(), scenarioDeck(explorationDeck)).sort()).toEqual([
      'Arrows from the Trees',
      'Circuitous Trail',
      'Lost in the Wilds',
      'Low on Supplies',
      'Overgrowth',
      'Path of Thorns',
      'River Canyon',
      'Rope Bridge',
      "Serpent's Haven",
      'Snake Bite',
    ]);
  });

  it('sets aside the Ruins, the Agents of Yig, the Poisoned weaknesses, Alejandro, Ichtaca and the second act 3a', () => {
    expect(namesIn(started(), { kind: 'setAside' }).sort()).toEqual([
      'Alejandro Vela',
      'Brood of Yig',
      'Brood of Yig',
      'Brood of Yig',
      'Curse of Yig',
      'Curse of Yig',
      'Ichtaca',
      'Overgrown Ruins',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Ruins of Eztli',
      'Serpent from Yoth',
      'Temple of the Fang',
      'The Guarded Ruins',
    ]);
  });

  it('builds the encounter deck from the rest of the gathered sets', () => {
    expect(namesIn(started(), { kind: 'encounterDeck' }).sort()).toEqual([
      'Ancient Evils',
      'Ancient Evils',
      'Ancient Evils',
      'Arrows from the Trees',
      'Boa Constrictor',
      'Creeping Poison',
      'Creeping Poison',
      'Eztli Guardian',
      'Eztli Guardian',
      'Lost in the Wilds',
      'Lost in the Wilds',
      'Low on Supplies',
      'Overgrowth',
      'Pit Viper',
      'Pit Viper',
      'Pit Viper',
      'Snake Bite',
      'Snake Bite',
      'Voice of the Jungle',
      'Voice of the Jungle',
    ]);
  });
});

describe('The Untamed Wilds chaos tokens at the start, the camp the one location and 10 cards to explore', () => {
  /** The change `token` makes to the tank's intellect test at the camp on `difficulty`. */
  function tokenChange(difficulty: Difficulty, token: ChaosToken): number {
    const state = started(difficulty);
    const test = {
      investigatorId: tank,
      skill: 'intellect',
      difficulty: 2,
      locationId: expeditionCamp,
    } as const;
    const suggestion = skillTestSuggestion(ctx, state, test, { tokens: [token] });
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each<{ difficulty: Difficulty; token: ChaosToken; change: number; reads: string }>([
    {
      difficulty: 'standard',
      token: 'skull',
      change: 0,
      reads: 'no vengeance in the victory display',
    },
    { difficulty: 'standard', token: 'cultist', change: -1, reads: 'one location in play' },
    { difficulty: 'standard', token: 'tablet', change: -5, reads: '10 cards to explore, max 5' },
    { difficulty: 'standard', token: 'elderThing', change: -2, reads: 'printed' },
    { difficulty: 'hard', token: 'skull', change: -1, reads: '1 more than no vengeance' },
    { difficulty: 'hard', token: 'cultist', change: -1, reads: 'one location in play' },
    { difficulty: 'hard', token: 'tablet', change: -10, reads: '10 cards to explore, min 3' },
    { difficulty: 'hard', token: 'elderThing', change: -3, reads: 'printed' },
  ])('reads the $token as $change on $difficulty: $reads', ({ difficulty, token, change }) => {
    expect(tokenChange(difficulty, token)).toBe(change);
  });
});

describe('The Untamed Wilds agenda 2, Intruders', () => {
  it('defeats each investigator as it advances, ending the game without a resolution', () => {
    const ended = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
    );

    expect(ended.investigators.map(({ status }) => status)).toEqual(['defeated', 'defeated']);
    expect(ended.meta).toMatchObject({ ended: true });
    expect(ended.meta.resolution).toBeUndefined();
  });
});

describe('The Untamed Wilds acts 3a', () => {
  it.each([
    { name: 'Search for the Ruins', act: UNTAMED_WILDS_CODES.searchForTheRuins, resolution: 'R1' },
    { name: 'The Guarded Ruins', act: UNTAMED_WILDS_CODES.theGuardedRuins, resolution: 'R2' },
  ])('end the scenario with $resolution as $name advances', ({ act, resolution }) => {
    const ended = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'act', to: instanceId(`${act}#1`) },
      { type: 'Advance', deck: 'act' },
    );

    expect(ended.meta).toMatchObject({ ended: true, resolution });
  });
});

describe('The Untamed Wilds resolutions', () => {
  /** The game ended by hand, with the act deck advanced to `act` first when given. */
  function endedAt(act?: string): GameState {
    const advanced = act
      ? stateAfter(ctx, started(), { type: 'Advance', deck: 'act', to: instanceId(`${act}#1`) })
      : started();
    return { ...advanced, meta: { ...advanced.meta, ended: true } };
  }

  /** The flags a proposal records, as `key: true` or `key: false`. */
  function recordsOf(game: GameState, outcome: ScenarioOutcome): string[] {
    return (campaign.proposeResolution(ctx, game, untamedWildsResolutions, outcome) ?? []).flatMap(
      (change) =>
        change.kind === 'command' &&
        change.command.type === 'RecordStory' &&
        change.command.value.kind === 'flag'
          ? [`${change.command.key}: ${change.command.value.value}`]
          : [],
    );
  }

  it.each<{ ending: string; outcome: ScenarioOutcome; act?: CardCode; records: string[] }>([
    {
      ending: 'Resolution 1, Ichtaca leading the way',
      outcome: { kind: 'resolution', id: UNTAMED_WILDS_RESOLUTIONS.ledByIchtaca },
      act: undefined,
      records: [
        `${story.clearedAPathToTheRuins}: true`,
        `${story.earnedIchtacasTrust}: true`,
        `${story.alejandroFollowedIntoTheRuins}: false`,
      ],
    },
    {
      ending: 'Resolution 2, after fighting Ichtaca',
      outcome: { kind: 'resolution', id: UNTAMED_WILDS_RESOLUTIONS.foughtIchtaca },
      act: undefined,
      records: [
        `${story.clearedAPathToTheRuins}: true`,
        `${story.ichtacaIsWary}: true`,
        `${story.alejandroFollowedIntoTheRuins}: true`,
      ],
    },
    {
      ending: 'no resolution at act 1',
      outcome: { kind: 'noResolution' },
      act: undefined,
      records: [
        `${story.waitedForAdditionalSupplies}: true`,
        `${story.ichtacaObservedYourProgress}: true`,
        `${story.alejandroFollowedIntoTheRuins}: true`,
      ],
    },
    {
      ending: 'no resolution at Huntress of the Eztli',
      outcome: { kind: 'noResolution' },
      act: UNTAMED_WILDS_CODES.huntressOfTheEztli,
      records: [
        `${story.waitedForAdditionalSupplies}: true`,
        `${story.ichtacaObservedYourProgress}: true`,
        `${story.alejandroFollowedIntoTheRuins}: true`,
      ],
    },
    {
      ending: 'no resolution at The Guarded Ruins',
      outcome: { kind: 'noResolution' },
      act: UNTAMED_WILDS_CODES.theGuardedRuins,
      records: [
        `${story.waitedForAdditionalSupplies}: true`,
        `${story.ichtacaIsWary}: true`,
        `${story.alejandroFollowedIntoTheRuins}: true`,
      ],
    },
    {
      ending: 'no resolution at Search for the Ruins',
      outcome: { kind: 'noResolution' },
      act: UNTAMED_WILDS_CODES.searchForTheRuins,
      records: [
        `${story.waitedForAdditionalSupplies}: true`,
        `${story.earnedIchtacasTrust}: true`,
        `${story.alejandroFollowedIntoTheRuins}: false`,
      ],
    },
  ])('records $records after $ending', ({ outcome, act, records }) => {
    expect(recordsOf(endedAt(act), outcome)).toEqual(records);
  });

  it('raises Yig’s Fury by the Pit Viper’s 1 vengeance and gives each the 1 experience of Ichtaca in the victory display', () => {
    const pitViper = instanceId('04078#1');
    const ichtaca = instanceId(`${UNTAMED_WILDS_CODES.ichtaca}#1`);
    const won = stateAfter(
      ctx,
      started(),
      { type: 'MoveCard', cardId: pitViper, to: victoryDisplay },
      { type: 'MoveCard', cardId: ichtaca, to: victoryDisplay },
    );
    const proposal = campaign.proposeResolution(
      ctx,
      { ...won, meta: { ...won.meta, ended: true } },
      untamedWildsResolutions,
      { kind: 'resolution', id: UNTAMED_WILDS_RESOLUTIONS.ledByIchtaca },
    );

    expect(proposal).toEqual(
      expect.arrayContaining([
        {
          kind: 'command',
          command: { type: 'RecordStory', key: story.yigsFury, value: { kind: 'count', value: 1 } },
        },
        { kind: 'command', command: { type: 'AwardXp', code: tank, amount: 1 } },
        { kind: 'command', command: { type: 'AwardXp', code: seeker, amount: 1 } },
      ]),
    );
  });

  it.each<{ ending: string; outcome: ScenarioOutcome }>([
    { ending: 'no resolution', outcome: { kind: 'noResolution' } },
    {
      ending: 'Resolution 1',
      outcome: { kind: 'resolution', id: UNTAMED_WILDS_RESOLUTIONS.ledByIchtaca },
    },
    {
      ending: 'Resolution 2',
      outcome: { kind: 'resolution', id: UNTAMED_WILDS_RESOLUTIONS.foughtIchtaca },
    },
  ])(
    'asks the poisoned to add their Poisoned weakness to their deck after $ending',
    ({ outcome }) => {
      const proposal = campaign.proposeResolution(ctx, endedAt(), untamedWildsResolutions, outcome);

      expect(proposal).toContainEqual({
        kind: 'byHand',
        textKey: 'scenario.theUntamedWilds.resolution.poisoned',
      });
    },
  );

  it.each([
    { ending: 'Resolution 1', id: UNTAMED_WILDS_RESOLUTIONS.ledByIchtaca },
    { ending: 'Resolution 2', id: UNTAMED_WILDS_RESOLUTIONS.foughtIchtaca },
  ])(
    'adds no chaos token of its own after $ending, as act 2 added it in play for the campaign',
    ({ id }) => {
      const proposal = campaign.proposeResolution(ctx, endedAt(), untamedWildsResolutions, {
        kind: 'resolution',
        id,
      });

      expect(proposal).not.toContainEqual(
        expect.objectContaining({ command: expect.objectContaining({ type: 'AddChaosToken' }) }),
      );
    },
  );
});
