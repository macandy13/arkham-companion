// handle.ts imports this module too; the cycle is safe because `stepsChangeState` is only called
// while a command resolves, long after both modules have loaded.
import { stepsChangeState } from '../handle';
import { vengeanceInDisplay } from '../victory';
import { matchesFlooded } from '../flood';
import { assertNever, range, shallowEqual, sum, withoutKey } from '@arkham/util';
import {
  cardStats,
  comparableName,
  printsAbilityOn,
  resolveAmount,
  type EngineContext,
} from '../cards';
import type { Command, ResolveAtRandom, ResolveEffect, TestSkill } from '../commands';
import type { Event } from '../events';
import { cardsInPlay, doomGatheredOn, doomInPlay } from '../doom';
import { isBlank } from '../doom';
import { cardOptionLabels } from '../decisions';
import {
  decisionId,
  type CardCode,
  type InstanceId,
  type InvestigatorId,
  optionId,
  targetOption,
} from '../ids';
import { distance, neighbours } from '../board';
import { limitReached } from '../placement';
import { abilityWithinLimit } from '../ability_uses';
import { enemiesAt, enemiesMatching } from '../enemies';
import { investigatorsAt, isEmptyLocation } from '../engagement';
import { effectiveValue, investigatorMeasure } from '../modifiers';
import { discoverableClues, isRestrictedFor } from '../restrictions';
import {
  activeInvestigators,
  findInvestigator,
  isActiveInvestigator,
  playerOrder,
  requireInvestigator,
  maySpendClues,
} from '../investigators';
import {
  cardsIn,
  cardsInZone,
  cardsInZones,
  currentCardIds,
  currentCard,
  type CardFilter,
  locationOfCard,
  matchesCard,
  requireCard,
  setAsideCopyOf,
  theOnlyCopy,
} from '../lookup';
import { cardHasKeyword } from '../card_keywords';
import type { KeywordName } from '../keywords';
import {
  counterValue,
  sameSealHolder,
  type CardInstance,
  type Decision,
  type GameState,
  type Investigator,
  type SkillTestOutcome,
  type QueuedStep,
  type TestedAction,
} from '../state';
import { beneath, threatAreaOf, type Zone } from '../zone';
import { copiesInBagOrSealed } from '../chaos_bag';
import { encounterPilesOf, type EncounterPiles } from '../encounter_decks';
import { locationAtCell } from '../map';
import {
  type Ability,
  type AbilityChoice,
  type AbilityCondition,
  type AbilityEffect,
  type CountedToken,
  type DifficultyChange,
  type MultipliedEffect,
  type PickedRef,
  type PickMeasure,
  type Quantity,
  type RelativeCard,
  type RelativeInvestigator,
  type RepeatedRef,
  type TimingWindow,
  type TokenX,
  type WindowEvent,
  defaultScope,
  inRange,
} from './types';
import { logConditionAnswer } from '../campaign/campaign_log';
import type { OpenedWindow } from './windows';
import { cluesHeldForObjective } from './objectives';
import {
  afterAttacking,
  checkDoomThreshold,
  enemyAttacks,
  placeDoomOnAgenda,
  resolveHauntedAbilities,
  retreatEnemy,
  self,
  whenDefeated,
  withSource,
  you,
} from './dsl';
import { heldTokens } from '../tokens';
import { isRemembered } from '../reminders';

/**
 * The effects of the abilities the card `opened` names has in its window, as
 * steps that resolve one at a time (`resolveEffect`); none for a card without
 * one. Read from its card data in `state`.
 */
export function abilitySteps(
  ctx: EngineContext,
  state: GameState,
  opened: OpenedWindow,
): AbilityStep[] {
  const card = state.cards[opened.cardId];
  if (!card || isBlank(ctx, state, card)) return [];
  const stats = cardStats(ctx.cards, card.code);
  return [...(stats.abilities ?? []), ...keywordAbilities(ctx, state, card)]
    .map((ability, index) => ({ ability, index }))
    .filter(({ ability }) => hears(ctx, state, ability.window, opened))
    .filter(
      ({ ability }) =>
        ability.condition === undefined || conditionHolds(ctx, state, ability.condition, opened),
    )
    .flatMap(({ ability, index }) =>
      ability.reaction
        ? reactionOffer(ctx, state, card, ability, index, opened)
        : forcedSteps(ctx, state, card, ability, index, opened),
    )
    .map(({ effect, opened: each }) => abilityStep(effect, each));
}

/**
 * Whether an ability waiting for `window` fires in `opened`: the same event, heard in the
 * ability's scope (`TimingWindow.of`, else `defaultScope`), about a card its `filter` matches.
 */
function hears(
  ctx: EngineContext,
  state: GameState,
  window: TimingWindow,
  opened: OpenedWindow,
): boolean {
  const { of, filter, ...event } = window;
  if (!shallowEqual<WindowEvent>(event as WindowEvent, opened.window)) return false;
  if ((of ?? defaultScope(window.on)) !== opened.scope) return false;
  if (filter === undefined) return true;
  const subject = opened.subjectId === undefined ? undefined : state.cards[opened.subjectId];
  return subject !== undefined && matchesCard(ctx, state, subject, filter);
}

/**
 * A forced ability's effects as its window opens, once for each repetition (`repetitionsOf`).
 * With a limit (`Ability.limit`), none once the limit is used up, and otherwise the effects
 * follow a `UseAbility` that records this firing, once however many repetitions it has: the
 * limit counts how often the ability fires, not what it does. A limited ability whose effects
 * would change nothing doesn't fire, so it uses none of its limit (RR "Triggered Abilities": a
 * forced ability with no potential to change the game state does not initiate); a dry run of
 * its steps (`stepsChangeState`) tells.
 */
function forcedSteps(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  ability: Ability,
  index: number,
  opened: OpenedWindow,
): { effect: AbilityEffect; opened: OpenedWindow }[] {
  const steps = repetitionsOf(ctx, state, ability, opened).flatMap((each) =>
    ability.effects.map((effect) => ({ effect, opened: each })),
  );
  if (ability.limit === undefined) return steps;
  const { investigatorId } = opened;
  if (!abilityWithinLimit(state, card, index, ability.limit, investigatorId)) return [];
  if (ability.limit.max === true && !isFirstCopyInPlay(ctx, state, card)) return [];
  const use: AbilityEffect = {
    type: 'UseAbility',
    cardId: { ref: 'self' },
    ...(investigatorId === undefined ? {} : { investigatorId: { ref: 'windowInvestigator' } }),
    ability: index,
  };
  // The dry run records the use first, so an ability whose effects open its own window again
  // finds its limit used there instead of dry-running itself without end.
  const dryRun = [
    abilityStep(use, opened),
    ...steps.map(({ effect, opened: each }) => abilityStep(effect, each)),
  ];
  const isChange = (event: Event): boolean => event.type !== 'AbilityUsed';
  if (steps.length === 0 || !stepsChangeState(ctx, state, dryRun, isChange)) return [];
  return [{ effect: use, opened }, ...steps];
}

/**
 * Whether `card` is the first copy of its card in play that isn't blank: of several copies whose
 * "Max" ability (`UsageLimit.max`) hears the same window, only that one fires, as their uses are
 * recorded only once the first has resolved. Every copy of the one card with a Max (Deep Dark,
 * at the end of the round) hears the windows the others do.
 */
function isFirstCopyInPlay(ctx: EngineContext, state: GameState, card: CardInstance): boolean {
  const first = cardsInPlay(state).find(
    (other) => other.code === card.code && !isBlank(ctx, state, other),
  );
  return first?.id === card.id;
}

/** The queued step that resolves `effect` of an ability in `opened`. */
function abilityStep(effect: AbilityEffect, opened: OpenedWindow): AbilityStep {
  return { kind: 'ability', effect, opened, origin: effectOrigin(effect) };
}

/**
 * The command a rejection of `effect`'s step names (`QueuedStep.origin`): the effect's own, or
 * `ResolveEffect` for a `Repeat`, an `AmountPer` or an `OnChosen`, which no command type stands
 * for.
 */
export function effectOrigin(effect: AbilityEffect): Command['type'] {
  return effect.type === 'Repeat' || effect.type === 'AmountPer' || effect.type === 'OnChosen'
    ? 'ResolveEffect'
    : effect.type;
}

/**
 * A reaction's question as its window opens (`Ability.reaction`): the investigator the window
 * names uses it, which records the use (`UseAbility`) and resolves its effects, or passes. None
 * when the window names no active investigator, one away from the card's location, one a card
 * forbids to trigger the reaction (`isRestrictedFor`, Hand of the Brotherhood), or one whose limit
 * for it is used up.
 */
