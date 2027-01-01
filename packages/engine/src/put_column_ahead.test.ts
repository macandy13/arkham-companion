import { describe, expect, it } from 'vitest';
import { rejectionOf } from '../test/utils';
import {
  blankLocation,
  cardCode,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  PlayTable,
  putColumnAhead,
  self,
  whenRevealed,
  scenarioDeck,
  scenarioDeckName,
  setAside,
  type GridCell,
  type InstanceId,
} from './index';

const road = mapId('road');
const roadDeck = scenarioDeckName('road');
const longWayAround = cardCode('long_way_around');
/** One definition for both copies: the builder refuses two different cards under one code. */
const longWayAroundCard = blankLocation(longWayAround);
const frontRoad = instanceId('front_road');
const rearRoad = instanceId('rear_road');
const topOfRoadDeck = instanceId('top_of_road_deck');
const secondOfRoadDeck = instanceId('second_of_road_deck');
const firstDetour = instanceId('first_long_way_around');
const secondDetour = instanceId('second_long_way_around');
const alice = investigatorId('alice');
/** The front road location's place: two card steps in from the left edge, one down from the top. */
const frontCell: GridCell = { column: 6, row: 3 };

/**
 * Alice at the revealed front road location on the road map, with the rear one a card step left
 * of it, the top and second cards in the Road deck, and two Long Way Around set aside.
 */
const roadWithDetours = () =>
  newGame()
    .withMap(road, { name: 'Road' })
    .withLocation(rearRoad, blankLocation('rear_road'), {
      revealed: true,
      map: road,
      at: { column: 3, row: 3 },
    })
    .withLocation(frontRoad, blankLocation('front_road'), {
      revealed: true,
      map: road,
      at: frontCell,
    })
    .withCard(topOfRoadDeck, blankLocation('top_of_road_deck'), scenarioDeck(roadDeck))
    .withCard(secondOfRoadDeck, blankLocation('second_of_road_deck'), scenarioDeck(roadDeck))
    .withCard(firstDetour, longWayAroundCard, setAside)
    .withCard(secondDetour, longWayAroundCard, setAside)
    .withInvestigator(alice, { locationId: frontRoad });

const columnAheadCommand = (count: number, locationId = frontRoad) => ({
  type: 'PutColumnAhead' as const,
  locationId,
  count,
  first: scenarioDeck(roadDeck),
  fillWith: longWayAround,
});

/** Where each of `cards` lies: its cell on the road map, or the kind of zone it is in. */
const placesOf = (table: PlayTable, cards: readonly InstanceId[]) =>
  cards.map(
    (card) => table.state.board.maps[road]?.layout[card] ?? table.state.cards[card]?.zone.kind,
  );

