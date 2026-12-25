import { useId, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { sentences } from '@arkham/util';
import type { ShownCard } from '../catalog/cardFace';
import { useCardPicture } from '../catalog/cardImages';
import { printedLength, printedText } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import { sideTextOf } from '@arkham/carddata';
import { TreacheryCard } from '../treacheries/TreacheryCard';
import { useBackCloses } from './useBackCloses';
import './card_zoom.css';
import { ModalDialog } from './ModalDialog';

/**
 * One card picked up to read (`ShownCard`), as big as a zoomed card: a treachery's front drawn
 * as its card (`TreacheryCard`); any other card or side as its picture once it has loaded, and
 * under the picture, for a card without one or until it loads, what the card data says of it in
 * our own frame: its name, type and traits, and the game and flavour text that side prints, from
 * the card catalog (`useCardTexts`). A card with a back turns over with a button. It
 * opens from the card shell's card (`CardDialog`), from the cards attached to a location or an
 * enemy, from a pile's chosen card, and on a phone from the expanded agenda and act, the
 * location mode's card and the investigator's whole card (MF.5d); reading it changes nothing in the game, so the only actions it offers are the caller's
 * (`children`: an attached card's Discard). A native modal
 * `<dialog>` brings focus trapping and Escape. On a phone it fills the screen and the back
 * gesture closes it too (`useBackCloses`). It is drawn straight on the board (`#board`), not
 * inside what it opens from, so the styles of that place stay out of it: opened from the
 * header's agenda, act or scenario card, the header's own card rules once shrank it to the
 * header's height and hid its picture, which left an empty dialog.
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
  const close = useBackCloses(onClose);
  const [side, setSide] = useState<'front' | 'back'>('front');
  const picture = useCardPicture(side === 'front' ? card.image : card.backImage);
  const texts = useCardTexts(card.code);
  const text = sideTextOf(texts, side);

  const zoom = (
    <ModalDialog aria-labelledby={titleId} onCancel={close} data-dialog="card-zoom">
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
          {printedLength(text) > 0 && (
            <div data-part="text">
              {printedText(text, { flavorFirst: card.type === 'agenda' || card.type === 'act' })}
            </div>
          )}
        </article>
      )}
      {card.backImage !== undefined && (
        <button type="button" onClick={() => setSide(side === 'front' ? 'back' : 'front')}>
          {t(side === 'front' ? 'cardZoom.showBack' : 'cardZoom.showFront')}
        </button>
      )}
      {children}
    </ModalDialog>
  );
  // Outside the play screen (a component test) there is no board, so it stays where it is.
  const board = document.getElementById('board');
  return board ? createPortal(zoom, board) : zoom;
}