function reactionOffer(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  ability: Ability,
  index: number,
  opened: OpenedWindow,
): { effect: AbilityEffect; opened: OpenedWindow }[] {
  const { investigatorId } = opened;
  if (investigatorId === undefined || !isActiveInvestigator(state, investigatorId)) return [];
  // Rules Reference, "Triggered Abilities": a scenario card's ability is theirs only at its location.
  const at = locationOfCard(state, card);
  if (at !== undefined && requireInvestigator(state, investigatorId).locationId !== at) return [];
  if (isRestrictedFor(ctx, state, investigatorId, 'trigger', 'reactions', card)) return [];
  if (!abilityWithinLimit(state, card, index, ability.limit, investigatorId)) return [];
  const use: AbilityEffect = {
    type: 'UseAbility',
    cardId: { ref: 'self' },
    investigatorId: { ref: 'windowInvestigator' },
    ability: index,
  };
  const question: AbilityEffect = {
    type: 'RequestDecision',
    decision: {
      id: decisionId(`${REACTION_ID_PREFIX}${card.id}:${index}`),
      kind: 'chooseOption',
      prompt: REACTION_PROMPT,
      subject: { ref: 'self' },
      decider: { kind: 'investigator', investigatorId: { ref: 'windowInvestigator' } },
      options: [
        { id: optionId('use'), label: 'decision.useReaction', commands: [use, ...ability.effects] },
        { id: optionId('pass'), label: 'decision.passReaction', commands: [] },
      ],
    },
  };
  return [{ effect: question, opened }];
}

/** What the id of every reaction's question (`reactionOffer`) starts with. */
const REACTION_ID_PREFIX = 'reaction:';

/** The prompt of every reaction's question (`reactionOffer`), which also tells it from others. */
const REACTION_PROMPT = 'decision.reaction';

/** Whether `step` is a reaction's question (`reactionOffer`), which waits for the forced steps. */
export function isReactionOffer(step: { kind: string; effect?: AbilityEffect }): boolean {
  const { effect } = step;
  return (
    step.kind === 'ability' &&
    effect?.type === 'RequestDecision' &&
    effect.decision.prompt === REACTION_PROMPT
  );
}

/**
 * Whether `step` is a reaction's question whose limit was used up while it waited: one defeat asks
 * each investigator there in turn (`defeatedOrEvaded`), and the first to use a group's reaction
 * leaves nothing to ask the others.
 */
export function isUsedUpReaction(
  ctx: EngineContext,
  state: GameState,
  { effect, opened }: Pick<AbilityStep, 'effect' | 'opened'>,
): boolean {
  if (effect.type !== 'RequestDecision') return false;
  const use = effect.decision.options.flatMap(({ commands }) => commands)[0];
  if (use?.type !== 'UseAbility') return false;
  const card = state.cards[opened.cardId];
  if (card === undefined) return false;
  const ability = cardStats(ctx.cards, card.code).abilities?.[use.ability];
  if (ability?.reaction !== true) return false;
  return !abilityWithinLimit(state, card, use.ability, ability.limit, opened.investigatorId);
}

/**
 * The windows `ability` resolves in: `opened` itself, or with `forEach` one copy for each
 * investigator or card it names, naming that investigator or binding that card as `thatCard`.
 */
function repetitionsOf(
  ctx: EngineContext,
  state: GameState,
  ability: Ability,
  opened: OpenedWindow,
): OpenedWindow[] {
  const each = ability.forEach;
  if (each === undefined) return [opened];
  const ids = eachId(ctx, state, each, windowRefs(ctx, state, opened));
  // `eachId` returns investigator ids for an investigator reference and card ids otherwise.
  return ids.map((id): OpenedWindow => {
    switch (each.ref) {
      case 'eachInvestigator':
        return { ...opened, investigatorId: id as InvestigatorId };
      case 'eachEnemy':
      case 'eachInZone':
      case 'eachInPlay':
        return { ...opened, thatCardId: id as InstanceId };
      default:
        return assertNever(each);
    }
  });
}

/**
 * The forced abilities a keyword gives a card on top of its printed ones (Rules Reference):
 * a retaliate enemy attacks whoever failed to fight it, an alert one whoever failed to evade it
 * (only when ready, `EnemyAttacks.kind`), and an elusive enemy retreats after it attacks or is
 * attacked, hit or miss. Retaliate comes before elusive, so the enemy retreats after its retaliate
 * attack (`attacked`); its own retreat then finds it exhausted and does nothing, unless the players
 * cancelled the attack. A doomed enemy places 1 doom on the current agenda when it is defeated,
 * which can advance the agenda (Core Set (2026) Bystander). An investigator who fails to
 * investigate a location printing a haunted ability resolves each of its haunted abilities once
 * the test's results are applied (RR "Haunted"); the location is the test's subject, so a failed
 * test of another kind there resolves none.
 */
function keywordAbilities(ctx: EngineContext, state: GameState, card: CardInstance): Ability[] {
  const has = (name: KeywordName) => cardHasKeyword(ctx, state, card, name);
  const retreat = retreatEnemy(self());
  return [
    ...(has('retaliate')
      ? [afterTestEnds('fight', 'fail', enemyAttacks(self(), you(), 'retaliate'))]
      : []),
    ...(has('alert') ? [afterTestEnds('evade', 'fail', enemyAttacks(self(), you(), 'alert'))] : []),
    ...(has('elusive')
      ? [
          afterAttacking(retreat),
          afterTestEnds('fight', 'pass', retreat),
          afterTestEnds('fight', 'fail', retreat),
        ]
      : []),
    ...(has('doomed') ? [whenDefeated(placeDoomOnAgenda(1), checkDoomThreshold())] : []),
    ...(printsAbilityOn(cardStats(ctx.cards, card.code), 'haunted')
      ? [afterTestEnds('investigate', 'fail', resolveHauntedAbilities(self()))]
      : []),
  ];
}

/** A forced ability once a basic action's test against the card has ended, its results applied. */
function afterTestEnds(
  action: TestedAction,
  outcome: SkillTestOutcome,
  ...effects: AbilityEffect[]
): Ability {
  return { window: { on: 'testEnded', action, outcome }, effects };
}

/**
 * Whether `condition` holds in the window `opened` (see `AbilityCondition`). Without a window (a
 * resolution's question about the ended game, `proposeResolution`) a reference to the window's card,
 * investigator or location names nothing, and a picked reference has no candidates.
 */
export function conditionHolds(
  ctx: EngineContext,
  state: GameState,
  condition: AbilityCondition,
  opened: WindowView | undefined,
): boolean {
  const { playerCount } = state.meta;
  switch (condition.kind) {
    case 'currentCard': {
      const current = currentCard(state, condition.deck);
      return current !== undefined && condition.codes.includes(current.code);
    }
    case 'currentStage': {
      const current = currentCard(state, condition.deck);
      const stage = current && cardStats(ctx.cards, current.code).stage?.number;
      return stage !== undefined && condition.stages.includes(stage);
    }
    case 'countOf':
      return inRange(countOf(ctx, state, condition.of, opened), condition, playerCount);
    case 'valueOf': {
      const values = quantities(ctx, state, condition.value, opened);
      return values.length > 0 && values.every((value) => inRange(value, condition, playerCount));
    }
    case 'atLeast': {
      const value = quantities(ctx, state, condition.value, opened);
      const than = quantities(ctx, state, condition.than, opened);
      return value.length > 0 && than.length > 0 && sum(value) >= sum(than);
    }
    case 'phase':
      return state.meta.phase === condition.phase;
    case 'margin':
      return (
        opened?.margin !== undefined &&
        opened.margin >= (condition.min ?? 0) &&
        opened.margin <= (condition.max ?? Number.POSITIVE_INFINITY)
      );
    case 'placedNth': {
      const placed = opened?.placed;
      const card = opened?.cardId === undefined ? undefined : state.cards[opened.cardId];
      if (placed === undefined || card === undefined) return false;
      const now = heldTokens(card, placed.token);
      return now >= condition.nth && now - placed.amount < condition.nth;
    }
    case 'revealedToken':
      return opened?.revealed?.some((token) => condition.tokens.includes(token)) ?? false;
    case 'turn': {
      const turn = state.meta.turn;
      if (turn === undefined) return false;
      if (condition.of === undefined) return true;
      const refs = windowRefs(ctx, state, opened);
      return namedIds(ctx, state, condition.of, refs).includes(turn.investigatorId);
    }
    case 'campaignMode':
      return state.campaign !== undefined;
    case 'allOf':
      return condition.conditions.every((each) => conditionHolds(ctx, state, each, opened));
    case 'anyOf':
      return condition.conditions.some((each) => conditionHolds(ctx, state, each, opened));
    case 'atLeastOf':
      return (
        condition.conditions.filter((each) => conditionHolds(ctx, state, each, opened)).length >=
        condition.count
      );
    case 'not':
      return !conditionHolds(ctx, state, condition.condition, opened);
    case 'left': {
      const left = ({ status }: Investigator) => status === condition.status;
      return condition.each ? state.investigators.every(left) : state.investigators.some(left);
    }
    case 'story':
    case 'difficulty':
    case 'earnedCard':
    case 'played':
      return logConditionAnswer(
        {
          story: state.campaign?.story ?? {},
          playerCount,
          difficulty: state.meta.difficulty,
          chaosBag: state.chaosBag,
          investigators: state.campaign?.investigators ?? [],
          playedScenarios: state.campaign?.playedScenarios ?? [],
        },
        condition,
      );
    default:
      return assertNever(condition);
  }
}

