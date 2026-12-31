import { type EngineContext } from '../cards';
import { isInPlay } from '../doom';
import type { CardMoved, InvestigatorMoved, TokensChanged } from '../events';
import type { InstanceId } from '../ids';
import { cardsInZone, locationOfCard } from '../lookup';
import type { GameState } from '../state';
import type { Zone } from '../zone';
import { type OpenedWindow, openFor } from './window_listeners';

/**
 * The `enteredPlay` window of a card `moved` from out of play into play, for it and the cards
 * attached to it, which come into play with it, naming the investigator who put it there
 * (`CardMoved.by`, the drawer of a spawning enemy); nothing for any other move.
 */
export function enteredPlay(
  ctx: EngineContext,
  state: GameState,
  moved: CardMoved,
): OpenedWindow[] {
  const card = state.cards[moved.cardId];
  if (card === undefined || !isInPlay(state, card)) return [];
  if (isInPlay(state, { ...card, zone: moved.from })) return [];
  const self = [card.id, ...cardsInZone(state, { kind: 'attachedTo', hostId: card.id })];
  return openFor(
    ctx,
    state,
    { window: { on: 'enteredPlay' }, subjectId: card.id, investigatorId: moved.by, self },
    'self',
  );
}

/**
 * The `controlTaken` window of a card `moved` into an investigator's play area, for the card and the current agenda and act, naming that investigator; nothing for any
 * other move.
 */
export function controlTaken(
  ctx: EngineContext,
  state: GameState,
  moved: CardMoved,
): OpenedWindow[] {
  if (moved.to.kind !== 'playArea') return [];
  const { investigatorId } = moved.to;
  return openFor(
    ctx,
    state,
    { window: { on: 'controlTaken' }, subjectId: moved.cardId, investigatorId },
    'currentActOrAgenda',
  );
}

/**
 * The `leftPlay` window of a card `moved` from in play to out of play; nothing for a move within
 * play or outside it.
 */
export function leftPlay(ctx: EngineContext, state: GameState, moved: CardMoved): OpenedWindow[] {
  const card = state.cards[moved.cardId];
  if (card === undefined || isInPlay(state, card)) return [];
  const before = { ...card, zone: moved.from };
  if (!isInPlay(state, before)) return [];
  return leftPlayFrom(ctx, state, card.id, locationOfCard(state, before));
}

/**
 * The `leftPlay` window of the card `cardId`, for the cards at `locationId`, which it left play
 * from (`here`, if it was at one), then for the current agenda and act. Both name that location.
 */
export function leftPlayFrom(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
  locationId: InstanceId | undefined,
): OpenedWindow[] {
  const left = {
    window: { on: 'leftPlay' },
    subjectId: cardId,
    ...(locationId === undefined ? {} : { locationId }),
  } as const;
  return [
    ...(locationId === undefined ? [] : openFor(ctx, state, left, 'here')),
    ...openFor(ctx, state, left, 'currentActOrAgenda'),
  ];
}

/**
 * The `enteredLocation` window of a card `moved` to a location it was not at, from another one or
 * from out of play; nothing for a location card or a move that keeps it where it was.
 */
export function movedToLocation(
  ctx: EngineContext,
  state: GameState,
  moved: CardMoved,
): OpenedWindow[] {
  const card = state.cards[moved.cardId];
  if (card === undefined || card.zone.kind === 'location' || !isInPlay(state, card)) return [];
  const to = locationOfCard(state, card);
  if (to === undefined) return [];
  const before = { ...card, zone: moved.from };
  const from = isInPlay(state, before) ? locationOfCard(state, before) : undefined;
  return from === to ? [] : enteredLocation(ctx, state, card.id, to);
}

/** The `enteredLocation` window of the card `cardId`, which came to `locationId`. */
export function enteredLocation(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
  locationId: InstanceId,
): OpenedWindow[] {
  return openFor(
    ctx,
    state,
    { window: { on: 'enteredLocation' }, subjectId: cardId, locationId },
    'self',
  );
}

/**
 * The `tokensPlaced` window for the cards at the location of the card the tokens went on ("after
 * doom is placed on a [[Cultist]] enemy at [this location]"), which binds that card as `thatCard`.
 * None for tokens an ability placed in addition (`TokensChanged.additional`), so "place 1
 * additional doom on that enemy" is not heard as a placement of its own.
 */
export function placedHereWindows(
  ctx: EngineContext,
  state: GameState,
  event: Extract<TokensChanged, { cardId: InstanceId }>,
): OpenedWindow[] {
  const card = state.cards[event.cardId];
  const locationId = card === undefined ? undefined : locationOfCard(state, card);
  if (event.additional || locationId === undefined) return [];
  return openFor(
    ctx,
    state,
    {
      window: { on: 'tokensPlaced', token: event.token },
      subjectId: event.cardId,
      thatCardId: event.cardId,
      locationId,
    },
    'here',
  );
}

/**
 * The `movedBetween` windows of a move: one for the location left, about the destination, and one
 * for the destination, about the location left ("from [this] to an [[Otherworld]] location, or
 * vice versa"). None for an Explore's move onto the location it found.
 */
export function movedBetweenWindows(
  ctx: EngineContext,
  state: GameState,
  event: InvestigatorMoved,
): OpenedWindow[] {
  const { from, to, investigatorId } = event;
  if (from === undefined || from === to || event.explored) return [];
  const pairs = [
    { listener: from, other: to },
    { listener: to, other: from },
  ];
  return pairs.flatMap(({ listener, other }) =>
    openFor(
      ctx,
      state,
      {
        window: { on: 'movedBetween' },
        subjectId: other,
        thatCardId: other,
        investigatorId,
        self: [listener],
      },
      'self',
    ),
  );
}

/** Whether `zone` is beneath the current act, which some objectives count with the victory display. */
export function isBeneathAct(state: GameState, zone: Zone): boolean {
  return zone.kind === 'beneath' && zone.hostId === state.act.current;
}

/** The `addedToVictoryDisplay` window of the card `cardId`, for the current agenda and act. */
export function addedToVictoryDisplay(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
): OpenedWindow[] {
  const added = { window: { on: 'addedToVictoryDisplay' }, subjectId: cardId } as const;
  return openFor(ctx, state, added, 'currentActOrAgenda');
}
