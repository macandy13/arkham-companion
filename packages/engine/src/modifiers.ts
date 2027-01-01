import { assertNever, sum } from '@arkham/util';
import type { BasicAction } from './action_costs';
import {
  cardStats,
  resolveAmount,
  resolveValue,
  type EngineContext,
  type TokenAmount,
} from './cards';
import { cardsInPlay, hasActiveAbilities } from './doom';
import type { DecisionId, InvestigatorId } from './ids';
import type { UsageLimit, UsagePeriod } from './usage_limits';
import { lastingChanges, setValueOf } from './lasting_modifiers';
import {
  binds,
  isInvestigatorScope,
  namesCard,
  type CardScope,
  type InvestigatorScope,
} from './scopes';
import type { AbilityCondition, InvestigatorMeasure, Quantity } from './abilities/types';
import { constantConditionHolds, quantityFrom } from './abilities/conditions';
import { boostedSkills, remainingHealth, remainingSanity } from './investigators';
import { heldTokens } from './tokens';
import { locationOfCard, matchesCard, type CardFilter } from './lookup';
import type {
  CardChange,
  CardInstance,
  GameState,
  Investigator,
  SkillName,
  SkillValues,
  TokenKind,
} from './state';

/** The printed values of a location a modifier may change. */
export type LocationValue = 'shroud';

/**
 * The printed values of an enemy a modifier may change: its skill values, its health (Mask of
 * Umôrdhoth's "+X health"; `enemyHealth`) and the damage and horror of its attacks (Unnatural
 * Strength's "+1 damage"; `enemyAttackValues`).
 */
export type EnemyValue = 'fight' | 'evade' | 'health' | 'damage' | 'horror';

/** The printed value of an agenda a modifier may change: its doom threshold (`agendaThreshold`). */
export type AgendaValue = 'doomThreshold';

/** The printed card values a modifier may change; `effectiveValue` reads them. */
export type CardValue = LocationValue | EnemyValue | AgendaValue;

/**
 * The points a card is worth in the victory display, which only an effect that lasts changes
 * (Grand Chamber "loses Vengeance 1 and gains Victory 1"): no card's constant ability does, and
 * those may count the vengeance points themselves. `cardPoints` reads them.
 */
export type PointsValue = 'victory' | 'vengeance';

/**
 * The printed limits of an investigator a modifier may change: Dreams of R'lyeh's "You get -1
 * sanity" is `{ value: 'sanity', of: 'threatArea', by: -1 }`. Defeat counts damage and horror
 * against the changed ones (`withModifiedLimits`).
 */
export type InvestigatorLimit = 'health' | 'sanity';

/**
 * Other investigator values a modifier may change: the hand size the upkeep phase checks
 * ("Your maximum hand size is reduced by 2" is `{ value: 'handSize', of: 'threatArea', by: -2 }`),
 * and the cost of each card they play ("While you are at Sacred Woods, increase the cost of each
 * card you play by 2" is `{ value: 'cardCost', of: 'investigatorsHere', by: 2 }`).
 * The players hold their hands, so the engine only shows them (`handSize`, `cardCostChange`).
 */
export type InvestigatorValue = 'handSize' | 'cardCost';

/**
 * The hand size an investigator discards down to in the upkeep phase, unless a card changes it
 * (Rules Reference, "Upkeep Phase", 4.5: "discards down to 8 cards").
 */
export const PRINTED_HAND_SIZE = 8;

/**
 * The damage an investigator's successful attack deals: Lita Chantler's "When an investigator at
 * your location successfully attacks a [[Monster]] enemy: That investigator deals +1 damage" is
 * `{ value: 'attackDamage', of: 'investigatorsHere', against: { trait: Monster }, by: 1 }`.
 * `attackDamageBonus` adds it to the damage a fight offers on a pass, which the players can still
 * lower, so a reaction they decline costs them one tap.
 */
export interface AttackDamageModifier {
  value: 'attackDamage';
  of: InvestigatorScope;
  /** Only attacks against an enemy that matches; every attack when absent. */
  against?: CardFilter;
  by: ModifierAmount;
}

/**
 * Changes the skill value an investigator tests with, whichever skill the test is of: Cursed
 * Luck's "You get -1 skill value during skill tests" is `{ value: 'testedSkill', of:
 * 'threatArea', by: -1 }`. With `investigating`, only while they investigate a matching location:
 * Alejandro Vela's "You get +1 skill value while investigating an [[Ancient]] location" is `{
 * value: 'testedSkill', of: 'controller', investigating: { trait: trait('Ancient') }, by: 1 }`.
 * Only a test's suggestion reads it (`testedSkillChanges`); the investigator's skills on the table
 * stay as they are, so Prey and other comparisons outside a test don't see it.
 */
