import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  encounterDeck,
  keyPlace,
  gainClues,
  investigatorId,
  PlayTable,
  placeTokens,
  setAside,
  skillTestSuggestion,
  yes,
  victoryDisplay,
  type CardCode,
  type ChaosToken,
  type Difficulty,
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
  makeCampaignLog,
  proposedResolution,
  namesIn,
  rejectionOf,
  rolandMember,
} from '@arkham/engine/test/utils';
import {
  HALL_CELLS,
  INNSMOUTH_CODES,
  INNSMOUTH_MEMORIES,
  INNSMOUTH_STORY,
  LAIR_OF_DAGON_CODES,
  LAIR_OF_DAGON_RESOLUTIONS,
  lairOfDagonCards,
  lairOfDagonResolutions,
  ORDER_HALL,
  TIDAL_TUNNELS,
  theLairOfDagon,
  VANISHING_OF_ELINA_HARPER_CODES,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(lairOfDagonCards, zealotInvestigatorCards),
  scenario: theLairOfDagon,
};
const codes = LAIR_OF_DAGON_CODES;
const memories = INNSMOUTH_MEMORIES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const rolandAndDaisy = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];

const grandEntryway = firstCopy(codes.grandEntryway);
const foulCorridors = firstCopy(codes.foulCorridors);
const hallOfSilence = firstCopy(codes.hallOfSilence);
const hallOfBlood = firstCopy(codes.hallOfBlood);
const hallOfTheDeep = firstCopy(codes.hallOfTheDeep);
const hallOfLoyalty = firstCopy(codes.hallOfLoyalty);
const hallOfRebirth = firstCopy(codes.hallOfRebirth);
const doorway = firstCopy(codes.doorwayToTheDepths);
const lair = firstCopy(codes.lairOfDagon);
const zadok = firstCopy(VANISHING_OF_ELINA_HARPER_CODES.zadokAllen);
const dagonAsleep = firstCopy(codes.dagonDeepInSlumber);

/** The Grand Entryway's second action, after its resign. */
const unlockTheCaves = 1;
/** The only action of the Foul Corridors, the Hall of the Deep, the Doorway and each act. */
const onlyAction = 0;

/** Roland and Daisy with seed 1, a campaign game on `difficulty` whose Memories Recovered list `recovered`, the setup questions answered with `choices`. */
function lairGame(
  recovered: readonly string[] = [],
  {
    choices = {},
    difficulty = 'standard',
  }: { choices?: Record<string, string>; difficulty?: Difficulty } = {},
): PlayTable {
  return PlayTable.setUp(ctx, {
    seed: 1,
    investigators: rolandAndDaisy,
    choices,
    campaign: makeCampaignLog({
      difficulty,
      investigators: [rolandMember, daisyMember],
      scenarioIds: [theLairOfDagon.id],
      story: { [INNSMOUTH_STORY.memoriesRecovered]: { kind: 'list', entries: [...recovered] } },
    }),
  });
}

/** A game after a jailbreak whose underlined Suspect is Zadok Allen, plus `others` memories. */
function afterAJailbreak(...others: string[]): PlayTable {
  return lairGame([memories.aJailbreak, ...others], {
    choices: {
      'scenario.theLairOfDagon.setup.suspect.question':
        'scenario.theLairOfDagon.setup.suspect.zadokAllen',
    },
  });
}

/** `count` memories of no particular kind. */
const someMemories = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => `memory ${index + 1}`);

/** The number of `token` chaos tokens in the bag. */
function tokensInBag(table: PlayTable, token: 'bless' | 'curse'): number {
  return table.state.chaosBag.filter((each) => each === token).length;
}

