import { describe, expect, it } from 'vitest';
import {
  direct,
  atEndOfTurn,
  atLocation,
  blankEnemy,
  blankLocation,
  blankPlayerAsset,
  boardView,
  removeReminder,
  replay,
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
const scareAction: CardAction = { effects: [direct(takeHorror(1))] };

/**
 * A Terror like Frozen in Fear with all of a treachery's text: alice's first move each round costs
 * 1 more, she cannot spend clues, it scares her at the end of her turn and offers an action.
 */
const curseCard = blankTreachery('curse', {
  traits: [trait('Terror')],
  modifiers: [
    { value: 'actionCost', of: 'threatArea', actions: ['move'], limit: { per: 'round' }, by: 1 },
  ],
  restrictions: [{ cannot: ['spend'], what: 'clues', who: 'threatArea' }],
  abilities: [atEndOfTurn(direct(takeHorror(1)))],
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

    expect(table.state.meta.reminders).toBeUndefined();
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

  it('gives the curse its text back once it is shuffled into the encounter deck', () => {
    const table = aliceCursed();
    table.play(blankUntilTurnEnds(curse));

    table.play({ type: 'MoveCard', cardId: curse, to: encounterDeck });

    expect(table.state.meta.reminders).toBeUndefined();
    expect(table.board.cardFace(curse).traits).toEqual([trait('Terror')]);
  });

  it('gives the curse its Terror trait back once the players take its blank reminder away', () => {
    const table = aliceCursed();
    table.play(blankUntilTurnEnds(curse));
    const [blank] = table.state.meta.reminders ?? [];

    table.play(removeReminder(blank!.id));

    expect(table.board.cardFace(curse).traits).toEqual([trait('Terror')]);
  });

  it('keeps the curse blanked between turns blank until the next turn, bob’s, ends', () => {
    const table = aliceCursed();
    table.endTurn(alice);
    table.play(blankUntilTurnEnds(curse));
    table.startTurn(bob);
    const blankInBobsTurn = table.board.cardFace(curse).blank;

    table.endTurn(bob);

    expect(blankInBobsTurn).toBe(true);
    expect(table.board.cardFace(curse).blank).toBeUndefined();
  });

  it('blanks the curse from a CardBlanked stored in an older game log', () => {
    const table = aliceCursed();

    const after = replay([{ type: 'CardBlanked', cardId: curse, until: 'turn' }], table.state);

    expect(boardView(table.ctx, after).cardFace(curse).blank).toBe(true);
  });
});

describe('BlankCard on an Elite enemy', () => {
  const ghoul = instanceId('ghoul');
  /** "If the attached enemy is non-Elite, it cannot ready" (Handcuffs). */
  const handcuffs = blankPlayerAsset('handcuffs', {
    restrictions: [{ cannot: 'ready', of: 'host', exceptTraits: [trait('Elite')] }],
  });
  /** Alice in the hall with an exhausted Elite ghoul in handcuffs, on her turn. */
  const eliteGhoulInHandcuffs = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(ghoul, blankEnemy('elite_ghoul', { traits: [trait('Elite')] }), atLocation(hall))
        .withCardData(handcuffs)
        .withTurnOf(alice),
    );
    table.play({ type: 'ExhaustCard', cardId: ghoul });
    table.play({ type: 'AttachPlayerCard', hostId: ghoul, code: handcuffs.code });
    return table;
  };

  it('shows the blank ghoul without its Elite trait', () => {
    const table = eliteGhoulInHandcuffs();

    table.play(blankUntilTurnEnds(ghoul));

    expect(table.board.enemyStats(ghoul).traits).toEqual([]);
  });

  it('keeps the blank ghoul, no longer Elite, from readying in handcuffs', () => {
    const table = eliteGhoulInHandcuffs();

    table.play(blankUntilTurnEnds(ghoul));
    table.play({ type: 'ReadyCard', cardId: ghoul });

    expect(table.state.cards[ghoul]?.exhausted).toBe(true);
  });

  it('gives the blank ghoul its Elite trait back once it is defeated', () => {
    const table = eliteGhoulInHandcuffs();
    table.play(blankUntilTurnEnds(ghoul));

    table.play({ type: 'DefeatEnemy', enemyId: ghoul });

    expect(table.state.meta.reminders).toBeUndefined();
    expect(table.board.cardFace(ghoul).traits).toEqual([trait('Elite')]);
  });
});