export interface TestedSkillModifier {
  value: 'testedSkill';
  of: InvestigatorScope;
  /** The investigated location matches this; any test when absent. */
  investigating?: CardFilter;
  by: ModifierAmount;
}

/**
 * Raises the cost of basic actions: Frozen in Fear's "The first move, fight, or evade action you
 * perform each round costs 1 additional action" is `{ value: 'actionCost', of: 'threatArea',
 * actions: ['move', 'fight', 'evade'], limit: { per: 'round' }, by: 1 }`; `actionCost` reads it. A
 * card that raises the actions aimed at a location instead is a `LocationActionCostModifier`.
 */
export interface ActionCostModifier {
  value: 'actionCost';
  of: InvestigatorScope;
  actions: readonly BasicAction[];
  /**
   * Only the first of `actions` the investigator performs each round (or `times` of them, or each
   * turn or phase) costs more: the same `UsageLimit` as an ability's, counted over the actions they
   * paid for (`GameMeta.actionsTaken`), after which the rest cost the usual one. Those are kept
   * for the round only, so a limit can't span more than a round.
   */
  limit?: UsageLimit & { per: Exclude<UsagePeriod, 'game'> };
  /**
   * Only a move from one location this filter matches to another it matches (Devil Reef's agendas:
   * "As an additional cost for you to move from one [[Ocean]] location to another … you must spend
   * 2 actions" is `{ actions: ['move'], between: { trait: 'Ocean' }, by: 2 }`). A move with no
   * destination named yet costs the usual amount.
   */
  between?: CardFilter;
  /** The additional actions it costs. */
  by: number;
}

/**
 * What an investigator does with a location that a card can make cost more: move into it, move
 * out of it, or investigate it (`LocationActionCostModifier.actions`).
 */
export type LocationAction = 'enter' | 'leave' | 'investigate';

/**
 * Raises the cost of the actions aimed at one location, whoever takes them: Waterfront District's
 * "As an additional cost to investigate Waterfront District, you must spend 1 action" is `{
 * value: 'actionCost', of: 'self', actions: ['investigate'], by: 1 }`, Arcane Lock's "to enter or
 * leave attached location" `{ of: 'host', actions: ['enter', 'leave'] }`. It names the location
 * as a `CardScope` does, so the investigator's own cost modifiers (`ActionCostModifier`) stay
 * apart; `actionCost` adds both.
 */
export interface LocationActionCostModifier {
  value: 'actionCost';
  of: 'self' | 'host';
  actions: readonly LocationAction[];
  /** The additional actions it costs. */
  by: number;
}

/**
 * A constant ability that changes a number while its card is in play (`CardStats.modifiers`), as
 * card data: `{ value: 'shroud', of: 'host', by: 2 }` is Obscuring Fog, `{ value: 'willpower', of:
 * 'threatArea', by: -1 }` a treachery's "You get -1 [willpower]". Each variant ties the value
 * to what can have it, so a location scope never names an investigator. Like any constant ability
 * it holds while its card is in play, and a location's only once it is revealed
 * (`hasActiveAbilities`). `modifiersOn` is the one place that collects them. With `while` it holds
 * only as long as that condition does, read like a constant ability's quantity
 * (`constantConditionHolds`): Screeching Byakhee's "While engaged with an investigator with
 * remaining sanity 4 or fewer, Screeching Byakhee gets +1 fight and +1 evade".
 */
export type Modifier = ModifierChange & { while?: AbilityCondition };

