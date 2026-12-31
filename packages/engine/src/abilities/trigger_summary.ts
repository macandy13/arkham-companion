import type { SkillTestOutcome, TestedAction, TokenKind } from '../state';
import type { Ability, AbilityEffect, RelativeCard } from './types';

/**
 * When a triggered ability fires, as far as a chip can say it without words
 * (`TriggerSummary.when`): after its card (or its host) is investigated, fought or evaded with that
 * outcome, at the end of the round, or after an investigator enters it. The engine opens entering
 * only for the location itself (`windowsOpenedBy`), not yet for the cards attached to it (no card
 * in our scenarios says "after an investigator enters attached location", as Acrid Miasma does), so
 * only a location's own ability is summed up with it (`TriggerHolder`); a chip on an attachment
 * would promise what the app doesn't resolve.
 */
export type TriggerWhen =
  | { on: 'tested'; action: TestedAction; outcome: SkillTestOutcome }
  | { on: 'roundEnds' }
  | { on: 'entered' };

/**
 * Whose ability `triggerSummary` sums up, which decides the windows the engine opens for it: a
 * card attached to a location (its slip's chip, `HostChange`) or the location itself (its tile's
 * pill, `LocationView.triggers`), which alone hears its being entered so far.
 */
export type TriggerHolder = 'attachment' | 'location';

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
 * `ability` of a `holder` as a `TriggerSummary`, or nothing when part of it is more than a chip
 * can say: a revelation (resolved before the card lay anywhere), a window the holder doesn't hear, a
 * condition, a repetition, a limit, a window heard by other cards than the usual ones, wounds for anyone but the investigator
 * the window names or direct ones, or an effect outside `TriggerResult`. Such a card shows
 * only its name, and a tap opens its text, rather than a chip that tells half of it.
 */
export function triggerSummary(
  ability: Ability,
  holder: TriggerHolder,
): TriggerSummary | undefined {
  if (
    ability.condition ||
    ability.forEach ||
    ability.limit ||
    ability.window.of ||
    ability.window.filter
  ) {
    return undefined;
  }
  const when = triggerWhen(ability.window, holder);
  const then = when ? ability.effects.map((effect) => triggerResult(effect, when)) : [];
  if (!when || then.length === 0 || !then.every((result) => result !== undefined)) {
    return undefined;
  }
  return { reaction: ability.reaction === true, when, then };
}

function triggerWhen(window: Ability['window'], holder: TriggerHolder): TriggerWhen | undefined {
  switch (window.on) {
    case 'tested':
      // A chip names the action; a card's own test ("after you fail this test") has none.
      return window.action === undefined
        ? undefined
        : { on: 'tested', action: window.action, outcome: window.outcome };
    // One chip for both: which of the two comes first matters only between cards.
    case 'whenRoundEnds':
    case 'roundEnds':
      return { on: 'roundEnds' };
    case 'entered':
      return holder === 'location' ? { on: 'entered' } : undefined;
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
      return (when.on === 'tested' || when.on === 'entered') &&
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
