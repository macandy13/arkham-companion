import { describe, expect, it } from 'vitest';
import {
  atLocation,
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  instanceId,
  investigatorId,
  namedEncounterDeck,
  namedEncounterDiscard,
  scenario,
  dealDamageTo,
  effectiveValue,
  PlayTable,
  skillTestSuggestion,
  takeOneClue,
  trait,
  zoneKey,
  type CardCode,
  type Command,
  type Difficulty,
  type GameState,
  type InstanceId,
  type ResolutionId,
  type ScenarioContext,
  type Trait,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  investigatorSeats,
  pendingIds,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  CIRCLE_STORY,
  HANGMANS_HILL,
  HERETICS,
  HERETICS_DECK,
  SPECTRAL_DECK,
  theWagesOfSin,
  WAGES_OF_SIN_CODES,
  WAGES_OF_SIN_RESOLUTIONS,
  wagesOfSinCards,
  wagesOfSinResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(wagesOfSinCards, standardInvestigatorCards),
  scenario: theWagesOfSin,
};
const codes = WAGES_OF_SIN_CODES;
const tank = investigatorId('tank');
const spectralDeck: Zone = namedEncounterDeck(SPECTRAL_DECK);
const standardDeck: Zone = { kind: 'encounterDeck' };
/** The Spectral Watcher comes into play at Hangman's Brook, where both investigators start: the tank is the one it engages. */
const watcherEngagesTheTank = answer(`engage:${codes.theSpectralWatcher}#1`, tank);

/** A standalone game of The Wages of Sin on `difficulty` with two players, tank and seeker, set up with `seed`. */
function started(seed = 1, difficulty: Difficulty = 'standard'): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    difficulty,
    investigators: investigatorSeats(2),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** The IDs of the cards in `zone`, top first. */
function idsIn(state: GameState, zone: Zone): readonly InstanceId[] {
  return state.order[zoneKey(zone)] ?? [];
}

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return idsIn(state, zone).map((id) => cardStats(ctx.cards, state.cards[id]!.code).name);
}

/** The location in play printed as `code`'s name, whichever version or side shows. */
function locationNamed(state: GameState, name: string): InstanceId {
  const id = idsIn(state, { kind: 'location', mapId: HANGMANS_HILL }).find(
    (location) => cardStats(ctx.cards, state.cards[location]!.code).name === name,
  );
  if (id === undefined) throw new Error(`no ${name} on Hangman's Hill`);
  return id;
}

const spectral = trait('Spectral');
const hasTrait = (state: GameState, id: InstanceId, printed: Trait) =>
  cardStats(ctx.cards, state.cards[id]!.code).traits.includes(printed);