/**
 * What conditions and quantities read of a window: an `OpenedWindow`, or a skill test as its
 * chaos tokens see it (`tokenValue`), which no card opened, so `self` names nothing there.
 */
type WindowView = Omit<OpenedWindow, 'window' | 'scope' | 'cardId'> & { cardId?: InstanceId };

/**
 * The value of a symbol chaos token the scenario counts on the table (`CountedToken`), read as
 * the test `investigatorId` takes at `locationId` resolves: `you()` is the tester and
 * `yourLocation()` where they test.
 */
export function countedTokenValue(
  ctx: EngineContext,
  state: GameState,
  test: { readonly investigatorId: InvestigatorId; readonly locationId?: InstanceId },
  counted: CountedToken,
): number {
  const opened: WindowView = { investigatorId: test.investigatorId, locationId: test.locationId };
  switch (counted.kind) {
    case 'when':
      return conditionHolds(ctx, state, counted.condition, opened)
        ? counted.then
        : counted.otherwise;
    case 'minusX': {
      const unbounded =
        tokenX(ctx, state, counted.x, opened) * (counted.times ?? 1) + (counted.plus ?? 0);
      const x = Math.min(Math.max(unbounded, counted.min ?? 0), counted.max ?? Infinity);
      // Subtracting from 0 rather than negating keeps "none" a plain 0, not -0, in the trace.
      return 0 - x;
    }
    default:
      return assertNever(counted);
  }
}

/** The X of a "-X" token as `opened` reads it. */
function tokenX(ctx: EngineContext, state: GameState, x: TokenX, opened: WindowView): number {
  switch (x.kind) {
    case 'count':
      return countOf(ctx, state, x.of, opened);
    case 'sum':
      return sum(quantities(ctx, state, x.of, opened));
    case 'highest':
      return Math.max(0, ...quantities(ctx, state, x.of, opened));
    case 'doomInPlay':
      return doomInPlay(state);
    case 'actNumber':
    case 'agendaNumber': {
      const current = currentCard(state, x.kind === 'actNumber' ? 'act' : 'agenda');
      return current === undefined ? 0 : (cardStats(ctx.cards, current.code).stage?.number ?? 0);
    }
    case 'sealedOnYou': {
      const you = opened.investigatorId;
      if (you === undefined) return 0;
      return state.sealedTokens.filter(
        (sealed) => sealed.token === x.token && sameSealHolder(sealed, { investigatorId: you }),
      ).length;
    }
    case 'vengeance':
      return vengeanceInDisplay(ctx, state);
    case 'total':
      return sum(x.of.map((each) => tokenX(ctx, state, each, opened)));
    default:
      return assertNever(x);
  }
}

/** How many things `of` names outside any window ("for each enemy beneath the act"). */
export function countOnTable(ctx: EngineContext, state: GameState, of: RepeatedRef): number {
  return countOf(ctx, state, of, undefined);
}

/** How many things `of` names as `opened` opens (see `AbilityCondition.countOf`). */
function countOf(
  ctx: EngineContext,
  state: GameState,
  of: RepeatedRef | PickedRef,
  opened: WindowView | undefined,
): number {
  const refs = windowRefs(ctx, state, opened);
  if (isRepeatedRef(of)) return eachId(ctx, state, of, refs).length;
  if (opened?.cardId === undefined) return 0;
  return candidatesFor(ctx, state, of, opened.cardId, refs).length;
}

/** The values `quantity` reads as `opened` opens, one per investigator or card it names. */
function quantities(
  ctx: EngineContext,
  state: GameState,
  quantity: Quantity,
  opened: WindowView | undefined,
): number[] {
  const refs = windowRefs(ctx, state, opened);
  switch (quantity.kind) {
    case 'stat':
      return namedIds(ctx, state, quantity.who, refs).map((id) =>
        investigatorMeasure(
          ctx,
          state,
          requireInvestigator(state, id as InvestigatorId),
          quantity.stat,
        ),
      );
    case 'tokens': {
      const gatheredOn = quantity.token === 'doom' ? doomGatheredOn(ctx, state)?.id : undefined;
      return namedIds(ctx, state, quantity.on, refs).map((id) =>
        id === gatheredOn
          ? doomInPlay(state)
          : (state.cards[id as InstanceId]?.tokens[quantity.token] ?? 0),
      );
    }
    case 'discoverableClues': {
      const you = refs.windowInvestigator;
      if (you === undefined) return [0];
      return namedIds(ctx, state, quantity.at, refs).map((id) =>
        discoverableClues(ctx, state, requireCard(state.cards, id as InstanceId), you),
      );
    }
    case 'groupClues':
      return [cluesHeldForObjective(ctx, state, quantity.location)];
    case 'counter':
      return [counterValue(state, quantity.name) ?? 0];
    case 'vengeance':
      return [vengeanceInDisplay(ctx, state)];
    case 'enemyValue':
      return namedIds(ctx, state, quantity.of, refs).flatMap((id) => {
        const enemy = state.cards[id as InstanceId];
        return enemy === undefined ? [] : [effectiveValue(ctx, state, enemy, quantity.value)];
      });
    case 'actDecks':
      return [currentCardIds(state, 'act').length];
    case 'drawnThisRound':
      return namedIds(ctx, state, quantity.who, refs).map(
        (id) =>
          (state.meta.encounterDraws ?? []).filter(
            ({ investigatorId, cardId }) =>
              investigatorId === id &&
              matchesCard(ctx, state, requireCard(state.cards, cardId), quantity.filter),
          ).length,
      );
    case 'remembered':
      return [quantity.facts.filter((fact) => isRemembered(state.meta, fact)).length];
    case 'chaosTokens':
      return [copiesInBagOrSealed(quantity.token, state.chaosBag, state.sealedTokens)];
    default:
      return assertNever(quantity);
  }
}

/** `effect` with its amount, or its damage and horror, `times` over (`AbilityAmountPer`). */
function multiplied(effect: MultipliedEffect, times: number): MultipliedEffect {
  return effect.type === 'TakeDamageAndHorror'
    ? { ...effect, damage: effect.damage * times, horror: effect.horror * times }
    : { ...effect, amount: effect.amount * times };
}

/**
 * The total of `quantity` read from `source`'s point of view, outside any window: `self()` is the
 * card, `you()` the investigator in whose threat area it is, an enemy engaged with them included;
 * elsewhere `you()` names nobody, so it counts 0, unless `you` says who it is: the investigator
 * investigating a location whose modifier is `whileInvestigating`. What a constant modifier's
 * "X" counts (`ModifierAmount`).
 */
export function quantityFrom(
  ctx: EngineContext,
  state: GameState,
  quantity: Quantity,
  source: CardInstance,
  you?: InvestigatorId,
): number {
  return sum(quantities(ctx, state, quantity, constantWindow(source, you)));
}

/**
 * Whether `condition` holds for the constant ability of `source` (a modifier's `while`), read as
 * `quantityFrom` reads its quantity.
 */
export function constantConditionHolds(
  ctx: EngineContext,
  state: GameState,
  condition: AbilityCondition,
  source: CardInstance,
  you?: InvestigatorId,
): boolean {
  return conditionHolds(ctx, state, condition, constantWindow(source, you));
}

