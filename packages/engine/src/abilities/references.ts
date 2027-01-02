import { isClosedToEnemy, isRestricted } from '../restrictions';
import { canFloodHigher, matchesFlooded } from '../flood';
import { assertNever } from '@arkham/util';
import { comparableName, resolveAmount, type EngineContext } from '../cards';
import type { Command, RequestDecision, ResolveAtRandom, ResolveEffect } from '../commands';
import { cardsInPlay } from '../doom';
import { cardOptionLabels } from '../decisions';
import {
  decisionId,
  type CardCode,
  type InstanceId,
  type InvestigatorId,
  targetOption,
  type SupplyId,
} from '../ids';
import { distance, neighbours } from '../board';
import { limitReached } from '../placement';
import { enemiesAt, enemiesMatching } from '../enemies';
import { investigatorsAt, isEmptyLocation } from '../engagement';
import { effectiveValue, investigatorMeasure } from '../modifiers';
import {
  activeInvestigators,
  findInvestigator,
  isActiveInvestigator,
  playerOrder,
  requireInvestigator,
  maySpendClues,
} from '../investigators';
import {
  isAtLocationWith,
  cardsIn,
  cardsInZone,
  cardsInZones,
  type CardFilter,
  locationOfCard,
  matchesCard,
  requireCard,
  setAsideCopyOf,
  theOnlyCopy,
} from '../lookup';
import { type CardInstance, type Decision, type GameState, type Investigator } from '../state';
import { beneath, threatAreaOf, type Zone } from '../zone';
import {
  locationAtCell,
  locationBeside,
  locationsBeyond,
  sideAwayFrom,
  type MapSide,
} from '../map';
import { suppliesOf } from '../campaign/campaign_log';
import { barriersBetween, refusesBarriers } from '../barriers';
import {
  type AbilityEffect,
  type EachInPlayRef,
  type PickedRef,
  type PickMeasure,
  type RelativeCard,
  type RelativeInvestigator,
  type RepeatedRef,
  inRange,
} from './types';
import type { OpenedWindow } from './window_listeners';
import { heldTokens } from '../tokens';
import { keysOnCard } from '../keys';

/**
 * What conditions and quantities read of a window: an `OpenedWindow`, or a skill test as its
 * chaos tokens see it (`tokenValue`), which no card opened, so `self` names nothing there.
 */
export type WindowView = Omit<OpenedWindow, 'window' | 'scope' | 'cardId'> & {
  cardId?: InstanceId;
};
/**
 * The cards or investigators `picked` may stand for when `cardId`'s ability resolves: those its
 * `among` names, left out what `except` names and, with `attachable`, the locations `cardId` may
 * not attach to, and with `within` those it leaves out; with `best`, only those that measure the
 * most or fewest among the rest (`measureOf`). With `openFor`, closed locations count only
 * when no other is left, for the investigators first, then for each enemy that must move.
 */
export function candidatesFor(
  ctx: EngineContext,
  state: GameState,
  picked: PickedRef,
  cardId: InstanceId,
  refs: ResolvedRefs,
  within?: readonly (InstanceId | InvestigatorId)[],
): (InstanceId | InvestigatorId)[] {
  const candidates = bestCandidates(ctx, state, picked, cardId, refs, within);
  if (picked.openFor === undefined) return candidates;
  const leaving = resolveRefs(picked.openFor, refs) as InstanceId;
  const location = (id: InstanceId | InvestigatorId) => requireCard(state.cards, id as InstanceId);
  const mayEnter: ((id: InstanceId | InvestigatorId) => boolean)[] = [
    (id) => !isRestricted(ctx, state, location(id), 'moveInto'),
    ...enemiesAt(ctx, state, leaving).map(
      (enemy) => (id: InstanceId | InvestigatorId) =>
        !isClosedToEnemy(ctx, state, enemy, location(id)),
    ),
  ];
  return mayEnter.reduce((left, isOpen) => {
    const open = left.filter(isOpen);
    return open.length > 0 ? open : left;
  }, candidates);
}