describe('The Wages of Sin setup', () => {
  it.each([1, 2, 3, 4, 5, 6])(
    "lays out the seven locations of Hangman's Hill revealed, none of them Spectral yet, seed %i",
    (seed) => {
      const state = started(seed);
      const locations = idsIn(state, { kind: 'location', mapId: HANGMANS_HILL });

      expect(namesIn(state, { kind: 'location', mapId: HANGMANS_HILL }).sort()).toEqual([
        'Abandoned Chapel',
        'Chapel Attic',
        'Chapel Crypt',
        "Hangman's Brook",
        'Haunted Fields',
        "Heretics' Graves",
        'The Gallows',
      ]);
      expect(locations.filter((id) => !state.cards[id]!.faceUp)).toEqual([]);
      expect(locations.filter((id) => hasTrait(state, id, spectral))).toEqual([]);
    },
  );

  it.each<{ location: string; versions: readonly CardCode[] }>([
    { location: 'The Gallows', versions: [codes.theGallows, codes.theGallowsOfGeists] },
    {
      location: "Heretics' Graves",
      versions: [codes.hereticsGraves, codes.hereticsGravesOfWitches],
    },
    { location: 'Chapel Crypt', versions: [codes.chapelCrypt, codes.chapelCryptOfHexes] },
    { location: 'Chapel Attic', versions: [codes.chapelAttic, codes.chapelAtticOfHands] },
  ])(
    'puts either version of $location into play, both over a few seeds',
    ({ location, versions }) => {
      const picked = new Set(
        [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
          const state = started(seed);
          return state.cards[locationNamed(state, location)]!.code;
        }),
      );

      expect([...picked].sort()).toEqual([...versions].sort());
    },
  );

  it("starts each investigator at Hangman's Brook", () => {
    const state = started();

    for (const investigator of state.investigators) {
      expect(state.cards[investigator.locationId!]?.code).toBe(codes.hangmansBrook);
    }
  });

  it("sets aside The Spectral Watcher, two Watcher's Grasp and four Spectral Webs", () => {
    expect(namesIn(started(), { kind: 'setAside' }).sort()).toEqual([
      'Spectral Web',
      'Spectral Web',
      'Spectral Web',
      'Spectral Web',
      'The Spectral Watcher',
      "Watcher's Grasp",
      "Watcher's Grasp",
    ]);
  });

  it('keeps four of the six Heretics for act 1 to spawn', () => {
    expect(namesIn(started(), { kind: 'scenarioDeck', deck: HERETICS_DECK })).toEqual([
      'Heretic',
      'Heretic',
      'Heretic',
      'Heretic',
    ]);
  });

  it('puts every Spectral encounter card into the spectral deck and the rest into the standard one', () => {
    const state = started();
    const spectralCards = idsIn(state, spectralDeck);
    const standardCards = idsIn(state, standardDeck);

    expect(namesIn(state, spectralDeck)).toEqual(
      expect.arrayContaining(['Malevolent Spirit', 'Burdens of the Past', 'Bane of the Living']),
    );
    expect(namesIn(state, standardDeck)).toEqual(
      expect.arrayContaining(['Vengeful Witch', 'Punishment', 'Grave-Light']),
    );
    expect(spectralCards.filter((id) => !hasTrait(state, id, spectral))).toEqual([]);
    expect(standardCards.filter((id) => hasTrait(state, id, spectral))).toEqual([]);
  });
});

