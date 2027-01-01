import { describe, expect, it } from 'vitest';
import { permutationsOf } from '@arkham/util';
import {
  campaign,
  encounterDeck,
  encounterDiscard,
  skillTestSuggestion,
  cardDbWith,
  decisionId,
  gainClues,
  GRID_CELLS_PER_CARD,
  instanceId,
  investigatorId,
  outOfGame,
  PlayTable,
  removeTokens,
  scenarioDeck,
  setAside,
  victoryDisplay,
  yes,
  type CardCode,
  type ChaosToken,
  type Difficulty,
  type Command,
  type GridCell,
  type InstanceId,
  type InvestigatorId,
  type Key,
  type ScenarioContext,
  type ScenarioOutcome,
} from '@arkham/engine';
import {
  daisyMember,
  makeCampaignLog,
  namesIn,
  rejectionOf,
  resolutionSummary,
  rolandMember,
} from '@arkham/engine/test/utils';
import {
  CHURNING_WATERS_CELL,
  DEVIL_REEF_CODES,
  DRAGGED_UNDER_DECISION,
  DEVIL_REEF_MEMORIES,
  DEVIL_REEF_RESOLUTIONS,
  INNSMOUTH_MEMORIES,
  INNSMOUTH_STORY,
  ISLAND_CELLS,
  THE_REEF,
  devilReef,
  devilReefCards,
  devilReefResolutions,
  tidalTunnelDeck,
  unfathomableDepthsDeck,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(devilReefCards, zealotInvestigatorCards),
  scenario: devilReef,
};
const codes = DEVIL_REEF_CODES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const churningWaters = instanceId(`${codes.churningWaters}#1`);
const fishingVessel = instanceId(`${codes.fishingVessel}#1`);
const lonelyIsle = instanceId(`${codes.lonelyIsle}#1`);
const hiddenCove = instanceId(`${codes.hiddenCove}#1`);
const waveWornIsland = instanceId(`${codes.waveWornIsland}#1`);
const saltMarshes = instanceId(`${codes.saltMarshes}#1`);
const blackReef = instanceId(`${codes.blackReef}#1`);
const reefOfMysteries = instanceId(`${codes.reefOfMysteries}#1`);
const terrorOne = instanceId(`${codes.theTerrorOne}#1`);
const terrorTwo = instanceId(`${codes.theTerrorTwo}#1`);
/** The version of each Unfathomable Depths that seed 1 keeps; the other one is not in the game. */
const grottoB = instanceId(`${codes.deepOneGrottoB}#1`);
const ruinsB = instanceId(`${codes.cyclopeanRuinsB}#1`);
const templeA = instanceId(`${codes.templeOfTheUnionA}#1`);
const headdress = instanceId(`${codes.headdressOfYhanthlei}#1`);
const hideawayWhite = instanceId(`${codes.bootleggersHideawayWhite}#1`);
const hideawayBlack = instanceId(`${codes.bootleggersHideawayBlack}#1`);
const huntingDeepOne = instanceId(`${codes.huntingDeepOne}#1`);
const shapesInTheWater = instanceId(`${codes.shapesInTheWater}#1`);
const draggedUnder = instanceId(`${codes.draggedUnder}#1`);
const setupKey = 'scenario.devilReef.setup';
const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };
/** A free place far below the islands and left of Churning Waters, for a location the tests bring into play or move there by hand. */
const farBelow: GridCell = { column: 0, row: 12 * GRID_CELLS_PER_CARD };
/** A free place far above the islands and right of Churning Waters, where an island's cards grow up and to the right. */
const farAboveRight: GridCell = { column: 12 * GRID_CELLS_PER_CARD, row: GRID_CELLS_PER_CARD };

/** Answers the by-hand setup steps for Elina Harper and Thomas Dawson as done. */
function withPlayerCardsSorted(table: PlayTable): PlayTable {
  for (const step of ['removeElina', 'dawsonInDeck']) {
    table.answerDecision(decisionId(`setupByHand:${setupKey}.${step}`), 'setup by hand done');
  }
  return table;
}

