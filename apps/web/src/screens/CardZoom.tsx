import { useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { sentences } from '@arkham/util';
import { printedSideOf, type ShownCard } from '../catalog/cardFace';
import { useCardPicture } from '../catalog/cardImages';
import { printedLength, printedText } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import { arkhamDbCardPage, sideTextOf, type CardSide } from '@arkham/carddata';
import { loadSettings } from '../settings/settings';
import { useBackCloses } from './useBackCloses';
import './card_zoom.css';
import { ModalDialog } from './ModalDialog';
import { TurnCorner, useCardTurn } from './useCardTurn';

/**
 * One card picked up to read (`ShownCard`), as an information screen like ArkhamDB's card page:
 * the picture of the side shown, upright as big as a zoomed card (a hatched frame until it has
 * loaded, and for good without one), the arrow in its corner that turns a card with a back over (`TurnCorner`), asking first
 * where that side would spoil the story (`useCardTurn`), and under it
 * what that side prints as plain text from the card catalog (`useCardTexts`): its name, type and
 * traits, its game and flavour text, and a link to the card's ArkhamDB page in the card language
 * (`arkhamDbCardPage`) for its FAQ and reviews. Upright also on a phone, whose screen may turn
 * with it, so a wide card fits the screen's width and the text below says what it prints. It
 * opens from the card shell's card (`CardDialog`), from the cards attached to a location or an
 * enemy, from a pile's chosen card, and on a phone from the expanded agenda and act, the
 * location mode's card and the investigator's whole card (MF.5d); reading it changes nothing in
 * the game, so the only actions it offers are the caller's (`children`: an attached card's
 * Discard). A native modal `<dialog>` brings focus trapping and Escape. On a phone it fills the
 * screen and the back gesture closes it too (`useBackCloses`). It is drawn straight on the board
 * (`#board`), not inside what it opens from, so the styles of that place stay out of it.
 */
export function CardZoom({
  card,
  side: firstSide = 'front',
  onClose,
  children,
}: {
  card: ShownCard;
  /**
   * The side the card is in play on, which it opens on: the back for an advancing agenda's or
   * act's (`ReverseSidePage`) and an unrevealed location's.
   */
  side?: CardSide;
  onClose: () => void;
  /** What the players can do with the card, under it (Discard for an attached card). */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const close = useBackCloses(onClose);
  const { side, turn, question } = useCardTurn(card, firstSide);
  const picture = useCardPicture(side === 'front' ? card.image : card.backImage);
  const printed = printedSideOf(card, side);
  const text = sideTextOf(useCardTexts(printed.code), printed.side);

  const page = card.code && arkhamDbCardPage(card.code, loadSettings().cardLanguage);

  const zoom = (
    <ModalDialog aria-labelledby={titleId} onCancel={close} data-dialog="card-zoom">
      <button type="button" data-icon="close" aria-label={t('cardZoom.close')} onClick={close} />
      <figure data-card={printed.type} data-picture={picture?.shown ? 'shown' : undefined}>
        {picture && (
          <img
            src={picture.url}
            alt={t(`cardZoom.picture.${side}`, { name: card.name })}
            onLoad={picture.onLoad}
            onError={picture.onError}
          />
        )}
        {card.backImage !== undefined && <TurnCorner turned={side !== firstSide} onTurn={turn} />}
      </figure>
      <article>
        <hgroup>
          <h2 id={titleId}>{printed.name}</h2>
          <p>
            {[
              t(`cardZoom.type.${printed.type}`),
              printed.code === card.code && sentences(card.traits),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </hgroup>
        {printedLength(text) > 0 && (
          <div data-part="text">
            {printedText(text, {
              flavorFirst: printed.type === 'agenda' || printed.type === 'act',
            })}
          </div>
        )}
        {page && (
          <a href={page} target="_blank" rel="noopener noreferrer">
            {t('cardZoom.arkhamDb')}
          </a>
        )}
      </article>
      {children}
      {question}
    </ModalDialog>
  );
  // Outside the play screen (a component test) there is no board, so it stays where it is.
  const board = document.getElementById('board');
  return board ? createPortal(zoom, board) : zoom;
}
