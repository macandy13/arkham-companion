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
  // Each seat answers a setup question with another of its options, so every option is set up.
  const games = SCENARIOS.flatMap(({ definition, cards }) =>
    seats.map((seat, index) => {
      const choices = Object.fromEntries(
        scenario
          .setupChoicesOf(definition.setup)
          .map(({ key, options }) => [key, options[index % options.length]?.key ?? '']),
      );
      return { id: definition.id, definition, cards, choices, ...seat };
    }),
  );

  it.each(games)(
    'sets up $id in a consistent state for $playerCount investigators (seed $seed, $choices)',
    ({ definition, cards, playerCount, seed, choices }) => {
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
        : startScenario(ctx, { playerCount, seed, choices });

      expect(checkInvariants(state)).toEqual([]);
    },
  );

  it.each(SCENARIOS.map(({ definition, cards }) => ({ id: definition.id, definition, cards })))(
    'holds the card each agenda or act of $id is printed with on its back',
    ({ definition, cards }) => {
      const stageCards = [
        definition.agendaDeck,
        definition.actDeck,
        ...(definition.furtherAgendaDecks ?? []),
        ...(definition.furtherActDecks ?? []),
      ].flat();
      const missing = stageCards.flatMap((code) => {
        const reverseCard = cards.get(code)?.reverseCard;
        return reverseCard === undefined || cards.get(reverseCard)
          ? []
          : [`${code} → ${reverseCard}`];
      });

      expect(missing).toEqual([]);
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
