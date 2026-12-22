import { describe, expect, it } from 'vitest';
import {
  boardView,
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  investigatorCode,
  investigatorId,
  resignAction,
  scenario,
  trait,
  zoneKey,
  type CardAction,
  type CardCode,
  type Command,
  type DecisionId,
  type Difficulty,
  type GameState,
  type ResolutionId,
  type ScenarioContext,
  type ScenarioOutcome,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  investigatorSeats,
  onlyCopyOf,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  BLOOD_STORY,
  CHILDREN_OF_BLOOD_CODES,
  NEW_HORIZONS_CODES,
  NEW_HORIZONS_RESOLUTIONS,
  newHorizons,
  newHorizonsCards,
  newHorizonsResolutions,
  SEARCH_TIME_QUESTION,
  SEARCH_TIMES,
  WAREHOUSE,
} from '../index';
import { TO_NEW_HORIZONS_DECISION } from './cards';

const codes = NEW_HORIZONS_CODES;

const ctx: ScenarioContext = {
  cards: cardDbWith(newHorizonsCards, standardInvestigatorCards),
  scenario: newHorizons,
};

type SearchTime = keyof typeof SEARCH_TIMES;

/** A standalone game of New Horizons searched at `time`, on `difficulty`, with `players` investigators. */
function started(time: SearchTime, difficulty: Difficulty, players: number): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty,
    investigators: investigatorSeats(players),
    choices: { [SEARCH_TIME_QUESTION]: SEARCH_TIMES[time] },
  });
  return execute(ctx, emptyState(), setup).state;
}

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return (state.order[zoneKey(zone)] ?? []).map(
    (id) => cardStats(ctx.cards, state.cards[id]!.code).name,
  );
}

/** The names of the cards in `zone` that have the trait `traitName`. */
function namesWithTraitIn(state: GameState, zone: Zone, traitName: string): string[] {
  return (state.order[zoneKey(zone)] ?? []).flatMap((id) => {
    const card = cardStats(ctx.cards, state.cards[id]!.code);
    return card.traits.includes(trait(traitName)) ? [card.name] : [];
  });
}