describe("The Wages of Sin's Heretics and act 2", () => {
  /**
   * The Wages of Sin set up for tank and seeker, both at Hangman's Brook, the brook turned Spectral
   * first by agenda 1's back when `spectral`, and the Heretic `code` put at the Haunted Fields,
   * the tank's turn begun.
   */
  function tanksTurnWithHeretic(code: CardCode, spectral: boolean) {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });
    if (spectral) {
      table.play({ type: 'Advance', deck: 'agenda' });
      table.play(watcherEngagesTheTank);
    }
    const heretic = instanceId(`${code}#1`);
    const fields = locationNamed(table.state, 'Haunted Fields');
    table.play({ type: 'MoveCard', cardId: heretic, to: atLocation(fields) });
    table.nextPhase();
    table.startTurn(tank);
    return { table, heretic, brook: locationNamed(table.state, "Hangman's Brook") };
  }

  /**
   * As `tanksTurnWithHeretic`, the Heretic `code` then put into Hangman's Brook beside tank and
   * seeker by the players' adjustment: it places the Heretic without the engagement (and the
   * question whom it engages) that a move would bring at a Spectral brook.
   */
  function tankLooksAtHeretic(code: CardCode, spectral = false) {
    const turn = tanksTurnWithHeretic(code, spectral);
    turn.table.play({ type: 'MoveCard', cardId: turn.heretic, to: atLocation(turn.brook) });
    return turn;
  }

  // Spread into a literal table so the rules ledger finds each title after its `])(`.
  const eachHeretic = HERETICS.map((code) => ({ code }));

  it.each([...eachHeretic])(
    "leaves Heretic $code unengaged as it moves into Hangman's Brook, not yet Spectral",
    ({ code }) => {
      const { table, heretic, brook } = tanksTurnWithHeretic(code, false);

      table.moveEnemy(heretic, brook);

      expect(table.state.cards[heretic]?.zone).toEqual(atLocation(brook));
      expect(pendingIds(table.state)).toEqual([]);
    },
  );

  it.each([...eachHeretic])(
    "refuses the tank engaging Heretic $code at Hangman's Brook, not yet Spectral",
    ({ code }) => {
      const { table, heretic, brook } = tankLooksAtHeretic(code);

      expect(() => table.engage(tank, heretic)).toThrow(`${heretic} cannot be engaged`);
      expect(table.state.cards[heretic]?.zone).toEqual(atLocation(brook));
    },
  );

  it.each([...eachHeretic])(
    "refuses the tank attacking Heretic $code at Hangman's Brook, not yet Spectral, as it is aloof",
    ({ code }) => {
      const { table, heretic } = tankLooksAtHeretic(code);

      expect(() => table.fight(tank, heretic)).toThrow(`${heretic} is aloof`);
    },
  );

  it.each([
    ...HERETICS.flatMap((code) => [
      { code, where: 'not yet Spectral', spectral: false, damage: 0 },
      { code, where: 'Spectral', spectral: true, damage: 2 },
    ]),
  ])(
    "deals Heretic $code at Hangman's Brook, $where, $damage of 2 damage",
    ({ code, spectral, damage }) => {
      const { table, heretic } = tankLooksAtHeretic(code, spectral);

      table.play(dealDamageTo(heretic, 2));

      expect(table.state.cards[heretic]?.tokens.damage ?? 0).toBe(damage);
    },
  );

  it("lets the tank engage a Heretic at Hangman's Brook once it is Spectral", () => {
    const { table, heretic } = tankLooksAtHeretic(HERETICS[0]!, true);

    // The engage action would first draw an attack of opportunity from The Spectral Watcher
    // engaged with the tank, so this engages without an action: can the Heretic be engaged now.
    table.play({ type: 'EngageEnemy', investigatorId: tank, enemyId: heretic });

    expect(table.state.cards[heretic]?.zone).toEqual({ kind: 'engaged', investigatorId: tank });
  });

  it("refuses the tank taking a clue at Hangman's Brook, not yet Spectral, during act 2", () => {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });
    table.play({ type: 'Advance', deck: 'act', to: instanceId(`${codes.inPursuitOfTheLiving}#1`) });
    const brook = locationNamed(table.state, "Hangman's Brook");

    expect(() => table.play(takeOneClue(brook, tank))).toThrow(
      `a card forbids discovering clues at ${brook}`,
    );
  });
});

describe("The Wages of Sin's agenda 1 advancing", () => {
  /** Set up, one Spectral card already drawn and discarded, then The Hanged Man · XII advanced. */
  function advanced(): { before: GameState; after: GameState } {
    const initial = started();
    const discarded = idsIn(initial, spectralDeck)[0]!;
    const before = runFrom(ctx, initial, [
      { type: 'MoveCard', cardId: discarded, to: namedEncounterDiscard(SPECTRAL_DECK) },
    ]).state;
    const after = runFrom(ctx, before, [
      { type: 'Advance', deck: 'agenda' },
      watcherEngagesTheTank,
    ]).state;
    return { before, after };
  }

  it('turns each location to its Spectral side', () => {
    const { after } = advanced();
    const locations = idsIn(after, { kind: 'location', mapId: HANGMANS_HILL });

    expect(locations.filter((id) => !hasTrait(after, id, spectral))).toEqual([]);
  });

  it("puts The Spectral Watcher into play at Hangman's Brook, engaged with the tank there", () => {
    const { after } = advanced();
    const watcher = after.cards[instanceId(`${codes.theSpectralWatcher}#1`)]!;

    expect(watcher.zone).toEqual({ kind: 'engaged', investigatorId: tank });
  });

  it("shuffles both Watcher's Grasp and the spectral discard pile into the spectral deck", () => {
    const { before, after } = advanced();

    expect(idsIn(after, spectralDeck)).toHaveLength(idsIn(before, spectralDeck).length + 3);
    expect(namesIn(after, spectralDeck).filter((name) => name === "Watcher's Grasp")).toHaveLength(
      2,
    );
    expect(idsIn(after, namedEncounterDiscard(SPECTRAL_DECK))).toEqual([]);
  });
});

