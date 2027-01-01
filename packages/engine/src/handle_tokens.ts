import { isPositiveInteger } from '@arkham/util';
import { isLocationInPlay } from './board';
import { placeBreachEvents } from './breaches';
import { cardStats, resolveAmount, type EngineContext } from './cards';
import type { MoveTokens, PlaceDoomEvenly, StageDeck, TokenHolder } from './commands';
import { doomGatheredOn, isInPlay } from './doom';
import { defeatedByDamage } from './enemies';
import { woundEvents } from './elimination';
import type { DecisionRequested, Event } from './events';
import { cardOptionLabels, nextQuestionNumber, requestDecision } from './decisions';
import { decisionId, type InstanceId, type InvestigatorId, optionId } from './ids';
import { isActiveInvestigator, requireInvestigator } from './investigators';
import { cardsOfType, currentCardIds, matchesCard, requireCard } from './lookup';
import { replay } from './reducer';
import { CommandRejected, requirePositiveAmount } from './rejection';
import { isEnemyRestricted, isRestricted, isRestrictedFor } from './restrictions';
import type { CardInstance, GameState, Investigator, TokenKind } from './state';
import { heldTokens } from './tokens';
import { placementOnCard, type ReplacedPlacement } from './token_replacements';

/** A `TokenHolder` looked up in the state: the pool, a card or an investigator, or nothing. */
type ResolvedHolder =
  | { kind: 'pool' }
  | { kind: 'card'; card: CardInstance }
  | { kind: 'investigator'; investigator: Investigator }
  | { kind: 'absent' };

/**
 * `MoveTokens`: as many tokens as `from` holds, onto `to` (see the command). The amount must be a
 * positive whole number once resolved, since anything else is a mistake in the card data; a
 * holder that can take or give nothing makes the move do nothing, and so does an investigator who
 * cannot gain resources (`isRestrictedFor`, Xochimilco) for those of the pool.
 */
export function handleMoveTokens(ctx: EngineContext, state: GameState, cmd: MoveTokens): Event[] {
  if (cmd.from === 'pool' && (cmd.to === 'pool' || cmd.amount === 'all'))
    throw new CommandRejected({ code: 'invalidTokenMove' });
  for (const deck of STAGE_DECKS) {
    const current = currentCardIds(state, deck);
    const holder = CURRENT_HOLDER[deck];
    if ((cmd.to === holder || cmd.from === holder) && current.length > 1)
      return whichCurrent(ctx, state, cmd, deck, current);
  }
  const from = resolveHolder(state, cmd.from, cmd.token);
  // A flip ("flip 1 of the clues on it to its doom side") lands as another kind of token.
  const token = cmd.as ?? cmd.token;
  const to = resolveHolder(state, doomHolderWithoutAgenda(ctx, state, cmd.to, token), token);
  const wanted = wantedAmount(state, cmd, to);
  if (wanted !== 'all') {
    // Topping up a full holder, or counting a token nobody holds, moves nothing.
    const counted =
      typeof cmd.amount === 'object' && ('upTo' in cmd.amount || 'countOf' in cmd.amount);
    if (counted && !isPositiveInteger(wanted)) return [];
    requirePositiveAmount(wanted);
  }
  const held = heldBy(state, from, cmd.token);
  const moved = wanted === 'all' ? held : Math.min(wanted, held);
  if (moved === 0 || to.kind === 'absent' || (token === cmd.token && sameHolder(from, to)))
    return [];
  const replaced =
    to.kind === 'card' ? placementOnCard(ctx, state, to.card, token, moved) : unreplaced(moved);
  if (replaced.instead !== undefined) return [...replaced.instead, ...replaced.after];
  if (token === 'breach' && to.kind === 'card' && isLocationInPlay(state, to.card.id))
    return [
      ...changed(from, cmd.token, -moved),
      ...placeBreachEvents(ctx, state, to.card.id, moved),
    ];
  if (to.kind === 'card' && !canHold(ctx, state, to.card, token, from.kind === 'pool')) return [];
  if (
    to.kind === 'investigator' &&
    from.kind === 'pool' &&
    token === 'resource' &&
    isRestrictedFor(ctx, state, to.investigator.id, 'gain', 'resources')
  )
    return [];
  if (to.kind === 'investigator' && (token === 'damage' || token === 'horror')) {
    // Wounds on an investigator can defeat them, with the clean-up of any defeat.
    const wounds = { damage: 0, horror: 0, [token]: moved };
    return [
      ...changed(from, cmd.token, -moved),
      ...woundEvents(ctx, state, to.investigator, wounds, { moved: from.kind !== 'pool' }),
    ];
  }
  return [
    ...changed(from, cmd.token, -moved),
    ...changed(to, token, replaced.amount).map((event) =>
      cmd.additional ? { ...event, additional: true as const } : event,
    ),
    ...replaced.after,
    ...defeatOf(ctx, state, to, token, { moved: replaced.amount, by: cmd.by }),
  ];
}

