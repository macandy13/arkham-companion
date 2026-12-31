import { withRunningTotals } from '@arkham/util';
import { cardStats, type EngineContext } from './cards';
import { hasActiveAbilities } from './doom';
import type { InstanceId, InvestigatorId } from './ids';
import { findInvestigator, requireInvestigator } from './investigators';
import { skillChanges, testedSkillChanges } from './modifiers';
import { conditionHolds, countedTokenValue } from './abilities/conditions';
import { CommandRejected } from './rejection';
import { isSymbolToken, pickReferenceSide, type SymbolTokenEffect } from './scenario';
import type {
  CardChange,
  ChaosToken,
  Decision,
  GameState,
  Investigator,
  ModifierSource,
  ModifierStep,
  ModifierTarget,
  SkillName,
  SkillTest,
  SkillValues,
  SkillTestSuggestion,
  TestedAction,
} from './state';

/**
 * What a token value sees of a skill test: who takes it, which skill
 * against which difficulty, and where it happens. Derived from a
 * `skillTestResult` decision by `skillTestContext`.
 */
export interface SkillTestContext {
  investigatorId: InvestigatorId;
  skill: SkillName;
  /** The difficulty (shroud, enemy value, card number), modifiers of cards included (`SkillTest.difficulty`). */
  difficulty: number;
  /** The printed value and the cards in play that made `difficulty` (`SkillTest.modifiedFrom`). */
  modifiedFrom?: SkillTest['modifiedFrom'];
  /** The investigator's location when the test is taken; absent while they are on none. */
  locationId?: InstanceId;
  /** The basic action the test belongs to (`SkillTest.action`); absent for a card's test. */
  action?: TestedAction;
  /** What the test is about (`Decision.subject`): the location investigated, which In the Know puts elsewhere. */
  subject?: InstanceId;
  /** Tokens whose reveal passes the test by itself (`SkillTest.succeedsOn`). */
  succeedsOn?: SkillTest['succeedsOn'];
  /** Tokens whose reveal fails the test by itself (`SkillTest.failsOn`). */
  failsOn?: SkillTest['failsOn'];
}

/**
 * What the players enter while they resolve the test at the table, following
 * the skill test timing (Rules Reference, "Skill Test Timing"):
 *
 * - `modifier`: one whole number, positive or negative, for everything the
 *   engine does not track – committed icons, cards in play, lasting effects,
 *   "while investigating" rules. The players enter it before drawing the
 *   token: the player windows after ST.1 (test begins) and ST.2 (commit
 *   cards) are where cards are committed and fast effects add to the test.
 * - `tokens`: the chaos tokens revealed in ST.3 (several when an effect says
 *   "reveal another token").
 * - `addedSkill`: a second skill whose printed value a card adds to the
 *   tested one ("test [willpower] + [intellect]").
 *
 * There is no player window after ST.2, but abilities that trigger on the
 * reveal (ST.3/ST.4, e.g. "after you reveal a chaos token") or on the
 * result ("when you would fail", ST.6) can still raise or lower the value,
 * so the players may change `modifier` up or down until they answer pass or
 * fail; the suggestion is recomputed from whatever they entered last.
 * Modelling each card's effect instead is deliberately out of scope: the
 * players play their own cards (§1), and one number is enough for the
 * suggestion.
 */
export interface SkillTestInput {
  modifier?: number;
  tokens?: readonly ChaosToken[];
  addedSkill?: SkillName;
}

/** One change before its running total is known. */
type Change = Omit<ModifierStep, 'total'>;

/**
 * The modifiers of the tokens whose value is the same in every scenario.
 * Bless (+2), curse (-2), frost (-1) and blood (-1) also make the players
 * reveal another token, which they enter as one more token. Blood also seals
 * the first box on the investigator card; the players do that on the table.
 */
const FIXED_TOKEN_VALUES: Partial<Record<ChaosToken, number>> = {
  '+1': 1,
  '0': 0,
  '-1': -1,
  '-2': -2,
  '-3': -3,
  '-4': -4,
  '-5': -5,
  '-6': -6,
  '-7': -7,
  '-8': -8,
  bless: 2,
  curse: -2,
  frost: -1,
  blood: -1,
};

