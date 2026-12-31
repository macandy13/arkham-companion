import { useTranslation } from 'react-i18next';
import type { BoardView, InstanceId } from '@arkham/engine';
import { ActionButton, ActionGroup } from '../screens/ActionRow';
import { CardAdjustments } from '../screens/CardAdjustments';
import { CardReminders } from '../screens/CardReminders';
import { CardZoom } from '../screens/CardZoom';
import { usePlay } from '../screens/PlayContext';

/**
 * A vehicle's details (MC7.10b), opened from its plate on the map: its card, and for each
 * active investigator at its location a pill to get in, or out for one in it, which is the vehicle's
 * [fast] ability (`GameActions.enterVehicle`, `leaveVehicle`): free, and whoever's turn it is,
 * since a [fast] ability needs no turn. The engine refuses a second use in a round, a full vehicle
 * or one an investigator cannot enter, and says why. Under them the card's Adjust group, as for
 * any card on the table. `vehicle` is the vehicle's card id; the dialog closes once it has left
 * its location.
 */
export function VehicleDetails({
  board,
  location,
  vehicle,
  onClose,
}: {
  board: BoardView;
  location: InstanceId;
  vehicle: InstanceId;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const view = board.vehiclesAt(location).find(({ card }) => card.id === vehicle);
  if (!view) return null;
  const { card, passengers } = view;
  return (
    <CardZoom card={card} onClose={onClose}>
      <CardReminders board={board} cardId={card.id} />
      <footer>
        <ActionGroup title={t('vehicle.title')}>
          {board
            .investigatorsAt(location)
            .filter(({ status }) => status === 'active')
            .map(({ id, name }) => {
              const inIt = passengers.includes(id);
              return (
                <ActionButton
                  key={id}
                  icon="move"
                  actions={0}
                  caption={t(inIt ? 'vehicle.getOut' : 'vehicle.getIn', { investigator: name })}
                  name={t(inIt ? 'vehicle.getOutOf' : 'vehicle.getInto', {
                    investigator: name,
                    vehicle: card.name,
                  })}
                  disabled={busy}
                  onClick={() =>
                    void (inIt ? actions.leaveVehicle(id) : actions.enterVehicle(id, card.id))
                  }
                />
              );
            })}
        </ActionGroup>
        <ActionGroup title={t('cardActions.adjust')}>
          <CardAdjustments board={board} card={card} onDone={onClose} />
        </ActionGroup>
      </footer>
    </CardZoom>
  );
}