/** The window a constant ability of `source` reads its references in: its card, and its holder or else `you`. */
function constantWindow(source: CardInstance, you?: InvestigatorId): WindowView {
  // An engaged enemy is in its investigator's threat area too (RR "Threat Area"), as `binds` reads it.
  const holder =
    source.zone.kind === 'threatArea' || source.zone.kind === 'engaged'
      ? source.zone.investigatorId
      : you;
  return { cardId: source.id, ...(holder === undefined ? {} : { investigatorId: holder }) };
}

/** The investigators or cards `ref` names: each one of an `each…` reference, else the one it stands for, if any. */
function namedIds(
  ctx: EngineContext,
  state: GameState,
  ref: RelativeCard | RelativeInvestigator,
  refs: ResolvedRefs,
): (InstanceId | InvestigatorId)[] {
  if (isRepeatedRef(ref)) return eachId(ctx, state, ref, refs);
  const id = resolveRefs(ref, refs) as InstanceId | InvestigatorId | undefined;
  return id === undefined ? [] : [id];
}

/** An effect waiting to resolve: the queue step `abilitySteps` produces. */
export type AbilityStep = Extract<QueuedStep, { kind: 'ability' }>;

/**
 * The commands `effect` stands for in `state`, with its references resolved
 * for `opened`. Usually one; one per investigator or enemy for an effect on
 * each of them (`eachInvestigator`, `eachEnemy`). None when a reference names nobody, such as
 * `windowInvestigator` in a window that names no investigator (a location
 * revealed by a card effect), or one who has left the scenario meanwhile
 * (defeated by an earlier effect of the same revelation), whose threat area
 * and tests are gone with them; and none when a card it names by code is not
 * there exactly once (`missingCopies`).
 */
export function resolveEffect(
  ctx: EngineContext,
  state: GameState,
  effect: AbilityEffect,
  opened: OpenedWindow,
): Command[] {
  if (effect.type === 'TakeDividedWounds' && typeof effect.total !== 'number')
    return resolveEffect(
      ctx,
      state,
      { ...effect, total: tokenX(ctx, state, effect.total, opened) },
      opened,
    );
  if (effect.type === 'AmountPer') {
    const times = tokenX(ctx, state, effect.per, opened);
    if (times === 0) return [];
    return effect.effects.flatMap((each) =>
      resolveEffect(ctx, state, multiplied(each, times), opened),
    );
  }
  if (effect.type === 'Repeat')
    return repeatsOf(ctx, state, effect.repeatCount, opened).flatMap((each) =>
      effect.commands.flatMap((inner) => resolveEffect(ctx, state, inner, each)),
    );
  if (effect.type === 'OnChosen') return onChosen(ctx, state, effect, opened);
  if (effect.type === 'Advance' && effect.by !== undefined)
    return advanceBy(ctx, state, effect, opened);
  const offered = withOfferedOptions(ctx, state, effect, opened);
  if (Array.isArray(offered))
    return offered.flatMap((inner) => resolveEffect(ctx, state, inner, opened));
  const refs = windowRefs(ctx, state, opened);
  const deferred = withDeferredOutcomes(
    withDifficultyChanges(ctx, state, onDrawersDeck(ctx, state, offered, refs), opened),
    opened,
  );
  const each = repeatedRef(deferred);
  const ids = each === undefined ? [undefined] : eachId(ctx, state, each, refs);
  const commandsFor = (picked?: InstanceId | InvestigatorId): Command[] =>
    ids.flatMap((id, repetition) => {
      const setAsideCopy = (code: CardCode) => setAsideCopyOf(state, code, repetition);
      const resolved = resolveRefs(deferred, { ...refs, each: id, picked, setAsideCopy });
      // The walk keeps every field but the references, which become the IDs the command type
      // expects, so the result is a command. A difficulty the decider enters (`AskedCount`) sits
      // only in a choice's option, which holds `AnswerableCommand`s: the answer fills it in.
      return resolved === undefined
        ? []
        : [
            withSource(resolved as Command, {
              cardId: opened.cardId,
              window: opened.window.on,
            }),
          ];
    });
  const picked = pickedRef(deferred);
  if (picked === undefined) return commandsFor();
  const you = refs.windowInvestigator;
  // The lead picks for a window that names nobody, such as an act's reverse side.
  if (picked.chooser === 'you' && you === undefined) return [];
  const candidates = candidatesFor(ctx, state, picked, opened.cardId, refs);
  const [first, ...others] = candidates;
  if (first === undefined) return [];
  if (others.length === 0) return commandsFor(first);
  if (picked.chooser === 'random') return [randomPick(state, picked, candidates, commandsFor)];
  return [pickDecision(ctx, state, opened.cardId, offered, picked, you, candidates, commandsFor)];
}

/**
 * An `Advance` that names whose doing it is: the window's investigator, even one who has left the
 * scenario meanwhile (defeated by the location they explored). The act still advances then, and its
 * reverse side finds nobody to resolve it, where dropping the name would ask the others.
 */
function advanceBy(
  ctx: EngineContext,
  state: GameState,
  effect: Extract<AbilityEffect, { type: 'Advance' }>,
  opened: OpenedWindow,
): Command[] {
  const { investigatorId: by } = opened;
  return resolveEffect(ctx, state, withoutKey(effect, 'by'), opened).map((command) =>
    command.type === 'Advance' && by !== undefined ? { ...command, by } : command,
  );
}

/**
 * The commands of an `OnChosen` effect, deferred (`ResolveEffect`) and queued in order so a later
 * command sees what an earlier one did: with one candidate, its commands for it at once; with
 * several, one choice whose options hold the commands for their card, resolved after the answer.
 */
function onChosen(
  ctx: EngineContext,
  state: GameState,
  effect: Extract<AbilityEffect, { type: 'OnChosen' }>,
  opened: OpenedWindow,
): Command[] {
  const refs = windowRefs(ctx, state, opened);
  const you = refs.windowInvestigator;
  if (effect.pick.chooser === 'you' && you === undefined) return [];
  const candidates = candidatesFor(ctx, state, effect.pick, opened.cardId, refs);
  const [first, ...others] = candidates;
  if (first === undefined) return [];
  // Candidates are investigator ids for an investigator reference and card ids otherwise.
  const forPicked = (id: InstanceId | InvestigatorId): OpenedWindow =>
    effect.pick.among.ref === 'eachInvestigator'
      ? { ...opened, investigatorId: id as InvestigatorId }
      : { ...opened, thatCardId: id as InstanceId };
  // Deferred even without a choice, so each effect reads the state the one before it left:
  // Shadowed's test reads the fight of the Cultist it just placed doom on.
  if (others.length === 0) return deferred(effect.commands, forPicked(first));
  const commandsFor = (id: InstanceId | InvestigatorId): Command[] =>
    deferred(effect.commands, forPicked(id));
  if (effect.pick.chooser === 'random')
    return [randomPick(state, effect.pick, candidates, commandsFor)];
  // The question names what happens to the chosen card by the first effect, as the card's text
  // does ("Place 1 doom on that location"); the rest follows from it.
  const asked = effect.commands[0] ?? effect;
  return [
    pickDecision(ctx, state, opened.cardId, asked, effect.pick, you, candidates, commandsFor),
  ];
}

/**
 * `effect` with "the encounter deck" and its discard read as the deck of the window's investigator
 * (`encounterPilesOf`): The Wages of Sin has an investigator at a Spectral location use the
 * spectral deck "for all purposes … searching, looking at, revealing, or otherwise interacting
 * with the encounter deck (or encounter discard pile)". So the plain encounter zones in its card
 * references and moves, and the shuffles and discards that name no deck, become that deck's.
 * A `DrawCard` by anyone else (the lead, each investigator) is left alone: its handler reads its
 * own drawer's deck. Unchanged
 * when the window names nobody or their deck is the standard one, as in every other scenario.
 */
function onDrawersDeck(
  ctx: EngineContext,
  state: GameState,
  effect: AbilityEffect,
  refs: ResolvedRefs,
): AbilityEffect {
  const investigator =
    refs.windowInvestigator === undefined
      ? undefined
      : findInvestigator(state, refs.windowInvestigator);
  if (investigator === undefined) return effect;
  const piles: EncounterPiles = encounterPilesOf(ctx, state, investigator);
  const name = piles.deck.deck;
  if (name === undefined) return effect;
  const onDeck = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(onDeck);
    if (typeof value !== 'object' || value === null) return value;
    if ('kind' in value && value.kind === 'encounterDeck' && !('deck' in value)) return piles.deck;
    if ('kind' in value && value.kind === 'encounterDiscard' && !('deck' in value))
      return piles.discard;
    if ('type' in value) {
      if (value.type === 'DrawCard' && !drawnByWindowInvestigator(value)) return value;
      if (NAMING_A_DECK.has(value.type as string) && !('deck' in value))
        return { ...value, deck: name };
    }
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, onDeck(inner)]));
  };
  // The walk keeps every field and swaps only zones and deck names, so it is still an effect.
  return onDeck(effect) as AbilityEffect;
}

