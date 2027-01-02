import {
  isClosedToEnemy,
  isEnemyRestricted,
  isRestrictedFor,
  requireNotRestrictedFor,
} from './restrictions';
import { requireLocationInPlay } from './board';
import { type EngineContext } from './cards';
import type {
  DefeatEnemy,
  DisengageEnemy,
  EngageEnemy,
  EvadeEnemy,
  EnemyDestination,
  MoveEnemy,
  RetreatEnemy,
} from './commands';
import { handleEnemyAttacks } from './attacks_of_opportunity';
import { chooseInvestigator, chooseLocation, engageEvents } from './engagement';
import { enemyWay } from './enemy_ways';
import { preyPrompt } from './prey';
import type { EnemyDisengaged, EnemyEngaged, Event } from './events';
import { exhaustChange } from './exhaustion';
import {
  enemyDefeatOrAverted,
  type DefeatOrAverted,
  enemyOf,
  isEngagedWith,
  isEnemyOnTable,
  locationOf,
} from './enemies';
import { activeInvestigator, requireInvestigator } from './investigators';
import type { InstanceId, InvestigatorId } from './ids';
import { cardHasKeyword } from './card_keywords';
import { moveCardEvent } from './placement';
import { replay } from './reducer';
import { CommandRejected } from './rejection';
import type { AnswerableCommand, CardInstance, GameState } from './state';

/**
 * `EngageEnemy`: the enemy engages the investigator, who must be at its
 * location. A massive enemy is rejected rather than ignored, so the UI can
 * explain that it already counts as engaged with everyone at its location.
 * A card's "engages you" does what it can instead (`cardEngagement`).
 */
export function handleEngageEnemy(
  ctx: EngineContext,
  state: GameState,
  cmd: EngageEnemy,
  strict: boolean,
): EnemyEngaged[] {
  if (!strict) return cardEngagement(ctx, state, cmd);
  const { enemy } = onTableEnemyOf(ctx, state, cmd.enemyId);
  if (cardHasKeyword(ctx, state, enemy, 'massive'))
    throw new CommandRejected({ code: 'massiveNotEngageable', cardId: enemy.id });
  if (isEnemyRestricted(ctx, state, enemy, 'engaged'))
    throw new CommandRejected({ code: 'enemyCannotBeEngaged', cardId: enemy.id });
  const investigator = activeInvestigator(state, cmd.investigatorId);
  requireNotRestrictedFor(ctx, state, investigator.id, 'engage', 'self');
  if (isEngagedWith(enemy, investigator))
    throw new CommandRejected({
      code: 'alreadyEngaged',
      cardId: enemy.id,
      investigatorId: investigator.id,
    });
  const heldBy = boundTo(ctx, state, enemy);
  if (heldBy !== undefined)
    throw new CommandRejected({
      code: 'restrictedFor',
      cannot: 'disengage',
      what: 'self',
      investigatorId: heldBy,
    });
  const enemyLocation = locationOf(state, enemy);
  if (enemyLocation !== investigator.locationId)
    throw new CommandRejected({
      code: 'investigatorNotAtLocation',
      investigatorId: investigator.id,
      locationId: enemyLocation,
    });
  return [{ type: 'EnemyEngaged', enemyId: enemy.id, investigatorId: investigator.id }];
}

/**
 * "[It] engages you" from a card (`EngageEnemy` with a `source`): the enemy goes to the
 * investigator's threat area from wherever it is, so it ends up at their location without moving
 * (our reading of Rules Reference, "Enemy Engagement"; a card that means a move says "moves to …
 * and engages you"). A massive enemy never enters a threat area, nor does one that cannot be
 * engaged where it is ("cannot" is absolute: Rules Reference, "Cannot"), and an enemy engaged with the
 * investigator already, one that has left play or an investigator no longer active leave
 * nothing to do, so all of them change nothing.
 */
function cardEngagement(ctx: EngineContext, state: GameState, cmd: EngageEnemy): EnemyEngaged[] {
  const { enemy } = enemyOf(ctx, state, cmd.enemyId);
  const investigator = requireInvestigator(state, cmd.investigatorId);
  if (
    !isEnemyOnTable(enemy) ||
    investigator.status !== 'active' ||
    cardHasKeyword(ctx, state, enemy, 'massive') ||
    isEnemyRestricted(ctx, state, enemy, 'engaged') ||
    isEngagedWith(enemy, investigator) ||
    boundTo(ctx, state, enemy) !== undefined ||
    isRestrictedFor(ctx, state, investigator.id, 'engage', 'self')
  )
    return [];
  return [{ type: 'EnemyEngaged', enemyId: enemy.id, investigatorId: investigator.id }];
}

/**
 * `DisengageEnemy`: the enemy stays at the location of the investigator it was engaged with; nothing
 * while that investigator cannot disengage (`boundTo`).
 */
