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
  zoneKey,
  type CardCode,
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

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/** A standalone game of The Untamed Wilds with the tank and the seeker, on standard. */
function started(): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty: 'standard',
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
    const camp = instanceId('04050#1');

    expect(namesIn(state, { kind: 'location', mapId: RAINFOREST })).toEqual(['Expedition Camp']);
    expect(state.cards[camp]?.faceUp).toBe(true);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([camp, camp]);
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
    const deck = namesIn(started(), { kind: 'encounterDeck' });

    expect(deck).toHaveLength(20);
    expect(deck.filter((name) => name === 'Overgrowth')).toHaveLength(1);
    expect(deck).toContain('Pit Viper');
    expect(deck).toContain('Ancient Evils');
    expect(deck).not.toContain('Brood of Yig');
    expect(deck).not.toContain('Poisoned');
  });
});

describe('The Untamed Wilds acts 3a', () => {
  it.each([
    { act: UNTAMED_WILDS_CODES.searchForTheRuins, resolution: 'R1' },
    { act: UNTAMED_WILDS_CODES.theGuardedRuins, resolution: 'R2' },
  ])('end the scenario with $resolution as act $act advances', ({ act, resolution }) => {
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
