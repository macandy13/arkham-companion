import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  cardDbWith,
  cardStats,
  emptyState,
  encounterDeck,
  execute,
  explore,
  explorationDeck,
  instanceId,
  investigatorCode,
  investigatorId,
  newGame,
  nextToDeck,
  placeLocation,
  PlayTable,
  scenario,
  scenarioDeck,
  setAside,
  zoneKey,
  type GameState,
  type InvestigatorSeat,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  cardIn,
  logCarrying,
  stateAfter,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import { RAINFOREST, returnToTheUntamedWilds, returnToTheUntamedWildsCards } from '../index';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import { UNTAMED_WILDS_CODES } from '../the_untamed_wilds/cards';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheUntamedWildsCards, standardInvestigatorCards),
  scenario: returnToTheUntamedWilds,
};
const tank = investigatorId('tank');
const exploration = scenarioDeck(explorationDeck);

/** The tank alone, as the only seat. */
const tankAlone: InvestigatorSeat[] = [{ id: tank, code: investigatorCode(tank) }];

/** A standalone game of Return to The Untamed Wilds for the tank, shuffled by `seed`. */
function started(seed = 1): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    difficulty: 'standard',
    investigators: tankAlone,
  });
  return execute(ctx, emptyState(), setup).state;
}

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return (state.order[zoneKey(zone)] ?? []).map(
    (id) => cardStats(ctx.cards, state.cards[id]!.code).name,
  );
}

/** How many cards named `name` are in `zone`. */
function copiesIn(state: GameState, zone: Zone, name: string): number {
  return namesIn(state, zone).filter((each) => each === name).length;
}

describe('Return to The Untamed Wilds setup', () => {
  it.each([1, 2, 3, 4, 5, 6])(
    'builds the exploration deck of River Canyon and one location of each pair, no treachery (seed %i)',
    (seed) => {
      const deck = namesIn(started(seed), exploration);

      expect(deck).toHaveLength(5);
      expect(deck).toContain('River Canyon');
      expect(deck.filter((name) => ['Rope Bridge', 'Waterfall'].includes(name))).toHaveLength(1);
      expect(
        deck.filter((name) => ["Serpent's Haven", 'Trail of the Dead'].includes(name)),
      ).toHaveLength(1);
      expect(
        deck.filter((name) => ['Path of Thorns', 'Riverside Temple'].includes(name)),
      ).toHaveLength(1);
      expect(
        deck.filter((name) => ['Circuitous Trail', 'Cloud Forest'].includes(name)),
      ).toHaveLength(1);
    },
  );

  it('picks the new Jungle location of a pair in some games and the original in others', () => {
    const decks = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => namesIn(started(seed), exploration));

    expect(decks.some((deck) => deck.includes('Waterfall'))).toBe(true);
    expect(decks.some((deck) => deck.includes('Rope Bridge'))).toBe(true);
  });

  it('removes the unpicked Jungle locations from the game: none is set aside or in the encounter deck', () => {
    const state = started();
    const inExploration = namesIn(state, exploration);
    const unpicked = [
      'Rope Bridge',
      'Waterfall',
      "Serpent's Haven",
      'Trail of the Dead',
      'Path of Thorns',
      'Riverside Temple',
      'Circuitous Trail',
      'Cloud Forest',
    ].filter((name) => !inExploration.includes(name));

    expect(unpicked).toHaveLength(4);
    for (const name of unpicked) {
      expect(copiesIn(state, setAside, name)).toBe(0);
      expect(copiesIn(state, encounterDeck, name)).toBe(0);
    }
  });

  it('shuffles the Doomed Expedition in instead of the Expedition, and the treacheries the original exploration deck took', () => {
    const state = started();

    expect(copiesIn(state, encounterDeck, 'Best-Laid Plans')).toBe(3);
    expect(copiesIn(state, encounterDeck, 'Resentful Wilds')).toBe(2);
    expect(copiesIn(state, encounterDeck, 'Lost in the Wilds')).toBe(0);
    expect(copiesIn(state, encounterDeck, 'Low on Supplies')).toBe(0);
    expect(copiesIn(state, encounterDeck, 'Snake Bite')).toBe(3);
    expect(copiesIn(state, encounterDeck, 'Overgrowth')).toBe(2);
    expect(copiesIn(state, encounterDeck, 'Arrows from the Trees')).toBe(2);
  });

  it('keeps the Return to scenario card next to the agenda deck in place of the reference card, with the tank at the Expedition Camp', () => {
    const state = started();

    expect(namesIn(state, nextToDeck('agenda'))).toEqual(['Return to The Untamed Wilds']);
    expect(namesIn(state, { kind: 'location', mapId: RAINFOREST })).toEqual(['Expedition Camp']);
  });
});

describe('Return to The Untamed Wilds after a successful exploration', () => {
  it('shuffles the top encounter card into the exploration deck once the found location is in play', () => {
    const state = started();
    const encounterBefore = namesIn(state, encounterDeck);

    const explored = stateAfter(ctx, state, explore(tank, explorationDeck));
    const [found] = Object.values(explored.cards).filter(({ exploredBy }) => exploredBy === tank);
    const after = stateAfter(
      ctx,
      explored,
      placeLocation(found!.id, RAINFOREST, { column: 4, row: 4 }),
    );

    expect(namesIn(after, exploration)).toHaveLength(5);
    expect(namesIn(after, exploration)).toContain(encounterBefore[0]);
    expect(namesIn(after, encounterDeck)).toEqual(encounterBefore.slice(1));
  });
});

describe('Return to The Untamed Wilds’ Expedition Camp', () => {
  const alice = investigatorId('alice');
  const expeditionCamp = instanceId('expeditionCamp');
  const crossroads = instanceId('crossroads');
  const checkForAMap = 1;
  const first = instanceId('first');
  const second = instanceId('second');
  const third = instanceId('third');

  it('has alice at the crossroads, who has a map, put 1 of the top 3 cards of the exploration deck on the bottom', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          expeditionCamp,
          cardIn(returnToTheUntamedWildsCards, UNTAMED_WILDS_CODES.expeditionCamp),
          { revealed: true },
        )
        .withLocation(crossroads, blankLocation('crossroads'), { revealed: true })
        .withInvestigator(alice, { locationId: crossroads })
        .withScenarioDecks([explorationDeck])
        .withCard(first, blankLocation('first'), scenarioDeck(explorationDeck))
        .withCard(second, blankLocation('second'), scenarioDeck(explorationDeck))
        .withCard(third, blankLocation('third'), scenarioDeck(explorationDeck))
        .withCampaign(logCarrying({ alice: [FORGOTTEN_AGE_SUPPLIES.map] }))
        .withTurnOf(alice),
    );

    table.useCardAction(alice, expeditionCamp, checkForAMap);
    table.answerOnly('first');
    table.answerOnly('second');

    expect(table.state.order[zoneKey(scenarioDeck(explorationDeck))]).toEqual([
      second,
      third,
      first,
    ]);
  });
});