/** Roland's and Daisy's game on Standard once setup has run with seed 1, outside a campaign. */
function started(): PlayTable {
  return withPlayerCardsSorted(PlayTable.setUp(ctx, { seed: 1, investigators }));
}

/** Roland's and Daisy's game in a campaign whose Memories Recovered list `memories`. */
function remembering(...memories: string[]): PlayTable {
  return withPlayerCardsSorted(
    PlayTable.setUp(ctx, {
      seed: 1,
      investigators,
      campaign: makeCampaignLog({
        investigators: [rolandMember, daisyMember],
        scenarioIds: [devilReef.id],
        story: { [INNSMOUTH_STORY.memoriesRecovered]: { kind: 'list', entries: memories } },
      }),
    }),
  );
}

/** Starts the first investigation phase with Roland's turn. */
function rolandsTurn(table: PlayTable): void {
  table.nextPhase();
  table.startTurn(roland);
}

/** Gives `investigator` the `key` by hand, as if they had taken it. */
function holdKey(table: PlayTable, key: Key, investigator: InvestigatorId): void {
  table.play({ type: 'MoveKey', key, to: { kind: 'investigator', investigatorId: investigator } });
}

/** Puts `location` into play at `cell` of the reef by hand and reveals it. */
function revealedAt(table: PlayTable, location: InstanceId, cell: GridCell): void {
  table.play({ type: 'PutLocationIntoPlay', locationId: location, mapId: THE_REEF, at: cell });
  table.play({ type: 'RevealLocation', locationId: location });
}

/** Roland, out of the Fishing Vessel, moved to `location` by hand. */
function rolandAt(table: PlayTable, location: InstanceId): void {
  table.leaveVehicle(roland);
  table.play({
    type: 'MoveInvestigator',
    investigatorId: roland,
    to: location,
    ignoreConnections: true,
  });
}

/** The cell of `location` on the reef. */
function cellOf(table: PlayTable, location: InstanceId): GridCell {
  const cell = table.state.board.maps[THE_REEF]?.layout[location];
  if (!cell) throw new Error(`${location} is not on the reef`);
  return cell;
}

/** The cell one card step to the left, right, above or below `cell`. */
function beside(cell: GridCell, side: 'left' | 'right' | 'above' | 'below'): GridCell {
  const step = GRID_CELLS_PER_CARD;
  if (side === 'below') return { column: cell.column, row: cell.row + step };
  if (side === 'above') return { column: cell.column, row: cell.row - step };
  return { column: cell.column + (side === 'left' ? -step : step), row: cell.row };
}

/** The name of the location at `cell` of the reef, unrevealed or not; none for a free place. */
function nameAt(table: PlayTable, cell: GridCell): string | undefined {
  const layout = table.state.board.maps[THE_REEF]?.layout ?? {};
  const found = Object.entries(layout).find(
    ([, at]) => at.column === cell.column && at.row === cell.row,
  );
  return found === undefined ? undefined : table.board.location(instanceId(found[0])).name;
}

/** The code of `card`. */
function codeOf(table: PlayTable, card: InstanceId): CardCode | undefined {
  return table.state.cards[card]?.code;
}

