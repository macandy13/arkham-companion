import { describe, expect, it } from 'vitest';
import { instanceId, investigatorId, newGame, PlayTable } from '@arkham/engine';
import { cardIn } from '@arkham/engine/test/utils';
import {
  FORBIDDING_SHORE_DECISION,
  UNION_AND_DISILLUSION_CODES,
  unionAndDisillusionCards,
} from './cards';

describe('Union and Disillusion Forbidding Shore, alice there with 3 resources on her turn', () => {
  const alice = investigatorId('alice');
  const shore = instanceId('shore');

  it.each([
    { option: 'action', actions: 1, resources: 3 },
    { option: 'resources', actions: 2, resources: 1 },
  ])(
    'leaves alice $actions actions and $resources resources when she fails to investigate it and picks $option',
    ({ option, actions, resources }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(
            shore,
            cardIn(unionAndDisillusionCards, UNION_AND_DISILLUSION_CODES.forbiddingShore),
            { revealed: true },
          )
          .withInvestigator(alice, { locationId: shore, tokens: { resource: 3 } })
          .withTurnOf(alice),
      );
      table.investigate(alice, { result: 'fail' });

      table.answerDecision(
        FORBIDDING_SHORE_DECISION,
        `scenario.unionAndDisillusion.forbiddingShore.${option}`,
      );

      expect(table.board.investigator(alice)).toMatchObject({ actions, resources });
    },
  );
});

describe('Union and Disillusion Forbidding Shore when alice can lose only one of the two', () => {
  const alice = investigatorId('alice');
  const shore = instanceId('shore');

  it.each([
    { name: 'no resources', resources: 0, spentActions: 1, offered: ['action'] },
    { name: 'no action left', resources: 3, spentActions: 2, offered: ['resources'] },
  ])(
    'offers alice, with $name, only $offered when she fails to investigate it',
    ({ resources, spentActions, offered }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(
            shore,
            cardIn(unionAndDisillusionCards, UNION_AND_DISILLUSION_CODES.forbiddingShore),
            { revealed: true },
          )
          .withInvestigator(alice, { locationId: shore, tokens: { resource: resources } })
          .withTurnOf(alice),
      );
      table.spendAction(alice, spentActions);

      table.investigate(alice, { result: 'fail' });

      expect(table.state.pending.flatMap(({ options }) => options.map(({ id }) => id))).toEqual(
        offered,
      );
    },
  );
});