/** Whether a `DrawCard` is drawn by the window's investigator, whose deck `onDrawersDeck` reads. */
function drawnByWindowInvestigator(command: object): boolean {
  const drawer = (command as { investigatorId?: unknown }).investigatorId;
  return (
    typeof drawer === 'object' &&
    drawer !== null &&
    'ref' in drawer &&
    drawer.ref === 'windowInvestigator'
  );
}

/** The commands that run on the standard encounter deck unless they name a second deck (`deck`). */
const NAMING_A_DECK: ReadonlySet<string> = new Set([
  'ShuffleEncounterDeck',
  'ShuffleEncounterDiscard',
  'DiscardEncounterCardsUntil',
]);

/**
 * The windows a `Repeat` resolves its commands in, one per repetition: for a count of cards, each
 * card as `thatCard` ("spawn each discarded enemy at the Ritual Site"), else `opened` as often as
 * `repeatCount` says.
 */
function repeatsOf(
  ctx: EngineContext,
  state: GameState,
  repeatCount: TokenX,
  opened: OpenedWindow,
): OpenedWindow[] {
  if (repeatCount.kind !== 'count' || repeatCount.of.ref === 'eachInvestigator')
    return range(tokenX(ctx, state, repeatCount, opened)).map(() => opened);
  return eachId(ctx, state, repeatCount.of, windowRefs(ctx, state, opened)).map((id) => ({
    ...opened,
    thatCardId: id as InstanceId,
  }));
}

/**
 * A choice with only the options whose `when` holds as `opened` resolves, before its references
 * become IDs (they would turn the condition's `you()` into an ID too); the effects of the one
 * option left, as there is nothing to ask; none when no option is left. Any other effect as it is.
 */
function withOfferedOptions(
  ctx: EngineContext,
  state: GameState,
  effect: AbilityEffect,
  opened: OpenedWindow,
): AbilityEffect | AbilityEffect[] {
  if (effect.type !== 'RequestDecision') return effect;
  // Read as card data writes it: `Templated` would map the references inside the conditions too.
  const choice = effect as unknown as AbilityChoice;
  if (choice.decision.options.every((option) => option.when === undefined)) return effect;
  const options = choice.decision.options
    .filter(({ when }) => when === undefined || conditionHolds(ctx, state, when, opened))
    .map((option) => withoutKey(option, 'when'));
  const [only, ...others] = options;
  if (only === undefined) return [];
  if (others.length === 0 && only.amounts === undefined && !only.splitsClues)
    return only.commands as unknown as AbilityEffect[];
  return { ...choice, decision: { ...choice.decision, options } } as unknown as AbilityEffect;
}

/**
 * `effect` with the `difficultyChanges` of each test in it read from the table as `opened`
 * resolves and folded into its difficulty, which never drops below 0. Done before anything
 * else, so a reference in a change (`eachEnemy` in "if there is an enemy at your location")
 * isn't taken for one the effect repeats over. A test's outcomes are left alone: they resolve
 * later (`withDeferredOutcomes`), and a test among them reads the table then.
 *
 * The rules fix a variable difficulty only at ST.6, but the engine has no ST.6: it asks for the
 * test once and the players answer pass or fail. So the difficulty is read as the test is asked,
 * and a change in the commit window (a player card, played by hand) is the players' to count in
 * their answer, as everything else they commit is.
 */
function withDifficultyChanges(
  ctx: EngineContext,
  state: GameState,
  effect: AbilityEffect,
  opened: OpenedWindow,
): AbilityEffect {
  const change = (entry: DifficultyChange): number =>
    'per' in entry
      ? entry.by * sum(quantities(ctx, state, entry.per, opened))
      : conditionHolds(ctx, state, entry.when, opened)
        ? entry.by
        : 0;
  const fold = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(fold);
    if (typeof value !== 'object' || value === null) return value;
    if ('type' in value && value.type === 'TestSkill') {
      // Read as the command type: `Templated` would map the card codes inside the changes too.
      const { difficultyChanges = [], ...test } = value as unknown as TestSkill;
      // A difficulty the decider enters (`AskedCount`) takes no changes (`skillTestOfEither`).
      if (difficultyChanges.length === 0) return test;
      const added = sum(difficultyChanges.map(change));
      return {
        ...test,
        test: { ...test.test, difficulty: Math.max(0, test.test.difficulty + added) },
      };
    }
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, fold(inner)]));
  };
  // The walk keeps every field but the changes, so the result is still an `AbilityEffect`.
  return fold(effect) as AbilityEffect;
}

/** `effects`, each to resolve later against the state then, in its own `ResolveEffect`. */
function deferred(effects: readonly AbilityEffect[], opened: OpenedWindow): ResolveEffect[] {
  return effects.map((outcome) => ({
    type: 'ResolveEffect',
    effect: outcome,
    opened,
    ...(pickedRef(outcome) === undefined ? {} : { picks: true }),
  }));
}

/**
 * A test's outcome entries, each deferred (`ResolveEffect`) except a margin entry
 * (`ForEachPoint`, `ByMargin`), which stays itself for the answer's margin to expand
 * (`applyMargin`) with what it holds deferred. A test's outcomes and a revealed chaos token's
 * effects (`tokenEffectCommands`) resolve this way.
 */
export function deferredOutcomes(
  effects: readonly AbilityEffect[],
  opened: OpenedWindow,
): Command[] {
  return effects.map((outcome): Command => {
    if (outcome.type === 'ForEachPoint')
      return { ...outcome, commands: deferredOutcomes(outcome.commands, opened) };
    if (outcome.type === 'ByMargin') {
      const tiers = outcome.tiers.map((tier) => ({
        ...tier,
        commands: deferredOutcomes(tier.commands, opened),
      }));
      return { ...outcome, tiers };
    }
    return deferred([outcome], opened)[0]!;
  });
}

/**
 * `effect` with a test's outcomes as `ResolveEffect` commands, so each
 * outcome effect resolves after the answer against the state then, in turn:
 * a drawer the fail's damage defeated names nobody for the rest. The walks
 * over references (`findRef`, `resolveRefs`) leave them as they are. A
 * choice's option effect on each of several (`eachInvestigator`, "each
 * investigator discards 1 card at random") is deferred the same way, so it
 * repeats itself after the answer instead of repeating the whole choice.
 */
function withDeferredOutcomes(effect: AbilityEffect, opened: OpenedWindow): unknown {
  if (effect.type === 'RequestDecision') {
    const options = effect.decision.options.map((option) => ({
      ...option,
      commands: option.commands.map((inner) => {
        // A test the option asks for ("test [willpower] or [intellect]") defers its own outcomes.
        if (inner.type === 'TestSkill') return withDeferredOutcomes(inner, opened);
        return repeatedRef(inner) === undefined && pickedRef(inner) === undefined
          ? inner
          : deferred([inner], opened)[0];
      }),
    }));
    return { ...effect, decision: { ...effect.decision, options } };
  }
  // "Then, …" after drawing several cards resolves only after all of them, against the state then.
  if (effect.type === 'DrawEncounterCards' && effect.then !== undefined)
    return { ...effect, then: deferred(effect.then, opened) };
  if (effect.type !== 'TestSkill') return effect;
  return {
    ...effect,
    onPass: deferredOutcomes(effect.onPass, opened),
    onFail: deferredOutcomes(effect.onFail, opened),
  };
}

/** The first reference in `effect` with candidates (`Selector`), if it holds one. */
function pickedRef(effect: unknown): PickedRef | undefined {
  return findRef(effect, (ref) => (ref.ref === 'pick' ? ref : undefined));
}

/**
 * `effect` with the `count` of its random selector multiplied by `times`, undefined when it has no
 * random selector with a fixed count. "For each point you fail by, place 1 breach on a random
 * location" is one pick of that many different locations, never that many picks of one, which
 * could land on the same location twice (`ForEachPoint`).
 */
