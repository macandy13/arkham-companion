import { shownSymbols } from './board';
import {
  cardStats,
  printedSymbols,
  resolveValue,
  type CardStats,
  type EngineContext,
} from './cards';
import type { UncoverLocation } from './commands';
import type { Event } from './events';
import type { InstanceId, InvestigatorId } from './ids';
import { cardsInZone, requireCard } from './lookup';
import { cardMoved } from './placement';
import { replay } from './reducer';
import { CommandRejected } from './rejection';
import type { CardInstance, GameState } from './state';
import { beneath } from './zone';

/**
 * Whether the location `stats` prints the symbol of the location `here` in its upper-left corner,
 * so it may be placed on top of it (The Boundary Beyond: "a location with a matching location
 * symbol"): `here` on the side that is up, the other card on its revealed side, the only side an
 * exploration location has.
 */
export function matchesSymbolOf(ctx: EngineContext, here: CardInstance, stats: CardStats): boolean {
  if (stats.typeCode !== 'location') return false;
  const symbol = shownSymbols(ctx, here).symbol;
  return symbol !== undefined && printedSymbols(stats, 'revealed').symbol === symbol;
}

/**
 * The location `topId`, out of play, is placed on top of the location `locationId` on the map,
 * taking its place (`CoverLocation`). Like `SwapCard` the two trade codes rather than places, so
 * whatever the state keeps by the location's ID (its map cell, the investigators and enemies at
 * it, its attachments and tokens) is now at the location on top without having moved, as the
 * scenario says; the covered card lies beneath it, out of play, for `UncoverLocation`. The card on
 * top enters play revealed, as the exploration locations are single-sided, with its own clues.
 */
export function coverEvents(
  ctx: EngineContext,
  state: GameState,
  locationId: InstanceId,
  topId: InstanceId,
  explorer?: InvestigatorId,
): Event[] {
  const location = requireCard(state.cards, locationId);
  const top = requireCard(state.cards, topId);
  if (location.zone.kind !== 'location')
    throw new CommandRejected({ code: 'notALocation', cardId: location.id });
  const swapped: Event[] = [
    { type: 'CardCodeChanged', cardId: location.id, code: top.code },
    { type: 'CardCodeChanged', cardId: top.id, code: location.code },
  ];
  const afterSwap = replay(swapped, state);
  const printed = cardStats(ctx.cards, top.code).clues;
  const clues = printed ? resolveValue(printed, state.meta.playerCount) : 0;
  return [
    ...swapped,
    cardMoved(afterSwap, requireCard(afterSwap.cards, top.id), beneath(location.id)),
    ...(location.faceUp
      ? []
      : [{ type: 'CardFlipped' as const, cardId: location.id, faceUp: true }]),
    ...(clues > 0
      ? [
          {
            type: 'TokensChanged' as const,
            cardId: location.id,
            token: 'clue' as const,
            delta: clues,
          },
        ]
      : []),
    {
      type: 'LocationCovered',
      locationId: location.id,
      coveredId: top.id,
      ...(explorer === undefined ? {} : { explorer }),
    },
  ];
}

/**
 * `UncoverLocation` up to the shuffle: the location beneath `locationId` takes its place again,
 * trading codes back, and the card that was on top goes to `to` with neither tokens nor
 * attachments, which stay at the place. The location beneath was out of play, so it comes back
 * unrevealed, as every location enters play (RR "Location Cards"); investigators already there
 * don't enter it, so it stays so until someone does.
 */
export function uncoverEvents(ctx: EngineContext, state: GameState, cmd: UncoverLocation): Event[] {
  const location = requireCard(state.cards, cmd.locationId);
  if (location.zone.kind !== 'location')
    throw new CommandRejected({ code: 'notALocation', cardId: location.id });
  const under = beneath(location.id);
  const coveredId = cardsInZone(state, under).find(
    (id) => cardStats(ctx.cards, requireCard(state.cards, id).code).typeCode === 'location',
  );
  if (coveredId === undefined)
    throw new CommandRejected({ code: 'nothingBeneath', cardId: location.id });
  const covered = requireCard(state.cards, coveredId);
  const swapped: Event[] = [
    { type: 'CardCodeChanged', cardId: location.id, code: covered.code },
    { type: 'CardCodeChanged', cardId: covered.id, code: location.code },
  ];
  const afterSwap = replay(swapped, state);
  return [
    ...swapped,
    ...(location.faceUp
      ? [{ type: 'CardFlipped' as const, cardId: location.id, faceUp: false }]
      : []),
    cardMoved(afterSwap, requireCard(afterSwap.cards, covered.id), cmd.to),
  ];
}
