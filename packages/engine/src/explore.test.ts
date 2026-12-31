import { describe, expect, it } from 'vitest';
import {
  atLocation,
  attachedTo,
  afterDiscoveringClues,
  blankEnemy,
  cardCode,
  engagedWith,
  finishExploration,
  self,
  setAsideCopy,
  spawnEnemyAt,
  type AbilityEffect,
  afterSuccessfulExploration,
  afterYouExploreSuccessfully,
  afterYouMoveBetweenThisAnd,
  direct,
  placeResourcesOnSelf,
  threatAreaOf,
  blankLocation,
  blankScenarioCard,
  blankTreachery,
  encounterDeck,
  encounterDiscard,
  execute,
  fixed,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  nextToDeck,
  placeLocation,
  scenarioDeck,
  explore,
  explorationDeck,
  keepsExploring,
  move,
  not,
  setAside,
  shuffleEncounterTopInto,
  takeHorror,
  trait,
  whenEntersPlay,
  afterExploringFromHere,
  whenExploringFromHere,
  decisionId,
  PlayTable,
  skillTest,
  takeDamage,
  tokensOn,
  type CardStats,
  whenRevealed,
  youMustEither,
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

  it('is refused while a treachery attached to the camp forbids exploring there', () => {
    /** "You cannot explore at attached location." */
    const brush = blankTreachery('brush', { restrictions: [{ cannot: 'explore', of: 'host' }] });
    const { context, state } = aliceAtCamp
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .withCard(instanceId('brush'), brush, { kind: 'attachedTo', hostId: camp })
      .start();

    expect(rejectionFrom(context, state, aliceExplores)).toEqual({
      code: 'restricted',
      cannot: 'explore',
      locationId: camp,
      cardId: instanceId('brush'),
    });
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

  it.each([
    {
      kept: 'nobody can leave the camp',
      caveIn: blankTreachery('cave_in', { restrictions: [{ cannot: 'leave', of: 'host' }] }),
      zone: attachedTo(camp),
    },
    {
      kept: 'she cannot move',
      caveIn: blankTreachery('cave_in', {
        restrictions: [{ cannot: ['move'], what: 'self', of: 'threatArea' }],
      }),
      zone: threatAreaOf(alice),
    },
  ])(
    'reveals the River Canyon with its clues but leaves alice at the camp while $kept',
    ({ caveIn, zone }) => {
      const { context, state } = aliceAtCamp
        .withCard(instanceId('river_canyon'), riverCanyon, exploration)
        .withCard(instanceId('cave_in'), caveIn, zone)
        .start();

      const after = stateAfter(
        context,
        state,
        aliceExplores,
        placeLocation(instanceId('river_canyon'), mapId('main'), { column: 4, row: 2 }),
      );

      expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe(camp);
      expect(after.cards[instanceId('river_canyon')]).toMatchObject({
        faceUp: true,
        tokens: { clue: 2 },
      });
    },
  );

  it("names alice, who explored it, in the River Canyon's enters-play window: she takes its horror", () => {
    const hauntedCanyon = blankLocation('river_canyon', {
      symbol: 'circle',
      connectsTo: ['square'],
      abilities: [whenEntersPlay(takeHorror(1))],
    });
    const { context, state } = aliceAtCamp
      .withCard(instanceId('river_canyon'), hauntedCanyon, exploration)
      .start();

    const after = stateAfter(
      context,
      state,
      aliceExplores,
      placeLocation(instanceId('river_canyon'), mapId('main'), { column: 4, row: 2 }),
    );

    expect(after.pending.map(({ id }) => id)).toEqual(['wounds:river_canyon:alice']);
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

describe('After a successful exploration ends', () => {
  /** The Return to scenario card's rule, beside the agenda deck: it is in play, so its ability fires. */
  const returnToCard = blankScenarioCard('return_to_the_untamed_wilds', {
    abilities: [afterSuccessfulExploration(...shuffleEncounterTopInto(explorationDeck, 1))],
  });
  const aliceFindsTheRiverCanyon = aliceAtCamp
    .withCard(instanceId('return_to_card'), returnToCard, nextToDeck('agenda'))
    .withCard(instanceId('river_canyon'), riverCanyon, exploration)
    .withCard(instanceId('rope_bridge'), ropeBridge, exploration)
    .withCard(instanceId('encounter_top'), overgrowth, encounterDeck)
    .withCard(instanceId('encounter_second'), blankTreachery('snake_bite'), encounterDeck);

  it('shuffles the top encounter card into the exploration deck with the Rope Bridge once the River Canyon is in play', () => {
    const { context, state } = aliceFindsTheRiverCanyon.start();

    const after = stateAfter(
      context,
      state,
      aliceExplores,
      placeLocation(instanceId('river_canyon'), mapId('main'), { column: 4, row: 2 }),
    );

    expect([...idsIn(after, exploration)].sort()).toEqual(['encounter_top', 'rope_bridge']);
    expect(idsIn(after, encounterDeck)).toEqual(['encounter_second']);
  });

  it('shuffles the top encounter card into the exploration deck that finding the last location emptied', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('return_to_card'), returnToCard, nextToDeck('agenda'))
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .withCard(instanceId('encounter_top'), overgrowth, encounterDeck)
      .start();

    const after = stateAfter(
      context,
      state,
      aliceExplores,
      placeLocation(instanceId('river_canyon'), mapId('main'), { column: 4, row: 2 }),
    );

    expect(idsIn(after, exploration)).toEqual(['encounter_top']);
  });

  it('turns the discarded snake bite into the encounter deck once the last encounter card went into the exploration deck', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('return_to_card'), returnToCard, nextToDeck('agenda'))
      .withCard(instanceId('river_canyon'), riverCanyon, exploration)
      .withCard(instanceId('encounter_last'), overgrowth, encounterDeck)
      .withCard(instanceId('snake_bite'), blankTreachery('snake_bite'), encounterDiscard)
      .start();

    const after = stateAfter(
      context,
      state,
      aliceExplores,
      placeLocation(instanceId('river_canyon'), mapId('main'), { column: 4, row: 2 }),
    );

    expect(idsIn(after, exploration)).toEqual(['encounter_last']);
    expect(idsIn(after, encounterDeck)).toEqual(['snake_bite']);
  });

  it('waits while the found River Canyon is still set aside', () => {
    const { context, state } = aliceFindsTheRiverCanyon.start();

    const after = stateAfter(context, state, aliceExplores);

    expect(idsIn(after, exploration)).toEqual(['rope_bridge']);
    expect(idsIn(after, encounterDeck)).toEqual(['encounter_top', 'encounter_second']);
  });

  it('does nothing after an exploration that ran out of deck without finding a location', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('return_to_card'), returnToCard, nextToDeck('agenda'))
      .withCard(instanceId('rope_bridge'), ropeBridge, exploration)
      .withCard(instanceId('encounter_top'), blankTreachery('snake_bite'), encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceExplores);

    expect(idsIn(after, encounterDeck)).toEqual(['encounter_top']);
    expect(idsIn(after, exploration)).toEqual(['rope_bridge']);
  });

  it('does nothing after a failed exploration that drew a treachery', () => {
    const { context, state } = aliceAtCamp
      .withCard(instanceId('return_to_card'), returnToCard, nextToDeck('agenda'))
      .withCard(instanceId('overgrowth'), overgrowth, exploration)
      .withCard(instanceId('encounter_top'), blankTreachery('snake_bite'), encounterDeck)
      .start();

    const after = stateAfter(context, state, aliceExplores);

    expect(idsIn(after, encounterDeck)).toEqual(['encounter_top']);
  });
});

