import { useTranslation } from 'react-i18next';
import { assertNever } from '@arkham/util';
import type { BoardView, KeyPlace } from '@arkham/engine';
import { keyName } from '../tokens/keyName';

/**
 * The scenario's keys (MC8.12b, `BoardView.keys`) on the scenario page (`ScenarioDetails`), under
 * its chaos token rows and drawn like them: each key's token beside its name and where it is now,
 * set aside, on a card or with the investigator who controls it. The set-aside keys have no other
 * place on the screen, and the list lets the players see every key at once, which For the Greater
 * Good's act asks about ("if the investigators control the … keys"). None in a scenario without
 * keys.
 */
export function ScenarioKeys({ board }: { board: BoardView }) {
  const { t } = useTranslation();
  if (board.keys.length === 0) return null;
  const placeName = (place: KeyPlace): string => {
    switch (place.kind) {
      case 'setAside':
        return t('keys.setAside');
      case 'card':
        return t('keys.on', { card: board.cardFace(place.cardId).name });
      case 'investigator':
        return t('keys.controlledBy', {
          investigator: board.investigator(place.investigatorId).name,
        });
      default:
        return assertNever(place);
    }
  };
  return (
    <ul aria-label={t('keys.title')}>
      {board.keys.map(({ key, place }) => (
        <li key={key} data-chaos-token={key}>
          <span aria-hidden="true" />
          <p>{t('keys.row', { key: keyName(key, t), place: placeName(place) })}</p>
        </li>
      ))}
    </ul>
  );
}
