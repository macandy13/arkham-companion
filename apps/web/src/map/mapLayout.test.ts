import { describe, expect, it } from 'vitest';
import {
  atLocation,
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
  connectionEnds,
  drawingBox,
  freePlaces,
  laneLayout,
  leadMarkerPoints,
  neighboursOf,
  onPawn,
  piecesOnTile,
  shrinkToFit,
  footTokenCentre,
  slipsBox,
  tileAt,
  tileCells,
  tileOrigin,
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
  };
}

// A tile is 150 × 210 with a gap of 36, and the grid is three cells per card: one cell is 62
// across and 82 down, one card step (3 cells) is 186 across and 246 down.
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
  it('draws card-sized tiles whose step divides into whole cells', () => {
    expect(TILE).toEqual({ width: 150, height: 210, gap: 36 });
  });

  it.each([
    { cell: { column: 0, row: 0 }, origin: { x: 0, y: 0 } },
    { cell: { column: 1, row: 0 }, origin: { x: 62, y: 0 } },
    { cell: { column: 3, row: 0 }, origin: { x: 186, y: 0 } },
    { cell: { column: 0, row: 6 }, origin: { x: 0, y: 492 } },
  ])('places the tile in column $cell.column, row $cell.row', ({ cell, origin }) => {
    expect(tileOrigin(cell)).toEqual(origin);
  });

  it.each([
    { cells: [], box: { x: 0, y: 0, width: 0, height: 0 } },
    {
      cells: [{ column: 0, row: 0 }],
      box: { x: -21, y: 0, width: 21 + 150 + 21, height: 210 },
    },
    {
      cells: [
        { column: 0, row: 0 },
        { column: 4, row: 6 },
      ],
      box: { x: -21, y: 0, width: 21 + 248 + 150 + 21, height: 492 + 210 },
    },
  ])(
    'fits the drawing around $cells.length tiles and 21 for pieces on either side',
    ({ cells, box }) => {
      expect(drawingBox(cells)).toEqual(box);
    },
  );
});

describe('connectionEnds', () => {
  const left = { column: 0, row: 0 };

  it.each([
    {
      to: 'the tile a card step to the right',
      cell: { column: 3, row: 0 },
      ends: [
        { x: 150, y: 105 },
        { x: 186, y: 105 },
      ],
    },
    {
      to: 'the tile a card step below',
      cell: { column: 0, row: 3 },
      ends: [
        { x: 75, y: 210 },
        { x: 75, y: 246 },
      ],
    },
    {
      to: 'a tile in the same cell',
      cell: left,
      ends: [
        { x: 75, y: 105 },
        { x: 75, y: 105 },
      ],
    },
  ])('runs from edge to edge to $to', ({ cell, ends }) => {
    expect(connectionEnds(left, cell)).toEqual(ends);
  });
});

// The Study's tile spans 0–150 across and 0–210 down; the Hallway's, a card step to the right,
// spans 186–336 across.
describe('tileAt', () => {
  const cells = { [study]: { column: 0, row: 0 }, [hallway]: { column: 3, row: 0 } };

  it.each([
    { point: { x: 75, y: 105 }, location: study },
    { point: { x: 150, y: 210 }, location: study },
    { point: { x: 200, y: 10 }, location: hallway },
    { point: { x: 165, y: 105 }, location: undefined },
    { point: { x: 75, y: 230 }, location: undefined },
  ])('finds $location at ($point.x, $point.y)', ({ point, location }) => {
    expect(tileAt(cells, point)).toBe(location);
  });

  it('picks the tile drawn last where two share a cell', () => {
    const shared = { [study]: { column: 0, row: 0 }, [attic]: { column: 0, row: 0 } };

    expect(tileAt(shared, { x: 75, y: 105 })).toBe(attic);
  });
});