describe('“Shuffle an equal number of cards” after clues are discovered', () => {
  const temple = instanceId('temple');
  /** Alice at a temple with `clues` clues; the encounter deck is the snake, the vines and the mist from the top. */
  const aliceAtTheTemple = (clues: number) =>
    newGame()
      .withLocation(
        temple,
        blankLocation('temple', {
          abilities: [
            afterDiscoveringClues(...shuffleEncounterTopInto(explorationDeck, 'cluesDiscovered')),
          ],
        }),
        { revealed: true, clues },
      )
      .withInvestigator(alice, { locationId: temple })
      .withScenarioDecks([explorationDeck])
      .withCard(instanceId('snake'), blankTreachery('snake'), encounterDeck)
      .withCard(instanceId('vines'), blankTreachery('vines'), encounterDeck)
      .withCard(instanceId('mist'), blankTreachery('mist'), encounterDeck);

  it.each([
    { clues: 5, discovers: 2, shuffled: ['snake', 'vines'] },
    { clues: 1, discovers: 2, shuffled: ['snake'] },
    { clues: 5, discovers: 5, shuffled: ['snake', 'vines', 'mist'] },
  ])(
    'shuffles $shuffled in when alice discovers up to $discovers of $clues clues',
    ({ clues, discovers, shuffled }) => {
      const { context, state } = aliceAtTheTemple(clues).start();

      const after = stateAfter(context, state, {
        type: 'DiscoverClues',
        investigatorId: alice,
        locationId: temple,
        amount: discovers,
        // A passed investigation takes what the location holds, where a corrected amount is refused.
        investigation: true,
      });

      expect(new Set(idsIn(after, exploration))).toEqual(new Set(shuffled));
    },
  );

  it('turns the discard into the encounter deck once the 3 clues alice discovers have emptied it, the next clue shuffling in 1 more', () => {
    const { context, state } = aliceAtTheTemple(5)
      .withCard(instanceId('fever'), blankTreachery('fever'), encounterDiscard)
      .withCard(instanceId('rats'), blankTreachery('rats'), encounterDiscard)
      .start();
    const threeClues = {
      type: 'DiscoverClues',
      investigatorId: alice,
      locationId: temple,
      amount: 3,
      investigation: true,
    } as const;

    const emptied = stateAfter(context, state, threeClues);
    const oneMore = stateAfter(context, emptied, { ...threeClues, amount: 1 });

    expect(new Set(idsIn(emptied, encounterDeck))).toEqual(new Set(['fever', 'rats']));
    expect(idsIn(emptied, encounterDiscard)).toEqual([]);
    expect(idsIn(oneMore, exploration)).toHaveLength(4);
  });
});

