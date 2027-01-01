import { cardStats, type EngineContext } from './cards';
import type { ChooseDriver, EnterVehicle, LeaveVehicle, MoveInvestigator } from './commands';
import type { DriverChosen, Event, VehicleLeft } from './events';
import type { InstanceId, InvestigatorId } from './ids';
import { floodLevelOf, type FloodLevel } from './flood';
import { activeInvestigator, activeInvestigators, findInvestigator } from './investigators';
import { cardsInZone, requireCard } from './lookup';
import { CommandRejected } from './rejection';
import { requireNotRestrictedFor } from './restrictions';
import type { CardInstance, GameState, Investigator } from './state';
import { atLocation } from './zone';

/** The vehicles (`CardStats.vehicle`) at the location `locationId`. */
export function vehiclesAt(
  ctx: EngineContext,
  state: GameState,
  locationId: InstanceId,
): InstanceId[] {
  return cardsInZone(state, atLocation(locationId)).filter(
    (cardId) => cardStats(ctx.cards, requireCard(state.cards, cardId).code).vehicle !== undefined,
  );
}

/** The active investigators in the vehicle `vehicleId`, in seat order. */
function passengersOf(state: GameState, vehicleId: InstanceId): Investigator[] {
  return activeInvestigators(state).filter((inv) => inv.vehicle === vehicleId);
}

/**
 * `EnterVehicle`: the investigator gets into a vehicle at their location, a card effect taking them
 * out of the one they are in first. See the command for what it rejects.
 */
export function handleEnterVehicle(
  ctx: EngineContext,
  state: GameState,
  cmd: EnterVehicle,
): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const vehicle = requireCard(state.cards, cmd.vehicleId);
  const stats = cardStats(ctx.cards, vehicle.code).vehicle;
  if (stats === undefined || vehicle.zone.kind !== 'atLocation')
    throw new CommandRejected({ code: 'notAVehicle', cardId: vehicle.id });
  if (vehicle.zone.locationId !== investigator.locationId)
    throw new CommandRejected({
      code: 'vehicleElsewhere',
      investigatorId: investigator.id,
      vehicleId: vehicle.id,
    });
  if (investigator.vehicle === vehicle.id)
    throw new CommandRejected({
      code: 'alreadyInVehicle',
      investigatorId: investigator.id,
      vehicleId: vehicle.id,
    });
  requireNotRestrictedFor(ctx, state, investigator.id, 'enter', 'vehicles');
  if (stats.limit !== undefined && passengersOf(state, vehicle.id).length >= stats.limit)
    throw new CommandRejected({ code: 'vehicleFull', vehicleId: vehicle.id, limit: stats.limit });
  if (cmd.ability) {
    requireStopped(ctx, vehicle);
    requireAbilityUnused(state, investigator);
    if (investigator.vehicle !== undefined)
      throw new CommandRejected({
        code: 'inAnotherVehicle',
        investigatorId: investigator.id,
        vehicleId: investigator.vehicle,
      });
  }
  const ability = cmd.ability ? { ability: true as const } : {};
  const left: VehicleLeft[] =
    investigator.vehicle === undefined
      ? []
      : [{ type: 'VehicleLeft', investigatorId: investigator.id, vehicleId: investigator.vehicle }];
  // Whoever gets into an empty car drives it until they leave it, so a second one in changes
  // nothing; the setup's choice among two who board together is the players' (`ChooseDriver`).
  const drives: DriverChosen[] =
    stats.driven && passengersOf(state, vehicle.id).length === 0
      ? [{ type: 'DriverChosen', vehicleId: vehicle.id, investigatorId: investigator.id }]
      : [];
  return [
    ...left,
    { type: 'VehicleEntered', investigatorId: investigator.id, vehicleId: vehicle.id, ...ability },
    ...drives,
  ];
}

/**
 * `LeaveVehicle`: the investigator gets out of their vehicle; a card effect's leave of one in no
 * vehicle does nothing, the [fast] ability's is rejected.
 */
export function handleLeaveVehicle(
  ctx: EngineContext,
  state: GameState,
  cmd: LeaveVehicle,
): VehicleLeft[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (investigator.vehicle === undefined) {
    if (!cmd.ability) return [];
    throw new CommandRejected({ code: 'notInVehicle', investigatorId: investigator.id });
  }
  if (cmd.ability) {
    requireStopped(ctx, requireCard(state.cards, investigator.vehicle));
    requireAbilityUnused(state, investigator);
  }
  return [
    {
      type: 'VehicleLeft',
      investigatorId: investigator.id,
      vehicleId: investigator.vehicle,
      ...(cmd.ability && { ability: true as const }),
    },
  ];
}

