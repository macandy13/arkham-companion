import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardSteps,
  instanceId,
  investigatorId,
  PlayTable,
  placeTokens,
  setAside,
  setFloodLevel,
  victoryDisplay,
  yes,
  type CardCode,
  type ChaosToken,
  type GameState,
  type Key,
  type ScenarioOutcome,
  type GridCell,
  type InstanceId,
  type ScenarioContext,
} from '@arkham/engine';
import {
  cellOn,
  codesIn,
  daisyMember,
  heldBy,
  makeCampaignLog,
  rejectionOf,
  resolutionSummary,
  rolandMember,
} from '@arkham/engine/test/utils';
import {
  aLightInTheFog,
  INNSMOUTH_MEMORIES,
  lightInTheFogResolutions,
  FALCON_POINT,
  INNSMOUTH_CODES,
  INNSMOUTH_STORY,
  LIGHT_IN_THE_FOG_CODES,
  LIGHT_IN_THE_FOG_RESOLUTIONS,
  lightInTheFogCards,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(lightInTheFogCards, zealotInvestigatorCards),
  scenario: aLightInTheFog,
};
const codes = LIGHT_IN_THE_FOG_CODES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const rolandAndDaisy = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];

/** The one copy of `code` in the game. */
const theCopy = (code: CardCode): InstanceId => instanceId(`${code}#1`);
const gatehouse = theCopy(codes.falconPointGatehouse);
const cliffside = theCopy(codes.falconPointCliffside);
const stairwell = theCopy(codes.lighthouseStairwell);
const cottage = theCopy(codes.lighthouseKeepersCottage);
const lanternRoom = theCopy(codes.lanternRoom);
const basement = theCopy(codes.upperDepths);
const holdingCells = theCopy(codes.holdingCells);
const oceiros = theCopy(codes.oceirosMarsh);
const moonRoom = theCopy(codes.theMoonRoom);
const shrineToHydra = theCopy(codes.shrineToHydra);
const sunkenArchives = theCopy(codes.sunkenArchives);
const deepOneNursery = theCopy(codes.deepOneNursery);
/** Holding Cells' one printed action, as the card action the engine offers a yellow-key holder. */
const breakTheBarsWithTheYellowKey = 1;

/**
 * Roland and Daisy with seed 1, a campaign game whose log holds `records`, with the campaign's
 * chaos bag `chaosBag` when given.
 */
function lighthouse(
  records: readonly string[] = [],
  { chaosBag }: { chaosBag?: ChaosToken[] } = {},
): PlayTable {
  return PlayTable.setUp(ctx, {
    seed: 1,
    investigators: rolandAndDaisy,
    campaign: makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      scenarioIds: [aLightInTheFog.id],
      story: Object.fromEntries(records.map((key) => [key, yes])),
      ...(chaosBag === undefined ? {} : { chaosBag }),
    }),
  });
}

/** The current agenda's instance. */
function theAgenda(table: PlayTable): InstanceId {
  const current = table.state.agenda.current;
  if (current === undefined) throw new Error('no agenda');
  return current;
}

/** The current act's instance. */
function theAct(table: PlayTable): InstanceId {
  const current = table.state.act.current;
  if (current === undefined) throw new Error('no act');
  return current;
}

/** The codes of the cards set aside. */
function setAsideCodes(table: PlayTable): string[] {
  return codesIn(table.state, setAside);
}

/** The cell of `location` on the Falcon Point map. */
function cellOf(table: PlayTable, location: InstanceId): GridCell {
  return cellOn(table.state, FALCON_POINT, location);
}