describe('An explored location whose explorer moves later', () => {
  const canyon = instanceId('river_canyon');
  const snake = instanceId('snake');
  /** Shuffles the encounter deck's top card into the exploration deck as an exploration ends. */
  const returnToCard = blankScenarioCard('return_to_the_doom_of_eztli', {
    abilities: [afterSuccessfulExploration(...shuffleEncounterTopInto(explorationDeck, 1))],
  });
  /** Alice explores the River Canyon from the camp, where a snake spawns before `ending`. */
  const aliceFindsTheSnake = (ending: AbilityEffect) =>
    aliceAtCamp
      .withCard(instanceId('return_to_card'), returnToCard, nextToDeck('agenda'))
      .withCard(
        canyon,
        blankLocation('river_canyon', {
          symbol: 'circle',
          connectsTo: ['square'],
          clues: fixed(2),
          explorerMovesLater: true,
          abilities: [
            whenEntersPlay(spawnEnemyAt(setAsideCopy(cardCode('snake')), self()), ending),
          ],
        }),
        exploration,
      )
      .withCard(snake, blankEnemy('snake'), setAside)
      .withCard(instanceId('encounter_top'), overgrowth, encounterDeck);
  const canyonPlaced = placeLocation(canyon, mapId('main'), { column: 4, row: 2 });

  it('has the snake in the River Canyon before alice moves there: it engages her, then the exploration ends', () => {
    const { context, state } = aliceFindsTheSnake(finishExploration()).start();

    const after = stateAfter(context, state, aliceExplores, canyonPlaced);

    expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe(canyon);
    expect(after.cards[snake]?.zone).toEqual(engagedWith(alice));
    expect(idsIn(after, exploration)).toEqual(['encounter_top']);
  });

  it('leaves alice at the camp when she stays, and the exploration ends all the same', () => {
    const { context, state } = aliceFindsTheSnake(finishExploration({ stays: true })).start();

    const after = stateAfter(context, state, aliceExplores, canyonPlaced);

    expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe(camp);
    expect(after.cards[canyon]).toMatchObject({ faceUp: true, tokens: { clue: 2 } });
    expect(after.cards[snake]?.zone).toEqual(atLocation(canyon));
    expect(idsIn(after, exploration)).toEqual(['encounter_top']);
  });

  it('ends the exploration though alice resigned before the River Canyon was placed', () => {
    const { context, state } = aliceFindsTheSnake(finishExploration())
      .withInvestigator(investigatorId('bob'), { locationId: camp })
      .start();

    const after = stateAfter(
      context,
      state,
      aliceExplores,
      { type: 'Resign', investigatorId: alice, immediately: true },
      canyonPlaced,
    );

    expect(after.cards[snake]?.zone).toEqual(atLocation(canyon));
    expect(idsIn(after, exploration)).toEqual(['encounter_top']);
  });

  it('leaves alice at the camp while a cave-in lets nobody leave it', () => {
    const { context, state } = aliceFindsTheSnake(finishExploration())
      .withCard(
        instanceId('cave_in'),
        blankTreachery('cave_in', { restrictions: [{ cannot: 'leave', of: 'host' }] }),
        attachedTo(camp),
      )
      .start();

    const after = stateAfter(context, state, aliceExplores, canyonPlaced);

    expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe(camp);
    expect(idsIn(after, exploration)).toEqual(['encounter_top']);
  });
});