describe('Devil Reef setup', () => {
  it('puts Roland and Daisy in the Fishing Vessel at fully flooded Churning Waters', () => {
    const table = started();

    expect([
      table.state.investigators.map(({ locationId }) => locationId),
      table.state.investigators.map(({ vehicle }) => vehicle),
      table.board.location(churningWaters).flood,
      cellOf(table, churningWaters),
    ]).toEqual([
      [churningWaters, churningWaters],
      [fishingVessel, fishingVessel],
      'full',
      CHURNING_WATERS_CELL,
    ]);
  });

  it('puts the five islands unrevealed in the island places round Churning Waters, two above and three below', () => {
    const table = started();
    const islands = [lonelyIsle, hiddenCove, waveWornIsland, saltMarshes, blackReef];

    expect([
      islands.map((island) => table.board.location(island).revealed),
      islands
        .map((island) => cellOf(table, island))
        .sort((one, other) => one.row - other.row || one.column - other.column),
    ]).toEqual([[false, false, false, false, false], ISLAND_CELLS]);
  });

  it('sets the purple, white and black keys aside face up and the other four face down', () => {
    const table = started();

    expect([
      [table.state.keys?.purple, table.state.keys?.white, table.state.keys?.black],
      [...(table.state.faceDownKeys ?? [])].sort(),
    ]).toEqual([
      [{ kind: 'setAside' }, { kind: 'setAside' }, { kind: 'setAside' }],
      ['blue', 'green', 'red', 'yellow'],
    ]);
  });

  it('shuffles the Flooded Caverns and both Bootlegger’s Hideaways into the Tidal Tunnel deck', () => {
    expect(namesIn(ctx.cards, started().state, scenarioDeck(tidalTunnelDeck)).sort()).toEqual([
      "Bootlegger's Hideaway",
      "Bootlegger's Hideaway",
      'Tidal Pool',
      'Tidal Pool',
      'Underground River',
      'Underground River',
      'Underwater Cavern',
      'Underwater Cavern',
    ]);
  });

  it('keeps one Deep One Grotto, one Cyclopean Ruins and one Temple of the Union in the Unfathomable Depths deck', () => {
    expect(
      namesIn(ctx.cards, started().state, scenarioDeck(unfathomableDepthsDeck)).sort(),
    ).toEqual(['Cyclopean Ruins', 'Deep One Grotto', 'Temple of the Union']);
  });

  it('sets the Waveworn Idol, the Awakened Mantle and the Headdress of Y’ha-nthlei aside', () => {
    expect(
      namesIn(ctx.cards, started().state, setAside).filter((name) =>
        ['Waveworn Idol', 'Awakened Mantle', "Headdress of Y'ha-nthlei"].includes(name),
      ),
    ).toHaveLength(3);
  });

  it('plays agenda 1 v. II with its Terror set aside when no battle with a horrifying devil is remembered', () => {
    const table = started();

    expect([
      codeOf(table, table.board.agenda!.id),
      table.state.cards[terrorTwo]?.zone,
      table.state.cards[terrorOne],
    ]).toEqual([codes.secretsOfTheSeaTwo, setAside, undefined]);
  });

  it('plays agenda 1 v. I with its Terror set aside after a battle with a horrifying devil', () => {
    const table = remembering(INNSMOUTH_MEMORIES.aBattleWithAHorrifyingDevil);

    expect([codeOf(table, table.board.agenda!.id), table.state.cards[terrorOne]?.zone]).toEqual([
      codes.secretsOfTheSeaOne,
      setAside,
    ]);
  });
});