describe('The Lair of Dagon setup', () => {
  it('puts the Third Floor Hall on top, the Foul Corridors between the Second Floor Halls and the Grand Entryway between the First Floor Halls, Roland and Daisy at the Grand Entryway', () => {
    const table = lairGame();

    expect(
      [
        hallOfSilence,
        hallOfRebirth,
        foulCorridors,
        hallOfLoyalty,
        hallOfBlood,
        grandEntryway,
        hallOfTheDeep,
      ].map((location) => cellOn(table.state, ORDER_HALL, location)),
    ).toEqual([
      HALL_CELLS.thirdFloor,
      HALL_CELLS.secondFloorLeft,
      HALL_CELLS.foulCorridors,
      HALL_CELLS.secondFloorRight,
      HALL_CELLS.firstFloorLeft,
      HALL_CELLS.grandEntryway,
      HALL_CELLS.firstFloorRight,
    ]);
    expect([roland, daisy].map((id) => table.board.investigator(id).at)).toEqual([
      'Grand Entryway',
      'Grand Entryway',
    ]);
  });

  it('sets the seven Tidal Tunnels, the Lair, Syzygy, Tidal Alignment, the statue, the Apostle and Dagon aside, and Thomas Dawson without a decision to stick together', () => {
    const table = lairGame();

    expect(codesIn(table.state, setAside).sort()).toEqual(
      [
        codes.doorwayToTheDepths,
        INNSMOUTH_CODES.underwaterCavern,
        INNSMOUTH_CODES.underwaterCavern,
        INNSMOUTH_CODES.tidalPool,
        INNSMOUTH_CODES.tidalPool,
        INNSMOUTH_CODES.undergroundRiver,
        INNSMOUTH_CODES.undergroundRiver,
        codes.lairOfDagon,
        INNSMOUTH_CODES.syzygy,
        INNSMOUTH_CODES.syzygy,
        INNSMOUTH_CODES.tidalAlignment,
        INNSMOUTH_CODES.tidalAlignment,
        codes.yhanthleiStatueCursed,
        codes.apostleOfDagon,
        codes.dagonDeepInSlumber,
        VANISHING_OF_ELINA_HARPER_CODES.thomasDawson,
      ].sort(),
    );
  });

  it('sets the black, blue, green, purple and red keys aside face up and the white and yellow face down, shuffled', () => {
    const table = lairGame();

    expect(table.board.keys.map(({ key, faceDown }) => [key, faceDown ?? false])).toEqual([
      ['black', false],
      ['blue', false],
      ['green', false],
      ['purple', false],
      ['red', false],
      ['yellow', true],
      ['white', true],
    ]);
  });

  it.each<{ count: number; bless: number; curse: number }>([
    { count: 4, bless: 5, curse: 0 },
    { count: 5, bless: 0, curse: 2 },
    { count: 7, bless: 0, curse: 2 },
    { count: 8, bless: 0, curse: 5 },
  ])(
    'adds $bless bless and $curse curse tokens for $count memories recovered',
    ({ count, bless, curse }) => {
      const table = lairGame(someMemories(count));

      expect([tokensInBag(table, 'bless'), tokensInBag(table, 'curse')]).toEqual([bless, curse]);
    },
  );

  it.each<{ recovered: string[]; agendas: CardCode[] }>([
    {
      recovered: [],
      agendas: [codes.theInitiationTwo, codes.whatLurksBelowTwo, codes.theRitualAdvances],
    },
    {
      recovered: [memories.anEncounterWithASecretCult, memories.aDecisionToStickTogether],
      agendas: [codes.theInitiationOne, codes.whatLurksBelowOne, codes.theRitualAdvances],
    },
  ])('plays agendas $agendas when the memories are $recovered', ({ recovered, agendas }) => {
    const table = lairGame(recovered);

    expect(codesIn(table.state, { kind: 'agendaDeck' })).toEqual(agendas);
  });

  it('builds the encounter deck without the set-aside Syzygy, Tidal Alignment and Tidal Tunnels, with the Dark Cult and Locked Doors', () => {
    const deck = namesIn(ctx.cards, lairGame().state, encounterDeck);

    expect(deck).not.toContain('Syzygy');
    expect(deck).not.toContain('Tidal Alignment');
    expect(deck).not.toContain('Underwater Cavern');
    expect(deck).toContain('Acolyte');
    expect(deck).toContain('Locked Door');
  });

  it('sets the underlined Suspect, Zadok Allen, aside after a jailbreak', () => {
    const table = afterAJailbreak();

    expect(codesIn(table.state, setAside)).toContain(VANISHING_OF_ELINA_HARPER_CODES.zadokAllen);
  });
});