describe('New Horizons setup', () => {
  it('rejects a setup without the time of the search, which the players choose', () => {
    expect(() =>
      scenario.compileSetup(ctx, {
        seed: 1,
        difficulty: 'standard',
        investigators: investigatorSeats(1),
      }),
    ).toThrow(/searchTime/);
  });

  it.each<{ time: SearchTime; locations: string }>([
    { time: 'duringTheDay', locations: 'Day' },
    { time: 'afterDark', locations: 'Night' },
  ])('puts the five $locations locations into play when searching $time', ({ time, locations }) => {
    const state = started(time, 'standard', 1);
    const warehouse: Zone = { kind: 'location', mapId: WAREHOUSE };

    expect(namesWithTraitIn(state, warehouse, locations).sort()).toEqual([
      'Factory Floor',
      'Factory Floor',
      'Loading Dock',
      "Manager's Office",
      'Storage',
    ]);
    expect(namesIn(state, warehouse)).toHaveLength(5);
  });

  it.each<{ time: SearchTime; agendas: string[] }>([
    { time: 'duringTheDay', agendas: ['Busy Day', 'Digging Deeper (v. I)'] },
    { time: 'afterDark', agendas: ['Quiet Night', 'Digging Deeper (v. II)'] },
  ])('builds the agenda deck of $agendas when searching $time', ({ time, agendas }) => {
    expect(namesIn(started(time, 'standard', 1), { kind: 'agendaDeck' })).toEqual(agendas);
  });

  it.each<{ time: SearchTime; boss: string; workersAtFactoryFloors: number; inDeck: string[] }>([
    {
      time: 'duringTheDay',
      boss: 'Javier Rivera',
      workersAtFactoryFloors: 2,
      inDeck: ['Factory Worker', 'Bloodthirst', 'Blood-Crazed Vermin'],
    },
    {
      time: 'afterDark',
      boss: 'Night Watchman',
      workersAtFactoryFloors: 0,
      inDeck: ['Voices in the Night', 'Night Feeder', 'Child of Blood'],
    },
  ])(
    'searching $time sets $boss aside and spawns $workersAtFactoryFloors Factory Workers',
    ({ time, boss, workersAtFactoryFloors, inDeck }) => {
      const state = started(time, 'standard', 1);
      const spawnedWorkers = Object.values(state.cards).filter(
        (card) =>
          cardStats(ctx.cards, card.code).name === 'Factory Worker' &&
          // The one at Factory Floor (West) engages the investigators starting there.
          (card.zone.kind === 'atLocation' || card.zone.kind === 'engaged'),
      );
      const deck = namesIn(state, { kind: 'encounterDeck' });

      expect(namesIn(state, { kind: 'setAside' })).toContain(boss);
      expect(spawnedWorkers).toHaveLength(workersAtFactoryFloors);
      for (const name of inDeck) expect(deck).toContain(name);
      expect(deck).not.toContain('Javier Rivera');
      expect(deck).not.toContain('Night Watchman');
    },
  );

  // Each depth prints its own Cavern Entrance and Side Chambers; Zburamoarte's Lair is one card.
  const shallowTunnels = [
    codes.cavernEntranceShallow,
    codes.zburamoartesLair,
    codes.hiddenLaboratoryShallow,
    codes.lockedChamberShallow,
    codes.secretChamberShallow,
  ];
  const darkestDepths = [
    codes.cavernEntranceDeepest,
    codes.zburamoartesLair,
    codes.hiddenLaboratoryDeepest,
    codes.lockedChamberDeepest,
    codes.secretChamberDeepest,
  ];

  it.each<{ difficulty: Difficulty; zburamoarte: CardCode; caves: CardCode[] }>([
    { difficulty: 'easy', zburamoarte: codes.zburamoarteLethargicBeast, caves: shallowTunnels },
    {
      difficulty: 'standard',
      zburamoarte: codes.zburamoarteSourceOfTheBlight,
      caves: shallowTunnels,
    },
    {
      difficulty: 'hard',
      zburamoarte: codes.zburamoarteProgenitorOfMonsters,
      caves: darkestDepths,
    },
    {
      difficulty: 'expert',
      zburamoarte: codes.zburamoarteProgenitorOfMonsters,
      caves: darkestDepths,
    },
  ])(
    'sets $zburamoarte, its Zburamoarte, and the caves $caves aside on $difficulty',
    ({ difficulty, zburamoarte, caves }) => {
      const state = started('duringTheDay', difficulty, 1);
      const setAside = (state.order[zoneKey({ kind: 'setAside' })] ?? []).map((id) =>
        cardStats(ctx.cards, state.cards[id]!.code),
      );

      expect(setAside.filter(({ name }) => name === 'Zburamoarte').map(({ code }) => code)).toEqual(
        [zburamoarte],
      );
      expect(
        setAside
          .filter(({ typeCode }) => typeCode === 'location')
          .map(({ code }) => code)
          .sort(),
      ).toEqual([...caves].sort());
      expect(namesIn(state, { kind: 'encounterDeck' })).not.toContain('Zburamoarte');
    },
  );

  it('sets aside the Blighted Workers, Echoing in Darkness, The Blood Blight and Flying Terrors', () => {
    const state = started('afterDark', 'standard', 1);
    const setAside = namesIn(state, { kind: 'setAside' });
    const deck = namesIn(state, { kind: 'encounterDeck' });

    expect(setAside.filter((name) => name === 'Blighted Worker')).toHaveLength(4);
    expect(setAside.filter((name) => name === 'Echoing in Darkness')).toHaveLength(4);
    expect(setAside.filter((name) => name === 'The Blood Blight')).toHaveLength(4);
    expect(setAside.filter((name) => name === 'Bat Horror')).toHaveLength(2);
    expect(setAside.filter((name) => name === 'Aerial Pursuit')).toHaveLength(2);
    expect(setAside).toEqual(expect.arrayContaining(['Sanguine Song', 'Forged Permit']));
    for (const name of [
      'Blighted Worker',
      'Echoing in Darkness',
      'The Blood Blight',
      'Bat Horror',
      'Aerial Pursuit',
    ])
      expect(deck).not.toContain(name);
  });

  it('starts the investigators at Factory Floor (West) and adds a cultist token to the bag', () => {
    const state = started('duringTheDay', 'standard', 2);
    const startingLocations = state.investigators.map(
      ({ locationId }) => state.cards[locationId!]!.code,
    );

    expect(startingLocations).toEqual([codes.factoryFloorWestDay, codes.factoryFloorWestDay]);
    expect(state.chaosBag.filter((token) => token === 'cultist')).toHaveLength(1);
  });
});

