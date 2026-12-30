import {
  decisionId,
  optionId,
  type AddReminder,
  type Decision,
  type GameState,
  type InvestigatorId,
  type ResolveDecision,
} from '../../src/index';

/**
 * The players' answer `option` to the pending decision with ID `id`,
 * confirming `amount` for an option with a range (clues discovered, damage
 * dealt) when given.
 */
export function answer(id: string, option: string, amount?: number): ResolveDecision {
  return {
    type: 'ResolveDecision',
    decisionId: decisionId(id),
    optionId: optionId(option),
    ...(amount === undefined ? {} : { amounts: { amount } }),
  };
}

/**
 * The answer of `investigator` to the damage and horror `card` deals them (`woundsDecision`): all
 * of it, or the `amounts` they leave on themselves once their assets took their part.
 */
export function takeWounds(
  card: string,
  investigator: string,
  amounts?: { damage?: number; horror?: number },
): ResolveDecision {
  return {
    ...answer(`wounds:${card}:${investigator}`, 'take'),
    ...(amounts === undefined ? {} : { amounts }),
  };
}

/** The IDs of the open decisions, oldest first. */
export function pendingIds(state: GameState): string[] {
  return state.pending.map((decision) => decision.id);
}

/**
 * The players' answer to the question the drawn treachery `card` asks before its revelation
 * (`revelationDecision`): resolve it.
 */
export function resolveRevelation(card: string): ResolveDecision {
  return answer(`revelation:${card}`, 'resolve');
}

/** The players' answer to the drawn treachery `card`'s question: cancel its revelation. */
export function cancelRevelation(card: string): ResolveDecision {
  return answer(`revelation:${card}`, 'cancel');
}

/**
 * A card effect's "Remember that …" on the table, as `rememberThat(textKey)` leaves it: the fact
 * with the i18n key `textKey`, until the scenario ends.
 */
export function rememberFact(textKey: string): AddReminder {
  return { type: 'AddReminder', on: 'table', text: textKey, textIsKey: true, ends: 'scenario' };
}

/**
 * An attack on `investigator` that defeats them once the players answer `defeated`
 * (`attack_on_<investigator>`): pending beside another question (`withPendingDecisions`), it
 * eliminates them while that one is still open.
 */
export function defeatingAttackOn(investigator: InvestigatorId): Decision {
  return {
    id: decisionId(`attack_on_${investigator}`),
    kind: 'confirm',
    prompt: 'attack',
    decider: { kind: 'lead' },
    options: [
      {
        id: optionId('defeated'),
        label: 'defeated',
        commands: [{ type: 'DefeatInvestigator', investigatorId: investigator }],
      },
    ],
  };
}
