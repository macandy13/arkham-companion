import { requireLocationInPlay } from './board';
import type { CaptureInvestigator, FreeInvestigator } from './commands';
import type { EnemyDisengaged, Event, InvestigatorCaptured, VehicleLeft } from './events';
import { activeInvestigator } from './investigators';
import { cardsInZone } from './lookup';
import type { GameState } from './state';

/**
 * `CaptureInvestigator`: the investigator's engaged enemies stay at their old location, disengaged,
 * they leave their vehicle, and they are placed at the location, captured.
 */
export function handleCaptureInvestigator(state: GameState, cmd: CaptureInvestigator): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const location = requireLocationInPlay(state, cmd.locationId);
  const from = investigator.locationId;
  const disengaged: EnemyDisengaged[] =
    from === undefined
      ? []
      : cardsInZone(state, { kind: 'engaged', investigatorId: investigator.id }).map((enemyId) => ({
          type: 'EnemyDisengaged',
          enemyId,
          locationId: from,
        }));
  const left: VehicleLeft[] =
    investigator.vehicle === undefined
      ? []
      : [{ type: 'VehicleLeft', investigatorId: investigator.id, vehicleId: investigator.vehicle }];
  const captured: InvestigatorCaptured = {
    type: 'InvestigatorCaptured',
    investigatorId: investigator.id,
    locationId: location.id,
  };
  return [...disengaged, ...left, captured];
}

/** `FreeInvestigator`: a captured investigator is captured no longer; nothing for a free one. */
export function handleFreeInvestigator(state: GameState, cmd: FreeInvestigator): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  return investigator.captured
    ? [{ type: 'InvestigatorFreed', investigatorId: investigator.id }]
    : [];
}
