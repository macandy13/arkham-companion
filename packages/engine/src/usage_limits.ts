import { assertNever } from '@arkham/util';
import type { InvestigatorId } from './ids';
import type { GameState, Phase } from './state';

/**
 * "(Limit once per turn.)", "(Limit once per round.)", "(Group limit once per game.)": how often an
 * ability may be used (Rules Reference, "Limits and Maximums"). A limit counts each investigator's
 * uses apart; a group limit counts everyone's together. One type for the limits of one card, so card
 * actions, triggered abilities (forced and reactions, `Ability.limit`) and the first actions of a
 * round that a cost modifier raises (`ActionCostModifier.limit`) count them alike (`withinLimit`).
 * "The first time … each round" is the same limit, `{ per: 'round' }`. A "Max" counts the uses of
 * every copy of the card together (`max`).
 */
export interface UsageLimit {
  readonly per: UsagePeriod;
  readonly group?: true;
  /**
   * "(Max once per round.)": the limit holds for all copies of the card by title, not for each
   * (Rules Reference, "Max"), so their uses count together (`abilityWithinLimit`). Deep Dark's
   * forced "At the end of the round: Discard 1 copy of Deep Dark from play" discards one copy
   * however many are in play. Copies are the instances of one card code, which is one title for
   * every card that has a Max. Only triggered abilities read it (`abilityWithinLimit`): a card
   * action or a cost modifier with one would count its own uses alone, and none has one.
   */
  readonly max?: true;
  /** "(Limit twice per round.)": the uses allowed in the period; once when absent. */
  readonly times?: number;
}

/** The periods a limit names; each ends where `samePeriod` says. */
export type UsagePeriod = 'turn' | 'round' | 'phase' | 'game';

/**
 * One use of a limited ability: who used it and when, which is all a limit asks. `investigatorId`
 * is absent for a forced ability whose window names no investigator ("When the round ends"); a
 * limit counts such uses together. `turnOf` is the investigator whose turn was in progress, absent
 * outside every turn (a free action in the mythos phase). Kept on the card instance that has the
 * ability (`CardInstance.actionUses`, `CardInstance.abilityUses`), so its uses reset when the
 * card leaves play and comes back, as it is a new instance then (Rules Reference, "Limits and
 * Maximums").
 */
export interface AbilityUse {
  investigatorId?: InvestigatorId;
  round: number;
  phase: Phase;
  turnOf?: InvestigatorId;
}

/** When `investigatorId` (or nobody) uses an ability now: the use a reducer records. */
export function currentUse(state: GameState, investigatorId?: InvestigatorId): AbilityUse {
  const turnOf = state.meta.turn?.investigatorId;
  return {
    ...(investigatorId === undefined ? {} : { investigatorId }),
    round: state.meta.round,
    phase: state.meta.phase,
    ...(turnOf === undefined ? {} : { turnOf }),
  };
}

/**
 * Whether `limit` lets `investigatorId` use the ability once more, given its earlier `uses`: fewer
 * than `times` of the uses that count (theirs, or everyone's for a group limit) fall in the
 * current period. No limit always allows.
 */
export function withinLimit(
  state: GameState,
  uses: readonly AbilityUse[],
  limit: UsageLimit | undefined,
  investigatorId: InvestigatorId | undefined,
): boolean {
  if (limit === undefined) return true;
  const now = currentUse(state, investigatorId);
  const counted = uses.filter(
    (use) =>
      (limit.group === true || use.investigatorId === investigatorId) &&
      samePeriod(limit.per, use, now),
  );
  return counted.length < (limit.times ?? 1);
}

/**
 * Whether two uses fall in the same `period`. A turn is one investigator's turn in a round (each
 * has one per round). Uses outside every turn share the phase they are in, as no turn is in
 * progress to tell them apart: an engine convention, as no ruling covers it.
 */
function samePeriod(period: UsagePeriod, use: AbilityUse, now: AbilityUse): boolean {
  switch (period) {
    case 'game':
      return true;
    case 'round':
      return use.round === now.round;
    case 'phase':
      return use.round === now.round && use.phase === now.phase;
    case 'turn':
      return use.round === now.round && use.phase === now.phase && use.turnOf === now.turnOf;
    default:
      return assertNever(period);
  }
}
