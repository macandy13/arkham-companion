import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  cardSteps,
  instanceId,
  decisionId,
  encounterDeck,
  encounterDiscard,
  gainClues,
  investigatorId,
  keyPlace,
  PlayTable,
  placeDoomOn,
  setAside,
  skillTestSuggestion,
  type ChaosToken,
  type Difficulty,
  type InstanceId,
  type Key,
  type ScenarioContext,
} from '@arkham/engine';
import {
  cellOn,
  codesIn,
  daisyMember,
  firstCopy,
  heldBy,
  idsIn,
  makeCampaignLog,
  namesIn,
  rejectionOf,
  rolandMember,
} from '@arkham/engine/test/utils';
import {
  GATEWAY_CELL,
  INNSMOUTH_CODES,
  INNSMOUTH_STORY,
  INTO_THE_MAELSTROM_CODES,
  intoTheMaelstrom,
  intoTheMaelstromCards,
  TUNNEL_CELLS,
  YHANTHLEI,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(intoTheMaelstromCards, zealotInvestigatorCards),
  scenario: intoTheMaelstrom,
};
const codes = INTO_THE_MAELSTROM_CODES;
const story = INNSMOUTH_STORY;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');

const gateway = firstCopy(codes.gatewayToYhanthlei);
const statues = firstCopy(codes.statuesInTheDeep);
const sunkenHalls = firstCopy(codes.sunkenHalls);
const vault = firstCopy(codes.vaultOfRiches);
const corridors = firstCopy(codes.underseaCorridors);
const lairOfDagon = firstCopy(codes.lairOfDagon);
const lairOfHydra = firstCopy(codes.lairOfHydra);
const dagon = firstCopy(codes.dagonDeepInSlumber);
const hydra = firstCopy(codes.hydraDeepInSlumber);
const temple = firstCopy(codes.submergedTemple);

/** The only action of each city location and of a slumbering Ancient One. */
const onlyAction = 0;
/** The Dark Abyss that seed 1 puts beside the Gateway, below it. */
const abyssBelowTheGateway = instanceId(`${codes.darkAbyss}#2`);

/** The log entries that give the investigators the blue, red, green and yellow keys. */
const ALL_FOUR_ENTRIES = [
  story.possessTheKeyToYhanthlei,
  story.possessAMapOfYhanthlei,
  story.theGuardianOfYhanthleiIsDispatched,
  story.theGatewayRecognizesYouAsItsRightfulKeeper,
];

/** Roland and Daisy with seed 1, a campaign game on `difficulty` whose log holds the `entries`. */
function maelstromGame(
  entries: readonly string[] = [],
  { difficulty = 'standard', seed = 1 }: { difficulty?: Difficulty; seed?: number } = {},
): PlayTable {
  return PlayTable.setUp(ctx, {
    seed,
    investigators: [
      { id: roland, code: rolandBanks.code },
      { id: daisy, code: daisyWalker.code },
    ],
    campaign: makeCampaignLog({
      difficulty,
      investigators: [rolandMember, daisyMember],
      scenarioIds: [intoTheMaelstrom.id],
      story: Object.fromEntries(entries.map((entry) => [entry, { kind: 'flag', value: true }])),
    }),
  });
}

/** The setup decision of who takes `key` at the start. */
const keyTaker = (key: Key) => decisionId(`setupKeyTaker:${key}`);

/**
 * A game without log entries, with seed 1 (which puts a Dark Abyss below the Gateway), set up by
 * hand, in the investigation phase on Roland's turn.
 */
function rolandsTurn(): PlayTable {
  const table = maelstromGame([], { seed: 1 });
  table.doSetupByHand();
  table.nextPhase();
  table.startTurn(roland);
  return table;
}

/** Puts the set-aside `location` into play on the map at `cell`, unrevealed. */
function putIntoPlay(table: PlayTable, location: InstanceId, [x, y]: [number, number]): void {
  table.play({
    type: 'PutLocationIntoPlay',
    locationId: location,
    mapId: YHANTHLEI,
    at: cardSteps(x, y),
  });
}

