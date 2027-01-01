import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankAsset,
  blankEnemy,
  blankLocation,
  cardName,
  engagedWith,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  PlayTable,
  type InstanceId,
  type MapView,
} from '@arkham/engine';
import {
  TILE,
  barrierCentre,
  connectionEnds,
  drawingBox,
  dropCell,
  freePlaces,
  laneLayout,
  leadMarkerPoints,
  neighboursOf,
  onPawn,
  piecesOnTile,
  shrinkToFit,
  footTokenCentre,
  stripsBox,
  stringPath,
  stripsReach,
  tileAt,
  tileCells,
  tileOrigin,
  tileTurn,
} from './mapLayout';

const study = instanceId('study');
const hallway = instanceId('hallway');
const attic = instanceId('attic');

/**
 * A map named `house` with the given locations, unrevealed and without clues, in this order, and
 * the given two-way connections between them.
 */
function houseWith(
  ids: InstanceId[],
  cells: MapView['cells'],
  connected: [InstanceId, InstanceId][] = [],
): MapView {
  return {
    id: mapId('house'),
    name: 'House',
    visible: true,
    locations: ids.map((id) => ({
      id,
      name: cardName(id),
      map: mapId('house'),
      revealed: false,
      clues: 0,
    })),
    cells,
    connections: connected.map(([from, to]) => ({ from, to, oneWay: false })),
    enemies: {},
    emptySpace: [],
  };
}

// A tile is 240 × 150, with a gap of 36 between columns and 60 between rows, and the grid is three
// cells per card: one cell is 92 across and 70 down, one card step (3 cells) is 276 across and 210
// down.
describe('freePlaces', () => {
  it.each([
    {
      layout: 'the study alone at the origin',
      house: houseWith([study], { [study]: { column: 0, row: 0 } }),
      places: [
        { cell: { column: 3, row: 0 }, beside: 'study', side: 'right' },
        { cell: { column: 0, row: 3 }, beside: 'study', side: 'below' },
      ],
    },
    {
      layout: 'the study with the hallway right of it',
      house: houseWith([study, hallway], {
        [study]: { column: 0, row: 0 },
        [hallway]: { column: 3, row: 0 },
      }),
      places: [
        { cell: { column: 0, row: 3 }, beside: 'study', side: 'below' },
        { cell: { column: 6, row: 0 }, beside: 'hallway', side: 'right' },
        { cell: { column: 3, row: 3 }, beside: 'hallway', side: 'below' },
      ],
    },
    {
      layout:
        'the hallway two cells right of the study, two card steps lower, so the place above it overlaps the one below the study',
      house: houseWith([study, hallway], {
        [study]: { column: 0, row: 0 },
        [hallway]: { column: 2, row: 6 },
      }),
      places: [
        { cell: { column: 3, row: 0 }, beside: 'study', side: 'right' },
        { cell: { column: 0, row: 3 }, beside: 'study', side: 'below' },
        { cell: { column: 5, row: 6 }, beside: 'hallway', side: 'right' },
        { cell: { column: 2, row: 9 }, beside: 'hallway', side: 'below' },
      ],
    },
  ])('offers the free card steps beside $layout, each once', ({ house, places }) => {
    expect(freePlaces(house, tileCells(house, { direction: 'rows' }))).toEqual(places);
  });
});