/** What a `Modifier` changes, and on what, without its condition. */
type ModifierChange =
  | {
      value: LocationValue;
      of: Extract<CardScope, 'self' | 'host' | 'itsLocation' | 'eachLocation'>;
      by: ModifierAmount;
      /**
       * Only the locations of the scope this matches ("while Relic of Ages is attached to a
       * location, that location gets +2 shroud", Find the Relic:
       * `{ of: 'eachLocation', matching: { hosting: relicOfAges } }`).
       */
      matching?: CardFilter;
      /**
       * "While you are investigating Lake Xochimilco, it gets +2 shroud for each action you have
       * remaining": it changes only the difficulty of an investigation of the location, whose
       * investigator is the `you()` of `by` and `while` (`ModifiedSubject.investigatedBy`).
       */
      whileInvestigating?: true;
      /**
       * "[reaction] When you investigate Waterfall: … reduce [its] shroud by 3 for this
       * investigation": the investigator is asked as they investigate (`Investigate.usesOptional`),
       * since a lower shroud can also be unwelcome (Look what I found! wants a failed test). It
       * needs `whileInvestigating`.
       */
      optional?: OptionalUse;
    }
  | {
      value: EnemyValue;
      of: Exclude<CardScope, 'eachTreachery' | 'itsLocation' | 'eachLocation' | 'currentAgenda'>;
      by: ModifierAmount;
      /**
       * Only the enemies of the scope this matches ("each [[Serpent]] enemy gets +1 evade",
       * Escape the Ruins: `{ of: 'eachEnemy', matching: { trait: trait('Serpent') } }`).
       */
      matching?: CardFilter;
      /**
       * Only while the enemy is at a location with none of these tokens on it: "'Ichtaca's prey'
       * each get +1 fight … while at a location with no clues on it" (The Brotherhood Is
       * Revealed: `whileAtLocationWithout: 'clue'`). An enemy at no location gets nothing.
       */
      whileAtLocationWithout?: TokenKind;
    }
  | { value: AgendaValue; of: 'self' | 'currentAgenda' | 'host'; by: ModifierAmount }
  | { value: SkillName; of: InvestigatorScope; by: ModifierAmount }
  | { value: InvestigatorLimit; of: InvestigatorScope; by: ModifierAmount }
  | { value: InvestigatorValue; of: InvestigatorScope; by: ModifierAmount }
  | AttackDamageModifier
  | TestedSkillModifier
  | ActionCostModifier
  | LocationActionCostModifier;

/** The question whether to use a modifier that is a reaction: its id and the i18n keys of its words. */
export interface OptionalUse {
  id: DecisionId;
  prompt: string;
  use: string;
  decline: string;
}

/**
 * How much a value modifier changes: a number, one per investigator ("+1 health per investigator",
 * `perInvestigator(1)`), or `by` for each point of a quantity read from the modifier's own card
 * ("+1 fight for each doom on it", `{ per: tokensOn(self(), 'doom'), by: 1 }`; `quantityFrom`) or,
 * for a `whileInvestigating` one, from the investigator who investigates (`you()`, Lake
 * Xochimilco's `{ per: statOf(you(), 'remainingActions'), by: 2 }`),
 * that `by` one per investigator too ("+X health per investigator", Vault of Earthly Demise:
 * `{ per: tokensOn(self(), 'resource'), by: perInvestigator(1) }`).
 * `modifiersOn` works it out, so readers see a number (`ActiveModifier.by`).
 */
export type ModifierAmount = TokenAmount | { per: Quantity; by: TokenAmount };

/** What a modifier is applied to: a card in play or an investigator. */
export type ModifiedSubject =
  | {
      kind: 'card';
      card: CardInstance;
      /** The investigator investigating the location `card` now, whom `whileInvestigating` reads. */
      investigatedBy?: InvestigatorId;
      /** They use the `optional` modifiers of that investigation; without it those don't count. */
      usesOptional?: boolean;
    }
  | { kind: 'investigator'; investigatorId: InvestigatorId };

/** A modifier that applies now, with the card whose constant ability it is and its amount now. */
export interface ActiveModifier {
  source: CardInstance;
  modifier: Modifier;
  by: number;
}

/**
 * Every modifier of the cards in play that names `subject`, of any value, so each reader filters
 * the value it needs and can say which card changed it.
 */
export function modifiersOn(
  ctx: EngineContext,
  state: GameState,
  subject: ModifiedSubject,
): readonly ActiveModifier[] {
  const { investigatedBy: you, usesOptional = false } =
    subject.kind === 'card' ? subject : { investigatedBy: undefined };
  return cardsInPlay(state)
    .filter((source) => hasActiveAbilities(ctx, state, source))
    .flatMap((source) =>
      (cardStats(ctx.cards, source.code).modifiers ?? [])
        .filter((modifier) => names(ctx, state, source, modifier, subject))
        .filter((modifier) => !('whileInvestigating' in modifier) || you !== undefined)
        .filter((modifier) => optionalUse(modifier) === undefined || usesOptional)
        // After `names`, so a condition that reads an investigator's modified limits never asks
        // for the modifier it decides.
        .filter(
          (modifier) =>
            modifier.while === undefined ||
            constantConditionHolds(ctx, state, modifier.while, source, you),
        )
        .map((modifier) => ({
          source,
          modifier,
          by: amountOf(ctx, state, source, modifier.by, you),
        })),
    );
}

