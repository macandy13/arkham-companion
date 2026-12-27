import { describe, expect, it } from 'vitest';
import {
  adjustStat,
  advanceByHand,
  drawPickedCard,
  moveToPlace,
  resetDeck,
  beneath,
  blankLocation,
  blankTreachery,
  connectLocations,
  correctActions,
  correctTokens,
  disconnectLocations,
  dealDamageTo,
  encounterDeck,
  encounterDiscard,
  evadeEnemy,
  instanceId,
  investigatorId,
  mapId,
  move,
  moveEnemyTo,
  newGame,
  PlayTable,
  shuffleIntoEncounterDeck,
  takeOneClue,
  threatAreaOf,
  type Adjustment,
  type Command,
} from './index';

const alice = investigatorId('alice');
const ghoul = instanceId('ghoul');
const hall = instanceId('hall');
const study = instanceId('study');

/** The builders whose shape carries a rule; the rest copy their arguments field by field. */
describe('what the play screen performs, built by name', () => {
  it.each<{ built: Command; expected: Command }>([
    {
      built: dealDamageTo(ghoul, 1),
      expected: {
        type: 'MoveTokens',
        token: 'damage',
        amount: 1,
        from: 'pool',
        to: { card: ghoul },
      },
    },
    {
      built: evadeEnemy(ghoul, alice),
      expected: { type: 'EvadeEnemy', enemyId: ghoul, investigatorId: alice },
    },
    // A card that connects two locations connects them both ways.
    {
      built: connectLocations(study, hall, mapId('house')),
      expected: { type: 'AddConnection', mapId: mapId('house'), from: study, to: hall },
    },
    {
      built: disconnectLocations(study, hall),
      expected: { type: 'RemoveConnection', from: study, to: hall },
    },
    // Only the way the cards allow is left to cut.
    {
      built: disconnectLocations(study, hall, true),
      expected: { type: 'RemoveConnection', from: study, to: hall, oneWay: true },
    },
    // A dragged enemy goes there engaged or not.
    {
      built: moveEnemyTo(ghoul, study),
      expected: { type: 'MoveEnemy', enemyId: ghoul, to: study, forced: true },
    },
    {
      built: move(ghoul, encounterDiscard, 'top'),
      expected: { type: 'MoveCard', cardId: ghoul, to: encounterDiscard, index: 0 },
    },
    {
      built: move(ghoul, beneath(hall)),
      expected: { type: 'MoveCard', cardId: ghoul, to: beneath(hall) },
    },
    {
      built: takeOneClue(hall, alice),
      expected: { type: 'DiscoverClues', investigatorId: alice, locationId: hall, amount: 1 },
    },
    // A card looked at moves to its new place among the deck's top cards.
    {
      built: moveToPlace(ghoul, encounterDeck, 1),
      expected: { type: 'MoveCard', cardId: ghoul, to: encounterDeck, index: 1 },
    },
    // The searched card is named, so the shuffle that ends the search doesn't change which.
    {
      built: drawPickedCard(alice, ghoul, encounterDeck),
      expected: {
        type: 'DrawCard',
        investigatorId: alice,
        from: encounterDeck,
        pick: { card: ghoul },
      },
    },
    // The first deck of a kind goes without a number.
    {
      built: advanceByHand({ deck: 'act' }),
      expected: { type: 'Advance', deck: 'act' },
    },
    {
      built: advanceByHand({ deck: 'agenda', number: 2 }, hall),
      expected: { type: 'Advance', deck: 'agenda', number: 2, to: hall },
    },
    {
      built: resetDeck({ deck: 'act' }, study),
      expected: { type: 'ResetDeck', deck: 'act', to: study },
    },
    {
      built: adjustStat('horror', 1, alice),
      expected: { type: 'AdjustInvestigator', investigatorId: alice, token: 'horror', delta: 1 },
    },
  ])('builds $expected.type', ({ built, expected }) => {
    expect(built).toEqual(expected);
  });

  it('builds a correction of the doom on the hall', () => {
    expect(correctTokens(hall, 'doom', -1)).toEqual<Adjustment>({
      kind: 'tokens',
      cardId: hall,
      token: 'doom',
      delta: -1,
    });
  });

  it('builds a correction granting alice one more action', () => {
    expect(correctActions(alice, 1)).toEqual<Adjustment>({
      kind: 'actions',
      investigatorId: alice,
      delta: 1,
    });
  });
});

describe('shuffleIntoEncounterDeck', () => {
  const curse = instanceId('curse');
  const otherCard = instanceId('other_card');

  it('puts the curse from alice’s threat area into the encounter deck and shuffles it', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(curse, blankTreachery('curse'), threatAreaOf(alice))
        .withCard(otherCard, blankTreachery('other_card'), encounterDeck),
    );

    for (const effect of shuffleIntoEncounterDeck(curse)) table.play(effect);

    expect(table.board.cardsIn(threatAreaOf(alice))).toEqual([]);
    expect(
      table.board
        .cardsIn(encounterDeck)
        .map((card) => card.name)
        .sort(),
    ).toEqual(['curse', 'other_card']);
    expect(table.events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: encounterDeck }),
    );
  });
});
