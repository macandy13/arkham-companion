import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  explorationDeck,
  instanceId,
  victoryDisplay,
  investigatorCode,
  investigatorId,
  placeLocation,
  playAreaOf,
  PlayTable,
  resolutionId,
  scenario,
  scenarioDeck,
  skillTestSuggestion,
  zoneKey,
  type CardCode,
  type ChaosToken,
  type Difficulty,
  type GameState,
  type InvestigatorSeat,
  type InvestigatorStatus,
  type ResolutionId,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  makeCampaignLog,
  resolutionSummary,
  stateAfter,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  DOOM_OF_EZTLI_CODES,
  DOOM_OF_EZTLI_RESOLUTIONS,
  doomOfEztliCards,
  doomOfEztliResolutions,
  FORGOTTEN_AGE_STORY,
  TEMPLE_RUINS,
  theDoomOfEztli,
} from '../index';
import { INTO_THE_RUINS_DECISION, RELIC_HOLDER_DECISION } from './cards';

const ctx: ScenarioContext = {
  cards: cardDbWith(doomOfEztliCards, standardInvestigatorCards),
  scenario: theDoomOfEztli,
};
const codes = DOOM_OF_EZTLI_CODES;
const story = FORGOTTEN_AGE_STORY;
const tank = investigatorId('tank');
const seeker = investigatorId('seeker');

/** Two of the standard test investigators, the tank leading. */
const tankAndSeeker: InvestigatorSeat[] = [
  { id: tank, code: investigatorCode(tank) },
  { id: seeker, code: investigatorCode(seeker) },
];

/**
 * A standalone game of The Doom of Eztli with the tank and the seeker, on `difficulty`, the setup's
 * by-hand step (what the log changes) done.
 */
function started(difficulty: Difficulty = 'standard'): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty,
    investigators: tankAndSeeker,
  });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    answer('setupByHand:scenario.theDoomOfEztli.setup.fromTheLog', 'done'),
  );
}

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return (state.order[zoneKey(zone)] ?? []).map(
    (id) => cardStats(ctx.cards, state.cards[id]!.code).name,
  );
}

