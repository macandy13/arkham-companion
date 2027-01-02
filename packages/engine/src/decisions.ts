import {
  assertNever,
  duplicates,
  numberedDuplicates,
  range,
  sum,
  withoutFirst,
} from '@arkham/util';
import type { EngineContext } from './cards';
import { isEnemyOnTable, locationOf } from './enemies';
import type {
  AssetWounds,
  Command,
  MarginTier,
  RequestDecision,
  ResolveDecision,
} from './commands';
import type { AbilityEffect } from './abilities/types';
import { withRandomCountTimes } from './abilities/resolve';
import { isPoolToken } from './chaos_bag';
import type {
  ChaosBagChanged,
  DecisionRequested,
  DecisionResolved,
  SkillTestResolved,
} from './events';
import { type DecisionId, type InstanceId, type InvestigatorId, optionId } from './ids';
import { isActiveInvestigator } from './investigators';
import { printableCardName, requireCard } from './lookup';
import { CommandRejected } from './rejection';
import { withSuggestion } from './skill_modifiers';
import { NAMED_AMOUNTS } from './state';
import type {
  AmountRange,
  AnswerableCommand,
  AnsweredAmount,
  ChaosToken,
  Decider,
  Decision,
  DecisionOption,
  GameState,
  NamedAmount,
  SkillTest,
  SkillTestOutcome,
} from './state';

/** The pending decision with `id`, if it is still open (`GameState.pending`). */
export function pendingDecision(state: GameState, id: DecisionId): Decision | undefined {
  return state.pending.find((pending) => pending.id === id);
}

/**
 * One past the highest number of the open decisions whose id is `<prefix>:<number>`: an id for a
 * further question of that kind that cannot repeat one still open (`requestDecision` drops a
 * repeated id).
 */
export function nextQuestionNumber(state: GameState, prefix: string): number {
  const open = state.pending.flatMap(({ id }) => {
    const [kind, number] = id.split(':');
    return kind === prefix ? [Number(number)] : [];
  });
  return Math.max(0, ...open) + 1;
}

/**
 * A `DecisionRequested` for `decision`, unless one with this id is already open.
 * For rule modules that re-check a condition after every change (agenda
 * threshold, engagement, hunter ties) and must not ask twice; the
 * `RequestDecision` command is stricter and rejects a duplicate, unless it says
 * that the open question covers it (`unlessOpen`).
 */
export function requestDecision(state: GameState, decision: Decision): DecisionRequested[] {
  if (state.pending.some((pending) => pending.id === decision.id)) return [];
  return [{ type: 'DecisionRequested', decision }];
}

/**
 * The labels of options that each pick one of `cardIds`, in that order: the
 * card's printed name, followed by the name of its location when another of
 * the cards has the same name ("Ghoul Minion (Cellar)"), and numbered when
 * that still leaves two alike (two Ghoul Minions in one cellar, two locations
 * named "Cellar"). Options are answered by readable name (`optionNamed`), so
 * two options with one name could not be answered at all. The number only
 * follows the order of `cardIds`: it tells the options apart, not the cards
 * on the map, which are alike anyway.
 */
export function cardOptionLabels(
  ctx: EngineContext,
  state: GameState,
  cardIds: readonly InstanceId[],
): string[] {
  const names = cardIds.map((cardId) => printableCardName(ctx, state, cardId));
  const shared = new Set(duplicates(names));
  const withLocations = cardIds.map((cardId, i) => {
    const name = names[i] ?? cardId;
    const card = requireCard(state.cards, cardId);
    if (!shared.has(name) || !isEnemyOnTable(card)) return name;
    return `${name} (${printableCardName(ctx, state, locationOf(state, card))})`;
  });
  return numberedDuplicates(withLocations);
}

/**
 * `RequestDecision`: raises a scenario- or card-defined decision. A card's
 * skill test (`skillTestDecision`) is built without the state, so its
 * suggestion is attached here, where the state is known.
 */