describe('A Light in the Fog setup', () => {
  it('puts the Gatehouse, Cliffside, Stairwell and Cottage on one row with the Lantern Room above the Stairwell, and Roland and Daisy at the Gatehouse', () => {
    const table = lighthouse();

    expect(
      [gatehouse, cliffside, stairwell, cottage, lanternRoom].map((id) => cellOf(table, id)),
    ).toEqual([
      cardSteps(0, 1),
      cardSteps(1, 1),
      cardSteps(2, 1),
      cardSteps(3, 1),
      cardSteps(2, 0),
    ]);
    expect([roland, daisy].map((id) => table.board.investigator(id).at)).toEqual([
      'Falcon Point Gatehouse',
      'Falcon Point Gatehouse',
    ]);
  });

  it('sets the lower locations, the nine Tidal Tunnels, Holding Cells, Oceiros Marsh, Worth His Salt and Taken Captive aside', () => {
    const table = lighthouse();

    expect(setAsideCodes(table).sort()).toEqual(
      [
        codes.upperDepths,
        codes.lowerDepths,
        codes.finalDepths,
        codes.shrineToHydra,
        codes.deepOneNursery,
        codes.theMoonRoom,
        codes.sunkenArchives,
        codes.pumpRoom,
        INNSMOUTH_CODES.underwaterCavern,
        INNSMOUTH_CODES.underwaterCavern,
        INNSMOUTH_CODES.tidalPool,
        INNSMOUTH_CODES.tidalPool,
        codes.holdingCells,
        codes.oceirosMarsh,
        codes.worthHisSalt,
        codes.worthHisSalt,
        codes.takenCaptive,
        codes.takenCaptive,
      ].sort(),
    );
  });

  it.each<{ records: string[]; doom: number }>([
    { records: [], doom: 0 },
    { records: [INNSMOUTH_STORY.reachedFalconPointAfterSunrise], doom: 1 },
    { records: [INNSMOUTH_STORY.theTideHasGrownStronger], doom: 1 },
    {
      records: [
        INNSMOUTH_STORY.reachedFalconPointAfterSunrise,
        INNSMOUTH_STORY.theTideHasGrownStronger,
      ],
      doom: 2,
    },
  ])('places $doom doom on agenda 1 when the log says $records', ({ records, doom }) => {
    const table = lighthouse(records);

    expect(table.board.agenda?.doom ?? 0).toBe(doom);
  });

  it('sets the white, black, blue, yellow and red keys aside face up and the purple and green face down', () => {
    const table = lighthouse();

    expect(table.board.keys.map(({ key, faceDown }) => [key, faceDown ?? false])).toEqual([
      ['white', false],
      ['black', false],
      ['blue', false],
      ['yellow', false],
      ['red', false],
      ['green', true],
      ['purple', true],
    ]);
  });
});

describe('A Light in the Fog connections', () => {
  it('connects the Gatehouse to every location of its row, and the Lantern Room only to the Stairwell', () => {
    const table = lighthouse();

    expect(table.board.connectedTo(gatehouse)).toEqual(
      expect.arrayContaining([cliffside, stairwell, cottage]),
    );
    expect(table.board.connectedTo(lanternRoom)).toEqual([stairwell]);
  });
});

describe('A Light in the Fog agenda 1 and act 1', () => {
  it('spawns Oceiros Marsh engaged with Roland with the blue key, puts the Lighthouse Basement below the Stairwell and skips to act 2 as Fog on the Bay advances', () => {
    const table = lighthouse();

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.board.enemy(oceiros)).toMatchObject({ engagedWith: roland });
    expect(table.board.keys.find(({ key }) => key === 'blue')?.place).toEqual({
      kind: 'card',
      cardId: oceiros,
    });
    expect(cellOf(table, basement)).toEqual(cardSteps(2, 2));
    expect(table.board.act?.name).toBe('Finding the Path');
  });

  it('moves the 4 doom on Fog on the Bay onto Unchanging as the Sea as it advances', () => {
    const table = lighthouse();
    table.play(placeTokens(theAgenda(table), 'doom', 4));

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.board.agenda).toMatchObject({ name: 'Unchanging as the Sea', doom: 4 });
  });

  it('spawns Oceiros Marsh exhausted in the Cottage and skips to agenda 2 with its doom as The Lighthouse advances', () => {
    const table = lighthouse([INNSMOUTH_STORY.theTideHasGrownStronger]);

    table.play({ type: 'Advance', deck: 'act' });

    expect(table.board.enemy(oceiros)).toMatchObject({
      at: "Lighthouse Keeper's Cottage",
      exhausted: true,
    });
    expect(table.board.agenda).toMatchObject({ name: 'Unchanging as the Sea', doom: 1 });
    expect(cellOf(table, basement)).toEqual(cardSteps(2, 2));
  });
});