/** The question `modifier` asks before it counts, if it is a reaction. */
function optionalUse(modifier: Modifier): OptionalUse | undefined {
  return 'optional' in modifier ? modifier.optional : undefined;
}

/**
 * The question whether to use a modifier of `location` that is a reaction to `investigator`
 * investigating it, while its condition holds; undefined when there is none to use.
 */
export function optionalUseWhenInvestigating(
  ctx: EngineContext,
  state: GameState,
  location: CardInstance,
  investigator: InvestigatorId,
): OptionalUse | undefined {
  const subject = {
    kind: 'card',
    card: location,
    investigatedBy: investigator,
    usesOptional: true,
  } as const;
  return modifiersOn(ctx, state, subject)
    .map(({ modifier }) => optionalUse(modifier))
    .find((use) => use !== undefined);
}

/** What `amount` of a modifier on `source` comes to now (`ModifierAmount`), `you()` being `you`. */
function amountOf(
  ctx: EngineContext,
  state: GameState,
  source: CardInstance,
  amount: ModifierAmount,
  you: InvestigatorId | undefined,
): number {
  return typeof amount === 'object' && 'per' in amount
    ? resolveAmount(amount.by, state.meta.playerCount) *
        quantityFrom(ctx, state, amount.per, source, you)
    : resolveAmount(amount, state.meta.playerCount);
}

/**
 * What a card's value is read for: `investigatedBy` names the investigator whose investigation of
 * the location reads its shroud (`whileInvestigating`); nothing for the value on the table.
 */
export interface ReadFor {
  investigatedBy?: InvestigatorId | undefined;
  /** They use the reactions that change it (`Modifier`'s `optional`). */
  usesOptional?: boolean;
}

/**
 * The value `value` of `card` now: the printed value (0 when the card has none) plus every
 * active modifier that names the card, never below 0 (Rules Reference, "Modifiers"). The skill
 * test handlers, the suggestion and the views all read it, so they agree; an investigation adds
 * `investigatedBy`, for the shroud changes that hold only then (`whileInvestigating`).
 */
export function effectiveValue(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  value: CardValue,
  readFor: ReadFor = {},
): number {
  const { printed, changes } = modifiedValue(ctx, state, card, value, readFor);
  return Math.max(
    0,
    changes.reduce((total, { by }) => total + by, printed),
  );
}

/**
 * `value` of `card` in parts: the printed value (0 when the card has none) and what each active
 * modifier naming it changes, with its card, in the order the cards are in play, then what the
 * effects lasting a while change (`lastingChanges`), oldest first. A skill test
 * keeps the parts (`SkillTest.modifiedFrom`), so its trace can say which card raised the difficulty.
 * A value an effect set for the game (`setValueOf`) is that number whatever the others change, so
 * the setting card's change is the only part.
 */
export function modifiedValue(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  value: CardValue,
  { investigatedBy, usesOptional = false }: ReadFor = {},
): { printed: number; changes: CardChange[] } {
  const printed = printedValue(ctx, state, card, value);
  const set = setValueOf(state, card.id, value);
  if (set !== undefined)
    return { printed, changes: [{ cardId: set.sourceId, by: set.setTo - printed }] };
  const changes = modifiersOn(ctx, state, { kind: 'card', card, investigatedBy, usesOptional })
    .filter(({ modifier }) => modifier.value === value)
    .map(({ source, by }) => ({ cardId: source.id, by }));
  return {
    printed,
    changes: [...changes, ...lastingChanges(state, { cardId: card.id, value })],
  };
}

/**
 * `value` as printed on `card`, 0 when it prints none; health and the doom threshold scaled by the
 * player count.
 */
function printedValue(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  value: CardValue,
): number {
  const stats = cardStats(ctx.cards, card.code);
  if (value !== 'health' && value !== 'doomThreshold') return stats[value] ?? 0;
  const scaled = value === 'health' ? stats.health : stats.doom;
  return scaled === undefined ? 0 : resolveValue(scaled, state.meta.playerCount);
}

/**
 * What the cards in play change `investigator`'s `skill` by, each with its card, in the order the
 * cards are in play, then the effects lasting a while (`lastingChanges`, "you get +2 [willpower]
 * for this test"), oldest first. A skill test shows each as a step of its own
 * (`skillTestSuggestion`).
 */
