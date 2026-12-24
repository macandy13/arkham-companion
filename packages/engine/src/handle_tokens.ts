import { isPositiveInteger } from '@arkham/util';
import { isLocationInPlay } from './board';
import { handlePlaceBreachesAtRandom, placeBreachEvents } from './breaches';
import { cardStats, resolveAmount, type EngineContext } from './cards';
import type { MoveTokens, TokenHolder } from './commands';
import { isInPlay } from './doom';
import { defeatedByDamage } from './enemies';
import { woundEvents } from './elimination';
import type { DecisionRequested, Event } from './events';
import { cardOptionLabels, nextQuestionNumber, requestDecision } from './decisions';
import { decisionId, type InstanceId } from './ids';
import { isActiveInvestigator, requireInvestigator } from './investigators';
import { currentCardIds, requireCard } from './lookup';
import { CommandRejected, requirePositiveAmount } from './rejection';
import { isEnemyRestricted } from './restrictions';
import type { CardInstance, GameState, Investigator, TokenKind } from './state';
import { heldTokens } from './tokens';

/** A `TokenHolder` looked up in the state: the pool, a card or an investigator, or nothing. */
type ResolvedHolder =
  | { kind: 'pool' }
  | { kind: 'card'; card: CardInstance }
  | { kind: 'investigator'; investigator: Investigator }
  | { kind: 'absent' };

/**
 * `MoveTokens`: as many tokens as `from` holds, onto `to` (see the command). The amount must be a
 * positive whole number once resolved, since anything else is a mistake in the card data; a
 * holder that can take or give nothing makes the move do nothing.
 */
export function handleMoveTokens(ctx: EngineContext, state: GameState, cmd: MoveTokens): Event[] {
  if (cmd.from === 'pool' && (cmd.to === 'pool' || cmd.amount === 'all'))
    throw new CommandRejected({ code: 'invalidTokenMove' });
  const agendas = currentCardIds(state, 'agenda');
  if ((cmd.to === 'currentAgenda' || cmd.from === 'currentAgenda') && agendas.length > 1)
    return whichAgenda(ctx, state, cmd, agendas);
  const from = resolveHolder(state, cmd.from, cmd.token);
  const to = resolveHolder(
    state,
    doomHolderWithoutAgenda(ctx, state, cmd.to, cmd.token),
    cmd.token,
  );
  const wanted = wantedAmount(state, cmd, to);
  if (wanted !== 'all') {
    const upTo = typeof cmd.amount === 'object' && 'upTo' in cmd.amount;
    if (upTo && !isPositiveInteger(wanted)) return [];
    requirePositiveAmount(wanted);
  }
  const held = heldBy(state, from, cmd.token);
  const moved = wanted === 'all' ? held : Math.min(wanted, held);
  if (moved === 0 || to.kind === 'absent' || sameHolder(from, to)) return [];
  const doomInstead =
    to.kind === 'card' && cmd.token === 'doom'
      ? cardStats(ctx.cards, to.card.code).doomInstead
      : undefined;
  if (doomInstead !== undefined) return handlePlaceBreachesAtRandom(ctx, state, doomInstead);
  if (cmd.token === 'breach' && to.kind === 'card' && isLocationInPlay(state, to.card.id))
    return [
      ...changed(from, 'breach', -moved),
      ...placeBreachEvents(ctx, state, to.card.id, moved),
    ];
  if (to.kind === 'card' && !canHold(ctx, state, to.card, cmd.token, from.kind === 'pool'))
    return [];
  if (to.kind === 'investigator' && (cmd.token === 'damage' || cmd.token === 'horror')) {
    // Wounds on an investigator can defeat them, with the clean-up of any defeat.
    const wounds = { damage: 0, horror: 0, [cmd.token]: moved };
    return [
      ...changed(from, cmd.token, -moved),
      ...woundEvents(ctx, state, to.investigator, wounds),
    ];
  }
  return [
    ...changed(from, cmd.token, -moved),
    ...changed(to, cmd.token, moved),
    ...defeatOf(ctx, state, to, cmd.token, moved),
  ];
}

/**
 * "The current agenda" while several agenda decks are in play: the players decide which agenda
 * (Black Stars Rise: "Whenever 1 or more doom is placed on 'the current agenda,' the players may
 * decide which of the two agendas to place this doom on"), each option the same move with that
 * agenda named. Numbered past the open questions of its kind, so a second placement asks again.
 */
function whichAgenda(
  ctx: EngineContext,
  state: GameState,
  cmd: MoveTokens,
  agendas: readonly InstanceId[],
): DecisionRequested[] {
  const labels = cardOptionLabels(ctx, state, agendas);
  const named = (holder: TokenHolder, id: InstanceId): TokenHolder =>
    holder === 'currentAgenda' ? { card: id } : holder;
  return requestDecision(state, {
    id: decisionId(`whichAgenda:${nextQuestionNumber(state, 'whichAgenda')}`),
    kind: 'chooseOption',
    prompt: 'decision.whichAgenda',
    decider: { kind: 'group' },
    options: agendas.map((id, index) => ({
      id: `agenda:${id}`,
      label: labels[index] ?? id,
      target: id,
      commands: [{ ...cmd, from: named(cmd.from, id), to: named(cmd.to, id) }],
    })),
  });
}

