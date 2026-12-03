import { describe, expect, it } from 'vitest';
import {
  atLocation,
  attachedTo,
  blankAgenda,
  blankAsset,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardCode,
  checkInvariants,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  replay,
  setAside,
  direct,
  PlayTable,
  takeHorror,
  type CardAction,
  type Command,
  type Rejection,
} from './index';
import { requireInvestigator } from './investigators';
import { rejectionFrom, runFrom, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const villager = instanceId('villager');

describe('FlipCard', () => {
  /** An enemy whose back is a story asset of its own, wounded, at the hall. */
  const frightenedVillager = blankEnemy('frightened_villager', {
    health: fixed(3),
    back: cardCode('calmed_villager'),
  });
  const table = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withCard(villager, frightenedVillager, atLocation(hall), { tokens: { damage: 1 } })
    .withCardData(blankAsset('calmed_villager'));

  it('turns an enemy into the story card on its back, where it was and with its damage', () => {
    const { context, state: initial } = table.start();

    const { state, events } = runFrom(context, initial, [{ type: 'FlipCard', cardId: villager }]);

    expect(state.cards[villager]).toMatchObject({
      code: cardCode('calmed_villager'),
      zone: atLocation(hall),
      tokens: { damage: 1 },
    });
    expect(checkInvariants(state)).toEqual([]);
    expect(replay(events, initial)).toEqual(state);
  });

  it('turns the story card back into the enemy on its front', () => {
    const { context, state } = table.start();

    const next = stateAfter(
      context,
      state,
      { type: 'FlipCard', cardId: villager },
      { type: 'FlipCard', cardId: villager },
    );

    expect(next.cards[villager]?.code).toBe(cardCode('frightened_villager'));
  });

  it('reveals an unrevealed location and places its clues, as a reveal does', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall', { clues: fixed(2) }))
      .start();

    const next = stateAfter(context, state, { type: 'FlipCard', cardId: hall });

    expect(next.cards[hall]).toMatchObject({ faceUp: true, tokens: { clue: 2 } });
  });

  it('turns a revealed location face down again, leaving its clues on it', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall', { clues: fixed(2) }), { revealed: true })
      .start();

    const next = stateAfter(context, state, { type: 'FlipCard', cardId: hall });

    expect(next.cards[hall]).toMatchObject({ faceUp: false, tokens: { clue: 2 } });
  });

  it.each([
    {
      name: 'a treachery, whose back is the encounter card back',
      card: blankTreachery('dark_omen'),
    },
    {
      name: 'an agenda, which turns over by advancing',
      card: blankAgenda('rising_dread', fixed(3)),
    },
  ])('refuses to turn over $name', ({ card }) => {
    const cardToTurn = instanceId('card_to_turn');
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withCard(cardToTurn, card, attachedTo(hall))
      .start();

    const rejection = rejectionFrom(context, state, { type: 'FlipCard', cardId: cardToTurn });

    expect(rejection).toEqual({ code: 'noOtherSide', cardId: cardToTurn });
  });
});

describe('SwapCard', () => {
  const dayHall = blankLocation('day_hall', { clues: fixed(1) });
  const nightHall = instanceId('night_hall');
  const fog = instanceId('fog');
  /**
   * The day hall with a clue, the fog attached, alice and an aloof villager (who doesn't engage her)
   * in it; its night version set aside.
   */
  const table = newGame()
    .withLocation(hall, dayHall, { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withCard(villager, blankEnemy('villager', { keywords: [{ name: 'aloof' }] }), atLocation(hall))
    .withCard(fog, blankTreachery('fog'), attachedTo(hall))
    .withCard(nightHall, blankLocation('night_hall'), setAside);

  it('puts the night version where the day hall was, with everything on it and in it', () => {
    const { context, state: initial } = table.start();

    const { state, events } = runFrom(context, initial, [
      { type: 'SwapCard', cardId: hall, versionId: nightHall },
    ]);

    expect(state.cards[hall]).toMatchObject({
      code: cardCode('night_hall'),
      zone: { kind: 'location' },
      faceUp: true,
      tokens: { clue: 1 },
    });
    expect(state.cards[villager]?.zone).toEqual(atLocation(hall));
    expect(state.cards[fog]?.zone).toEqual(attachedTo(hall));
    expect(requireInvestigator(state, alice).locationId).toBe(hall);
    expect(checkInvariants(state)).toEqual([]);
    expect(replay(events, initial)).toEqual(state);
  });

  it('sets the day hall aside in place of its night version, ready to swap back', () => {
    const { context, state } = table.start();

    const next = stateAfter(context, state, {
      type: 'SwapCard',
      cardId: hall,
      versionId: nightHall,
    });

    expect(next.cards[nightHall]).toMatchObject({ code: cardCode('day_hall'), zone: setAside });
  });

  it.each<{ name: string; command: Command; rejection: Rejection }>([
    {
      name: 'a card out of play',
      command: { type: 'SwapCard', cardId: nightHall, versionId: fog },
      rejection: { code: 'cardNotInPlay', cardId: nightHall },
    },
    {
      name: 'a version that is in play already',
      command: { type: 'SwapCard', cardId: hall, versionId: fog },
      rejection: { code: 'cardAlreadyInPlay', cardId: fog },
    },
  ])('refuses to swap $name', ({ command, rejection }) => {
    const { context, state } = table.start();

    expect(rejectionFrom(context, state, command)).toEqual(rejection);
  });
});

describe('a card that changes', () => {
  /** Once per game, the investigator who takes it takes 1 horror. */
  const scareOncePerGame: CardAction = { effects: [direct(takeHorror(1))], limit: { per: 'game' } };
  const nightHall = instanceId('night_hall');
  /** Alice in the day hall, whose action she may take once per game, in her turn; its night version, with the same action, set aside. */
  const alicesTurnInTheDayHall = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('day_hall', { actions: [scareOncePerGame] }), {
          revealed: true,
        })
        .withCard(nightHall, blankLocation('night_hall', { actions: [scareOncePerGame] }), setAside)
        .withInvestigator(alice, { locationId: hall }),
    );
    table.nextPhase();
    table.startTurn(alice);
    return table;
  };

  it('offers the action of its new card afresh, though alice used the old card’s', () => {
    const table = alicesTurnInTheDayHall();
    table.useCardAction(alice, hall);

    table.play({ type: 'SwapCard', cardId: hall, versionId: nightHall });
    table.useCardAction(alice, hall);

    expect(table.board.investigator(alice).horror).toBe(2);
  });
});