describe('putting a new column of road locations ahead of a location (Road X)', () => {
  it('puts the top of the Road deck one card step ahead of the front location, unrevealed', () => {
    const table = PlayTable.start(roadWithDetours());

    table.play(columnAheadCommand(1));

    expect({
      at: table.state.board.maps[road]?.layout[topOfRoadDeck],
      revealed: table.state.cards[topOfRoadDeck]?.faceUp,
      second: table.state.cards[secondOfRoadDeck]?.zone,
    }).toEqual({ at: { column: 9, row: 3 }, revealed: false, second: scenarioDeck(roadDeck) });
  });

  it('puts the top of the Road deck and both Long Way Around one above the other in random places', () => {
    const table = PlayTable.start(roadWithDetours().withSeed(1));

    table.play(columnAheadCommand(3));

    expect(
      [topOfRoadDeck, firstDetour, secondDetour]
        .map((card) => table.state.board.maps[road]?.layout[card])
        .sort((above, below) => (above?.row ?? 0) - (below?.row ?? 0)),
    ).toEqual([
      { column: 9, row: 0 },
      { column: 9, row: 3 },
      { column: 9, row: 6 },
    ]);
  });

  it('logs one random pick for each place in the new column', () => {
    const table = PlayTable.start(roadWithDetours());

    table.play(columnAheadCommand(2));

    expect(table.events.filter((event) => event.type === 'PickedAtRandom')).toHaveLength(2);
  });

  it('uses as many Long Way Around as there are when Road 4 asks for more', () => {
    const table = PlayTable.start(roadWithDetours());

    table.play(columnAheadCommand(4));

    expect(placesOf(table, [topOfRoadDeck, firstDetour, secondDetour, secondOfRoadDeck])).toEqual([
      expect.objectContaining({ column: 9 }),
      expect.objectContaining({ column: 9 }),
      expect.objectContaining({ column: 9 }),
      'scenarioDeck',
    ]);
  });

  it('puts only one Long Way Around for Road 2 once the Road deck is empty', () => {
    const table = PlayTable.start(
      newGame()
        .withMap(road, { name: 'Road' })
        .withLocation(frontRoad, blankLocation('front_road'), {
          revealed: true,
          map: road,
          at: frontCell,
        })
        .withCard(firstDetour, longWayAroundCard, setAside)
        .withCard(secondDetour, longWayAroundCard, setAside)
        .withInvestigator(alice, { locationId: frontRoad }),
    );

    table.play(columnAheadCommand(2));

    expect(placesOf(table, [firstDetour, secondDetour])).toEqual([
      expect.objectContaining({ column: 9 }),
      'setAside',
    ]);
  });

  it('shifts the whole map down when the new column reaches above the top edge', () => {
    const table = PlayTable.start(
      newGame()
        .withMap(road, { name: 'Road' })
        .withLocation(frontRoad, blankLocation('front_road'), {
          revealed: true,
          map: road,
          at: { column: 0, row: 0 },
        })
        .withCard(topOfRoadDeck, blankLocation('top_of_road_deck'), scenarioDeck(roadDeck))
        .withCard(firstDetour, longWayAroundCard, setAside)
        .withInvestigator(alice, { locationId: frontRoad }),
    );

    table.play(columnAheadCommand(2));

    expect(table.state.board.maps[road]?.layout).toEqual({
      [frontRoad]: { column: 0, row: 1 },
      [topOfRoadDeck]: expect.objectContaining({ column: 3 }),
      [firstDetour]: expect.objectContaining({ column: 3 }),
    });
    expect(
      [topOfRoadDeck, firstDetour]
        .map((card) => table.state.board.maps[road]?.layout[card]?.row)
        .sort(),
    ).toEqual([0, 3]);
  });

  it('puts nothing ahead of the rear location, which already has the front one ahead of it', () => {
    const table = PlayTable.start(roadWithDetours());

    table.play(columnAheadCommand(2, rearRoad));

    expect(placesOf(table, [topOfRoadDeck, firstDetour])).toEqual(['scenarioDeck', 'setAside']);
  });

  it('puts nothing ahead for a Road 0, which asks for no location at all', () => {
    const table = PlayTable.start(roadWithDetours());

    table.play(columnAheadCommand(0, frontRoad));

    expect(placesOf(table, [topOfRoadDeck, firstDetour])).toEqual(['scenarioDeck', 'setAside']);
  });

  it('refuses a card still in the Road deck', () => {
    const table = PlayTable.start(roadWithDetours());

    const rejection = rejectionOf(() => table.play(columnAheadCommand(1, topOfRoadDeck)));

    expect(rejection).toEqual({ code: 'notALocation', cardId: topOfRoadDeck });
  });
});

describe('a road location that brings a new column ahead as it is revealed (Road 2)', () => {
  it('puts the top of the Road deck and a Long Way Around ahead of the fork once it is revealed', () => {
    const fork = instanceId('fork_in_the_road');
    const table = PlayTable.start(
      roadWithDetours().withLocation(
        fork,
        blankLocation('fork_in_the_road', {
          abilities: [whenRevealed(putColumnAhead(self(), 2, roadDeck, longWayAround))],
        }),
        { map: road, at: { column: 9, row: 3 } },
      ),
    );

    table.play({ type: 'RevealLocation', locationId: fork });

    expect(placesOf(table, [topOfRoadDeck, firstDetour, secondDetour])).toEqual([
      expect.objectContaining({ column: 12 }),
      expect.objectContaining({ column: 12 }),
      'setAside',
    ]);
  });
});