describe('New Horizons resolutions', () => {
  const tank = investigatorCode('tank');
  const yes = { kind: 'flag', value: true } as const;
  const keepCultistToken = {
    kind: 'command',
    command: { type: 'AddChaosToken', token: 'cultist' },
  } as const;
  const record = (key: string) =>
    ({ kind: 'command', command: { type: 'RecordStory', key, value: yes } }) as const;
  /** Resolution 5, which every resolution ends with: three steps by hand. */
  const regroupWithReynolds = [
    { kind: 'byHand', textKey: 'scenario.newHorizons.resolution.sanguineSong' },
    { kind: 'byHand', textKey: 'scenario.newHorizons.resolution.forgedPermit' },
    { kind: 'byHand', textKey: 'scenario.newHorizons.resolution.sealedBlood' },
  ];
  const spendToRemoveBlood = {
    kind: 'byHand',
    textKey: 'scenario.newHorizons.resolution.spendToRemoveBlood',
  };
  /** A standalone game with the tank alone, searched by day, nothing in the victory display. */
  const setUp = () =>
    runFrom(ctx, started('duringTheDay', 'standard', 1), [
      answer('setupByHand:scenario.newHorizons.setup.startingFactoryFloor', 'done'),
    ]).state;
  const endedIn = (resolution: ResolutionId) =>
    runFrom(ctx, setUp(), [{ type: 'EndScenario', resolution }]).state;
  const propose = (game: GameState, outcome?: ScenarioOutcome) =>
    campaign.proposeResolution(ctx, game, newHorizonsResolutions, outcome);

  it('R1 records the unfinished search and Zburamoarte left alive', () => {
    expect(propose(endedIn(NEW_HORIZONS_RESOLUTIONS.searchUnfinished))).toEqual([
      keepCultistToken,
      record(BLOOD_STORY.didNotCompleteTheirSearch),
      record(BLOOD_STORY.leftZburamoarteAlive),
      spendToRemoveBlood,
      ...regroupWithReynolds,
    ]);
  });

  it('R2 records the completed search and Zburamoarte left alive', () => {
    expect(propose(endedIn(NEW_HORIZONS_RESOLUTIONS.leftZburamoarteAlive))).toEqual([
      keepCultistToken,
      record(BLOOD_STORY.completedTheirSearch),
      record(BLOOD_STORY.leftZburamoarteAlive),
      spendToRemoveBlood,
      ...regroupWithReynolds,
    ]);
  });

  it('R3 records Zburamoarte defeated and takes a blood token out of the bag', () => {
    expect(propose(endedIn(NEW_HORIZONS_RESOLUTIONS.defeatedZburamoarte))).toEqual([
      keepCultistToken,
      record(BLOOD_STORY.completedTheirSearch),
      record(BLOOD_STORY.defeatedZburamoarte),
      { kind: 'command', command: { type: 'RemoveChaosToken', token: 'blood' } },
      ...regroupWithReynolds,
    ]);
  });

  it("R4 leaves the investigators to the cult's mercy: 2 blood tokens and The Blood Blight", () => {
    expect(propose(endedIn(NEW_HORIZONS_RESOLUTIONS.leftToTheCultsMercy))).toEqual([
      keepCultistToken,
      record(BLOOD_STORY.leftToTheCultsMercy),
      { kind: 'command', command: { type: 'AddChaosToken', token: 'blood' } },
      { kind: 'command', command: { type: 'AddChaosToken', token: 'blood' } },
      {
        kind: 'command',
        command: { type: 'EarnCard', code: tank, card: CHILDREN_OF_BLOOD_CODES.theBloodBlight },
      },
      ...regroupWithReynolds,
    ]);
  });

  it('without a resolution adds a blood token', () => {
    const ended = endedIn(NEW_HORIZONS_RESOLUTIONS.searchUnfinished);

    expect(propose(ended, { kind: 'noResolution' })).toEqual([
      keepCultistToken,
      { kind: 'command', command: { type: 'AddChaosToken', token: 'blood' } },
      ...regroupWithReynolds,
    ]);
  });

  it.each<{ time: SearchTime; last: string }>([
    { time: 'duringTheDay', last: 'Digging Deeper (v. I)' },
    { time: 'afterDark', last: 'Digging Deeper (v. II)' },
  ])('ends the game in R4 as $last, the last agenda, advances', ({ time }) => {
    const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };
    const setUpAt = runFrom(ctx, started(time, 'standard', 1), [
      answer('setupByHand:scenario.newHorizons.setup.startingFactoryFloor', 'done'),
    ]).state;

    const state = runFrom(ctx, setUpAt, [advanceAgenda, advanceAgenda]).state;

    expect(state.meta.ended).toBe(true);
    expect(state.meta.resolution).toBe(NEW_HORIZONS_RESOLUTIONS.leftToTheCultsMercy);
  });

  it('ends the game in R3 as Bring Down the Beast, the last act, advances', () => {
    const advanceAct: Command = { type: 'Advance', deck: 'act' };

    const state = runFrom(ctx, setUp(), [advanceAct, advanceAct, advanceAct]).state;

    expect(state.meta.ended).toBe(true);
    expect(state.meta.resolution).toBe(NEW_HORIZONS_RESOLUTIONS.defeatedZburamoarte);
  });
});

