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
