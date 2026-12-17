import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankTreachery,
  type CardStats,
  type Command,
  encounterDeck,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  requireInvestigator,
  skillTest,
  whenRevealed,
} from '@arkham/engine';
import { answer, cardIn, resolveRevelation, stateAfter } from '@arkham/engine/test/utils';
import { UMORDHOTHS_HUNGER_DECISION, returnToTheDevourerBelowCards } from './cards';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const woods = instanceId('woods');

/** The card with `code` in Return to the Devourer Below's card data. */
const cardOf = (code: string) => cardIn(returnToTheDevourerBelowCards, code);

/** Alice draws the top card of the encounter deck. */
const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

describe('Arkham Woods (Corpse-Ridden Clearing)', () => {
  // A weapon's damage is set on the command, which `PlayTable.fight` doesn't take.
  it('deals a 3-health ghoul engaged with alice there 1 damage from a 2-damage attack', () => {
    const ghoul = instanceId('ghoul');
    const { context, state } = newGame()
      .withLocation(woods, cardOf('50035'), { revealed: true })
      .withInvestigator(alice, { locationId: woods })
      .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), engagedWith(alice))
      .withTurnOf(alice)
      .start();
    const weaponFight: Command = {
      type: 'Fight',
      investigatorId: alice,
      enemyId: ghoul,
      damage: 2,
    };

    const after = stateAfter(context, state, weaponFight, answer('fight:alice:ghoul', 'pass'));

    expect(after.cards[ghoul]?.tokens.damage).toBe(1);
  });
});

describe('Arkham Woods (Great Willow)', () => {
  const testingTreachery = blankTreachery('testing_treachery', {
    abilities: [whenRevealed(skillTest('willpower', 2))],
  });
  const nextCard = instanceId('next_card');

  /** Alice in the revealed Great Willow, the encounter deck holding the given cards top first. */
  const aliceInGreatWillow = (...deck: { id: string; card: CardStats }[]) =>
    deck
      .reduce(
        (table, { id, card }) => table.withCard(instanceId(id), card, { kind: 'encounterDeck' }),
        newGame()
          .withLocation(woods, cardOf('50033'), { revealed: true })
          .withInvestigator(alice, { locationId: woods }),
      )
      .start();

  it.each([
    { outcome: 'pass', nextCardIn: 'encounterDiscard', as: 'surges into the next card' },
    { outcome: 'fail', nextCardIn: 'encounterDeck', as: 'does not surge' },
  ])('the testing treachery alice draws there $as on a $outcome', ({ outcome, nextCardIn }) => {
    const { context, state } = aliceInGreatWillow(
      { id: 'testing_treachery', card: testingTreachery },
      { id: 'next_card', card: blankTreachery('next_card') },
      { id: 'untouched', card: blankTreachery('untouched') },
    );

    const after = stateAfter(
      context,
      state,
      aliceDraws,
      resolveRevelation('testing_treachery'),
      answer('test:testing_treachery', outcome),
    );

    expect(after.cards[nextCard]?.zone.kind).toBe(nextCardIn);
  });

  it('gives surge only once a round: the second testing treachery passed does not surge', () => {
    const second = {
      id: 'second_testing',
      card: blankTreachery('second_testing', {
        abilities: [whenRevealed(skillTest('willpower', 2))],
      }),
    };
    const { context, state } = aliceInGreatWillow(
      { id: 'testing_treachery', card: testingTreachery },
      second,
      { id: 'next_card', card: blankTreachery('next_card') },
      { id: 'untouched', card: blankTreachery('untouched') },
    );

    const after = stateAfter(
      context,
      state,
      aliceDraws,
      resolveRevelation('testing_treachery'),
      answer('test:testing_treachery', 'pass'),
      resolveRevelation('second_testing'),
      answer('test:second_testing', 'pass'),
    );

    expect(after.cards[nextCard]?.zone.kind).toBe('encounterDeck');
  });
});

describe("Umôrdhoth's Hunger", () => {
  const hunger = instanceId('umordhoths_hunger');
  const ghoul = instanceId('ghoul');

  /** Alice and bob in the woods, a wounded ghoul engaged with bob and Umôrdhoth's Hunger on the encounter deck. */
  const hungerDrawnByAlice = () => {
    const { context, state } = newGame()
      .withLocation(woods, cardOf('50035'), { revealed: true })
      .withInvestigator(alice, { locationId: woods })
      .withInvestigator(bob, { locationId: woods })
      .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), engagedWith(bob), {
        tokens: { damage: 2 },
      })
      .withCard(hunger, cardOf('50037'), { kind: 'encounterDeck' })
      .start();
    return {
      context,
      state: stateAfter(context, state, aliceDraws, resolveRevelation('umordhoths_hunger')),
    };
  };

  it('kills alice, whose hand is empty after her random discard, and leaves bob, who has cards left', () => {
    const { context, state } = hungerDrawnByAlice();

    const after = stateAfter(
      context,
      state,
      answer(UMORDHOTHS_HUNGER_DECISION, 'handEmpty'),
      answer(UMORDHOTHS_HUNGER_DECISION, 'cardsLeft'),
    );

    expect(requireInvestigator(after, alice)).toMatchObject({
      status: 'defeated',
      defeat: { cause: 'cardEffect', killed: true },
    });
    expect(requireInvestigator(after, bob).status).toBe('active');
  });

  it('heals 1 damage from the ghoul once both investigators have answered', () => {
    const { context, state } = hungerDrawnByAlice();

    const after = stateAfter(
      context,
      state,
      answer(UMORDHOTHS_HUNGER_DECISION, 'cardsLeft'),
      answer(UMORDHOTHS_HUNGER_DECISION, 'cardsLeft'),
    );

    expect(after.cards[ghoul]?.tokens.damage).toBe(1);
  });
});
