import { assertNever } from '@arkham/util';
import { findInvestigator, requireInvestigator } from './investigators';
import type { CardStats, EngineContext } from './cards';
import type { BeginEnemyAttack, DealEnemyAttack, EnemyAttacks } from './commands';
import { requestDecision } from './decisions';
import { enemyAttackEvents, enemyAttackValues, attackersOf } from './enemies';
import type { DecisionRequested, EnemyAttackBegan, Event } from './events';
import { attackDecision, type KeywordAttackKind } from './forced_attacks';
import { enemyOf, isEnemyOnTable } from './enemies';
import { handleEnemyPhaseAttack } from './phases';
import { requireCard } from './lookup';
import { isEnemyRestricted } from './restrictions';
import { actorOf, type GameState, type HeldAction } from './state';

/**
 * Rules Reference, "Attack of Opportunity": an investigator engaged with
 * ready enemies who takes an action other than fight, evade, parley or
 * resign is attacked by each of them "after all costs of initiating the
 * action have been paid, but before the application of that action's
 * effect". For every such enemy (a ready massive enemy at the location
 * included) this raises an `attackDecision` (`attackOfOpportunity:<enemy>`)
 * for that investigator; its `skip` is the way out for a card that "does not
 * provoke attacks of opportunity", which the engine cannot read. Nothing for
 * any other command. An enemy a card keeps from making attacks of opportunity (`isEnemyRestricted`
 * `attackOfOpportunity`, Elokoss) raises none.
 *
 * `handle` calls this for player commands only: follow-ups of abilities and of
 * decision answers are rule consequences, not actions, so they never
 * provoke (`CommandSpec.provokes` tells which commands do). When it raises any decision, `handle` holds the action
 * (`StepsQueued`) and resolves it only after the last answer
 * (`resumeQueue`). The decisions may be answered in any order, because
 * the attacking enemies' controller (the players) picks it.
 */
export function attackOfOpportunityDecisions(
  ctx: EngineContext,
  state: GameState,
  action: HeldAction,
): DecisionRequested[] {
  const investigator = findInvestigator(state, actorOf(action));
  if (investigator?.status !== 'active') return [];
  return attackersOf(ctx, state, investigator)
    .filter(
      (enemyId) =>
        !isEnemyRestricted(ctx, state, requireCard(state.cards, enemyId), 'attackOfOpportunity'),
    )
    .flatMap((enemyId) =>
      requestDecision(
        state,
        attackDecision(ctx, state, 'attackOfOpportunity', enemyId, investigator.id),
      ),
    );
}

/**
 * Whether `action` is taken by the investigator whose turn is in progress.
 * Actions are taken in one's own turn, so an `asAction` command at another
 * time does not provoke. Which commands are actions at all is up to
 * `CommandSpec.provokes`.
 */
export function isOwnTurnAction(state: GameState, action: HeldAction): boolean {
  return state.meta.turn?.investigatorId === actorOf(action);
}

/**
 * `DealEnemyAttack`: an enemy phase attack goes through step 3.3 (`handleEnemyPhaseAttack`); any
 * other deals its damage and horror with one defeat check and leaves the enemy as it is. Nothing
 * when it was cancelled, the investigator is no longer active or the enemy has left play meanwhile
 * (see the command).
 */
export function handleDealEnemyAttack(
  ctx: EngineContext,
  state: GameState,
  cmd: DealEnemyAttack,
): Event[] {
  switch (cmd.kind) {
    case 'enemyPhase':
      return handleEnemyPhaseAttack(ctx, state, cmd);
    case 'attackOfOpportunity':
    case 'retaliate':
    case 'alert':
    case 'cardAttack':
      return forcedAttackEvents(ctx, state, cmd);
    default:
      return assertNever(cmd.kind);
  }
}

/** `BeginEnemyAttack`: opens the enemy's "when it attacks you" window, unless no attack is left to make. */
export function handleBeginEnemyAttack(
  ctx: EngineContext,
  state: GameState,
  cmd: BeginEnemyAttack,
): EnemyAttackBegan[] {
  const { enemy } = enemyOf(ctx, state, cmd.enemyId);
  const investigator = requireInvestigator(state, cmd.investigatorId);
  if (investigator.status !== 'active' || !isEnemyOnTable(enemy)) return [];
  return [{ type: 'EnemyAttackBegan', enemyId: cmd.enemyId, investigatorId: cmd.investigatorId }];
}

/** A forced attack (`ForcedAttackKind`): dealt at once, leaving the enemy as it is. */
function forcedAttackEvents(ctx: EngineContext, state: GameState, cmd: DealEnemyAttack): Event[] {
  const { enemy } = enemyOf(ctx, state, cmd.enemyId);
  const investigator = requireInvestigator(state, cmd.investigatorId);
  if (cmd.cancelled || investigator.status !== 'active' || !isEnemyOnTable(enemy)) return [];
  const { damage, horror } = enemyAttackValues(ctx, state, enemy);
  return enemyAttackEvents(ctx, state, cmd.enemyId, investigator, {
    damage: cmd.damage ?? damage,
    horror: cmd.horror ?? horror,
    assets: cmd.assets,
    opportunity: cmd.kind === 'attackOfOpportunity',
  });
}

/**
 * `EnemyAttacks`: the `cardAttack` decision for the attacked investigator (the keyword's, for a
 * keyword attack), unless the enemy is off the table, exhausted for a keyword attack (unless it
 * `retaliatesWhileExhausted`), kept from attacking (`isEnemyRestricted` `attack`), or the investigator no longer active, which leaves nothing to
 * attack (see the command).
 */
export function handleEnemyAttacks(
  ctx: EngineContext,
  state: GameState,
  cmd: EnemyAttacks,
): DecisionRequested[] {
  const { enemy, stats } = enemyOf(ctx, state, cmd.enemyId);
  const investigator = requireInvestigator(state, cmd.investigatorId);
  if (investigator.status !== 'active' || !isEnemyOnTable(enemy)) return [];
  if (isEnemyRestricted(ctx, state, enemy, 'attack')) return [];
  if (cmd.kind !== undefined && enemy.exhausted && !attacksWhileExhausted(cmd.kind, stats))
    return [];
  return requestDecision(
    state,
    attackDecision(ctx, state, cmd.kind ?? 'cardAttack', enemy.id, investigator.id),
  );
}

/** Whether an exhausted enemy still makes this keyword attack ("can retaliate while exhausted"). */
function attacksWhileExhausted(kind: KeywordAttackKind, stats: CardStats): boolean {
  return kind === 'retaliate' && stats.retaliatesWhileExhausted === true;
}