describe('After you explore successfully', () => {
  const bob = investigatorId('bob');
  /** A treachery that marks each successful exploration of the investigator it threatens. */
  const voiceCard = blankTreachery('voice', {
    abilities: [afterYouExploreSuccessfully(placeResourcesOnSelf(1))],
  });
  /** Alice and bob at the camp, each with the treachery, and the River Canyon to find. */
  const bothThreatened = aliceAtCamp
    .withInvestigator(bob, { locationId: camp })
    .withCard(instanceId('alice_voice'), voiceCard, threatAreaOf(alice))
    .withCard(instanceId('bob_voice'), voiceCard, threatAreaOf(bob))
    .withCard(instanceId('river_canyon'), riverCanyon, exploration);

  it('marks only the card in alice’s threat area once the River Canyon she found is in play', () => {
    const { context, state } = bothThreatened.start();

    const after = stateAfter(
      context,
      state,
      aliceExplores,
      placeLocation(instanceId('river_canyon'), mapId('main'), { column: 4, row: 2 }),
    );

    expect([
      after.cards[instanceId('alice_voice')]?.tokens.resource,
      after.cards[instanceId('bob_voice')]?.tokens.resource,
    ]).toEqual([1, undefined]);
  });
});

describe('a camp that deals 1 horror for a move between it and a river location', () => {
  const tollCamp = instanceId('toll_camp');
  const canyon = instanceId('river_canyon');
  /** "Forced - After you move from the camp to a [[River]] location, or vice versa: Take 1 horror." */
  const tollCampStats = blankLocation('toll_camp', {
    symbol: 'square',
    connectsTo: ['circle'],
    abilities: [afterYouMoveBetweenThisAnd({ trait: trait('River') }, direct(takeHorror(1)))],
  });
  /** A [[River]] path the camp connects to, and which connects back to the camp. */
  const riverCanyonStats = blankLocation('river_canyon', {
    symbol: 'circle',
    connectsTo: ['square'],
    traits: [trait('River')],
  });
  const horrorOfAlice = (state: ReturnType<typeof stateAfter>) =>
    state.investigators.find(({ id }) => id === alice)?.tokens.horror ?? 0;

  it('deals alice nothing for the move of her exploration onto the canyon it found, and 1 horror for walking back', () => {
    const { context, state } = newGame()
      .withLocation(tollCamp, tollCampStats, { revealed: true })
      .withInvestigator(alice, { locationId: tollCamp })
      .withScenarioDecks([explorationDeck])
      .withCard(canyon, riverCanyonStats, exploration)
      .withTurnOf(alice)
      .start();

    const explored = stateAfter(
      context,
      state,
      aliceExplores,
      placeLocation(canyon, mapId('main'), { column: 4, row: 2 }),
    );
    const walkedBack = stateAfter(context, explored, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: tollCamp,
    });

    expect(explored.investigators.find(({ id }) => id === alice)?.locationId).toBe(canyon);
    expect(horrorOfAlice(explored)).toBe(0);
    expect(horrorOfAlice(walkedBack)).toBe(1);
  });
});

