import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  blankTreachery,
  direct,
  drawTopEncounterCards,
  encounterDeck,
  encounterDiscard,
  engagedWith,
  instanceId,
  investigatorId,
  move,
  newGame,
  parleyAction,
  PlayTable,
  self,
  shuffleEncounterDeck,
  takeDamage,
  victoryDisplay,
  whenRevealed,
  type CardStats,
  type InstanceId,
} from './index';

const hall = instanceId('hall');
const alice = investigatorId('alice');
const informant = instanceId('informant');
const rat = instanceId('rat');
const ghoul = instanceId('ghoul');
const cultist = instanceId('cultist');
const bystander = instanceId('bystander');
/** "[action] Parley. Draw the top 3 cards of the encounter deck. Then, add this enemy to the victory display." */
const informantCard = blankEnemy('informant', {
  keywords: [{ name: 'aloof' }],
  actions: [parleyAction({ effects: [drawTopEncounterCards(3), move(self(), victoryDisplay)] })],
});

/**
 * Alice in the hall on her turn with the aloof informant, and the encounter deck holding `deck`
 * top first, the discard `discard`.
 */
function informantWith(
  deck: readonly [InstanceId, CardStats][],
  discard: readonly [InstanceId, CardStats][] = [],
): PlayTable {
  let builder = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withCard(informant, informantCard, atLocation(hall))
    .withTurnOf(alice);
  for (const [id, card] of deck) builder = builder.withCard(id, card, encounterDeck);
  for (const [id, card] of discard) builder = builder.withCard(id, card, encounterDiscard);
  return PlayTable.start(builder);
}

/** The options of the one open question, by card id. */
function offered(table: PlayTable): readonly string[] {
  return table.state.pending.flatMap(({ options }) => options.map(({ id }) => id));
}

describe('drawing the top cards of the encounter deck together', () => {
  const ratCard = blankEnemy('rat');
  const ghoulCard = blankEnemy('ghoul');
  const cultistCard = blankEnemy('cultist');
  const bystanderCard = blankEnemy('bystander');

  it('draws the top 3, alice resolving them in the order she picks, then adds the informant to the victory display', () => {
    const table = informantWith([
      [rat, ratCard],
      [ghoul, ghoulCard],
      [cultist, cultistCard],
      [bystander, bystanderCard],
    ]);
    table.useCardAction(alice, informant);
    expect(offered(table)).toEqual([rat, ghoul, cultist]);

    table.answerOnly('ghoul');
    expect(table.state.cards[ghoul]?.zone).toEqual(engagedWith(alice));
    expect(offered(table)).toEqual([rat, cultist]);
    expect(table.state.cards[informant]?.zone).toEqual(atLocation(hall));

    table.answerOnly('cultist');

    expect(table.state.cards[rat]?.zone).toEqual(engagedWith(alice));
    expect(table.state.cards[cultist]?.zone).toEqual(engagedWith(alice));
    expect(table.state.cards[bystander]?.zone).toEqual(encounterDeck);
    expect(table.state.cards[informant]?.zone).toEqual(victoryDisplay);
  });

  it('draws the 3 it took even when the first one shuffles the encounter deck', () => {
    const shuffler = instanceId('shuffler');
    const table = informantWith([
      [shuffler, blankTreachery('shuffler', { abilities: [whenRevealed(shuffleEncounterDeck())] })],
      [rat, ratCard],
      [ghoul, ghoulCard],
      [cultist, cultistCard],
      [bystander, bystanderCard],
    ]);
    table.useCardAction(alice, informant);

    table.answerOnly('shuffler');
    table.resolveRevelation(shuffler);
    table.answerOnly('rat');

    expect(table.state.cards[rat]?.zone).toEqual(engagedWith(alice));
    expect(table.state.cards[ghoul]?.zone).toEqual(engagedWith(alice));
    expect(table.state.cards[cultist]?.zone).toEqual(encounterDeck);
    expect(table.state.cards[bystander]?.zone).toEqual(encounterDeck);
  });

  it('resets the deck from the discard when it holds only 2, and draws the third from the new deck', () => {
    const table = informantWith(
      [
        [rat, ratCard],
        [ghoul, ghoulCard],
      ],
      [[cultist, cultistCard]],
    );
    table.useCardAction(alice, informant);

    expect(offered(table)).toEqual([rat, ghoul, cultist]);

    table.answerOnly('cultist');
    table.answerOnly('rat');

    expect(table.state.cards[cultist]?.zone).toEqual(engagedWith(alice));
    expect(table.state.cards[ghoul]?.zone).toEqual(engagedWith(alice));
    expect(table.state.cards[informant]?.zone).toEqual(victoryDisplay);
  });

  it('discards the cards still waiting once the first one defeats alice', () => {
    const deadly = instanceId('deadly');
    const table = informantWith([
      [deadly, blankTreachery('deadly', { abilities: [whenRevealed(direct(takeDamage(20)))] })],
      [rat, ratCard],
      [ghoul, ghoulCard],
    ]);
    table.useCardAction(alice, informant);

    table.answerOnly('deadly');
    table.resolveRevelation(deadly);

    expect(table.state.cards[rat]?.zone).toEqual(encounterDiscard);
    expect(table.state.cards[ghoul]?.zone).toEqual(encounterDiscard);
    expect(table.state.pending).toEqual([]);
    // Our reading: the ability resolves as completely as it can, so its "Then" part still happens.
    expect(table.state.cards[informant]?.zone).toEqual(victoryDisplay);
  });

  it('draws only the 1 card the deck and discard hold, then adds the informant to the victory display', () => {
    const table = informantWith([[rat, ratCard]]);

    table.useCardAction(alice, informant);

    expect(table.state.cards[rat]?.zone).toEqual(engagedWith(alice));
    expect(table.state.cards[informant]?.zone).toEqual(victoryDisplay);
  });

  it('draws the next deck card for a surge on the first, not one of the other two', () => {
    const surger = instanceId('surger');
    const table = informantWith([
      [surger, blankTreachery('surger', { keywords: [{ name: 'surge' }] })],
      [rat, ratCard],
      [ghoul, ghoulCard],
      [bystander, bystanderCard],
    ]);
    table.useCardAction(alice, informant);

    table.answerOnly('surger');

    expect(table.state.cards[bystander]?.zone).toEqual(engagedWith(alice));
    expect(offered(table)).toEqual([rat, ghoul]);
  });
});