describe('tileCells', () => {
  it('keeps the book layout cells', () => {
    const house = houseWith([study, hallway], {
      [study]: { column: 1, row: 0 },
      [hallway]: { column: 0, row: 4 },
    });

    expect(tileCells(house, { direction: 'rows' })).toEqual({
      [study]: { column: 1, row: 0 },
      [hallway]: { column: 0, row: 4 },
    });
  });

  it('puts locations without a cell one card step below the lowest tile, a card step apart', () => {
    const house = houseWith([study, hallway, attic], { [hallway]: { column: 4, row: 2 } });

    expect(tileCells(house, { direction: 'rows' })).toEqual({
      [study]: { column: 0, row: 5 },
      [hallway]: { column: 4, row: 2 },
      [attic]: { column: 3, row: 5 },
    });
  });

  it('puts a location without a cell a card step right of a location it connects to', () => {
    const house = houseWith([study, hallway], { [study]: { column: 0, row: 0 } }, [
      [study, hallway],
    ]);

    expect(tileCells(house, { direction: 'rows' })).toEqual({
      [study]: { column: 0, row: 0 },
      [hallway]: { column: 3, row: 0 },
    });
  });

  it('takes the next free side, below, when a tile is right of the neighbour already', () => {
    const house = houseWith(
      [study, hallway, attic],
      { [study]: { column: 0, row: 0 }, [hallway]: { column: 3, row: 0 } },
      [[study, attic]],
    );

    expect(tileCells(house, { direction: 'rows' })).toEqual({
      [study]: { column: 0, row: 0 },
      [hallway]: { column: 3, row: 0 },
      [attic]: { column: 0, row: 3 },
    });
  });

  it('puts it in the spare row when every side of its neighbour is taken or off the map', () => {
    const cellar = instanceId('cellar');
    const house = houseWith(
      [study, hallway, attic, cellar],
      {
        [study]: { column: 0, row: 0 },
        [hallway]: { column: 3, row: 0 },
        [attic]: { column: 0, row: 3 },
      },
      [[study, cellar]],
    );

    expect(tileCells(house, { direction: 'rows' })[cellar]).toEqual({ column: 0, row: 6 });
  });

  it('skips a spare-row spot a tile beside its neighbour took already', () => {
    const cellar = instanceId('cellar');
    const house = houseWith(
      [study, hallway, attic, cellar],
      { [study]: { column: 0, row: 0 }, [attic]: { column: 3, row: 0 } },
      [[study, hallway]],
    );

    // The Attic is right of the Study, so the Hallway goes below it, on the spare row's first
    // spot; the Cellar, connected to nothing, takes the next one.
    expect(tileCells(house, { direction: 'rows' })).toEqual({
      [study]: { column: 0, row: 0 },
      [hallway]: { column: 0, row: 3 },
      [attic]: { column: 3, row: 0 },
      [cellar]: { column: 3, row: 3 },
    });
  });

  it('gathers connected locations around the first one when no location has a cell', () => {
    const house = houseWith([study, hallway, attic], {}, [
      [study, hallway],
      [hallway, attic],
    ]);

    expect(tileCells(house, { direction: 'rows' })).toEqual({
      [study]: { column: 0, row: 0 },
      [hallway]: { column: 3, row: 0 },
      [attic]: { column: 6, row: 0 },
    });
  });

  it('starts that row at the top when no location has a cell', () => {
    const house = houseWith([study, hallway], {});

    expect(tileCells(house, { direction: 'rows' })).toEqual({
      [study]: { column: 0, row: 0 },
      [hallway]: { column: 3, row: 0 },
    });
  });
});