describe('A location with an ability on exploring while at it', () => {
  const trail = instanceId('trail');
  const canyon = instanceId('river_canyon');
  const thicket = instanceId('thicket');
  /** "When you explore while at the trail: Either take 1 damage or not." */
  const eitherWound = decisionId('either_wound');
  const askingTrail = blankLocation('trail', {
    symbol: 'square',
    connectsTo: ['circle'],
    abilities: [
      whenExploringFromHere(
        youMustEither(eitherWound, 'a wound?', [
          { id: 'wound', label: 'a wound', effects: [takeDamage(1)] },
          { id: 'none', label: 'none', effects: [] },
        ]),
      ),
    ],
  });
  /** "After you explore while at the trail: Take 1 horror." */
  const tiringTrail = blankLocation('trail', {
    symbol: 'square',
    connectsTo: ['circle'],
    abilities: [afterExploringFromHere(takeHorror(1))],
  });
  /** Alice on her turn at `trailCard`; the exploration deck is still empty. */
  const aliceAt = (trailCard: CardStats) =>
    newGame()
      .withLocation(trail, trailCard, { revealed: true })
      .withInvestigator(alice, { locationId: trail })
      .withScenarioDecks([explorationDeck])
      .withTurnOf(alice);

  it('asks alice before a card is drawn, then has her find the River Canyon', () => {
    const table = PlayTable.start(aliceAt(askingTrail).withCard(canyon, riverCanyon, exploration));

    table.play(aliceExplores);
    expect(idsIn(table.state, exploration)).toEqual([canyon]);
    table.answerDecision(eitherWound, 'a wound');
    table.takeWounds(alice);

    expect(table.state.cards[canyon]).toMatchObject({ zone: setAside, exploredBy: alice });
    expect(table.board.investigator(alice)).toMatchObject({ damage: 1 });
    expect(table.state.pending).toEqual([]);
  });

  it('has alice take 1 horror once she has moved to the River Canyon she found, not before', () => {
    const table = PlayTable.start(aliceAt(tiringTrail).withCard(canyon, riverCanyon, exploration));

    table.play(aliceExplores);
    expect(table.board.investigator(alice)).toMatchObject({ horror: 0 });
    table.play(placeLocation(canyon, mapId('main'), { column: 4, row: 2 }));
    table.takeWounds(alice);

    expect(table.board.location(canyon).investigators).toEqual([alice]);
    expect(table.board.investigator(alice)).toMatchObject({ horror: 1 });
  });

  it('has alice take 1 horror after the willpower test of the treachery she drew instead', () => {
    const thicketCard = blankTreachery('thicket', {
      abilities: [whenRevealed(skillTest('willpower', 3, {}))],
    });
    const table = PlayTable.start(
      aliceAt(tiringTrail)
        .withCard(thicket, thicketCard, exploration)
        // An empty encounter deck would take the discarded thicket at once.
        .withCard(instanceId('snake'), blankTreachery('snake'), encounterDeck),
    );

    table.play(aliceExplores);
    table.resolveRevelation(thicket);
    expect(table.state.pending).toMatchObject([{ kind: 'skillTestResult' }]);
    table.resolveTest('pass');
    expect(table.state.cards[thicket]?.zone).toEqual(encounterDiscard);
    table.takeWounds(alice);

    expect(table.board.investigator(alice)).toMatchObject({ horror: 1 });
  });

  it('has alice take 1 horror when the deck runs out without a connecting location', () => {
    const table = PlayTable.start(
      aliceAt(tiringTrail).withCard(instanceId('rope_bridge'), ropeBridge, exploration),
    );

    table.play(aliceExplores);
    table.takeWounds(alice);

    expect(table.board.investigator(alice)).toMatchObject({ horror: 1 });
  });

  it('leaves alice alone when she explores from the camp while bob is at the trail', () => {
    const table = PlayTable.start(
      aliceAtCamp
        .withLocation(trail, tiringTrail, { revealed: true })
        .withInvestigator(investigatorId('bob'), { locationId: trail })
        .withCard(instanceId('rope_bridge'), ropeBridge, exploration)
        .withTurnOf(alice),
    );

    table.play(aliceExplores);

    expect(table.state.pending).toEqual([]);
    expect(table.board.investigator(alice)).toMatchObject({ horror: 0 });
  });
});