describe("The Wages of Sin's act 1 advancing", () => {
  it.each<{ location: string; added: number }>([
    { location: 'The Gallows', added: 4 },
    { location: "Heretics' Graves", added: 4 },
    { location: 'Chapel Attic', added: 4 },
    { location: 'Chapel Crypt', added: 4 },
    { location: "Hangman's Brook", added: 2 },
    { location: 'Haunted Fields', added: 2 },
    { location: 'Abandoned Chapel', added: 2 },
  ])('adds $added clues to $location for the two investigators', ({ location, added }) => {
    const before = started();
    const after = runFrom(ctx, before, [{ type: 'Advance', deck: 'act' }]).state;
    const clues = (state: GameState) =>
      state.cards[locationNamed(state, location)]!.tokens.clue ?? 0;

    expect(clues(after) - clues(before)).toBe(added);
  });
});

describe("The Wages of Sin's agenda 1 advancing with an empty spectral discard", () => {
  it.each([1, 2, 3, 4])(
    "shuffles both Watcher's Grasp into the spectral deck rather than leaving them at its bottom, seed %i",
    (seed) => {
      const after = runFrom(ctx, started(seed), [
        { type: 'Advance', deck: 'agenda' },
        watcherEngagesTheTank,
      ]).state;
      const deck = namesIn(after, spectralDeck);

      expect(deck.filter((name) => name === "Watcher's Grasp")).toHaveLength(2);
      expect(deck.slice(-2)).not.toEqual(["Watcher's Grasp", "Watcher's Grasp"]);
    },
  );
});

describe('The Wages of Sin skull token', () => {
  /** The tank's intellect test against difficulty 2, revealing the skull. */
  function skullValue(state: GameState): number {
    const test = {
      investigatorId: tank,
      skill: 'intellect',
      difficulty: 2,
      locationId: state.investigators[0]?.locationId,
    } as const;
    const suggestion = skillTestSuggestion(ctx, state, test, { tokens: ['skull'] });
    const step = suggestion.trace.find(({ source }) => source.kind === 'chaosToken');
    if (step === undefined) throw new Error('the skull changed nothing in the test');
    return step.change;
  }

  it.each<{ difficulty: Difficulty; banished: number; value: number }>([
    { difficulty: 'standard', banished: 0, value: -1 },
    { difficulty: 'standard', banished: 2, value: -3 },
    { difficulty: 'hard', banished: 0, value: 0 },
    { difficulty: 'hard', banished: 2, value: -2 },
  ])(
    'makes the skull $value on $difficulty with $banished Unfinished Business in the victory display',
    ({ difficulty, banished, value }) => {
      const initial = started(1, difficulty);
      const state = runFrom(
        ctx,
        initial,
        idsIn(initial, { kind: 'scenarioDeck', deck: HERETICS_DECK })
          .slice(0, banished)
          .flatMap((heretic) => [
            { type: 'MoveCard', cardId: heretic, to: { kind: 'victoryDisplay' } } as const,
            { type: 'FlipCard', cardId: heretic } as const,
          ]),
      ).state;

      expect(skullValue(state)).toBe(value);
    },
  );
});