describe('laneLayout', () => {
  const circle = instanceId('witches_circle');
  const mine = instanceId('abandoned_mine');
  const barn = instanceId('overgrown_barn');
  const house = instanceId('hermits_house');
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');

  /**
   * The Witches' Circle in front of no one at the origin, the mine and the barn in front of
   * Alice, the house in front of Bob.
   */
  const woods: MapView = (() => {
    const map = houseWith([circle, mine, barn, house], { [circle]: { column: 0, row: 0 } });
    const inFront = { [mine]: alice, [barn]: alice, [house]: bob };
    return {
      ...map,
      locations: map.locations.map((location) => {
        const owner = inFront[location.id];
        return owner ? { ...location, inFrontOf: owner } : location;
      }),
    };
  })();

  // A lane starts one card step and one cell (`LANE_SPACING`) below the circle's row, at row 4;
  // its head takes the first place, so its locations start a card step on.
  it.each([
    {
      direction: 'rows' as const,
      cells: {
        [circle]: { column: 0, row: 0 },
        [mine]: { column: 3, row: 4 },
        [barn]: { column: 6, row: 4 },
        [house]: { column: 3, row: 8 },
      },
      heads: [
        { column: 0, row: 4 },
        { column: 0, row: 8 },
      ],
    },
    {
      direction: 'columns' as const,
      cells: {
        [circle]: { column: 0, row: 0 },
        [mine]: { column: 0, row: 7 },
        [barn]: { column: 0, row: 10 },
        [house]: { column: 4, row: 7 },
      },
      heads: [
        { column: 0, row: 4 },
        { column: 4, row: 4 },
      ],
    },
  ])(
    'lays Alice’s and Bob’s lanes out in $direction below the circle',
    ({ direction, cells, heads }) => {
      const { cells: laid, lanes } = laneLayout(woods, { direction });

      expect(laid).toEqual(cells);
      expect(lanes.map(({ investigator, head }) => ({ investigator, head }))).toEqual([
        { investigator: alice, head: heads[0] },
        { investigator: bob, head: heads[1] },
      ]);
    },
  );

  it('gives Carol, in front of whom nothing lies yet, a lane of a head and a free place', () => {
    const carol = investigatorId('carol');

    const { lanes } = laneLayout(woods, { direction: 'rows', owners: [alice, bob, carol] });

    expect(lanes[2]).toMatchObject({
      investigator: carol,
      head: { column: 0, row: 12 },
      locations: [],
      slot: { column: 3, row: 12 },
    });
  });
});

describe('tile geometry', () => {
  it('draws landscape tiles whose step divides into whole cells', () => {
    expect(TILE).toEqual({ width: 240, height: 150, gap: 36, rowGap: 60 });
  });

  it.each([
    { cell: { column: 0, row: 0 }, origin: { x: 0, y: 0 } },
    { cell: { column: 1, row: 0 }, origin: { x: 92, y: 0 } },
    { cell: { column: 3, row: 0 }, origin: { x: 276, y: 0 } },
    { cell: { column: 0, row: 6 }, origin: { x: 0, y: 420 } },
  ])('places the tile in column $cell.column, row $cell.row', ({ cell, origin }) => {
    expect(tileOrigin(cell)).toEqual(origin);
  });

  it.each([
    { cells: [], box: { x: 0, y: 0, width: 0, height: 0 } },
    {
      cells: [{ column: 0, row: 0 }],
      box: { x: -21, y: -20, width: 21 + 240 + 21, height: 20 + 150 + 40 },
    },
    {
      cells: [
        { column: 0, row: 0 },
        { column: 4, row: 6 },
      ],
      box: { x: -21, y: -20, width: 21 + 368 + 240 + 21, height: 20 + 420 + 150 + 40 },
    },
    {
      cells: [
        { column: 0, row: 0 },
        { column: -3, row: -3 },
      ],
      box: { x: -276 - 21, y: -210 - 20, width: 21 + 276 + 240 + 21, height: 20 + 210 + 150 + 40 },
    },
    {
      cells: [
        { column: 3, row: 6 },
        { column: 6, row: 9 },
      ],
      box: { x: 276 - 21, y: 420 - 20, width: 21 + 276 + 240 + 21, height: 20 + 210 + 150 + 40 },
    },
  ])(
    'fits the drawing around $cells.length tiles from the first one, 21 for pieces on either side, 20 for the pins above and 40 for two strips below',
    ({ cells, box }) => {
      expect(drawingBox(cells)).toEqual(box);
    },
  );

  it('leaves room below a tile for the location mode’s 5 strips: 3 cards and the +', () => {
    expect(drawingBox([{ column: 0, row: 0 }], 5).height).toBe(20 + 150 + 100);
  });
});