describe('A location whose explorer finds 2 connecting locations', () => {
  const path = instanceId('forked_path');
  const canyon = instanceId('river_canyon');
  const temple = instanceId('temple');
  const bridge = instanceId('rope_bridge');
  const fern = instanceId('fern');
  const exploredWay = decisionId(`exploredWay:${path}`);
  const templeCard = blankLocation('temple', { symbol: 'circle' });
  /** "If you have a map: find 2 connecting locations", having no doom standing for having the map. */
  const forkedPath = blankLocation('forked_path', {
    symbol: 'square',
    connectsTo: ['circle'],
    findsTwoWhile: { kind: 'valueOf', value: tokensOn(self(), 'doom'), max: 0 },
  });
  /** Alice on her turn at the forked path with `doom`; the exploration deck is still empty. */
  const aliceAtThePath = ({ doom = 0 } = {}) =>
    newGame()
      .withLocation(path, forkedPath, { revealed: true, doom })
      .withInvestigator(alice, { locationId: path })
      .withScenarioDecks([explorationDeck])
      .withTurnOf(alice);
  const placeCanyon = placeLocation(canyon, mapId('main'), { column: 4, row: 2 });
  const placeTemple = placeLocation(temple, mapId('main'), { column: 5, row: 2 });
  /** The deck from the top: the canyon, a bridge that doesn't connect, the temple, a fern. */
  const canyonAndTemple = (doom = 0) =>
    PlayTable.start(
      aliceAtThePath({ doom })
        .withCard(canyon, riverCanyon, exploration)
        .withCard(bridge, ropeBridge, exploration)
        .withCard(temple, templeCard, exploration)
        .withCard(fern, blankTreachery('fern'), exploration),
    );

  it('sets the canyon and the temple aside, past the bridge that doesn’t connect', () => {
    const table = canyonAndTemple();

    table.play(aliceExplores);

    expect(table.state.cards[canyon]).toMatchObject({ zone: setAside, exploredBy: alice });
    expect(table.state.cards[temple]).toMatchObject({ zone: setAside, exploredBy: alice });
    expect(new Set(idsIn(table.state, exploration))).toEqual(new Set([bridge, fern]));
  });

  it('finds the canyon alone while its condition doesn’t hold', () => {
    const table = canyonAndTemple(1);

    table.play(aliceExplores);

    expect(table.state.cards[canyon]).toMatchObject({ zone: setAside, exploredBy: alice });
    expect(idsIn(table.state, exploration)).toEqual([bridge, temple, fern]);
  });

  it('finds the canyon alone while a gateway blanks the path', () => {
    const table = PlayTable.start(
      aliceAtThePath()
        .withCard(canyon, riverCanyon, exploration)
        .withCard(temple, templeCard, exploration)
        .withCard(
          instanceId('gateway'),
          blankTreachery('gateway', { blanksLocation: 'exceptTraits' }),
          attachedTo(path),
        ),
    );

    table.play(aliceExplores);

    expect(table.state.cards[canyon]).toMatchObject({ zone: setAside, exploredBy: alice });
    expect(idsIn(table.state, exploration)).toEqual([temple]);
  });

  it.each([
    { goesTo: canyon, placedFirst: 'canyon', first: placeCanyon, second: placeTemple },
    { goesTo: temple, placedFirst: 'canyon', first: placeCanyon, second: placeTemple },
    { goesTo: canyon, placedFirst: 'temple', first: placeTemple, second: placeCanyon },
  ])(
    'has alice stay until both are in play, the $placedFirst first, then move to the $goesTo she chooses',
    ({ goesTo, first, second }) => {
      const table = canyonAndTemple();
      table.play(aliceExplores);

      table.play(first);
      expect(table.board.location(path).investigators).toEqual([alice]);
      expect(table.state.pending).toEqual([]);
      table.play(second);
      expect(table.board.location(path).investigators).toEqual([alice]);
      table.answerDecision(exploredWay, goesTo);

      expect(table.board.location(goesTo).investigators).toEqual([alice]);
      expect(table.board.location(canyon)).toMatchObject({ revealed: true });
      expect(table.board.location(temple)).toMatchObject({ revealed: true });
      expect(table.events.filter(({ type }) => type === 'ExplorationEnded')).toMatchObject([
        { cardId: goesTo, investigatorId: alice, from: path },
      ]);
    },
  );

  it('ends with the canyon found once a fern is drawn, which resolves', () => {
    const table = PlayTable.start(
      aliceAtThePath()
        .withCard(canyon, riverCanyon, exploration)
        .withCard(fern, blankTreachery('fern'), exploration)
        .withCard(temple, templeCard, exploration)
        // An empty encounter deck would take the discarded fern at once.
        .withCard(instanceId('snake'), blankTreachery('snake'), encounterDeck),
    );

    table.play(aliceExplores);
    expect(table.state.cards[fern]?.zone).toEqual(encounterDiscard);
    expect(idsIn(table.state, exploration)).toEqual([temple]);
    table.play(placeCanyon);

    expect(table.board.location(canyon).investigators).toEqual([alice]);
    expect(table.events.filter(({ type }) => type === 'ExplorationEnded')).toMatchObject([
      { cardId: canyon },
    ]);
    expect(table.state.pending).toEqual([]);
  });

  it('ends with the canyon found once the deck runs out', () => {
    const table = PlayTable.start(
      aliceAtThePath()
        .withCard(canyon, riverCanyon, exploration)
        .withCard(bridge, ropeBridge, exploration),
    );

    table.play(aliceExplores);
    expect(idsIn(table.state, exploration)).toEqual([bridge]);
    table.play(placeCanyon);

    expect(table.board.location(canyon).investigators).toEqual([alice]);
    expect(table.state.pending).toEqual([]);
  });

  it('has alice move to the temple without a choice once the canyon was taken off the map again by hand', () => {
    const table = canyonAndTemple();

    table.play(aliceExplores);
    table.play(placeCanyon);
    table.play({ type: 'MoveCard', cardId: canyon, to: setAside });
    table.play(placeTemple);

    expect(table.board.location(temple).investigators).toEqual([alice]);
    expect(table.state.pending).toEqual([]);
  });

  it('leaves alice at the path, without a choice, while a cave-in lets nobody leave it', () => {
    const table = PlayTable.start(
      aliceAtThePath()
        .withCard(canyon, riverCanyon, exploration)
        .withCard(temple, templeCard, exploration)
        .withCard(
          instanceId('cave_in'),
          blankTreachery('cave_in', { restrictions: [{ cannot: 'leave', of: 'host' }] }),
          attachedTo(path),
        ),
    );

    table.play(aliceExplores);
    table.play(placeCanyon);
    table.play(placeTemple);

    expect(table.board.location(path).investigators).toEqual([alice]);
    expect(table.state.pending).toEqual([]);
    expect(table.events.filter(({ type }) => type === 'ExplorationEnded')).toHaveLength(1);
  });

  it('puts the temple into play without a choice when alice is defeated once the canyon is', () => {
    const table = PlayTable.start(
      aliceAtThePath()
        .withCard(canyon, riverCanyon, exploration)
        .withCard(temple, templeCard, exploration)
        .withInvestigator(investigatorId('bob'), { locationId: path }),
    );

    table.play(aliceExplores);
    table.play(placeCanyon);
    table.play({ type: 'DefeatInvestigator', investigatorId: alice });
    table.play(placeTemple);

    expect(table.state.cards[temple]?.zone).toMatchObject({ kind: 'location' });
    expect(table.state.pending).toEqual([]);
  });
});

