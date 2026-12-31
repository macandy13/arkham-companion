import { describe, expect, it } from 'vitest';
import {
  afterASuccessfulExplorationFromItsLocation,
  afterSuccessfulExploration,
  attachedTo,
  move,
  self,
  atLocation,
  beneath,
  blankEnemy,
  blankLocation,
  blankScenarioCard,
  blankTreachery,
  cardCode,
  coverLocation,
  encounterDeck,
  engagedWith,
  execute,
  explore,
  exploreAction,
  explorationDeck,
  fixed,
  gainResources,
  instanceId,
  investigatorId,
  newGame,
  nextToDeck,
  outOfGame,
  scenarioDeck,
  shuffleEncounterTopInto,
  uncoverLocation,
  victoryDisplay,
  whenEntersPlay,
} from './index';
import {
  answer,
  codesIn,
  idsIn,
  investigatorOf,
  rejectionFrom,
  stateAfter,
  tokensOf,
} from '../test/utils';

const alice = investigatorId('alice');
const templeRuins = instanceId('temple_ruins');
const exploration = scenarioDeck(explorationDeck);
/** The present-day place, a circle. */
const templeRuinsCard = blankLocation('temple_ruins', { symbol: 'circle', connectsTo: ['square'] });
/** The ancient place that goes on top of the Temple Ruins: also a circle, 2 clues. */
const temploMayor = blankLocation('templo_mayor', {
  symbol: 'circle',
  connectsTo: ['triangle'],
  clues: fixed(2),
});
/** Another ancient place, a square: it covers no circle. */
const sacredWoods = blankLocation('sacred_woods', { symbol: 'square', clues: fixed(1) });

/** Alice at the revealed Temple Ruins with 1 doom on it, engaged with a serpent that was there. */
const aliceAtTheRuins = newGame()
  .withLocation(templeRuins, templeRuinsCard, { revealed: true, doom: 1 })
  .withInvestigator(alice, { locationId: templeRuins })
  .withCard(instanceId('serpent'), blankEnemy('serpent'), atLocation(templeRuins))
  .withScenarioDecks([explorationDeck]);

const aliceExploresForTheRuinsSymbol = explore(alice, explorationDeck, 'matchingSymbol');

describe('Explore seeking a matching symbol', () => {
  it('places Templo Mayor on top of the Temple Ruins, alice, the serpent she is engaged with and the doom staying', () => {
    const { context, state } = aliceAtTheRuins
      .withCard(instanceId('templo_mayor'), temploMayor, exploration)
      .start();

    const { state: after, events } = execute(context, state, aliceExploresForTheRuinsSymbol);

    expect(after.cards[templeRuins]).toMatchObject({
      code: cardCode('templo_mayor'),
      faceUp: true,
      tokens: { doom: 1, clue: 2 },
    });
    expect(codesIn(after, beneath(templeRuins))).toEqual(['temple_ruins']);
    expect(investigatorOf(after, alice).locationId).toBe(templeRuins);
    expect(after.cards[instanceId('serpent')]?.zone).toEqual(engagedWith(alice));
    expect(events).toContainEqual({
      type: 'LocationCovered',
      locationId: templeRuins,
      coveredId: instanceId('templo_mayor'),
      explorer: alice,
    });
  });

  it('passes over the Sacred Woods, a square, and shuffles it back once Templo Mayor is found', () => {
    const { context, state } = aliceAtTheRuins
      .withCard(instanceId('sacred_woods'), sacredWoods, exploration)
      .withCard(instanceId('templo_mayor'), temploMayor, exploration)
      .start();

    const { state: after, events } = execute(context, state, aliceExploresForTheRuinsSymbol);

    expect(after.cards[templeRuins]?.code).toBe('templo_mayor');
    expect(idsIn(after, exploration)).toEqual(['sacred_woods']);
    expect(events.map((event) => event.type)).toContain('DeckShuffled');
  });

  it('draws a treachery on top as an encounter card, the Temple Ruins staying uncovered', () => {
    const { context, state } = aliceAtTheRuins
      .withCard(instanceId('time_collapsing'), blankTreachery('time_collapsing'), exploration)
      .withCard(instanceId('templo_mayor'), temploMayor, exploration)
      .start();

    const after = stateAfter(context, state, aliceExploresForTheRuinsSymbol);

    expect(after.cards[templeRuins]?.code).toBe('temple_ruins');
    expect(idsIn(after, exploration)).toEqual(['templo_mayor']);
  });

  it("opens Templo Mayor's enters-play window for alice, who explored it", () => {
    const giftOfTheTemple = blankLocation('templo_mayor', {
      symbol: 'circle',
      abilities: [whenEntersPlay(gainResources(2))],
    });
    const { context, state } = newGame()
      .withLocation(templeRuins, templeRuinsCard, { revealed: true })
      .withInvestigator(alice, { locationId: templeRuins })
      .withScenarioDecks([explorationDeck])
      .withCard(instanceId('templo_mayor'), giftOfTheTemple, exploration)
      .start();

    const after = stateAfter(context, state, aliceExploresForTheRuinsSymbol);

    const gained = tokensOf(after, alice).resource - tokensOf(state, alice).resource;
    expect(gained).toBe(2);
  });

  it('ends a successful exploration once Templo Mayor covers the Temple Ruins, so the top encounter card is shuffled in', () => {
    const shuffleInAfterExploring = blankScenarioCard('return_to_card', {
      abilities: [afterSuccessfulExploration(...shuffleEncounterTopInto(explorationDeck, 1))],
    });
    const { context, state } = aliceAtTheRuins
      .withCard(instanceId('return_to_card'), shuffleInAfterExploring, nextToDeck('agenda'))
      .withCard(instanceId('templo_mayor'), temploMayor, exploration)
      .withCard(instanceId('encounter_top'), blankTreachery('snake_bite'), encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceExploresForTheRuinsSymbol);

    expect(idsIn(after, exploration)).toEqual(['encounter_top']);
  });

  it('puts the wilds attached to the Temple Ruins in the victory display once Templo Mayor covers them, as alice explored there', () => {
    const wilds = instanceId('wilds');
    const { context, state } = aliceAtTheRuins
      .withCard(instanceId('templo_mayor'), temploMayor, exploration)
      .withCard(
        wilds,
        blankTreachery('wilds', {
          abilities: [afterASuccessfulExplorationFromItsLocation(move(self(), victoryDisplay))],
        }),
        attachedTo(templeRuins),
      )
      .start();

    const after = stateAfter(context, state, aliceExploresForTheRuinsSymbol);

    expect(idsIn(after, victoryDisplay)).toEqual(['wilds']);
  });
});