describe('connectionEnds', () => {
  const left = { column: 0, row: 0 };

  it.each([
    {
      to: 'the tile a card step to the right',
      cell: { column: 3, row: 0 },
      ends: [
        { x: 240, y: 75 },
        { x: 276, y: 75 },
      ],
    },
    {
      to: 'the tile a card step below',
      cell: { column: 0, row: 3 },
      ends: [
        { x: 120, y: 150 },
        { x: 120, y: 210 },
      ],
    },
    {
      to: 'a tile in the same cell',
      cell: left,
      ends: [
        { x: 120, y: 75 },
        { x: 120, y: 75 },
      ],
    },
  ])('runs from edge to edge to $to', ({ cell, ends }) => {
    expect(connectionEnds(left, cell)).toEqual(ends);
  });
});

describe('stringPath', () => {
  const studyCell = { column: 0, row: 0 };

  it.each([
    {
      to: 'the tile a card step to the right, from middle to middle, sagging 13.8 of its 276',
      cell: { column: 3, row: 0 },
      toEdge: false,
      path: 'M 120 75 Q 258 88.8 396 75',
    },
    {
      to: 'the tile a card step below, straight down',
      cell: { column: 0, row: 3 },
      toEdge: false,
      path: 'M 120 75 Q 120 180 120 285',
    },
    {
      to: 'the edge of the tile a card step below, where a one-way string ends',
      cell: { column: 0, row: 3 },
      toEdge: true,
      path: 'M 120 75 Q 120 142.5 120 210',
    },
  ])('hangs a string to $to', ({ cell, toEdge, path }) => {
    expect(stringPath(studyCell, cell, { toEdge })).toBe(path);
  });
});

describe('tileTurn', () => {
  it('turns a photograph the same way every time, never more than 2 degrees', () => {
    for (const id of [study, hallway, attic]) {
      expect(tileTurn(id)).toBe(tileTurn(id));
      expect(Math.abs(tileTurn(id))).toBeLessThanOrEqual(2);
    }
  });

  it('turns the study and the hallway differently, so a map never hangs in line', () => {
    expect(tileTurn(study)).not.toBe(tileTurn(hallway));
  });
});

// Barriers on a connection lie on its line: halfway along between tiles side by side, 16 units
// (the token's radius and 2) above the lower tile between rows, clear of the strips of cards
// tucked under the upper tile, which hang 40 units into the 60-unit gap.
describe('barrierCentre', () => {
  it.each([
    {
      line: 'between tiles side by side, 240 to 276 across',
      ends: [
        { x: 240, y: 75 },
        { x: 276, y: 75 },
      ],
      centre: { x: 258, y: 75 },
    },
    {
      line: 'down from 150 to 210',
      ends: [
        { x: 120, y: 150 },
        { x: 120, y: 210 },
      ],
      centre: { x: 120, y: 194 },
    },
    {
      line: 'up from 210 to 150',
      ends: [
        { x: 120, y: 210 },
        { x: 120, y: 150 },
      ],
      centre: { x: 120, y: 194 },
    },
  ] as const)('lies on the line $line at ($centre.x, $centre.y)', ({ ends, centre }) => {
    expect(barrierCentre([ends[0], ends[1]])).toEqual(centre);
  });
});

// The Study's tile spans 0–240 across and 0–150 down; the Hallway's, a card step to the right,
// spans 276–516 across.
describe('tileAt', () => {
  const cells = { [study]: { column: 0, row: 0 }, [hallway]: { column: 3, row: 0 } };

  it.each([
    { point: { x: 120, y: 75 }, location: study },
    { point: { x: 240, y: 150 }, location: study },
    { point: { x: 290, y: 10 }, location: hallway },
    { point: { x: 255, y: 75 }, location: undefined },
    { point: { x: 120, y: 170 }, location: undefined },
  ])('finds $location at ($point.x, $point.y)', ({ point, location }) => {
    expect(tileAt(cells, point)).toBe(location);
  });

  it('picks the tile drawn last where two share a cell', () => {
    const shared = { [study]: { column: 0, row: 0 }, [attic]: { column: 0, row: 0 } };

    expect(tileAt(shared, { x: 120, y: 75 })).toBe(attic);
  });
});

