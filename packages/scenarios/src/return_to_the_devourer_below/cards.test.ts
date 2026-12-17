import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  type CardStats,
  engagedWith,
  fixed,
  type GameBuilder,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  requireInvestigator,
  skillTest,
  threatAreaOf,
  whenRevealed,
} from '@arkham/engine';
import { cardIn } from '@arkham/engine/test/utils';
import { RETURN_TO_THE_DEVOURER_BELOW_CODES, returnToTheDevourerBelowCards } from './cards';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const woods = instanceId('woods');
const codes = RETURN_TO_THE_DEVOURER_BELOW_CODES;

/** The card with `code` in Return to the Devourer Below's card data. */
const cardOf = (code: string) => cardIn(returnToTheDevourerBelowCards, code);

describe('Arkham Woods (Corpse-Ridden Clearing)', () => {
  // A weapon's damage is set on the Fight command itself; `PlayTable.fight`'s `damage` is the
  // amount the players confirm after the test, which the clearing rejects above 1.
  it('deals a 3-health ghoul engaged with alice there 1 damage from a 2-damage attack', () => {
    const ghoul = instanceId('ghoul');
    const table = PlayTable.start(
      newGame()
        .withLocation(woods, cardOf(codes.arkhamWoodsCorpseRiddenClearing), { revealed: true })
        .withInvestigator(alice, { locationId: woods })
        .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), engagedWith(alice))
        .withTurnOf(alice),
    );

    table.play({ type: 'Fight', investigatorId: alice, enemyId: ghoul, damage: 2 });
    table.answer(ghoul, 'pass');

    expect(table.state.cards[ghoul]?.tokens.damage).toBe(1);
  });
});