/** The tokens that make the tester reveal another token, whose modifier also applies. */
const REVEALS_ANOTHER: ReadonlySet<ChaosToken> = new Set(['bless', 'curse', 'frost', 'blood']);

/**
 * Whether revealing `token` makes the tester reveal another one (bless, curse, frost, blood), so
 * a test that has revealed it is not finished yet (unless it was a second frost: `revealsMore`).
 */
export function revealsAnotherToken(token: ChaosToken): boolean {
  return REVEALS_ANOTHER.has(token);
}

/**
 * What makes a test reveal more than one token beyond the bless, curse, frost and blood tokens
 * that say so themselves (`revealsAnotherToken`), read once for the whole draw (`revealRules`):
 * `revealing` are the symbol tokens the reference card makes the tester reveal another after
 * (`tokensRevealingAnother`), and `extra` is how many more tokens the test reveals and resolves
 * once a reveal is done, each starting a reveal of its own ("Reveal and resolve an additional
 * chaos token", Lakeside and Wooden Bridge). `firstRevealing` are the tokens of which only the
 * first one revealed in the test makes the tester reveal another (`TokenRule` `firstRevealsAnother`,
 * Mu); absent where no location says so.
 */
export interface RevealRules {
  readonly revealing: readonly ChaosToken[];
  readonly firstRevealing?: readonly ChaosToken[];
  readonly extra: number;
}

/** A test with nothing but the tokens' own "reveal another". */
export const NO_REVEAL_RULES: RevealRules = { revealing: [], extra: 0 };

/**
 * Whether a test that has `revealed` these tokens reveals one more: the last one says so, as a
 * bless, curse, frost or blood token, or as one of the symbol tokens that make the tester reveal
 * another in this test (`callsForAnother`); or it ended a reveal and the test reveals
 * `extra` more than one. Never after a second frost, which ends the reveals at once (Rules
 * Reference, "Frost Tokens").
 */
export function revealsMore(
  revealed: readonly ChaosToken[],
  rules: RevealRules = NO_REVEAL_RULES,
): boolean {
  if (revealed.length === 0 || hasSecondFrost(revealed)) return false;
  if (callsForAnother(revealed, revealed.length - 1, rules)) return true;
  const revealsDone = revealed.filter(
    (_, index) => !callsForAnother(revealed, index, rules),
  ).length;
  return revealsDone <= rules.extra;
}

/**
 * Whether the token at `index` of `revealed` makes the tester reveal another as it comes out: by
 * itself (`revealsAnotherToken`), by the reference card (`RevealRules.revealing`), or as the first
 * of the tokens the location names (`RevealRules.firstRevealing`).
 */
export function callsForAnother(
  revealed: readonly ChaosToken[],
  index: number,
  rules: RevealRules,
): boolean {
  const token = revealed[index];
  if (token === undefined) return false;
  const first = revealed.findIndex((each) => rules.firstRevealing?.includes(each));
  return revealsAnotherToken(token) || rules.revealing.includes(token) || index === first;
}

/** Whether `revealed` holds a second frost, which ends the reveals (`revealsMore`). */
export function hasSecondFrost(revealed: readonly ChaosToken[]): boolean {
  return revealed.filter((token) => token === 'frost').length >= 2;
}

/**
 * The modifier `token` gives any skill test of this game: its fixed value, or the scenario
 * reference card's printed number at the game's difficulty. `undefined` when the test or the
 * players decide it: a "-X" the scenario counts per test, the elder sign (the investigator's
 * ability), a symbol whose effect replaces its number, and auto-fail, which is no modifier. The
 * chaos bag lists it beside each token (`BoardView.tokenModifier`).
 */
export function tokenModifier(
  ctx: EngineContext,
  state: GameState,
  token: ChaosToken,
): number | undefined {
  const fixed = FIXED_TOKEN_VALUES[token];
  return fixed ?? symbolTokenEffect(ctx, state, token)?.modifier;
}