// Pieces have a radius of 20 and stand 46 apart, centred 8 in from the 240-wide photograph's left
// and right edges (x 8 and x 232), the first at y 48. The shroud disc at the lower left corner and
// the clue token at the lower right one leave a side room for two, and the next go on 46 further in.
describe('piecesOnTile', () => {
  const alder = investigatorId('alder');
  const bea = investigatorId('bea');
  const cleo = investigatorId('cleo');
  const dov = investigatorId('dov');
  const ghoul = instanceId('ghoul');
  const rats = instanceId('rats');
  const bats = instanceId('bats');
  const cultist = instanceId('cultist');
  /** Aloof, so it stays engaged with no one beside an investigator. */
  const aloofRats = blankEnemy('aloof_rats', { keywords: [{ name: 'aloof' }] });
  const inStudy = newGame()
    .withMap(mapId('main'), { name: 'House' })
    .withLocation(study, blankLocation('study'), { revealed: true });

  /** Each piece on the study's tile as `name (x, y)`, engaged enemies marked. */
  const studyPieces = (table: PlayTable, { near = false } = {}) =>
    piecesOnTile(
      table.board.investigatorsAt(study),
      table.board.maps[0]?.enemies[study] ?? [],
      table.board.vehiclesAt(study),
      { near, cards: table.board.cardsLyingAt(study) },
    ).map((piece) => {
      const { x, y } = piece.centre;
      if ('investigator' in piece) return `${piece.investigator.name} (${x}, ${y})`;
      if ('card' in piece) return `${piece.card.name} (${x}, ${y})`;
      if ('vehicle' in piece)
        return `${piece.vehicle.card.name} (${x}, ${y}) to (${piece.hullEnd.x}, ${piece.hullEnd.y})`;
      return `${piece.enemy.name}${piece.engaged ? ' engaged' : ''} (${x}, ${y})`;
    });

  it('stands an engaged enemy beside its investigator on the left and a loose one on the right', () => {
    const table = PlayTable.start(
      inStudy
        .withInvestigator(alder, { locationId: study })
        .withCard(rats, aloofRats, atLocation(study))
        .withCard(ghoul, blankEnemy('ghoul'), engagedWith(alder)),
    );

    expect(studyPieces(table)).toEqual([
      'alder (8, 48)',
      'ghoul engaged (54, 48)',
      'aloof_rats (232, 48)',
    ]);
  });

  it('stands a story asset lying in the study under the loose enemy on the right', () => {
    const table = PlayTable.start(
      inStudy
        .withInvestigator(alder, { locationId: study })
        .withCard(rats, aloofRats, atLocation(study))
        .withCard(instanceId('maria'), blankAsset('Maria DeSilva'), atLocation(study)),
    );

    expect(studyPieces(table)).toEqual([
      'alder (8, 48)',
      'aloof_rats (232, 48)',
      'Maria DeSilva (232, 94)',
    ]);
  });

  it('puts the boat first with Bea, who is in it, on its plate and Alder, who is in none, beside it', () => {
    const boat = instanceId('boat');
    const table = PlayTable.start(
      inStudy
        .withInvestigator(alder, { locationId: study })
        .withInvestigator(bea, { locationId: study })
        .withCard(boat, blankAsset('boat', { vehicle: {} }), atLocation(study)),
    );
    table.enterVehicle(bea, boat);

    expect(studyPieces(table)).toEqual([
      'boat (8, 48) to (8, 94)',
      'bea (8, 94)',
      'alder (54, 48)',
    ]);
  });

  it('draws an empty boat as its plate alone', () => {
    const table = PlayTable.start(
      inStudy
        .withInvestigator(alder, { locationId: study })
        .withCard(instanceId('boat'), blankAsset('boat', { vehicle: {} }), atLocation(study)),
    );

    expect(studyPieces(table)).toEqual(['boat (8, 48) to (8, 48)', 'alder (8, 94)']);
  });

  it('continues the investigators a step in once the edge above the shroud disc is full', () => {
    const table = PlayTable.start(
      inStudy
        .withInvestigator(alder, { locationId: study })
        .withInvestigator(bea, { locationId: study })
        .withInvestigator(cleo, { locationId: study })
        .withInvestigator(dov, { locationId: study }),
    );

    expect(studyPieces(table)).toEqual([
      'alder (8, 48)',
      'bea (8, 94)',
      'cleo (54, 48)',
      'dov (54, 94)',
    ]);
  });

  it('continues the loose enemies a step in once the edge above the clue disc is full', () => {
    const table = PlayTable.start(
      inStudy
        .withCard(ghoul, blankEnemy('ghoul'), atLocation(study))
        .withCard(rats, blankEnemy('rats'), atLocation(study))
        .withCard(bats, blankEnemy('bats'), atLocation(study))
        .withCard(cultist, blankEnemy('cultist'), atLocation(study)),
    );

    expect(studyPieces(table)).toEqual([
      'ghoul (232, 48)',
      'rats (232, 94)',
      'bats (186, 48)',
      'cultist (186, 94)',
    ]);
  });

  // The near level raises the shroud and the clues, 17 in radius, by 50 to y 87.
  it('puts the second piece on either side under the raised disc at the near level', () => {
    const table = PlayTable.start(
      inStudy
        .withInvestigator(alder, { locationId: study })
        .withInvestigator(bea, { locationId: study })
        .withCard(rats, aloofRats, atLocation(study))
        .withCard(
          bats,
          blankEnemy('aloof_bats', { keywords: [{ name: 'aloof' }] }),
          atLocation(study),
        ),
    );

    expect(studyPieces(table, { near: true })).toEqual([
      'alder (8, 48)',
      'bea (8, 126)',
      'aloof_rats (232, 48)',
      'aloof_bats (232, 126)',
    ]);
  });
});