/** `candidatesFor` before `openFor` leaves out closed locations. */
function bestCandidates(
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
    case 'enemies':
      return enemiesMatching(ctx, state, measure.of).filter(
        (enemy) => locationOfCard(state, enemy) === id,
      ).length;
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
export function pickDecision(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
  effect: AbilityEffect,
  picked: PickedRef,
  investigatorId: InvestigatorId | undefined,
  candidates: readonly (InstanceId | InvestigatorId)[],
  commandsFor: (pickedId: InstanceId | InvestigatorId) => Command[],
): RequestDecision {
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
 * ones (`ResolveAtRandom`), the count its `Selector.count` stands for (`pickCount`).
 */
export function randomPick(
  picked: PickedRef,
  count: number,
  candidates: readonly (InstanceId | InvestigatorId)[],
  commandsFor: (pickedId: InstanceId | InvestigatorId) => Command[],
): ResolveAtRandom {
  const investigators = picked.among.ref === 'eachInvestigator';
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
 * does there: the investigator moves there, or the card attaches to it. A card put on an end of a
 * scenario deck is asked for by that end, as a card may ask for both in turn (Expedition Camp).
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
      if (effect.type === 'MoveCard' && effect.to.kind === 'scenarioDeck' && !effect.shuffled)
        return {
          kind: 'chooseCard',
          prompt:
            effect.index === 0
              ? 'decision.chooseCardForDeckTop'
              : 'decision.chooseCardForDeckBottom',
        };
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
export interface ResolvedRefs {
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
  /** The clues the discovery the window is about took (`EachInZoneRef.top`); absent in any other window. */
  cluesDiscovered?: number;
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
export function repeatedRef(effect: unknown): RepeatedRef | undefined {
  return findRef(effect, (ref) => (isRepeatedRef(ref) ? ref : undefined));
}

/**
 * Whether `ref` is an `each…` reference, which repeats its effect once for each card or
 * investigator it names.
 */
export function isRepeatedRef(ref: RelativeCard | RelativeInvestigator): ref is RepeatedRef {
  return ref.ref.startsWith('each');
}

/** The first reference in `effect`, depth first, that `pick` returns something for. */
export function findRef<R>(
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

/** The cards or investigators `each` stands for, which a command repeats for or a quantity counts. */
export function eachId(
  ctx: EngineContext,
  state: GameState,
  each: RepeatedRef,
  refs: ResolvedRefs,
): (InstanceId | InvestigatorId)[] {
  switch (each.ref) {
    case 'eachInvestigator':
      return eachInvestigatorId(ctx, state, each, refs);
    case 'eachEnemy':
      return eachEnemyId(ctx, state, each, refs);
    case 'eachInZone':
      return eachIdInZone(ctx, state, each, refs);
    case 'eachInPlay':
      return eachIdInPlay(ctx, state, each, refs);
    default:
      return assertNever(each);
  }
}

/** The repeated reference of the kind `Name`, e.g. `eachEnemy`'s with its filters. */
type Each<Name extends RepeatedRef['ref']> = Extract<RepeatedRef, { ref: Name }>;

/** Whether `candidate` passes one of a repeated reference's filters. */
type Check<Candidate> = (candidate: Candidate) => boolean;

/** One check per filter a repeated reference can have, `undefined` where it leaves that one out. */
type Checks<Candidate> = readonly (Check<Candidate> | undefined)[];

/** Whether a candidate passes all of `checks`. */
function passesAll<Candidate>(checks: Checks<Candidate>): Check<Candidate> {
  return (candidate) => checks.every((passes) => passes === undefined || passes(candidate));
}

/**
 * The check a reference's `filter` asks for, none when it leaves the filter out. `check` is called
 * once, so what the filter's own references stand for is worked out once for all candidates. Where
 * they name nothing (a card out of play), a filter that asks for it passes nobody, and one that
 * leaves it out (`notAt`, `except`) passes everybody.
 */
function checkOf<Filter, Candidate>(
  filter: Filter | undefined,
  check: (filter: Filter) => Check<Candidate>,
): Check<Candidate> | undefined {
  return filter === undefined ? undefined : check(filter);
}

/** What `ref` stands for as a card's ID, `undefined` when it names nothing. */
function cardNamed(ref: RelativeCard, refs: ResolvedRefs): InstanceId | undefined {
  return resolveRefs(ref, refs) as InstanceId | undefined;
}

/** The investigators still playing that pass each filter of `each`, in player order. */
function eachInvestigatorId(
  ctx: EngineContext,
  state: GameState,
  each: Each<'eachInvestigator'>,
  refs: ResolvedRefs,
): InvestigatorId[] {
  const { playerCount } = state.meta;
  const checks: Checks<Investigator> = [
    checkOf(each.at, (ref) => {
      const at = cardNamed(ref, refs);
      return (inv) => at !== undefined && inv.locationId === at;
    }),
    checkOf(each.notAt, (ref) => {
      const notAt = cardNamed(ref, refs);
      // A location out of play has nobody at it, so every investigator is not at it.
      return (inv) => notAt === undefined || inv.locationId !== notAt;
    }),
    checkOf(each.connectedTo, (ref) => {
      const connecting = connectingTo(ctx, state, cardNamed(ref, refs));
      return (inv) => inv.locationId !== undefined && connecting.includes(inv.locationId);
    }),
    checkOf(each.bearerOf, (ref) => {
      const bearer = state.cards[cardNamed(ref, refs) as InstanceId]?.owner;
      return (inv) => inv.id === bearer;
    }),
    checkOf(each.engagedWith, (ref) => {
      const zone = state.cards[cardNamed(ref, refs) as InstanceId]?.zone;
      return (inv) => zone?.kind === 'engaged' && inv.id === zone.investigatorId;
    }),
    checkOf(each.controlling, (ref) => {
      const zone = state.cards[cardNamed(ref, refs) as InstanceId]?.zone;
      return (inv) => zone?.kind === 'playArea' && inv.id === zone.investigatorId;
    }),
    checkOf(each.name, (name) => (inv) => comparableName(inv.name) === comparableName(name)),
    checkOf(each.atLocationWith, (filter) => (inv) => isAtLocationWith(ctx, state, inv, filter)),
    checkOf(
      each.holding,
      (held) => (inv) => inRange(heldTokens(inv, held.token), held, playerCount),
    ),
    checkOf(each.threatenedBy, (filter) => (inv) => isThreatenedBy(ctx, state, inv, filter)),
    checkOf(each.carrying, (supply) => (inv) => carriesSupply(state, inv, supply)),
    checkOf(each.maySpendClues, () => (inv) => maySpendClues(ctx, state, inv.id)),
    checkOf(each.withEnemy, (filter) => (inv) => isWithEnemy(ctx, state, inv, filter)),
    checkOf(each.inVehicle, (inVehicle) => (inv) => (inv.vehicle !== undefined) === inVehicle),
    checkOf(each.captured, (captured) => (inv) => (inv.captured === true) === captured),
    checkOf(each.others, () => (inv) => inv.id !== refs.windowInvestigator),
    checkOf(
      each.resolving,
      () => (inv) => !refs.namesInvestigator || inv.id === refs.windowInvestigator,
    ),
    checkOf(
      each.measuring,
      (measured) => (inv) =>
        inRange(investigatorMeasure(ctx, state, inv, measured.stat), measured, playerCount),
    ),
  ];
  return playerOrder(state)
    .filter(passesAll(checks))
    .map((inv) => inv.id);
}

/** The enemies on the table that pass each filter of `each` (`enemiesMatching` and its references). */
function eachEnemyId(
  ctx: EngineContext,
  state: GameState,
  each: Each<'eachEnemy'>,
  refs: ResolvedRefs,
): InstanceId[] {
  const checks: Checks<CardInstance> = [
    checkOf(each.at, (at) => {
      const there = [at].flat().flatMap((ref) => {
        const location = cardNamed(ref, refs);
        return location === undefined ? [] : enemiesAt(ctx, state, location).map(({ id }) => id);
      });
      return (card) => there.includes(card.id);
    }),
    checkOf(each.engagedWith, (ref) => {
      const engaged = resolveRefs(ref, refs);
      return ({ zone }) => zone.kind === 'engaged' && zone.investigatorId === engaged;
    }),
    checkOf(each.except, (ref) => {
      const except = cardNamed(ref, refs);
      return (card) => card.id !== except;
    }),
    checkOf(each.itself, () => (card) => card.id === refs.self),
  ];
  return enemiesMatching(ctx, state, each)
    .filter(passesAll(checks))
    .map((card) => card.id);
}

/** The cards in `each`'s zones that match it, only the `top` or `first` of them where it says so. */
function eachIdInZone(
  ctx: EngineContext,
  state: GameState,
  each: Each<'eachInZone'>,
  refs: ResolvedRefs,
): InstanceId[] {
  const zones = [each.zone].flat().flatMap((zone) => {
    const resolved = resolveRefs(zone, refs) as Zone | undefined;
    return resolved === undefined ? [] : [resolved];
  });
  const top = each.top === 'cluesDiscovered' ? (refs.cluesDiscovered ?? 0) : each.top;
  const found = cardsInZones(ctx, state, zones, each, top).map((card) => card.id);
  return each.first === undefined
    ? found
    : found.slice(0, resolveAmount(each.first, state.meta.playerCount));
}

/** The cards in play that match `each` and pass its filters on where and how they are. */
function eachIdInPlay(
  ctx: EngineContext,
  state: GameState,
  each: Each<'eachInPlay'>,
  refs: ResolvedRefs,
): InstanceId[] {
  const checks = [
    ...placeChecks(ctx, state, each, refs),
    ...conditionChecks(ctx, state, each, refs),
  ];
  return cardsInPlay(state)
    .filter((card) => matchesCard(ctx, state, card, each))
    .filter(passesAll(checks))
    .map((card) => card.id);
}

/** The checks of `eachInPlay` on where a card is, by itself or measured from another location. */
function placeChecks(
  ctx: EngineContext,
  state: GameState,
  each: Each<'eachInPlay'>,
  refs: ResolvedRefs,
): Checks<CardInstance> {
  const { playerCount } = state.meta;
  const isAtOneOf =
    (locations: readonly (InstanceId | undefined)[]): Check<CardInstance> =>
    (card) => {
      const location = locationOfCard(state, card);
      return location !== undefined && locations.includes(location);
    };
  return [
    checkOf(each.at, (at) => isAtOneOf([at].flat().map((ref) => cardNamed(ref, refs)))),
    checkOf(each.connectedTo, (ref) =>
      isAtOneOf(connectingTo(ctx, state, cardNamed(ref, refs), each.orThere)),
    ),
    checkOf(each.onCell, ({ mapId, cell }) => {
      const there = locationAtCell(state, mapId, cell);
      return (card) => card.id === there;
    }),
    checkOf(each.beside, (besideRef) => {
      const from = cardNamed(besideRef.of, refs);
      const beside =
        from === undefined
          ? undefined
          : locationBeside(state, from, besideSide(state, from, besideRef, refs));
      return (card) => card.id === beside;
    }),
    checkOf(each.beyond, ({ of, side }) => {
      const from = cardNamed(of, refs);
      const beyond = from === undefined ? [] : locationsBeyond(state, from, side);
      return (card) => beyond.includes(card.id);
    }),
    checkOf(each.connectionsFrom, (away) => {
      const from = cardNamed(away.location, refs);
      return (card) =>
        from !== undefined && inRange(distance(ctx, state, from, card.id), away, playerCount);
    }),
    checkOf(each.barriersToward, (barriers) => {
      const from = cardNamed(barriers.location, refs);
      // A path whose near end refuses barriers takes none either (Inundated at Desolate Coastline).
      const isOpen =
        from !== undefined &&
        (each.takesBarriers === undefined || !refusesBarriers(ctx, state, from));
      return (card) =>
        isOpen && inRange(barriersBetween(state, from, card.id), barriers, playerCount);
    }),
  ];
}

/** The checks of `eachInPlay` on a card's own condition: how it lies, and what is on or beneath it. */
function conditionChecks(
  ctx: EngineContext,
  state: GameState,
  each: Each<'eachInPlay'>,
  refs: ResolvedRefs,
): Checks<CardInstance> {
  const { playerCount } = state.meta;
  return [
    checkOf(each.itself, () => (card) => card.id === refs.self),
    checkOf(each.revealed, (revealed) => (card) => card.faceUp === revealed),
    checkOf(each.ready, () => (card) => !card.exhausted),
    checkOf(each.unengaged, () => (card) => card.zone.kind !== 'engaged'),
    checkOf(each.flooded, (flooded) => (card) => matchesFlooded(card, flooded)),
    checkOf(
      each.floodable,
      (floodable) => (card) =>
        card.zone.kind === 'location' && canFloodHigher(ctx, card) === floodable,
    ),
    checkOf(
      each.controlled,
      (controlled) => (card) => (card.zone.kind === 'playArea') === controlled,
    ),
    checkOf(each.takesBarriers, () => (card) => !refusesBarriers(ctx, state, card.id)),
    checkOf(each.empty, () => (card) => {
      const location = locationOfCard(state, card);
      return location !== undefined && isEmptyLocation(ctx, state, location);
    }),
    checkOf(each.investigators, (count) => (card) => {
      const location = locationOfCard(state, card);
      const there = location === undefined ? 0 : investigatorsAt(state, location).length;
      return inRange(there, count, playerCount);
    }),
    checkOf(
      each.holding,
      (held) => (card) => inRange(heldTokens(card, held.token), held, playerCount),
    ),
    checkOf(
      each.beneathIt,
      (count) => (card) => inRange(cardsInZone(state, beneath(card.id)).length, count, playerCount),
    ),
    checkOf(each.keys, (held) => (card) => {
      const keys = keysOnCard(state, card.id).filter(
        (key) => held.key === undefined || key === held.key,
      );
      return inRange(keys.length, held, playerCount);
    }),
  ];
}

/** Whether an enemy `filter` matches is at `investigator`'s location, engaged or not. */
function isWithEnemy(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  filter: CardFilter,
): boolean {
  return (
    investigator.locationId !== undefined &&
    enemiesAt(ctx, state, investigator.locationId).some((enemy) =>
      matchesCard(ctx, state, enemy, filter),
    )
  );
}

/** Whether `investigator` carries `supply` by the game's campaign log; never in a standalone game. */
function carriesSupply(
  { campaign }: GameState,
  investigator: Investigator,
  supply: SupplyId,
): boolean {
  const member = campaign?.investigators.find(({ code }) => code === investigator.code);
  return member !== undefined && suppliesOf(member, supply) > 0;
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

/**
 * The locations connecting to `location` (`neighbours`), with `orThere` that location first; none
 * while it names none.
 */
function connectingTo(
  ctx: EngineContext,
  state: GameState,
  location: InstanceId | undefined,
  orThere = false,
): InstanceId[] {
  if (location === undefined) return [];
  return [...(orThere ? [location] : []), ...neighbours(ctx, state, location)];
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
export function windowRefs(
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
    ...(opened.discovered === undefined ? {} : { cluesDiscovered: opened.discovered }),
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

/**
 * The side an `EachInPlayRef.beside` looks to from `of`: its `side`, turned away from the location
 * its `awayFrom` names when it names one (`sideAwayFrom`).
 */
function besideSide(
  state: GameState,
  of: InstanceId,
  beside: NonNullable<EachInPlayRef['beside']>,
  refs: ResolvedRefs,
): MapSide {
  const awayFrom =
    beside.awayFrom === undefined
      ? undefined
      : (resolveRefs(beside.awayFrom, refs) as InstanceId | undefined);
  return awayFrom === undefined ? beside.side : sideAwayFrom(state, of, beside.side, awayFrom);
}

/**
 * `value` with each relative reference in it replaced by what `refs` resolves it to; deferred parts
 * (`isDeferred`) stay as they are, to resolve in their own turn. `undefined` when a reference names
 * nobody, which drops the command.
 */
export function resolveRefs(value: unknown, refs: ResolvedRefs): unknown {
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