export function withRandomCountTimes(
  effect: AbilityEffect,
  times: number,
): AbilityEffect | undefined {
  const picked = pickedRef(effect);
  if (picked?.chooser !== 'random' || typeof picked.count !== 'number') return undefined;
  const scaled: PickedRef = { ...picked, count: picked.count * times };
  return replaced(effect, picked, scaled) as AbilityEffect;
}

/** `value` with `from`, found by identity, replaced by `to`; other objects copied as they are. */
function replaced(value: unknown, from: object, to: object): unknown {
  if (value === from) return to;
  if (Array.isArray(value)) return value.map((item) => replaced(item, from, to));
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, field]) => [key, replaced(field, from, to)]),
  );
}

/**
 * The cards or investigators `picked` may stand for when `cardId`'s ability resolves: those its
 * `among` names, left out what `except` names and, with `attachable`, the locations `cardId` may
 * not attach to, and with `within` those it leaves out; with `best`, only those that measure the
 * most or fewest among the rest (`measureOf`).
 */
function candidatesFor(
  ctx: EngineContext,
  state: GameState,
  picked: PickedRef,
  cardId: InstanceId,
  refs: ResolvedRefs,
  within?: readonly (InstanceId | InvestigatorId)[],
): (InstanceId | InvestigatorId)[] {
  const except = picked.except === undefined ? undefined : resolveRefs(picked.except, refs);
  const open = eachId(ctx, state, picked.among, refs).filter(
    (id) =>
      id !== except &&
      (within === undefined || within.includes(id)) &&
      (picked.attachable === undefined ||
        mayAttach(ctx, state, cardId, requireCard(state.cards, id as InstanceId))),
  );
  const { best } = picked;
  if (best === undefined) return open;
  const measured = open.map((id) => ({
    id,
    value: measureOf(ctx, state, best.measure, id, refs),
  }));
  const extremes = extremesOf(
    measured.map(({ value }) => value),
    best,
  );
  return measured.filter(({ value }) => extremes.includes(value)).map(({ id }) => id);
}

/**
 * Those of `values` that count as `best`: the highest or the lowest. "Farthest" goes by the
 * candidates with a path as long as one has any (FAQ v2.5: one with no valid path is the farthest
 * only without other eligible locations with a valid path). No rule says whether the place it
 * measures from, 0 away, has such a path, so between that and places without one all qualify and
 * the players choose.
 */
function extremesOf(
  values: readonly number[],
  { measure, extreme }: NonNullable<PickedRef['best']>,
): readonly number[] {
  if (extreme === 'fewest') return [Math.min(...values)];
  if (measure.kind !== 'distance') return [Math.max(...values)];
  const awayWithAPath = values.filter((value) => value > 0 && value !== Infinity);
  return awayWithAPath.length > 0 ? [Math.max(...awayWithAPath)] : values;
}

/** What `id` measures for a `Selector`'s `best` (`PickMeasure`). */
function measureOf(
  ctx: EngineContext,
  state: GameState,
  measure: PickMeasure,
  id: InstanceId | InvestigatorId,
  refs: ResolvedRefs,
): number {
  const card = state.cards[id as InstanceId];
  switch (measure.kind) {
    case 'tokens':
      return card?.tokens[measure.token] ?? 0;
    case 'enemyValue':
      return card === undefined ? 0 : effectiveValue(ctx, state, card, measure.value);
    case 'distance': {
      if (measure.from === 'investigators') {
        const to = card === undefined ? undefined : locationOfCard(state, card);
        if (to === undefined) return Infinity;
        return Math.min(
          ...activeInvestigators(state).map((investigator) =>
            investigator.locationId === undefined
              ? Infinity
              : distance(ctx, state, investigator.locationId, to),
          ),
        );
      }
      const from =
        measure.from === 'self'
          ? refs.selfLocation
          : refs.windowInvestigator === undefined
            ? undefined
            : requireInvestigator(state, refs.windowInvestigator).locationId;
      if (from === undefined) return 0;
      const to = card === undefined ? undefined : locationOfCard(state, card);
      return to === undefined ? Infinity : distance(ctx, state, from, to);
    }
    case 'distanceTo': {
      const target = resolveRefs(measure.card, refs);
      const targetCard = typeof target === 'string' ? state.cards[target as InstanceId] : undefined;
      const to = targetCard === undefined ? undefined : locationOfCard(state, targetCard);
      const from =
        card === undefined
          ? findInvestigator(state, id as InvestigatorId)?.locationId
          : locationOfCard(state, card);
      return from === undefined || to === undefined ? Infinity : distance(ctx, state, from, to);
    }
    case 'column': {
      const zone = card?.zone;
      const at =
        zone?.kind === 'location'
          ? state.board.maps[zone.mapId]?.layout[id as InstanceId]
          : undefined;
      return at?.column ?? Infinity;
    }
    case 'stat':
      return investigatorMeasure(
        ctx,
        state,
        requireInvestigator(state, id as InvestigatorId),
        measure.stat,
      );
    case 'distanceToOther': {
      const from = findInvestigator(state, id as InvestigatorId)?.locationId;
      if (from === undefined) return Infinity;
      const distances = eachId(ctx, state, measure.of, refs)
        .filter((enemyId) => enemyId !== refs.self)
        .map((enemyId) => {
          const at = locationOfCard(state, requireCard(state.cards, enemyId as InstanceId));
          return at === undefined ? Infinity : distance(ctx, state, from, at);
        });
      return Math.min(...distances);
    }
    default:
      return assertNever(measure);
  }
}

/**
 * Several candidates for `picked`: its `chooser` picks one, the lead investigator or `you`, the
 * investigator the window names. The decision asks for an investigator, an enemy or a location by
 * what `among` names, and for a location by what `effect` does with it. Each option runs the
 * effect for its card or investigator.
 */
function pickDecision(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
  effect: AbilityEffect,
  picked: PickedRef,
  investigatorId: InvestigatorId | undefined,
  candidates: readonly (InstanceId | InvestigatorId)[],
  commandsFor: (pickedId: InstanceId | InvestigatorId) => Command[],
): Command {
  const investigators = picked.among.ref === 'eachInvestigator';
  const labels = investigators
    ? candidates.map((id) => requireInvestigator(state, id as InvestigatorId).name)
    : cardOptionLabels(ctx, state, candidates as InstanceId[]);
  return {
    type: 'RequestDecision',
    decision: {
      ...pickQuestion(picked, effect),
      id: decisionId(`pick:${cardId}`),
      subject: cardId,
      decider:
        picked.chooser === 'lead' || investigatorId === undefined
          ? { kind: 'lead' }
          : { kind: 'investigator', investigatorId },
      options: candidates.map((id, i) => ({
        id: targetOption(id),
        label: labels[i] ?? id,
        target: id,
        commands: commandsFor(id),
      })),
    },
  };
}

/**
 * Several candidates for `picked` that nobody chooses: the game picks one, or `count` different
 * ones (`ResolveAtRandom`).
 */
function randomPick(
  state: GameState,
  picked: PickedRef,
  candidates: readonly (InstanceId | InvestigatorId)[],
  commandsFor: (pickedId: InstanceId | InvestigatorId) => Command[],
): ResolveAtRandom {
  const investigators = picked.among.ref === 'eachInvestigator';
  const count =
    picked.count === undefined ? 1 : resolveAmount(picked.count, state.meta.playerCount);
  return {
    type: 'ResolveAtRandom',
    options: candidates.map((id) => ({
      pick: investigators ? { investigator: id as InvestigatorId } : { card: id as InstanceId },
      commands: commandsFor(id),
    })),
    ...(count === 1 ? {} : { count }),
  };
}

/**
 * How a decision for `picked` asks: by what `among` names, and for a location by what `effect`
 * does there: the investigator moves there, or the card attaches to it.
 */
function pickQuestion(picked: PickedRef, effect: AbilityEffect): Pick<Decision, 'kind' | 'prompt'> {
  const { among } = picked;
  switch (among.ref) {
    case 'eachInvestigator':
      return { kind: 'chooseInvestigator', prompt: 'decision.chooseInvestigatorFor' };
    case 'eachEnemy':
      return { kind: 'chooseCard', prompt: 'decision.chooseEnemyFor' };
    case 'eachInZone':
    case 'eachInPlay':
      if (among.typeCode !== 'location')
        return { kind: 'chooseCard', prompt: 'decision.chooseCardFor' };
      if (effect.type === 'MoveInvestigator')
        return { kind: 'chooseLocation', prompt: 'decision.chooseLocationToMove' };
      if (effect.type === 'MoveCard' && effect.to.kind === 'attachedTo')
        return { kind: 'chooseLocation', prompt: 'decision.chooseLocationToAttach' };
      return { kind: 'chooseLocation', prompt: 'decision.chooseLocationFor' };
    default:
      return assertNever(among);
  }
}