// A 240 × 150 tile; strips 20 high, tucked 4 under its foot, 32 in from either side, clear of the
// shroud and clue discs.
describe('stripsBox', () => {
  it.each([
    { count: 1, box: { x: 32, y: 146, width: 176, height: 4 + 20 }, reach: 20 },
    { count: 2, box: { x: 32, y: 146, width: 176, height: 4 + 40 }, reach: 40 },
  ])('hangs $count strips under the foot, reaching $reach below it', ({ count, box, reach }) => {
    expect(stripsBox(count)).toEqual(box);
    expect(stripsReach(count)).toBe(reach);
  });

  it('keeps the two strips of the map clear of the next row, a gap of 60 below', () => {
    expect(stripsReach(2)).toBeLessThan(60);
  });
});

// The tokens on the 480-wide face: either side of its middle (240) in turn, 30 out and
// then 60 further each, at y 190.
describe('footTokenCentre', () => {
  it.each([
    { index: 0, centre: { x: 210, y: 190 } },
    { index: 1, centre: { x: 270, y: 190 } },
    { index: 2, centre: { x: 150, y: 190 } },
    { index: 3, centre: { x: 330, y: 190 } },
  ])('puts token $index at $centre.x', ({ index, centre }) => {
    expect(footTokenCentre(index)).toEqual(centre);
  });
});

describe('onPawn', () => {
  const centre = { x: 24, y: 186 };

  it.each([
    { point: { x: 24, y: 186 }, on: true },
    { point: { x: 44, y: 186 }, on: true },
    { point: { x: 38, y: 200 }, on: true },
    { point: { x: 45, y: 186 }, on: false },
    { point: { x: 39, y: 201 }, on: false },
  ])('says ($point.x, $point.y) is on the pawn: $on', ({ point, on }) => {
    expect(onPawn(centre, point)).toBe(on);
  });
});