/**
 * Where doom for "the current agenda" goes once the agenda deck has run out and the scenario goes
 * on: onto the card its last agenda names ("doom that would be placed on the current agenda is
 * instead placed on Azathoth", `CardStats.goesOnWithoutAgenda`). Every other holder, and doom
 * while an agenda is current, stays as it is.
 */
function doomHolderWithoutAgenda(
  ctx: EngineContext,
  state: GameState,
  holder: TokenHolder,
  token: TokenKind,
): TokenHolder {
  if (holder !== 'currentAgenda' || token !== 'doom') return holder;
  if (currentCardIds(state, 'agenda').length > 0) return holder;
  const cards = Object.values(state.cards);
  const doomOn = cards
    .filter((card) => card.zone.kind === 'outOfGame')
    .map((card) => cardStats(ctx.cards, card.code).goesOnWithoutAgenda?.doomOn)
    .find((code) => code !== undefined);
  const instead = cards.find((card) => card.code === doomOn && isInPlay(state, card));
  return instead ? { card: instead.id } : holder;
}

function resolveHolder(state: GameState, holder: TokenHolder, token: TokenKind): ResolvedHolder {
  if (holder === 'pool') return { kind: 'pool' };
  if (holder === 'currentAgenda' || 'card' in holder) {
    // Once the first agenda deck has run out, "the current agenda" is the one left in another deck.
    const id = holder === 'currentAgenda' ? currentCardIds(state, 'agenda')[0] : holder.card;
    if (id === undefined) return { kind: 'absent' };
    const card = requireCard(state.cards, id);
    return isInPlay(state, card) ? { kind: 'card', card } : { kind: 'absent' };
  }
  if ('locationOf' in holder) {
    const { id, locationId } = requireInvestigator(state, holder.locationOf);
    return !isActiveInvestigator(state, id) || locationId === undefined
      ? { kind: 'absent' }
      : resolveHolder(state, { card: locationId }, token);
  }
  const investigator = requireInvestigator(state, holder.investigator);
  return isActiveInvestigator(state, investigator.id)
    ? { kind: 'investigator', investigator }
    : { kind: 'absent' };
}

/** The count the command asks for, before it is capped at what `from` holds. */
function wantedAmount(state: GameState, cmd: MoveTokens, to: ResolvedHolder): number | 'all' {
  const { playerCount } = state.meta;
  if (cmd.amount === 'all') return 'all';
  if (typeof cmd.amount === 'object' && 'upTo' in cmd.amount)
    return resolveAmount(cmd.amount.upTo, playerCount) - heldBy(state, to, cmd.token);
  return resolveAmount(cmd.amount, playerCount);
}

function heldBy(state: GameState, holder: ResolvedHolder, token: TokenKind): number {
  switch (holder.kind) {
    case 'pool':
      return Number.POSITIVE_INFINITY;
    case 'card':
      return heldTokens(holder.card, token);
    case 'investigator':
      return heldTokens(holder.investigator, token);
    case 'absent':
      return 0;
  }
}

function sameHolder(a: ResolvedHolder, b: ResolvedHolder): boolean {
  if (a.kind === 'card' && b.kind === 'card') return a.card.id === b.card.id;
  return (
    a.kind === 'investigator' &&
    b.kind === 'investigator' &&
    a.investigator.id === b.investigator.id
  );
}

function changed(holder: ResolvedHolder, token: TokenKind, delta: number): Event[] {
  switch (holder.kind) {
    case 'card':
      return [{ type: 'TokensChanged', cardId: holder.card.id, token, delta }];
    case 'investigator':
      return [{ type: 'TokensChanged', investigatorId: holder.investigator.id, token, delta }];
    case 'pool':
    case 'absent':
      return [];
  }
}

/**
 * Whether `token`s may land on `card`: no damage, placed or moved, on an enemy a card keeps from being
 * damaged (`isEnemyRestricted` `damaged`, A Gathering), damage moved off another card only on a card with health,
 * and horror only on one with sanity (FAQ v2.5, moving damage/horror), and no doom on an enemy a
 * card keeps it off (`isEnemyRestricted`, Handcuffs). Tokens `placed` from the pool land wherever
 * the card text puts them, since that text is what lets them be there (Curtain Call's act places
 * horror on locations).
 */
function canHold(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  token: TokenKind,
  placed: boolean,
): boolean {
  const stats = cardStats(ctx.cards, card.code);
  // A fight that hits it or an effect that damages each enemy still resolves; it just deals none.
  // Moved damage is kept off too: "cannot be damaged" reads as no damage on it at all
  // (docs/rules/cards/restrictions.md).
  if (
    token === 'damage' &&
    stats.typeCode === 'enemy' &&
    isEnemyRestricted(ctx, state, card, 'damaged')
  )
    return false;
  if (token === 'damage' && !placed) return stats.health !== undefined;
  if (token === 'horror' && !placed) return stats.sanity !== undefined;
  if (token === 'doom' && stats.typeCode === 'enemy')
    return !isEnemyRestricted(ctx, state, card, 'placeDoom');
  return true;
}

function defeatOf(
  ctx: EngineContext,
  state: GameState,
  to: ResolvedHolder,
  token: TokenKind,
  moved: number,
): Event[] {
  if (to.kind !== 'card' || token !== 'damage') return [];
  const stats = cardStats(ctx.cards, to.card.code);
  return stats.typeCode === 'enemy' ? defeatedByDamage(ctx, state, to.card, moved) : [];
}