describe('Devil Reef islands', () => {
  /** The game with `island` moved to `place` before anything is revealed. */
  function startedWith(island: InstanceId, place: GridCell): PlayTable {
    const table = started();
    table.play({ type: 'MoveLocationOnMap', locationId: island, at: place });
    return table;
  }

  it.each<{ island: string; location: InstanceId; sides: ('left' | 'right' | 'below')[] }>([
    { island: 'Lonely Isle', location: lonelyIsle, sides: ['left', 'right'] },
    { island: 'Hidden Cove', location: hiddenCove, sides: ['below'] },
    { island: 'Waveworn Island', location: waveWornIsland, sides: ['left', 'right'] },
    { island: 'Salt Marshes', location: saltMarshes, sides: ['below'] },
    { island: 'Black Reef', location: blackReef, sides: ['left', 'below'] },
  ])(
    'puts a Tidal Tunnel $sides of $island, below and left of Churning Waters, as it is revealed',
    ({ location, sides }) => {
      const table = startedWith(location, farBelow);

      table.play({ type: 'RevealLocation', locationId: location });

      expect(sides.map((side) => nameAt(table, beside(cellOf(table, location), side)))).toEqual(
        sides.map(() => 'Tidal Tunnel'),
      );
    },
  );

  it.each<{ island: string; location: InstanceId; tunnel: 'left' | 'below' }>([
    { island: 'Hidden Cove', location: hiddenCove, tunnel: 'below' },
    { island: 'Black Reef', location: blackReef, tunnel: 'left' },
  ])(
    'puts an Unfathomable Depths below the Tidal Tunnel $tunnel of $island',
    ({ location, tunnel }) => {
      const table = startedWith(location, farBelow);

      table.play({ type: 'RevealLocation', locationId: location });

      const tunnelCell = beside(cellOf(table, location), tunnel);
      expect(nameAt(table, beside(tunnelCell, 'below'))).toBe('Unfathomable Depths');
    },
  );

  it('turns Black Reef’s cards away from Churning Waters when it lies above and right of it: tunnels right and above, the Depths above the right one', () => {
    const table = startedWith(blackReef, farAboveRight);

    table.play({ type: 'RevealLocation', locationId: blackReef });

    const reef = cellOf(table, blackReef);
    expect([
      nameAt(table, beside(reef, 'right')),
      nameAt(table, beside(reef, 'above')),
      nameAt(table, beside(beside(reef, 'right'), 'above')),
      nameAt(table, beside(reef, 'left')),
      nameAt(table, beside(reef, 'below')),
    ]).toEqual(['Tidal Tunnel', 'Tidal Tunnel', 'Unfathomable Depths', undefined, undefined]);
  });

  it('keeps each island’s tunnels and depths off the other groups and off Churning Waters, in every deal of the five islands to their places', () => {
    const islands = [lonelyIsle, hiddenCove, waveWornIsland, saltMarshes, blackReef];
    const deals = permutationsOf(ISLAND_CELLS);
    // Each group's own links: Lonely Isle 2, Hidden Cove 2, Waveworn Island 3, Salt Marshes 1
    // and Black Reef 4 (its depths lies beside both its tunnels). Any more cards touching would
    // show two groups, or a group and Churning Waters, as adjacent on the table.
    const touchingInEachDeal = deals.map((places) => {
      const table = started();
      // MoveLocationOnMap refuses a taken cell, so every island leaves the places first.
      islands.forEach((island, index) =>
        table.play({ type: 'MoveLocationOnMap', locationId: island, at: parkingPlace(index) }),
      );
      islands.forEach((island, index) =>
        table.play({
          type: 'MoveLocationOnMap',
          locationId: island,
          at: places[index] ?? farBelow,
        }),
      );
      for (const island of islands) table.play({ type: 'RevealLocation', locationId: island });
      return touchingPairs(Object.values(table.state.board.maps[THE_REEF]?.layout ?? {}));
    });

    expect(touchingInEachDeal).toEqual(deals.map(() => ({ touching: 12, overlapping: 0 })));
  });

  it('puts an Unfathomable Depths below Waveworn Island as it is revealed', () => {
    const table = startedWith(waveWornIsland, farBelow);

    table.play({ type: 'RevealLocation', locationId: waveWornIsland });

    expect(nameAt(table, beside(cellOf(table, waveWornIsland), 'below'))).toBe(
      'Unfathomable Depths',
    );
  });

  it.each([
    { island: 'Waveworn Island', location: waveWornIsland, flood: 'partial' },
    { island: 'Salt Marshes', location: saltMarshes, flood: 'partial' },
    { island: 'Black Reef', location: blackReef, flood: 'partial' },
    { island: 'Lonely Isle', location: lonelyIsle, flood: undefined },
    { island: 'Hidden Cove', location: hiddenCove, flood: undefined },
  ])('floods $island to $flood as it is revealed', ({ location, flood }) => {
    const table = started();

    table.play({ type: 'RevealLocation', locationId: location });

    expect(table.board.location(location).flood).toBe(flood);
  });
});

/** One Unfathomable Depths, its key and the flood level its reveal leaves. */
type DepthsRow = {
  depths: string;
  location: InstanceId;
  key: Key;
  flood: 'partial' | 'full' | undefined;
};