describe('The Lair of Dagon reference card', () => {
  /** The change `token` makes to Roland's willpower test at the Grand Entryway. */
  function tokenChange(table: PlayTable, token: ChaosToken): number {
    const suggestion = skillTestSuggestion(
      ctx,
      table.state,
      { investigatorId: roland, skill: 'willpower', difficulty: 3, locationId: grandEntryway },
      { tokens: [token] },
    );
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each<{ difficulty: Difficulty; spent: Key[]; token: ChaosToken; change: number }>([
    { difficulty: 'standard', spent: [], token: 'skull', change: 0 },
    { difficulty: 'standard', spent: ['red', 'blue'], token: 'skull', change: -2 },
    { difficulty: 'hard', spent: ['red', 'blue'], token: 'skull', change: -4 },
    { difficulty: 'standard', spent: [], token: 'cultist', change: 0 },
    { difficulty: 'hard', spent: [], token: 'cultist', change: -2 },
    { difficulty: 'standard', spent: [], token: 'tablet', change: -3 },
    { difficulty: 'standard', spent: [], token: 'elderThing', change: -4 },
  ])(
    'reads the $token as $change on $difficulty with the keys $spent spent',
    ({ difficulty, spent, token, change }) => {
      const table = lairGame([], { difficulty });
      table.doSetupByHand();
      for (const key of spent) table.play({ type: 'MoveKey', key, to: { kind: 'spent' } });

      expect(tokenChange(table, token)).toBe(change);
    },
  );

  /** Roland's willpower test at the Grand Entryway, holding the red key, on `difficulty`. */
  function rolandTests(difficulty: Difficulty): PlayTable {
    const table = lairGame([], { difficulty });
    table.doSetupByHand();
    table.play({ type: 'MoveKey', key: 'red', to: heldBy(roland) });
    table.play({
      type: 'TestSkill',
      investigatorId: roland,
      cardId: grandEntryway,
      test: { skill: 'willpower', difficulty: 3 },
      onPass: [],
      onFail: [],
    });
    return table;
  }

  it('has Roland place his red key on the Grand Entryway as he fails with the tablet', () => {
    const table = rolandTests('standard');

    table.resolveTest('fail', { revealed: ['tablet'] });

    expect(keyPlace(table.state, 'red')).toEqual({ kind: 'card', cardId: grandEntryway });
  });

  it('has Roland place his red key on the Grand Entryway and take 1 damage as he passes with the tablet on Hard', () => {
    const table = rolandTests('hard');

    table.resolveTest('pass', { revealed: ['tablet'] });
    table.takeWounds(roland);

    expect(keyPlace(table.state, 'red')).toEqual({ kind: 'card', cardId: grandEntryway });
    expect(table.board.investigator(roland).damage).toBe(1);
  });

  it.each<{ difficulty: Difficulty; result: 'pass' | 'fail'; curses: number }>([
    { difficulty: 'standard', result: 'pass', curses: 0 },
    { difficulty: 'standard', result: 'fail', curses: 1 },
    { difficulty: 'hard', result: 'pass', curses: 2 },
  ])(
    'adds $curses curse tokens as Roland reveals the elder thing on $difficulty and the test is a $result',
    ({ difficulty, result, curses }) => {
      const table = rolandTests(difficulty);
      const before = tokensInBag(table, 'curse');

      table.resolveTest(result, { revealed: ['elderThing'] });

      expect(tokensInBag(table, 'curse') - before).toBe(curses);
    },
  );
});

/** Roland's first turn, both at the Grand Entryway with `clues` clues each. */
function rolandsTurn(recovered: readonly string[] = [], clues = 3): PlayTable {
  const table = lairGame(recovered);
  table.doSetupByHand();
  table.nextPhase();
  table.play(gainClues(clues, roland));
  table.play(gainClues(clues, daisy));
  table.startTurn(roland);
  return table;
}

describe('The Lair of Dagon act 1, The First Oath', () => {
  it('refuses Roland a move into the Third Floor Hall until the third floor is unlocked', () => {
    const table = rolandsTurn();
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: foulCorridors });

    expect(rejectionOf(() => table.moveTo(roland, hallOfSilence))).toMatchObject({
      code: 'restricted',
    });
  });

  it('lets Roland spend the black key at the Foul Corridors to unlock the third floor and move into the Third Floor Hall, whose purple key goes onto it as it is revealed', () => {
    const table = rolandsTurn();
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: foulCorridors });
    table.play({ type: 'MoveKey', key: 'black', to: heldBy(roland) });

    table.useCardAction(roland, foulCorridors, onlyAction);
    table.moveTo(roland, hallOfSilence);

    expect(table.board.investigator(roland).at).toBe('Hall of Silence');
    expect(keyPlace(table.state, 'black')).toEqual({ kind: 'spent' });
    expect(keyPlace(table.state, 'purple')).toEqual({ kind: 'card', cardId: hallOfSilence });
  });

  it('advances to act 2 as Roland and Daisy at the Grand Entryway spend the purple key and 6 clues', () => {
    const table = rolandsTurn([], 3);
    table.play({ type: 'MoveKey', key: 'purple', to: heldBy(daisy) });

    table.useCardAction(roland, grandEntryway, unlockTheCaves);

    expect(table.board.act?.name).toBe('The Second Oath');
    expect(keyPlace(table.state, 'purple')).toEqual({ kind: 'spent' });
    expect([roland, daisy].map((id) => table.board.investigator(id).clues)).toEqual([0, 0]);
  });

  it('waits with act 2 after the unlock until Daisy, the last investigator away, comes back to the Grand Entryway', () => {
    const table = rolandsTurn([], 6);
    table.play({ type: 'MoveKey', key: 'purple', to: heldBy(roland) });
    table.play({ type: 'MoveInvestigator', investigatorId: daisy, to: foulCorridors });
    table.useCardAction(roland, grandEntryway, unlockTheCaves);
    expect(table.board.act?.name).toBe('The First Oath');

    table.play({ type: 'MoveInvestigator', investigatorId: daisy, to: grandEntryway });

    expect(table.board.act?.name).toBe('The Second Oath');
  });

  it('lets Roland spend the blue key to discard the Stone Barrier attached to the Grand Entryway', () => {
    const table = rolandsTurn();
    const stoneBarrier = table.putOnTopOfEncounterDeck(codes.stoneBarrier);
    table.play({
      type: 'MoveCard',
      cardId: stoneBarrier,
      to: { kind: 'attachedTo', hostId: grandEntryway },
    });
    table.play({ type: 'MoveKey', key: 'blue', to: heldBy(roland) });

    table.useCardAction(roland, table.state.act.current!, onlyAction);

    expect(table.state.cards[stoneBarrier]?.zone).toEqual({ kind: 'encounterDiscard' });
    expect(keyPlace(table.state, 'blue')).toEqual({ kind: 'spent' });
  });

  it('gives the Suspect in play +1 health per investigator and takes its aloof away', () => {
    const table = afterAJailbreak(memories.anEncounterWithASecretCult);
    table.doSetupByHand();
    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.board.enemy(zadok)).toMatchObject({ health: 7, at: 'Third Floor Hall' });
    expect(table.board.enemyStats(zadok).keywords).not.toContainEqual({ name: 'aloof' });
  });
});

