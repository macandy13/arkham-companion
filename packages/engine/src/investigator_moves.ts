import { neighbours, requireLocationInPlay, revealEvents } from './board';
import type { EngineContext } from './cards';
import type { MoveInvestigator } from './commands';
import { arrivalEngagements, engageEvents } from './engagement';
import { enterCostPayment } from './enter_costs';
import type { Event, InvestigatorMoved } from './events';
import { activeInvestigator } from './investigators';
import { cardsInZone, requireCard } from './lookup';
import { replay } from './reducer';
import { CommandRejected } from './rejection';
import { isClosedToEnemy, isRestricted, isRestrictedFor } from './restrictions';
import type { GameState } from './state';

/**
 * The events of a `MoveInvestigator`, shared by its handler and by the commands that move an
 * investigator as part of something bigger (`RemoveLocation`), so every move pays an unrevealed
 * destination's cost to enter unless `paidAtTable` (a mandatory instruction pays none), leaves
 * behind an engaged enemy a card keeps out (Barricade FAQ) and reveals the destination the same
 * way. See `handleMoveInvestigator` for the rules.
 */
export function investigatorMoveEvents(
  ctx: EngineContext,
  state: GameState,
  cmd: MoveInvestigator,
): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const destination = requireLocationInPlay(state, cmd.to);
  if (investigator.locationId === cmd.to)
    throw new CommandRejected({
      code: 'alreadyAtLocation',
      investigatorId: investigator.id,
      locationId: cmd.to,
    });
  // An investigator without a location is being placed on the map, not moving along it.
  if (
    investigator.locationId !== undefined &&
    !cmd.ignoreConnections &&
    !neighbours(ctx, state, investigator.locationId).includes(cmd.to)
  )
    throw new CommandRejected({ code: 'notConnected', from: investigator.locationId, to: cmd.to });
  if (isRestricted(ctx, state, destination, 'moveInto', investigator.id))
    throw new CommandRejected({ code: 'restricted', cannot: 'moveInto', locationId: cmd.to });

  const paid = cmd.paidAtTable
    ? []
    : enterCostPayment(ctx, state, investigator, destination, cmd.spend);
  const from = investigator.locationId;
  // Barricade FAQ: an engaged enemy that cannot move into the destination disengages and stays,
  // unless an encounter card forbids the investigator to disengage (Entombed), which wins over
  // the player card (Rules Reference, "The Silver Rule"), so the enemy comes along. Against an
  // encounter card's closure the lead should decide; not asked yet (#2726).
  const leftBehind: Event[] =
    from === undefined || isRestrictedFor(ctx, state, investigator.id, 'disengage', 'self')
      ? []
      : cardsInZone(state, { kind: 'engaged', investigatorId: investigator.id })
          .map((id) => requireCard(state.cards, id))
          .filter((enemy) => isClosedToEnemy(ctx, state, enemy, destination))
          .map((enemy) => ({ type: 'EnemyDisengaged', enemyId: enemy.id, locationId: from }));
  const moved: InvestigatorMoved = {
    type: 'InvestigatorMoved',
    investigatorId: investigator.id,
    ...(from !== undefined && { from }),
    to: cmd.to,
  };
  const reveal = destination.faceUp ? [] : revealEvents(ctx, state, cmd.to);
  const arrived = [...paid, ...leftBehind, moved, ...reveal];
  const afterMove = replay(arrived, state);
  // Left behind ready and unengaged, it engages whoever is still there (RR "Enemy Engagement").
  const staying = leftBehind.flatMap((event) =>
    event.type === 'EnemyDisengaged' ? engageEvents(ctx, afterMove, event.enemyId) : [],
  );
  const settled = [...arrived, ...staying];
  if (cmd.avoidEngagement) return settled;
  return [...settled, ...arrivalEngagements(ctx, replay(settled, state), cmd.to)];
}
