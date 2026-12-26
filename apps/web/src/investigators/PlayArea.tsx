import { useTranslation } from 'react-i18next';
import type { BoardView, CardFaceView, InvestigatorView } from '@arkham/engine';
import { SmallCard } from './ThreatArea';

/**
 * The cards an investigator controls (their `playArea` zone, `InvestigatorView.controls`) that
 * print neither health nor sanity (those are `AllyRows`), as a row of small cards under their card, as they lie beside it
 * on the table; a tap on one opens it on the card shell (`SmallCard`). Nothing while they control none.
 */
export function PlayArea({
  board,
  investigator,
  cards,
}: {
  board: BoardView;
  /** Who controls the cards. */
  investigator: InvestigatorView;
  cards: readonly CardFaceView[];
}) {
  const { t } = useTranslation();
  if (cards.length === 0) return null;
  return (
    <ul aria-label={t('investigators.playArea')}>
      {cards.map((card) => (
        <SmallCard key={card.id} heldIn="playArea" owner={investigator} board={board} card={card} />
      ))}
    </ul>
  );
}
