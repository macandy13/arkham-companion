import { cardStats, type EngineContext } from './cards';
import type { ExhaustCard, ReadyCard } from './commands';
import { isInPlay } from './doom';
import { engageEvents } from './engagement';
import type { Event, ExhaustChanged } from './events';
import { exhaustChange } from './exhaustion';
import type { InstanceId } from './ids';
import { requireCard } from './lookup';
import { replay } from './reducer';
import { CommandRejected } from './rejection';
import { isEnemyRestricted } from './restrictions';
import type { CardInstance, GameState } from './state';

/**
 * `ExhaustCard`: an exhausted card stays as it is, so "exhaust each enemy at your location"
 * resolves whether or not some of them are exhausted. One that doesn't ready in this round's
 * upkeep phase (`throughUpkeep`) is told so even when it is exhausted already.
 */
export function handleExhaustCard(
  ctx: EngineContext,
  state: GameState,
  cmd: ExhaustCard,
): ExhaustChanged[] {
  const { card } = exhaustingCard(ctx, state, cmd.cardId);
  if (cmd.throughUpkeep && !state.meta.exhaustedThroughUpkeep?.includes(card.id))
    return [{ ...exhaustChange(card.id, true), throughUpkeep: true }];
  return card.exhausted ? [] : [exhaustChange(card.id, true)];
}

/**
 * `ReadyCard`: readies the card; an enemy that is unengaged then engages an investigator at its
 * location (Rules Reference, "Engaged"). A ready card stays as it is, and so does an enemy a card
 * keeps from readying (`isEnemyRestricted`, Handcuffs) or its own text keeps exhausted for the round
 * (`GameMeta.cannotReadyThisRound`, The Terror of Devil Reef).
 */
export function handleReadyCard(ctx: EngineContext, state: GameState, cmd: ReadyCard): Event[] {
  const { card, enemy } = exhaustingCard(ctx, state, cmd.cardId);
  if (!card.exhausted || state.meta.cannotReadyThisRound?.includes(card.id)) return [];
  if (!enemy) return [exhaustChange(card.id, false)];
  if (isEnemyRestricted(ctx, state, card, 'ready')) return [];
  const change = exhaustChange(card.id, false);
  return [change, ...engageEvents(ctx, replay([change], state), card.id)];
}

function exhaustingCard(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
): { card: CardInstance; enemy: boolean } {
  const card = requireCard(state.cards, cardId);
  const enemy = cardStats(ctx.cards, card.code).typeCode === 'enemy';
  if (!isInPlay(state, card))
    throw new CommandRejected({ code: enemy ? 'enemyNotInPlay' : 'cardNotInPlay', cardId });
  return { card, enemy };
}
