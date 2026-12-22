import { describe, expect, it } from 'vitest';
import {
  blankAgenda,
  blankLocation,
  blankTreachery,
  encounterDeck,
  encounterDiscard,
  execute,
  fixed,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  placeLocation,
  scenarioDeck,
  explore,
  explorationDeck,
  exploreAction,
  setAside,
  trait,
  type Command,
} from './index';
import { idsIn, rejectionFrom, stateAfter } from '../test/utils';

const camp = instanceId('expedition_camp');
const alice = investigatorId('alice');
const exploration = scenarioDeck(explorationDeck);
/** A path the camp connects to: the camp prints its circle among its connections. 2 clues. */
const riverCanyon = blankLocation('river_canyon', {
  symbol: 'circle',
  connectsTo: ['square'],
  clues: fixed(2),
});
/** A path that neither prints the camp's square nor is printed by the camp. */
const ropeBridge = blankLocation('rope_bridge', { symbol: 'heart', connectsTo: ['star'] });
const overgrowth = blankTreachery('overgrowth');

/** Alice at the Expedition Camp (square, connecting to circle), the exploration deck still empty. */
const aliceAtCamp = newGame()
  .withLocation(
    camp,
    blankLocation('expedition_camp', { symbol: 'square', connectsTo: ['circle'] }),
    {
      revealed: true,
    },
  )
  .withInvestigator(alice, { locationId: camp })
  .withScenarioDecks([explorationDeck]);

const aliceExplores = explore(alice, explorationDeck);

describe('Explore', () => {
  it('sets a connecting location on top aside for alice, the deck kept in order', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .withCard(instanceId('rope_bridge'), ropeBridge, exploration)
      .withCard(instanceId('overgrowth'), overgrowth, exploration)
      .start();

    const { state: after, events } = execute(context, state, aliceExplores);

    expect(after.cards[instanceId('river_canyon')]).toMatchObject({
      zone: setAside,
      exploredBy: alice,
    });
    expect(idsIn(after, exploration)).toEqual(['rope_bridge', 'overgrowth']);
    expect(events.map((event) => event.type)).not.toContain('DeckShuffled');
  });

  it('passes over a location that does not connect and shuffles it back once the connecting one is found', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('rope_bridge'), ropeBridge, exploration)
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .withCard(instanceId('overgrowth'), overgrowth, exploration)
      .start();

    const { state: after, events } = execute(context, state, aliceExplores);

    expect(after.cards[instanceId('river_canyon')]?.exploredBy).toBe(alice);
    expect(after.cards[instanceId('rope_bridge')]?.exploredBy).toBeUndefined();
    expect([...idsIn(after, exploration)].sort()).toEqual(['overgrowth', 'rope_bridge']);
    expect(events.map((event) => event.type)).toContain('DeckShuffled');
  });

  it('draws a treachery under a passed location as an encounter card, into the encounter discard pile', () => {
    // A card left in the encounter deck keeps the discard pile from being shuffled into it.
    const { context, state } = aliceAtCamp
      .withCard(instanceId('grasping_vines'), blankTreachery('grasping_vines'), encounterDeck)
      .withCard(instanceId('rope_bridge'), ropeBridge, exploration)
      .withCard(instanceId('overgrowth'), overgrowth, exploration)
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .start();

    const after = stateAfter(context, state, aliceExplores);

    expect(idsIn(after, encounterDiscard)).toEqual(['overgrowth']);
    expect([...idsIn(after, exploration)].sort()).toEqual(['river_canyon', 'rope_bridge']);
    expect(after.cards[instanceId('river_canyon')]?.exploredBy).toBeUndefined();
  });

  it('ends with nothing found when the deck runs out, every location shuffled back', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('rope_bridge'), ropeBridge, exploration)
      .start();

    const { state: after, events } = execute(context, state, aliceExplores);

    expect(idsIn(after, exploration)).toEqual(['rope_bridge']);
    expect(events.map((event) => event.type)).toEqual(['DeckShuffled']);
  });

  it("passes over a location that prints the camp's square, as the camp prints no way to it", () => {
    const steepTrail = blankLocation('steep_trail', { symbol: 'triangle', connectsTo: ['square'] });
    const { context, state } = aliceAtCamp
      .withCard(instanceId('steep_trail'), steepTrail, exploration)
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .start();

    const after = stateAfter(context, state, aliceExplores);

    expect(after.cards[instanceId('steep_trail')]?.exploredBy).toBeUndefined();
    expect(after.cards[instanceId('river_canyon')]?.exploredBy).toBe(alice);
  });

  it('is refused with the exploration deck empty, as it would change nothing', () => {
    const { context, state } = aliceAtCamp.start();

    expect(rejectionFrom(context, state, aliceExplores)).toMatchObject({ code: 'nothingToDraw' });
  });

  it('looks for the location its filter names instead of a connecting one', () => {
    const ancientRuins = blankLocation('ancient_ruins', { traits: [trait('Ancient')] });
    const { context, state } = aliceAtCamp
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .withCard(instanceId('ancient_ruins'), ancientRuins, exploration)
      .start();

    const after = stateAfter(
      context,
      state,
      explore(alice, explorationDeck, { trait: trait('Ancient') }),
    );

    expect(after.cards[instanceId('ancient_ruins')]?.exploredBy).toBe(alice);
    expect(idsIn(after, exploration)).toEqual(['river_canyon']);
  });
});

