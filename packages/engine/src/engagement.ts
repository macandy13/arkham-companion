import { cardStats, type EngineContext } from './cards';
import type { Command } from './commands';
import type { DecisionRequested, EnemyEngaged, Event } from './events';
import { decisionId, type InstanceId, type InvestigatorId, targetOption } from './ids';
import { enemiesAt } from './enemies';
import { activeInvestigators } from './investigators';
import { cardOptionLabels, requestDecision } from './decisions';
import { cardHasKeyword } from './card_keywords';
import { cardsAtLocation, cardsOfType, currentCardIds, requireCard } from './lookup';
import { preferredByPrey, preyAllows, preyPrompt } from './prey';
import { replay } from './reducer';
import { isEnemyRestricted } from './restrictions';
import { vengeanceInDisplay } from './victory';
import type { CardInstance, Decider, DecisionOption, GameState, Investigator } from './state';

/** Active investigators standing at `locationId`, in seat order of `state.investigators`. */
export function investigatorsAt(state: GameState, locationId: InstanceId): Investigator[] {
  return activeInvestigators(state).filter((inv) => inv.locationId === locationId);
}

/**
 * Whether no investigator and no enemy is at `locationId` (Rules Reference, "Empty Location").
 * Other cards there, such as a story asset, don't count.
 */
export function isEmptyLocation(
  ctx: EngineContext,
  state: GameState,
  locationId: InstanceId,
): boolean {
  return (
    investigatorsAt(state, locationId).length === 0 &&
    enemiesAt(ctx, state, locationId).length === 0
  );
}

/**
 * What happens when the unengaged enemy `enemyId` is at a location with
 * investigators (it just spawned or arrived, or was readied): it engages the
 * only investigator there, or the one its prey picks. If several remain the
 * players choose (`chooseInvestigator` decision whose options run
 * `EngageEnemy`). `drawerId` is the investigator who drew an enemy without a
 * spawn instruction: that one is engaged whatever the prey (Rules Reference,
 * "Spawn"), unless an "only" prey leaves them out; `whateverPrey` engages
 * `drawerId` even then, for an effect that names whom the enemy spawns engaged with. Nothing for aloof or exhausted enemies, one that cannot be engaged, and when nobody is there.
 * Massive enemies never use the engaged zone (see `enemyAttackList`).
 */
export function engageEvents(
  ctx: EngineContext,
  state: GameState,
  enemyId: InstanceId,
  drawerId?: InvestigatorId,
  whateverPrey = false,
): Event[] {
  const enemy = state.cards[enemyId];
  if (enemy?.zone.kind !== 'atLocation' || enemy.exhausted) return [];
  if (
    cardHasKeyword(ctx, state, enemy, 'aloof') ||
    cardHasKeyword(ctx, state, enemy, 'massive') ||
    isEnemyRestricted(ctx, state, enemy, 'engaged')
  )
    return [];
  // Rules Reference, "Prey": with "only" the enemy engages nobody else, not even the drawer.
  const present = investigatorsAt(state, enemy.zone.locationId);
  const drawer = (whateverPrey ? present : preyAllows(ctx, state, enemy, present)).find(
    (inv) => inv.id === drawerId,
  );
  if (drawer) return [engaged(enemyId, drawer)];
  const preferred = preferredByPrey(
    ctx,
    state,
    enemy,
    investigatorsAt(state, enemy.zone.locationId),
  );
  const [only] = preferred;
  if (only === undefined) return [];
  if (preferred.length === 1) return [engaged(enemyId, only)];
  return chooseInvestigator(
    state,
    enemyId,
    `engage:${enemyId}`,
    preyPrompt(ctx, state, enemy, 'decision.chooseEngagement'),
    preferred,
    (chosen) => ({ type: 'EngageEnemy', enemyId, investigatorId: chosen.id }),
  );
}

/**
 * The engagements once `events` change which cards give or take keywords (`KeywordGrant`): a card
 * with grants leaves play or moves (Hiding Spot taking its aloof along), or an agenda or act with
 * grants becomes current or stops being so (Ends and Means' "loses aloof"). A ready enemy left
 * unaloof next to an investigator then engages them (RR "Enemy Engagement"). `state` is the state
 * before `events`.
 */
export function engagementsOnceGrantsChange(
  ctx: EngineContext,
  state: GameState,
  events: readonly Event[],
): Event[] {
  const grants = (cardId: InstanceId | undefined) =>
    cardId !== undefined &&
    cardStats(ctx.cards, requireCard(state.cards, cardId).code).keywordGrants !== undefined;
  const changed = events.some((event) => {
    if (event.type === 'CardMoved') return grants(event.cardId);
    if (event.type !== 'CurrentCardChanged') return false;
    return grants(event.cardId) || currentCardIds(state, event.deck).some(grants);
  });
  return changed ? readyEnemyEngagements(ctx, replay(events, state)) : [];
}

/**
 * The engagements once `events` have the table remember a fact (`rememberThat`) or forget it, its
 * reminder taken away: an enemy that loses aloof for it (Keeper of the Great Library, a
 * `KeywordGrant` with `while`), or that only the fact kept from engaging (Shattered Aeons' accepted
 * offers, an `EnemyCardRestriction` with `while`), is left ready next to an investigator and
 * engages them (RR "Enemy Engagement"). `state` is the state before `events`.
 */