describe('Devil Reef Unfathomable Depths', () => {
  it.each<DepthsRow>([
    { depths: 'Deep One Grotto', location: grottoB, key: 'purple', flood: 'partial' },
    { depths: 'Cyclopean Ruins', location: ruinsB, key: 'white', flood: 'full' },
    { depths: 'Temple of the Union', location: templeA, key: 'black', flood: undefined },
  ])(
    'places the $key key on $depths, flooded to $flood, as it is revealed',
    ({ location, key, flood }) => {
      const table = started();
      table.play({ type: 'MoveCard', cardId: location, to: setAside });

      revealedAt(table, location, farBelow);

      expect([table.state.keys?.[key], table.board.location(location).flood]).toEqual([
        { kind: 'card', cardId: location },
        flood,
      ]);
    },
  );

  it('gives Roland, holding the red and green keys at the Temple of the Union, the black key, Flashback XI and the Headdress for 2 clues per investigator', () => {
    const table = remembering();
    table.play({ type: 'MoveCard', cardId: templeA, to: setAside });
    revealedAt(table, templeA, farBelow);
    rolandAt(table, templeA);
    holdKey(table, 'red', roland);
    holdKey(table, 'green', roland);
    table.play(gainClues(4, roland));
    rolandsTurn(table);

    table.useCardAction(roland, templeA, 0, [[roland, 4]]);

    expect([
      table.state.keys?.black,
      table.state.cards[headdress]?.zone,
      table.state.campaign?.story[INNSMOUTH_STORY.memoriesRecovered],
    ]).toEqual([
      { kind: 'investigator', investigatorId: roland },
      { kind: 'playArea', investigatorId: roland },
      { kind: 'list', entries: [DEVIL_REEF_MEMORIES.discoveryOfAMysticalRelic] },
    ]);
  });

  it('refuses Roland the black key on the cleared Temple of the Union without its ability', () => {
    const table = started();
    table.play({ type: 'MoveCard', cardId: templeA, to: setAside });
    revealedAt(table, templeA, farBelow);
    rolandAt(table, templeA);
    table.play(removeTokens(templeA, 'clue', 'all'));

    expect(rejectionOf(() => table.play({ type: 'TakeKeys', investigatorId: roland }))?.code).toBe(
      'keysOnlyByItsAbilities',
    );
  });

  it('refuses Roland the white key at the Cyclopean Ruins (v. II) while he holds the red and yellow keys, not the blue and green', () => {
    const table = started();
    table.play({ type: 'MoveCard', cardId: ruinsB, to: setAside });
    revealedAt(table, ruinsB, farBelow);
    rolandAt(table, ruinsB);
    holdKey(table, 'red', roland);
    holdKey(table, 'yellow', roland);
    table.play(gainClues(6, roland));
    rolandsTurn(table);

    expect(rejectionOf(() => table.useCardAction(roland, ruinsB, 0, [[roland, 6]]))?.code).toBe(
      'cardActionConditionUnmet',
    );
  });
});

describe('Devil Reef act 1, Reef of Mysteries', () => {
  it('ends the game with R1 once Roland takes the black key while he holds the purple and white ones', () => {
    const table = started();
    table.play({ type: 'MoveCard', cardId: templeA, to: setAside });
    revealedAt(table, templeA, farBelow);
    rolandAt(table, templeA);
    holdKey(table, 'red', roland);
    holdKey(table, 'green', roland);
    holdKey(table, 'purple', roland);
    holdKey(table, 'white', daisy);
    table.play(gainClues(4, roland));
    rolandsTurn(table);

    table.useCardAction(roland, templeA, 0, [[roland, 4]]);

    expect(table.state.meta.resolution).toBe(DEVIL_REEF_RESOLUTIONS.backToTheHarbour);
  });

  it('goes on while the white key is still set aside', () => {
    const table = started();
    table.play({ type: 'MoveCard', cardId: templeA, to: setAside });
    revealedAt(table, templeA, farBelow);
    rolandAt(table, templeA);
    holdKey(table, 'red', roland);
    holdKey(table, 'green', roland);
    holdKey(table, 'purple', roland);
    table.play(gainClues(4, roland));
    rolandsTurn(table);

    table.useCardAction(roland, templeA, 0, [[roland, 4]]);

    expect(table.state.meta.resolution).toBeUndefined();
  });
});

