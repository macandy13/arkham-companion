import type { SkillTestOutcome, TestedAction, TokenKind } from '../state';
import type { Ability, AbilityEffect, RelativeCard } from './types';

/**
 * When a triggered ability of an attached card fires, as far as a chip can say it without words
 * (`TriggerSummary.when`): after its host is investigated, fought or evaded with that outcome, or
 * at the end of the round. Those are the windows an attachment hears (`windowsOpenedBy`); one
 * waiting for its host to be entered or for clues found there is the host's own, never its
 * attachment's, so a chip for it would promise what the game never does.
 */
export type TriggerWhen =
  { on: 'tested'; action: TestedAction; outcome: SkillTestOutcome } | { on: 'roundEnds' };

/**
 * One result of a triggered ability that a chip can show (`TriggerSummary.then`): the card
 * discards itself (Obscuring Fog), the investigator takes damage or horror, or tokens from the
 * pool are placed on the card itself (doom at the end of the round).
 */
export type TriggerResult =
  | { kind: 'discardSelf' }
  | { kind: 'wounds'; damage: number; horror: number }
  | { kind: 'tokensOnSelf'; token: TokenKind; count: number };

/**
 * A triggered ability boiled down for a chip on its card's slip (`HostChange` `trigger`): forced
 * or a reaction, when it fires and what it does. Obscuring Fog's "Forced – After attached location
 * is successfully investigated: Discard Obscuring Fog" is `{ reaction: false, when: { on:
 * 'tested', action: 'investigate', outcome: 'pass' }, then: [{ kind: 'discardSelf' }] }`.
 */
export interface TriggerSummary {
  reaction: boolean;
  when: TriggerWhen;
  then: readonly TriggerResult[];
}

/**
 * `ability` as a `TriggerSummary`, or nothing when part of it is more than a chip can say: a
 * revelation (resolved before the card lay anywhere), a window an attachment doesn't hear, a
 * condition, a repetition, a reaction's
 * limit, a window heard by other cards than the usual ones, wounds for anyone but the investigator
 * the window names or direct ones, or an effect outside `TriggerResult`. Such a card shows
 * only its name, and a tap opens its text, rather than a chip that tells half of it.
 */
export function triggerSummary(ability: Ability): TriggerSummary | undefined {
  if (
    ability.condition ||
    ability.forEach ||
    ability.reaction?.limit ||
    ability.window.of ||
    ability.window.filter
  ) {
    return undefined;
  }
  const when = triggerWhen(ability.window);
  const then = when ? ability.effects.map((effect) => triggerResult(effect, when)) : [];
  if (!when || then.length === 0 || !then.every((result) => result !== undefined)) {
    return undefined;
  }
  return { reaction: ability.reaction !== undefined, when, then };
}

function triggerWhen(window: Ability['window']): TriggerWhen | undefined {
  switch (window.on) {
    case 'tested':
      // A chip names the action; a card's own test ("after you fail this test") has none.
      return window.action === undefined
        ? undefined
        : { on: 'tested', action: window.action, outcome: window.outcome };
    case 'roundEnds':
      return { on: 'roundEnds' };
    default:
      return undefined;
  }
}

function triggerResult(effect: AbilityEffect, when: TriggerWhen): TriggerResult | undefined {
  switch (effect.type) {
    case 'MoveCard':
      return isSelf(effect.cardId) && effect.to.kind === 'encounterDiscard'
        ? { kind: 'discardSelf' }
        : undefined;
    // The chip has no room for who else takes them or that they are direct, and the round's end
    // names no investigator to take them.
    case 'TakeDamageAndHorror':
      return when.on === 'tested' &&
        effect.investigatorId.ref === 'windowInvestigator' &&
        !effect.direct
        ? { kind: 'wounds', damage: effect.damage, horror: effect.horror }
        : undefined;
    case 'MoveTokens':
      return effect.from === 'pool' &&
        typeof effect.to === 'object' &&
        'card' in effect.to &&
        isSelf(effect.to.card) &&
        typeof effect.amount === 'number'
        ? { kind: 'tokensOnSelf', token: effect.token, count: effect.amount }
        : undefined;
    default:
      return undefined;
  }
}

function isSelf(card: RelativeCard): boolean {
  return card.ref === 'self';
}