describe('Into the Maelstrom setup', () => {
  it('puts the Gateway to Y’ha-nthlei in the middle, partially flooded, with the eight Tidal Tunnels round it, Roland and Daisy at the Gateway', () => {
    const table = maelstromGame();

    expect(cellOn(table.state, YHANTHLEI, gateway)).toEqual(GATEWAY_CELL);
    expect(table.board.location(gateway).flood).toBe('partial');
    expect(
      table.board.locations
        .filter(({ id }) => id !== gateway)
        .map(({ id }) => cellOn(table.state, YHANTHLEI, id))
        .sort((a, b) => a!.row - b!.row || a!.column - b!.column),
    ).toEqual([...TUNNEL_CELLS]);
    expect(
      table.board.locations
        .filter(({ id }) => id !== gateway)
        .map(({ id }) => table.state.cards[id]!.code)
        .sort(),
    ).toEqual(
      [
        codes.darkAbyss,
        codes.darkAbyss,
        INNSMOUTH_CODES.underwaterCavern,
        INNSMOUTH_CODES.underwaterCavern,
        INNSMOUTH_CODES.tidalPool,
        INNSMOUTH_CODES.tidalPool,
        INNSMOUTH_CODES.undergroundRiver,
        INNSMOUTH_CODES.undergroundRiver,
      ].sort(),
    );
    expect([roland, daisy].map((id) => table.board.investigator(id).at)).toEqual([
      "Gateway to Y'ha-nthlei",
      "Gateway to Y'ha-nthlei",
    ]);
  });

  it('sets acts 2 v. II and v. III, Lloigor, the Aquatic Abomination, Hydra, Dagon, the Diving Suits and the thirteen locations of the city aside', () => {
    const table = maelstromGame();

    expect(codesIn(table.state, setAside).sort()).toEqual(
      [
        codes.cityOfTheDeepTwo,
        codes.cityOfTheDeepThree,
        INNSMOUTH_CODES.lloigor,
        codes.aquaticAbomination,
        codes.hydraDeepInSlumber,
        codes.dagonDeepInSlumber,
        codes.divingSuit,
        codes.divingSuit,
        codes.divingSuit,
        codes.divingSuit,
        codes.sunkenHalls,
        codes.sunkenHalls,
        codes.vaultOfRiches,
        codes.vaultOfRiches,
        codes.underseaCorridors,
        codes.underseaCorridors,
        codes.underseaCorridors,
        codes.statuesInTheDeep,
        codes.submergedTemple,
        codes.syzygyChamber,
        codes.onyxGuardians,
        codes.lairOfDagon,
        codes.lairOfHydra,
      ].sort(),
    );
    expect(codesIn(table.state, { kind: 'actDeck' })).toEqual([
      codes.backIntoTheDepths,
      codes.cityOfTheDeepOne,
    ]);
  });

  it('builds the encounter deck without Lloigor and the Tidal Tunnels, with the Brood and the Core Set’s Ancient Evils', () => {
    const deck = namesIn(ctx.cards, maelstromGame().state, encounterDeck);

    expect(deck).not.toContain('Lloigor');
    expect(deck).not.toContain('Dark Abyss');
    expect(deck).toContain("Dagon's Brood");
    expect(deck).toContain('Ancient Evils');
  });

  it.each<{ log: string; entries: string[]; taken: Key[]; faceDown: number }>([
    { log: 'holds no entry', entries: [], taken: [], faceDown: 4 },
    {
      log: 'holds the key to Y’ha-nthlei',
      entries: [story.possessTheKeyToYhanthlei],
      taken: ['blue'],
      faceDown: 4,
    },
    {
      log: 'holds the map and the keeper',
      entries: [story.possessAMapOfYhanthlei, story.theGatewayRecognizesYouAsItsRightfulKeeper],
      taken: ['red', 'yellow'],
      faceDown: 4,
    },
    {
      log: 'holds all but the keeper',
      entries: ALL_FOUR_ENTRIES.slice(0, 3),
      taken: ['blue', 'red', 'green'],
      faceDown: 4,
    },
    {
      log: 'holds all four',
      entries: ALL_FOUR_ENTRIES,
      taken: ['blue', 'red', 'green', 'yellow'],
      faceDown: 3,
    },
  ])(
    'asks who takes each of $taken and sets $faceDown keys aside face down when the log $log',
    ({ entries, taken, faceDown }) => {
      const table = maelstromGame(entries);

      expect(
        table.state.pending.filter(({ id }) => id.startsWith('setupKeyTaker:')).map(({ id }) => id),
      ).toEqual(taken.map(keyTaker));
      expect(table.board.keys.filter((key) => key.faceDown)).toHaveLength(faceDown);
    },
  );

  it('sets the purple, white and black keys aside face down with the key to Y’ha-nthlei and the map, the blue key taken by Daisy as the group picks her', () => {
    const table = maelstromGame(ALL_FOUR_ENTRIES.slice(0, 3));

    table.answerDecision(keyTaker('blue'), 'Daisy Walker');

    expect(keyPlace(table.state, 'blue')).toEqual(heldBy(daisy));
    expect(table.state.faceDownKeys?.slice().sort()).toEqual([
      'black',
      'purple',
      'white',
      'yellow',
    ]);
  });

  it('sets two of the purple, white and black keys aside face down beside the green and yellow keys when the log gives two keys', () => {
    const table = maelstromGame([story.possessTheKeyToYhanthlei, story.possessAMapOfYhanthlei]);

    const faceDown = table.state.faceDownKeys ?? [];
    expect(faceDown.filter((key) => key === 'green' || key === 'yellow').sort()).toEqual([
      'green',
      'yellow',
    ]);
    expect(faceDown.filter((key) => ['purple', 'white', 'black'].includes(key))).toHaveLength(2);
  });

  it.each<{ seed: number; kept: Key }>([
    { seed: 1, kept: 'purple' },
    { seed: 2, kept: 'white' },
    { seed: 4, kept: 'black' },
  ])(
    'keeps only the $kept key of the purple, white and black with seed $seed when the log gives one key',
    ({ seed, kept }) => {
      const table = maelstromGame([story.possessTheKeyToYhanthlei], { seed });

      const extra = (table.state.faceDownKeys ?? []).filter((key) =>
        ['purple', 'white', 'black'].includes(key),
      );
      expect(extra).toEqual([kept]);
    },
  );
});