describe('PutLocationIntoPlay of an explored location', () => {
  it('moves alice, who explored it, to the River Canyon wherever the players put it', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .start();

    const after = stateAfter(
      context,
      state,
      aliceExplores,
      placeLocation(instanceId('river_canyon'), mapId('main'), { column: 4, row: 2 }),
    );

    expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe('river_canyon');
    expect(after.cards[instanceId('river_canyon')]).toMatchObject({
      faceUp: true,
      tokens: { clue: 2 },
    });
    expect(after.cards[instanceId('river_canyon')]?.exploredBy).toBeUndefined();
  });

  it('reveals the River Canyon with its 2 clues though alice resigned before it was placed', () => {
    const bob = investigatorId('bob');
    const { context, state } = aliceAtCamp
      .withInvestigator(bob, { locationId: camp })
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .start();

    const after = stateAfter(
      context,
      state,
      aliceExplores,
      { type: 'Resign', investigatorId: alice, immediately: true },
      placeLocation(instanceId('river_canyon'), mapId('main'), { column: 4, row: 2 }),
    );

    expect(after.cards[instanceId('river_canyon')]).toMatchObject({
      faceUp: true,
      tokens: { clue: 2 },
    });
  });

  it('leaves alice at the camp for a location nobody explored', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('river_canyon'), riverCanyon, setAside)
      .start();

    const after = stateAfter(
      context,
      state,
      placeLocation(instanceId('river_canyon'), mapId('main'), { column: 4, row: 2 }),
    );

    expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe(camp);
  });
});

describe('the agenda’s explore action', () => {
  /** Alice's turn at the camp, with the first agenda's explore action. */
  const aliceAtCampWithTheAgenda = aliceAtCamp
    .withAgenda(
      instanceId('expedition_into_the_wild'),
      blankAgenda('expedition_into_the_wild', null, { actions: [exploreAction()] }),
    )
    .withTurnOf(alice);
  const aliceTakesTheExploreAction: Command = {
    type: 'UseCardAction',
    investigatorId: alice,
    cardId: instanceId('expedition_into_the_wild'),
    action: 0,
  };

  it('sets the River Canyon aside for alice to move to', () => {
    const { context, state } = aliceAtCampWithTheAgenda
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .start();

    const after = stateAfter(context, state, aliceTakesTheExploreAction);

    expect(after.cards[instanceId('river_canyon')]).toMatchObject({
      zone: setAside,
      exploredBy: alice,
    });
  });

  it('resolves the Overgrowth it finds instead, then discards it', () => {
    const { context, state } = aliceAtCampWithTheAgenda
      // A card left in the encounter deck, so the discard is not shuffled back into an empty one.
      .withCard(instanceId('encounter_card'), blankTreachery('encounter_card'), encounterDeck)
      .withCard(instanceId('overgrowth'), overgrowth, exploration)
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .start();

    const after = stateAfter(context, state, aliceTakesTheExploreAction);

    expect(idsIn(after, encounterDiscard)).toEqual(['overgrowth']);
  });
});
