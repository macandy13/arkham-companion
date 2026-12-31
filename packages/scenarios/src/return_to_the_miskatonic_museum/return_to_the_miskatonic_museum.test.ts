import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  cardDbWith,
  encounterDeck,
  instanceId,
  investigatorCode,
  investigatorId,
  newGame,
  PlayTable,
  type GameState,
  type InvestigatorSeat,
  type ScenarioContext,
} from '@arkham/engine';
import { cardIn, codesIn, onlyCopyOf, standardInvestigatorCards } from '@arkham/engine/test/utils';
import {
  EXHIBIT_DECK,
  MUSEUM,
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
  return PlayTable.setUp(ctx, { seed, investigators: tankAlone }).state;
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

describe('the new Exhibit Halls on the map', () => {
  it.each([
    { hall: 'Medieval Exhibit', code: codes.medievalExhibit },
    { hall: 'The Archives', code: codes.theArchives },
  ])('lets the tank move from the Museum Halls into $hall once it is in play', ({ code }) => {
    const seedWithBothNewHalls = 2;
    const table = PlayTable.setUp(ctx, { seed: seedWithBothNewHalls, investigators: tankAlone });
    expect(codesIn(table.state, { kind: 'scenarioDeck', deck: EXHIBIT_DECK })).toEqual(
      expect.arrayContaining([codes.medievalExhibit, codes.theArchives]),
    );
    table.play({ type: 'Advance', deck: 'act' });
    const hall = onlyCopyOf(table.state, code);
    const museumHalls = onlyCopyOf(table.state, core.museumHalls);

    table.play({ type: 'PutLocationIntoPlay', locationId: hall, mapId: MUSEUM });
    table.play({ type: 'MoveInvestigator', investigatorId: tank, to: museumHalls });
    table.play({ type: 'MoveInvestigator', investigatorId: tank, to: hall });

    expect(table.board.locationOf(tank)).toBe(hall);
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
