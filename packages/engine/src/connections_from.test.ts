import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  eachInPlay,
  forEachCard,
  instanceId,
  investigatorId,
  newGame,
  placeDoomOn,
  PlayTable,
  self,
  thatCard,
} from './index';
import type { StatRange } from './abilities/types';

const alice = investigatorId('alice');
const camp = instanceId('camp');
const river = instanceId('river');
const hill = instanceId('hill');
const ruins = instanceId('ruins');
const island = instanceId('island');

/**
 * Alice uses the camp's action, which places 1 doom on each location `range` connections away from
 * the camp. The path goes camp, river, hill, ruins; the island is connected to nothing.
 */
const doomedAt = (range: StatRange) => {
  const table = PlayTable.start(
    newGame()
      .withLocation(
        camp,
        blankLocation('camp', {
          actions: [
            {
              effects: [
                forEachCard(
                  eachInPlay({
                    typeCode: 'location',
                    connectionsFrom: { location: self(), ...range },
                  }),
                  placeDoomOn(thatCard(), 1),
                ),
              ],
            },
          ],
        }),
        { revealed: true },
      )
      .withLocation(river, blankLocation('river'))
      .withLocation(hill, blankLocation('hill'))
      .withLocation(ruins, blankLocation('ruins'))
      .withLocation(island, blankLocation('island'))
      .withConnection(camp, river)
      .withConnection(river, hill)
      .withConnection(hill, ruins)
      .withInvestigator(alice, { locationId: camp })
      .withTurnOf(alice),
  );
  table.useCardAction(alice, camp);
  return [camp, river, hill, ruins, island].filter((id) => table.state.cards[id]?.tokens.doom);
};

describe('locations a number of connections away (connectionsFrom)', () => {
  it.each<{ range: StatRange; name: string; doomed: string[] }>([
    { name: '1 or 2', range: { min: 1, max: 2 }, doomed: [river, hill] },
    { name: 'up to 1, itself included', range: { max: 1 }, doomed: [camp, river] },
    { name: 'exactly 3', range: { min: 3, max: 3 }, doomed: [ruins] },
  ])('names $doomed as the locations $name connections from the camp', ({ range, doomed }) => {
    expect(doomedAt(range)).toEqual(doomed);
  });
});