describe('CoverLocation', () => {
  it('reveals Templo Mayor with its 2 clues on top of the unrevealed Temple Ruins', () => {
    const { context, state } = newGame()
      .withLocation(templeRuins, templeRuinsCard, { revealed: false })
      .withScenarioDecks([explorationDeck])
      .withCard(instanceId('sacred_woods'), sacredWoods, exploration)
      .withCard(instanceId('templo_mayor'), temploMayor, exploration)
      .start();

    const after = stateAfter(context, state, coverLocation(templeRuins, explorationDeck));

    expect(after.cards[templeRuins]).toMatchObject({
      code: cardCode('templo_mayor'),
      faceUp: true,
      tokens: { clue: 2 },
    });
    expect(idsIn(after, exploration)).toEqual(['sacred_woods']);
  });

  it('only shuffles the searched deck when no location there prints the circle', () => {
    const { context, state } = aliceAtTheRuins
      .withCard(instanceId('sacred_woods'), sacredWoods, exploration)
      .start();

    const { state: after, events } = execute(
      context,
      state,
      coverLocation(templeRuins, explorationDeck),
    );

    expect(after.cards[templeRuins]?.code).toBe('temple_ruins');
    expect(events.map((event) => event.type)).toEqual(['DeckShuffled']);
  });
});