describe('Arkham Woods (Great Willow)', () => {
  const testingTreachery = instanceId('testing_treachery');
  const secondTesting = instanceId('second_testing');
  const nextCard = instanceId('next_card');
  const untouched = instanceId('untouched');
  /** A treachery whose revelation tests willpower (2). */
  const testingCard = (code: string) =>
    blankTreachery(code, { abilities: [whenRevealed(skillTest('willpower', 2))] });

  /**
   * Alice on her turn at `aliceAt` (Great Willow by default, revealed, next to plain other woods),
   * the encounter deck holding `deck` top first, plus what `more` adds.
   */
  const tableWith = (
    deck: readonly [string, CardStats][],
    {
      aliceAt = woods,
      more = (table: GameBuilder) => table,
    }: { aliceAt?: typeof woods; more?: (table: GameBuilder) => GameBuilder } = {},
  ) =>
    PlayTable.start(
      deck
        .reduce(
          (table, [id, card]) => table.withCard(instanceId(id), card, { kind: 'encounterDeck' }),
          more(
            newGame()
              .withLocation(woods, cardOf(codes.arkhamWoodsGreatWillow), { revealed: true })
              .withLocation(instanceId('other_woods'), blankLocation('other_woods'), {
                revealed: true,
              }),
          ),
        )
        .withInvestigator(alice, { locationId: aliceAt })
        .withTurnOf(alice),
    );

  it.each([
    { outcome: 'pass', nextCardIn: 'encounterDiscard', as: 'surges into the next card' },
    { outcome: 'fail', nextCardIn: 'encounterDeck', as: 'does not surge' },
  ])('the testing treachery alice draws there $as on a $outcome', ({ outcome, nextCardIn }) => {
    const table = tableWith([
      ['testing_treachery', testingCard('testing_treachery')],
      ['next_card', blankTreachery('next_card')],
      ['untouched', blankTreachery('untouched')],
    ]);

    table.drawEncounterCard(alice);
    table.resolveRevelation(testingTreachery);
    table.answer(testingTreachery, outcome);

    expect(table.state.cards[nextCard]?.zone.kind).toBe(nextCardIn);
  });

  it('gives surge only once a round: the second testing treachery passed does not surge', () => {
    const table = tableWith([
      ['testing_treachery', testingCard('testing_treachery')],
      ['second_testing', testingCard('second_testing')],
      ['next_card', blankTreachery('next_card')],
      ['untouched', blankTreachery('untouched')],
    ]);

    table.drawEncounterCard(alice);
    table.resolveRevelation(testingTreachery);
    table.answer(testingTreachery, 'pass');
    table.resolveRevelation(secondTesting);
    table.answer(secondTesting, 'pass');

    expect(table.state.cards[nextCard]?.zone.kind).toBe('encounterDeck');
  });

  it('gives no surge to the testing treachery alice draws in other woods', () => {
    const table = tableWith(
      [
        ['testing_treachery', testingCard('testing_treachery')],
        ['next_card', blankTreachery('next_card')],
        ['untouched', blankTreachery('untouched')],
      ],
      { aliceAt: instanceId('other_woods') },
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(testingTreachery);
    table.answer(testingTreachery, 'pass');

    expect(table.state.cards[nextCard]?.zone.kind).toBe('encounterDeck');
  });

  it('keeps the round’s surge after alice passes a test on a treachery in her threat area', () => {
    const clinging = instanceId('clinging_treachery');
    const clingingTreachery = blankTreachery('clinging_treachery', {
      actions: [{ effects: [skillTest('willpower', 2)] }],
    });
    const table = tableWith(
      [
        ['testing_treachery', testingCard('testing_treachery')],
        ['next_card', blankTreachery('next_card')],
        ['untouched', blankTreachery('untouched')],
      ],
      { more: (game) => game.withCard(clinging, clingingTreachery, threatAreaOf(alice)) },
    );

    table.useCardAction(alice, clinging);
    table.answer(clinging, 'pass');
    table.drawEncounterCard(alice);
    table.resolveRevelation(testingTreachery);
    table.answer(testingTreachery, 'pass');

    expect(table.state.cards[nextCard]?.zone.kind).toBe('encounterDiscard');
    expect(table.state.cards[untouched]?.zone.kind).toBe('encounterDeck');
  });
});

describe("Umôrdhoth's Hunger", () => {
  const hunger = instanceId('umordhoths_hunger');
  const ghoul = instanceId('ghoul');
  const handEmpty = 'scenario.returnToTheDevourerBelow.umordhothsHunger.handEmpty';
  const cardsLeft = 'scenario.returnToTheDevourerBelow.umordhothsHunger.cardsLeft';

  /** Alice and bob in plain woods, a wounded ghoul engaged with bob; alice has drawn Umôrdhoth's Hunger. */
  const hungerDrawnByAlice = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(woods, blankLocation('woods'), { revealed: true })
        .withInvestigator(alice, { locationId: woods })
        .withInvestigator(bob, { locationId: woods })
        .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), engagedWith(bob), {
          tokens: { damage: 2 },
        })
        .withCard(hunger, cardOf(codes.umordhothsHunger), { kind: 'encounterDeck' }),
    );
    table.drawEncounterCard(alice);
    table.resolveRevelation(hunger);
    return table;
  };

  it('kills alice, whose hand is empty after her random discard, and leaves bob, who has cards left', () => {
    const table = hungerDrawnByAlice();

    table.answerOnly(handEmpty, { for: alice });
    table.answerOnly(cardsLeft, { for: bob });

    expect(requireInvestigator(table.state, alice)).toMatchObject({
      status: 'defeated',
      defeat: { cause: 'cardEffect', killed: true },
    });
    expect(requireInvestigator(table.state, bob).status).toBe('active');
  });

  it('heals 1 damage from the ghoul, an enemy in play', () => {
    const table = hungerDrawnByAlice();

    table.answerOnly(cardsLeft, { for: alice });
    table.answerOnly(cardsLeft, { for: bob });

    expect(table.state.cards[ghoul]?.tokens.damage).toBe(1);
  });
});