describe('The Lair of Dagon halls', () => {
  it('puts the red key on the Hall of Blood as Roland reveals it', () => {
    const table = rolandsTurn();

    table.moveTo(roland, hallOfBlood);

    expect(keyPlace(table.state, 'red')).toEqual({ kind: 'card', cardId: hallOfBlood });
  });

  it('gives Roland 1 horror as he fails to investigate the Hall of Blood', () => {
    const table = rolandsTurn();
    table.moveTo(roland, hallOfBlood);

    table.investigate(roland, { result: 'fail' });
    table.takeWounds(roland);

    expect(table.board.investigator(roland).horror).toBe(1);
  });

  it('floods the Hall of the Deep one level as Roland reveals it', () => {
    const table = rolandsTurn();

    table.moveTo(roland, hallOfTheDeep);

    expect(table.state.cards[hallOfTheDeep]?.flood).toBe('partial');
  });

  it('engages the Apostle of Dagon with Roland, carrying the black key, as he reveals the Hall of Rebirth', () => {
    const table = rolandsTurn();
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: foulCorridors });

    table.moveTo(roland, hallOfRebirth);

    const apostle = firstCopy(codes.apostleOfDagon);
    expect(table.board.enemy(apostle)).toMatchObject({ engagedWith: roland });
    expect(keyPlace(table.state, 'black')).toEqual({ kind: 'card', cardId: apostle });
  });

  it("puts the Y'ha-nthlei Statue into Roland's play area as he spends the red key at the Hall of the Deep", () => {
    const table = rolandsTurn();
    table.moveTo(roland, hallOfTheDeep);
    table.play({ type: 'MoveKey', key: 'red', to: heldBy(roland) });

    table.useCardAction(roland, hallOfTheDeep, onlyAction);

    expect(table.state.cards[firstCopy(codes.yhanthleiStatueCursed)]?.zone).toEqual({
      kind: 'playArea',
      investigatorId: roland,
    });
  });

  it('adds 2 curse tokens as a Cerenerian Deep One Roland draws engages him', () => {
    const table = rolandsTurn();
    const before = tokensInBag(table, 'curse');

    const deepOne = table.drawEncounterCardOf(roland, codes.cerenerianDeepOne);

    expect(table.board.enemy(deepOne)).toMatchObject({ engagedWith: roland });
    expect(tokensInBag(table, 'curse') - before).toBe(2);
  });
});