export function engagementsOnceFactsChange(
  ctx: EngineContext,
  state: GameState,
  events: readonly Event[],
): Event[] {
  const changed = events.some(
    (event) =>
      (event.type === 'ReminderAdded' && event.reminder.textIsKey === true) ||
      (event.type === 'ReminderRemoved' && event.textIsKey === true),
  );
  return changed ? readyEnemyEngagements(ctx, replay(events, state)) : [];
}

/**
 * The engagements once the vengeance points in the victory display changed and took aloof from an
 * enemy ("While there are 3 or more vengeance points in the victory display, Serpent Guardian loses
 * aloof", a `KeywordGrant` with `while`): left ready next to an investigator, it engages them (RR
 * "Enemy Engagement"). `before` and `state` are the states before and after the change.
 */
export function engagementsOnceVengeanceChanges(
  ctx: EngineContext,
  before: GameState,
  state: GameState,
): Event[] {
  if (vengeanceInDisplay(ctx, before) === vengeanceInDisplay(ctx, state)) return [];
  const wasAloof = ({ id }: CardInstance) => {
    const earlier = before.cards[id];
    return earlier !== undefined && cardHasKeyword(ctx, before, earlier, 'aloof');
  };
  // `engageEvents` leaves out the ones that are still aloof.
  return engageEach(ctx, state, enemiesUnengaged(ctx, state).filter(wasAloof));
}

/**
 * Rules Reference, "Enemy Engagement": every ready, unengaged enemy at a
 * location with an investigator engages one (`engageEvents`). For the enemies
 * that start the scenario at a location, so a setup `spawn` next to the
 * investigators behaves like a spawn during play (`state` right after
 * `ScenarioStarted`), and after an effect that leaves an enemy unengaged
 * next to an investigator (`EngageReadyEnemies`).
 */
export function readyEnemyEngagements(ctx: EngineContext, state: GameState): Event[] {
  return engageEach(ctx, state, enemiesUnengaged(ctx, state));
}

/** The enemies at a location and engaged with nobody, ready or not. */
function enemiesUnengaged(ctx: EngineContext, state: GameState): CardInstance[] {
  return cardsOfType(ctx, state, 'enemy').filter((card) => card.zone.kind === 'atLocation');
}

/**
 * Rules Reference, "Enemy Engagement": a ready, unengaged enemy engages an
 * investigator who moves into its location. `state` is the state right after
 * the investigator arrived at `locationId`; each unengaged enemy there goes
 * through `engageEvents`, so aloof, massive and exhausted enemies stay where
 * they are.
 */
export function arrivalEngagements(
  ctx: EngineContext,
  state: GameState,
  locationId: InstanceId,
): Event[] {
  const enemies = cardsAtLocation(state, locationId).filter(
    (card) => ctx.cards.get(card.code)?.typeCode === 'enemy',
  );
  return engageEach(ctx, state, enemies);
}

/** `engageEvents` for each enemy in turn, each one seeing the engagements before it. */
function engageEach(
  ctx: EngineContext,
  state: GameState,
  enemies: readonly CardInstance[],
): Event[] {
  let current = state;
  const events: Event[] = [];
  for (const enemy of enemies) {
    const next = engageEvents(ctx, current, enemy.id);
    events.push(...next);
    current = replay(next, current);
  }
  return events;
}

/** A `chooseInvestigator` decision about `subject`, unless one with this id is already open. */
export function chooseInvestigator<Chosen extends Investigator>(
  state: GameState,
  subject: InstanceId,
  id: string,
  prompt: string,
  options: readonly Chosen[],
  answer: (chosen: Chosen) => Command,
): DecisionRequested[] {
  return requestDecision(state, {
    id: decisionId(id),
    kind: 'chooseInvestigator',
    subject,
    prompt,
    decider: { kind: 'lead' },
    options: options.map((inv) => ({
      id: targetOption(inv.id),
      label: inv.name,
      target: inv.id,
      commands: [answer(inv)],
    })),
  });
}

/**
 * A `chooseLocation` decision about `subject`, unless one with this id is already open. The lead
 * investigator decides (Rules Reference, "Choices") unless the rule names someone else, as spawn
 * does for the investigator who drew the enemy. `more` are options beside the locations (a spawn
 * the players do by hand).
 */
export function chooseLocation(
  ctx: EngineContext,
  state: GameState,
  subject: InstanceId,
  id: string,
  prompt: string,
  locations: readonly InstanceId[],
  answer: (chosen: InstanceId) => Command,
  decider: Decider = { kind: 'lead' },
  more: readonly DecisionOption[] = [],
): DecisionRequested[] {
  const labels = cardOptionLabels(ctx, state, locations);
  return requestDecision(state, {
    id: decisionId(id),
    kind: 'chooseLocation',
    subject,
    prompt,
    decider,
    options: [
      ...locations.map((locationId, i) => ({
        id: targetOption(locationId),
        label: labels[i] ?? locationId,
        target: locationId,
        commands: [answer(locationId)],
      })),
      ...more,
    ],
  });
}

function engaged(enemyId: InstanceId, investigator: Investigator): EnemyEngaged {
  return { type: 'EnemyEngaged', enemyId, investigatorId: investigator.id };
}
