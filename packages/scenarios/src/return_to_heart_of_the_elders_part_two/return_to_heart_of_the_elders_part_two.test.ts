import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  emptyState,
  execute,
  explore,
  explorationDeck,
  instanceId,
  investigatorId,
  nextToDeck,
  placeLocation,
  scenario,
  scenarioDeck,
  type GameState,
} from '@arkham/engine';
import { answer, codesIn, namesIn, stateAfter } from '@arkham/engine/test/utils';
import {
  HEART_OF_THE_ELDERS_PART_TWO_CODES,
  KNYAN,
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  returnToHeartOfTheEldersPartTwo,
  returnToHeartOfTheEldersPartTwoCards,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx = {
  cards: cardDbWith(returnToHeartOfTheEldersPartTwoCards, zealotInvestigatorCards),
  scenario: returnToHeartOfTheEldersPartTwo,
};
const original = HEART_OF_THE_ELDERS_PART_TWO_CODES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const exploration = scenarioDeck(explorationDeck);
const encounterDeck = { kind: 'encounterDeck' } as const;
const theDepthsBeneath = instanceId(`${original.theDepthsBeneath}#1`);

/** Roland's and Daisy's standalone game with `seed`, each by-hand setup line marked done. */
function started(seed = 1): GameState {
  const setup = scenario.compileSetup(ctx, { seed, difficulty: 'standard', investigators });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    ...(setup.byHand ?? []).map((key) => answer(`setupByHand:${key}`, 'done')),
  );
}

/** How many cards named `name` `names` holds. */
const copies = (names: readonly string[], name: string) =>
  names.filter((each) => each === name).length;

const pairs = [
  ['Crystal Pillars', 'Treacherous Descent'],
  ['Dark Hollow', "Ruins of K'n-yan"],
  ['Hall of Idolatry', 'Chthonian Depths'],
  ['Perilous Gulch', 'Subterranean Swamp'],
];

describe('Return to Heart of the Elders, Part 2 setup', () => {
  it.each([1, 2, 3])(
    'builds the exploration deck of Vast Passages and one location of each pair, no treachery (seed %i)',
    (seed) => {
      const deck = namesIn(ctx.cards, started(seed), exploration);

      expect(deck).toHaveLength(5);
      expect(deck).toContain('Vast Passages');
      for (const pair of pairs)
        expect(
          deck.filter((name) => pair.includes(name)),
          pair.join(' or '),
        ).toHaveLength(1);
    },
  );

  it('picks the new K’n-yan location of a pair in some games and the original in others', () => {
    const decks = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
      namesIn(ctx.cards, started(seed), exploration),
    );

    expect(decks.some((deck) => deck.includes('Treacherous Descent'))).toBe(true);
    expect(decks.some((deck) => deck.includes('Crystal Pillars'))).toBe(true);
  });

  it('removes the unpicked K’n-yan locations from the game: none is set aside or in the encounter deck', () => {
    const state = started();
    const left = pairs
      .flat()
      .filter((name) => !namesIn(ctx.cards, state, exploration).includes(name));

    expect(left).toHaveLength(4);
    for (const name of left) {
      expect(namesIn(ctx.cards, state, { kind: 'setAside' })).not.toContain(name);
      expect(namesIn(ctx.cards, state, encounterDeck)).not.toContain(name);
    }
  });

  it('sets aside the new Harbinger of Valusia with Descent to Yoth and the four Poisoned weaknesses', () => {
    const state = started();

    expect(namesIn(ctx.cards, state, { kind: 'setAside' }).sort()).toEqual([
      'Descent to Yoth',
      'Harbinger of Valusia',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
    ]);
    expect(codesIn(state, { kind: 'setAside' })).toContain(
      RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia,
    );
  });

  it('shuffles Venomous Hate and every copy of the treacheries the original exploration deck took into the encounter deck', () => {
    const deck = namesIn(ctx.cards, started(), encounterDeck);

    expect(deck).toContain('Vengeful Serpent');
    expect(deck).not.toContain('Fang of Yig');
    expect(copies(deck, 'Pitfall')).toBe(3);
    expect(copies(deck, 'No Turning Back')).toBe(3);
    expect(copies(deck, 'Deep Dark')).toBe(3);
    expect(copies(deck, 'Final Mistake')).toBe(3);
  });

  it('keeps the Return to scenario card next to the agenda deck, everyone at The Depths Beneath', () => {
    const state = started();

    expect(namesIn(ctx.cards, state, nextToDeck('agenda'))).toEqual([
      'Return to Heart of the Elders, Part 2',
    ]);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([
      theDepthsBeneath,
      theDepthsBeneath,
    ]);
  });
});

describe('Return to Heart of the Elders, Part 2 after a successful exploration', () => {
  it('shuffles the top encounter card into the exploration deck once the found location is in play', () => {
    const state = started();
    const encounterBefore = namesIn(ctx.cards, state, encounterDeck);

    const explored = stateAfter(ctx, state, explore(roland, explorationDeck));
    const [found] = Object.values(explored.cards).filter(({ exploredBy }) => exploredBy === roland);
    const after = stateAfter(ctx, explored, placeLocation(found!.id, KNYAN, { column: 0, row: 4 }));

    expect(namesIn(ctx.cards, after, exploration)).toHaveLength(5);
    expect(namesIn(ctx.cards, after, exploration)).toContain(encounterBefore[0]);
    expect(namesIn(ctx.cards, after, encounterDeck)).toEqual(encounterBefore.slice(1));
  });
});