describe('The Wages of Sin reference card', () => {
  it.each<{
    side: 'easyStandard' | 'hardExpert';
    cultist: number;
    tablet: number;
    elderThing: number;
    skullRevealsAnother: boolean;
  }>([
    { side: 'easyStandard', cultist: -3, tablet: -3, elderThing: -2, skullRevealsAnother: false },
    { side: 'hardExpert', cultist: -4, tablet: -4, elderThing: -2, skullRevealsAnother: true },
  ])(
    'reads the cultist $cultist, the tablet $tablet and the elder thing $elderThing on $side, the skull revealing another: $skullRevealsAnother',
    ({ side, cultist, tablet, elderThing, skullRevealsAnother }) => {
      const tokens = theWagesOfSin.reference?.[side];

      expect([
        tokens?.cultist?.modifier,
        tokens?.tablet?.modifier,
        tokens?.elderThing?.modifier,
        tokens?.skull?.revealsAnother !== undefined,
      ]).toEqual([cultist, tablet, elderThing, skullRevealsAnother]);
    },
  );
});

describe('The Wages of Sin ends', () => {
  it("ends with R2 when Death's Approach advances", () => {
    const state = runFrom(ctx, started(), [
      { type: 'Advance', deck: 'agenda', to: instanceId(`${codes.deathsApproach}#1`) },
      watcherEngagesTheTank,
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect([state.meta.ended, state.meta.resolution]).toEqual([
      true,
      WAGES_OF_SIN_RESOLUTIONS.watchersEmbrace,
    ]);
  });

  it('ends with R1 when In Pursuit of the Living advances', () => {
    const state = runFrom(ctx, started(), [
      { type: 'Advance', deck: 'act', to: instanceId(`${codes.inPursuitOfTheLiving}#1`) },
      { type: 'Advance', deck: 'act' },
    ]).state;

    expect([state.meta.ended, state.meta.resolution]).toEqual([
      true,
      WAGES_OF_SIN_RESOLUTIONS.laidToRest,
    ]);
  });
});

describe('The Wages of Sin resolutions', () => {
  /**
   * The game on act 2 with `heretics` of the kept Heretics spawned at Hangman's Brook, or on act 1
   * with none when `onActOne`, then ended with `resolution` (R1 unless named) or, when `resolved`
   * is false, left running for the test to end; the outcome proposed is each test's own.
   */
  function ended({
    heretics,
    onActOne = false,
    resolved = true,
    resolution = WAGES_OF_SIN_RESOLUTIONS.laidToRest,
  }: {
    heretics: number;
    onActOne?: boolean;
    resolved?: boolean;
    resolution?: ResolutionId;
  }) {
    const state = started();
    const brook = locationNamed(state, "Hangman's Brook");
    return runFrom(ctx, state, [
      ...(onActOne
        ? []
        : [
            {
              type: 'Advance',
              deck: 'act',
              to: instanceId(`${codes.inPursuitOfTheLiving}#1`),
            } as const,
          ]),
      ...idsIn(state, { kind: 'scenarioDeck', deck: HERETICS_DECK })
        .slice(0, heretics)
        .map((heretic) => ({ type: 'MoveCard', cardId: heretic, to: atLocation(brook) }) as const),
      ...(resolved ? [{ type: 'EndScenario', resolution } as const] : []),
    ]).state;
  }
  type Changes = ReturnType<typeof campaign.proposeResolution>;
  /** "Mementos Discovered" as the changes leave it: each memento rewrites the whole list. */
  const mementosOf = (changes: Changes) =>
    (changes ?? [])
      .flatMap((change) =>
        change.kind === 'command' &&
        change.command.type === 'RecordStory' &&
        change.command.key === CIRCLE_STORY.mementosDiscovered &&
        change.command.value.kind === 'list'
          ? [change.command.value.entries]
          : [],
      )
      .at(-1) ?? [];
  /** The count the changes record under "heretics were unleashed unto Arkham". */
  const unleashedIn = (changes: Changes) =>
    (changes ?? []).flatMap((change) =>
      change.kind === 'command' &&
      change.command.type === 'RecordStory' &&
      change.command.key === CIRCLE_STORY.hereticsUnleashed &&
      change.command.value.kind === 'count'
        ? [change.command.value.value]
        : [],
    );

  it.each<{ heretics: number; mementos: string[] }>([
    { heretics: 0, mementos: ['Corn Husk Doll', 'Wisp of Spectral Mist'] },
    { heretics: 3, mementos: ['Corn Husk Doll', 'Wisp of Spectral Mist'] },
    { heretics: 4, mementos: ['Corn Husk Doll'] },
  ])('records $heretics heretics unleashed and finds $mementos in R1', ({ heretics, mementos }) => {
    const changes = campaign.proposeResolution(ctx, ended({ heretics }), wagesOfSinResolutions, {
      kind: 'resolution',
      id: WAGES_OF_SIN_RESOLUTIONS.laidToRest,
    });

    expect([unleashedIn(changes), mementosOf(changes)]).toEqual([[heretics], mementos]);
  });

  it('records 4 heretics unleashed and no Wisp when the game ends on act 1', () => {
    const changes = campaign.proposeResolution(
      ctx,
      ended({
        heretics: 0,
        onActOne: true,
        resolution: WAGES_OF_SIN_RESOLUTIONS.watchersEmbrace,
      }),
      wagesOfSinResolutions,
      { kind: 'resolution', id: WAGES_OF_SIN_RESOLUTIONS.watchersEmbrace },
    );

    expect([unleashedIn(changes), mementosOf(changes)]).toEqual([[4], []]);
  });

  it("records that the investigators survived the watcher's embrace in R2", () => {
    const changes = campaign.proposeResolution(
      ctx,
      ended({ heretics: 2, resolution: WAGES_OF_SIN_RESOLUTIONS.watchersEmbrace }),
      wagesOfSinResolutions,
      {
        kind: 'resolution',
        id: WAGES_OF_SIN_RESOLUTIONS.watchersEmbrace,
      },
    );

    expect(changes).toContainEqual({
      kind: 'command',
      command: {
        type: 'RecordStory',
        key: CIRCLE_STORY.survivedTheWatchersEmbrace,
        value: { kind: 'flag', value: true },
      },
    });
    expect(mementosOf(changes)).toEqual(['Wisp of Spectral Mist']);
  });

  it('reads R1 without the Corn Husk Doll when the tank resigned and there was no resolution', () => {
    const resigned = runFrom(ctx, ended({ heretics: 1, resolved: false }), [
      { type: 'Resign', investigatorId: tank, immediately: true },
    ]).state;
    const state: GameState = {
      ...resigned,
      investigators: resigned.investigators.map((investigator) =>
        investigator.id === tank ? investigator : { ...investigator, status: 'defeated' },
      ),
      meta: { ...resigned.meta, ended: true },
    };

    const changes = campaign.proposeResolution(ctx, state, wagesOfSinResolutions, {
      kind: 'noResolution',
    });

    expect(mementosOf(changes)).toEqual(['Wisp of Spectral Mist']);
    expect(changes).not.toContainEqual(
      expect.objectContaining({
        command: expect.objectContaining({ key: CIRCLE_STORY.survivedTheWatchersEmbrace }),
      }),
    );
  });

  it('reads R2 when each investigator was defeated and there was no resolution', () => {
    const state = ended({ heretics: 1, resolved: false });
    const defeated: GameState = {
      ...state,
      investigators: state.investigators.map((investigator) => ({
        ...investigator,
        status: 'defeated',
      })),
      meta: { ...state.meta, ended: true },
    };

    const changes = campaign.proposeResolution(ctx, defeated, wagesOfSinResolutions, {
      kind: 'noResolution',
    });

    expect(changes).toContainEqual({
      kind: 'command',
      command: {
        type: 'RecordStory',
        key: CIRCLE_STORY.survivedTheWatchersEmbrace,
        value: { kind: 'flag', value: true },
      },
    });
  });
});

describe('The Wages of Sin Abandoned Chapel, tank in it and seeker at Hangman’s Brook', () => {
  const seeker = investigatorId('seeker');
  const chapel = instanceId(`${codes.abandonedChapel}#1`);
  const lessOne = { willpower: 2, intellect: 2, combat: 2, agility: 2 };
  const printed = { willpower: 3, intellect: 3, combat: 3, agility: 3 };

  /** Round 1's investigation phase, tank moved into the Abandoned Chapel by hand. */
  function tankInTheChapel(): PlayTable {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });
    table.nextPhase();
    table.play({
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: chapel,
      ignoreConnections: true,
    });
    return table;
  }

  it('leaves tank’s skills as printed in the investigation phase', () => {
    const table = tankInTheChapel();

    expect(table.board.investigator(tank).skillValues).toEqual(printed);
  });

  it('gives tank -1 to each skill in the mythos phase of round 2, and seeker outside nothing', () => {
    const table = tankInTheChapel();
    for (const investigator of [tank, seeker]) {
      table.startTurn(investigator);
      table.endTurn(investigator);
    }
    while (table.state.meta.round === 1) table.nextPhase();

    expect(table.state.meta.phase).toBe('mythos');
    expect({
      tank: table.board.investigator(tank).skillValues,
      seeker: table.board.investigator(seeker).skillValues,
    }).toEqual({ tank: lessOne, seeker: printed });
  });
});

