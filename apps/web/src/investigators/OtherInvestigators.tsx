import { useTranslation } from 'react-i18next';
import type { BoardView, InvestigatorId, InvestigatorView } from '@arkham/engine';
import { InvestigatorArt } from './InvestigatorArt';
import './other_investigators.css';

/**
 * The investigators whose panel is put away (`InvestigatorBar`), as small round portraits beside
 * the one shown: only one acts at a time, and a panel each would take the map's room. A tap brings
 * that investigator's panel to the front (`onShow`). A disc on the portrait counts the cards in
 * their threat area, enemies included, so nobody overlooks a fight. A portrait stands for its
 * panel when a token is dropped on it (`data-investigator`, `investigatorAt`). Nothing in a solo
 * game.
 */
export function OtherInvestigators({
  board,
  shown,
  onShow,
}: {
  board: BoardView;
  /** The investigator whose panel is open. */
  shown: InvestigatorId | undefined;
  onShow: (investigator: InvestigatorId) => void;
}) {
  const { t } = useTranslation();
  const others = board.investigators.filter(({ id }) => id !== shown);
  if (others.length === 0) return null;
  return (
    <nav aria-label={t('investigators.others')}>
      {others.map((investigator) => {
        const threats = threatsOf(board, investigator);
        return (
          <button
            key={investigator.id}
            type="button"
            data-investigator={investigator.id}
            data-status={investigator.status}
            data-initial={investigator.name.charAt(0)}
            aria-label={
              threats === 0
                ? t('investigators.show', { name: investigator.name })
                : t('investigators.showThreatened', { name: investigator.name, count: threats })
            }
            onClick={() => onShow(investigator.id)}
          >
            <InvestigatorArt image={investigator.image} />
            {threats > 0 && <data value={threats}>{threats}</data>}
          </button>
        );
      })}
    </nav>
  );
}

/** How many cards lie in the investigator's threat area, as `ThreatArea` shows them. */
function threatsOf(board: BoardView, { id }: InvestigatorView): number {
  return (
    board.cardsIn({ kind: 'threatArea', investigatorId: id }).length +
    board.enemiesEngagedWith(id).length
  );
}
