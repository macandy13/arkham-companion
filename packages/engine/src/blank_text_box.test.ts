import { describe, expect, it } from 'vitest';
import {
  atEndOfTurn,
  blankLocation,
  boardView,
  blankUntilTurnEnds,
  cardsInZones,
  blankTreachery,
  encounterDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  takeHorror,
  threatAreaOf,
  trait,
  type CardAction,
} from './index';
import { rejectionFrom, rejectionOf, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');
const curse = instanceId('curse');

/** A card action of the curse: the investigator who takes it takes 1 horror. */
const scareAction: CardAction = { effects: [takeHorror(1)] };

/**
 * A Terror like Frozen in Fear with all of a treachery's text: alice's first move each round costs
 * 1 more, she cannot spend clues, it scares her at the end of her turn and offers an action.
 */
const curseCard = blankTreachery('curse', {
  traits: [trait('Terror')],
  modifiers: [
    { value: 'actionCost', of: 'threatArea', actions: ['move'], first: 'eachRound', by: 1 },
  ],
  restrictions: [{ cannot: ['spend'], what: 'clues', who: 'threatArea' }],
  abilities: [atEndOfTurn(takeHorror(1))],
  actions: [scareAction],
});

/** Alice and bob in the hall, the curse in alice's threat area, alice's turn. */
const aliceCursed = () =>
  PlayTable.start(
    newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(curse, curseCard, threatAreaOf(alice))
      .withTurnOf(alice),
  );

describe('BlankCard', () => {
  it('lifts the extra cost of alice’s first move while the curse is blank', () => {
    const table = aliceCursed();
    const cursed = table.board.actionCost(alice, 'move');

    table.play(blankUntilTurnEnds(curse));

    expect(cursed).toBe(2);
    expect(table.board.actionCost(alice, 'move')).toBe(1);
  });

  it('lets alice spend clues again while the curse is blank', () => {
    const table = aliceCursed();
    const cursed = table.board.investigator(alice).forbidden;

    table.play(blankUntilTurnEnds(curse));

    expect(cursed).toEqual({ clues: ['spend'] });
    expect(table.board.investigator(alice).forbidden).toBeUndefined();
  });

  it('offers alice no action of the blank curse', () => {
    const table = aliceCursed();

    table.play(blankUntilTurnEnds(curse));

    expect(rejectionOf(() => table.useCardAction(alice, curse))).toEqual({
      code: 'cardActionUnavailable',
      cardId: curse,
      investigatorId: alice,
    });
  });

  it('gives the curse its text back as alice’s turn ends, so its Forced ability still scares her', () => {
    const table = aliceCursed();
    table.play(blankUntilTurnEnds(curse));

    table.endTurn(alice);

    expect(table.state.meta.blankCards).toBeUndefined();
    expect(table.board.investigator(alice).horror).toBe(1);
    expect(table.board.investigator(alice).forbidden).toEqual({ clues: ['spend'] });
  });

  it('leaves the blank curse without its Terror trait', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(curse, curseCard, threatAreaOf(alice))
      .withTurnOf(alice)
      .start();

    const after = stateAfter(context, state, blankUntilTurnEnds(curse));

    expect(boardView(context, after).cardFace(curse).traits).toEqual([]);
    expect(cardsInZones(context, after, [threatAreaOf(alice)], { trait: trait('Terror') })).toEqual(
      [],
    );
  });

  it('rejects blanking a curse still in the encounter deck', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(curse, curseCard, encounterDeck)
      .start();

    expect(rejectionFrom(context, state, blankUntilTurnEnds(curse))).toEqual({
      code: 'cardNotInPlay',
      cardId: curse,
    });
  });
});