/**
 * The skill test behind a `skillTestResult` decision, as token values
 * see it; `undefined` for any other decision and for a test decided by the
 * lead or the group, since then nobody's skill is known.
 */
export function skillTestContext(
  state: GameState,
  decision: Decision,
): SkillTestContext | undefined {
  const test = decision.skillTest;
  if (decision.kind !== 'skillTestResult' || !test || decision.decider.kind !== 'investigator')
    return undefined;
  const { investigatorId } = decision.decider;
  const locationId = findInvestigator(state, investigatorId)?.locationId;
  return {
    investigatorId,
    skill: test.skill,
    difficulty: test.difficulty,
    ...(test.modifiedFrom ? { modifiedFrom: test.modifiedFrom } : {}),
    ...(locationId === undefined ? {} : { locationId }),
    ...(test.action === undefined ? {} : { action: test.action }),
    ...(test.succeedsOn === undefined ? {} : { succeedsOn: test.succeedsOn }),
    ...(test.failsOn === undefined ? {} : { failsOn: test.failsOn }),
    ...(decision.subject === undefined ? {} : { subject: decision.subject }),
  };
}

/**
 * `decision` with the suggestion it is raised with (`Decision.suggestion`):
 * the modified values before the players' modifier or any token. Unchanged where
 * `skillTestContext` has no test.
 */
export function withSuggestion(ctx: EngineContext, state: GameState, decision: Decision): Decision {
  const test = skillTestContext(state, decision);
  return test ? { ...decision, suggestion: skillTestSuggestion(ctx, state, test) } : decision;
}

/**
 * The modifier pipeline: the investigator's printed skill, its lasting
 * boost (`Investigator.skillBoosts`) and the cards in play that change it (`skillChanges`), changed by the players' modifier and
 * then by the revealed chaos tokens (fixed values, the
 * reference card side for the difficulty, printed or `counted` on the table), against the test's printed difficulty (Rules Reference,
 * "Skill Tests", ST.5). Neither value goes below 0 (Rules Reference,
 * "Modifiers": a modified quantity cannot be reduced below zero), and the
 * auto-fail token, or a second frost token, makes the skill value 0 (ST.6;
 * `failsAutomatically`), while a token the test succeeds on makes the difficulty 0 instead
 * (`succeedsAutomatically`). Rejects a modifier that is
 * not a whole number (`invalidModifierAmount`), so a broken input or token
 * value shows up instead of skewing the numbers.
 */
export function skillTestSuggestion(
  ctx: EngineContext,
  state: GameState,
  test: SkillTestContext,
  input: SkillTestInput = {},
): SkillTestSuggestion {
  const investigator = requireInvestigator(state, test.investigatorId);
  const tokens = input.tokens ?? [];
  const doubled = doublesNegativeTokens(ctx, state, test);
  const tokenChanges = tokens.map((token) => {
    const change = tokenChange(ctx, state, test, token);
    return {
      token,
      change:
        doubled && change && change.change < 0 ? { ...change, change: change.change * 2 } : change,
    };
  });
  const changes = [
    ...boostChanges(investigator, test.skill),
    ...cardSkillChanges(ctx, state, investigator, test.skill),
    ...testedChanges(ctx, state, test),
    ...addedSkillChanges(investigator.skills, input.addedSkill),
    ...(input.addedSkill ? boostChanges(investigator, input.addedSkill) : []),
    ...(input.addedSkill ? cardSkillChanges(ctx, state, investigator, input.addedSkill) : []),
    ...playerChanges(input.modifier ?? 0),
    ...difficultyChanges(test.modifiedFrom?.changes ?? []),
    ...tokenChanges.flatMap(({ change }) => change ?? []),
  ];
  for (const change of changes) assertWhole(change.change);
  const autoFail = failsAutomatically(ctx, state, test, tokens);
  const skill = targetTrace(
    'skill',
    investigator.skills[test.skill],
    changes,
    autoFail ? 'autoFail' : undefined,
  );
  const printed = test.modifiedFrom?.printed ?? test.difficulty;
  const difficulty = targetTrace(
    'difficulty',
    printed,
    changes,
    succeedsAutomatically(ctx, state, test, tokens) ? 'autoSuccess' : undefined,
  );
  const passes = !autoFail && skill.total >= difficulty.total;
  return {
    skill: skill.total,
    difficulty: difficulty.total,
    outcome: passes ? 'pass' : 'fail',
    margin: Math.abs(skill.total - difficulty.total),
    // A test that fails by itself needs no token's value: it fails whatever they are.
    unknownTokens: autoFail
      ? []
      : tokenChanges.filter(({ change }) => change === undefined).map(({ token }) => token),
    trace: [...skill.steps, ...difficulty.steps],
  };
}

