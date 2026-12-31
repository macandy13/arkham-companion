import { describe, expect, it } from 'vitest';
import { logCarrying } from '../test/utils';
import {
  blankLocation,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  gainResources,
  sufferTrauma,
  you,
  type GameBuilder,
} from './index';

describe('“Suffer 1 physical trauma” during a game, without a defeat', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const cliff = instanceId('cliff');
  const cliffCard = blankLocation('cliff', {
    actions: [{ effects: [sufferTrauma('physical'), gainResources(1, you())] }],
  });
  /** Alice, without resources, uses the cliff's "suffer 1 physical trauma and gain 1 resource", with bob there too. */
  const aliceClimbs = (played: (game: GameBuilder) => GameBuilder) => {
    const table = PlayTable.start(
      played(
        newGame()
          .withLocation(cliff, cliffCard, { revealed: true })
          .withInvestigator(alice, { locationId: cliff, tokens: { resource: 0 } })
          .withInvestigator(bob, { locationId: cliff })
          .withTurnOf(alice),
      ),
    );
    table.useCardAction(alice, cliff);
    return table;
  };

  it('notes 1 physical trauma for alice, not bob, and deals her no damage now', () => {
    const table = aliceClimbs((game) => game.withCampaign(logCarrying({ alice: [], bob: [] })));

    const aliceCode = table.state.investigators.find(({ id }) => id === alice)?.code;
    expect(table.state.traumaSufferedInGame).toEqual([{ code: aliceCode, trauma: 'physical' }]);
    expect(table.board.investigator(alice)).toMatchObject({ damage: 0, status: 'active' });
  });

  it('notes nothing in a standalone game, which has no campaign log', () => {
    const table = aliceClimbs((game) => game);

    expect(table.state.traumaSufferedInGame).toBeUndefined();
    expect(table.board.investigator(alice).resources).toBe(1);
  });
});
