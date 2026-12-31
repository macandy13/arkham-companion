import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { cardIn, deferredCommands, rejectionOf } from '@arkham/engine/test/utils';
import { LOST_IN_TIME_AND_SPACE_CODES as codes, lostInTimeAndSpaceCards } from './cards';

const alice = investigatorId('alice');
const bob = investigatorId('bob');

describe('The Edge of the Universe', () => {
  const edge = instanceId('edge');
  const bridge = instanceId('bridge');

  it('keeps alice there from drawing her upkeep card, but not bob elsewhere', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(edge, cardIn(lostInTimeAndSpaceCards, codes.theEdgeOfTheUniverse), {
          revealed: true,
        })
        .withLocation(bridge, blankLocation('bridge'), { revealed: true })
        .withInvestigator(alice, { locationId: edge })
        .withInvestigator(bob, { locationId: bridge })
        .withTurnOf(alice),
    );
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);

    table.nextPhase();
    table.nextPhase();

    expect(deferredCommands(table.events)).toEqual([
      { type: 'DrawCards', investigatorId: bob, amount: 1 },
    ]);
  });
});

describe('Yog-Sothoth', () => {
  const yogSothoth = instanceId('yog_sothoth');
  const bridge = instanceId('bridge');

  it('cannot be evaded', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(bridge, blankLocation('bridge'), { revealed: true })
        .withInvestigator(alice, { locationId: bridge })
        .withCard(yogSothoth, cardIn(lostInTimeAndSpaceCards, codes.yogSothoth), engagedWith(alice))
        .withTurnOf(alice),
    );

    expect(rejectionOf(() => table.evade(alice, yogSothoth))).toEqual({
      code: 'enemyCannotBeEvaded',
      cardId: yogSothoth,
    });
  });
});