/**
 * Whether the revealed `tokens` fail the test whatever the values: the auto-fail token, a
 * second frost token revealed in the same test (Rules Reference, "Frost Tokens"), one the
 * test fails on (`SkillTest.failsOn`), or one the reference card fails it on now (`failsTheTest`).
 */
function failsAutomatically(
  ctx: EngineContext,
  state: GameState,
  test: SkillTestContext,
  tokens: readonly ChaosToken[],
): boolean {
  return (
    tokens.includes('autoFail') ||
    hasSecondFrost(tokens) ||
    tokens.some((token) => test.failsOn?.includes(token) || failsTheTest(ctx, state, test, token))
  );
}

/**
 * Whether the reference card has `token` fail the test instead of changing the skill
 * (`SymbolTokenEffect.failsWhile`): its condition holds with the tester as "you" and their
 * location as "your location".
 */
function failsTheTest(
  ctx: EngineContext,
  state: GameState,
  { investigatorId, locationId }: SkillTestContext,
  token: ChaosToken,
): boolean {
  const condition = symbolTokenEffect(ctx, state, token)?.failsWhile;
  const view = { investigatorId, ...(locationId === undefined ? {} : { locationId }) };
  return condition !== undefined && conditionHolds(ctx, state, condition, view);
}

/** What the reference card side for the game's difficulty says of `token`; nothing for a token it doesn't define. */
function symbolTokenEffect(
  ctx: EngineContext,
  state: GameState,
  token: ChaosToken,
): SymbolTokenEffect | undefined {
  return isSymbolToken(token)
    ? ctx.scenario?.reference[pickReferenceSide(state.meta.difficulty)][token]
    : undefined;
}

/**
 * Whether the revealed `tokens` pass the test whatever the values: one it succeeds on
 * (`SkillTest.succeedsOn`), unless the test fails automatically too, which takes precedence (FAQ
 * on Father Mateo).
 */
export function succeedsAutomatically(
  ctx: EngineContext,
  state: GameState,
  test: SkillTestContext,
  tokens: readonly ChaosToken[],
): boolean {
  return (
    !failsAutomatically(ctx, state, test, tokens) &&
    tokens.some((token) => test.succeedsOn?.includes(token))
  );
}

/**
 * The steps of one target: its base value, its changes, and the rules that
 * cap the result (nothing below 0; `automatic` sets it to 0: the skill value after an auto-fail,
 * the difficulty after an automatic success), each as a step of its own so the trace explains the
 * final number.
 */
function targetTrace(
  target: ModifierTarget,
  base: number,
  changes: readonly Change[],
  automatic: 'autoFail' | 'autoSuccess' | undefined,
): { steps: ModifierStep[]; total: number } {
  const own = changes.filter((change) => change.target === target);
  const sum = own.reduce((total, change) => total + change.change, base);
  const floored = Math.max(sum, 0);
  const caps: Change[] = [
    ...(sum < 0 ? [{ target, source: { kind: 'minimumZero' } as const, change: -sum }] : []),
    ...(automatic !== undefined && floored > 0
      ? [{ target, source: { kind: automatic }, change: -floored }]
      : []),
  ];
  const baseStep: Change = {
    target,
    source: { kind: target === 'skill' ? 'baseSkill' : 'baseDifficulty' },
    change: base,
  };
  return {
    steps: withRunningTotals([baseStep, ...own, ...caps], (step) => step.change),
    total: automatic === undefined ? floored : 0,
  };
}