describe('The Wages of Sin with the Chapel Crypt version 05173 in play (seed 2)', () => {
  const crypt = instanceId(`${codes.chapelCrypt}#1`);
  /** Coven Initiate (05090), a ready Witch enemy of the standard encounter deck. */
  const covenInitiate = instanceId('05090#1');

  it.each<{ enemies: string; commands: Command[]; shroud: number }>([
    { enemies: 'no enemy', commands: [], shroud: 3 },
    {
      enemies: 'a ready Coven Initiate',
      commands: [{ type: 'SpawnEnemy', enemyId: covenInitiate, at: crypt }],
      shroud: 6,
    },
    {
      enemies: 'an exhausted Coven Initiate',
      commands: [
        { type: 'SpawnEnemy', enemyId: covenInitiate, at: crypt },
        { type: 'ExhaustCard', cardId: covenInitiate },
      ],
      shroud: 3,
    },
    {
      enemies: 'a ready Coven Initiate engaged with tank, who stands in it,',
      commands: [
        { type: 'MoveInvestigator', investigatorId: tank, to: crypt, ignoreConnections: true },
        { type: 'SpawnEnemy', enemyId: covenInitiate, engagedWith: tank },
      ],
      shroud: 6,
    },
  ])('has shroud $shroud (printed 6) with $enemies in it', ({ commands, shroud }) => {
    const state = runFrom(ctx, started(2), commands).state;

    expect(effectiveValue(ctx, state, state.cards[crypt]!, 'shroud')).toBe(shroud);
  });
});

