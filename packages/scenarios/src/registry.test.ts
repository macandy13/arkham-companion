import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  checkInvariants,
  emptyState,
  execute,
  investigatorId,
  scenario,
} from '@arkham/engine';
import { standardInvestigatorCards, startScenario } from '@arkham/engine/test/utils';
import { CAMPAIGNS, SCENARIOS } from './registry';

describe('SCENARIOS', () => {
  const seats = [
    { playerCount: 1, seed: 1 },
    { playerCount: 2, seed: -7 },
    { playerCount: 3, seed: 2 ** 31 - 1 },
    { playerCount: 4, seed: 0 },
  ];
  const games = SCENARIOS.flatMap(({ definition, cards }) =>
    seats.map((seat) => ({ id: definition.id, definition, cards, ...seat })),
  );

  it.each(games)(
    'sets up $id in a consistent state for $playerCount investigators (seed $seed)',
    ({ definition, cards, playerCount, seed }) => {
      const ctx = { cards: cardDbWith(cards, standardInvestigatorCards), scenario: definition };

      // A scenario played by stand-ins seats the first of them instead of the standard investigators.
      const state = definition.standIns
        ? execute(
            ctx,
            emptyState(),
            scenario.compileSetup(ctx, {
              seed,
              difficulty: 'standard',
              investigators: definition.standIns
                .slice(0, playerCount)
                .map((code) => ({ id: investigatorId(code), code })),
            }),
          ).state
        : startScenario(ctx, { playerCount, seed });

      expect(checkInvariants(state)).toEqual([]);
    },
  );

  it('lists each scenario once', () => {
    const ids = SCENARIOS.map(({ definition }) => definition.id);

    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('CAMPAIGNS', () => {
  it.each(CAMPAIGNS.map((campaign) => ({ id: campaign.definition.id, campaign })))(
    'plays only listed scenarios in $id',
    ({ campaign }) => {
      const listed = SCENARIOS.map(({ definition }) => definition.id);

      expect(listed).toEqual(expect.arrayContaining([...campaign.definition.scenarios]));
    },
  );
});
