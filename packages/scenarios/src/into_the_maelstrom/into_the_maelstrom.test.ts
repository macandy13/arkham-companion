import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  cardSteps,
  instanceId,
  decisionId,
  dealDamageTo,
  encounterDeck,
  encounterDiscard,
  gainClues,
  investigatorId,
  keyPlace,
  PlayTable,
  placeDoomOn,
  setAside,
  skillTestSuggestion,
  victoryDisplay,
  type CardCode,
  type ChaosToken,
  type Difficulty,
  type InstanceId,
  type Key,
  type ScenarioContext,
  type ScenarioOutcome,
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
  proposedResolution,
  rolandMember,
  wendyMember,
} from '@arkham/engine/test/utils';
import {
  GATEWAY_CELL,
  INNSMOUTH_CODES,
  INNSMOUTH_STORY,
  INTO_THE_MAELSTROM_CODES,
  INTO_THE_MAELSTROM_RESOLUTIONS,
  intoTheMaelstrom,
  intoTheMaelstromCards,
  TUNNEL_CELLS,
  YHANTHLEI,
} from '../index';
import { intoTheMaelstromResolutions } from './resolutions';
import { daisyWalker, rolandBanks, wendyAdams, zealotInvestigatorCards } from '../investigators';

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
      entries: [
        story.possessTheKeyToYhanthlei,
        story.possessAMapOfYhanthlei,
        story.theGuardianOfYhanthleiIsDispatched,
      ],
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

  it('sets the purple, white and black keys aside face down with the key to Y’ha-nthlei, the map and the guardian, the blue key taken by Daisy as the group picks her', () => {
    const table = maelstromGame([
      story.possessTheKeyToYhanthlei,
      story.possessAMapOfYhanthlei,
      story.theGuardianOfYhanthleiIsDispatched,
    ]);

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

  /**
   * A game on `difficulty` with the Sunken Halls, the Lair of Dagon, the Lair of Hydra and Statues
   * in the Deep in play, in that order: the first `unflooded` of them unflooded, the rest
   * partially flooded.
   */
  function withCityUnflooded(difficulty: Difficulty, unflooded: number): PlayTable {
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
      expect(tokenChange(withCityUnflooded(difficulty, unflooded), 'skull')).toBe(change);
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

/**
 * A game whose log holds `entries`, set up by hand (Daisy taking every key the log gives), on
 * Roland's turn, with act 1 advanced: the city of Y'ha-nthlei laid out for Roland and Daisy.
 */
function inYhanthlei(entries: readonly string[] = ALL_FOUR_ENTRIES): PlayTable {
  const table = maelstromGame(entries);
  const keyOfEntry: ReadonlyArray<readonly [string, Key]> = [
    [story.possessTheKeyToYhanthlei, 'blue'],
    [story.possessAMapOfYhanthlei, 'red'],
    [story.theGuardianOfYhanthleiIsDispatched, 'green'],
    [story.theGatewayRecognizesYouAsItsRightfulKeeper, 'yellow'],
  ];
  for (const [entry, key] of keyOfEntry)
    if (entries.includes(entry)) table.answerDecision(keyTaker(key), 'Daisy Walker');
  table.doSetupByHand();
  table.nextPhase();
  table.startTurn(roland);
  table.play({ type: 'Advance', deck: 'act' });
  return table;
}

/**
 * The city's rows below the Gateway as the map shows them: `Y` a non-Sanctum Y'ha-nthlei location,
 * `S` a Sanctum, `H` the Lair of Hydra, `D` the Lair of Dagon, `.` no location.
 */
function cityRows(table: PlayTable): string[] {
  const markOf = (id: InstanceId): string => {
    const code = table.state.cards[id]!.code;
    if (code === codes.lairOfHydra) return 'H';
    if (code === codes.lairOfDagon) return 'D';
    return [codes.sunkenHalls, codes.vaultOfRiches, codes.underseaCorridors].includes(code)
      ? 'Y'
      : 'S';
  };
  const onCell = (column: number, row: number) =>
    table.board.locations.find(({ id }) =>
      isDeepStrictEqual(cellOn(table.state, YHANTHLEI, id), cardSteps(column, row)),
    );
  return [2, 3, 4].map((row) =>
    [0, 1, 2, 3, 4, 5, 6]
      .map((column) => {
        const location = onCell(column, row);
        return location ? markOf(location.id) : '.';
      })
      .join(''),
  );
}

describe('Into the Maelstrom act 1b, To Y’ha-nthlei', () => {
  it('replaces the Tidal Tunnels with the two-player city below the Gateway: Sanctums fully flooded, the other Y’ha-nthlei locations partially, the Lairs dry', () => {
    const table = inYhanthlei();

    expect(cityRows(table)).toEqual(['.SYYYS.', '..SYS..', '..HYD..']);
    expect(cellOn(table.state, YHANTHLEI, gateway)).toEqual(GATEWAY_CELL);
    const floodOf = (names: readonly string[]) =>
      new Set(
        table.board.locations
          .filter(({ id }) => names.includes(table.board.location(id).name))
          .map(({ flood }) => flood ?? 'unflooded'),
      );
    expect(floodOf(["Y'ha-nthlei Sanctum"])).toEqual(new Set(['full']));
    expect(floodOf(["Y'ha-nthlei"])).toEqual(new Set(['partial']));
    expect(floodOf(['Lair of Hydra', 'Lair of Dagon'])).toEqual(new Set(['unflooded']));
  });

  it.each<{ players: number; rows: string[] }>([
    { players: 1, rows: ['.SYYYS.', '.SHYDS.', '.......'] },
    { players: 2, rows: ['.SYYYS.', '..SYS..', '..HYD..'] },
    { players: 3, rows: ['SYYYYYS', '.SHYDS.', '.......'] },
    { players: 4, rows: ['SYYYYYS', '.S.Y.S.', '..HYD..'] },
  ])('lays the city out for $players investigators', ({ players, rows }) => {
    const team = [
      { id: roland, code: rolandBanks.code, member: rolandMember },
      { id: daisy, code: daisyWalker.code, member: daisyMember },
      { id: investigatorId('wendy'), code: wendyAdams.code, member: wendyMember },
      { id: investigatorId('wendy_again'), code: wendyAdams.code, member: wendyMember },
    ].slice(0, players);
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators: team.map(({ id, code }) => ({ id, code })),
      campaign: makeCampaignLog({
        difficulty: 'standard',
        investigators: team.map(({ member }) => member),
        scenarioIds: [intoTheMaelstrom.id],
      }),
    });
    table.doSetupByHand();

    table.play({ type: 'Advance', deck: 'act' });

    expect(cityRows(table)).toEqual(rows);
  });

  it('lays the one-player city out for Roland once Daisy has resigned, as only he is still in the game', () => {
    const table = maelstromGame([]);
    table.doSetupByHand();
    table.play({ type: 'Resign', investigatorId: daisy, immediately: true });

    table.play({ type: 'Advance', deck: 'act' });

    expect(cityRows(table)).toEqual(['.SYYYS.', '.SHYDS.', '.......']);
  });

  it('puts Hydra and Dagon into play slumbering in their Lairs', () => {
    const table = inYhanthlei();

    expect(table.board.enemy(hydra).at).toBe('Lair of Hydra');
    expect(table.board.enemy(dagon).at).toBe('Lair of Dagon');
    expect([hydra, dagon].map((id) => table.state.cards[id]!.code)).toEqual([
      codes.hydraDeepInSlumber,
      codes.dagonDeepInSlumber,
    ]);
  });

  it('puts Dagon into play awake when the log says Dagon has awakened', () => {
    const table = inYhanthlei([...ALL_FOUR_ENTRIES, story.dagonHasAwakened]);

    expect(table.state.cards[dagon]!.code).toBe(codes.dagonAwakenedAndEnraged);
    expect(table.state.cards[hydra]!.code).toBe(codes.hydraDeepInSlumber);
  });
});

describe('Into the Maelstrom act 2, City of the Deep (v. I)', () => {
  /** The act's fast action paid with clues at the Lair of Dagon; the first takes damage off an Ancient One. */
  const spendCluesAtDagon = 1;
  /** The same, paid with clues at the Lair of Hydra. */
  const spendCluesAtHydra = 2;

  /** Each flooded location in play but `last` unflooded, in card order. */
  function drainAllBut(table: PlayTable, last?: InstanceId): void {
    for (const { id, flood } of table.board.locations)
      if (flood !== undefined && id !== last)
        table.play({ type: 'ChangeFloodLevel', locationId: id, change: 'unflooded' });
  }

  it('advances as Roland drains the last flooded location, and with no other act in play goes on to R1', () => {
    const table = inYhanthlei();
    drainAllBut(table, gateway);
    expect(table.board.act?.name).toBe('City of the Deep (v. I)');

    table.play({ type: 'ChangeFloodLevel', locationId: gateway, change: 'decrease' });

    expect(codesIn(table.state, victoryDisplay)).toContain(codes.cityOfTheDeepOne);
    expect(table.state.meta.resolution).toBe('R1');
  });

  it('lets Roland drain the Gateway for 1 clue spent by Daisy in the Lair of Dagon', () => {
    const table = inYhanthlei();
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: lairOfDagon,
      ignoreConnections: true,
    });
    table.play(gainClues(2, daisy));

    table.useCardAction(roland, table.state.act.current!, spendCluesAtDagon);
    table.answerOnly("Gateway to Y'ha-nthlei");

    expect(table.board.location(gateway).flood).toBeUndefined();
    expect(table.board.investigator(daisy).clues).toBe(0);
  });

  it('lets Roland drain the Gateway for 2 clues of his own in the Lair of Hydra', () => {
    const table = inYhanthlei();
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: lairOfHydra,
      ignoreConnections: true,
    });
    table.play(gainClues(2, roland));

    table.useCardAction(roland, table.state.act.current!, spendCluesAtHydra);
    table.answerOnly("Gateway to Y'ha-nthlei");

    expect(table.board.location(gateway).flood).toBeUndefined();
    expect(table.board.investigator(roland).clues).toBe(0);
  });

  it('refuses Roland the drain while only the Sanctums are flooded, Daisy with 2 clues in the Lair of Dagon', () => {
    const table = inYhanthlei();
    for (const { id, flood, name } of table.board.locations)
      if (flood !== undefined && name !== "Y'ha-nthlei Sanctum")
        table.play({ type: 'ChangeFloodLevel', locationId: id, change: 'unflooded' });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: lairOfDagon,
      ignoreConnections: true,
    });
    table.play(gainClues(2, daisy));

    expect(
      rejectionOf(() => table.useCardAction(roland, table.state.act.current!, spendCluesAtDagon)),
    ).toMatchObject({ code: 'cardActionConditionUnmet' });
  });

  it('refuses to pool 1 clue of Roland in the Lair of Hydra with 1 of Daisy in the Lair of Dagon (our reading)', () => {
    const table = inYhanthlei();
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: lairOfHydra,
      ignoreConnections: true,
    });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: lairOfDagon,
      ignoreConnections: true,
    });
    table.play(gainClues(1, roland));
    table.play(gainClues(1, daisy));

    expect(
      rejectionOf(() => table.useCardAction(roland, table.state.act.current!, spendCluesAtHydra)),
    ).toMatchObject({ code: 'cardActionCostUnpaid' });
  });
});

