import { assertNever, withoutKey } from '@arkham/util';
import type { EngineContext } from './cards';
import type { Adjustment, AskedByCard, ManualAdjust, MoveCard } from './commands';
import { agendaThresholdDecision, isInPlay } from './doom';
import type {
  ActionsAdjusted,
  CardFlipped,
  CardMoved,
  DeckShuffled,
  Event,
  SkillBoostChanged,
  HandSizeChanged,
  TokensChanged,
} from './events';
import type { InstanceId } from './ids';
import { activeInvestigator } from './investigators';
import { cardsInZone, currentCardIds, requireCard } from './lookup';
import { cardMoved, clearTokensEvents, discardEncounterCard, limitReached } from './placement';
import { apply, replay } from './reducer';
import { investigatorMoveEvents } from './investigator_moves';
import { passengerMoves, passengersLeave } from './vehicles';
import { shuffle } from './rng';
import { engagementsOnceGrantsChange } from './engagement';
import { discardPileOf } from './player_cards';
import { keepsTokensIn, pursuitAreaOf } from './scenario';
import { CommandRejected, requireTokenDelta } from './rejection';
import { TOKEN_KINDS, type CardInstance, type GameState } from './state';
import { attachedTo, type Zone } from './zone';
import { actionsAdjusted } from './turns';

/**
 * Rejects moving the current agenda or act: `GameState.agenda.current` would
 * point at a card outside its deck. Advancing is the only way to change it.
 */
function assertNotCurrentStage(state: GameState, cardId: InstanceId): void {
  const deck = currentCardIds(state, 'agenda').includes(cardId)
    ? 'agenda'
    : currentCardIds(state, 'act').includes(cardId)
      ? 'act'
      : undefined;
  if (deck) throw new CommandRejected({ code: 'currentStageCard', cardId, deck });
}

/**
 * `MoveCard`: the same move a `ManualAdjust` makes, as a game event. A card it takes out of play (to
 * a deck or pile, the victory display, set aside, out of the game or beneath a card) leaves its
 * tokens and attachments behind first (except into The Depths of Yoth's pursuit area, which keeps
 * them, while The Innsmouth Conspiracy's depths keeps only the keys), is readied, a revealed location set aside or put into a deck is unrevealed again
 * (`unrevealed`), and a keyword it granted enemies goes with it
 * (`engagementsOnceGrantsChange`); a player card sent to the encounter discard goes out of the game
 * (Rules Reference, "Leaves Play"; "Escape the Dorms" removes Your Friend's Room with its Fire! and sets
 * the Servant of Flame aside healed); a correction moves the card alone. A card whose limit is
 * reached there (`limitReached`) does not move: the limit keeps it out, so a revelation leaves it
 * in `resolving`, to be discarded. `shuffled` shuffles the deck it went into; a card's effect
 * shuffles no single card into an empty encounter deck (RR "Discard Piles"), so that card stays too.
 * The rule names only the player and encounter decks, so a scenario deck of the scenario's own (the
 * exploration deck) takes a single card while empty.
 */
export function handleMoveCard(
  ctx: EngineContext,
  state: GameState,
  cmd: MoveCard & AskedByCard,
): Event[] {
  const card = requireCard(state.cards, cmd.cardId);
  // A player card discarded from the table goes back to its owner, out of the scenario's game.
  const to: Zone = cmd.to.kind === 'encounterDiscard' ? discardPileOf(ctx, card) : cmd.to;
  if (limitReached(ctx, state, card.id, to) || strandsAnInvestigator(state, card, to)) return [];
  const intoEmptyEncounterDeck = to.kind === 'encounterDeck' && cardsInZone(state, to).length === 0;
  if (cmd.shuffled && cmd.source !== undefined && intoEmptyEncounterDeck) return [];
  const moved = cardMoved(state, card, to, cmd.index);
  const placed: Event[] = cmd.shuffled ? [moved, shuffledWith(state, to, card.id)] : [moved];
  const offItsLocation = card.zone.kind === 'atLocation' && to.kind !== 'atLocation';
  const stranded = offItsLocation ? passengersLeave(state, card) : [];
  if (!leavesPlay(state, card, to))
    return [...stranded, ...placed, ...carriedAlong(ctx, state, card, to, placed)];
  // Cards enter play ready (RR "Ready"), so an evaded enemy set aside comes back able to engage.
  const readied: Event[] = card.exhausted
    ? [{ type: 'ExhaustChanged', cardId: card.id, exhausted: false }]
    : [];
  // The Depths of Yoth's Pursuit rule: "Although the pursuit area is out of play, whenever an
  // enemy moves to the pursuit area, it keeps all tokens and attachments." The Innsmouth
  // Conspiracy's depths instead removes all tokens but keys, which are no tokens here (`keyPlace`).
  const keepsAll = to.kind === 'pursuit' && keepsTokensIn(pursuitAreaOf(ctx.scenario));
  const attachments = keepsAll
    ? []
    : cardsInZone(state, attachedTo(card.id)).flatMap((attachedId) =>
        discardEncounterCard(ctx, state, attachedId),
      );
  const cleared = keepsAll
    ? []
    : clearTokensEvents(
        card,
        TOKEN_KINDS.filter((token) => !cmd.keeps?.includes(token)),
      );
  const left = [
    ...stranded,
    ...attachments,
    ...cleared,
    ...readied,
    ...unrevealed(card, to),
    ...placed,
  ];
  return [...left, ...engagementsOnceGrantsChange(ctx, state, left)];
}

/**
 * The moves of the investigators in `card`, a vehicle moving from one location to another
 * (`passengerMoves`), each made on the state the ones before it left.
 */
