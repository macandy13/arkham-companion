import { useTranslation } from 'react-i18next';
import type { BoardView, InvestigatorId, ResolvingCardView } from '@arkham/engine';
import { cardParagraphs } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import './encounter.css';

/**
 * What the decision dialog says of the encounter card being resolved (`BoardView.resolving`), whose
 * revelation opened it: the card's text from the catalog, so the players read what it asks and
 * what failing costs, a badge per keyword (surge, peril, …), and whom it was drawn for when that
 * is not the investigator who decides. The card's name is in the dialog's title and the decider
 * in its kicker, so neither is said again here; the card itself stands beside the page
 * (`DecisionView.card`).
 */
export function ResolvingCard({
  board,
  card,
  decider,
}: {
  board: BoardView;
  card: ResolvingCardView;
  /** The investigator who answers the decision (`DecisionView.for`), named in the kicker. */
  decider: InvestigatorId | undefined;
}) {
  const { t } = useTranslation();
  const text = useCardTexts(card.code)?.text;
  const drawnForSomeoneElse = card.drawnBy !== undefined && card.drawnBy !== decider;
  return (
    <section data-part="resolving">
      {text !== undefined && (
        <section aria-label={t('decision.cardText')}>{cardParagraphs(text)}</section>
      )}
      {card.keywords.length > 0 && (
        <ul aria-label={t('encounter.keywords')}>
          {card.keywords.map(({ name }) => (
            <li key={name} data-keyword={name}>
              {t(`keyword.${name}`)}
            </li>
          ))}
        </ul>
      )}
      {drawnForSomeoneElse && card.drawnBy !== undefined && (
        <p>{t('encounter.drawnFor', { name: board.investigator(card.drawnBy).name })}</p>
      )}
    </section>
  );
}
