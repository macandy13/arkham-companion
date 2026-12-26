import { describe, expect, it } from 'vitest';
import {
  direct,
  attachedTo,
  engagedWith,
  encounterDiscard,
  locationsMatching,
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
  restrictions: [{ cannot: ['spend'], what: 'clues', of: 'threatArea' }],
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

describe('a card that blanks its location except for traits (blanksLocation)', () => {
  const shrine = instanceId('shrine');
  const gateway = instanceId('gateway');
  const enforcer = instanceId('enforcer');
  const hallway = instanceId('hallway');
  /** A revealed Arkham location, shroud 3, with an action that gives its investigator 1 horror. */
  const shrineCard = blankLocation('shrine', {
    traits: [trait('Arkham')],
    shroud: 3,
    actions: [scareAction],
  });
  const gatewayCard = blankTreachery('gateway', { blanksLocation: 'exceptTraits' });
  const enforcerCard = blankEnemy('enforcer', { blanksLocation: 'exceptTraits' });
  /** Alice in the shrine on her turn; the hallway lies elsewhere. */
  const aliceInShrine = () =>
    newGame()
      .withLocation(shrine, shrineCard, { revealed: true })
      .withLocation(hallway, blankLocation('hallway'), { revealed: true })
      .withInvestigator(alice, { locationId: shrine })
      .withTurnOf(alice);
  /** The shrine with the gateway attached to it. */
  const gatewayOnShrine = () =>
    PlayTable.start(aliceInShrine().withCard(gateway, gatewayCard, attachedTo(shrine)));

  it.each([
    {
      what: 'a treachery attached to it',
      blanker: gateway,
      card: gatewayCard,
      zone: attachedTo(shrine),
    },
    { what: 'an enemy at it', blanker: enforcer, card: enforcerCard, zone: atLocation(shrine) },
    {
      what: 'an enemy engaged with alice there',
      blanker: enforcer,
      card: enforcerCard,
      zone: engagedWith(alice),
    },
  ])('offers alice no action of the shrine while $what blanks it', ({ blanker, card, zone }) => {
    const table = PlayTable.start(aliceInShrine().withCard(blanker, card, zone));

    expect(rejectionOf(() => table.useCardAction(alice, shrine))).toEqual({
      code: 'cardActionUnavailable',
      cardId: shrine,
      investigatorId: alice,
    });
  });

  it('keeps the shrine’s Arkham trait and shroud 3 while the gateway blanks it', () => {
    const table = gatewayOnShrine();

    expect(table.board.location(shrine)).toMatchObject({ shroud: 3 });

    expect(table.board.cardFace(shrine).blank).toBe(true);
    expect(table.board.cardFace(shrine).traits).toEqual([trait('Arkham')]);
    expect(
      locationsMatching(table.ctx, table.state, { trait: trait('Arkham') }).map(({ id }) => id),
    ).toEqual([shrine]);
  });

  it('gives the shrine its action back once the gateway is discarded', () => {
    const table = gatewayOnShrine();

    table.play({ type: 'MoveCard', cardId: gateway, to: encounterDiscard });
    table.useCardAction(alice, shrine);

    expect(table.board.cardFace(shrine).blank).toBeUndefined();
    expect(table.board.investigator(alice).horror).toBe(1);
  });

  it('gives the shrine its action back once an aloof enforcer moves on to the hallway', () => {
    // Aloof, so it stays unengaged with alice in the shrine and can move on alone.
    const aloofEnforcer = blankEnemy('aloof_enforcer', {
      blanksLocation: 'exceptTraits',
      keywords: [{ name: 'aloof' }],
    });
    const table = PlayTable.start(
      aliceInShrine().withCard(enforcer, aloofEnforcer, atLocation(shrine)),
    );

    table.moveEnemy(enforcer, hallway);
    table.useCardAction(alice, shrine);

    expect(table.board.investigator(alice).horror).toBe(1);
  });

  it('gives the shrine its action back while the gateway’s own text box is blank (Roald Ellsworth)', () => {
    const table = gatewayOnShrine();

    table.play(blankUntilTurnEnds(gateway));
    table.useCardAction(alice, shrine);

    expect(table.board.investigator(alice).horror).toBe(1);
  });
});
