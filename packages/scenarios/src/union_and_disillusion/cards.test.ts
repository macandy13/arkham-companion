import { describe, expect, it } from 'vitest';
import { engagedWith, instanceId, investigatorId, newGame, PlayTable } from '@arkham/engine';
import { cardIn } from '@arkham/engine/test/utils';
import {
  FORBIDDING_SHORE_DECISION,
  UNION_AND_DISILLUSION_CODES,
  unionAndDisillusionCards,
} from './cards';
import {
  TWILIGHT_ESTATE_CODES,
  twilightEstateCards,
} from '../disappearance_at_the_twilight_estate/cards';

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

describe('Union and Disillusion Forbidding Shore, alice there without an action and two Shadow Hounds engaged with her in the enemy phase', () => {
  const alice = investigatorId('alice');
  const shore = instanceId('shore');
  const firstHound = instanceId('first_hound');
  const secondHound = instanceId('second_hound');
  const shadowHound = cardIn(twilightEstateCards, TWILIGHT_ESTATE_CODES.shadowHound);

  const enemyPhaseWith = (resources: number): PlayTable => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          shore,
          cardIn(unionAndDisillusionCards, UNION_AND_DISILLUSION_CODES.forbiddingShore),
          { revealed: true },
        )
        .withInvestigator(alice, { locationId: shore, tokens: { resource: resources } })
        .withCard(firstHound, shadowHound, engagedWith(alice))
        .withCard(secondHound, shadowHound, engagedWith(alice))
        .withTurnOf(alice),
    );
    table.endTurn(alice);
    table.nextPhase();
    return table;
  };
  const offered = (table: PlayTable): readonly string[] =>
    table.state.pending
      .filter(({ id }) => id === FORBIDDING_SHORE_DECISION)
      .flatMap(({ options }) => options.map(({ id }) => id));

  it.each([
    { resources: 4, second: ['resources'] },
    { resources: 2, second: [] },
  ])(
    'offers $second for the second attack once the first answer took 2 of her $resources resources, when both attacks come first',
    ({ resources, second }) => {
      const table = enemyPhaseWith(resources);
      table.takeEnemyAttack(firstHound, alice);
      table.takeEnemyAttack(secondHound, alice);
      expect(offered(table)).toEqual(['resources']);

      table.answerDecision(
        FORBIDDING_SHORE_DECISION,
        'scenario.unionAndDisillusion.forbiddingShore.resources',
      );

      expect(table.board.investigator(alice).resources).toBe(resources - 2);
      expect(offered(table)).toEqual(second);
    },
  );

  it.each([
    { resources: 4, second: ['resources'] },
    { resources: 2, second: [] },
  ])(
    'offers $second for the second attack once the first answer took 2 of her $resources resources, when the first choice comes before the second attack',
    ({ resources, second }) => {
      const table = enemyPhaseWith(resources);
      table.takeEnemyAttack(firstHound, alice);
      table.answerDecision(
        FORBIDDING_SHORE_DECISION,
        'scenario.unionAndDisillusion.forbiddingShore.resources',
      );
      table.takeEnemyAttack(secondHound, alice);

      expect(table.board.investigator(alice).resources).toBe(resources - 2);
      expect(offered(table)).toEqual(second);
    },
  );
});