/** The locations on the Falcon Point map in `row`, in card steps, left to right. */
function rowOf(table: PlayTable, row: number): InstanceId[] {
  const layout = table.state.board.maps[FALCON_POINT]?.layout ?? {};
  return Object.entries(layout)
    .filter(([, cell]) => cell.row === row * 3)
    .sort(([, a], [, b]) => a.column - b.column)
    .map(([id]) => instanceId(id));
}

/** Act 1 advanced, Oceiros exhausted in the Cottage, and the first investigation phase begun. */
function atTheBasement(table: PlayTable = lighthouse()): PlayTable {
  table.play({ type: 'Advance', deck: 'act' });
  table.nextPhase();
  return table;
}

describe('A Light in the Fog act 2 and the Lighthouse Basement', () => {
  it('refuses Roland a move into the Lighthouse Basement without the blue key', () => {
    const table = atTheBasement();
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: stairwell });
    table.startTurn(roland);

    expect(rejectionOf(() => table.moveTo(roland, basement))).toMatchObject({ code: 'restricted' });
  });

  it('lets Roland with the blue key into the Lighthouse Basement, which advances to act 3 with the Grottos and nine Tidal Tunnels below, Oceiros in the victory display and agenda 3', () => {
    const table = atTheBasement();
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: stairwell });
    table.play({ type: 'MoveKey', key: 'blue', to: heldBy(roland) });
    table.startTurn(roland);

    table.moveTo(roland, basement);

    expect(table.board.act?.name).toBe('Worshippers of the Deep');
    expect(table.board.agenda?.name).toBe('The Tide Rises');
    expect([2, 3, 4].map((row) => rowOf(table, row).length)).toEqual([4, 4, 4]);
    expect(rowOf(table, 3)[2]).toBe(theCopy(codes.lowerDepths));
    expect(rowOf(table, 4)[2]).toBe(theCopy(codes.finalDepths));
    expect(codesIn(table.state, victoryDisplay)).toContain(codes.oceirosMarsh);
  });
});

describe('A Light in the Fog captures', () => {
  /** Agenda 1 advanced: Oceiros engaged with Roland, agenda 2 current, Roland holding the red key. */
  function seizedLater(): PlayTable {
    const table = lighthouse();
    table.play({ type: 'Advance', deck: 'agenda' });
    table.play({ type: 'MoveKey', key: 'red', to: heldBy(roland) });
    return table;
  }

  it('captures Roland and Daisy into Holding Cells with the red key and skips to act 3 as Unchanging as the Sea advances, once', () => {
    const table = seizedLater();

    table.play({ type: 'Advance', deck: 'agenda' });
    // Oceiros leaves play with the blue key, set aside by the agenda: nobody caused it.
    table.answerOnly('keys to location');

    expect([roland, daisy].map((id) => table.board.investigator(id).captured)).toEqual([
      true,
      true,
    ]);
    expect([roland, daisy].map((id) => table.board.investigator(id).at)).toEqual([
      'Holding Cells',
      'Holding Cells',
    ]);
    expect(table.board.keys.find(({ key }) => key === 'red')?.place).toEqual({
      kind: 'card',
      cardId: holdingCells,
    });
    expect(table.board.agenda?.name).toBe('The Tide Rises');
    expect(table.board.act?.name).toBe('Worshippers of the Deep');
    expect(codesIn(table.state, setAside)).toContain(codes.oceirosMarsh);
  });

  it('captures Roland after Oceiros attacks him in the enemy phase, his red key on Holding Cells, which advances Unchanging as the Sea', () => {
    const table = seizedLater();
    table.nextPhase();
    table.startTurn(roland);
    table.endTurn(roland);
    table.startTurn(daisy);
    table.endTurn(daisy);

    table.nextPhase();
    table.resolveEnemyAttacks();
    // Agenda 2b sets Oceiros aside with the blue key: nobody caused him to leave play.
    table.answerOnly('keys to location');

    expect(table.board.investigator(roland).at).toBe('Holding Cells');
    expect(table.board.keys.find(({ key }) => key === 'red')?.place).toEqual({
      kind: 'card',
      cardId: holdingCells,
    });
    expect(table.board.agenda?.name).toBe('The Tide Rises');
  });
});