/**
 * `PlaceDoomEvenly`: once the lead has picked who gets the doom left over (`more`), each matching
 * enemy's whole share as one `MoveTokens`.
 */
export function handlePlaceDoomEvenly(
  ctx: EngineContext,
  state: GameState,
  cmd: PlaceDoomEvenly,
): Event[] {
  const enemies = cardsOfType(ctx, state, 'enemy').filter(
    (card) => isInPlay(state, card) && matchesCard(ctx, state, card, cmd.match),
  );
  if (enemies.length === 0) return [];
  const { more = [] } = cmd;
  const leftOver = cmd.amount % enemies.length;
  if (more.length < leftOver) {
    const eligible = enemies.map(({ id }) => id).filter((id) => !more.includes(id));
    return whoGetsMoreDoom(ctx, state, cmd, eligible);
  }
  const each = Math.floor(cmd.amount / enemies.length);
  const events: Event[] = [];
  for (const { id } of enemies) {
    const amount = each + (more.includes(id) ? 1 : 0);
    if (amount === 0) continue;
    const to = { card: id };
    events.push(
      ...handleMoveTokens(ctx, replay(events, state), {
        type: 'MoveTokens',
        token: 'doom',
        from: 'pool',
        to,
        amount,
      }),
    );
  }
  return events;
}

/** Asks the lead which of the `eligible` enemies gets 1 of the doom left over (`PlaceDoomEvenly`). */
function whoGetsMoreDoom(
  ctx: EngineContext,
  state: GameState,
  cmd: PlaceDoomEvenly,
  eligible: readonly InstanceId[],
): DecisionRequested[] {
  const labels = cardOptionLabels(ctx, state, eligible);
  const { more = [] } = cmd;
  return requestDecision(state, {
    id: decisionId(`moreDoom:${cmd.source?.cardId ?? 'effect'}:${more.length + 1}`),
    kind: 'chooseCard',
    ...(cmd.source && { subject: cmd.source.cardId }),
    prompt: 'decision.chooseMoreDoom',
    decider: { kind: 'lead' },
    options: eligible.map((id, index) => ({
      id: optionId(id),
      label: labels[index] ?? id,
      target: id,
      commands: [{ ...cmd, more: [...more, id] }],
    })),
  });
}

/** A placement no forced ability changes. */
function unreplaced(amount: number): ReplacedPlacement {
  return { amount, after: [] };
}

/** The holder that names the current card of each deck ("the current agenda", "the current act"). */
const CURRENT_HOLDER = { agenda: 'currentAgenda', act: 'currentAct' } as const satisfies Record<
  StageDeck,
  TokenHolder
>;

const STAGE_DECKS: readonly StageDeck[] = ['agenda', 'act'];

/** The question that asks which card of several decks is "the current" one. */
const WHICH_CURRENT = { agenda: 'whichAgenda', act: 'whichAct' } as const satisfies Record<
  StageDeck,
  string