export function handleRequestDecision(
  ctx: EngineContext,
  state: GameState,
  command: RequestDecision,
): DecisionRequested[] {
  const { decision } = command;
  if (state.pending.some((pending) => pending.id === decision.id)) {
    if (command.unlessOpen) return [];
    throw new CommandRejected({ code: 'duplicateDecision', decisionId: decision.id });
  }
  const optionIds = new Set(decision.options.map((option) => option.id));
  if (decision.options.length === 0 || optionIds.size !== decision.options.length)
    throw new CommandRejected({ code: 'invalidDecisionOptions', decisionId: decision.id });
  return [{ type: 'DecisionRequested', decision: withSuggestion(ctx, state, decision) }];
}

/**
 * `ResolveDecision`: the decision is cleared, with the test's outcome
 * (`SkillTestResolved`) when it was a skill test, and the bless and curse
 * tokens it revealed back to their pool; the option's commands follow via
 * `answerCommands`.
 */
export function handleResolveDecision(
  state: GameState,
  command: ResolveDecision,
): (DecisionResolved | SkillTestResolved | ChaosBagChanged)[] {
  optionCommands(state, command);
  checkMargin(state, command);
  const resolved: DecisionResolved = {
    type: 'DecisionResolved',
    decisionId: command.decisionId,
    optionId: command.optionId,
  };
  const decision = pendingDecision(state, command.decisionId);
  return decision?.skillTest
    ? [
        resolved,
        skillTestResolved(state, decision, decision.skillTest, command),
        ...poolTokensReturned(state, command.revealed ?? []),
      ]
    : [resolved];
}

/**
 * The bless and curse tokens among `revealed` leaving the bag for their pool (The Innsmouth
 * Conspiracy, "Bless and Curse"), each one only while the bag still holds a copy, since the
 * players may list a token the bag no longer has.
 */
function poolTokensReturned(state: GameState, revealed: readonly ChaosToken[]): ChaosBagChanged[] {
  let bag = state.chaosBag;
  return revealed.filter(isPoolToken).flatMap((token) => {
    if (!bag.includes(token)) return [];
    bag = withoutFirst(bag, token);
    return [{ type: 'ChaosBagChanged', token, change: 'remove', lasts: 'scenario' }];
  });
}

/** The outcome the answer `optionId` gives a `skillTestResult` decision (`skillTestDecision`). */
function skillTestResolved(
  state: GameState,
  decision: Decision,
  skillTest: SkillTest,
  command: ResolveDecision,
): SkillTestResolved {
  const margin = answeredMargin(state, command);
  return {
    type: 'SkillTestResolved',
    decisionId: decision.id,
    ...(decision.decider.kind === 'investigator'
      ? { investigatorId: decision.decider.investigatorId }
      : {}),
    ...(decision.subject ? { subject: decision.subject } : {}),
    skillTest: command.skill === undefined ? skillTest : { ...skillTest, skill: command.skill },
    ...(skillTest.action === undefined ? {} : { action: skillTest.action }),
    outcome: answerOutcome(command),
    ...(margin === undefined ? {} : { margin }),
    ...revealedAs(command),
  };
}

/**
 * The tokens `SkillTestResolved.revealed` names: each as the token it resolves as
 * (`ResolveDecision.resolved`), since a token treated as another is revealed as that one for "after
 * you reveal a [skull]" too (Jim's Trumpet reacts to a skull Jim Culver's elder sign stands for).
 */
function revealedAs(command: ResolveDecision): { revealed?: readonly ChaosToken[] } {
  const revealed = command.resolved ?? command.revealed;
  return revealed === undefined ? {} : { revealed };
}

/**
 * Rejects a `margin` on an answer to anything but a skill test
 * (`marginNotApplicable`), and one that is not a whole number of 0 or more
 * (`invalidMargin`).
 */
function checkMargin(state: GameState, command: ResolveDecision): void {
  if (command.margin === undefined) return;
  const decision = pendingDecision(state, command.decisionId);
  if (!decision?.skillTest)
    throw new CommandRejected({ code: 'marginNotApplicable', decisionId: command.decisionId });
  if (!Number.isInteger(command.margin) || command.margin < 0)
    throw new CommandRejected({
      code: 'invalidMargin',
      decisionId: command.decisionId,
      margin: command.margin,
    });
}

