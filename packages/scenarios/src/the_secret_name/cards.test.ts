import { describe, expect, it } from 'vitest';
import { instanceId, investigatorId, newGame, PlayTable, type CardCode } from '@arkham/engine';
import { cardIn } from '@arkham/engine/test/utils';
import { SECRET_NAME_CODES, secretNameCards } from './cards';

describe('The Secret Name haunted locations', () => {
  const alice = investigatorId('alice');
  const room = instanceId('room');

  it.each<{ name: string; code: CardCode; resources: number; actions: number }>([
    { name: 'Moldy Halls', code: SECRET_NAME_CODES.moldyHalls, resources: 0, actions: 2 },
    {
      name: 'Witch House Ruins',
      code: SECRET_NAME_CODES.witchHouseRuins,
      resources: 3,
      actions: 1,
    },
  ])(
    'leaves alice $resources resources and $actions actions after she fails to investigate the $name',
    ({ code, resources, actions }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(room, cardIn(secretNameCards, code), { revealed: true })
          .withInvestigator(alice, { locationId: room, tokens: { resource: 3 } })
          .withTurnOf(alice),
      );

      table.investigate(alice, { result: 'fail' });

      expect(table.board.investigator(alice)).toMatchObject({ resources, actions });
    },
  );
});