/** Roland and Daisy in the caves with `clues` clues each: act 1 advanced, Roland's turn at the Grand Entryway. */
function inTheCaves(recovered: readonly string[] = [], clues = 3): PlayTable {
  const table = rolandsTurn(recovered, clues);
  table.play({ type: 'Advance', deck: 'act' });
  return table;
}

describe('The Lair of Dagon act 1b, Secrecy', () => {
  it('leaves the Grand Entryway and seven Tidal Tunnels round it, connected to it', () => {
    const table = inTheCaves();

    expect(table.board.locations.map(({ name }) => name).sort()).toEqual([
      'Grand Entryway',
      ...Array(7).fill('Tidal Tunnel'),
    ]);
    expect(
      table.board
        .connectedTo(grandEntryway)
        .map((id) => table.state.cards[id]?.code)
        .sort(),
    ).toEqual([...TIDAL_TUNNELS].sort());
  });

  it('adds the revealed Hall of the Deep, cleared of clues, to the victory display and removes the other halls from the game', () => {
    const table = rolandsTurn();
    table.moveTo(roland, hallOfTheDeep);
    table.play({
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: hallOfTheDeep, token: 'clue', delta: -2 },
    });
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: grandEntryway });

    table.play({ type: 'Advance', deck: 'act' });

    expect(
      [hallOfTheDeep, hallOfBlood, hallOfLoyalty].map((id) => table.state.cards[id]?.zone.kind),
    ).toEqual(['victoryDisplay', 'outOfGame', 'outOfGame']);
  });

  it('floods each location one level and shuffles Syzygy and Tidal Alignment into the encounter deck', () => {
    const table = inTheCaves();

    expect(table.state.cards[grandEntryway]?.flood).toBe('partial');
    expect(codesIn(table.state, setAside)).not.toContain(INNSMOUTH_CODES.syzygy);
    expect(codesIn(table.state, setAside)).not.toContain(INNSMOUTH_CODES.tidalAlignment);
  });

  it('removes from the game the Zadok Allen that a jailbreak and The Initiation (v. I) brought into play with the blue key', () => {
    const table = afterAJailbreak(memories.anEncounterWithASecretCult);
    table.doSetupByHand();
    table.play({ type: 'Advance', deck: 'agenda' });
    expect(table.state.cards[zadok]?.zone).toEqual({
      kind: 'atLocation',
      locationId: hallOfSilence,
    });
    expect(keyPlace(table.state, 'blue')).toEqual({ kind: 'card', cardId: zadok });

    table.play({ type: 'Advance', deck: 'act' });

    expect(table.state.cards[zadok]?.zone.kind).toBe('outOfGame');
  });
});