>;

/** The deck whose current card each such holder names. */
const DECK_OF_CURRENT = { currentAgenda: 'agenda', currentAct: 'act' } as const satisfies Record<
  (typeof CURRENT_HOLDER)[StageDeck],
  StageDeck
>;

/**
 * "The current agenda" or "the current act" while several decks of `deck` are in play: the players
 * decide which card (Black Stars Rise: "Whenever 1 or more doom is placed on 'the current agenda,'
 * the players may decide which of the two agendas to place this doom on"), each option the same
 * move with that card named. Numbered past the open questions of its kind, so a second placement
 * asks again.
 */
function whichCurrent(
  ctx: EngineContext,
  state: GameState,
  cmd: MoveTokens,
  deck: StageDeck,
  cards: readonly InstanceId[],
): DecisionRequested[] {
  const labels = cardOptionLabels(ctx, state, cards);
  const named = (holder: TokenHolder, id: InstanceId): TokenHolder =>
    holder === CURRENT_HOLDER[deck] ? { card: id } : holder;
  const kind = WHICH_CURRENT[deck];
  return requestDecision(state, {
    id: decisionId(`${kind}:${nextQuestionNumber(state, kind)}`),
    kind: 'chooseOption',
    prompt: `decision.${kind}`,
    decider: { kind: 'group' },
    options: cards.map((id, index) => ({
      id: optionId(`${deck}:${id}`),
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
  const instead = doomGatheredOn(ctx, state);
  return instead ? { card: instead.id } : holder;
}

function resolveHolder(state: GameState, holder: TokenHolder, token: TokenKind): ResolvedHolder {
  if (holder === 'pool') return { kind: 'pool' };
  if (holder === 'currentAgenda' || holder === 'currentAct' || 'card' in holder) {
    // Once the first deck has run out, "the current agenda" is the one left in another deck.
    const id =
      typeof holder === 'string' ? currentCardIds(state, DECK_OF_CURRENT[holder])[0] : holder.card;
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
    return resolveAmount(cmd.amount.upTo, playerCount) - heldBy(state, to, cmd.as ?? cmd.token);
  if (typeof cmd.amount === 'object' && 'countOf' in cmd.amount)
    return state.cards[cmd.amount.on]?.tokens[cmd.amount.countOf] ?? 0;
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
 * damaged (`isEnemyRestricted` `damaged`, A Gathering), none placed on one that is dealt none
 * (`dealtDamage`, Cloud Forest), damage moved off another card only on a card with health,
 * and horror only on one with sanity (FAQ v2.5, moving damage/horror), no doom on an enemy a
 * card keeps it off (`isEnemyRestricted`, Handcuffs), and no clue on a location a card keeps them
 * off (`isRestricted` `placeClues`, Where Doom Awaits' act 2). Tokens `placed` from the pool land wherever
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
    (isEnemyRestricted(ctx, state, card, 'damaged') ||
      (placed && isEnemyRestricted(ctx, state, card, 'dealtDamage')))
  )
    return false;
  if (token === 'damage' && !placed) return stats.health !== undefined;
  if (token === 'horror' && !placed) return stats.sanity !== undefined;
  if (token === 'doom' && stats.typeCode === 'enemy')
    return !isEnemyRestricted(ctx, state, card, 'placeDoom');
  if (token === 'clue' && stats.typeCode === 'location')
    return !isRestricted(ctx, state, card, 'placeClues');
  return true;
}

function defeatOf(
  ctx: EngineContext,
  state: GameState,
  to: ResolvedHolder,
  token: TokenKind,
  { moved, by }: { moved: number; by: InvestigatorId | undefined },
): Event[] {
  if (to.kind !== 'card' || token !== 'damage') return [];
  const stats = cardStats(ctx.cards, to.card.code);
  return stats.typeCode === 'enemy' ? defeatedByDamage(ctx, state, to.card, moved, by) : [];
}
