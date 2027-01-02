import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CardSide } from '@arkham/carddata';
import type { CardType } from '@arkham/engine';
import { assertNever } from '@arkham/util';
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
    // A player card's or an enemy's other side is no secret of the scenario's.
    case 'investigator':
    case 'asset':
    case 'event':
    case 'skill':
    case 'treachery':
    case 'enemy':
    case 'story':
    case 'scenario':
    case 'key':
      return false;
    default:
      return assertNever(type);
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

/** What `useCardTurn` keeps while its view is open, for the side in play it opened on (`inPlay`). */
interface TurnState {
  inPlay: CardSide;
  side: CardSide;
  /** Whether the spoiler question is open. */
  asking: boolean;
  /** Whether the players may look at the other side without being asked (again). */
  allowed: boolean;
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
  const fresh = (): TurnState => ({
    inPlay: firstSide,
    side: firstSide,
    asking: false,
    allowed: card === undefined || !hidesNextSide(card.type, firstSide),
  });
  const [kept, setState] = useState<TurnState>(fresh);
  // The side in play may change while the view is open (Reveal in the location's details): the
  // view then starts over on the new side, as if it had just opened.
  const state = kept.inPlay === firstSide ? kept : fresh();
  const { side, asking, allowed } = state;
  const other: CardSide = side === 'front' ? 'back' : 'front';
  const turn = () => {
    if (other !== firstSide && !allowed) setState({ ...state, asking: true });
    else setState({ ...state, side: other });
  };
  const question = asking && card && (
    <ConfirmDialog
      kicker={t(`cardZoom.type.${card.type}`)}
      title={t('cardZoom.spoiler.title', { name: card.name })}
      confirmLabel={t('cardZoom.showBack')}
      onConfirm={() => setState({ ...state, asking: false, allowed: true, side: other })}
      onCancel={() => setState({ ...state, asking: false })}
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

/**
 * The dog-eared lower right corner of a card that turns it to its other side and back, as one
 * turns a page (`useCardTurn`), in a dialog's whole card and the card zoom; named for assistive
 * technology by what a tap shows.
 */
export function TurnCorner({ turned, onTurn }: { turned: boolean; onTurn: () => void }) {
  const { t } = useTranslation();
  const label = t(turned ? 'cardZoom.showFront' : 'cardZoom.showBack');
  return (
    <button
      type="button"
      data-part="turn"
      data-icon="turnOver"
      aria-label={label}
      title={label}
      onClick={onTurn}
    />
  );
}
