import { sum } from '@arkham/util';

import type { EngineContext } from './cards';
import type { ClueSpend } from './commands';
import type { CluesDiscovered, DefeatCause, TokensChanged } from './events';
import type { InstanceId, InvestigatorId } from './ids';
import { CommandRejected, requirePositiveAmount } from './rejection';
import { isRestrictedFor } from './restrictions';
import { heldTokens } from './tokens';
import type { GameState, Investigator, SkillName, SkillValues, TokenKind } from './state';

/** Health the investigator has left; 0 or less means they are defeated. */
export function remainingHealth(investigator: Investigator): number {
  return investigator.health - heldTokens(investigator, 'damage');
}

/** Sanity the investigator has left; 0 or less means they are defeated. */
export function remainingSanity(investigator: Investigator): number {
  return investigator.sanity - heldTokens(investigator, 'horror');
}

/**
 * What defeats the investigator right now, or `undefined` while they still
 * have health and sanity; `damageAndHorror` when both ran out, which only
 * damage and horror placed at once can do (`woundEvents`).
 */
export function defeatCause(
  investigator: Investigator,
): Exclude<DefeatCause, 'cardEffect'> | undefined {
  const outOfHealth = remainingHealth(investigator) <= 0;
  const outOfSanity = remainingSanity(investigator) <= 0;
  if (outOfHealth && outOfSanity) return 'damageAndHorror';
  if (outOfHealth) return 'damage';
  if (outOfSanity) return 'horror';
  return undefined;
}

/**
 * `investigator`'s skill values with their lasting boosts (`Investigator.skillBoosts`) added to
 * the printed ones: what Prey compares and what the investigator card shows. A skill test shows
 * the boost as a step of its own instead (`skillTestSuggestion`).
 */
export function boostedSkills(
  investigator: Pick<Investigator, 'skills' | 'skillBoosts'>,
): SkillValues {
  const { skills, skillBoosts } = investigator;
  const boosted = (skill: SkillName) => skills[skill] + (skillBoosts?.[skill] ?? 0);
  return {
    willpower: boosted('willpower'),
    intellect: boosted('intellect'),
    combat: boosted('combat'),
    agility: boosted('agility'),
  };
}

/**
 * The active investigators in player order: by seat, starting with the lead
 * investigator (Rules Reference, "Player Order").
 */
export function playerOrder(state: GameState): Investigator[] {
  const seated = [...state.investigators].sort((a, b) => a.seat - b.seat);
  const lead = Math.max(
    0,
    seated.findIndex((inv) => inv.id === state.meta.leadInvestigator),
  );
  return [...seated.slice(lead), ...seated.slice(0, lead)].filter((inv) => inv.status === 'active');
}

/** `amount` clues go from `locationId` to the investigator, as `DiscoverClues` does. */
export function discoverCluesEvents(
  investigatorId: InvestigatorId,
  locationId: InstanceId,
  amount: number,
): [TokensChanged, TokensChanged, CluesDiscovered] {
  return [
    { type: 'TokensChanged', cardId: locationId, token: 'clue', delta: -amount },
    { type: 'TokensChanged', investigatorId, token: 'clue', delta: amount },
    { type: 'CluesDiscovered', investigatorId, locationId, amount },
  ];
}

/** The reverse of `discoverCluesEvents`: `amount` of the investigator's clues go onto `locationId`. */
export function cluesToLocationEvents(
  investigatorId: InvestigatorId,
  locationId: InstanceId,
  amount: number,
): [TokensChanged, TokensChanged] {
  return [
    { type: 'TokensChanged', investigatorId, token: 'clue', delta: -amount },
    { type: 'TokensChanged', cardId: locationId, token: 'clue', delta: amount },
  ];
}

/** The investigator with `id`, in any status; `undefined` for an unknown ID. */
export function findInvestigator(state: GameState, id: InvestigatorId): Investigator | undefined {
  return state.investigators.find((inv) => inv.id === id);
}

/** The investigators still in the scenario (not defeated or resigned), in seat order. */
export function activeInvestigators(state: GameState): Investigator[] {
  return state.investigators.filter((inv) => inv.status === 'active');
}

/**
 * The clues the active investigators hold between them, which they may spend as a group (a
 * `groupClues` cost, the act's `advanceBySpendingClues`). The clues of an investigator a card
 * forbids to spend clues (`isRestrictedFor`, The Masked Hunter) don't count.
 */
export function cluesHeldByGroup(ctx: EngineContext, state: GameState): number {
  return sum(clueSpenders(ctx, state).map((inv) => heldTokens(inv, 'clue')));
}

/** The clues the investigators at `locationId` who may spend clues hold between them (`clueSpendersAt`). */
export function cluesHeldAt(ctx: EngineContext, state: GameState, locationId: InstanceId): number {
  return sum(clueSpendersAt(ctx, state, locationId).map((inv) => heldTokens(inv, 'clue')));
}

/**
 * The investigators who may spend clues as a group at `locationId` ("investigators in the
 * Hallway", The Barrier): the `clueSpenders` there, or all of them without a location.
 */
export function clueSpendersAt(
  ctx: EngineContext,
  state: GameState,
  locationId: InstanceId | undefined,
): Investigator[] {
  return clueSpenders(ctx, state).filter(
    (inv) => locationId === undefined || inv.locationId === locationId,
  );
}

/** The active investigators no card forbids to spend clues, in seat order. */
export function clueSpenders(ctx: EngineContext, state: GameState): Investigator[] {
  return activeInvestigators(state).filter((inv) => maySpendClues(ctx, state, inv.id));
}

