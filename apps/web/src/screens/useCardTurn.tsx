import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CardSide } from '@arkham/carddata';
import type { CardType } from '@arkham/engine';
import type { ShownCard } from '../catalog/cardFace';
import { ConfirmDialog } from './ConfirmDialog';

/**
 * Whether the side of a `type` card opposite the one in play (`shown`) is one the players must not
 * see yet: an agenda's or act's back, which tells what happens when it advances, and an
 * unrevealed location's revealed side. The other way round (an advancing agenda's front, a
 * revealed location's back) they have seen already.
 */
export function hidesNextSide(type: CardType, shown: CardSide): boolean {
  switch (type) {
    case 'agenda':
    case 'act':
      return shown === 'front';
    case 'location':
    case 'enemy_location':
      return shown === 'back';
    default:
      return false;
  }
}

/** What `useCardTurn` gives a view that shows one side of a card at a time. */
interface CardTurn {
  /** The side it shows now. */
  side: CardSide;
  /** Turns the card to its other side, asking first where that side would spoil the story. */
  turn: () => void;
  /** The question `turn` asked, while it waits for an answer; the view renders it. */
  question: ReactNode;
}

/**
 * The side a card view shows (`CardZoom`, a dialog's whole card), starting on `firstSide`, the
 * side the card is in play on; a dialog without a card (`card` undefined) never turns. Turning it to a side the players must not see yet
 * (`hidesNextSide`) asks first, so a slip of the finger never spoils what comes next; once they
 * said yes, the view turns back and forth freely until it closes. Looking changes nothing in the
 * game: turning the card over for real is the Turn over or Reveal action.
 */
export function useCardTurn(card: ShownCard | undefined, firstSide: CardSide): CardTurn {
  const { t } = useTranslation();
  const [side, setSide] = useState<CardSide>(firstSide);
  const [asking, setAsking] = useState(false);
  const [allowed, setAllowed] = useState(
    card === undefined || !hidesNextSide(card.type, firstSide),
  );
  const other: CardSide = side === 'front' ? 'back' : 'front';
  const turn = () => {
    if (other !== firstSide && !allowed) setAsking(true);
    else setSide(other);
  };
  const question = asking && card && (
    <ConfirmDialog
      kicker={t(`cardZoom.type.${card.type}`)}
      title={t('cardZoom.spoiler.title', { name: card.name })}
      confirmLabel={t('cardZoom.showBack')}
      onConfirm={() => {
        setAsking(false);
        setAllowed(true);
        setSide(other);
      }}
      onCancel={() => setAsking(false)}
    >
      <p>
        {t(
          `cardZoom.spoiler.${card.type === 'agenda' || card.type === 'act' ? 'back' : 'revealed'}`,
        )}
      </p>
    </ConfirmDialog>
  );
  return { side, turn, question };
}