/** The outcome an answer to a `skillTestResult` decision reports: anything but `pass` is a fail. */
export function answerOutcome(command: ResolveDecision): SkillTestOutcome {
  return command.optionId === PASS_OPTION ? 'pass' : 'fail';
}

/**
 * The commands the answer in `command` triggers, if it is a `ResolveDecision`.
 * Looked up in the state before the answer, because that is where the
 * decision is still pending.
 */
export function answerCommands(state: GameState, command: Command): readonly Command[] {
  if (command.type !== 'ResolveDecision') return [];
  const chosen = optionCommands(state, command);
  const margin = answeredMargin(state, command);
  return margin === undefined ? chosen : applyMargin(chosen, margin);
}

/**
 * `entries` with the answered test's `margin` applied to each (`withMargin`): an outcome's
 * commands, or a revealed chaos token's effects ("For each point you fail by, remove 1 breach from
 * the current act", `tokenEffectCommands`).
 */
export function applyMargin(entries: readonly Command[], margin: number): Command[] {
  return entries.flatMap((entry) => withMargin(entry, margin));
}

/**
 * Whether what an option does depends on how much its test passed or failed by: it holds a
 * `ForEachPoint` or `ByMargin`, so the answer says the margin (`DecisionView.asksMargin`).
 */
export function dependsOnMargin(option: DecisionOption): boolean {
  return readsMargin(option.commands);
}

/**
 * Whether `entries` (an option's commands, a token's effects) read the test's margin: one is a
 * `ForEachPoint` or `ByMargin`, which `applyMargin` fills in.
 */
export function readsMargin(entries: readonly (AnswerableCommand | AbilityEffect)[]): boolean {
  return entries.some(
    (entry) =>
      entry.type === 'ForEachPoint' ||
      entry.type === 'ByMargin' ||
      // A choice the outcome asks passes the margin on to its options (`withMargin`, Riptide).
      (entry.type === 'ResolveEffect' &&
        entry.effect.type === 'RequestDecision' &&
        entry.effect.decision.options.some((option) => readsMargin(option.commands))),
  );
}

/**
 * How much the answered test passed or failed by: the answer's `margin`, or, for an option that
 * depends on it (`dependsOnMargin`) but was answered without one, the least the outcome means
 * (a fail by 1, a pass by 0). None for any other answer.
 */
function answeredMargin(state: GameState, command: ResolveDecision): number | undefined {
  if (command.margin !== undefined) return command.margin;
  const option = pendingDecision(state, command.decisionId)?.options.find(
    (candidate) => candidate.id === command.optionId,
  );
  if (option === undefined || !dependsOnMargin(option)) return undefined;
  return answerOutcome(command) === 'fail' ? 1 : 0;
}

/**
 * An outcome entry with its margin applied: a `ForEachPoint` becomes its commands for each point,
 * a `ByMargin` the commands of the highest tier `margin` reaches (none when it reaches none), a
 * choice the outcome asks passes it on to its options, and any other command stays as it is. Rules Reference, "For each": an effect that can be worked out
 * at once is one effect, so "take 1 damage for each point" is one "take 3 damage" (`timesMargin`);
 * any other (a choice per point) resolves once for each point.
 */
function withMargin(entry: Command, margin: number): Command[] {
  switch (entry.type) {
    case 'ForEachPoint':
      // A fail by 0 (an auto-fail against difficulty 0) costs nothing, not an effect of 0.
      if (margin === 0) return [];
      return entry.commands.flatMap(
        (perPoint) =>
          timesMargin(perPoint, margin) ??
          range(margin).flatMap(() => withMargin(perPoint, margin)),
      );
    case 'ByMargin': {
      const reached = entry.tiers.filter((tier) => margin >= tier.atLeast);
      const tier = reached.reduce<MarginTier | undefined>(
        (best, candidate) =>
          best === undefined || candidate.atLeast > best.atLeast ? candidate : best,
        undefined,
      );
      return (tier?.commands ?? []).flatMap((inner) => withMargin(inner, margin));
    }
    case 'ResolveEffect': {
      if (entry.effect.type !== 'RequestDecision') return [entry];
      // "If you fail, choose and discard 1 asset you control. If you cannot, lose 1 resource for
      // each point you fail by" (Riptide): a choice the outcome asks keeps the margin for its options.
      const { decision } = entry.effect;
      type Option = (typeof decision.options)[number];
      // The options hold card effects, templated like `ResolveEffect`'s own; only amounts change.
      const options = decision.options.map((option) => ({
        ...option,
        commands: option.commands.flatMap((inner) =>
          withMargin(inner as Command, margin),
        ) as unknown as Option['commands'],
      }));
      return [{ ...entry, effect: { ...entry.effect, decision: { ...decision, options } } }];
    }
    default:
      return [entry];
  }
}

