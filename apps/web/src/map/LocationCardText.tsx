import { useTranslation } from 'react-i18next';
import { sentences } from '@arkham/util';
import { sideTextOf } from '@arkham/carddata';
import type { CardFaceView, LocationView } from '@arkham/engine';
import { printedLength, printedText } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import { sideInPlay } from './LocationCard';

/**
 * What a location's card prints under its art, in the order the printed card has it: its traits,
 * then the game text of the side that shows from the card catalog (`useCardTexts`: the front's
 * once revealed, the back's before) with its abilities as paragraphs and its flavour under them,
 * and a revealed location's Victory last. The page in a map tile's lower part prints it at the
 * near level (`LocationTile`), and the phone's location mode as plain text in its sheet under the
 * location's name (`LocationContent`), where a card drawn small would be hard to read. Named for
 * assistive technology, since its text is the card's.
 */
export function LocationCardText({
  card,
  location,
}: {
  /** The location's card (`BoardView.cardFace`), whose code finds its text. */
  card: CardFaceView;
  location: LocationView;
}) {
  const { t } = useTranslation();
  const texts = useCardTexts(card.code);
  const text = sideTextOf(texts, sideInPlay(location));
  const victory = location.revealed ? location.victory : undefined;
  return (
    <section data-part="card-text" aria-label={t('map.cardText')}>
      {card.traits.length > 0 && <p data-part="traits">{sentences(card.traits)}</p>}
      {printedLength(text) > 0 && (
        <div
          data-part="text"
          data-length={printedLength(text) > LONG_PAGE_TEXT ? 'long' : undefined}
        >
          {printedText(text)}
        </div>
      )}
      {victory !== undefined && (
        <p data-part="victory">{t('map.victoryText', { points: victory })}</p>
      )}
    </section>
  );
}

/** How long a text may get before a tile's page sets it smaller, so it stays on the page. */
const LONG_PAGE_TEXT = 220;
