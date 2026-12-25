import { useTranslation } from 'react-i18next';
import type { CosmosCardView } from '@arkham/engine';
import { cardParagraphs } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';

/**
 * What a card drawn from the Cosmos (`DecisionView.cosmos`) shows under its option in the tray of
 * drawn cards: the text it prints from the catalog, so the players read its "Cosmos –" instruction
 * and its price, and whether it can connect now. One that can't may still be picked, as the act
 * says "choose one": it goes back and `drawer` stays where they are, so the line says that (without a name when the screen knows no drawer).
 */
export function CosmosCardNote({ view, drawer }: { view: CosmosCardView; drawer?: string }) {
  const { t } = useTranslation();
  const text = useCardTexts(view.card.code)?.text;
  return (
    <>
      {text !== undefined && <div>{cardParagraphs(text)}</div>}
      <p data-connects={view.connects}>
        {view.connects
          ? t('decision.cosmosCard.connects')
          : drawer === undefined
            ? t('decision.cosmosCard.goesBackUnnamed')
            : t('decision.cosmosCard.goesBack', { investigator: drawer })}
      </p>
    </>
  );
}
