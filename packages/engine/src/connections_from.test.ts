import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  cardCode,
  eachInPlay,
  forEachCard,
  instanceId,
  investigatorId,
  newGame,
  onlyCopy,
  placeDoomOn,
  PlayTable,
  self,
  thatCard,
} from './index';
import { rejectionOf } from '../test/utils';
import type { RelativeCard, StatRange } from './abilities/types';

const alice = investigatorId('alice');
const camp = instanceId('camp');
const river = instanceId('river');
const hill = instanceId('hill');
const ruins = instanceId('ruins');
const island = instanceId('island');

/**
 * Alice uses the camp's action, which places 1 doom on each location `range` connections away from
 * the camp, or from `from`. The path goes camp, river, hill, ruins; the island is connected to nothing.
 */
const doomedAt = (range: StatRange, from: RelativeCard = self()) => {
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
                    connectionsFrom: { location: from, ...range },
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

  it('names no location when they are counted from a card the game does not hold', () => {
    const lostCity = onlyCopy(cardCode('lost_city'));

    // With no location to place doom on, the action would do nothing and is refused.
    expect(rejectionOf(() => doomedAt({ max: 3 }, lostCity))).toMatchObject({
      code: 'changesNothing',
    });
  });
});
