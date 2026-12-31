import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  cardDbWith,
  emptyState,
  encounterDeck,
  execute,
  instanceId,
  investigatorCode,
  investigatorId,
  newGame,
  PlayTable,
  scenario,
  type GameState,
  type InvestigatorSeat,
  type ScenarioContext,
} from '@arkham/engine';
import { cardIn, codesIn, standardInvestigatorCards } from '@arkham/engine/test/utils';
import {
  EXHIBIT_DECK,
  MISKATONIC_MUSEUM_CODES,
  RETURN_TO_THE_MISKATONIC_MUSEUM_CODES,
  returnToTheMiskatonicMuseum,
  returnToTheMiskatonicMuseumCards,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheMiskatonicMuseumCards, standardInvestigatorCards),
  scenario: returnToTheMiskatonicMuseum,
};
const core = MISKATONIC_MUSEUM_CODES;
const codes = RETURN_TO_THE_MISKATONIC_MUSEUM_CODES;
const tank = investigatorId('tank');

/** The tank alone, as the only seat. */
const tankAlone: InvestigatorSeat[] = [{ id: tank, code: investigatorCode(tank) }];

/** A standalone game of Return to The Miskatonic Museum for the tank, shuffled by `seed`. */
function started(seed: number): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    difficulty: 'standard',
    investigators: tankAlone,
  });
  return execute(ctx, emptyState(), setup).state;
}

/** The eight Exhibit Halls of the original and the Return to box. */
const allEightHalls = [
  core.athabaskanExhibit,
  core.medusaExhibit,
  core.natureExhibit,
  core.egyptianExhibit,
  core.hallOfTheDead,
  core.restrictedHall,
  codes.medievalExhibit,
  codes.theArchives,
];

describe('Return to The Miskatonic Museum setup', () => {
  it.each([1, 2, 3, 4, 5, 6])(
    'builds the Exhibit deck of 6 of the 8 halls, the Restricted Hall among the bottom 3, and leaves the other 2 out of the game (seed %i)',
    (seed) => {
      const state = started(seed);
      const exhibits = codesIn(state, { kind: 'scenarioDeck', deck: EXHIBIT_DECK });
      const removed = codesIn(state, { kind: 'outOfGame' });

      expect(exhibits).toHaveLength(6);
      expect(new Set(exhibits).size).toBe(6);
      expect(exhibits.slice(3)).toContain(core.restrictedHall);
      expect(removed).toHaveLength(2);
      expect([...exhibits, ...removed].sort()).toEqual([...allEightHalls].sort());
    },
  );

  it('puts a new Exhibit Hall into the deck in some games and leaves it out in others', () => {
    const decks = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
      codesIn(started(seed), { kind: 'scenarioDeck', deck: EXHIBIT_DECK }),
    );

    expect(decks.some((deck) => deck.includes(codes.medievalExhibit))).toBe(true);
    expect(decks.some((deck) => !deck.includes(codes.medievalExhibit))).toBe(true);
  });

  it('builds the encounter deck from the Return to sets in place of the ones they replace', () => {
    const setsInTheDeck = new Set(
      codesIn(started(1), encounterDeck).map((code) => cardIn(ctx.cards, code).encounterCode),
    );

    expect([...setsInTheDeck].sort()).toEqual(
      [
        'bad_luck',
        'beyond_the_threshold',
        'creeping_cold',
        'return_to_the_miskatonic_museum',
        'secret_doors',
        'sorcery',
        'the_miskatonic_museum',
      ].sort(),
    );
  });
});

describe('Exhibit Hall (Medieval Exhibit)', () => {
  it('deals alice 1 damage after she fails to investigate it', () => {
    const alice = investigatorId('alice');
    const exhibit = instanceId('medieval_exhibit');
    const table = PlayTable.start(
      newGame()
        .withLocation(exhibit, cardIn(ctx.cards, codes.medievalExhibit), { revealed: true })
        .withLocation(instanceId('hall'), blankLocation('hall'))
        .withInvestigator(alice, { locationId: exhibit })
        .withTurnOf(alice),
    );

    table.investigate(alice, { result: 'fail' });
    table.takeWounds(alice);

    expect(table.board.investigator(alice).damage).toBe(1);
  });
});