describe('A Light in the Fog keys as locations are revealed', () => {
  it('places the white key on the Lantern Room as Roland reveals it', () => {
    const table = lighthouse();
    table.nextPhase();
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: stairwell });
    table.startTurn(roland);

    table.moveTo(roland, lanternRoom);

    expect(table.board.keys.find(({ key }) => key === 'white')?.place).toEqual({
      kind: 'card',
      cardId: lanternRoom,
    });
  });
});

/** Act 2 advanced by Roland entering the Lighthouse Basement: act 3 and agenda 3 current. */
function inTheDepths(table: PlayTable = atTheBasement()): PlayTable {
  table.play({ type: 'MoveInvestigator', investigatorId: roland, to: stairwell });
  table.play({ type: 'MoveKey', key: 'blue', to: heldBy(roland) });
  table.startTurn(roland);
  table.moveTo(roland, basement);
  return table;
}

describe('A Light in the Fog agendas 3 and 4', () => {
  it('spawns Oceiros Marsh in the Upper Depths, moves Daisy there from the Gatehouse, removes Falcon Point and partially floods the bottom row as The Tide Rises advances', () => {
    const table = inTheDepths();

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.board.enemy(oceiros).at).toBe('Sunken Grotto');
    expect(table.board.investigator(daisy).at).toBe('Sunken Grotto');
    expect(
      [gatehouse, cliffside, stairwell, cottage, lanternRoom].map(
        (id) => table.state.cards[id]?.zone.kind,
      ),
    ).toEqual(['outOfGame', 'outOfGame', 'outOfGame', 'outOfGame', 'outOfGame']);
    expect(rowOf(table, 4).map((id) => table.board.location(id).flood)).toEqual([
      'partial',
      'partial',
      'partial',
      'partial',
    ]);
    expect(table.board.agenda?.name).toBe('Terror at Falcon Point');
  });

  it('raises the 4 bottommost floods and turns Terror at Falcon Point back over as it advances', () => {
    const table = inTheDepths();
    table.play({ type: 'Advance', deck: 'agenda' });

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(rowOf(table, 4).map((id) => table.board.location(id).flood)).toEqual([
      'full',
      'full',
      'full',
      'full',
    ]);
    expect(table.board.agenda?.name).toBe('Terror at Falcon Point');
    expect(table.state.meta.ended).toBeUndefined();
  });

  it('ends in R3 as Terror at Falcon Point advances with every location fully flooded', () => {
    const table = inTheDepths();
    table.play({ type: 'Advance', deck: 'agenda' });
    for (const location of table.board.locations)
      if (location.id !== holdingCells) table.play(setFloodLevel(location.id, 'full'));

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.state.meta.resolution).toBe(LIGHT_IN_THE_FOG_RESOLUTIONS.drowned);
  });
});