/** What each relative reference stands for when an effect resolves; absent when it names nobody. */
interface ResolvedRefs {
  /** The card with the ability; none outside a window. */
  self: InstanceId | undefined;
  /** Whether the window names an investigator, one who has left the scenario included. */
  namesInvestigator: boolean;
  windowInvestigator: InvestigatorId | undefined;
  lead: InvestigatorId | undefined;
  windowLocation: InstanceId | undefined;
  /** Where the card with the ability is (`selfLocation`). */
  selfLocation: InstanceId | undefined;
  /** The card of this repetition of a `forEach` ability (`thatCard`). */
  thatCard: InstanceId | undefined;
  /** The card the card with the ability is attached to (`host`). */
  host: InstanceId | undefined;
  onlyCopy: (code: CardCode) => InstanceId | undefined;
  /** Where the card `card` is (`locationOf`). */
  locationOf: (card: InstanceId | InvestigatorId) => InstanceId | undefined;
  /**
   * The set-aside copy of `code` this repetition takes (`setAsideCopy`), the first one when the
   * effect repeats for nobody else.
   */
  setAsideCopy: (code: CardCode) => InstanceId | undefined;
  /** The investigator or enemy of this repetition of an effect on each of them. */
  each?: InstanceId | InvestigatorId;
  /**
   * The card or investigator a reference with candidates stands for (`pickedRef`): the only
   * candidate, or the one picked among them.
   */
  picked?: InstanceId | InvestigatorId;
}

/**
 * The first reference in `effect` that repeats it. An effect holds at most
 * one. A test's outcomes and a choice's option effects that hold one are
 * deferred (`withDeferredOutcomes`), so one there repeats only its own effect.
 */
function repeatedRef(effect: unknown): RepeatedRef | undefined {
  return findRef(effect, (ref) => (isRepeatedRef(ref) ? ref : undefined));
}

function isRepeatedRef(ref: RelativeCard | RelativeInvestigator): ref is RepeatedRef {
  return ref.ref.startsWith('each');
}