describe('Devil Reef sailing home from Churning Waters', () => {
  it('resigns Roland and Daisy in the Fishing Vessel, puts the purple key Roland holds on the act and removes the vessel from the game', () => {
    const table = started();
    holdKey(table, 'purple', roland);
    rolandsTurn(table);

    table.useCardAction(roland, churningWaters);

    expect([
      table.state.investigators.map(({ status }) => status),
      table.state.keys?.purple,
      table.state.cards[fishingVessel]?.zone,
    ]).toEqual([['resigned', 'resigned'], { kind: 'card', cardId: reefOfMysteries }, outOfGame]);
  });

  it('leaves Daisy, out of the vessel, at Churning Waters with the white key as Roland sails home', () => {
    const table = started();
    table.leaveVehicle(daisy);
    holdKey(table, 'white', daisy);
    rolandsTurn(table);

    table.useCardAction(roland, churningWaters);

    expect([
      table.state.investigators.map(({ status }) => status),
      table.state.keys?.white,
    ]).toEqual([['resigned', 'active'], { kind: 'investigator', investigatorId: daisy }]);
  });

  it('refuses Roland the resign once he has left the vessel', () => {
    const table = started();
    table.leaveVehicle(roland);
    rolandsTurn(table);

    expect(rejectionOf(() => table.useCardAction(roland, churningWaters))?.code).toBe(
      'cardActionConditionUnmet',
    );
  });
});

describe('Devil Reef agendas', () => {
  it('spawns The Terror of Devil Reef at the Fishing Vessel’s location as agenda 1 advances', () => {
    const table = started();

    table.play(advanceAgenda);

    expect(table.board.enemiesAt(churningWaters).map(({ id }) => id)).toEqual([terrorTwo]);
  });

  it('records in the campaign that the tide has grown stronger and ends the game with R1 as agenda 2 advances', () => {
    const table = remembering();
    table.play(advanceAgenda);

    table.play(advanceAgenda);

    expect([
      table.state.campaign?.story[INNSMOUTH_STORY.theTideHasGrownStronger],
      table.state.meta.resolution,
    ]).toEqual([yes, DEVIL_REEF_RESOLUTIONS.backToTheHarbour]);
  });
});

describe('Devil Reef Bootlegger’s Hideaways', () => {
  it.each<{ hideaway: string; location: InstanceId }>([
    { hideaway: 'white', location: hideawayWhite },
    { hideaway: 'black', location: hideawayBlack },
  ])('places a face-down key on the $hideaway Hideaway as it is revealed', ({ location }) => {
    const table = started();
    table.play({ type: 'MoveCard', cardId: location, to: setAside });

    revealedAt(table, location, farBelow);

    expect(table.board.location(location).faceDownKeys).toHaveLength(1);
  });

  it('gives Roland, holding the black key at the Hideaway, 5 resources on top of his 5 once a game', () => {
    const table = started();
    table.play({ type: 'MoveCard', cardId: hideawayBlack, to: setAside });
    revealedAt(table, hideawayBlack, farBelow);
    rolandAt(table, hideawayBlack);
    holdKey(table, 'black', roland);
    rolandsTurn(table);

    table.useCardAction(roland, hideawayBlack);

    expect([
      table.board.investigator(roland).resources,
      rejectionOf(() => table.useCardAction(roland, hideawayBlack))?.code,
    ]).toEqual([10, 'cardActionLimitReached']);
  });
});