/** The lasting boost of the tested `skill` (`Investigator.skillBoosts`) as a step, unless it has none. */
function boostChanges(investigator: Investigator, skill: SkillName): Change[] {
  const boost = investigator.skillBoosts?.[skill] ?? 0;
  return boost === 0
    ? []
    : [{ target: 'skill', source: { kind: 'skillBoost', skill }, change: boost }];
}

/** One step per card in play that changes `skill` ("You get -1 [willpower]", `skillChanges`). */
function cardSkillChanges(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  skill: SkillName,
): Change[] {
  return skillChanges(ctx, state, investigator.id, skill).map(cardChangeOfSkill);
}

/**
 * One step per card in play that changes the skill value of the test (`testedSkillChanges`): any
 * test, or an investigation of a matching location.
 */
function testedChanges(
  ctx: EngineContext,
  state: GameState,
  { action, subject, investigatorId }: SkillTestContext,
): Change[] {
  const investigated =
    action === 'investigate' && subject !== undefined ? state.cards[subject] : undefined;
  return testedSkillChanges(ctx, state, investigatorId, investigated).map(cardChangeOfSkill);
}

function cardChangeOfSkill({ cardId, by }: CardChange): Change {
  return { target: 'skill', source: { kind: 'card', cardId }, change: by };
}

function addedSkillChanges(skills: SkillValues, added: SkillName | undefined): Change[] {
  if (added === undefined) return [];
  return [{ target: 'skill', source: { kind: 'addedSkill', skill: added }, change: skills[added] }];
}

/** One step per card in play that changes the difficulty, so the trace can name it. */
function difficultyChanges(modifiers: readonly CardChange[]): Change[] {
  return modifiers.map(({ cardId, by }) => ({
    target: 'difficulty',
    source: { kind: 'card', cardId },
    change: by,
  }));
}

function playerChanges(modifier: number): Change[] {
  if (modifier === 0) return [];
  return [{ target: 'skill', source: { kind: 'playerModifier' }, change: modifier }];
}

/**
 * The skill change of one revealed token, or `undefined` when the engine
 * cannot tell it (the elder sign, a symbol without a number), for
 * auto-fail, which is not a modifier, and for a symbol that fails the test instead (`failsTheTest`).
 */
function tokenChange(
  ctx: EngineContext,
  state: GameState,
  test: SkillTestContext,
  token: ChaosToken,
): Change | undefined {
  const fixed = FIXED_TOKEN_VALUES[token];
  if (fixed !== undefined)
    return { target: 'skill', source: { kind: 'chaosToken', token }, change: fixed };
  if (!isSymbolToken(token) || failsTheTest(ctx, state, test, token)) return undefined;
  const effect = symbolTokenEffect(ctx, state, token);
  const amount =
    effect?.modifier ??
    (effect?.counted && countedTokenValue(ctx, state, test, effect.counted)) ??
    (effect?.revealsAnother && 0);
  if (amount === undefined) return undefined;
  const source: ModifierSource = {
    kind: 'chaosToken',
    token,
    ...(effect ? { effectKey: effect.effectKey } : {}),
  };
  return { target: 'skill', source, change: amount };
}

/**
 * Whether the test's subject counts each revealed token's negative modifier twice during the
 * test's basic action (`TokenRule` `doubleNegative`: evading Hunting Nightgaunt), while
 * it is in play with its text.
 */
function doublesNegativeTokens(
  ctx: EngineContext,
  state: GameState,
  test: SkillTestContext,
): boolean {
  if (test.action === undefined || test.subject === undefined) return false;
  const subject = state.cards[test.subject];
  const rule = subject && cardStats(ctx.cards, subject.code).tokenRule;
  return (
    subject !== undefined &&
    hasActiveAbilities(ctx, state, subject) &&
    rule?.effect.kind === 'doubleNegative' &&
    (rule.during === undefined || rule.during === test.action)
  );
}

function assertWhole(amount: number): void {
  if (!Number.isInteger(amount))
    throw new CommandRejected({ code: 'invalidModifierAmount', amount });
}