export function skillChanges(
  ctx: EngineContext,
  state: GameState,
  investigator: InvestigatorId,
  skill: SkillName,
): CardChange[] {
  const constant = modifiersOn(ctx, state, { kind: 'investigator', investigatorId: investigator })
    .filter(({ modifier }) => modifier.value === skill)
    .map(({ source, by }) => ({ cardId: source.id, by }));
  return [...constant, ...lastingChanges(state, { investigatorId: investigator, value: skill })];
}

/**
 * The `testedSkill` changes on `investigator` for a test they make now: each without
 * `investigating`, and each whose `investigating` matches `investigated`, the location they
 * investigate in this test (none for any other test); each with its card, once per test, also
 * when a card adds a second skill.
 */
export function testedSkillChanges(
  ctx: EngineContext,
  state: GameState,
  investigator: InvestigatorId,
  investigated: CardInstance | undefined,
): CardChange[] {
  return modifiersOn(ctx, state, { kind: 'investigator', investigatorId: investigator })
    .filter(
      ({ modifier }) =>
        modifier.value === 'testedSkill' &&
        (modifier.investigating === undefined ||
          (investigated !== undefined &&
            matchesCard(ctx, state, investigated, modifier.investigating))),
    )
    .map(({ source, by }) => ({ cardId: source.id, by }));
}

/**
 * `investigator`'s skill values now: the printed ones with their lasting boosts
 * (`boostedSkills`) and the changes of the cards in play (`skillChanges`), never below 0 (Rules
 * Reference, "Modifiers"). What Prey compares and what the investigator card shows.
 */
export function skillValues(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
): SkillValues {
  const boosted = boostedSkills(investigator);
  const value = (skill: SkillName) =>
    Math.max(
      0,
      skillChanges(ctx, state, investigator.id, skill).reduce(
        (total, { by }) => total + by,
        boosted[skill],
      ),
    );
  return {
    willpower: value('willpower'),
    intellect: value('intellect'),
    combat: value('combat'),
    agility: value('agility'),
  };
}

/**
 * `investigator` with the health and sanity the cards in play give them now: the printed values
 * plus every active modifier of that limit, never below 0 (Rules Reference, "Modifiers"). Defeat
 * (`defeatCause`), remaining health and sanity and the investigator's view read this copy, so a
 * card that lowers sanity defeats with that much less horror. Damage and horror stay as they are.
 */
export function withModifiedLimits(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
): Investigator {
  const changes = modifiersOn(ctx, state, {
    kind: 'investigator',
    investigatorId: investigator.id,
  });
  if (changes.length === 0) return investigator;
  const limit = (value: InvestigatorLimit, printed: number) =>
    Math.max(
      0,
      changes.reduce(
        (total, { modifier, by }) => (modifier.value === value ? total + by : total),
        printed,
      ),
    );
  return {
    ...investigator,
    health: limit('health', investigator.health),
    sanity: limit('sanity', investigator.sanity),
  };
}

/**
 * The hand size `investigator` discards down to in the upkeep phase: the printed 8
 * (`PRINTED_HAND_SIZE`) plus every active hand size modifier and the players' own change
 * (`Investigator.handSizeChange`), never below 0. Modifiers that lower it are left out for an
 * investigator who ignores them (`CardStats.handSizeNotReducedIf`). The players keep
 * their hands, so only the investigator's view shows it (`InvestigatorView.handSize`).
 */
export function handSize(ctx: EngineContext, state: GameState, investigator: Investigator): number {
  const ignoresReductions = cardsInPlay(state).some((source) => {
    const { handSizeNotReducedIf: condition } = cardStats(ctx.cards, source.code);
    return (
      condition !== undefined &&
      hasActiveAbilities(ctx, state, source) &&
      constantConditionHolds(ctx, state, condition, source, investigator.id)
    );
  });
  const changes = changesOf(ctx, state, investigator, 'handSize');
  const change = sum(ignoresReductions ? changes.filter((by) => by > 0) : changes);
  return Math.max(0, PRINTED_HAND_SIZE + (investigator.handSizeChange ?? 0) + change);
}

/**
 * What the cards in play add to the cost of each card `investigator` plays (`cardCost` modifiers).
 * The players hold the card and pay its cost, so it is only shown as they do
 * (`InvestigatorView.cardCostChange`).
 */
export function cardCostChange(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
): number {
  return sum(changesOf(ctx, state, investigator, 'cardCost'));
}

/** What each active modifier of `value` changes for `investigator`. */
function changesOf(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  value: InvestigatorValue,
): number[] {
  return modifiersOn(ctx, state, { kind: 'investigator', investigatorId: investigator.id })
    .filter(({ modifier }) => modifier.value === value)
    .map(({ by }) => by);
}