/**
 * `command` with its amount multiplied by `margin`, for an effect that is an amount (damage,
 * horror, clues, doom, breaches on random locations, cards discarded from a deck), also when deferred as a card's effect
 * (`ResolveEffect`); undefined for any other.
 */
function timesMargin(command: Command, margin: number): Command | undefined {
  if (command.type === 'ResolveEffect') {
    if (command.picks) {
      const effect = withRandomCountTimes(command.effect, margin);
      return effect && { ...command, effect };
    }
    const effect = timesMargin(command.effect as Command, margin);
    // A scaled effect keeps its templated references: only the number changed.
    return effect && { ...command, effect: effect as typeof command.effect };
  }
  switch (command.type) {
    case 'AdjustInvestigator':
      return { ...command, delta: command.delta * margin };
    case 'TakeDamageAndHorror':
      return { ...command, damage: command.damage * margin, horror: command.horror * margin };
    case 'MoveTokens':
      return typeof command.amount === 'number'
        ? { ...command, amount: command.amount * margin }
        : undefined;
    case 'PlaceDoomEvenly':
      return { ...command, amount: command.amount * margin };
    // "For each point, discard the top card of your deck" is one discard of N (RR "For Each"),
    // so the players get one task, not N.
    case 'DiscardFromDeck':
      return { ...command, amount: command.amount * margin };
    default:
      return undefined;
  }
}

/**
 * `ForEachPoint` and `ByMargin` on their own, outside a test's outcome: rejected
 * (`marginOutsideTest`), as only the answer to a test says a margin to apply them with.
 */
export function handleMarginEntry(): never {
  throw new CommandRejected({ code: 'marginOutsideTest' });
}

/**
 * The chosen option's commands, with the counts the answer confirms filled
 * in (`AnsweredAmount`).
 */
function optionCommands(state: GameState, command: ResolveDecision): Command[] {
  const option = chosenOption(state, command);
  for (const name of NAMED_AMOUNTS) {
    const amount = command.amounts?.[name];
    if (amount !== undefined) checkAmount(command, option.amounts?.[name], amount, name);
  }
  if (option.amountsAtMost !== undefined) checkTotal(command, option, option.amountsAtMost);
  if (command.spend !== undefined && !option.splitsClues)
    throw new CommandRejected({
      code: 'clueSplitNotAsked',
      decisionId: command.decisionId,
      optionId: option.id,
    });
  if (command.assets !== undefined) checkAssignedWounds(command, option, command.assets);
  return option.commands
    .map((cmd) => withAnsweredAmounts(cmd, option, command))
    .map((cmd) => withClueSplit(cmd, command.spend))
    .map((cmd) => withAssignedWounds(cmd, command.assets));
}

/**
 * Rejects wounds assigned to assets for an option that deals none to assign
 * (`woundsNotAssigned`), or more of a kind, with what stays on the investigator, than the option
 * deals (`amountsAboveTotal`): the players may prevent some, never add any. Each asset's own limit
 * is checked where they are placed (`assetWoundEvents`).
 */
function checkAssignedWounds(
  command: ResolveDecision,
  option: DecisionOption,
  assets: readonly AssetWounds[],
): void {
  if (!option.assignsWounds)
    throw new CommandRejected({
      code: 'woundsNotAssigned',
      decisionId: command.decisionId,
      optionId: option.id,
    });
  for (const kind of ['damage', 'horror'] as const) {
    // What the option deals: its range's top, or its default where the players may only lower it (an attack).
    const range = option.amounts?.[kind];
    const max = range?.max ?? range?.default ?? 0;
    const kept = command.amounts?.[kind] ?? option.amounts?.[kind]?.default ?? 0;
    const total = kept + sum(assets.map((wounds) => wounds[kind]));
    if (total > max)
      throw new CommandRejected({
        code: 'amountsAboveTotal',
        decisionId: command.decisionId,
        optionId: option.id,
        total,
        max,
      });
  }
}