describe('A Light in the Fog captures in the depths', () => {
  it('captures Roland into Holding Cells with his red key when he fails Taken Captive, without advancing The Tide Rises', () => {
    const table = inTheDepths();
    table.play({ type: 'MoveKey', key: 'red', to: heldBy(roland) });

    const takenCaptive = table.drawEncounterCardOf(roland, codes.takenCaptive);
    table.resolveRevelation(takenCaptive);
    table.resolveTest('fail');

    expect(table.board.investigator(roland)).toMatchObject({ at: 'Holding Cells', captured: true });
    expect(table.board.keys.find(({ key }) => key === 'red')?.place).toEqual({
      kind: 'card',
      cardId: holdingCells,
    });
    expect(table.board.agenda?.name).toBe('The Tide Rises');
  });

  it('frees captured Roland as Daisy, in Holding Cells with him, passes its agility test', () => {
    const table = inTheDepths();
    const takenCaptive = table.drawEncounterCardOf(roland, codes.takenCaptive);
    table.resolveRevelation(takenCaptive);
    table.resolveTest('fail');
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: holdingCells,
      ignoreConnections: true,
    });
    table.endTurn(roland);
    table.startTurn(daisy);

    table.useCardAction(daisy, holdingCells);
    table.answerOnly('skill.agility');
    table.resolveTest('pass');

    expect(table.board.investigator(roland).captured).toBeFalsy();
  });

  it('frees captured Roland without a test as Daisy, holding the yellow key, breaks the bars', () => {
    const table = inTheDepths();
    const takenCaptive = table.drawEncounterCardOf(roland, codes.takenCaptive);
    table.resolveRevelation(takenCaptive);
    table.resolveTest('fail');
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: holdingCells,
      ignoreConnections: true,
    });
    table.play({ type: 'MoveKey', key: 'yellow', to: heldBy(daisy) });
    table.endTurn(roland);
    table.startTurn(daisy);

    table.useCardAction(daisy, holdingCells, breakTheBarsWithTheYellowKey);

    expect(table.board.investigator(roland).captured).toBeFalsy();
  });
});

describe('A Light in the Fog act 3', () => {
  it('places Daisy’s black key on the act as she resigns from the Gatehouse', () => {
    const table = inTheDepths();
    table.play({ type: 'MoveKey', key: 'black', to: heldBy(daisy) });
    table.endTurn(roland);
    table.startTurn(daisy);

    table.useCardAction(daisy, gatehouse);

    expect(table.board.keys.find(({ key }) => key === 'black')?.place).toEqual({
      kind: 'card',
      cardId: theAct(table),
    });
  });

  it('ends in R2 once Roland and Daisy both resigned from the Gatehouse', () => {
    const table = inTheDepths();
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: gatehouse,
      ignoreConnections: true,
    });
    table.useCardAction(roland, gatehouse);
    table.startTurn(daisy);

    table.useCardAction(daisy, gatehouse);

    expect(table.state.meta.resolution).toBe(LIGHT_IN_THE_FOG_RESOLUTIONS.intoTheWoods);
  });

  it('ends in R1 once Roland resigned from the unflooded Moon Room and Daisy from the Gatehouse', () => {
    const table = inTheDepths();
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: moonRoom,
      ignoreConnections: true,
    });
    table.play(setFloodLevel(moonRoom, 'unflooded'));
    table.useCardAction(roland, moonRoom);
    table.startTurn(daisy);

    table.useCardAction(daisy, gatehouse);

    expect(table.state.meta.resolution).toBe(LIGHT_IN_THE_FOG_RESOLUTIONS.throughTheMoonRoom);
  });
});