/** Whether no card forbids investigator `id` to spend clues (`clueSpenders`). */
export function maySpendClues(ctx: EngineContext, state: GameState, id: InvestigatorId): boolean {
  return !isRestrictedFor(ctx, state, id, 'spend', 'clues');
}

/** Whether `id` names an investigator still in the scenario (not defeated or resigned). */
export function isActiveInvestigator(state: GameState, id: InvestigatorId): boolean {
  return findInvestigator(state, id)?.status === 'active';
}

/** The investigator with `id`, in any status; rejects an unknown ID (`unknownInvestigator`). */
export function requireInvestigator(state: GameState, id: InvestigatorId): Investigator {
  const investigator = findInvestigator(state, id);
  if (!investigator) throw new CommandRejected({ code: 'unknownInvestigator', investigatorId: id });
  return investigator;
}

/** The investigator, rejecting unknown IDs and those who are no longer in the scenario. */
export function activeInvestigator(state: GameState, id: InvestigatorId): Investigator {
  const investigator = requireInvestigator(state, id);
  if (investigator.status !== 'active')
    throw new CommandRejected({ code: 'investigatorNotActive', investigatorId: id });
  return investigator;
}

/**
 * One `TokensChanged` per payment of clues the investigators spend "as a group" (advancing
 * the act, Uncovering the Conspiracy's action): the payers choose who pays how many. Rejects a
 * payment that is not a whole number above 0, a payer listed twice, without that many clues or
 * forbidden to spend clues (`restrictedFor`), and payments that do not add up to `required`.
 */
export function groupCluePayments(
  ctx: EngineContext,
  state: GameState,
  spend: readonly ClueSpend[],
  required: number,
): TokensChanged[] {
  const payers = new Set<InvestigatorId>();
  const payments = spend.map((payment): TokensChanged => {
    requirePositiveAmount(payment.amount);
    const investigator = activeInvestigator(state, payment.investigatorId);
    if (payers.has(investigator.id))
      throw new CommandRejected({
        code: 'duplicateInvestigator',
        investigatorId: investigator.id,
      });
    payers.add(investigator.id);
    if (isRestrictedFor(ctx, state, investigator.id, 'spend', 'clues'))
      throw new CommandRejected({
        code: 'restrictedFor',
        cannot: 'spend',
        what: 'clues',
        investigatorId: investigator.id,
      });
    return paidTokens(investigator, 'clue', payment.amount);
  });
  const spent = sum(spend.map((payment) => payment.amount));
  if (spent !== required) throw new CommandRejected({ code: 'wrongClueTotal', required, spent });
  return payments;
}

/**
 * A group payment of `required` clues when the players name no payers: `first` pays all they
 * can, then the other active investigators in seat order (or only those `among`, `clueSpendersAt`),
 * leaving out those a card forbids to spend clues. The players change it by naming the payers
 * (`UseCardAction.spend`), as the app's clue payment dialog does whenever they have a choice of
 * who pays; this split is where that dialog starts (`BoardView.cluePayers`).
 */
export function defaultCluePayments(
  ctx: EngineContext,
  state: GameState,
  first: InvestigatorId | undefined,
  required: number,
  among: readonly Investigator[] = clueSpenders(ctx, state),
): ClueSpend[] {
  const payers = [...among].sort((a, b) => Number(b.id === first) - Number(a.id === first));
  let left = required;
  return payers.flatMap((investigator) => {
    const amount = Math.min(left, heldTokens(investigator, 'clue'));
    left -= amount;
    return amount > 0 ? [{ investigatorId: investigator.id, amount }] : [];
  });
}

/**
 * The events that pay a group clue cost of `required` by the investigators at `locationId` (every
 * investigator who may spend clues without one, `clueSpendersAt`): each what `spend` lists, or
 * `first` all they can and then the others in seat order. Rejects a payer elsewhere
 * (`investigatorNotAtLocation`), so "only investigators in the Guest Hall may spend" holds whoever
 * sends the split.
 */
export function cluePaymentsAt(
  ctx: EngineContext,
  state: GameState,
  spend: readonly ClueSpend[] | undefined,
  required: number,
  locationId: InstanceId | undefined,
  first: InvestigatorId | undefined,
): TokensChanged[] {
  const payers = clueSpendersAt(ctx, state, locationId);
  const split = spend ?? defaultCluePayments(ctx, state, first, required, payers);
  if (locationId !== undefined) {
    const elsewhere = split.find(
      ({ investigatorId }) => !payers.some((inv) => inv.id === investigatorId),
    );
    if (elsewhere !== undefined)
      throw new CommandRejected({
        code: 'investigatorNotAtLocation',
        investigatorId: elsewhere.investigatorId,
        locationId,
      });
  }
  return groupCluePayments(ctx, state, split, required);
}

/** The investigator's `token`s change by `delta` (`TokensChanged`). */
export function investigatorTokensChanged(
  investigatorId: InvestigatorId,
  token: TokenKind,
  delta: number,
): TokensChanged {
  return { type: 'TokensChanged', investigatorId, token, delta };
}

/**
 * The investigator pays `amount` of their `token`s: a cost in resources or clues. Rejected when
 * they hold fewer (`tooFewTokens`), since a cost is paid in full or not at all.
 */
export function paidTokens(
  investigator: Investigator,
  token: TokenKind,
  amount: number,
): TokensChanged {
  const held = heldTokens(investigator, token);
  if (held < amount)
    throw new CommandRejected({
      code: 'tooFewTokens',
      investigatorId: investigator.id,
      token,
      held,
      delta: -amount,
    });
  return investigatorTokensChanged(investigator.id, token, -amount);
}