describe('Into the Maelstrom reference card', () => {
  /** The change `token` makes to Roland's willpower test at the Gateway. */
  function tokenChange(table: PlayTable, token: ChaosToken): number {
    const suggestion = skillTestSuggestion(
      ctx,
      table.state,
      { investigatorId: roland, skill: 'willpower', difficulty: 3, locationId: gateway },
      { tokens: [token] },
    );
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  /** A game on `difficulty` with the Sunken Halls, both Lairs and Statues in the Deep in play, all unflooded but the Statues. */
  function withFourUnfloodedOf(difficulty: Difficulty, unflooded: number): PlayTable {
    const table = maelstromGame([], { difficulty });
    table.doSetupByHand();
    const city: readonly InstanceId[] = [sunkenHalls, lairOfDagon, lairOfHydra, statues];
    city.forEach((location, index) => putIntoPlay(table, location, [index, 4]));
    city
      .slice(unflooded)
      .forEach((location) =>
        table.play({ type: 'ChangeFloodLevel', locationId: location, change: 'partial' }),
      );
    return table;
  }

  it.each<{ difficulty: Difficulty; unflooded: number; change: number }>([
    { difficulty: 'standard', unflooded: 3, change: -1 },
    { difficulty: 'standard', unflooded: 4, change: -3 },
    { difficulty: 'hard', unflooded: 3, change: -2 },
    { difficulty: 'hard', unflooded: 4, change: -4 },
  ])(
    'reads the skull as $change on $difficulty with $unflooded unflooded Y’ha-nthlei locations, the partially flooded Gateway not among them',
    ({ difficulty, unflooded, change }) => {
      expect(tokenChange(withFourUnfloodedOf(difficulty, unflooded), 'skull')).toBe(change);
    },
  );

  it.each<{ difficulty: Difficulty; token: ChaosToken; change: number }>([
    { difficulty: 'standard', token: 'cultist', change: -3 },
    { difficulty: 'standard', token: 'tablet', change: -4 },
    { difficulty: 'standard', token: 'elderThing', change: -5 },
    { difficulty: 'hard', token: 'cultist', change: -4 },
    { difficulty: 'hard', token: 'tablet', change: -5 },
    { difficulty: 'hard', token: 'elderThing', change: -6 },
  ])('reads the $token as $change on $difficulty', ({ difficulty, token, change }) => {
    const table = maelstromGame([], { difficulty });
    table.doSetupByHand();

    expect(tokenChange(table, token)).toBe(change);
  });

  /** Roland's willpower test at the Gateway. */
  function rolandTests(table: PlayTable = rolandsTurn()): PlayTable {
    table.play({
      type: 'TestSkill',
      investigatorId: roland,
      cardId: gateway,
      test: { skill: 'willpower', difficulty: 3 },
      onPass: [],
      onFail: [],
    });
    return table;
  }

  it('places 1 doom on the current agenda as Roland fails with the cultist', () => {
    const table = rolandTests();

    table.resolveTest('fail', { revealed: ['cultist'] });

    expect(table.board.agenda?.doom).toBe(1);
  });

  it.each<{ pick: string; flood: string; damage: number }>([
    { pick: 'scenario.intoTheMaelstrom.tablet.flood', flood: 'full', damage: 0 },
    { pick: 'scenario.intoTheMaelstrom.tablet.damage', flood: 'partial', damage: 1 },
  ])(
    'leaves Roland failing with the tablet to choose: $pick leaves the Gateway $flood and Roland with $damage damage',
    ({ pick, flood, damage }) => {
      const table = rolandTests();

      table.resolveTest('fail', { revealed: ['tablet'] });
      table.answerDecision(decisionId('intoTheMaelstrom.tablet'), pick);
      if (damage > 0) table.takeWounds(roland);

      expect(table.board.location(gateway).flood).toBe(flood);
      expect(table.board.investigator(roland).damage).toBe(damage);
    },
  );

  it.each<{ keyHere: boolean; horror: number }>([
    { keyHere: false, horror: 0 },
    { keyHere: true, horror: 1 },
  ])(
    'gives Roland $horror horror as he fails with the elder thing, the red key on the Gateway: $keyHere',
    ({ keyHere, horror }) => {
      const table = rolandsTurn();
      if (keyHere)
        table.play({ type: 'MoveKey', key: 'red', to: { kind: 'card', cardId: gateway } });
      rolandTests(table);

      table.resolveTest('fail', { revealed: ['elderThing'] });
      if (horror > 0) table.takeWounds(roland);

      expect(table.board.investigator(roland).horror).toBe(horror);
    },
  );
});

describe('Into the Maelstrom act 1, Back into the Depths', () => {
  /** The act's only action, its offer to advance. */
  const advanceOffer = 0;

  it('offers Roland to advance once he and Daisy are at the Gateway holding the blue, red, yellow and green keys between them', () => {
    const table = rolandsTurn();
    table.play({ type: 'MoveKey', key: 'blue', to: heldBy(roland) });
    table.play({ type: 'MoveKey', key: 'red', to: heldBy(roland) });
    table.play({ type: 'MoveKey', key: 'yellow', to: heldBy(daisy) });
    table.play({ type: 'MoveKey', key: 'green', to: heldBy(daisy) });

    table.useCardAction(roland, table.state.act.current!, advanceOffer);

    expect(table.board.act?.name).toBe('City of the Deep (v. I)');
  });

  it('refuses the offer while Daisy is in the Dark Abyss below the Gateway, the four keys held', () => {
    const table = rolandsTurn();
    for (const key of ['blue', 'red', 'yellow', 'green'] as const)
      table.play({ type: 'MoveKey', key, to: heldBy(roland) });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: abyssBelowTheGateway,
      ignoreConnections: true,
    });

    expect(
      rejectionOf(() => table.useCardAction(roland, table.state.act.current!, advanceOffer)),
    ).toMatchObject({ code: 'cardActionConditionUnmet' });
  });

  it('refuses the offer while the green key lies on a location', () => {
    const table = rolandsTurn();
    for (const key of ['blue', 'red', 'yellow'] as const)
      table.play({ type: 'MoveKey', key, to: heldBy(roland) });
    table.play({ type: 'MoveKey', key: 'green', to: { kind: 'card', cardId: gateway } });

    expect(
      rejectionOf(() => table.useCardAction(roland, table.state.act.current!, advanceOffer)),
    ).toMatchObject({ code: 'cardActionConditionUnmet' });
    expect(table.board.act?.name).toBe('Back into the Depths');
  });
});

