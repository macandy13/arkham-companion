import { assertNever } from '@arkham/util';
import { cardStats, type CopyLimit, type EngineContext } from './cards';
import type { CardMoved, DeckShuffled, TokenHolderRef, TokensChanged } from './events';
import { cardsInZone, requireCard } from './lookup';
import { shuffle } from './rng';
import { discardPileOf } from './player_cards';
import { CommandRejected } from './rejection';
import type { InstanceId } from './ids';
import {
  TOKEN_KINDS,
  type CardInstance,
  type GameState,
  type Investigator,
  type TokenKind,
} from './state';
import { heldTokens } from './tokens';
import { sameZone, zoneKey, type Zone } from './zone';

/** The IDs a zone may refer to, used to validate card placements. */
export interface ZoneRefs {
  cards: Record<InstanceId, CardInstance>;
  investigators: ReadonlySet<string>;
  maps: ReadonlySet<string>;
}

/** Checks that every ID a zone refers to exists and that hosting creates no cycle. */
export function validateZone(refs: ZoneRefs, cardId: InstanceId, zone: Zone): void {
  switch (zone.kind) {
    case 'location':
      if (!refs.maps.has(zone.mapId))
        throw new CommandRejected({ code: 'unknownMap', mapId: zone.mapId });
      return;
    case 'engaged':
    case 'threatArea':
    case 'playArea':
      if (!refs.investigators.has(zone.investigatorId)) {
        throw new CommandRejected({
          code: 'unknownInvestigator',
          investigatorId: zone.investigatorId,
        });
      }
      return;
    case 'atLocation':
    case 'attachedTo':
    case 'beneath': {
      const hostId = zone.kind === 'atLocation' ? zone.locationId : zone.hostId;
      // Follow the host chain; reaching the moved card again would be a cycle.
      const seen = new Set<InstanceId>();
      let current: InstanceId | undefined = hostId;
      while (current !== undefined) {
        if (current === cardId) throw new CommandRejected({ code: 'hostingCycle', cardId, hostId });
        if (seen.has(current)) break;
        seen.add(current);
        const host = requireCard(refs.cards, current);
        current = hostOf(host.zone);
      }
      return;
    }
    default:
      return;
  }
}

/** The card hosting a card in `zone`, if any (enemy at a location, attachment, card beneath). */
function hostOf(zone: Zone): InstanceId | undefined {
  if (zone.kind === 'atLocation') return zone.locationId;
  if (zone.kind === 'attachedTo' || zone.kind === 'beneath') return zone.hostId;
  return undefined;
}

/** The references a zone may name in `state`. */
function stateZoneRefs(state: GameState): ZoneRefs {
  return {
    cards: state.cards,
    investigators: new Set(state.investigators.map((i) => i.id)),
    maps: new Set(Object.keys(state.board.maps)),
  };
}

/**
 * The `CardMoved` for moving `card` to `to` (at `index`, default the end),
 * without validation. For moves the engine itself decides, whose zone is
 * known to be valid; a move a command asks for goes through `cardMoved`.
 */
export function moveCardEvent(
  card: Pick<CardInstance, 'id' | 'zone'>,
  to: Zone,
  index?: number,
): CardMoved {
  return {
    type: 'CardMoved',
    cardId: card.id,
    from: card.zone,
    to,
    ...(index !== undefined ? { index } : {}),
  };
}

/** The `CardMoved` for moving `card` to `to` (at `index`, default the end), after validating both. */
export function cardMoved(
  state: GameState,
  card: CardInstance,
  to: Zone,
  index?: number,
): CardMoved {
  validateZone(stateZoneRefs(state), card.id, to);
  const destSize = (state.order[zoneKey(to)] ?? []).length;
  // When reordering within a zone the card itself is removed first.
  const maxIndex = sameZone(card.zone, to) ? destSize - 1 : destSize;
  if (index !== undefined && (!Number.isInteger(index) || index < 0 || index > maxIndex)) {
    throw new CommandRejected({ code: 'indexOutOfRange', index, max: maxIndex });
  }
  return moveCardEvent(card, to, index);
}

/** Removes every token of the given kinds (default all) from a card or an investigator; no event for a kind it holds none of. */
export function clearTokensEvents(
  holder: CardInstance | Investigator,
  tokens: readonly TokenKind[] = TOKEN_KINDS,
): TokensChanged[] {
  const ref: TokenHolderRef =
    'seat' in holder ? { investigatorId: holder.id } : { cardId: holder.id };
  return tokens.flatMap((token) => {
    const amount = heldTokens(holder, token);
    return amount === 0 ? [] : [{ type: 'TokensChanged', ...ref, token, delta: -amount }];
  });
}

/**
 * `cardId` and everything attached to it, attachments first, to the top of
 * the encounter discard, or a player card out of the game (the name is from
 * before player cards were on the table). Attachments go with
 * their host because a card in the discard cannot host anything. Tokens are removed with each card: doom on a
 * discarded treachery must not come back if the discard is reshuffled into
 * the deck.
 */
export function discardEncounterCard(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
): (TokensChanged | CardMoved)[] {
  const card = state.cards[cardId];
  if (!card) return [];
  const attachments = (state.order[zoneKey({ kind: 'attachedTo', hostId: cardId })] ?? []).flatMap(
    (attachedId) => discardEncounterCard(ctx, state, attachedId),
  );
  return [
    ...attachments,
    ...clearTokensEvents(card),
    moveCardEvent(card, discardPileOf(ctx, card), 0),
  ];
}

/**
 * Whether moving `cardId` to `to` would break its `CardStats.limit`: what `to` puts it in (the
 * location it attaches to, the investigator whose threat area it is) already holds another card of
 * its title. Rules Reference, "Limits and Maximums": the limit counts copies by title.
 */
export function limitReached(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
  to: Zone,
): boolean {
  const stats = cardStats(ctx.cards, requireCard(state.cards, cardId).code);
  if (stats.limit === undefined || to.kind !== limitedZone(stats.limit)) return false;
  return (state.order[zoneKey(to)] ?? []).some(
    (heldId) =>
      heldId !== cardId &&
      cardStats(ctx.cards, requireCard(state.cards, heldId).code).name === stats.name,
  );
}

/** The zone a `CopyLimit` counts copies in: a location's, agenda's or act's attachments, or a threat area. */
function limitedZone(limit: CopyLimit): Zone['kind'] {
  switch (limit) {
    case 'onePerLocation':
    case 'onePerActOrAgenda':
      return 'attachedTo';
    case 'onePerInvestigator':
      return 'threatArea';
    default:
      return assertNever(limit);
  }
}

/** The whole `zone` shuffled with the state's RNG; nothing for an empty zone. */
export function shuffleZone(state: GameState, zone: Zone): DeckShuffled[] {
  const cards = cardsInZone(state, zone);
  if (cards.length === 0) return [];
  const [order, rngState] = shuffle(cards, state.meta.rngState);
  return [{ type: 'DeckShuffled', zone, order, rngState }];
}