describe('The Lair of Dagon act 2, The Second Oath', () => {
  it('places the green key on the Grand Entryway, the location with the most clues, as the Doorway to the Depths is revealed', () => {
    const table = inTheCaves();
    table.play(placeTokens(grandEntryway, 'clue', 2));

    table.moveTo(roland, doorway);

    expect(keyPlace(table.state, 'green')).toEqual({ kind: 'card', cardId: grandEntryway });
  });

  it('advances to act 3 as Roland and Daisy at the Doorway spend the green key and 6 clues, putting the Lair of Dagon into play fully flooded with Dagon asleep in it and 5 curse tokens in the bag under agenda 2', () => {
    const table = inTheCaves();
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: doorway });
    table.play({ type: 'MoveInvestigator', investigatorId: daisy, to: doorway });
    table.play({ type: 'MoveKey', key: 'green', to: heldBy(roland) });
    table.play({ type: 'Advance', deck: 'agenda' });
    const cursesBefore = tokensInBag(table, 'curse');

    table.useCardAction(roland, doorway, onlyAction);

    expect(table.board.act?.name).toBe('The Third Oath');
    expect(table.state.cards[lair]).toMatchObject({ zone: { kind: 'location' }, flood: 'full' });
    expect(table.state.cards[dagonAsleep]?.zone).toEqual({
      kind: 'atLocation',
      locationId: lair,
    });
    expect(tokensInBag(table, 'curse') - cursesBefore).toBe(5);
  });

  it('adds 10 curse tokens as it advances under agenda 1', () => {
    const table = inTheCaves();
    const cursesBefore = tokensInBag(table, 'curse');

    table.play({ type: 'Advance', deck: 'act' });

    expect(tokensInBag(table, 'curse') - cursesBefore).toBe(10);
  });
});

/** Roland and Daisy at the Lair of Dagon with `clues` clues each: acts 1 and 2 advanced, Roland's turn. */
function atTheLair(clues = 3): PlayTable {
  const table = inTheCaves([], clues);
  table.play({ type: 'Advance', deck: 'act' });
  for (const investigatorId of [roland, daisy]) {
    table.play({ type: 'MoveInvestigator', investigatorId, to: doorway });
    table.play({ type: 'MoveInvestigator', investigatorId, to: lair });
  }
  return table;
}