/** `cmd` with the wounds the answer assigned to assets, when it deals them (`DecisionOption.assignsWounds`). */
function withAssignedWounds(cmd: Command, assets: ResolveDecision['assets']): Command {
  if (assets === undefined) return cmd;
  return cmd.type === 'DealEnemyAttack' || cmd.type === 'TakeDamageAndHorror'
    ? { ...cmd, assets: [...assets] }
    : cmd;
}

/** `cmd` with the answer's clue split when it spends clues as a group (`DecisionOption.splitsClues`). */
function withClueSplit(cmd: Command, spend: ResolveDecision['spend']): Command {
  return cmd.type === 'SpendCluesAsGroup' && spend !== undefined
    ? { ...cmd, spend: [...spend] }
    : cmd;
}

/**
 * `cmd` with each `AnsweredAmount` replaced by the answer's count of that
 * name, or the option's default for it: its own fields and those of the
 * skill test it asks for (`TestSkill.test`).
 */
function withAnsweredAmounts(
  cmd: AnswerableCommand,
  option: DecisionOption,
  command: ResolveDecision,
): Command {
  const fill = (fields: object): object =>
    Object.fromEntries(
      Object.entries(fields).map(([field, value]) => [
        field,
        isAnsweredAmount(value)
          ? answeredAmount(value.answer, option, command)
          : isTestField(field, value)
            ? fill(value)
            : value,
      ]),
    );
  // Only `AnsweredAmount` values were replaced, each by a number, so the result is the command without them.
  return fill(cmd) as Command;
}

/**
 * The option's commands as they will run, when no count waits for the answer
 * (an ability's choice); undefined when one holds an `AnsweredAmount`.
 */
export function plainOptionCommands(option: DecisionOption): Command[] | undefined {
  const holdsAnswer = (fields: object): boolean =>
    Object.entries(fields).some(
      ([field, value]) =>
        isAnsweredAmount(value) || (isTestField(field, value) && holdsAnswer(value)),
    );
  // Without an `AnsweredAmount` field, each command is a plain `Command`.
  return option.commands.some(holdsAnswer) ? undefined : (option.commands as Command[]);
}

/**
 * `TestSkill.test`, the one group of fields where a count may wait for the answer too
 * (`AnswerableField`). A test's outcomes are left alone: their counts are not this answer's.
 */
function isTestField(field: string, value: unknown): value is object {
  return field === 'test' && typeof value === 'object' && value !== null;
}

function isAnsweredAmount(value: unknown): value is AnsweredAmount {
  return typeof value === 'object' && value !== null && 'answer' in value;
}

/**
 * The count `name` the answer confirms, or the option's default for it. An option that names a count without a range for it cannot be answered
 * (`amountNotAdjustable`).
 */
function answeredAmount(
  name: AnsweredAmount['answer'],
  option: DecisionOption,
  command: ResolveDecision,
): number {
  const amount = command.amounts?.[name] ?? option.amounts?.[name]?.default;
  if (amount === undefined)
    throw new CommandRejected({
      code: 'amountNotAdjustable',
      decisionId: command.decisionId,
      optionId: option.id,
      ...namedIn(name),
    });
  return amount;
}

/** A rejection's `name` of a count: left out for an option's one count, which needs no name. */
function namedIn(name: NamedAmount): { name?: Exclude<NamedAmount, 'amount'> } {
  return name === 'amount' ? {} : { name };
}

/** Rejects the count `name` unless the option has a `range` for it that holds it. */
function checkAmount(
  command: ResolveDecision,
  range: AmountRange | undefined,
  amount: number,
  name: NamedAmount,
): void {
  const where = { decisionId: command.decisionId, optionId: command.optionId, ...namedIn(name) };
  if (!range) throw new CommandRejected({ code: 'amountNotAdjustable', ...where });
  if (!inRange(amount, range))
    throw new CommandRejected({
      code: 'amountOutOfRange',
      ...where,
      amount,
      min: range.min,
      ...(range.max === undefined ? {} : { max: range.max }),
    });
}