export function handleDisengageEnemy(
  ctx: EngineContext,
  state: GameState,
  cmd: DisengageEnemy,
): Event[] {
  const { enemy } = onTableEnemyOf(ctx, state, cmd.enemyId);
  if (enemy.zone.kind !== 'engaged')
    throw new CommandRejected({ code: 'notEngaged', cardId: enemy.id });
  if (boundTo(ctx, state, enemy) !== undefined) return [];
  return [disengaged(state, enemy)];
}

/**
 * `MoveEnemy`: places the enemy unengaged at its destination, then lets it engage there. A direct
 * `to` must be a location; it need not be revealed or connected. An enemy already there stays as
 * it is, engaged or not: the effect has nothing to do, which is not a mistake worth refusing. Nor
 * is a location closed to it (`isClosedToEnemy`, Barricade): it stays where it is. With `toward`
 * it takes one step of its way there (`stepToward`). An enemy engaged with an investigator who
 * cannot disengage stays (`boundTo`).
 */
export function handleMoveEnemy(ctx: EngineContext, state: GameState, cmd: MoveEnemy): Event[] {
  const { enemy } = onTableEnemyOf(ctx, state, cmd.enemyId);
  if (cmd.toward === undefined) {
    requireLocationInPlay(state, cmd.to);
    if (locationOf(state, enemy) === cmd.to) return [];
  }
  if (enemy.zone.kind === 'engaged' && cmd.forced !== true)
    throw new CommandRejected({
      code: 'enemyEngaged',
      cardId: enemy.id,
      investigatorId: enemy.zone.investigatorId,
    });
  if (boundTo(ctx, state, enemy) !== undefined) return [];
  if (cmd.toward === undefined) return arrive(ctx, state, enemy, cmd.to, cmd);
  return stepToward(ctx, state, enemy, { ...cmd, toward: cmd.toward });
}

/**
 * One step of the way `cmd.toward` leads (`enemyWay`): the only first step, the one the players
 * chose (`to`), or the lead investigator's choice (Rules Reference, "Choices"), first between
 * equally near investigators whose ways part, then between equally short steps.
 */
function stepToward(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  cmd: MoveEnemy & { toward: EnemyDestination },
): Event[] {
  const { steps, investigators } = enemyWay(ctx, state, enemy, cmd.toward);
  const step = (move: { toward: EnemyDestination; to?: InstanceId }): MoveEnemy => ({
    type: 'MoveEnemy',
    enemyId: enemy.id,
    ...move,
    ...(cmd.forced === true ? { forced: true } : {}),
    ...(cmd.attacksIfItEngages === undefined ? {} : { attacksIfItEngages: cmd.attacksIfItEngages }),
  });
  if (cmd.to !== undefined) {
    if (!steps.includes(cmd.to))
      throw new CommandRejected({ code: 'enemyCannotMove', cardId: enemy.id, to: cmd.to });
    return arrive(ctx, state, enemy, cmd.to, cmd);
  }
  if (investigators !== undefined)
    return chooseInvestigator(
      state,
      enemy.id,
      `move:${enemy.id}:investigator`,
      preyPrompt(ctx, state, enemy, 'decision.chooseHunterTarget'),
      investigators,
      (chosen) => step({ toward: chosen.locationId }),
    );
  const [only] = steps;
  if (only === undefined) return [];
  if (steps.length === 1) return arrive(ctx, state, enemy, only, cmd);
  return chooseLocation(
    ctx,
    state,
    enemy.id,
    `move:${enemy.id}`,
    'decision.chooseEnemyDestination',
    steps,
    (to) => step({ toward: cmd.toward, to }),
  );
}

function arrive(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
  to: InstanceId,
  { attacksIfItEngages }: MoveEnemy,
): Event[] {
  // Like a hunter's blocked step (RR "Hunter"), it stays where a card closes the way (Barricade).
  if (isClosedToEnemy(ctx, state, enemy, requireLocationInPlay(state, to))) return [];
  const moved = moveCardEvent(enemy, { kind: 'atLocation', locationId: to });
  const arrived = replay([moved], state);
  const engaging = engageEvents(ctx, arrived, enemy.id);
  return [
    moved,
    ...(attacksIfItEngages === undefined
      ? engaging
      : withAttackOnEngaging(
          ctx,
          arrived,
          engaging,
          attacksIfItEngages === true ? undefined : attacksIfItEngages,
        )),
  ];
}

/**
 * `engaging` (from `engageEvents`) with the enemy's immediate attack on the investigator it
 * engages: the attack decision after an `EnemyEngaged`, and an `EnemyAttacks` after the
 * `EngageEnemy` of each option when the players choose whom it engages; only when it engages
 * `only`, where given (`MoveEnemy.attacksIfItEngages`).
 */
