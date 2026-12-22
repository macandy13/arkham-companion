import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  encounterDeck,
  encounterDiscard,
  execute,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  scenarioDeck,
  scenarioDeckName,
  setAside,
  trait,
  zoneKey,
  type Command,
  type GameState,
  type Zone,
} from './index';
import { rejectionFrom, stateAfter } from '../test/utils';

const camp = instanceId('expedition_camp');
const alice = investigatorId('alice');
const exploration = scenarioDeck(scenarioDeckName('exploration'));
/** A path that connects to the camp: the camp prints its circle among its connections. */
const riverCanyon = blankLocation('river_canyon', { symbol: 'circle', connectsTo: ['square'] });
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
  .withScenarioDecks([scenarioDeckName('exploration')]);

const explore: Command = {
  type: 'Explore',
  investigatorId: alice,
  deck: scenarioDeckName('exploration'),
};

function idsIn(state: GameState, zone: Zone): string[] {
  return state.order[zoneKey(zone)] ?? [];
}

describe('Explore', () => {
  it('sets a connecting location on top aside for alice, the deck kept in order', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .withCard(instanceId('rope_bridge'), ropeBridge, exploration)
      .withCard(instanceId('overgrowth'), overgrowth, exploration)
      .start();

    const { state: after, events } = execute(context, state, explore);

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

    const { state: after, events } = execute(context, state, explore);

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

    const after = stateAfter(context, state, explore);

    expect(idsIn(after, encounterDiscard)).toEqual(['overgrowth']);
    expect([...idsIn(after, exploration)].sort()).toEqual(['river_canyon', 'rope_bridge']);
    expect(after.cards[instanceId('river_canyon')]?.exploredBy).toBeUndefined();
  });

  it('ends with nothing found when the deck runs out, every location shuffled back', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('rope_bridge'), ropeBridge, exploration)
      .start();

    const { state: after, events } = execute(context, state, explore);

    expect(idsIn(after, exploration)).toEqual(['rope_bridge']);
    expect(events.map((event) => event.type)).toEqual(['DeckShuffled']);
  });

  it('is refused with the exploration deck empty, as it would change nothing', () => {
    const { context, state } = aliceAtCamp.start();

    expect(rejectionFrom(context, state, explore)).toMatchObject({ code: 'nothingToDraw' });
  });

  it('looks for the location its filter names instead of a connecting one', () => {
    const ancientRuins = blankLocation('ancient_ruins', { traits: [trait('Ancient')] });
    const { context, state } = aliceAtCamp
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .withCard(instanceId('ancient_ruins'), ancientRuins, exploration)
      .start();

    const after = stateAfter(context, state, { ...explore, seeking: { trait: trait('Ancient') } });

    expect(after.cards[instanceId('ancient_ruins')]?.exploredBy).toBe(alice);
    expect(idsIn(after, exploration)).toEqual(['river_canyon']);
  });
});

describe('PutLocationIntoPlay of an explored location', () => {
  it('moves alice, who explored it, to the River Canyon wherever the players put it', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .start();

    const after = stateAfter(context, state, explore, {
      type: 'PutLocationIntoPlay',
      locationId: instanceId('river_canyon'),
      mapId: mapId('main'),
      at: { column: 4, row: 2 },
    });

    expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe('river_canyon');
    expect(after.cards[instanceId('river_canyon')]?.exploredBy).toBeUndefined();
  });

  it('leaves alice at the camp for a location nobody explored', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('river_canyon'), riverCanyon, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'PutLocationIntoPlay',
      locationId: instanceId('river_canyon'),
      mapId: mapId('main'),
    });

    expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe(camp);
  });
});