describe('The Lair of Dagon act 3, The Third Oath', () => {
  it("lets Roland pass the Lair of Dagon's willpower test to place 1 of his clues on the act, and spend the red key for 1 more", () => {
    const table = atTheLair(3);
    table.play({ type: 'MoveKey', key: 'red', to: heldBy(roland) });

    table.useCardAction(roland, lair);
    table.answerOnly('skill.willpower');
    table.resolveTest('pass');
    table.answerOnly('keys.spend.red');

    expect(table.state.cards[table.state.act.current!]?.tokens.clue).toBe(2);
    expect(table.board.investigator(roland).clues).toBe(1);
  });

  it("records that the Order's ritual was disrupted and Dagon still slumbers, and ends in R1, once 6 clues are on the act", () => {
    const table = atTheLair();
    const act = table.state.act.current!;

    table.play(placeTokens(act, 'clue', 6));

    expect(table.state.campaign?.story).toMatchObject({
      [INNSMOUTH_STORY.theOrdersRitualWasDisrupted]: yes,
      [INNSMOUTH_STORY.dagonStillSlumbers]: yes,
    });
    expect(table.state.campaign?.story[INNSMOUTH_STORY.dagonHasAwakened]).toBeUndefined();
    expect(table.state.meta.resolution).toBe(LAIR_OF_DAGON_RESOLUTIONS.captured);
  });

  it('records that Dagon has awakened instead once he is awake', () => {
    const table = atTheLair();
    table.play({ type: 'FlipCard', cardId: dagonAsleep });

    table.play(placeTokens(table.state.act.current!, 'clue', 6));

    expect(table.state.campaign?.story).toMatchObject({
      [INNSMOUTH_STORY.theOrdersRitualWasDisrupted]: yes,
      [INNSMOUTH_STORY.dagonHasAwakened]: yes,
    });
    expect(table.state.campaign?.story[INNSMOUTH_STORY.dagonStillSlumbers]).toBeUndefined();
  });

  it('lets Roland spend the blue key to take 1 resource off Dagon asleep, whom he cannot attack', () => {
    const table = atTheLair();
    table.play({ type: 'MoveKey', key: 'blue', to: heldBy(roland) });
    table.play({
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: dagonAsleep, token: 'resource', delta: 2 },
    });

    table.useCardAction(roland, dagonAsleep);

    expect(table.state.cards[dagonAsleep]?.tokens.resource).toBe(1);
    expect(rejectionOf(() => table.fight(roland, dagonAsleep))).toMatchObject({
      code: 'enemyCannotBeAttacked',
    });
  });

  it('leaves Dagon asleep unengaged with Roland in his lair and refuses to let Roland engage him', () => {
    const table = atTheLair();

    expect(table.board.enemy(dagonAsleep).engagedWith).toBeUndefined();
    expect(rejectionOf(() => table.engage(roland, dagonAsleep))).toMatchObject({
      code: 'enemyCannotBeEngaged',
    });
  });

  it('gives Dagon awake 6 + 6 per investigator health, 18 for Roland and Daisy', () => {
    const table = atTheLair();

    table.play({ type: 'FlipCard', cardId: dagonAsleep });

    expect(table.board.enemy(dagonAsleep)).toMatchObject({ name: 'Dagon', health: 18 });
  });
});