describe('Into the Maelstrom agendas', () => {
  it('shuffles Lloigor, the Aquatic Abomination and the encounter discard pile into the encounter deck as agenda 1 advances', () => {
    const table = rolandsTurn();
    const brood = table.putOnTopOfEncounterDeck(codes.dagonsBrood);
    table.play({ type: 'MoveCard', cardId: brood, to: encounterDiscard });

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(codesIn(table.state, encounterDeck)).toEqual(
      expect.arrayContaining([INNSMOUTH_CODES.lloigor, codes.aquaticAbomination]),
    );
    expect(idsIn(table.state, encounterDeck)).toContain(brood);
    expect(codesIn(table.state, encounterDiscard)).toEqual([]);
    expect(codesIn(table.state, setAside)).not.toContain(INNSMOUTH_CODES.lloigor);
  });

  it('wakes Hydra and the slumbering Dagon as agenda 2 advances', () => {
    const table = rolandsTurn();
    putIntoPlay(table, lairOfDagon, [4, 4]);
    putIntoPlay(table, lairOfHydra, [2, 4]);
    table.play({ type: 'SpawnEnemy', enemyId: dagon, at: lairOfDagon });
    table.play({ type: 'SpawnEnemy', enemyId: hydra, at: lairOfHydra });
    table.play({ type: 'Advance', deck: 'agenda' });

    table.play({ type: 'Advance', deck: 'agenda' });

    expect([dagon, hydra].map((id) => table.state.cards[id]!.code)).toEqual([
      codes.dagonAwakenedAndEnraged,
      codes.hydraAwakenedAndEnraged,
    ]);
  });

  it('ends the game with R8 as agenda 3 advances', () => {
    const table = rolandsTurn();
    table.play({ type: 'Advance', deck: 'agenda' });
    table.play({ type: 'Advance', deck: 'agenda' });

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.state.meta.resolution).toBe('R8');
  });
});

