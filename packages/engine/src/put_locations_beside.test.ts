import { describe, expect, it } from 'vitest';
import { rejectionOf } from '../test/utils';
import {
  afterALocationIsRevealed,
  blankAct,
  blankLocation,
  instanceId,
  investigatorId,
  itsLocation,
  mapId,
  newGame,
  PlayTable,
  putTopLocationsBeside,
  scenarioDeck,
  scenarioDeckName,
  type GridCell,
  type MapSide,
} from './index';

const caverns = mapId('caverns');
const tidalTunnels = scenarioDeckName('tidal_tunnel');
const chamber = instanceId('unfamiliar_chamber');
const firstTunnel = instanceId('first_tunnel');
const secondTunnel = instanceId('second_tunnel');
const thirdTunnel = instanceId('third_tunnel');
const alice = investigatorId('alice');
/** The Unfamiliar Chamber's place: one card step (3 cells) in from the grid's left and top edges. */
const chamberCell: GridCell = { column: 3, row: 3 };
/** The places one card step below, left, right and above the chamber. */
const belowChamber: GridCell = { column: 3, row: 6 };
const leftOfChamber: GridCell = { column: 0, row: 3 };
const rightOfChamber: GridCell = { column: 6, row: 3 };
const aboveChamber: GridCell = { column: 3, row: 0 };

/**
 * Alice in the revealed Unfamiliar Chamber, alone on the caverns map at `chamberCell`, with the
 * first, second and third tunnels in the Tidal Tunnel deck in that order from the top.
 */
const pitWithTunnels = () =>
  newGame()
    .withMap(caverns, { name: 'Caverns' })
    .withLocation(chamber, blankLocation('unfamiliar_chamber'), {
      revealed: true,
      map: caverns,
      at: chamberCell,
    })
    .withCard(firstTunnel, blankLocation('first_tunnel'), scenarioDeck(tidalTunnels))
    .withCard(secondTunnel, blankLocation('second_tunnel'), scenarioDeck(tidalTunnels))
    .withCard(thirdTunnel, blankLocation('third_tunnel'), scenarioDeck(tidalTunnels))
    .withInvestigator(alice, { locationId: chamber });

const putBeside = (sides: readonly MapSide[]) => ({
  type: 'PutLocationsBeside' as const,
  from: scenarioDeck(tidalTunnels),
  locationId: chamber,
  sides,
});

