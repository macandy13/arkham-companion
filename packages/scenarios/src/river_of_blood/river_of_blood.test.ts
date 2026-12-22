import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardCode,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  investigatorCode,
  scenario,
  zoneKey,
  type CardCode,
  type Difficulty,
  type GameState,
  type ResolutionId,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  investigatorSeats,
  standardInvestigatorCards,
  answer,
  runFrom,
  startScenario,
} from '@arkham/engine/test/utils';
import {
  BLOOD_STORY,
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

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return (state.order[zoneKey(zone)] ?? []).map(
    (id) => cardStats(ctx.cards, state.cards[id]!.code).name,
  );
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

describe('River of Blood setup', () => {
  it.each<{ difficulty: Difficulty; time: string }>([
    { difficulty: 'easy', time: 'Dawn' },
    { difficulty: 'standard', time: 'Dawn' },
    { difficulty: 'hard', time: 'Dusk' },
    { difficulty: 'expert', time: 'Dusk' },
  ])('puts the eight $time locations into play on $difficulty', ({ difficulty, time }) => {
    const state = started(difficulty, 1);

    expect(namesIn(state, { kind: 'location', mapId: WATERFRONT }).sort()).toEqual([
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

  it.each<{ difficulty: Difficulty; julia: CardCode; feeders: string }>([
    { difficulty: 'easy', julia: cardCode('13024'), feeders: 'Night Feeder' },
    { difficulty: 'standard', julia: cardCode('13025'), feeders: 'Night Feeder' },
    { difficulty: 'hard', julia: cardCode('13026'), feeders: 'Spawn of Zburamoarte' },
    { difficulty: 'expert', julia: cardCode('13026'), feeders: 'Spawn of Zburamoarte' },
  ])(
    'sets aside Julia Stern $julia alone and 3 $feeders on $difficulty',
    ({ difficulty, julia, feeders }) => {
      const state = started(difficulty, 1);
      const juliasSetAside = Object.values(state.cards).filter(
        (card) =>
          card.zone.kind === 'setAside' && cardStats(ctx.cards, card.code).name === 'Julia Stern',
      );

      expect(juliasSetAside.map((card) => card.code)).toEqual([julia]);
      expect(namesIn(state, { kind: 'setAside' }).filter((name) => name === feeders)).toHaveLength(
        3,
      );
    },
  );

  it.each<{ players: number; spawned: number; setAside: number; afflicted: number }>([
    { players: 1, spawned: 1, setAside: 3, afflicted: 0 },
    { players: 2, spawned: 1, setAside: 3, afflicted: 0 },
    { players: 3, spawned: 2, setAside: 2, afflicted: 7 },
    { players: 4, spawned: 2, setAside: 2, afflicted: 7 },
  ])(
    'with $players investigators spawns $spawned Waterfront Civilians, sets $setAside aside and shuffles in $afflicted Afflicted cards',
    ({ players, spawned, setAside, afflicted }) => {
      const state = started('standard', players);
      const civilians = (zone: Zone) =>
        namesIn(state, zone).filter((name) => name === 'Waterfront Civilian');
      const inPlay = Object.values(state.cards).filter(
        (card) =>
          cardStats(ctx.cards, card.code).name === 'Waterfront Civilian' &&
          card.zone.kind === 'atLocation',
      );
      const afflictedNames = ['Frenzied Hunger', 'Torturous Transformation', 'Rotting Remains'];

      expect(inPlay).toHaveLength(spawned);
      expect(civilians({ kind: 'setAside' })).toHaveLength(setAside);
      expect(
        namesIn(state, { kind: 'encounterDeck' }).filter((name) => afflictedNames.includes(name)),
      ).toHaveLength(afflicted);
    },
  );

  it('sets the four Blood Blight weaknesses aside, out of the encounter deck', () => {
    const state = started('standard', 1);

    expect(
      namesIn(state, { kind: 'setAside' }).filter((name) => name === 'The Blood Blight'),
    ).toHaveLength(4);
    expect(namesIn(state, { kind: 'encounterDeck' })).not.toContain('The Blood Blight');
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

describe('River of Blood resolutions', () => {
  const tank = investigatorCode('tank');
  const yes = { kind: 'flag', value: true } as const;
  const detectiveReynolds = cardCode('13029');
  const theBloodBlight = cardCode('13118');
  /** Resolution 4, which every resolution ends with: Reynolds, then two steps by hand. */
  const reynoldsJoins = [
    { kind: 'choice', options: [{ type: 'EarnCard', code: tank, card: detectiveReynolds }] },
    { kind: 'byHand', textKey: 'scenario.riverOfBlood.resolution.fangOfZburamoarte' },
    { kind: 'byHand', textKey: 'scenario.riverOfBlood.resolution.sealedBlood' },
  ];
  /** A standalone game with the tank alone and nothing in the victory display, ended. */
  const ended = (resolution: ResolutionId) =>
    runFrom(ctx, startScenario(ctx), [
      answer('setupByHand:scenario.riverOfBlood.setup.beneathTheLairs', 'done'),
      { type: 'EndScenario', resolution },
    ]).state;

  it('R2 records that Julia Stern was killed and takes a blood token out of the bag', () => {
    expect(
      campaign.proposeResolution(
        ctx,
        ended(RIVER_OF_BLOOD_RESOLUTIONS.killedJulia),
        riverOfBloodResolutions,
      ),
    ).toEqual([
      {
        kind: 'command',
        command: { type: 'RecordStory', key: BLOOD_STORY.killedJuliaStern, value: yes },
      },
      { kind: 'command', command: { type: 'RemoveChaosToken', token: 'blood' } },
      ...reynoldsJoins,
    ]);
  });

  it('without a resolution adds a blood token, The Blood Blight and 3 bonus experience', () => {
    expect(
      campaign.proposeResolution(
        ctx,
        ended(RIVER_OF_BLOOD_RESOLUTIONS.killedJulia),
        riverOfBloodResolutions,
        { kind: 'noResolution' },
      ),
    ).toEqual([
      {
        kind: 'command',
        command: { type: 'RecordStory', key: BLOOD_STORY.failedToStopJuliaStern, value: yes },
      },
      { kind: 'command', command: { type: 'AddChaosToken', token: 'blood' } },
      { kind: 'command', command: { type: 'EarnCard', code: tank, card: theBloodBlight } },
      { kind: 'command', command: { type: 'AwardXp', code: tank, amount: 3 } },
      ...reynoldsJoins,
    ]);
  });
});