describe('shrinkToFit', () => {
  it.each([
    { width: 60, room: 90, scale: 1 },
    { width: 90, room: 90, scale: 1 },
    { width: 180, room: 90, scale: 0.5 },
  ])('shrinks a name $width wide by $scale to fit $room', ({ width, room, scale }) => {
    expect(shrinkToFit(width, room)).toBe(scale);
  });
});

describe('leadMarkerPoints', () => {
  // A pawn's radius is 20, so the marker's centre sits 20·√½ ≈ 14.1 right of and above the pawn's,
  // and its corners reach 10 from there.
  it('draws a pentagon, point up, on the upper right edge of the pawn', () => {
    const corners = leadMarkerPoints({ x: 100, y: 100 }).map(({ x, y }) => ({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
    }));

    expect(corners).toEqual([
      { x: 114.1, y: 75.9 },
      { x: 123.7, y: 82.8 },
      { x: 120, y: 93.9 },
      { x: 108.3, y: 93.9 },
      { x: 104.6, y: 82.8 },
    ]);
  });
});

// One card step is 180 across and 240 down, so a tile two rows up and three columns across lies
// further across (180) than down (160).
describe('neighboursOf', () => {
  const cellar = instanceId('cellar');
  const parlor = instanceId('parlor');
  const house: MapView = {
    ...houseWith([hallway, study, attic, cellar, parlor], {
      [hallway]: { column: 3, row: 3 },
      [study]: { column: 3, row: 0 },
      [attic]: { column: 0, row: 3 },
      [cellar]: { column: 6, row: 1 },
      [parlor]: { column: 2, row: 6 },
    }),
    connections: [
      { from: hallway, to: study, oneWay: false },
      { from: attic, to: hallway, oneWay: false },
      { from: hallway, to: cellar, oneWay: true },
      { from: parlor, to: hallway, oneWay: true },
    ],
  };

  it.each([
    { neighbour: study, where: 'straight above', side: 'above', oneWay: undefined },
    { neighbour: attic, where: 'straight left', side: 'left', oneWay: undefined },
    { neighbour: cellar, where: 'up and further right', side: 'right', oneWay: 'out' },
    { neighbour: parlor, where: 'down and a little left', side: 'below', oneWay: 'in' },
  ])('puts the $neighbour tile, $where of the Hallway, $side', ({ neighbour, side, oneWay }) => {
    expect(neighboursOf(house, hallway).find(({ id }) => id === neighbour)).toEqual({
      id: neighbour,
      side,
      ...(oneWay && { oneWay }),
    });
  });

  it('lists only the locations connected to it', () => {
    expect(neighboursOf(house, study)).toEqual([{ id: hallway, side: 'below' }]);
  });
});

describe('dropCell', () => {
  /** A tile is 240 wide with a 36 gap and 150 high with a 60 row gap: 92 and 70 per fine cell. */
  const hallwayCell = { column: 3, row: 0 };
  const emptySpace = { column: 9, row: 0 };

  it.each([
    { case: 'on the nearest free cell', corner: { x: 560, y: 0 }, cell: { column: 6, row: 0 } },
    {
      case: "on the hallway's row when dropped less than a cell below it",
      corner: { x: 560, y: 60 },
      cell: { column: 6, row: 0 },
    },
    {
      case: 'beside the hallway, on the side it was dropped over',
      corner: { x: 300, y: 0 },
      cell: { column: 6, row: 0 },
    },
    {
      case: 'beside empty space, which takes no tile',
      corner: { x: 880, y: 0 },
      cell: { column: 12, row: 0 },
    },
    { case: 'never left of the origin', corner: { x: -200, y: 0 }, cell: { column: 0, row: 0 } },
  ])('lands a tile $case', ({ corner, cell }) => {
    expect(dropCell(corner, [hallwayCell], [emptySpace])).toEqual(cell);
  });
});