describe('The Doom of Eztli setup', () => {
  it('puts the Entryway into play, revealed, with both investigators there', () => {
    const state = started();
    const entryway = instanceId(`${codes.entryway}#1`);

    expect(namesIn(state, { kind: 'location', mapId: TEMPLE_RUINS })).toEqual(['Entryway']);
    expect(state.cards[entryway]?.faceUp).toBe(true);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([entryway, entryway]);
  });

  it('shuffles the five Ancient chambers and one copy of five treacheries into the exploration deck', () => {
    expect(namesIn(started(), scenarioDeck(explorationDeck)).sort()).toEqual([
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

  it('sets aside the Harbinger of Valusia, the Chamber of Time, the Relic of Ages and the Poisoned weaknesses', () => {
    expect(namesIn(started(), { kind: 'setAside' }).sort()).toEqual([
      'Chamber of Time',
      'Harbinger of Valusia',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Relic of Ages',
    ]);
  });

  it('builds the encounter deck of 29 from the rest of the gathered sets', () => {
    const deck = namesIn(started(), { kind: 'encounterDeck' });

    expect(deck).toHaveLength(29);
    expect(deck.filter((name) => name === 'Crypt Chill')).toHaveLength(1);
    expect(deck).toContain('Fang of Yig');
    expect(deck).toContain('Brood of Yig');
    expect(deck).not.toContain('Harbinger of Valusia');
    expect(deck).not.toContain('Poisoned');
  });
});

describe('The Doom of Eztli chaos tokens in the tank’s intellect test in the Entryway', () => {
  const entryway = instanceId(`${codes.entryway}#1`);

  /** The game on `difficulty` with `doom` on the Entryway, where both investigators stand. */
  function withDoom(difficulty: Difficulty, doom: number): GameState {
    const state = started(difficulty);
    return {
      ...state,
      cards: {
        ...state.cards,
        [entryway]: {
          ...state.cards[entryway]!,
          tokens: { ...state.cards[entryway]!.tokens, doom },
        },
      },
    };
  }

  /** The change `token` makes to the tank's intellect test in the Entryway. */
  function tokenChange(state: GameState, token: ChaosToken): number {
    const test = {
      investigatorId: tank,
      skill: 'intellect',
      difficulty: 2,
      locationId: entryway,
    } as const;
    const suggestion = skillTestSuggestion(ctx, state, test, { tokens: [token] });
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each<{
    difficulty: Difficulty;
    token: ChaosToken;
    doom: number;
    change: number;
    reads: string;
  }>([
    { difficulty: 'standard', token: 'skull', doom: 0, change: -1, reads: 'no doom here' },
    { difficulty: 'standard', token: 'skull', doom: 2, change: -3, reads: 'doom here' },
    {
      difficulty: 'standard',
      token: 'cultist',
      doom: 2,
      change: -1,
      reads: 'one location with doom',
    },
    {
      difficulty: 'standard',
      token: 'tablet',
      doom: 2,
      change: -1,
      reads: 'one location with doom',
    },
    {
      difficulty: 'standard',
      token: 'cultist',
      doom: 0,
      change: 0,
      reads: 'no location with doom',
    },
    { difficulty: 'hard', token: 'skull', doom: 0, change: -2, reads: 'no doom here' },
    { difficulty: 'hard', token: 'skull', doom: 2, change: -4, reads: 'doom here' },
    { difficulty: 'hard', token: 'cultist', doom: 2, change: -2, reads: '2 doom on locations' },
    { difficulty: 'hard', token: 'tablet', doom: 2, change: -2, reads: '2 doom on locations' },
  ])(
    'reads the $token as $change on $difficulty with $doom doom: $reads',
    ({ difficulty, token, doom, change }) => {
      expect(tokenChange(withDoom(difficulty, doom), token)).toBe(change);
    },
  );

  it.each<{ difficulty: Difficulty; outcome: 'pass' | 'fail'; doom: number }>([
    { difficulty: 'standard', outcome: 'fail', doom: 1 },
    { difficulty: 'standard', outcome: 'pass', doom: 0 },
    { difficulty: 'hard', outcome: 'pass', doom: 1 },
  ])(
    'places $doom doom on the Entryway for the elder thing on $difficulty when the tank answers $outcome',
    ({ difficulty, outcome, doom }) => {
      const table = PlayTable.setUp(ctx, { seed: 1, difficulty, investigators: tankAndSeeker });
      table.play(answer('setupByHand:scenario.theDoomOfEztli.setup.fromTheLog', 'done'));
      table.nextPhase();
      table.startTurn(tank);

      table.investigate(tank, { result: 'open' });
      table.resolveTest(outcome, { revealed: ['elderThing', '-1'] });

      expect(table.state.cards[entryway]!.tokens.doom ?? 0).toBe(doom);
    },
  );
});

describe('The Doom of Eztli agenda 2, The Temple Warden', () => {
  it('defeats the tank, who stayed, as it advances, after the seeker resigned', () => {
    const resigned = stateAfter(ctx, started(), {
      type: 'Resign',
      investigatorId: seeker,
      immediately: true,
    });

    const ended = stateAfter(
      ctx,
      resigned,
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
    );

    expect(ended.investigators.map(({ status }) => status)).toEqual(['defeated', 'resigned']);
    expect(ended.meta).toMatchObject({ ended: true });
    expect(ended.meta.resolution).toBeUndefined();
  });
});

describe('The Doom of Eztli act 1', () => {
  it('shuffles the set-aside Chamber of Time into the exploration deck as it advances', () => {
    const advanced = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });

    expect(namesIn(advanced, scenarioDeck(explorationDeck))).toContain('Chamber of Time');
    expect(namesIn(advanced, { kind: 'setAside' })).not.toContain('Chamber of Time');
  });

  it('adds its Vengeance 1 to Yig’s Fury once the players placed it in the victory display', () => {
    const placed = stateAfter(ctx, started(), {
      type: 'MoveCard',
      cardId: instanceId(`${codes.intoTheRuins}#1`),
      to: { kind: 'victoryDisplay' },
    });

    const changes = campaign.proposeResolution(
      ctx,
      { ...placed, meta: { ...placed.meta, ended: true } },
      doomOfEztliResolutions,
      { kind: 'resolution', id: resolutionId('R2') },
    );

    expect(changes).toContainEqual(
      expect.objectContaining({
        command: expect.objectContaining({
          key: story.yigsFury,
          value: { kind: 'count', value: 1 },
        }),
      }),
    );
  });
});

describe('The Doom of Eztli Underground Ruins', () => {
  const undergroundRuins = instanceId(`${codes.undergroundRuins}#1`);

  it.each<{ enemy: string; harbingerTo: Zone; fury: string[] }>([
    {
      enemy: 'the Harbinger there',
      harbingerTo: { kind: 'atLocation', locationId: undergroundRuins },
      fury: [`${story.yigsFury}: 1`],
    },
    { enemy: 'no enemy there', harbingerTo: { kind: 'setAside' }, fury: [] },
  ])(
    'adds $fury to Yig’s Fury for the ruins, still holding their 2 clues, with $enemy as R2 ends the game',
    ({ harbingerTo, fury }) => {
      const explored = stateAfter(
        ctx,
        started(),
        placeLocation(undergroundRuins, TEMPLE_RUINS, { column: 2, row: 0 }),
        { type: 'RevealLocation', locationId: undergroundRuins },
        { type: 'MoveCard', cardId: instanceId(`${codes.harbingerOfValusia}#1`), to: harbingerTo },
      );

      const changes = campaign.proposeResolution(
        ctx,
        { ...explored, meta: { ...explored.meta, ended: true } },
        doomOfEztliResolutions,
        { kind: 'resolution', id: resolutionId('R2') },
      );

      expect(explored.cards[undergroundRuins]?.tokens.clue).toBe(2);
      expect(resolutionSummary(changes).filter((line) => line.startsWith(story.yigsFury))).toEqual(
        fury,
      );
    },
  );
});

describe('The end of The Doom of Eztli', () => {
  /**
   * The game ended with the tank and the seeker gone as `status` says, `fury` marks under Yig's
   * Fury, the act deck at `act` (act 1 removed from the game: the lead had chalk, so it adds no
   * vengeance) and, with `relicWithTheTank`, the Relic of Ages in the tank's play
   * area as they left. Resigning runs the real `Resign`, so the relic leaves the game with the
   * tank; a defeat only sets the status. With `seeker: 'defeated'`, the seeker was defeated before the
   * tank resigned.
   */
  function endedWith({
    status,
    fury,
    act,
    relicWithTheTank = false,
    seeker: seekerLeft = 'resigned',
  }: {
    status: InvestigatorStatus;
    fury: number;
    act?: CardCode;
    relicWithTheTank?: boolean;
    seeker?: 'resigned' | 'defeated';
  }): GameState {
    let state: GameState = {
      ...started(),
      campaign: makeCampaignLog({ story: { [story.yigsFury]: { kind: 'count', value: fury } } }),
    };
    if (act)
      state = stateAfter(
        ctx,
        state,
        { type: 'Advance', deck: 'act', to: instanceId(`${act}#1`) },
        answer(INTO_THE_RUINS_DECISION, 'chalk'),
      );
    if (relicWithTheTank)
      state = stateAfter(ctx, state, {
        type: 'MoveCard',
        cardId: instanceId(`${codes.relicOfAges}#1`),
        to: playAreaOf(tank),
      });
    if (status === 'resigned' && seekerLeft === 'defeated')
      state = {
        ...state,
        investigators: state.investigators.map((investigator) =>
          investigator.id === seeker ? { ...investigator, status: 'defeated' } : investigator,
        ),
      };
    if (status === 'resigned') {
      if (seekerLeft === 'resigned')
        state = stateAfter(ctx, state, {
          type: 'Resign',
          investigatorId: seeker,
          immediately: true,
        });
      return stateAfter(ctx, state, { type: 'Resign', investigatorId: tank, immediately: true });
    }
    return {
      ...state,
      investigators: state.investigators.map((investigator) => ({ ...investigator, status })),
      meta: { ...state.meta, ended: true },
    };
  }

  it.each<{ ending: string; game: () => GameState; changes: string[] }>([
    {
      ending: 'everyone defeated with 3 marks of Yig’s Fury',
      game: () => endedWith({ status: 'defeated', fury: 3 }),
      changes: [`${story.yigsFury}: 6`, 'scenario.theDoomOfEztli.resolution.goBackOrDestroy'],
    },
    {
      ending: 'everyone defeated with 4 marks of Yig’s Fury',
      game: () => endedWith({ status: 'defeated', fury: 4 }),
      changes: [
        'MarkKilled',
        'MarkKilled',
        `${story.alejandroRecoveredTheRelic}: true`,
        // The Harbinger of Valusia waited set aside, unhurt.
        `${story.harbingerIsStillAlive}: true`,
        `${story.harbingerDamage}: 0`,
        'scenario.theDoomOfEztli.resolution.poisoned',
      ],
    },
    {
      ending: 'everyone resigned at act 1',
      game: () => endedWith({ status: 'resigned', fury: 0 }),
      changes: ['scenario.theDoomOfEztli.resolution.goBackOrDestroy'],
    },
  ])('proposes $changes after $ending', ({ game, changes }) => {
    expect(
      // A defeat's trauma is left out: these endings are about the resolution reached.
      resolutionSummary(
        campaign.proposeResolution(ctx, game(), doomOfEztliResolutions, { kind: 'noResolution' }),
        { skip: ['AddTrauma'] },
      ),
    ).toEqual(changes);
  });

  describe('the Harbinger of Valusia, everyone defeated with 4 marks of Yig’s Fury', () => {
    const harbinger = instanceId(`${codes.harbingerOfValusia}#1`);
    /** The changes the Harbinger's fate proposes for `game`. */
    const harbingerLines = (game: GameState) =>
      resolutionSummary(
        campaign.proposeResolution(ctx, game, doomOfEztliResolutions, { kind: 'noResolution' }),
      ).filter((line) => line.startsWith('harbinger'));

    it('records that it is still alive with its 3 damage while it waits set aside', () => {
      const game = stateAfter(ctx, endedWith({ status: 'defeated', fury: 4 }), {
        type: 'ManualAdjust',
        adjustment: { kind: 'tokens', cardId: harbinger, token: 'damage', delta: 3 },
      });

      expect(harbingerLines(game)).toEqual([
        `${story.harbingerIsStillAlive}: true`,
        `${story.harbingerDamage}: 3`,
      ]);
    });

    it('records nothing once it is defeated into the victory display', () => {
      const game = stateAfter(ctx, endedWith({ status: 'defeated', fury: 4 }), {
        type: 'ManualAdjust',
        adjustment: { kind: 'moveCard', cardId: harbinger, to: victoryDisplay },
      });

      expect(harbingerLines(game)).toEqual([]);
    });
  });

  it.each<{ ending: string; game: () => GameState; resolution: ResolutionId }>([
    {
      ending: 'everyone resigned at act 3, the tank holding the relic',
      game: () =>
        endedWith({
          status: 'resigned',
          fury: 0,
          act: codes.escapeTheRuins,
          relicWithTheTank: true,
        }),
      resolution: DOOM_OF_EZTLI_RESOLUTIONS.relicRecovered,
    },
    {
      ending: 'everyone resigned at act 3, the relic still set aside',
      game: () => endedWith({ status: 'resigned', fury: 0, act: codes.escapeTheRuins }),
      resolution: DOOM_OF_EZTLI_RESOLUTIONS.escapedWithoutTheRelic,
    },
  ])(
    'advances act 3 and ends with its back’s $resolution after $ending',
    ({ game, resolution }) => {
      const ended = game();

      expect(ended.meta.resolution).toBe(resolution);
      expect(ended.cards[instanceId(`${codes.escapeTheRuins}#1`)]?.zone).toEqual({
        kind: 'outOfGame',
      });
    },
  );

  it('asks the lead whether the relic’s holder resigned, the seeker defeated and the tank resigned at act 3', () => {
    const ended = endedWith({
      status: 'resigned',
      fury: 0,
      act: codes.escapeTheRuins,
      relicWithTheTank: true,
      seeker: 'defeated',
    });

    expect(ended.meta.ended).toBeUndefined();
    expect(ended.pending.map(({ id }) => id)).toEqual([RELIC_HOLDER_DECISION]);
  });

  it.each<{ answered: string; resolution: ResolutionId }>([
    { answered: 'resigned', resolution: DOOM_OF_EZTLI_RESOLUTIONS.relicRecovered },
    { answered: 'defeated', resolution: DOOM_OF_EZTLI_RESOLUTIONS.escapedWithoutTheRelic },
  ])(
    'ends with $resolution as the lead answers that the relic’s holder $answered',
    ({ answered, resolution }) => {
      const asked = endedWith({
        status: 'resigned',
        fury: 0,
        act: codes.escapeTheRuins,
        relicWithTheTank: true,
        seeker: 'defeated',
      });

      expect(stateAfter(ctx, asked, answer(RELIC_HOLDER_DECISION, answered)).meta.resolution).toBe(
        resolution,
      );
    },
  );
});