describe('A Light in the Fog depths locations', () => {
  /** Roland, holding `keys`, at the revealed `location` in the depths, in his turn. */
  function rolandAtRevealed(location: InstanceId, keys: readonly Key[] = []): PlayTable {
    const table = inTheDepths();
    table.play({ type: 'RevealLocation', locationId: location });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: location,
      ignoreConnections: true,
    });
    for (const key of keys) table.play({ type: 'MoveKey', key, to: heldBy(roland) });
    return table;
  }

  it('refuses Roland the resign at the fully flooded Moon Room', () => {
    const table = rolandAtRevealed(moonRoom);
    table.play(setFloodLevel(moonRoom, 'full'));

    expect(rejectionOf(() => table.useCardAction(roland, moonRoom))?.code).toBe(
      'cardActionConditionUnmet',
    );
  });

  it.each<{ keys: Key[]; shroud: number }>([
    { keys: [], shroud: 5 },
    { keys: ['green'], shroud: 2 },
  ])(
    'gives Shrine to Hydra shroud $shroud while Roland there holds the keys $keys',
    ({ keys, shroud }) => {
      const table = rolandAtRevealed(shrineToHydra, keys);

      expect(table.board.location(shrineToHydra)).toMatchObject({ shroud });
    },
  );

  it.each<{ flood: 'unflooded' | 'partial'; clues: number }>([
    { flood: 'unflooded', clues: 1 },
    { flood: 'partial', clues: 0 },
  ])(
    'gives Roland $clues clue for investigating the $flood Sunken Archives',
    ({ flood, clues }) => {
      const table = rolandAtRevealed(sunkenArchives);
      table.play(setFloodLevel(sunkenArchives, flood));

      table.investigate(roland, { result: 'pass' });

      expect(table.board.investigator(roland).clues).toBe(clues);
    },
  );

  it('fully floods the Sunken Archives and places the black key on it as Roland reveals it', () => {
    const table = rolandAtRevealed(sunkenArchives);

    expect([
      table.board.location(sunkenArchives).flood,
      table.board.keys.find(({ key }) => key === 'black')?.place,
    ]).toEqual(['full', { kind: 'card', cardId: sunkenArchives }]);
  });
});

describe('A Light in the Fog flashbacks', () => {
  it('lets Roland, holding the white key at the Cliffside, read Flashback XII once: its memory, the tablet out of the bag and 1 clue per investigator for the lead, though Daisy has resigned', () => {
    const table = lighthouse([], { chaosBag: ['0', 'cultist', 'tablet'] });
    table.nextPhase();
    table.play({ type: 'Resign', investigatorId: daisy, immediately: true });
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: cliffside });
    table.play({ type: 'MoveKey', key: 'white', to: heldBy(roland) });
    table.startTurn(roland);

    table.useCardAction(roland, cliffside);
    table.answerOnly(`scenario.aLightInTheFog.flashbackToken.tablet`);

    expect([
      table.state.campaign?.story[INNSMOUTH_STORY.memoriesRecovered],
      table.state.chaosBag,
      table.board.investigator(roland).clues,
    ]).toEqual([
      { kind: 'list', entries: [INNSMOUTH_MEMORIES.aConversationWithMrMoore] },
      ['0', 'cultist'],
      2,
    ]);
    expect(rejectionOf(() => table.useCardAction(roland, cliffside))?.code).toBe(
      'cardActionLimitReached',
    );
  });

  it('lets Roland, holding the purple key at the Deep One Nursery, read Flashback XIII: its memory and the cultist out of the bag, without clues', () => {
    const inDepths = inTheDepths(
      atTheBasement(lighthouse([], { chaosBag: ['0', 'cultist', 'tablet'] })),
    );
    inDepths.play({ type: 'RevealLocation', locationId: deepOneNursery });
    inDepths.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: deepOneNursery,
      ignoreConnections: true,
    });
    inDepths.play({ type: 'MoveKey', key: 'purple', to: heldBy(roland) });

    inDepths.useCardAction(roland, deepOneNursery);
    inDepths.answerOnly(`scenario.aLightInTheFog.flashbackToken.cultist`);

    expect([
      inDepths.state.campaign?.story[INNSMOUTH_STORY.memoriesRecovered],
      inDepths.state.chaosBag,
      inDepths.board.investigator(roland).clues,
    ]).toEqual([
      { kind: 'list', entries: [INNSMOUTH_MEMORIES.theLifecycleOfADeepOne] },
      ['0', 'tablet'],
      0,
    ]);
  });

  it('offers only the tokens still in the bag: the cultist alone once the tablet is gone, without asking', () => {
    const table = lighthouse([], { chaosBag: ['0', 'cultist'] });
    table.nextPhase();
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: cliffside });
    table.play({ type: 'MoveKey', key: 'white', to: heldBy(roland) });
    table.startTurn(roland);

    table.useCardAction(roland, cliffside);

    expect(table.state.chaosBag).toEqual(['0']);
  });
});