describe('New Horizons chaos bag', () => {
  // The guide's standalone bag (p. 15), plus the cultist token every setup adds.
  // prettier-ignore
  it.each<{ difficulty: Difficulty; bag: readonly string[] }>([
    { difficulty: 'easy', bag: [
      '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign', 'blood', 'blood', 'cultist',
    ] },
    { difficulty: 'standard', bag: [
      '+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign', 'blood', 'blood', 'blood',
      'cultist',
    ] },
    { difficulty: 'hard', bag: [
      '0', '-1', '-1', '-2', '-2', '-3', '-4', '-5', '-6',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
      'blood', 'blood', 'blood', 'blood', 'blood', 'cultist',
    ] },
    { difficulty: 'expert', bag: [
      '0', '-1', '-1', '-2', '-2', '-3', '-4', '-5', '-6',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
      'blood', 'blood', 'blood', 'blood', 'blood', 'cultist',
    ] },
  ])('fills the standalone $difficulty bag as the campaign guide lists it', ({ difficulty, bag }) => {
    expect([...started('afterDark', difficulty, 1).chaosBag].sort()).toEqual([...bag].sort());
  });
});

describe('New Horizons acts and locations', () => {
  const tank = investigatorId('tank');
  /** The tank alone, searching at `time`, the setup's by-hand step done. */
  const setUpSearching = (time: SearchTime) =>
    runFrom(ctx, started(time, 'standard', 1), [
      answer('setupByHand:scenario.newHorizons.setup.startingFactoryFloor', 'done'),
    ]).state;
  /** Searching after dark, where no Factory Worker spawns to attack. */
  const setUp = () => setUpSearching('afterDark');
  /** Round 1 of `game`, in which the tank, holding `clues`, ends their turn at `location`. */
  const roundOneEndingAt = (game: GameState, location: CardCode, clues: number): Command[] => [
    { type: 'AdjustInvestigator', investigatorId: tank, token: 'clue', delta: clues },
    { type: 'NextPhase' },
    { type: 'StartTurn', investigatorId: tank },
    // A card effect's move, so the walk there takes no actions.
    {
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: onlyCopyOf(game, location),
      ignoreConnections: true,
    },
    { type: 'EndTurn', investigatorId: tank },
    { type: 'NextPhase' },
    { type: 'NextPhase' },
  ];

  /**
   * `time`'s game without the Factory Workers that searching by day spawns, whose attacks would
   * wait for the players at the end of the round.
   */
  const withoutFactoryWorkers = (time: SearchTime): GameState => {
    const game = setUpSearching(time);
    const spawnedWorkers = Object.values(game.cards).filter(
      (card) =>
        card.code === codes.factoryWorker &&
        (card.zone.kind === 'atLocation' || card.zone.kind === 'engaged'),
    );
    return runFrom(
      ctx,
      game,
      spawnedWorkers.map((worker) => ({ type: 'DefeatEnemy', enemyId: worker.id })),
    ).state;
  };

  it.each<{ time: SearchTime; place: string; location: CardCode; asked: DecisionId[] }>([
    {
      time: 'duringTheDay',
      place: 'Storage',
      location: codes.storageDay,
      asked: [TO_NEW_HORIZONS_DECISION],
    },
    {
      time: 'afterDark',
      place: 'Storage',
      location: codes.storageNight,
      asked: [TO_NEW_HORIZONS_DECISION],
    },
    {
      time: 'afterDark',
      place: "Manager's Office",
      location: codes.managersOfficeNight,
      asked: [],
    },
  ])(
    'asks the lead at round end to spend the 3 clues for To New Horizons only when they are held at Storage: $place, $time',
    ({ time, location, asked }) => {
      const game = withoutFactoryWorkers(time);

      const state = runFrom(ctx, game, roundOneEndingAt(game, location, 3)).state;

      expect(state.pending.map((decision) => decision.id)).toEqual(asked);
    },
  );

  it('shows the clues held at the Storage in play against To New Horizons', () => {
    const game = setUp();
    const atStorage = runFrom(ctx, game, [
      { type: 'AdjustInvestigator', investigatorId: tank, token: 'clue', delta: 2 },
      {
        type: 'MoveInvestigator',
        investigatorId: tank,
        to: onlyCopyOf(game, codes.storageNight),
        ignoreConnections: true,
      },
    ]).state;

    expect(boardView(ctx, atStorage).act?.advance).toEqual({
      kind: 'spendCluesAtRoundEnd',
      held: 2,
      threshold: 3,
    });
  });

  it.each<{ side: string; resign: string; code: CardCode; actions: CardAction[] }>([
    { side: 'Day', resign: 'resign', code: codes.loadingDockDay, actions: [resignAction()] },
    { side: 'Night', resign: 'not resign', code: codes.loadingDockNight, actions: [] },
  ])('lets the investigators $resign at the $side Loading Dock', ({ code, actions }) => {
    expect(cardStats(ctx.cards, code).actions ?? []).toEqual(actions);
  });

  it('advances Bring Down the Beast once Zburamoarte is defeated, which ends the game in R3', () => {
    const advanceAct: Command = { type: 'Advance', deck: 'act' };
    const atAct3 = runFrom(ctx, setUp(), [advanceAct, advanceAct]).state;
    const zburamoarte = onlyCopyOf(atAct3, codes.zburamoarteSourceOfTheBlight);

    // Zburamoarte comes from the Lair by hand (act 2's back); here it spawns engaged with the tank.
    const state = runFrom(ctx, atAct3, [
      { type: 'SpawnEnemy', enemyId: zburamoarte, investigatorId: tank },
      { type: 'DefeatEnemy', enemyId: zburamoarte },
    ]).state;

    expect(state.meta.resolution).toBe(NEW_HORIZONS_RESOLUTIONS.defeatedZburamoarte);
  });
});