function carriedAlong(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  to: Zone,
  placed: readonly Event[],
): Event[] {
  if (to.kind !== 'atLocation' || card.zone.kind !== 'atLocation') return [];
  if (to.locationId === card.zone.locationId) return [];
  const carried: Event[] = [];
  let after = replay(placed, state);
  for (const move of passengerMoves(state, card, to.locationId)) {
    const events = investigatorMoveEvents(ctx, after, move);
    carried.push(...events);
    after = replay(events, after);
  }
  return carried;
}

/**
 * A revealed location that leaves play to wait set aside or in a deck is unrevealed again
 * (`CardFlipped`): out of play it is revealed to nobody, so when it comes back it is revealed
 * anew and gets its clues (The Depths of Yoth sets a level's locations aside and may explore them
 * again on the next). Anywhere else it leaves play for (the victory display, out of the game) it
 * stays as the players last saw it.
 */
function unrevealed(card: CardInstance, to: Zone): CardFlipped[] {
  const waits = to.kind === 'setAside' || to.kind === 'scenarioDeck' || to.kind === 'encounterDeck';
  return card.zone.kind === 'location' && card.faceUp && waits
    ? [{ type: 'CardFlipped', cardId: card.id, faceUp: false }]
    : [];
}

/** The deck `zone` shuffled with `cardId` added, in an order drawn from the state's RNG. */
function shuffledWith(state: GameState, zone: Zone, cardId: InstanceId): DeckShuffled {
  const deck = [...cardsInZone(state, zone).filter((id) => id !== cardId), cardId];
  const [order, rngState] = shuffle(deck, state.meta.rngState);
  return { type: 'DeckShuffled', zone, order, rngState };
}

/**
 * Whether moving `card` to `to` takes a location off the map while an active investigator stands
 * at it. Such an effect is ignored (RR "Being at No Location", FAQ 2.5 §1.21: investigators must
 * always be at a location): Escape the Dorms leaves Your Friend's Room in play while someone is
 * still in it, as only "Advance by hand" can advance the act then. Only investigators are guarded:
 * the scenarios that remove a location discard its enemies first.
 */
function strandsAnInvestigator(state: GameState, card: CardInstance, to: Zone): boolean {
  return (
    card.zone.kind === 'location' &&
    to.kind !== 'location' &&
    state.investigators.some(
      ({ status, locationId }) => status === 'active' && locationId === card.id,
    )
  );
}

/** Whether moving `card` to `to` takes it out of play: to a deck or pile, set aside, out of the game or beneath a card. */
function leavesPlay(state: GameState, card: CardInstance, to: Zone): boolean {
  return isInPlay(state, card) && !isInPlay(state, { ...card, zone: to });
}

/**
 * `ManualAdjust`: the correction's own event, then, after added doom, the
 * "advance the agenda?" question if the threshold is now reached. A
 * correction fires no forced effects, but the players may have put the doom
 * on late that the mythos check missed, so the engine asks rather than
 * advancing on its own or staying silent.
 */
export function handleManualAdjust(
  ctx: EngineContext,
  state: GameState,
  command: ManualAdjust,
): Event[] {
  const event = handleAdjustment(state, command.adjustment);
  // After the end nothing could answer the question (`scenarioEnded`), and no agenda advances any more.
  if (
    event.type !== 'TokensChanged' ||
    event.token !== 'doom' ||
    event.delta < 0 ||
    state.meta.ended
  )
    return [event];
  return [event, ...agendaThresholdDecision(ctx, apply(state, event))];
}

function handleAdjustment(
  state: GameState,
  adj: Adjustment,
): CardMoved | TokensChanged | ActionsAdjusted | SkillBoostChanged | HandSizeChanged {
  switch (adj.kind) {
    case 'actions':
      return actionsAdjusted(state, adj.investigatorId, adj.delta);
    case 'skillBoost':
      return skillBoostChanged(state, adj);
    case 'handSize':
      return handSizeChanged(state, adj);
    case 'moveCard': {
      const card = requireCard(state.cards, adj.cardId);
      assertNotCurrentStage(state, card.id);
      return cardMoved(state, card, adj.to, adj.index);
    }
    case 'tokens': {
      const card = requireCard(state.cards, adj.cardId);
      requireTokenDelta(adj.delta);
      if ((card.tokens[adj.token] ?? 0) + adj.delta < 0) {
        throw new CommandRejected({
          code: 'negativeTokens',
          cardId: card.id,
          token: adj.token,
          current: card.tokens[adj.token] ?? 0,
          delta: adj.delta,
        });
      }
      return { type: 'TokensChanged', cardId: card.id, token: adj.token, delta: adj.delta };
    }
    default:
      return assertNever(adj);
  }
}

/** The `HandSizeChanged` of a `handSize` correction: a whole, non-zero change for an active investigator. */
function handSizeChanged(
  state: GameState,
  adj: Extract<Adjustment, { kind: 'handSize' }>,
): HandSizeChanged {
  activeInvestigator(state, adj.investigatorId);
  if (!Number.isInteger(adj.delta) || adj.delta === 0)
    throw new CommandRejected({ code: 'invalidModifierAmount', amount: adj.delta });
  return { type: 'HandSizeChanged', investigatorId: adj.investigatorId, delta: adj.delta };
}

/** The `SkillBoostChanged` of a `skillBoost` correction: a whole, non-zero change for an active investigator. */
function skillBoostChanged(
  state: GameState,
  adj: Extract<Adjustment, { kind: 'skillBoost' }>,
): SkillBoostChanged {
  activeInvestigator(state, adj.investigatorId);
  if (!Number.isInteger(adj.delta) || adj.delta === 0)
    throw new CommandRejected({ code: 'invalidModifierAmount', amount: adj.delta });
  return { type: 'SkillBoostChanged', ...withoutKey(adj, 'kind') };
}