describe('A Light in the Fog resolutions', () => {
  /** The changes a resolution proposes once the game of `table` has ended with `outcome`, answering the key questions with `answers`. */
  function proposed(table: PlayTable, outcome: ScenarioOutcome, answers: number[]): string[] {
    const ended: GameState = { ...table.state, meta: { ...table.state.meta, ended: true } };
    const proposal = campaign.askResolution(ctx, ended, lightInTheFogResolutions, outcome, answers);
    return resolutionSummary(proposal?.kind === 'changes' ? proposal.changes : undefined);
  }
  const yesBlackNoRed = [0, 1];
  const noBlackYesRed = [1, 0];
  const prefix = 'scenario.aLightInTheFog.resolution';

  it('R1 has the players note the diving suits, then records the map of Y’ha-nthlei for the black key on the act and 2 experience each for Oceiros in the victory display', () => {
    expect(
      proposed(
        inTheDepths(),
        { kind: 'resolution', id: LIGHT_IN_THE_FOG_RESOLUTIONS.throughTheMoonRoom },
        yesBlackNoRed,
      ),
    ).toEqual([
      `${prefix}.divingSuit`,
      `${INNSMOUTH_STORY.possessAMapOfYhanthlei}: true`,
      `${prefix}.relics`,
      'AwardXp 2',
      'AwardXp 2',
      `${prefix}.doNotSpend`,
    ]);
  });

  it('R2 records the key to Y’ha-nthlei for the red key on the act and 2 experience each for Oceiros', () => {
    expect(
      proposed(
        inTheDepths(),
        { kind: 'resolution', id: LIGHT_IN_THE_FOG_RESOLUTIONS.intoTheWoods },
        noBlackYesRed,
      ),
    ).toEqual([
      `${INNSMOUTH_STORY.possessTheKeyToYhanthlei}: true`,
      `${prefix}.relics`,
      'AwardXp 2',
      'AwardXp 2',
      `${prefix}.doNotSpend`,
    ]);
  });

  it('R3 kills Roland and Daisy and loses the campaign', () => {
    expect(
      proposed(inTheDepths(), { kind: 'resolution', id: LIGHT_IN_THE_FOG_RESOLUTIONS.drowned }, []),
    ).toEqual(['MarkKilled', 'MarkKilled', 'EndCampaign']);
  });

  it.each<{ agenda: string; advances: number; expected: string[] }>([
    {
      agenda: 'The Tide Rises (agenda 3), R4: the keys and the experience',
      advances: 0,
      expected: [
        `${INNSMOUTH_STORY.possessAMapOfYhanthlei}: true`,
        `${prefix}.relics`,
        'AwardXp 2',
        'AwardXp 2',
        `${prefix}.doNotSpend`,
      ],
    },
    {
      agenda: 'Terror at Falcon Point (agenda 4), R3: each investigator killed',
      advances: 1,
      expected: ['MarkKilled', 'MarkKilled', 'EndCampaign'],
    },
  ])('no resolution under $agenda', ({ advances, expected }) => {
    const table = inTheDepths();
    for (let advance = 0; advance < advances; advance++)
      table.play({ type: 'Advance', deck: 'agenda' });

    expect(proposed(table, { kind: 'noResolution' }, yesBlackNoRed)).toEqual(expected);
  });
});
