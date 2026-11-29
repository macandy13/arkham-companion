import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { sentences } from '@arkham/util';
import type { ShownCard } from '../catalog/cardFace';
import { useCardPicture } from '../catalog/cardImages';
import { cardParagraphs } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import { TreacheryCard } from '../treacheries/TreacheryCard';
import { useBackCloses } from './useBackCloses';
import './card_zoom.css';

/**
 * One card picked up to read (`ShownCard`), as big as a zoomed card: a treachery's front drawn
 * as its card (`TreacheryCard`); any other card or side as its picture once it has loaded, and
 * under the picture, for a card without one or until it loads, what the card data says of it in
 * our own frame: its name, type and traits, and the game text that side prints, from the card
 * catalog (`useCardTexts`). A card with a back turns over with a button. It
 * opens from the card shell's card (`CardDialog`) and from the cards attached to a location or an
 * enemy; reading it changes nothing in the game, so the only actions it offers are the caller's
 * (`children`: an attached card's Discard). A native modal
 * `<dialog>` brings focus trapping and Escape. On a phone it fills the screen and the back
 * gesture closes it too (`useBackCloses`).
 */
export function CardZoom({
  card,
  onClose,
  children,
}: {
  card: ShownCard;
  onClose: () => void;
  /** What the players can do with the card, under it (Discard for an attached card). */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const close = useBackCloses(onClose);
  const [side, setSide] = useState<'front' | 'back'>('front');
  const picture = useCardPicture(side === 'front' ? card.image : card.backImage);
  const texts = useCardTexts(card.code);
  const text = side === 'front' ? texts?.text : texts?.backText;

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // React passes `cancel` on to the dialogs around it, and Escape here closes only the zoom.
        event.stopPropagation();
        close();
      }}
      data-dialog="card-zoom"
    >
      <button type="button" data-icon="close" aria-label={t('cardZoom.close')} onClick={close} />
      {card.type === 'treachery' && side === 'front' ? (
        <TreacheryCard card={card} titleId={titleId} />
      ) : (
        <article data-card={card.type} data-picture={picture?.shown ? 'shown' : undefined}>
          {picture && (
            <img
              src={picture.url}
              alt={t(`cardZoom.picture.${side}`, { name: card.name })}
              onLoad={picture.onLoad}
              onError={picture.onError}
            />
          )}
          <h2 id={titleId}>{card.name}</h2>
          <p>{t(`cardZoom.type.${card.type}`)}</p>
          {card.traits.length > 0 && <p>{sentences(card.traits)}</p>}
          {text && <div data-part="text">{cardParagraphs(text)}</div>}
        </article>
      )}
      {card.backImage !== undefined && (
        <button type="button" onClick={() => setSide(side === 'front' ? 'back' : 'front')}>
          {t(side === 'front' ? 'cardZoom.showBack' : 'cardZoom.showFront')}
        </button>
      )}
      {children}
    </dialog>
  );
}
