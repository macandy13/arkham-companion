import { describe, expect, it } from 'vitest';
import { blankLocation, instanceId, investigatorId, mapId, newGame, PlayTable } from './index';

const caverns = mapId('caverns');
const chamber = instanceId('unfamiliar_chamber');
const lowerTunnel = instanceId('lower_tunnel');
const cornerTunnel = instanceId('corner_tunnel');
const alice = investigatorId('alice');

/**
 * Alice in the Unfamiliar Chamber on the caverns map, the lower tunnel one card step (3 cells)
 * below it, and the corner tunnel one card step left of the lower tunnel, so diagonal to the
 * chamber. No card prints a connection symbol.
 */
const caves = newGame()
  .withMap(caverns, { name: 'Caverns' })
  .withLocation(chamber, blankLocation('unfamiliar_chamber'), {
    revealed: true,
    map: caverns,
    at: { column: 3, row: 3 },
  })
  .withLocation(lowerTunnel, blankLocation('lower_tunnel'), {
    map: caverns,
    at: { column: 3, row: 6 },
  })
  .withLocation(cornerTunnel, blankLocation('corner_tunnel'), {
    map: caverns,
    at: { column: 0, row: 6 },
  })
  .withInvestigator(alice, { locationId: chamber });

describe('adjacent locations in a scenario that connects them throughout', () => {
  it('connects the chamber to the tunnel below it, and that tunnel to the corner one beside it, but not the chamber to the corner tunnel diagonally away', () => {
    const table = PlayTable.start(caves.withAdjacentConnections());

    expect([table.board.connectedTo(chamber), table.board.connectedTo(lowerTunnel)]).toEqual([
      [lowerTunnel],
      [chamber, cornerTunnel],
    ]);
  });

  it('leaves the chamber and the tunnel below it unconnected in a scenario that doesn’t', () => {
    const table = PlayTable.start(caves);

    expect(table.board.connectedTo(chamber)).toEqual([]);
  });
});
