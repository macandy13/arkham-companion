import { describe, expect, it } from 'vitest';
import {
  atLocation,
  beneath,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardCode,
  coverLocation,
  engagedWith,
  execute,
  explore,
  explorationDeck,
  fixed,
  gainResources,
  instanceId,
  investigatorId,
  newGame,
  outOfGame,
  scenarioDeck,
  uncoverLocation,
  victoryDisplay,
  whenEntersPlay,
} from './index';
import { codesIn, idsIn, investigatorOf, rejectionFrom, stateAfter, tokensOf } from '../test/utils';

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

describe('UncoverLocation', () => {
  /** Templo Mayor, with its 2 clues, on top of the Temple Ruins; alice and her serpent there. */
  const temploMayorOnTheRuins = aliceAtTheRuins
    .withCard(instanceId('templo_mayor'), temploMayor, exploration)
    .start();
  const covered = stateAfter(
    temploMayorOnTheRuins.context,
    temploMayorOnTheRuins.state,
    coverLocation(templeRuins, explorationDeck),
  );

  it('puts Templo Mayor into the victory display, the Temple Ruins back in its place with its tokens', () => {
    const after = stateAfter(
      temploMayorOnTheRuins.context,
      covered,
      uncoverLocation(templeRuins, victoryDisplay),
    );

    expect(after.cards[templeRuins]).toMatchObject({
      code: cardCode('temple_ruins'),
      tokens: { doom: 1, clue: 2 },
    });
    expect(codesIn(after, victoryDisplay)).toEqual(['templo_mayor']);
    expect(idsIn(after, beneath(templeRuins))).toEqual([]);
    expect(investigatorOf(after, alice).locationId).toBe(templeRuins);
    expect(after.cards[instanceId('serpent')]?.zone).toEqual(engagedWith(alice));
  });

  it('shuffles Templo Mayor back into the exploration deck', () => {
    const { state: after, events } = execute(
      temploMayorOnTheRuins.context,
      covered,
      uncoverLocation(templeRuins, exploration),
    );

    expect(codesIn(after, exploration)).toEqual(['templo_mayor']);
    expect(events.map((event) => event.type)).toContain('DeckShuffled');
  });

  it('is refused for the Temple Ruins with nothing beneath it', () => {
    const { context, state } = aliceAtTheRuins.start();

    expect(rejectionFrom(context, state, uncoverLocation(templeRuins, outOfGame))).toMatchObject({
      code: 'nothingToDraw',
    });
  });
});
