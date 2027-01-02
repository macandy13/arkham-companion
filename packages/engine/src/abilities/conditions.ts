import { vengeanceInDisplay } from '../victory';
import { assertNever, sum } from '@arkham/util';
import { cardStats, type EngineContext } from '../cards';
import { doomGatheredOn, doomInPlay } from '../doom';
import { keyPlace, keysControlledBy, spentKeys } from '../keys';
import { barrierCountAround } from '../barriers';
import { driverOf, floodLevelFor } from '../vehicles';
import { FLOOD_LEVELS } from '../flood';
import { type InstanceId, type InvestigatorId } from '../ids';
import { effectiveValue, investigatorMeasure } from '../modifiers';
import { discoverableClues } from '../restrictions';
import { requireInvestigator } from '../investigators';
import { currentCardIds, currentCard, matchesCard, requireCard } from '../lookup';
import {
  counterValue,
  sameSealHolder,
  type CardInstance,
  type GameState,
  type Investigator,
} from '../state';
import { copiesInBagOrSealed } from '../chaos_bag';
import {
  type AbilityCondition,
  type CountedToken,
  type MultipliedEffect,
  type PickedRef,
  type Quantity,
  type RelativeCard,
  type RelativeInvestigator,
  type RepeatedRef,
  type TokenX,
  inRange,
} from './types';
import { logConditionAnswer } from '../campaign/campaign_log';
import { cluesHeldForObjective } from './objectives';
import { heldTokens } from '../tokens';
import { isRemembered } from '../reminders';
import {
  type ResolvedRefs,
  type WindowView,
  candidatesFor,
  eachId,
  isRepeatedRef,
  resolveRefs,
  windowRefs,
} from './references';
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
    case 'keySetAside':
      return keyPlace(state, condition.key)?.kind === 'setAside';
    case 'drawnFrom':
      return (
        opened?.cardId !== undefined && state.cards[opened.cardId]?.drawnFrom === condition.deck
      );
    case 'youDrive': {
      const you = windowRefs(ctx, state, opened).windowInvestigator;
      return (
        you !== undefined &&
        opened?.cardId !== undefined &&
        driverOf(ctx, state, opened.cardId) === you
      );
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
    case 'playerCount':
      return (condition.min ?? 0) <= playerCount && playerCount <= (condition.max ?? Infinity);
    case 'suppliesUnknown':
      return state.campaign === undefined && state.meta.withoutSupplies !== true;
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
    case 'supply':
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
export function tokenX(
  ctx: EngineContext,
  state: GameState,
  x: TokenX,
  opened: WindowView,
): number {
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
    case 'least':
      // Of nothing, the least is none rather than Math.min's Infinity, which would repeat forever.
      return x.of.length === 0
        ? 0
        : Math.min(...x.of.map((each) => tokenX(ctx, state, each, opened)));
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
export function quantities(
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
    case 'keys': {
      const counts = namedIds(ctx, state, quantity.who, refs).map(
        (id) =>
          keysControlledBy(state, id as InvestigatorId).filter(
            (key) => quantity.key === undefined || key === quantity.key,
          ).length,
      );
      return quantity.together ? [sum(counts)] : counts;
    }
    case 'spentKeys':
      return [spentKeys(state).length];
    case 'groupClues':
      return [cluesHeldForObjective(ctx, state, quantity.location, quantity.locationWith)];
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
    case 'cards':
      return [countOf(ctx, state, quantity.of, opened)];
    case 'drawnThisRound':
      return namedIds(ctx, state, quantity.who, refs).map(
        (id) =>
          (state.meta.encounterDraws ?? []).filter(
            ({ investigatorId, cardId }) =>
              investigatorId === id &&
              matchesCard(ctx, state, requireCard(state.cards, cardId), quantity.filter),
          ).length,
      );
    case 'drawnThisPhase':
      return [
        (state.meta.encounterDraws ?? []).filter(
          ({ cardId, phase }) =>
            phase === state.meta.phase &&
            matchesCard(ctx, state, requireCard(state.cards, cardId), quantity.filter),
        ).length,
      ];
    case 'remembered':
      return [quantity.facts.filter((fact) => isRemembered(state.meta, fact)).length];
    case 'chaosTokens':
      return [copiesInBagOrSealed(quantity.token, state.chaosBag, state.sealedTokens)];
    case 'carried':
      return [opened?.carried?.[quantity.token] ?? 0];
    case 'discovered':
      return [opened?.discovered ?? 0];
    case 'barriers':
      return namedIds(ctx, state, quantity.around, refs).map((id) =>
        barrierCountAround(state, id as InstanceId),
      );
    case 'floodLevel':
      return namedIds(ctx, state, quantity.who, refs).map((id) =>
        FLOOD_LEVELS.indexOf(floodLevelFor(ctx, state, id as InvestigatorId)),
      );
    default:
      return assertNever(quantity);
  }
}

/** `effect` with its amount, or its damage and horror, `times` over (`AbilityAmountPer`). */
export function multiplied(effect: MultipliedEffect, times: number): MultipliedEffect {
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
