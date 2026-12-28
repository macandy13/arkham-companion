import { describe, expect, it } from 'vitest';
import {
  blankAct,
  blankEnemy,
  blankLocation,
  blankTreachery,
  drawnThisRound,
  encounterDeck,
  encounterDiscard,
  execute,
  instanceId,
  investigatorId,
  newGame,
  putIntoThreatArea,
  replay,
  thatCard,
  whenRevealed,
  you,
  type InstanceId,
} from './index';
import { resolveRevelation } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');

describe('the cards each investigator drew from the encounter deck this round', () => {
  const firstTreachery = instanceId('first_treachery');
  const secondTreachery = instanceId('second_treachery');
  const thirdTreachery = instanceId('third_treachery');
  const ghoul = instanceId('ghoul');
  /** An act like Strange Occurrences: "The first treachery you draw from the encounter deck each round gains surge." */
  const surgingAct = blankAct('surging_act', {
    abilities: [
      {
        window: { on: 'drawn', of: 'currentActOrAgenda', filter: { typeCode: 'treachery' } },
        condition: {
          kind: 'valueOf',
          value: drawnThisRound(you(), { typeCode: 'treachery' }),
          max: 1,
        },
        effects: [{ type: 'GainSurge', cardId: thatCard() }],
      },
    ],
  });
  /** The act current, alice in the hall, the encounter deck holding `deck`, top first. */
  const aliceDrawingFrom = (...deck: readonly [InstanceId, 'treachery' | 'enemy'][]) =>
    deck
      .reduce(
        (game, [id, kind]) =>
          game.withCard(id, kind === 'enemy' ? blankEnemy(id) : blankTreachery(id), encounterDeck),
        newGame()
          .withAct(instanceId('act'), surgingAct)
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withInvestigator(alice, { locationId: hall }),
      )
      .start();
  const aliceDraws = { type: 'DrawCard', investigatorId: alice, from: encounterDeck } as const;

  it('surges the first treachery alice draws, and not the second it draws for her', () => {
    const { context, state } = aliceDrawingFrom(
      [firstTreachery, 'treachery'],
      [secondTreachery, 'treachery'],
      [thirdTreachery, 'treachery'],
    );

    const drawn = execute(context, state, aliceDraws).state;

    expect(drawn.meta.encounterDraws).toEqual([
      { investigatorId: alice, cardId: firstTreachery },
      { investigatorId: alice, cardId: secondTreachery },
    ]);
  });

  it('surges the first treachery alice draws though its revelation, asked first, already put it into her threat area', () => {
    const binding = instanceId('binding_treachery');
    const { context, state } = newGame()
      .withAct(instanceId('act'), surgingAct)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(
        binding,
        blankTreachery('binding_treachery', { abilities: [whenRevealed(putIntoThreatArea())] }),
        encounterDeck,
      )
      .withCard(secondTreachery, blankTreachery('second_treachery'), encounterDeck)
      .start();
    const asked = execute(context, state, aliceDraws).state;

    const resolved = execute(context, asked, resolveRevelation('binding_treachery')).state;

    expect(resolved.cards[binding]?.zone).toEqual({ kind: 'threatArea', investigatorId: alice });
    expect(resolved.meta.encounterDraws?.map(({ cardId }) => cardId)).toEqual([
      binding,
      secondTreachery,
    ]);
  });

  it('surges the first treachery alice draws after an enemy, which the act does not count', () => {
    const { context, state } = aliceDrawingFrom(
      [ghoul, 'enemy'],
      [firstTreachery, 'treachery'],
      [secondTreachery, 'treachery'],
    );
    const enemyDrawn = execute(context, state, aliceDraws).state;

    const drawn = execute(context, enemyDrawn, aliceDraws).state;

    expect(drawn.meta.encounterDraws?.map(({ cardId }) => cardId)).toEqual([
      ghoul,
      firstTreachery,
      secondTreachery,
    ]);
  });

  it('surges the first treachery alice draws from the deck after one she drew from the discard pile, which the act does not count', () => {
    const { context, state } = newGame()
      .withAct(instanceId('act'), surgingAct)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(thirdTreachery, blankTreachery('third_treachery'), encounterDiscard)
      .withCard(firstTreachery, blankTreachery('first_treachery'), encounterDeck)
      .withCard(secondTreachery, blankTreachery('second_treachery'), encounterDeck)
      .start();
    const fromTheDiscard = execute(context, state, {
      type: 'DrawCard',
      investigatorId: alice,
      from: encounterDiscard,
      pick: { card: thirdTreachery },
    }).state;

    const drawn = execute(context, fromTheDiscard, aliceDraws).state;

    expect(drawn.meta.encounterDraws?.map(({ cardId }) => cardId)).toEqual([
      firstTreachery,
      secondTreachery,
    ]);
  });

  it('surges the first treachery alice draws after bob drew one: each investigator counts their own', () => {
    const bobsFirst = instanceId('bobs_first');
    const bobsSecond = instanceId('bobs_second');
    const alicesFirst = instanceId('alices_first');
    const alicesSecond = instanceId('alices_second');
    const { context, state } = newGame()
      .withAct(instanceId('act'), surgingAct)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(bobsFirst, blankTreachery('bobs_first'), encounterDeck)
      .withCard(bobsSecond, blankTreachery('bobs_second'), encounterDeck)
      .withCard(alicesFirst, blankTreachery('alices_first'), encounterDeck)
      .withCard(alicesSecond, blankTreachery('alices_second'), encounterDeck)
      .start();
    const bobDrawn = execute(context, state, {
      type: 'DrawCard',
      investigatorId: bob,
      from: encounterDeck,
    }).state;

    const drawn = execute(context, bobDrawn, aliceDraws).state;

    expect(drawn.meta.encounterDraws).toEqual([
      { investigatorId: bob, cardId: bobsFirst },
      { investigatorId: bob, cardId: bobsSecond },
      { investigatorId: alice, cardId: alicesFirst },
      { investigatorId: alice, cardId: alicesSecond },
    ]);
  });

  it('counts a treachery a search finds in the deck and alice draws, so it surges like one off the top', () => {
    const { context, state } = aliceDrawingFrom(
      [firstTreachery, 'treachery'],
      [secondTreachery, 'treachery'],
      [thirdTreachery, 'treachery'],
    );

    const drawn = execute(context, state, {
      type: 'DrawCard',
      investigatorId: alice,
      from: encounterDeck,
      pick: { card: secondTreachery },
    }).state;

    expect(drawn.meta.encounterDraws?.map(({ cardId }) => cardId)).toEqual([
      secondTreachery,
      firstTreachery,
    ]);
  });

  it('forgets the round’s draws as the round ends', () => {
    const { context, state } = aliceDrawingFrom([firstTreachery, 'treachery']);
    const drawn = execute(context, state, aliceDraws).state;

    const nextRound = replay([{ type: 'RoundEnded', round: 1 }], drawn);

    expect(drawn.meta.encounterDraws).toHaveLength(1);
    expect(nextRound.meta.encounterDraws).toBeUndefined();
  });
});