describe('putting locations from a deck beside a location', () => {
  it('puts the top three tunnels below, left and right of the chamber, unrevealed', () => {
    const table = PlayTable.start(pitWithTunnels());

    table.play(putBeside(['below', 'left', 'right']));

    expect(
      [firstTunnel, secondTunnel, thirdTunnel].map((tunnel) => ({
        cell: table.state.board.maps[caverns]?.layout[tunnel],
        revealed: table.state.cards[tunnel]?.faceUp,
      })),
    ).toEqual([
      { cell: belowChamber, revealed: false },
      { cell: leftOfChamber, revealed: false },
      { cell: rightOfChamber, revealed: false },
    ]);
  });

  it('skips the occupied place below the chamber, leaving the second tunnel on the deck', () => {
    const lowerCave = instanceId('lower_cave');
    const table = PlayTable.start(
      pitWithTunnels().withLocation(lowerCave, blankLocation('lower_cave'), {
        map: caverns,
        at: belowChamber,
      }),
    );

    table.play(putBeside(['below', 'right']));

    expect([
      table.state.board.maps[caverns]?.layout[firstTunnel],
      table.state.cards[secondTunnel]?.zone,
    ]).toEqual([rightOfChamber, scenarioDeck(tidalTunnels)]);
  });

  it('shifts the whole map one card step right to put a tunnel left of the cave at the grid’s left edge', () => {
    const edgeCave = instanceId('edge_cave');
    const table = PlayTable.start(
      pitWithTunnels().withLocation(edgeCave, blankLocation('edge_cave'), {
        revealed: true,
        map: caverns,
        at: leftOfChamber,
      }),
    );

    table.play({ ...putBeside(['left']), locationId: edgeCave });

    expect(table.state.board.maps[caverns]?.layout).toEqual({
      [firstTunnel]: { column: 0, row: 3 },
      [edgeCave]: { column: 3, row: 3 },
      [chamber]: { column: 6, row: 3 },
    });
  });

  it('puts the second tunnel below the chamber where the shift for the first one moved it', () => {
    const table = PlayTable.start(
      newGame()
        .withMap(caverns, { name: 'Caverns' })
        .withLocation(chamber, blankLocation('unfamiliar_chamber'), {
          revealed: true,
          map: caverns,
          at: { column: 0, row: 0 },
        })
        .withCard(firstTunnel, blankLocation('first_tunnel'), scenarioDeck(tidalTunnels))
        .withCard(secondTunnel, blankLocation('second_tunnel'), scenarioDeck(tidalTunnels))
        .withInvestigator(alice, { locationId: chamber }),
    );

    table.play(putBeside(['left', 'below']));

    expect(table.state.board.maps[caverns]?.layout).toEqual({
      [firstTunnel]: { column: 0, row: 0 },
      [chamber]: { column: 3, row: 0 },
      [secondTunnel]: { column: 3, row: 3 },
    });
  });

  describe('with fewer tunnels left than free places', () => {
    /** Alice in the revealed chamber at `chamberCell`, only the first tunnel left in the deck. */
    const pitWithOneTunnel = () =>
      newGame()
        .withMap(caverns, { name: 'Caverns' })
        .withLocation(chamber, blankLocation('unfamiliar_chamber'), {
          revealed: true,
          map: caverns,
          at: chamberCell,
        })
        .withCard(firstTunnel, blankLocation('first_tunnel'), scenarioDeck(tidalTunnels))
        .withInvestigator(alice, { locationId: chamber });

    it('asks the lead which free place beside the chamber the last tunnel goes to', () => {
      const table = PlayTable.start(pitWithOneTunnel());

      table.play(putBeside(['below', 'left', 'right']));

      expect(table.state.pending).toEqual([
        expect.objectContaining({
          prompt: 'decision.choosePlaceBeside',
          subject: chamber,
          decider: { kind: 'lead' },
          options: [
            expect.objectContaining({ label: 'decision.placeBeside.below' }),
            expect.objectContaining({ label: 'decision.placeBeside.left' }),
            expect.objectContaining({ label: 'decision.placeBeside.right' }),
          ],
        }),
      ]);
    });

    it('puts the last tunnel right of the chamber when the lead picks that place', () => {
      const table = PlayTable.start(pitWithOneTunnel());
      table.play(putBeside(['below', 'left', 'right']));

      table.answerOnly('place beside.right');

      expect(table.state.board.maps[caverns]?.layout).toEqual({
        [chamber]: chamberCell,
        [firstTunnel]: rightOfChamber,
      });
      expect(table.state.pending).toEqual([]);
    });

    it('asks again for the second of two tunnels, among the places still free', () => {
      const table = PlayTable.start(
        pitWithOneTunnel().withCard(
          secondTunnel,
          blankLocation('second_tunnel'),
          scenarioDeck(tidalTunnels),
        ),
      );
      table.play(putBeside(['below', 'left', 'right']));
      table.answerOnly('place beside.left');

      table.answerOnly('place beside.right');

      expect(table.state.board.maps[caverns]?.layout).toEqual({
        [chamber]: chamberCell,
        [firstTunnel]: leftOfChamber,
        [secondTunnel]: rightOfChamber,
      });
    });

    it('puts nothing and asks nothing once the Tidal Tunnel deck is empty', () => {
      const table = PlayTable.start(pitWithOneTunnel());
      table.play(putBeside(['below']));

      table.play(putBeside(['left', 'right']));

      expect(table.state.board.maps[caverns]?.layout).toEqual({
        [chamber]: chamberCell,
        [firstTunnel]: belowChamber,
      });
      expect(table.state.pending).toEqual([]);
    });
  });

  it('refuses a location on the caverns map that has no place in its layout', () => {
    const unplacedCave = instanceId('unplaced_cave');
    const table = PlayTable.start(
      pitWithTunnels().withLocation(unplacedCave, blankLocation('unplaced_cave'), {
        revealed: true,
        map: caverns,
      }),
    );

    const rejection = rejectionOf(() =>
      table.play({ ...putBeside(['below']), locationId: unplacedCave }),
    );

    expect(rejection).toEqual({ code: 'notALocation', cardId: unplacedCave });
  });

  it('refuses a card still in the Tidal Tunnel deck', () => {
    const table = PlayTable.start(pitWithTunnels());

    const rejection = rejectionOf(() =>
      table.play({ ...putBeside(['below']), locationId: firstTunnel }),
    );

    expect(rejection).toEqual({ code: 'notALocation', cardId: firstTunnel });
  });
});