describe('The Lair of Dagon agendas', () => {
  it('adds 2 curse tokens and has the lead spawn the Wizard of the Order from the encounter deck in the Foul Corridors, next to him, as The Initiation (v. I) advances without a jailbreak', () => {
    const table = rolandsTurn([memories.anEncounterWithASecretCult]);
    const cursesBefore = tokensInBag(table, 'curse');

    table.play({ type: 'Advance', deck: 'agenda' });
    table.answerOnly('Wizard of the Order');
    table.answerOnly('Foul Corridors');

    expect(tokensInBag(table, 'curse') - cursesBefore).toBe(2);
    expect(table.board.enemies.map(({ name, at }) => [name, at])).toEqual([
      ['Wizard of the Order', 'Foul Corridors'],
    ]);
  });

  it('removes 2 curse tokens and spawns Zadok Allen exhausted in the unrevealed Third Floor Hall as The Initiation (v. II) advances after a jailbreak', () => {
    const table = afterAJailbreak(...someMemories(5));
    table.doSetupByHand();
    const cursesBefore = tokensInBag(table, 'curse');

    table.play({ type: 'Advance', deck: 'agenda' });

    expect([cursesBefore, tokensInBag(table, 'curse')]).toEqual([2, 0]);
    expect(table.board.enemy(zadok)).toMatchObject({ at: 'Third Floor Hall', exhausted: true });
  });

  it('spawns Zadok Allen at the Grand Entryway once no Third Floor location is in play', () => {
    const table = afterAJailbreak();
    table.doSetupByHand();
    table.play({ type: 'RemoveLocation', locationId: hallOfSilence });

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.board.enemy(zadok)).toMatchObject({ at: 'Grand Entryway' });
  });

  it('adds 4 curse tokens as What Lurks Below (v. I) advances', () => {
    const table = rolandsTurn([memories.aDecisionToStickTogether]);
    table.play({ type: 'Advance', deck: 'agenda' });
    const cursesBefore = tokensInBag(table, 'curse');

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(tokensInBag(table, 'curse') - cursesBefore).toBe(4);
  });

  it('hands the set-aside Thomas Dawson to Daisy and removes the 3 curse tokens left of the 4 to remove as What Lurks Below (v. II) advances', () => {
    const table = rolandsTurn(someMemories(8));
    table.play({ type: 'Advance', deck: 'agenda' });
    const cursesBefore = tokensInBag(table, 'curse');

    table.play({ type: 'Advance', deck: 'agenda' });
    table.answerOnly('Daisy Walker');

    expect([cursesBefore, tokensInBag(table, 'curse')]).toEqual([3, 0]);
    expect(
      table.state.cards[firstCopy(VANISHING_OF_ELINA_HARPER_CODES.thomasDawson)]?.zone,
    ).toEqual({ kind: 'playArea', investigatorId: daisy });
  });

  it('defeats Roland and Daisy with 1 mental trauma each, records that Dagon has awakened and ends in R1 as The Ritual Advances advances', () => {
    // With Dawson already in play, What Lurks Below is v. I and asks no one to take him.
    const table = rolandsTurn([memories.aDecisionToStickTogether]);
    table.play({ type: 'Advance', deck: 'agenda' });
    table.play({ type: 'Advance', deck: 'agenda' });

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.state.investigators.map(({ status, defeat }) => ({ status, defeat }))).toEqual([
      { status: 'defeated', defeat: { cause: 'cardEffect', trauma: 'mental' } },
      { status: 'defeated', defeat: { cause: 'cardEffect', trauma: 'mental' } },
    ]);
    expect(table.state.campaign?.story[INNSMOUTH_STORY.dagonHasAwakened]).toEqual(yes);
    expect(table.state.meta.resolution).toBe(LAIR_OF_DAGON_RESOLUTIONS.captured);
  });
});

describe('The Lair of Dagon resolutions', () => {
  /** The changes `outcome` proposes once the game `table` plays has ended, Oceiros answered with `answer`. */
  function proposed(table: PlayTable, outcome: ScenarioOutcome, answer: number): string[] {
    return proposedResolution(ctx, table.state, lairOfDagonResolutions, outcome, [answer]);
  }

  const r1: ScenarioOutcome = { kind: 'resolution', id: LAIR_OF_DAGON_RESOLUTIONS.captured };

  it.each<{ answer: number; told: string; token: string }>([
    { answer: 0, told: 'nothing', token: 'elderThing' },
    { answer: 1, told: 'a lie', token: 'tablet' },
    { answer: 2, told: 'everything', token: 'cultist' },
  ])(
    'adds a $token token for the campaign in R1 when Oceiros is told $told',
    ({ answer, token }) => {
      expect(proposed(lairGame(), r1, answer)).toEqual([
        'scenario.theLairOfDagon.resolution.doNotSpend',
        `AddChaosToken ${token}`,
      ]);
    },
  );

  it('records that the gatekeeper has been defeated in R1 after a jailbreak with Zadok Allen in the victory display', () => {
    const table = afterAJailbreak();
    table.doSetupByHand();
    table.play({ type: 'MoveCard', cardId: zadok, to: victoryDisplay });

    expect(proposed(table, r1, 0)).toContain(
      `${INNSMOUTH_STORY.theGatekeeperHasBeenDefeated}: true`,
    );
  });

  it('records that Dagon has awakened before R1 when no resolution was reached', () => {
    expect(proposed(lairGame(), { kind: 'noResolution' }, 0)).toEqual([
      `${INNSMOUTH_STORY.dagonHasAwakened}: true`,
      'scenario.theLairOfDagon.resolution.doNotSpend',
      'AddChaosToken elderThing',
    ]);
  });
});
