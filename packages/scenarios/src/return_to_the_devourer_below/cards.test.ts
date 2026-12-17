import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  type CardStats,
  type Command,
  encounterDeck,
  engagedWith,
  fixed,
  type GameBuilder,
  instanceId,
  investigatorId,
  newGame,
  requireInvestigator,
  skillTest,
  threatAreaOf,
  whenRevealed,
} from '@arkham/engine';
import { answer, cardIn, resolveRevelation, stateAfter } from '@arkham/engine/test/utils';
import {
  RETURN_TO_THE_DEVOURER_BELOW_CODES,
  UMORDHOTHS_HUNGER_DECISION,
  returnToTheDevourerBelowCards,
} from './cards';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const woods = instanceId('woods');

/** The card with `code` in Return to the Devourer Below's card data. */
const cardOf = (code: string) => cardIn(returnToTheDevourerBelowCards, code);
const corpseRiddenClearing = cardOf(
  RETURN_TO_THE_DEVOURER_BELOW_CODES.arkhamWoodsCorpseRiddenClearing,
);
const greatWillow = cardOf(RETURN_TO_THE_DEVOURER_BELOW_CODES.arkhamWoodsGreatWillow);

/** Alice draws the top card of the encounter deck. */
const aliceDraws: Command = { type: 'DrawCard', investigatorId: alice, from: encounterDeck };

describe('Arkham Woods (Corpse-Ridden Clearing)', () => {
  // A weapon's damage is set on the command, which `PlayTable.fight` doesn't take.
  it('deals a 3-health ghoul engaged with alice there 1 damage from a 2-damage attack', () => {
    const ghoul = instanceId('ghoul');
    const { context, state } = newGame()
      .withLocation(woods, corpseRiddenClearing, { revealed: true })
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

  /**
   * Alice in the revealed Great Willow on her turn, the encounter deck holding `deck` top first,
   * plus what `more` adds.
   */
  const aliceInGreatWillow = (
    deck: { id: string; card: CardStats }[],
    more: (table: GameBuilder) => GameBuilder = (table) => table,
  ) =>
    deck
      .reduce(
        (table, { id, card }) => table.withCard(instanceId(id), card, { kind: 'encounterDeck' }),
        more(newGame().withLocation(woods, greatWillow, { revealed: true })),
      )
      .withInvestigator(alice, { locationId: woods })
      .withTurnOf(alice)
      .start();

  it.each([
    { outcome: 'pass', nextCardIn: 'encounterDiscard', as: 'surges into the next card' },
    { outcome: 'fail', nextCardIn: 'encounterDeck', as: 'does not surge' },
  ])('the testing treachery alice draws there $as on a $outcome', ({ outcome, nextCardIn }) => {
    const { context, state } = aliceInGreatWillow([
      { id: 'testing_treachery', card: testingTreachery },
      { id: 'next_card', card: blankTreachery('next_card') },
      { id: 'untouched', card: blankTreachery('untouched') },
    ]);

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
    const { context, state } = aliceInGreatWillow([
      { id: 'testing_treachery', card: testingTreachery },
      second,
      { id: 'next_card', card: blankTreachery('next_card') },
      { id: 'untouched', card: blankTreachery('untouched') },
    ]);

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

  it('gives no surge to the testing treachery alice draws in other woods', () => {
    const otherWoods = instanceId('other_woods');
    const { context, state } = newGame()
      .withLocation(woods, greatWillow, { revealed: true })
      .withLocation(otherWoods, blankLocation('other_woods'), { revealed: true })
      .withInvestigator(alice, { locationId: otherWoods })
      .withCard(instanceId('testing_treachery'), testingTreachery, { kind: 'encounterDeck' })
      .withCard(nextCard, blankTreachery('next_card'), { kind: 'encounterDeck' })
      .withCard(instanceId('untouched'), blankTreachery('untouched'), { kind: 'encounterDeck' })
      .start();

    const after = stateAfter(
      context,
      state,
      aliceDraws,
      resolveRevelation('testing_treachery'),
      answer('test:testing_treachery', 'pass'),
    );

    expect(after.cards[nextCard]?.zone.kind).toBe('encounterDeck');
  });

  it('keeps the round’s surge after alice passes a test on a treachery in her threat area', () => {
    const clinging = instanceId('clinging_treachery');
    const clingingTreachery = blankTreachery('clinging_treachery', {
      actions: [{ effects: [skillTest('willpower', 2)] }],
    });
    const { context, state } = aliceInGreatWillow(
      [
        { id: 'testing_treachery', card: testingTreachery },
        { id: 'next_card', card: blankTreachery('next_card') },
        { id: 'untouched', card: blankTreachery('untouched') },
      ],
      (table) => table.withCard(clinging, clingingTreachery, threatAreaOf(alice)),
    );

    const after = stateAfter(
      context,
      state,
      { type: 'UseCardAction', investigatorId: alice, cardId: clinging, action: 0 },
      answer('test:clinging_treachery', 'pass'),
      aliceDraws,
      resolveRevelation('testing_treachery'),
      answer('test:testing_treachery', 'pass'),
    );

    expect(after.cards[nextCard]?.zone.kind).toBe('encounterDiscard');
  });
});

describe("Umôrdhoth's Hunger", () => {
  const hunger = instanceId('umordhoths_hunger');
  const ghoul = instanceId('ghoul');

  /** Alice and bob in plain woods, a wounded ghoul engaged with bob and Umôrdhoth's Hunger on the encounter deck. */
  const hungerDrawnByAlice = () => {
    const { context, state } = newGame()
      .withLocation(woods, blankLocation('woods'), { revealed: true })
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

  it('heals 1 damage from the ghoul, an enemy in play', () => {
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