describe('A treachery whose revelation lets the exploration go on', () => {
  const trail = instanceId('trail');
  const canyon = instanceId('river_canyon');
  const pitfall = instanceId('pitfall');
  /** "Set it aside and continue exploring as if you had not drawn it." */
  const pitfallCard = blankTreachery('pitfall', {
    abilities: [whenRevealed(move(self(), setAside), keepsExploring())],
  });
  /** Alice on her turn at a trail with "when you explore while at the trail: Take 1 horror". */
  const aliceAtTheTrail = newGame()
    .withLocation(
      trail,
      blankLocation('trail', {
        symbol: 'square',
        connectsTo: ['circle'],
        abilities: [whenExploringFromHere(direct(takeHorror(1)))],
      }),
      { revealed: true },
    )
    .withInvestigator(alice, { locationId: trail })
    .withScenarioDecks([explorationDeck])
    .withTurnOf(alice);

  it('has alice find the canyon under it, past the bridge, with the trail’s horror taken once', () => {
    const table = PlayTable.start(
      aliceAtTheTrail
        .withCard(pitfall, pitfallCard, exploration)
        .withCard(instanceId('rope_bridge'), ropeBridge, exploration)
        .withCard(canyon, riverCanyon, exploration),
    );

    table.play(aliceExplores);
    table.resolveRevelation(pitfall);

    expect(table.state.cards[canyon]).toMatchObject({ zone: setAside, exploredBy: alice });
    expect(table.state.cards[pitfall]?.zone).toEqual(setAside);
    expect(idsIn(table.state, exploration)).toEqual(['rope_bridge']);
    expect(table.board.investigator(alice)).toMatchObject({ horror: 1 });
  });

  it('ends with nothing found when it was the last card of the exploration deck', () => {
    const table = PlayTable.start(aliceAtTheTrail.withCard(pitfall, pitfallCard, exploration));

    table.play(aliceExplores);
    table.resolveRevelation(pitfall);

    expect(table.state.cards[pitfall]?.zone).toEqual(setAside);
    expect(table.state.pending).toEqual([]);
  });

  describe('from a path whose explorer finds 2 connecting locations', () => {
    const path = instanceId('forked_path');
    const temple = instanceId('temple');
    const lagoon = instanceId('lagoon');
    const connecting = (name: string) => blankLocation(name, { symbol: 'circle' });
    /** From the top: the canyon, the pitfall, the temple and the lagoon, all three connecting. */
    const aliceExploresPastThePitfall = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(
            path,
            blankLocation('forked_path', {
              symbol: 'square',
              connectsTo: ['circle'],
              findsTwoWhile: { kind: 'valueOf', value: tokensOn(self(), 'doom'), max: 0 },
            }),
            { revealed: true },
          )
          .withInvestigator(alice, { locationId: path })
          .withScenarioDecks([explorationDeck])
          .withTurnOf(alice)
          .withCard(canyon, riverCanyon, exploration)
          .withCard(pitfall, pitfallCard, exploration)
          .withCard(temple, connecting('temple'), exploration)
          .withCard(lagoon, connecting('lagoon'), exploration),
      );
      table.play(aliceExplores);
      table.resolveRevelation(pitfall);
      return table;
    };

    it('has alice find the temple as the second one, not the lagoon as a third', () => {
      const table = aliceExploresPastThePitfall();

      expect(table.state.cards[canyon]).toMatchObject({ zone: setAside, exploredBy: alice });
      expect(table.state.cards[temple]).toMatchObject({ zone: setAside, exploredBy: alice });
      expect(idsIn(table.state, exploration)).toEqual([lagoon]);
    });

    it('has alice choose the temple once both are in play, the canyon first', () => {
      const table = aliceExploresPastThePitfall();

      table.play(placeLocation(canyon, mapId('main'), { column: 4, row: 2 }));
      expect(table.board.location(path).investigators).toEqual([alice]);
      table.play(placeLocation(temple, mapId('main'), { column: 5, row: 2 }));
      table.answerDecision(decisionId(`exploredWay:${path}`), temple);

      expect(table.board.location(temple).investigators).toEqual([alice]);
      expect(table.events.filter(({ type }) => type === 'ExplorationEnded')).toHaveLength(1);
    });
  });
});