describe('CoverLocation with different matching locations in the deck', () => {
  /** A second ancient circle, other than Templo Mayor. */
  const canals = blankLocation('canals', { symbol: 'circle', clues: fixed(1) });
  /** The Temple Ruins revealed, Templo Mayor and the Canals, both circles, in the deck. */
  const twoCirclesInTheDeck = newGame()
    .withLocation(templeRuins, templeRuinsCard, { revealed: true })
    .withInvestigator(alice, { locationId: templeRuins })
    .withScenarioDecks([explorationDeck])
    .withCard(instanceId('templo_mayor'), temploMayor, exploration)
    .withCard(instanceId('canals'), canals, exploration)
    .start();

  it('asks the lead which of the two goes on top of the Temple Ruins', () => {
    const { context, state } = twoCirclesInTheDeck;

    const after = stateAfter(context, state, coverLocation(templeRuins, explorationDeck));

    expect(after.pending).toMatchObject([
      {
        id: 'cover:temple_ruins',
        decider: { kind: 'lead' },
        options: [{ id: 'templo_mayor' }, { id: 'canals' }],
      },
    ]);
    expect(after.cards[templeRuins]?.code).toBe('temple_ruins');
  });

  it('places the Canals, the one the lead picked, and leaves Templo Mayor in the deck', () => {
    const { context, state } = twoCirclesInTheDeck;

    const after = stateAfter(
      context,
      state,
      coverLocation(templeRuins, explorationDeck),
      answer('cover:temple_ruins', 'canals'),
    );

    expect(after.cards[templeRuins]?.code).toBe('canals');
    expect(idsIn(after, exploration)).toEqual(['templo_mayor']);
  });

  it('refuses the Sacred Woods, a square, as the one to go on top of the Temple Ruins', () => {
    const { context, state } = newGame()
      .withLocation(templeRuins, templeRuinsCard, { revealed: true })
      .withScenarioDecks([explorationDeck])
      .withCard(instanceId('sacred_woods'), sacredWoods, exploration)
      .start();

    const placingTheWoods = {
      ...coverLocation(templeRuins, explorationDeck),
      topId: instanceId('sacred_woods'),
    };

    expect(rejectionFrom(context, state, placingTheWoods)).toMatchObject({
      code: 'symbolMismatch',
    });
  });

  it('asks nothing between two copies of Templo Mayor', () => {
    const { context, state } = newGame()
      .withLocation(templeRuins, templeRuinsCard, { revealed: true })
      .withScenarioDecks([explorationDeck])
      .withCard(instanceId('templo_mayor_1'), temploMayor, exploration)
      .withCard(instanceId('templo_mayor_2'), temploMayor, exploration)
      .start();

    const after = stateAfter(context, state, coverLocation(templeRuins, explorationDeck));

    expect(after.cards[templeRuins]?.code).toBe('templo_mayor');
    expect(after.pending).toEqual([]);
  });
});

describe("A location's action exploring for its own symbol", () => {
  it('places Templo Mayor on top of the Temple Ruins, whose action alice took', () => {
    const ruinsWithExplore = blankLocation('temple_ruins', {
      symbol: 'circle',
      actions: [exploreAction(explorationDeck, 'matchingSymbol')],
    });
    const { context, state } = newGame()
      .withLocation(templeRuins, ruinsWithExplore, { revealed: true })
      .withInvestigator(alice, { locationId: templeRuins })
      .withScenarioDecks([explorationDeck])
      .withCard(instanceId('templo_mayor'), temploMayor, exploration)
      .withTurnOf(alice)
      .start();

    const after = stateAfter(context, state, {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: templeRuins,
      action: 0,
    });

    expect(after.cards[templeRuins]?.code).toBe('templo_mayor');
  });
});

describe('UncoverLocation', () => {
  /**
   * Templo Mayor (2 clues) on top of the Temple Ruins, which holds 1 doom; alice there, engaged
   * with a serpent.
   */
  const temploMayorOnTheRuins = newGame()
    .withLocation(templeRuins, templeRuinsCard, { revealed: true, doom: 1 })
    .withInvestigator(alice, { locationId: templeRuins })
    .withCard(instanceId('serpent'), blankEnemy('serpent'), engagedWith(alice))
    .withScenarioDecks([explorationDeck])
    .withCard(instanceId('templo_mayor'), temploMayor, exploration)
    .start();
  const { context } = temploMayorOnTheRuins;
  const covered = stateAfter(
    context,
    temploMayorOnTheRuins.state,
    coverLocation(templeRuins, explorationDeck),
  );

  it('puts Templo Mayor into the victory display, the Temple Ruins back in its place with the doom and clues', () => {
    const after = stateAfter(context, covered, uncoverLocation(templeRuins, victoryDisplay));

    expect(after.cards[templeRuins]).toMatchObject({
      code: cardCode('temple_ruins'),
      tokens: { doom: 1, clue: 2 },
    });
    expect(codesIn(after, victoryDisplay)).toEqual(['templo_mayor']);
    expect(idsIn(after, beneath(templeRuins))).toEqual([]);
    expect(investigatorOf(after, alice).locationId).toBe(templeRuins);
    expect(after.cards[instanceId('serpent')]?.zone).toEqual(engagedWith(alice));
  });

  it('brings the Temple Ruins back unrevealed, as a location enters play', () => {
    const after = stateAfter(context, covered, uncoverLocation(templeRuins, victoryDisplay));

    expect(after.cards[templeRuins]?.faceUp).toBe(false);
  });

  it('shuffles Templo Mayor back into the exploration deck', () => {
    const { state: after, events } = execute(
      context,
      covered,
      uncoverLocation(templeRuins, exploration),
    );

    expect(codesIn(after, exploration)).toEqual(['templo_mayor']);
    expect(events.map((event) => event.type)).toContain('DeckShuffled');
  });

  it('is refused for the Temple Ruins with nothing beneath it', () => {
    expect(
      rejectionFrom(context, temploMayorOnTheRuins.state, uncoverLocation(templeRuins, outOfGame)),
    ).toMatchObject({ code: 'nothingBeneath' });
  });
});