// Pieces have a radius of 14 and stand 34 apart, centred on the 150-wide tile's left edge (x 0)
// and right edge (x 150), the first at y 39 under the name band. The shroud disc (centre 14, 113),
// the clue disc (136, 113) and the doom under it (136, 141) push a piece that would come within 6
// of them further down; a side ends at y 186, 24 above the bottom edge, and goes on 34 further in.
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
  const studyPieces = (table: PlayTable) =>
    piecesOnTile(table.board.investigatorsAt(study), table.board.maps[0]?.enemies[study] ?? []).map(
      (piece) => {
        const { x, y } = piece.centre;
        if ('investigator' in piece) return `${piece.investigator.name} (${x}, ${y})`;
        return `${piece.enemy.name}${piece.engaged ? ' engaged' : ''} (${x}, ${y})`;
      },
    );

  it('stands an engaged enemy beside its investigator on the left and a loose one on the right', () => {
    const table = PlayTable.start(
      inStudy
        .withInvestigator(alder, { locationId: study })
        .withCard(rats, aloofRats, atLocation(study))
        .withCard(ghoul, blankEnemy('ghoul'), engagedWith(alder)),
    );

    expect(studyPieces(table)).toEqual([
      'alder (0, 39)',
      'ghoul engaged (34, 39)',
      'aloof_rats (150, 39)',
    ]);
  });

  it('continues the investigators under the shroud disc', () => {
    const table = PlayTable.start(
      inStudy
        .withInvestigator(alder, { locationId: study })
        .withInvestigator(bea, { locationId: study })
        .withInvestigator(cleo, { locationId: study })
        .withInvestigator(dov, { locationId: study }),
    );

    expect(studyPieces(table)).toEqual([
      'alder (0, 39)',
      'bea (0, 73)',
      'cleo (0, 143)',
      'dov (0, 177)',
    ]);
  });

  it('continues the loose enemies under the clue disc, down to the foot', () => {
    const table = PlayTable.start(
      inStudy
        .withCard(ghoul, blankEnemy('ghoul'), atLocation(study))
        .withCard(rats, blankEnemy('rats'), atLocation(study))
        .withCard(bats, blankEnemy('bats'), atLocation(study))
        .withCard(cultist, blankEnemy('cultist'), atLocation(study)),
    );

    expect(studyPieces(table)).toEqual([
      'ghoul (150, 39)',
      'rats (150, 73)',
      'bats (150, 143)',
      'cultist (150, 177)',
    ]);
  });
});

// A slip is 14 high, 4 in from the 150 × 210 tile's sides and bottom edge.
describe('slipsBox', () => {
  it.each([
    { count: 1, box: { x: 4, y: 192, width: 142, height: 14 } },
    { count: 2, box: { x: 4, y: 178, width: 142, height: 28 } },
  ])('stacks $count slips up from the foot', ({ count, box }) => {
    expect(slipsBox(count)).toEqual(box);
  });

  // The token row's discs (radius 21 at y 391 on the 300 × 419 scan) top out at 185 on the tile.
  it('stacks a slip from just above the tokens on the foot', () => {
    expect(slipsBox(1, true)).toEqual({ x: 4, y: 169, width: 142, height: 14 });
  });
});

// The foot's token row on the 300-wide scan: centred on 150, 46 apart, at y 391.
describe('footTokenCentre', () => {
  it.each([
    { index: 0, count: 1, centre: { x: 150, y: 391 } },
    { index: 0, count: 2, centre: { x: 127, y: 391 } },
    { index: 1, count: 2, centre: { x: 173, y: 391 } },
    { index: 2, count: 3, centre: { x: 196, y: 391 } },
  ])('puts token $index of $count at $centre.x', ({ index, count, centre }) => {
    expect(footTokenCentre(index, count)).toEqual(centre);
  });
});

describe('onPawn', () => {
  const centre = { x: 24, y: 186 };

  it.each([
    { point: { x: 24, y: 186 }, on: true },
    { point: { x: 38, y: 186 }, on: true },
    { point: { x: 33, y: 195 }, on: true },
    { point: { x: 39, y: 186 }, on: false },
    { point: { x: 35, y: 197 }, on: false },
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
  // A pawn's radius is 14, so the marker's centre sits 14·√½ ≈ 9.9 right of and above the pawn's,
  // and its corners reach 7 from there.
  it('draws a pentagon, point up, on the upper right edge of the pawn', () => {
    const corners = leadMarkerPoints({ x: 100, y: 100 }).map(({ x, y }) => ({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
    }));

    expect(corners).toEqual([
      { x: 109.9, y: 83.1 },
      { x: 116.6, y: 87.9 },
      { x: 114, y: 95.8 },
      { x: 105.8, y: 95.8 },
      { x: 103.2, y: 87.9 },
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
