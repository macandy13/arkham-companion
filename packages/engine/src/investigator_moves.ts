import { barriersBetween } from './barriers';
import { neighbours, requireLocationInPlay, revealEvents } from './board';
import type { EngineContext } from './cards';
import type { MoveInvestigator } from './commands';
import { arrivalEngagements, engageEvents } from './engagement';
import { enterCostPayment } from './enter_costs';
import type { Event, InvestigatorMoved, VehicleLeft } from './events';
import { activeInvestigator } from './investigators';
import { cardsInZone, requireCard } from './lookup';
import { replay } from './reducer';
import { CommandRejected } from './rejection';
import { isClosedToEnemy, isRestrictedFor, requireNotRestricted } from './restrictions';
import type { GameState, Investigator } from './state';

/**
 * The events of a `MoveInvestigator`, shared by its handler and by the commands that move an
 * investigator as part of something bigger (`RemoveLocation`), so every move pays an unrevealed
 * destination's cost to enter unless `paidAtTable` (a mandatory instruction pays none), leaves
 * behind an engaged enemy a card keeps out (Barricade FAQ) and reveals the destination the same
 * way. See `handleMoveInvestigator` for the rules. With `despiteClosure`, no card or barrier keeps the
 * investigator or an enemy engaged with them out of the destination: the location they leave is
 * leaving play, and an effect that would put them at no location is ignored (RR "Being at No
 * Location", FAQ 1.21).
 */
export function investigatorMoveEvents(
  ctx: EngineContext,
  state: GameState,
  cmd: MoveInvestigator,
  { despiteClosure = false }: { despiteClosure?: boolean } = {},
): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const destination = requireLocationInPlay(state, cmd.to);
  if (investigator.locationId === cmd.to)
    throw new CommandRejected({
      code: 'alreadyAtLocation',
      investigatorId: investigator.id,
      locationId: cmd.to,
    });
  const vehicleLeft = leftVehicle(investigator, cmd, despiteClosure);
  // An investigator without a location is being placed on the map, not moving along it.
  if (
    investigator.locationId !== undefined &&
    !cmd.ignoreConnections &&
    !neighbours(ctx, state, investigator.locationId).includes(cmd.to)
  )
    throw new CommandRejected({ code: 'notConnected', from: investigator.locationId, to: cmd.to });
  // In Too Deep: with a barrier between them, "investigators cannot move from one of those
  // locations to the other, even if they are connected", so a card's move is stopped too.
  if (
    investigator.locationId !== undefined &&
    !despiteClosure &&
    !cmd.ignoreBarriers &&
    barriersBetween(state, investigator.locationId, cmd.to) > 0
  )
    throw new CommandRejected({ code: 'barred', from: investigator.locationId, to: cmd.to });
  // An investigator with no location yet is being placed: a "cannot enter" there would leave them
  // at no location, so it is ignored (FAQ 1.21, RR "Being at No Location").
  if (!despiteClosure && investigator.locationId !== undefined)
    requireNotRestricted(ctx, state, destination, 'moveInto', investigator.id);

  const paid = cmd.paidAtTable
    ? []
    : enterCostPayment(ctx, state, investigator, destination, cmd.spend);
  const from = investigator.locationId;
  // Barricade FAQ: an engaged enemy that cannot move into the destination disengages and stays,
  // unless an encounter card forbids the investigator to disengage (Entombed), which wins over
  // the player card (Rules Reference, "The Silver Rule"), so the enemy comes along. Against an
  // encounter card's closure the lead should decide; not asked yet (#2726).
  const leftBehind: Event[] =
    from === undefined ||
    despiteClosure ||
    isRestrictedFor(ctx, state, investigator.id, 'disengage', 'self')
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
    ...(cmd.explored && { explored: true as const }),
    ...(cmd.inVehicle !== undefined && { inVehicle: cmd.inVehicle }),
  };
  const reveal = destination.faceUp ? [] : revealEvents(ctx, state, cmd.to);
  const arrived = [...vehicleLeft, ...paid, ...leftBehind, moved, ...reveal];
  const afterMove = replay(arrived, state);
  // Left behind ready and unengaged, it engages whoever is still there (RR "Enemy Engagement").
  const staying = leftBehind.flatMap((event) =>
    event.type === 'EnemyDisengaged' ? engageEvents(ctx, afterMove, event.enemyId) : [],
  );
  const settled = [...arrived, ...staying];
  if (cmd.avoidEngagement) return settled;
  return [...settled, ...arrivalEngagements(ctx, replay(settled, state), cmd.to)];
}

/**
 * The Vehicles rule: "While an investigator is in a vehicle, that investigator cannot move
 * independently of the vehicle", so any move the vehicle doesn't make is refused, a card effect's
 * too, as "cannot" is absolute (cards that want them out say "leave your vehicle" first). Only a
 * move `despiteClosure`, off a location leaving play, takes them out of it (`VehicleLeft`), as an
 * effect never leaves an investigator at no location (RR "Being at No Location").
 */
function leftVehicle(
  investigator: Investigator,
  cmd: MoveInvestigator,
  despiteClosure: boolean,
): VehicleLeft[] {
  const { vehicle } = investigator;
  if (vehicle === undefined || cmd.inVehicle === vehicle) return [];
  if (!despiteClosure)
    throw new CommandRejected({
      code: 'movesInVehicle',
      investigatorId: investigator.id,
      vehicleId: vehicle,
    });
  return [{ type: 'VehicleLeft', investigatorId: investigator.id, vehicleId: vehicle }];
}