describe('Devil Reef encounter cards', () => {
  it('has Roland, out of the vessel, lose 2 resources as the Hunting Deep One engages him', () => {
    const table = started();
    rolandsTurn(table);
    table.leaveVehicle(roland);
    table.play({ type: 'MoveCard', cardId: huntingDeepOne, to: setAside });

    table.play({ type: 'SpawnEnemy', enemyId: huntingDeepOne, engagedWith: roland });

    expect(table.board.investigator(roland).resources).toBe(3);
  });

  it('discards Dragged Under from Roland’s threat area once he passes its agility test', () => {
    const table = started();
    rolandsTurn(table);
    table.play({ type: 'MoveCard', cardId: draggedUnder, to: setAside });
    table.play({ type: 'MoveCard', cardId: draggedUnder, to: encounterDeck, index: 0 });
    table.drawEncounterCard(roland);
    table.resolveRevelation(draggedUnder);

    table.useCardAction(roland, draggedUnder);
    table.answerDecision(DRAGGED_UNDER_DECISION, 'skill.agility');
    table.resolveTest('pass');

    expect(table.state.cards[draggedUnder]?.zone).toEqual(encounterDiscard);
  });

  it.each([
    { where: 'in the Fishing Vessel', leaves: false, difficulty: 2 },
    { where: 'out of the Fishing Vessel', leaves: true, difficulty: 4 },
  ])(
    'tests Roland’s willpower against $difficulty for Shapes in the Water at fully flooded Churning Waters $where',
    ({ leaves, difficulty }) => {
      const table = started();
      rolandsTurn(table);
      if (leaves) table.leaveVehicle(roland);
      table.play({ type: 'MoveCard', cardId: shapesInTheWater, to: setAside });
      table.play({ type: 'MoveCard', cardId: shapesInTheWater, to: encounterDeck, index: 0 });

      table.drawEncounterCard(roland);
      table.resolveRevelation(shapesInTheWater);

      expect(table.state.pending).toMatchObject([
        { skillTest: { skill: 'willpower', difficulty } },
      ]);
    },
  );

  it('has the Hunting Deep One pull Roland out of the vessel as it engages him', () => {
    const table = started();
    rolandsTurn(table);

    table.play({ type: 'MoveCard', cardId: huntingDeepOne, to: setAside });
    table.play({ type: 'SpawnEnemy', enemyId: huntingDeepOne, engagedWith: roland });

    expect(table.board.investigator(roland).vehicle).toBeUndefined();
  });

  it('puts Dragged Under in Roland’s threat area and pulls him out of the vessel', () => {
    const table = started();
    rolandsTurn(table);
    table.play({ type: 'MoveCard', cardId: draggedUnder, to: setAside });
    table.play({ type: 'MoveCard', cardId: draggedUnder, to: encounterDeck, index: 0 });

    table.drawEncounterCard(roland);
    table.resolveRevelation(draggedUnder);

    expect([
      table.state.cards[draggedUnder]?.zone,
      table.board.investigator(roland).vehicle,
    ]).toEqual([{ kind: 'threatArea', investigatorId: roland }, undefined]);
  });
});

describe('Devil Reef sailing the Fishing Vessel', () => {
  it('carries Roland and Daisy in the Fishing Vessel from Churning Waters to the revealed Lonely Isle', () => {
    const table = started();
    table.play({ type: 'RevealLocation', locationId: lonelyIsle });
    rolandsTurn(table);

    table.useCardAction(roland, fishingVessel);
    table.answerOnly('Lonely Isle');

    expect(table.state.investigators.map(({ locationId }) => locationId)).toEqual([
      lonelyIsle,
      lonelyIsle,
    ]);
  });
});