function withAttackOnEngaging(
  ctx: EngineContext,
  state: GameState,
  engaging: Event[],
  only: InvestigatorId | undefined,
): Event[] {
  const attacks = (investigatorId: InvestigatorId) => only === undefined || investigatorId === only;
  return engaging.flatMap((event): Event[] => {
    if (event.type === 'EnemyEngaged' && attacks(event.investigatorId)) {
      const { enemyId, investigatorId } = event;
      return [
        event,
        ...handleEnemyAttacks(ctx, replay([event], state), {
          type: 'EnemyAttacks',
          enemyId,
          investigatorId,
        }),
      ];
    }
    if (event.type !== 'DecisionRequested') return [event];
    const options = event.decision.options.map((option) => ({
      ...option,
      commands: option.commands.flatMap((command): AnswerableCommand[] =>
        command.type === 'EngageEnemy' && attacks(command.investigatorId)
          ? [
              command,
              {
                type: 'EnemyAttacks',
                enemyId: command.enemyId,
                investigatorId: command.investigatorId,
              },
            ]
          : [command],
      ),
    }));
    return [{ ...event, decision: { ...event.decision, options } }];
  });
}

/** `DefeatEnemy`: to the victory display if the card has victory, else to the encounter discard. */
export function handleDefeatEnemy(
  ctx: EngineContext,
  state: GameState,
  cmd: DefeatEnemy,
): DefeatOrAverted[] {
  const { enemy, stats } = onTableEnemyOf(ctx, state, cmd.enemyId);
  return enemyDefeatOrAverted(ctx, state, enemy, stats);
}

/**
 * `EvadeEnemy`: an exhausted enemy stays exhausted and one engaged with
 * someone else stays engaged, as does one engaged with an investigator who cannot disengage, but
 * each is still evaded, so the window opens.
 */
export function handleEvadeEnemy(ctx: EngineContext, state: GameState, cmd: EvadeEnemy): Event[] {
  const { enemy } = onTableEnemyOf(ctx, state, cmd.enemyId);
  const investigator = activeInvestigator(state, cmd.investigatorId);
  // "Cannot" is absolute: a card that evades it automatically does nothing (Yog-Sothoth).
  if (isEnemyRestricted(ctx, state, enemy, 'beEvaded')) return [];
  return [
    ...(enemy.exhausted ? [] : [exhaustChange(enemy.id, true)]),
    ...(isEngagedWith(enemy, investigator) && boundTo(ctx, state, enemy) === undefined
      ? [disengaged(state, enemy)]
      : []),
    {
      type: 'EnemyEvaded',
      enemyId: enemy.id,
      investigatorId: investigator.id,
      ...(cmd.successful && { successful: true }),
    },
  ];
}

function onTableEnemyOf(ctx: EngineContext, state: GameState, enemyId: InstanceId) {
  const found = enemyOf(ctx, state, enemyId);
  if (!isEnemyOnTable(found.enemy))
    throw new CommandRejected({ code: 'enemyNotInPlay', cardId: enemyId });
  return found;
}

/**
 * `RetreatEnemy`: the elusive retreat. It disengages and exhausts, then steps away from the
 * investigators (`MoveEnemy`), so it engages nobody where it arrives; with no connecting location
 * open to it (`isClosedToEnemy`: Barricade, or an enemy that cannot move) it stays. Engaged with an
 * investigator who cannot disengage (`boundTo`), it only exhausts.
 */
export function handleRetreatEnemy(
  ctx: EngineContext,
  state: GameState,
  cmd: RetreatEnemy,
): Event[] {
  const enemy = state.cards[cmd.enemyId];
  if (enemy === undefined || !isEnemyOnTable(enemy) || enemy.exhausted) return [];
  if (boundTo(ctx, state, enemy) !== undefined) return [exhaustChange(enemy.id, true)];
  const settled: Event[] = [
    ...(enemy.zone.kind === 'engaged' ? [disengaged(state, enemy)] : []),
    exhaustChange(enemy.id, true),
  ];
  const away: MoveEnemy = {
    type: 'MoveEnemy',
    enemyId: enemy.id,
    toward: 'awayFromInvestigators',
  };
  return [...settled, ...handleMoveEnemy(ctx, replay(settled, state), away)];
}

/**
 * The investigator `enemy` is engaged with when a card forbids them to disengage ("You cannot
 * disengage from enemies", Entombed). "Cannot" is absolute (Rules Reference, "Cannot"), and the FAQ
 * on Entombed with Ethereal Form keeps the engagement against an enemy-side effect too, so every
 * break of it is refused or left out: their evasion and a card's disengage, an elusive retreat
 * (which exhausts only), another investigator's engage and a forced move of the enemy.
 */
function boundTo(
  ctx: EngineContext,
  state: GameState,
  enemy: CardInstance,
): InvestigatorId | undefined {
  if (enemy.zone.kind !== 'engaged') return undefined;
  const { investigatorId } = enemy.zone;
  return isRestrictedFor(ctx, state, investigatorId, 'disengage', 'self')
    ? investigatorId
    : undefined;
}

function disengaged(state: GameState, enemy: CardInstance): EnemyDisengaged {
  return { type: 'EnemyDisengaged', enemyId: enemy.id, locationId: locationOf(state, enemy) };
}