describe('putting locations beside a location, turned away from another', () => {
  const hub = instanceId('hub');
  /** The chamber at `chamberCell` and the hub at `hubAt` on the caverns map. */
  const withHubAt = (hubAt: GridCell) =>
    PlayTable.start(
      pitWithTunnels().withLocation(hub, blankLocation('hub'), { map: caverns, at: hubAt }),
    );

  it.each<{ hubIs: string; hubAt: GridCell; sides: MapSide[]; placed: GridCell }>([
    {
      hubIs: 'above the chamber',
      hubAt: aboveChamber,
      sides: ['below'],
      placed: belowChamber,
    },
    {
      hubIs: 'below the chamber',
      hubAt: { column: 3, row: 12 },
      sides: ['below'],
      placed: aboveChamber,
    },
    {
      hubIs: 'left of the chamber',
      hubAt: { column: 0, row: 9 },
      sides: ['left'],
      placed: rightOfChamber,
    },
    {
      hubIs: 'right of the chamber',
      hubAt: { column: 12, row: 9 },
      sides: ['left'],
      placed: leftOfChamber,
    },
    {
      hubIs: 'in the chamber’s column, below it',
      hubAt: { column: 3, row: 12 },
      sides: ['left'],
      placed: leftOfChamber,
    },
  ])(
    'puts the tunnel for $sides at $placed.column, $placed.row with the hub $hubIs',
    ({ hubAt, sides, placed }) => {
      const table = withHubAt(hubAt);

      table.play({ ...putBeside(sides), awayFrom: hub });

      expect(table.state.board.maps[caverns]?.layout[firstTunnel]).toEqual(placed);
    },
  );

  it('asks the lead between the turned places when the deck falls short, and puts the tunnel where they pick', () => {
    const table = withHubAt({ column: 3, row: 12 });
    table.play({ type: 'MoveCard', cardId: secondTunnel, to: { kind: 'outOfGame' } });
    table.play({ type: 'MoveCard', cardId: thirdTunnel, to: { kind: 'outOfGame' } });

    table.play({ ...putBeside(['below', 'left']), awayFrom: hub });
    table.answerOnly('place beside.above');

    expect(table.state.board.maps[caverns]?.layout[firstTunnel]).toEqual(aboveChamber);
  });
});

describe('a card that brings tunnels beside each location revealed', () => {
  it('puts the top tunnels around the first tunnel once it is revealed ("After a location is revealed")', () => {
    const theEscape = blankAct('the_escape', {
      abilities: [
        afterALocationIsRevealed(
          putTopLocationsBeside(tidalTunnels, itsLocation(), ['below', 'left', 'right']),
        ),
      ],
    });
    const table = PlayTable.start(pitWithTunnels().withAct(instanceId('the_escape'), theEscape));
    table.play(putBeside(['below']));

    table.play({ type: 'RevealLocation', locationId: firstTunnel });
    // Two tunnels are left for three free places around the first tunnel: the lead places them.
    table.answerOnly('place beside.below');
    table.answerOnly('place beside.left');

    const belowFirstTunnel: GridCell = { column: 3, row: 9 };
    const leftOfFirstTunnel: GridCell = { column: 0, row: 6 };
    expect([
      table.state.board.maps[caverns]?.layout[secondTunnel],
      table.state.board.maps[caverns]?.layout[thirdTunnel],
    ]).toEqual([belowFirstTunnel, leftOfFirstTunnel]);
  });
});