/** Rejects an answer whose named counts, each answered or at its default, add up past `max`. */
function checkTotal(command: ResolveDecision, option: DecisionOption, max: number): void {
  const total = sum(
    NAMED_AMOUNTS.map((name) => command.amounts?.[name] ?? option.amounts?.[name]?.default ?? 0),
  );
  if (total > max)
    throw new CommandRejected({
      code: 'amountsAboveTotal',
      decisionId: command.decisionId,
      optionId: option.id,
      total,
      max,
    });
}

function inRange(amount: number, range: AmountRange): boolean {
  return (
    Number.isInteger(amount) &&
    amount >= range.min &&
    (range.max === undefined || amount <= range.max)
  );
}

function chosenOption(state: GameState, command: ResolveDecision): DecisionOption {
  const decision = pendingDecision(state, command.decisionId);
  if (!decision)
    throw new CommandRejected({ code: 'unknownDecision', decisionId: command.decisionId });
  if (command.answeredBy !== undefined && !mayAnswer(state, decision.decider, command.answeredBy))
    throw new CommandRejected({
      code: 'notTheDecider',
      decisionId: decision.id,
      answeredBy: command.answeredBy,
      decider: decision.decider,
    });
  const option = decision.options.find((candidate) => candidate.id === command.optionId);
  if (!option)
    throw new CommandRejected({
      code: 'unknownOption',
      decisionId: command.decisionId,
      optionId: command.optionId,
    });
  return option;
}

/**
 * Whether `investigatorId` may answer for `decider`: the named investigator,
 * the current lead, or for the group any investigator still in the scenario.
 */
function mayAnswer(state: GameState, decider: Decider, investigatorId: InvestigatorId): boolean {
  switch (decider.kind) {
    case 'investigator':
      return decider.investigatorId === investigatorId;
    case 'lead':
      return state.meta.leadInvestigator === investigatorId;
    case 'group':
      return isActiveInvestigator(state, investigatorId);
  }
}

/** Whether two deciders are the same players: the same kind, and for one investigator the same one. */
export function sameDecider(one: Decider, other: Decider): boolean {
  switch (one.kind) {
    case 'investigator':
      return other.kind === 'investigator' && other.investigatorId === one.investigatorId;
    case 'lead':
    case 'group':
      return other.kind === one.kind;
    default:
      return assertNever(one);
  }
}

/** The answers of a `skillTestDecision`: the players passed or failed the test. */
export const PASS_OPTION = optionId('pass');
export const FAIL_OPTION = optionId('fail');

/** The yes/no options of a `confirm` decision: "yes" runs `onYes`, "no" does nothing. */
export function confirmOptions(onYes: Command[], target?: InstanceId): DecisionOption[] {
  return [
    { id: optionId('yes'), label: 'decision.yes', ...(target ? { target } : {}), commands: onYes },
    { id: optionId('no'), label: 'decision.no', commands: [] },
  ];
}

/** What follows each outcome of a skill test; a count may wait for the answer (`AnsweredAmount`). */
export interface SkillTestOutcomes {
  onPass: AnswerableCommand[];
  onFail: AnswerableCommand[];
}

/**
 * A `skillTestResult` decision: the players resolve `test` at the table and
 * answer with `pass` or `fail`, and how much by (`ResolveDecision.margin`);
 * the matching commands are the consequence. Used by the investigate, fight and evade actions, by
 * revelation tests and by card abilities (`TestSkill`).
 */
export function skillTestDecision(
  decision: Pick<Decision, 'id' | 'prompt' | 'subject'> & { decider: Decider; test: SkillTest },
  outcomes: SkillTestOutcomes,
): Decision {
  const { test, ...rest } = decision;
  return {
    ...rest,
    kind: 'skillTestResult',
    skillTest: test,
    options: [
      { id: PASS_OPTION, label: 'decision.pass', commands: outcomes.onPass },
      { id: FAIL_OPTION, label: 'decision.fail', commands: outcomes.onFail },
    ],
  };
}