describe("The Wages of Sin with the Heretics' Graves version 05172 in play (seed 1)", () => {
  const graves = instanceId(`${codes.hereticsGravesOfWitches}#1`);

  /** Coven Initiate (05090), a Witch, and Wraith (05103), a Geist of the Spectral deck. */
  const covenInitiate = instanceId('05090#1');
  const wraith = instanceId('05103#1');

  it.each<{ enemy: string; enemyId: InstanceId; discarded: number }>([
    { enemy: 'Coven Initiate, a Witch', enemyId: covenInitiate, discarded: 2 },
    { enemy: 'Wraith, a Geist', enemyId: wraith, discarded: 0 },
  ])(
    'discards $discarded cards of the standard encounter deck when a $enemy is defeated there',
    ({ enemyId, discarded }) => {
      const spawned = runFrom(ctx, started(1), [{ type: 'SpawnEnemy', enemyId, at: graves }]).state;
      const state = runFrom(ctx, spawned, [{ type: 'DefeatEnemy', enemyId }]).state;
      const discardedCards = idsIn(state, { kind: 'encounterDiscard' }).filter(
        (id) => id !== enemyId,
      );

      expect([...discardedCards].sort()).toEqual(
        idsIn(spawned, standardDeck).slice(0, discarded).sort(),
      );
    },
  );
});
