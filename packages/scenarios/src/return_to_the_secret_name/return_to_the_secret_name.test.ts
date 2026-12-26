import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  scenario,
  zoneKey,
  type CardCode,
  type GameState,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import { investigatorSeats, standardInvestigatorCards } from '@arkham/engine/test/utils';
import { SECRET_NAME_CODES, UNKNOWN_PLACES } from '../the_secret_name/cards';
import { UNKNOWN_PLACES_DECK } from '../the_secret_name/scenario';
import {
  NEW_UNKNOWN_PLACES,
  RETURN_TO_THE_SECRET_NAME_CODES,
  returnToTheSecretNameCards,
} from './cards';
import { returnToTheSecretName } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheSecretNameCards, standardInvestigatorCards),
  scenario: returnToTheSecretName,
};
const returnTo = RETURN_TO_THE_SECRET_NAME_CODES;
const unknownPlaces = { kind: 'scenarioDeck', deck: UNKNOWN_PLACES_DECK } as const;

/** A standalone game of Return to The Secret Name for tank and seeker, shuffled by `seed`. */
function started(seed = 1): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    difficulty: 'standard',
    investigators: investigatorSeats(2),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** Card codes in `zone`, top first. */
function codesIn(state: GameState, zone: Zone): CardCode[] {
  return (state.order[zoneKey(zone)] ?? []).map((id) => state.cards[id]!.code);
}

describe('Return to The Secret Name setup', () => {
  it.each([1, 2, 3, 4, 5, 6])(
    'builds the Unknown Places deck of 7, the Witch House Ruins among the bottom four, seed %i',
    (seed) => {
      const places = codesIn(started(seed), unknownPlaces);

      expect(places).toHaveLength(7);
      expect(places.slice(3)).toContain(SECRET_NAME_CODES.witchHouseRuins);
    },
  );

  it('draws the new Unknown Places into the deck in some games and leaves them out in others', () => {
    const decks = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => codesIn(started(seed), unknownPlaces));

    expect(decks.some((deck) => deck.includes(returnTo.templeOfRlyeh))).toBe(true);
    expect(decks.some((deck) => !deck.includes(returnTo.templeOfRlyeh))).toBe(true);
  });

  it.each([1, 2, 3])(
    'keeps 6 of the 10 Unknown Places besides the Ruins and removes the other 4 from the game, seed %i',
    (seed) => {
      const state = started(seed);
      const candidates = [...UNKNOWN_PLACES, ...NEW_UNKNOWN_PLACES];
      const inDeck = codesIn(state, unknownPlaces).filter((code) => candidates.includes(code));
      const outOfGame = codesIn(state, { kind: 'outOfGame' }).filter((code) =>
        candidates.includes(code),
      );

      expect([inDeck.length, outOfGame.length]).toEqual([6, 4]);
      expect([...inDeck, ...outOfGame].sort()).toEqual([...candidates].sort());
    },
  );

  it('builds the encounter deck with the new sets instead of the City of Sins, Inexorable Fate, the Realm of Death and Witchcraft', () => {
    const deck = codesIn(started(), { kind: 'encounterDeck' }).map(
      (code) => cardStats(ctx.cards, code).name,
    );

    expect(deck).toEqual(
      expect.arrayContaining([
        'Vice and Villainy',
        'Unavoidable Demise',
        'From the Other Side',
        'Despoiled',
      ]),
    );
    expect(
      deck.filter((name) =>
        ['Evil Past', 'Terror in the Night', 'Realm of Torment', 'Wracked'].includes(name),
      ),
    ).toEqual([]);
  });
});

describe('Return to The Secret Name locations', () => {
  it.each([
    {
      name: "Temple of R'lyeh",
      code: returnTo.templeOfRlyeh,
      symbol: 'double_slash',
      connectsTo: ['square', 'tilde'],
    },
    {
      name: 'The Price Manor',
      code: returnTo.thePriceManor,
      symbol: 'moon',
      connectsTo: ['square'],
    },
    { name: 'The 9th Ward', code: returnTo.the9thWard, symbol: 'moon', connectsTo: ['square'] },
    {
      name: 'Library of Ebla',
      code: returnTo.libraryOfEbla,
      symbol: 'tilde',
      connectsTo: ['square', 'double_slash'],
    },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them, behind the Unknown Places side',
    ({ code, symbol, connectsTo }) => {
      const stats = cardStats(ctx.cards, code);

      expect([
        stats.symbol,
        stats.connectsTo,
        stats.unrevealedName,
        stats.unrevealedSymbol,
      ]).toEqual([symbol, connectsTo, 'Unknown Places', 'moon']);
    },
  );
});