describe('Devil Reef reference card', () => {
  /** The change `token` makes to Roland's test at Churning Waters on `difficulty`. */
  function tokenChange(table: PlayTable, token: ChaosToken): number {
    const suggestion = skillTestSuggestion(
      ctx,
      table.state,
      { investigatorId: roland, skill: 'intellect', difficulty: 3, locationId: churningWaters },
      { tokens: [token] },
    );
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each<{ difficulty: Difficulty; keys: Key[]; change: number }>([
    { difficulty: 'standard', keys: [], change: 0 },
    { difficulty: 'standard', keys: ['red', 'blue'], change: -2 },
    { difficulty: 'hard', keys: ['red'], change: -2 },
  ])(
    'reads the skull as $change on $difficulty while the investigators hold $keys',
    ({ difficulty, keys, change }) => {
      const table = withPlayerCardsSorted(
        PlayTable.setUp(ctx, { seed: 1, investigators, difficulty }),
      );
      keys.forEach((key, index) => holdKey(table, key, index === 0 ? roland : daisy));

      expect(tokenChange(table, 'skull')).toBe(change);
    },
  );

  it.each([
    { where: 'out of the Fishing Vessel', leaves: true, asked: true },
    { where: 'in the Fishing Vessel', leaves: false, asked: false },
  ])(
    'asks Roland $where to take 1 damage after failing with the tablet: $asked',
    ({ leaves, asked }) => {
      const table = started();
      if (leaves) table.leaveVehicle(roland);
      table.play({
        type: 'TestSkill',
        investigatorId: roland,
        cardId: churningWaters,
        test: { skill: 'intellect', difficulty: 3 },
        onPass: [],
        onFail: [],
      });

      table.resolveTest('fail', { revealed: ['tablet'] });

      expect(
        table.state.pending.some(({ id }) => id === `wounds:${churningWaters}:${roland}`),
      ).toBe(asked);
    },
  );
});

describe('Devil Reef resolutions', () => {
  it.each<{ name: string; outcome: ScenarioOutcome; inVictoryDisplay: boolean; terror: string }>([
    {
      name: 'R1 with The Terror in the victory display',
      outcome: { kind: 'resolution', id: DEVIL_REEF_RESOLUTIONS.backToTheHarbour },
      inVictoryDisplay: true,
      terror: INNSMOUTH_STORY.theTerrorOfDevilReefIsDead,
    },
    {
      name: 'R1 with The Terror still in play',
      outcome: { kind: 'resolution', id: DEVIL_REEF_RESOLUTIONS.backToTheHarbour },
      inVictoryDisplay: false,
      terror: INNSMOUTH_STORY.theTerrorOfDevilReefIsStillAlive,
    },
    {
      name: 'no resolution',
      outcome: { kind: 'noResolution' },
      inVictoryDisplay: false,
      terror: INNSMOUTH_STORY.theTerrorOfDevilReefIsStillAlive,
    },
  ])(
    '$name records that the Terror of Devil Reef is dead or still alive',
    ({ outcome, inVictoryDisplay, terror }) => {
      const table = remembering(INNSMOUTH_MEMORIES.aBattleWithAHorrifyingDevil);
      if (inVictoryDisplay) table.play({ type: 'MoveCard', cardId: terrorOne, to: victoryDisplay });
      const ended = { ...table.state, meta: { ...table.state.meta, ended: true as const } };

      expect(
        resolutionSummary(campaign.proposeResolution(ctx, ended, devilReefResolutions, outcome)),
      ).toEqual([
        ...(inVictoryDisplay ? ['AwardXp 1', 'AwardXp 1'] : []),
        'scenario.devilReef.resolution.doNotSpend',
        `${terror}: true`,
        'scenario.devilReef.resolution.keepTheKeys',
      ]);
    },
  );
});

/** A cell far off the reef, one card step apart per index, where an island waits to be placed. */
function parkingPlace(index: number): GridCell {
  return { column: 60 + GRID_CELLS_PER_CARD * index, row: 60 };
}

/**
 * Counts the card pairs whose edges touch, lined up or not, and the pairs lying over one
 * another: on the table, touching cards read as adjacent.
 */
function touchingPairs(cells: readonly GridCell[]): { touching: number; overlapping: number } {
  const pairs = cells.flatMap((one, index) =>
    cells.slice(index + 1).map((two) => ({
      across: Math.abs(one.column - two.column),
      down: Math.abs(one.row - two.row),
    })),
  );
  const card = GRID_CELLS_PER_CARD;
  return {
    touching: pairs.filter(
      ({ across, down }) => (across === card && down < card) || (down === card && across < card),
    ).length,
    overlapping: pairs.filter(({ across, down }) => across < card && down < card).length,
  };
}
