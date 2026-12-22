import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  investigatorCode,
  scenario,
  trait,
  zoneKey,
  type Command,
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
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  BLOOD_STORY,
  CHILDREN_OF_BLOOD_CODES,
  NEW_HORIZONS_RESOLUTIONS,
  newHorizons,
  newHorizonsCards,
  newHorizonsResolutions,
  SEARCH_TIME_QUESTION,
  SEARCH_TIMES,
  WAREHOUSE,
} from '../index';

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
  const shallowTunnels = ['13049', '13051', '13052', '13053', '13054'];
  const darkestDepths = ['13050', '13051', '13055', '13056', '13057'];

  it.each<{ difficulty: Difficulty; zburamoarte: string; version: string; caves: string[] }>([
    { difficulty: 'easy', zburamoarte: '13058', version: 'Lethargic Beast', caves: shallowTunnels },
    {
      difficulty: 'standard',
      zburamoarte: '13059',
      version: 'The Source of the Blight',
      caves: shallowTunnels,
    },
    {
      difficulty: 'hard',
      zburamoarte: '13060',
      version: 'Progenitor of Monsters',
      caves: darkestDepths,
    },
    {
      difficulty: 'expert',
      zburamoarte: '13060',
      version: 'Progenitor of Monsters',
      caves: darkestDepths,
    },
  ])(
    'sets Zburamoarte ($version) and the caves $caves aside on $difficulty',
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
      ).toEqual(caves);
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
    expect(setAside).toEqual(expect.arrayContaining(['Sanguine Song', 'Forged Permit']));
    for (const name of ['Blighted Worker', 'Echoing in Darkness', 'The Blood Blight'])
      expect(deck).not.toContain(name);
  });

  it('starts the investigators at Factory Floor (West) and adds a cultist token to the bag', () => {
    const state = started('duringTheDay', 'standard', 2);
    const startingLocations = state.investigators.map(({ locationId }) => locationId);

    expect(startingLocations).toEqual(['13039#1', '13039#1']);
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
