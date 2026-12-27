import { useTranslation } from 'react-i18next';
import type { BoardView, EncounterCardView } from '@arkham/engine';
import { Notice } from '../screens/Notice';

/**
 * One notice per location an Explore found (`EncounterPilesView.explored`), with Put into play,
 * which hands the location to the map pick (`onPutIntoPlay`). Such a location waits set aside, out
 * of sight, until the players place it, so the notice stays as long as that and has no OK: one
 * Done on the step's pages would leave the found location lost among the set-aside cards.
 */
export function ExploredLocationPrompts({
  board,
  onPutIntoPlay,
}: {
  board: BoardView;
  onPutIntoPlay: (card: EncounterCardView) => void;
}) {
  const { t } = useTranslation();
  return board.encounter.explored.map(({ card, explorer }) => (
    <Notice
      key={card.id}
      kicker={t('encounter.foundLabel')}
      actions={[{ label: t('encounter.move.putIntoPlay'), onClick: () => onPutIntoPlay(card) }]}
    >
      <p>
        {t('encounter.foundPrompt', { card: card.name, name: board.investigator(explorer).name })}
      </p>
    </Notice>
  ));
}
