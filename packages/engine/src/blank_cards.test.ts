import { describe, expect, it } from 'vitest';
import {
  atEndOfTurn,
  blankLocation,
  blankTreachery,
  encounterDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  takeHorror,
  threatAreaOf,
  type CardAction,
  type Command,
  type InstanceId,
} from './index';
import { rejectionFrom, rejectionOf } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');
const curse = instanceId('curse');

/** "Treat its text box as if it were blank until the end of this turn" (Roald Ellsworth). */
const blankUntilTurnEnds = (cardId: InstanceId): Command => ({
  type: 'BlankCard',
  cardId,
  until: 'turn',
});

/** A card action of the curse: the investigator who takes it takes 1 horror. */
const scareAction: CardAction = { effects: [takeHorror(1)] };

/**
 * A curse like Frozen in Fear with all of a treachery's text: alice's first move each round costs
 * 1 more, she cannot spend clues, it scares her at the end of her turn and offers an action.
 */
const curseCard = blankTreachery('curse', {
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

    expect(
      rejectionOf(() =>
        table.play({ type: 'UseCardAction', investigatorId: alice, cardId: curse, action: 0 }),
      ),
    ).toEqual({ code: 'cardActionUnavailable', cardId: curse, investigatorId: alice });
  });

  it('scares alice at the end of her turn only while the curse is not blank', () => {
    const blanked = aliceCursed();
    const unblanked = aliceCursed();

    blanked.play(blankUntilTurnEnds(curse));
    blanked.endTurn(alice);
    unblanked.endTurn(alice);

    expect(blanked.board.investigator(alice).horror).toBe(0);
    expect(unblanked.board.investigator(alice).horror).toBe(1);
  });

  it('gives the curse its text back once bob’s turn starts', () => {
    const table = aliceCursed();
    table.play(blankUntilTurnEnds(curse));

    table.endTurn(alice);
    table.startTurn(bob);

    expect(table.state.meta.blankCards).toBeUndefined();
    expect(table.board.investigator(alice).forbidden).toEqual({ clues: ['spend'] });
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