/** The first reference in `effect`, depth first, that `pick` returns something for. */
function findRef<R>(
  effect: unknown,
  pick: (ref: RelativeCard | RelativeInvestigator) => R | undefined,
): R | undefined {
  if (typeof effect !== 'object' || effect === null || isDeferred(effect)) return undefined;
  // A reference's own fields (a `Selector`'s `among`) belong to it, not to the effect.
  if (isRelative(effect)) return pick(effect);
  for (const field of Object.values(effect)) {
    const found = findRef(field, pick);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** The investigators or enemies `each` repeats the command for. */
function eachId(
  ctx: EngineContext,
  state: GameState,
  each: RepeatedRef,
  refs: ResolvedRefs,
): (InstanceId | InvestigatorId)[] {
  switch (each.ref) {
    case 'eachInvestigator': {
      const at = each.at === undefined ? undefined : resolveRefs(each.at, refs);
      if (each.at !== undefined && at === undefined) return [];
      // A location out of play has nobody at it, so every investigator is not at it.
      const notAt = each.notAt === undefined ? undefined : resolveRefs(each.notAt, refs);
      const bearer =
        each.bearerOf === undefined
          ? undefined
          : state.cards[resolveRefs(each.bearerOf, refs) as InstanceId]?.owner;
      if (each.bearerOf !== undefined && bearer === undefined) return [];
      const engager =
        each.engagedWith === undefined
          ? undefined
          : state.cards[resolveRefs(each.engagedWith, refs) as InstanceId];
      if (each.engagedWith !== undefined && engager?.zone.kind !== 'engaged') return [];
      const engagedId = engager?.zone.kind === 'engaged' ? engager.zone.investigatorId : undefined;
      const controlled =
        each.controlling === undefined
          ? undefined
          : state.cards[resolveRefs(each.controlling, refs) as InstanceId];
      if (each.controlling !== undefined && controlled?.zone.kind !== 'playArea') return [];
      const controllerId =
        controlled?.zone.kind === 'playArea' ? controlled.zone.investigatorId : undefined;
      const { measuring } = each;
      return playerOrder(state)
        .filter(
          (inv) =>
            (at === undefined || inv.locationId === at) &&
            (notAt === undefined || inv.locationId !== notAt) &&
            (bearer === undefined || inv.id === bearer) &&
            (each.name === undefined || comparableName(inv.name) === comparableName(each.name)) &&
            (each.atLocationWith === undefined ||
              isAtLocationWith(ctx, state, inv, each.atLocationWith)) &&
            (each.holding === undefined ||
              inRange(heldTokens(inv, each.holding.token), each.holding, state.meta.playerCount)) &&
            (engagedId === undefined || inv.id === engagedId) &&
            (controllerId === undefined || inv.id === controllerId) &&
            (each.threatenedBy === undefined ||
              isThreatenedBy(ctx, state, inv, each.threatenedBy)) &&
            (!each.maySpendClues || maySpendClues(ctx, state, inv.id)) &&
            (!each.others || inv.id !== refs.windowInvestigator) &&
            (!each.resolving || !refs.namesInvestigator || inv.id === refs.windowInvestigator) &&
            (measuring === undefined ||
              inRange(
                investigatorMeasure(ctx, state, inv, measuring.stat),
                measuring,
                state.meta.playerCount,
              )),
        )
        .map((inv) => inv.id);
    }
    case 'eachEnemy': {
      const engagedWith =
        each.engagedWith === undefined ? undefined : resolveRefs(each.engagedWith, refs);
      if (each.engagedWith !== undefined && engagedWith === undefined) return [];
      const there =
        each.at === undefined
          ? undefined
          : new Set(
              [each.at]
                .flat()
                .map((location) => resolveRefs(location, refs) as InstanceId | undefined)
                .flatMap((location) =>
                  location === undefined ? [] : enemiesAt(ctx, state, location),
                )
                .map((card) => card.id),
            );
      return enemiesMatching(ctx, state, each)
        .filter((card) => there === undefined || there.has(card.id))
        .filter(
          (card) =>
            engagedWith === undefined ||
            (card.zone.kind === 'engaged' && card.zone.investigatorId === engagedWith),
        )
        .map((card) => card.id);
    }
    case 'eachInZone': {
      const zones = [each.zone].flat().flatMap((zone) => {
        const resolved = resolveRefs(zone, refs) as Zone | undefined;
        return resolved === undefined ? [] : [resolved];
      });
      const found = cardsInZones(ctx, state, zones, each, each.top).map((card) => card.id);
      return each.first === undefined
        ? found
        : found.slice(0, resolveAmount(each.first, state.meta.playerCount));
    }
    case 'eachInPlay': {
      const there =
        each.at === undefined
          ? undefined
          : [each.at]
              .flat()
              .map((location) => resolveRefs(location, refs) as InstanceId | undefined);
      const connecting =
        each.connectedTo === undefined
          ? undefined
          : connectingTo(ctx, state, resolveRefs(each.connectedTo, refs) as InstanceId | undefined);
      return cardsInPlay(state)
        .filter((card) => matchesCard(ctx, state, card, each))
        .filter((card) => {
          const location = locationOfCard(state, card);
          return (
            (there === undefined || (location !== undefined && there.includes(location))) &&
            (connecting === undefined ||
              (location !== undefined && connecting.includes(location))) &&
            (each.revealed === undefined || card.faceUp === each.revealed) &&
            (each.ready === undefined || !card.exhausted) &&
            (each.flooded === undefined || matchesFlooded(card, each.flooded)) &&
            (each.itself === undefined || card.id === resolveRefs({ ref: 'self' }, refs)) &&
            (each.controlled === undefined ||
              (card.zone.kind === 'playArea') === each.controlled) &&
            (each.onCell === undefined ||
              locationAtCell(state, each.onCell.mapId, each.onCell.cell) === card.id) &&
            (each.empty === undefined ||
              (location !== undefined && isEmptyLocation(ctx, state, location))) &&
            (each.investigators === undefined ||
              inRange(
                location === undefined ? 0 : investigatorsAt(state, location).length,
                each.investigators,
                state.meta.playerCount,
              )) &&
            (each.holding === undefined ||
              inRange(
                heldTokens(card, each.holding.token),
                each.holding,
                state.meta.playerCount,
              )) &&
            (each.beneathIt === undefined ||
              inRange(
                cardsInZone(state, beneath(card.id)).length,
                each.beneathIt,
                state.meta.playerCount,
              ))
          );
        })
        .map((card) => card.id);
    }
    default:
      return assertNever(each);
  }
}

/** Whether `investigator` is at a location `filter` matches. */
function isAtLocationWith(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  filter: CardFilter,
): boolean {
  const location =
    investigator.locationId === undefined ? undefined : state.cards[investigator.locationId];
  return location !== undefined && matchesCard(ctx, state, location, filter);
}

/** Whether a card `filter` matches is in `investigator`'s threat area. */
function isThreatenedBy(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  filter: CardFilter,
): boolean {
  return cardsIn(state, threatAreaOf(investigator.id)).some((card) =>
    matchesCard(ctx, state, card, filter),
  );
}

/** The locations connecting to `location` (`neighbours`); none while it names none. */
function connectingTo(
  ctx: EngineContext,
  state: GameState,
  location: InstanceId | undefined,
): InstanceId[] {
  return location === undefined ? [] : neighbours(ctx, state, location);
}

/**
 * The cards or investigators `picked` stands for when `cardId` uses it outside an ability, on
 * behalf of `investigatorId` ("you"), only among `within` when given: where an enemy's spawn
 * instruction lets it spawn (`SpawnInstruction`), counted from the investigator who drew it, and
 * whom its prey picks among the investigators it could engage or hunt (`PreyInstruction`).
 */
export function candidatesOf(
  ctx: EngineContext,
  state: GameState,
  picked: PickedRef,
  cardId: InstanceId,
  investigatorId: InvestigatorId | undefined,
  within?: readonly (InstanceId | InvestigatorId)[],
): (InstanceId | InvestigatorId)[] {
  const refs = windowRefs(ctx, state, {
    cardId,
    ...(investigatorId === undefined ? {} : { investigatorId }),
  });
  return candidatesFor(ctx, state, picked, cardId, refs, within);
}

/**
 * What the references of an ability whose window `opened` stand for, before any repetition;
 * without a window only those the table answers by itself (the lead, the only copy of a card).
 * Only the card and what the window names count, so a use outside a window names them alone
 * (`candidatesOf`).
 */
function windowRefs(
  ctx: EngineContext,
  state: GameState,
  opened: WindowView | undefined,
): ResolvedRefs {
  if (opened === undefined) {
    return {
      self: undefined,
      namesInvestigator: false,
      windowInvestigator: undefined,
      lead: activeLead(state),
      windowLocation: undefined,
      selfLocation: undefined,
      thatCard: undefined,
      host: undefined,
      onlyCopy: (code) => theOnlyCopy(state, code),
      locationOf: (card) => locationOfInstance(state, card),
      setAsideCopy: (code) => setAsideCopyOf(state, code, 0),
    };
  }
  const { investigatorId } = opened;
  const investigator =
    investigatorId !== undefined && isActiveInvestigator(state, investigatorId)
      ? requireInvestigator(state, investigatorId)
      : undefined;
  return {
    self: opened.cardId,
    namesInvestigator: investigatorId !== undefined,
    windowInvestigator: investigator?.id,
    lead: activeLead(state),
    windowLocation:
      opened.locationId ??
      (investigator && opened.cardId !== undefined
        ? attachableLocation(ctx, state, opened.cardId, investigator)
        : undefined),
    selfLocation:
      opened.cardId === undefined
        ? undefined
        : locationOfCard(state, requireCard(state.cards, opened.cardId)),
    thatCard: opened.thatCardId,
    host: opened.cardId === undefined ? undefined : attachedHostOf(state, opened.cardId),
    onlyCopy: (code) => theOnlyCopy(state, code),
    locationOf: (card) => locationOfInstance(state, card),
    setAsideCopy: (code) => setAsideCopyOf(state, code, 0),
  };
}

/**
 * Where `cardId` is (`locationOfCard`), or the location of the investigator it names; none for a
 * card the game doesn't hold.
 */
function locationOfInstance(
  state: GameState,
  cardId: InstanceId | InvestigatorId,
): InstanceId | undefined {
  const card = state.cards[cardId as InstanceId];
  if (card !== undefined) return locationOfCard(state, card);
  return state.investigators.find(({ id }) => id === cardId)?.locationId;
}

/** The card `cardId` is attached to, if any. */
function attachedHostOf(state: GameState, cardId: InstanceId): InstanceId | undefined {
  const zone = state.cards[cardId]?.zone;
  return zone?.kind === 'attachedTo' ? zone.hostId : undefined;
}

/** The lead investigator, while they are still in the scenario. */
function activeLead(state: GameState): InvestigatorId | undefined {
  const lead = state.meta.leadInvestigator;
  return lead !== undefined && isActiveInvestigator(state, lead) ? lead : undefined;
}

/**
 * The location `investigator` is at, unless `cardId`'s limit of one per
 * location is reached there: a card of the same title is attached already
 * (counted by title, so a reprint with another code counts too).
 */
function attachableLocation(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
  investigator: Investigator,
): InstanceId | undefined {
  const location =
    investigator.locationId === undefined ? undefined : state.cards[investigator.locationId];
  if (!location) return undefined;
  return mayAttach(ctx, state, cardId, location) ? location.id : undefined;
}

/** Whether `cardId` may attach to `location`: not while its limit is reached there (`limitReached`). */
function mayAttach(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
  location: CardInstance,
): boolean {
  return !limitReached(ctx, state, cardId, { kind: 'attachedTo', hostId: location.id });
}

function resolveRefs(value: unknown, refs: ResolvedRefs): unknown {
  if (typeof value !== 'object' || value === null || isDeferred(value)) return value;
  if (Array.isArray(value)) {
    // An option that names nobody drops the whole choice: half its consequences would misstate the card.
    const items = value.map((item: unknown) => resolveRefs(item, refs));
    return items.includes(undefined) ? undefined : items;
  }
  if (isRelative(value)) {
    switch (value.ref) {
      case 'self':
        return refs.self;
      case 'windowInvestigator':
        return refs.windowInvestigator;
      case 'lead':
        return refs.lead;
      case 'windowLocation':
        return refs.windowLocation;
      case 'selfLocation':
        return refs.selfLocation;
      case 'locationOf': {
        const card = resolveRefs(value.card, refs);
        return typeof card === 'string'
          ? refs.locationOf(card as InstanceId | InvestigatorId)
          : undefined;
      }
      case 'thatCard':
        return refs.thatCard;
      case 'host':
        return refs.host;
      case 'onlyCopy':
        return refs.onlyCopy(value.code);
      case 'eachInvestigator':
      case 'eachEnemy':
      case 'eachInZone':
      case 'eachInPlay':
        return refs.each;
      case 'setAsideCopy':
        return refs.setAsideCopy(value.code);
      case 'pick':
        return refs.picked;
      default:
        return assertNever(value);
    }
  }
  const entries = Object.entries(value).map(([key, field]) => [key, resolveRefs(field, refs)]);
  return entries.some(([, field]) => field === undefined) ? undefined : Object.fromEntries(entries);
}

/**
 * The codes `effect` names with `{ ref: 'onlyCopy' }` that are not in the
 * game exactly once in `state`, each once, in the order it first names them;
 * the reason an `AbilityEffectSkipped` gives.
 */
export function missingCopies(state: GameState, effect: AbilityEffect): CardCode[] {
  const missing: CardCode[] = [];
  const walk = (value: unknown): void => {
    if (typeof value !== 'object' || value === null) return;
    if (Array.isArray(value)) {
      value.forEach(walk);
    } else if (isRelative(value)) {
      // A location of a list ("in the Hallway or Parlor") may be out of play without skipping the effect.
      if (
        (value.ref === 'eachEnemy' ||
          value.ref === 'eachInvestigator' ||
          value.ref === 'eachInPlay') &&
        !Array.isArray(value.at)
      )
        walk(value.at);
      if (value.ref === 'locationOf') walk(value.card);
      if (value.ref !== 'onlyCopy' || missing.includes(value.code)) return;
      if (theOnlyCopy(state, value.code) === undefined) missing.push(value.code);
    } else {
      Object.values(value).forEach(walk);
    }
  };
  walk(effect);
  return missing;
}

function isRelative(value: object): value is RelativeCard | RelativeInvestigator {
  return 'ref' in value;
}

/** A test outcome left for later (`withDeferredOutcomes`), whose references resolve in its own turn. */
function isDeferred(value: object): value is ResolveEffect {
  return 'type' in value && value.type === 'ResolveEffect';
}