describe('A treachery that asks whether it was drawn from the exploration deck', () => {
  const mist = instanceId('mist');
  /** "You must either take 1 damage or shuffle it into the exploration deck, unless it was drawn from there." */
  const mistCard = blankTreachery('mist', {
    abilities: [
      whenRevealed(
        youMustEither(decisionId('mist'), 'the mist', [
          { id: 'damage', label: 'damage', effects: [direct(takeDamage(1))] },
          {
            id: 'shuffle',
            label: 'shuffle',
            when: not({ kind: 'drawnFrom', deck: explorationDeck }),
            effects: [move(self(), exploration, 'shuffled')],
          },
        ]),
      ),
    ],
  });

  it('deals alice the damage without a choice as her exploration draws it', () => {
    const table = PlayTable.start(aliceAtCamp.withCard(mist, mistCard, exploration));

    table.play(aliceExplores);
    table.resolveRevelation(mist);

    expect(table.state.pending).toEqual([]);
    expect(table.board.investigator(alice)).toMatchObject({ damage: 1 });
  });

  it('offers both once it is drawn from the encounter deck, though the exploration deck gave it before', () => {
    const table = PlayTable.start(
      aliceAtCamp
        .withCard(mist, mistCard, exploration)
        .withCard(instanceId('vines'), blankTreachery('vines'), encounterDeck),
    );
    table.play(aliceExplores);
    table.resolveRevelation(mist);
    table.play({ type: 'MoveCard', cardId: mist, to: encounterDeck, index: 0 });

    table.drawEncounterCard(alice);
    table.resolveRevelation(mist);

    expect(table.state.pending).toMatchObject([{ options: [{ id: 'damage' }, { id: 'shuffle' }] }]);
  });
});