/**
 * The damage `investigator`'s successful attack on `enemy` deals on top of the attack's own
 * (`AttackDamageModifier`), which `handleFight` adds to the pass's damage.
 */
export function attackDamageBonus(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  enemy: CardInstance,
): number {
  return modifiersOn(ctx, state, { kind: 'investigator', investigatorId: investigator.id }).reduce(
    (total, { modifier, by }) =>
      modifier.value === 'attackDamage' &&
      (modifier.against === undefined || matchesCard(ctx, state, enemy, modifier.against))
        ? total + by
        : total,
    0,
  );
}

/**
 * What `measure` reads from `investigator` (`InvestigatorMeasure`): a counter, remaining health or
 * sanity (of the limits the cards in play give, `withModifiedLimits`), the actions left, or a skill with its boosts and the changes in play (`skillValues`).
 */
export function investigatorMeasure(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  measure: InvestigatorMeasure,
): number {
  switch (measure) {
    case 'remainingHealth':
      return remainingHealth(withModifiedLimits(ctx, state, investigator));
    case 'remainingSanity':
      return remainingSanity(withModifiedLimits(ctx, state, investigator));
    case 'remainingActions':
      return investigator.actionsRemaining;
    case 'willpower':
    case 'intellect':
    case 'combat':
    case 'agility':
      return skillValues(ctx, state, investigator)[measure];
    default:
      return heldTokens(investigator, measure);
  }
}

function names(
  ctx: EngineContext,
  state: GameState,
  source: CardInstance,
  modifier: Modifier,
  subject: ModifiedSubject,
): boolean {
  switch (modifier.value) {
    case 'shroud':
    case 'fight':
    case 'evade':
    case 'damage':
    case 'horror':
    case 'doomThreshold':
      return (
        subject.kind === 'card' &&
        namesCard(ctx, state, source, modifier.of, subject.card) &&
        matchesModifier(ctx, state, modifier, subject.card)
      );
    // An enemy's health and an investigator's share the word; the scope says whose it is.
    case 'health':
      return isInvestigatorScope(modifier.of)
        ? subject.kind === 'investigator' &&
            binds(ctx, state, source, modifier.of, subject.investigatorId)
        : subject.kind === 'card' &&
            namesCard(ctx, state, source, modifier.of, subject.card) &&
            matchesModifier(ctx, state, modifier, subject.card);
    case 'willpower':
    case 'intellect':
    case 'combat':
    case 'agility':
    case 'sanity':
    case 'handSize':
    case 'cardCost':
    case 'attackDamage':
    case 'testedSkill':
      return (
        subject.kind === 'investigator' &&
        binds(ctx, state, source, modifier.of, subject.investigatorId)
      );
    case 'actionCost':
      if (isLocationCost(modifier))
        return subject.kind === 'card' && namesCard(ctx, state, source, modifier.of, subject.card);
      return (
        subject.kind === 'investigator' &&
        binds(ctx, state, source, modifier.of, subject.investigatorId)
      );
    default:
      return assertNever(modifier);
  }
}

/**
 * Whether `card` is one an enemy or location modifier's `matching` filter lets through, and an
 * enemy modifier's `whileAtLocationWithout` holds for; any card when a modifier has neither.
 */
function matchesModifier(
  ctx: EngineContext,
  state: GameState,
  modifier: Modifier,
  card: CardInstance,
): boolean {
  return (
    (!('matching' in modifier) ||
      modifier.matching === undefined ||
      matchesCard(ctx, state, card, modifier.matching)) &&
    (!('whileAtLocationWithout' in modifier) ||
      modifier.whileAtLocationWithout === undefined ||
      isAtLocationWithout(state, card, modifier.whileAtLocationWithout))
  );
}

/** Whether `card` is at a location (`locationOfCard`) holding no `token`. */
function isAtLocationWithout(state: GameState, card: CardInstance, token: TokenKind): boolean {
  const location = locationOfCard(state, card);
  const locationCard = location === undefined ? undefined : state.cards[location];
  return locationCard !== undefined && heldTokens(locationCard, token) === 0;
}

/** Whether a cost modifier names a location (`LocationActionCostModifier`), not investigators. */
export function isLocationCost(
  modifier: ActionCostModifier | LocationActionCostModifier,
): modifier is LocationActionCostModifier {
  return modifier.of === 'self' || modifier.of === 'host';
}