describe('Into the Maelstrom city of the deep, further', () => {
  /** Roland moved to `location`. */
  function rolandTo(table: PlayTable, location: InstanceId): InstanceId {
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: location,
      ignoreConnections: true,
    });
    return location;
  }

  /** Each of the seven keys placed on the Gateway. */
  function allSevenKeysOnTheGateway(table: PlayTable): void {
    for (const key of ['blue', 'red', 'green', 'yellow', 'purple', 'black', 'white'] as const)
      table.play({ type: 'MoveKey', key, to: { kind: 'card', cardId: gateway } });
  }

  const harper = decisionId('intoTheMaelstrom.agentHarper');
  /** Act 2 v. I's first fast action, damage taken off an Ancient One. */
  const removeDamage = 0;
  /** The Lair of Dagon's only action, Flashback XIV. */
  const flashback = 0;
  const continueOrEscape = decisionId('intoTheMaelstrom.continue');

  it('lets Roland take 2 damage off the awake Dagon in his Lair to drain the Gateway', () => {
    const table = inYhanthlei([...ALL_FOUR_ENTRIES, story.dagonHasAwakened]);
    rolandTo(table, lairOfDagon);
    table.play(dealDamageTo(dagon, 3));

    table.useCardAction(roland, table.state.act.current!, removeDamage);
    table.answerOnly("Gateway to Y'ha-nthlei");

    expect(table.board.enemy(dagon).damage).toBe(1);
    expect(table.board.location(gateway).flood).toBeUndefined();
  });

  it('wakes both Ancient Ones as the act advances while agenda 3 is current', () => {
    const table = maelstromGame();
    table.doSetupByHand();
    table.play({ type: 'Advance', deck: 'agenda' });
    table.play({ type: 'Advance', deck: 'agenda' });

    table.play({ type: 'Advance', deck: 'act' });

    expect([hydra, dagon].map((id) => table.state.cards[id]!.code)).toEqual([
      codes.hydraAwakenedAndEnraged,
      codes.dagonAwakenedAndEnraged,
    ]);
  });

  it('gives Roland 1 horror in the Syzygy Chamber as the flood of another location rises', () => {
    const table = inYhanthlei();
    rolandTo(table, firstCopy(codes.syzygyChamber));

    table.play({ type: 'ChangeFloodLevel', locationId: gateway, change: 'increase' });
    table.takeWounds(roland, { horror: 1 });

    expect(table.board.investigator(roland).horror).toBe(1);
  });

  it('reads Flashback XIV in the Lair of Dagon once all seven keys lie on locations, records a stinging betrayal and, helping Agent Harper, opens City of the Deep (v. II) beside v. I', () => {
    const table = inYhanthlei([...ALL_FOUR_ENTRIES, story.theOrdersRitualWasDisrupted]);
    const lair = rolandTo(table, lairOfDagon);
    allSevenKeysOnTheGateway(table);

    table.useCardAction(roland, lair, flashback);
    table.answerDecision(harper, 'scenario.intoTheMaelstrom.agentHarper.help');

    expect(table.state.campaign?.story[story.memoriesRecovered]).toEqual({
      kind: 'list',
      entries: ['a stinging betrayal'],
    });
    expect(table.board.acts.map(({ name }) => name)).toEqual([
      'City of the Deep (v. I)',
      'City of the Deep (v. II)',
    ]);
  });

  it('refuses Flashback XIV while the Order’s ritual was not disrupted', () => {
    const table = inYhanthlei();
    const lair = rolandTo(table, lairOfDagon);
    allSevenKeysOnTheGateway(table);

    expect(rejectionOf(() => table.useCardAction(roland, lair, flashback))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('refuses Roland a second Flashback XIV in the game, once per game (our reading)', () => {
    const table = withSecondAct('help');

    expect(rejectionOf(() => table.useCardAction(roland, lairOfDagon, flashback))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });

  /** A game in the city with a second City of the Deep opened beside v. I by `answer`ing Flashback XIV. */
  function withSecondAct(answer: 'help' | 'defy', entries: readonly string[] = []): PlayTable {
    const table = inYhanthlei([...ALL_FOUR_ENTRIES, story.theOrdersRitualWasDisrupted, ...entries]);
    const lair = rolandTo(table, lairOfDagon);
    allSevenKeysOnTheGateway(table);
    table.useCardAction(roland, lair, flashback);
    table.answerDecision(harper, `scenario.intoTheMaelstrom.agentHarper.${answer}`);
    return table;
  }

  it('advances v. II once Roland takes the last clue of the Lairs and of the Vault of Riches with the purple key, and lets the lead keep playing for v. I', () => {
    const table = withSecondAct('help');
    const vault = firstCopy(codes.vaultOfRiches);
    table.play({ type: 'MoveKey', key: 'purple', to: { kind: 'card', cardId: vault } });
    for (const location of [lairOfHydra, lairOfDagon, vault]) {
      rolandTo(table, location);
      table.investigate(roland, { clues: table.board.location(location).clues });
    }

    table.answerDecision(continueOrEscape, 'scenario.intoTheMaelstrom.continue.continue');

    expect(codesIn(table.state, victoryDisplay)).toContain(codes.cityOfTheDeepTwo);
    expect(table.board.acts.map(({ name }) => name)).toEqual(['City of the Deep (v. I)']);
    expect(table.state.meta.resolution).toBeUndefined();
  });

  it('leaves v. II current while the Lair of Hydra is still unrevealed, though Roland took the last clue of the Lair of Dagon and the Vault (our reading)', () => {
    const table = withSecondAct('help');
    const vault = firstCopy(codes.vaultOfRiches);
    table.play({ type: 'MoveKey', key: 'purple', to: { kind: 'card', cardId: vault } });
    table.investigate(roland, { clues: table.board.location(lairOfDagon).clues });
    rolandTo(table, vault);
    table.investigate(roland, { clues: table.board.location(vault).clues });

    expect(table.board.location(lairOfHydra).revealed).toBe(false);
    expect(table.board.acts.map(({ name }) => name)).toEqual([
      'City of the Deep (v. I)',
      'City of the Deep (v. II)',
    ]);
  });

  it('advances v. III once the awake Dagon and Hydra each hold 4 damage per investigator, and goes on to R1 as the lead leaves', () => {
    const table = withSecondAct('defy', [story.dagonHasAwakened]);
    table.play({ type: 'FlipCard', cardId: hydra });
    table.play(dealDamageTo(hydra, 8));

    table.play(dealDamageTo(dagon, 8));
    table.answerDecision(continueOrEscape, 'scenario.intoTheMaelstrom.continue.escape');

    expect(codesIn(table.state, victoryDisplay)).toContain(codes.cityOfTheDeepThree);
    expect(table.state.meta.resolution).toBe('R1');
  });
});

describe('Into the Maelstrom resolutions', () => {
  /** The changes `outcome` proposes once the game `table` plays has ended. */
  function proposed(table: PlayTable, outcome: ScenarioOutcome): string[] {
    return proposedResolution(ctx, table.state, intoTheMaelstromResolutions, outcome);
  }

  const r1: ScenarioOutcome = { kind: 'resolution', id: INTO_THE_MAELSTROM_RESOLUTIONS.escaped };

  /** A change made to each of Roland and Daisy, listed once for each. */
  const forBoth = (change: string) => [change, change];

  /** A game in the city whose victory display holds the acts `acts`. */
  function withActsInTheVictoryDisplay(...acts: CardCode[]): PlayTable {
    const table = inYhanthlei();
    for (const act of acts)
      table.play({ type: 'MoveCard', cardId: firstCopy(act), to: victoryDisplay });
    return table;
  }

  it.each<{ second: CardCode; via: string; record: string }>([
    { second: codes.cityOfTheDeepTwo, via: 'R4', record: story.agentHarpersMissionIsComplete },
    { second: codes.cityOfTheDeepThree, via: 'R5', record: story.theRichesOfTheDeepAreLostForever },
  ])(
    'records the escape, gives 4 experience for both acts, 2 physical trauma, then goes through R2 and $via with 3 bonus experience, the campaign going on',
    ({ second, record }) => {
      expect(proposed(withActsInTheVictoryDisplay(codes.cityOfTheDeepOne, second), r1)).toEqual([
        `${story.escapedYhanthlei}: true`,
        ...forBoth('AwardXp 4'),
        ...forBoth('AddTrauma physical 2'),
        `${story.thePlotOfTheDeepOnesWasThwarted}: true`,
        `${record}: true`,
        ...forBoth('AwardXp 3'),
      ]);
    },
  );

  it('goes through R2 alone with only Shattering the Alignment in the victory display', () => {
    expect(proposed(withActsInTheVictoryDisplay(codes.cityOfTheDeepOne), r1)).toEqual([
      `${story.escapedYhanthlei}: true`,
      ...forBoth('AwardXp 2'),
      ...forBoth('AddTrauma physical 2'),
      `${story.thePlotOfTheDeepOnesWasThwarted}: true`,
    ]);
  });

  it.each<{ act: CardCode; via: string; record: string }>([
    {
      act: codes.cityOfTheDeepTwo,
      via: 'R3 and R6',
      record: story.agentHarpersMissionIsCompleteAtWhatCost,
    },
    {
      act: codes.cityOfTheDeepThree,
      via: 'R3 and R7',
      record: story.theRichesOfTheDeepAreDestroyedAtWhatCost,
    },
  ])(
    'goes through $via without Shattering the Alignment in the victory display: 2 mental trauma and the campaign won',
    ({ act, record }) => {
      expect(proposed(withActsInTheVictoryDisplay(act), r1)).toEqual([
        `${story.escapedYhanthlei}: true`,
        ...forBoth('AwardXp 2'),
        ...forBoth('AddTrauma physical 2'),
        `${story.theFloodHasBegun}: true`,
        `${record}: true`,
        ...forBoth('AddTrauma mental 2'),
        'EndCampaign',
      ]);
    },
  );

  it('kills every investigator and loses the campaign when no resolution was reached', () => {
    expect(proposed(inYhanthlei(), { kind: 'noResolution' })).toEqual([
      `${story.theDeepOnesHaveFloodedTheEarth}: true`,
      ...forBoth('MarkKilled'),
      'EndCampaign',
    ]);
  });
});