/**
 * A running car: "Investigators cannot enter or leave it" (Horror in High Gear), read against the
 * Vehicles rule's [fast] ability. The setup still boards them, as "Each vehicle begins play with
 * its (Running) side faceup" and "Each investigator begins play in the vehicle they chose to
 * board" (a card effect, `EnterVehicle` without `ability`); no card in the scenario puts anyone
 * into a car or takes them out otherwise.
 */
function requireStopped(ctx: EngineContext, vehicle: CardInstance): void {
  if (cardStats(ctx.cards, vehicle.code).vehicle?.running)
    throw new CommandRejected({ code: 'vehicleRunning', vehicleId: vehicle.id });
}

/**
 * The driver of the car `vehicleId` (`CardStats.vehicle.driven`): the investigator who got into it
 * empty or whom the players chose (`CardInstance.driver`) while they are in it, else the one left
 * in it, so "there must always be a driver for each vehicle with at least one investigator in it"
 * holds: with the cars' limit of 2 a driver who leaves or is eliminated leaves exactly the one
 * choice the rule asks for. Absent for an empty car and for a vehicle without drivers.
 */
export function driverOf(
  ctx: EngineContext,
  state: GameState,
  vehicleId: InstanceId,
): InvestigatorId | undefined {
  const vehicle = state.cards[vehicleId];
  if (!vehicle || !cardStats(ctx.cards, vehicle.code).vehicle?.driven) return undefined;
  const passengers = passengersOf(state, vehicleId);
  return (passengers.find(({ id }) => id === vehicle.driver) ?? passengers[0])?.id;
}

/** `ChooseDriver`: the vehicle must be a car with a driver, and the investigator in it. */
export function handleChooseDriver(
  ctx: EngineContext,
  state: GameState,
  cmd: ChooseDriver,
): DriverChosen[] {
  const vehicle = requireCard(state.cards, cmd.vehicleId);
  if (!cardStats(ctx.cards, vehicle.code).vehicle?.driven)
    throw new CommandRejected({ code: 'notDriven', vehicleId: vehicle.id });
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (investigator.vehicle !== cmd.vehicleId)
    throw new CommandRejected({
      code: 'notInThatVehicle',
      investigatorId: investigator.id,
      vehicleId: cmd.vehicleId,
    });
  return [{ type: 'DriverChosen', vehicleId: cmd.vehicleId, investigatorId: investigator.id }];
}

/** The Vehicles rule: "Each investigator may perform this ability only once each round." */
function requireAbilityUnused(state: GameState, investigator: Investigator): void {
  if (investigator.vehicleAbilityRound === state.meta.round)
    throw new CommandRejected({ code: 'vehicleAbilityUsed', investigatorId: investigator.id });
}

/**
 * The moves of the investigators in `vehicle` as it moves to `to`: "As a vehicle moves from one
 * location to another, all investigators in the vehicle also move with the vehicle". Each is a
 * move of its own (`MoveInvestigator.inVehicle`), so it reveals the location and opens "after you
 * enter" like any move. Ignoring connections, as the vehicle's own move already went along one.
 */
export function passengerMoves(
  state: GameState,
  vehicle: CardInstance,
  to: InstanceId,
): MoveInvestigator[] {
  return passengersOf(state, vehicle.id).map((inv) => ({
    type: 'MoveInvestigator',
    investigatorId: inv.id,
    to,
    ignoreConnections: true,
    inVehicle: vehicle.id,
  }));
}

/**
 * Each investigator in `vehicle` gets out as it leaves its location for anything but another
 * location (`MoveCard` out of play, into a play area): they stay where they are.
 */
export function passengersLeave(state: GameState, vehicle: CardInstance): VehicleLeft[] {
  return passengersOf(state, vehicle.id).map((inv) => ({
    type: 'VehicleLeft',
    investigatorId: inv.id,
    vehicleId: vehicle.id,
  }));
}

/**
 * The flood level of `investigatorId`'s location as it counts for them: unflooded while they sit in
 * a vehicle that keeps them dry (the Fishing Vessel's "While you are in this vehicle, treat your
 * location as if it were unflooded", `CardStats.vehicle.keepsDry`), else the location's own level.
 * Unflooded for an investigator at no location.
 */
export function floodLevelFor(
  ctx: EngineContext,
  state: GameState,
  investigatorId: InvestigatorId,
): FloodLevel {
  const investigator = findInvestigator(state, investigatorId);
  const vehicle =
    investigator?.vehicle === undefined ? undefined : state.cards[investigator.vehicle];
  if (vehicle && cardStats(ctx.cards, vehicle.code).vehicle?.keepsDry) return 'unflooded';
  const location =
    investigator?.locationId === undefined ? undefined : state.cards[investigator.locationId];
  return location ? floodLevelOf(location) : 'unflooded';
}