describe('Into the Maelstrom Tidal Tunnels', () => {
  it('places a face-down key on Dark Abyss as Roland reveals it', () => {
    const table = rolandsTurn();
    const abyss = abyssBelowTheGateway;

    table.moveTo(roland, abyss);

    expect(table.board.location(abyss).faceDownKeys).toHaveLength(1);
  });

  it('fully floods Dark Abyss and raises the flood of the locations beside it, the Gateway among them, as Roland discovers its last clue', () => {
    const table = rolandsTurn();
    const abyss = abyssBelowTheGateway;
    table.moveTo(roland, abyss);
    const before = table.board.location(gateway).flood;

    table.investigate(roland, { clues: table.board.location(abyss).clues });

    expect(table.board.location(abyss).flood).toBe('full');
    expect([before, table.board.location(gateway).flood]).toEqual(['partial', 'full']);
  });
});

describe('Into the Maelstrom city of Y’ha-nthlei', () => {
  /**
   * Roland's turn with the Statues in the Deep, Submerged Temple, Sunken Halls, both Lairs, the
   * Vault of Riches and the Undersea Corridors put into play on the row below the Tidal Tunnels,
   * all revealed, and Roland at `at`, holding `keys`
   * and `clues` clues. The log gave the blue, red, green and yellow keys, all of which Daisy took,
   * so the purple, white and black keys lie set aside face down.
   */
  function inTheCity(
    at: InstanceId,
    { keys = [], clues = 0 }: { keys?: readonly Key[]; clues?: number } = {},
  ): PlayTable {
    const table = maelstromGame(ALL_FOUR_ENTRIES);
    for (const key of ['blue', 'red', 'green', 'yellow'] as const)
      table.answerDecision(keyTaker(key), 'Daisy Walker');
    table.doSetupByHand();
    table.nextPhase();
    table.startTurn(roland);
    const city: readonly InstanceId[] = [
      statues,
      temple,
      sunkenHalls,
      lairOfHydra,
      lairOfDagon,
      vault,
      corridors,
    ];
    city.forEach((location, column) => {
      putIntoPlay(table, location, [column, 4]);
      table.play({ type: 'RevealLocation', locationId: location });
    });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: at,
      ignoreConnections: true,
    });
    for (const key of keys) table.play({ type: 'MoveKey', key, to: heldBy(roland) });
    if (clues > 0) table.play(gainClues(clues, roland));
    return table;
  }

  /** Dagon put into play awake at the Lair of Dagon. */
  function wakeDagon(table: PlayTable): void {
    table.play({ type: 'SpawnEnemy', enemyId: dagon, at: lairOfDagon });
    table.play({ type: 'FlipCard', cardId: dagon });
  }

  it('has Roland seal the Statues in the Deep with the blue key and 2 clues: the key on it, the awake Dagon evaded and the Statues unflooded for good', () => {
    const table = inTheCity(statues, { keys: ['blue'], clues: 2 });
    wakeDagon(table);
    table.play({ type: 'ChangeFloodLevel', locationId: statues, change: 'full' });

    table.useCardAction(roland, statues, onlyAction);
    table.play({ type: 'ChangeFloodLevel', locationId: statues, change: 'increase' });

    expect(keyPlace(table.state, 'blue')).toEqual({ kind: 'card', cardId: statues });
    expect(table.board.enemy(dagon).exhausted).toBe(true);
    expect(table.board.location(statues).flood ?? 'unflooded').toBe('unflooded');
    expect(table.board.investigator(roland).clues).toBe(0);
  });

  it('gives Roland 1 damage as he fails to investigate the Statues in the Deep', () => {
    const table = inTheCity(statues);

    table.investigate(roland, { result: 'fail' });
    table.takeWounds(roland);

    expect(table.board.investigator(roland).damage).toBe(1);
  });

  it('gives a Dagon’s Brood at the Submerged Temple 2 more fight', () => {
    const table = inTheCity(statues);
    const brood = table.putOnTopOfEncounterDeck(codes.dagonsBrood);

    table.play({ type: 'SpawnEnemy', enemyId: brood, at: temple });

    expect(table.board.enemyStats(brood).fight).toBe(3);
  });

  it.each<{ key: Key; location: InstanceId; name: string }>([
    { key: 'black', location: sunkenHalls, name: 'Sunken Halls' },
    { key: 'purple', location: vault, name: 'Vault of Riches' },
    { key: 'white', location: corridors, name: 'Undersea Corridors' },
  ])('lets Roland place his $key key on the $name', ({ key, location }) => {
    const table = inTheCity(location, { keys: [key] });

    table.useCardAction(roland, location, onlyAction);

    expect(keyPlace(table.state, key)).toEqual({ kind: 'card', cardId: location });
  });

  it('refuses Roland the Vault of Riches a second time in the game, the purple key back in his hand', () => {
    const table = inTheCity(vault, { keys: ['purple'] });
    table.useCardAction(roland, vault, onlyAction);
    table.play({ type: 'MoveKey', key: 'purple', to: heldBy(roland) });

    expect(rejectionOf(() => table.useCardAction(roland, vault, onlyAction))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });

  it('leaves the slumbering Dagon in his Lair unengaged with Roland and Roland unhurt after the enemy phase', () => {
    const table = inTheCity(lairOfDagon);
    table.play({ type: 'SpawnEnemy', enemyId: dagon, at: lairOfDagon });
    table.endTurn(roland);
    table.startTurn(daisy);
    table.endTurn(daisy);

    table.nextPhase();

    expect(table.board.enemy(dagon).engagedWith).toBeUndefined();
    expect(table.board.investigator(roland).damage).toBe(0);
  });

  it.each<{ action: string; rejection: string; act: (table: PlayTable) => void }>([
    {
      action: 'fight',
      rejection: 'enemyCannotBeAttacked',
      act: (table) => table.fight(roland, dagon),
    },
    {
      action: 'engage',
      rejection: 'enemyCannotBeEngaged',
      act: (table) => table.engage(roland, dagon),
    },
  ])('refuses Roland to $action the slumbering Dagon in his Lair', ({ rejection, act }) => {
    const table = inTheCity(lairOfDagon);
    table.play({ type: 'SpawnEnemy', enemyId: dagon, at: lairOfDagon });

    expect(rejectionOf(() => act(table))).toMatchObject({ code: rejection });
  });

  it('leaves the slumbering Dagon ready as Roland seals the Statues in the Deep, his action unable to evade him', () => {
    const table = inTheCity(statues, { keys: ['blue'], clues: 2 });
    table.play({ type: 'SpawnEnemy', enemyId: dagon, at: lairOfDagon });

    table.useCardAction(roland, statues, onlyAction);

    expect(keyPlace(table.state, 'blue')).toEqual({ kind: 'card', cardId: statues });
    expect(table.board.enemy(dagon).exhausted ?? false).toBe(false);
  });

  it.each<{ sanctumsWithAKey: number; shroud: number; fight: number }>([
    { sanctumsWithAKey: 0, shroud: 6, fight: 7 },
    { sanctumsWithAKey: 2, shroud: 4, fight: 5 },
  ])(
    'gives the Lair of Dagon shroud $shroud and the awake Dagon fight $fight with $sanctumsWithAKey Sanctums holding a key, not counting the Sunken Halls’ key',
    ({ sanctumsWithAKey, shroud, fight }) => {
      const table = inTheCity(statues);
      wakeDagon(table);
      table.play({ type: 'MoveKey', key: 'black', to: { kind: 'card', cardId: sunkenHalls } });
      const sanctums = [statues, temple].slice(0, sanctumsWithAKey);
      sanctums.forEach((sanctum, index) =>
        table.play({
          type: 'MoveKey',
          key: (['blue', 'green'] as const)[index]!,
          to: { kind: 'card', cardId: sanctum },
        }),
      );

      const lair = table.board.location(lairOfDagon);
      expect(lair.revealed && lair.shroud).toBe(shroud);
      expect(table.board.enemyStats(dagon).fight).toBe(fight);
    },
  );

  it('lets Roland place his white key on the Lair of Hydra to deal 3 damage to the awake Dagon', () => {
    const table = inTheCity(lairOfHydra, { keys: ['white'] });
    wakeDagon(table);

    table.useCardAction(roland, lairOfHydra, onlyAction);

    expect(keyPlace(table.state, 'white')).toEqual({ kind: 'card', cardId: lairOfHydra });
    expect(table.board.enemy(dagon).damage).toBe(3);
  });

  it('refuses Roland the Lair of Hydra’s action while no Ancient One is awake, his white key in hand', () => {
    const table = inTheCity(lairOfHydra, { keys: ['white'] });
    table.play({ type: 'SpawnEnemy', enemyId: dagon, at: lairOfDagon });

    expect(rejectionOf(() => table.useCardAction(roland, lairOfHydra, onlyAction))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('places no doom on the exhausted slumbering Dagon at the end of the investigation phase, Roland in his Lair', () => {
    const table = inTheCity(lairOfDagon);
    table.play({ type: 'SpawnEnemy', enemyId: dagon, at: lairOfDagon });
    table.play({ type: 'ExhaustCard', cardId: dagon });
    table.endTurn(roland);
    table.startTurn(daisy);
    table.endTurn(daisy);

    table.nextPhase();

    expect(table.board.enemy(dagon).doom ?? 0).toBe(0);
  });

  it('places 1 doom on the slumbering Dagon at the end of the investigation phase while Roland is in his Lair', () => {
    const table = inTheCity(lairOfDagon);
    table.play({ type: 'SpawnEnemy', enemyId: dagon, at: lairOfDagon });
    table.endTurn(roland);
    table.startTurn(daisy);
    table.endTurn(daisy);

    table.nextPhase();

    expect(table.board.enemy(dagon).doom).toBe(1);
  });

  it('lets Roland pass Dagon’s willpower test to remove 1 doom from him', () => {
    const table = inTheCity(lairOfDagon);
    table.play({ type: 'SpawnEnemy', enemyId: dagon, at: lairOfDagon });
    table.play(placeDoomOn(dagon, 1));

    table.useCardAction(roland, dagon, onlyAction);
    table.resolveTest('pass');
    table.answerDecision(
      decisionId('intoTheMaelstrom.soothe'),
      'scenario.intoTheMaelstrom.soothe.doom',
    );

    expect(table.board.enemy(dagon).doom ?? 0).toBe(0);
  });
});
