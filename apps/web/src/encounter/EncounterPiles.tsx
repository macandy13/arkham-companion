import { pursuitAreaOf } from '@arkham/engine';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type {
  BoardView,
  EncounterCardView,
  ScenarioDeckView,
  SecondEncounterPilesView,
} from '@arkham/engine';
import { encounterDeck, type PursuitArea } from '@arkham/engine';
import { Token } from '../screens/Token';
import { useCardPicture } from '../catalog/cardImages';
import { EncounterBack } from './EncounterBack';
import { useDeckLook } from './DeckLooks';
import { cardsLookedAt } from './looked_at';
import { EncounterDialog, type HeaderPileKind } from './EncounterDialog';
import { PileFan } from './PileFan';
import './encounter.css';

/**
 * What the header's piles share: the board they show and `onPutIntoPlay`, which lets the players choose
 * on the map where an enemy from a pile spawns or where a location from it goes. Their dialog
 * plays the open game's actions (`usePlay`).
 */
export interface PileProps {
  board: BoardView;
  onPutIntoPlay: (card: EncounterCardView) => void;
}

/**
 * The encounter deck in the header (`BoardView.encounter`): an upright card back (`EncounterBack`)
 * with the cards left on a round token on its medallion, like the agenda's doom, and its discard
 * pile fanned at its lower right corner (`HeaderPile`). While the players know its top cards from
 * the Draw tab (MF.21e, `useDeckLook`), the top one lies face up instead, with how many they
 * looked at, as a card turned over on the table stays so; the other decks (a second encounter deck,
 * a scenario deck) keep their looks in the dialog only and lie face down here. The deck opens the encounter dialog
 * (`EncounterDialog`) on its Draw tab, which draws with the open game's actions unless a step is
 * queued.
 */
export function EncounterPiles(props: PileProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { deckCount, deck } = props.board.encounter;
  const [look] = useDeckLook(encounterDeck);
  const known = cardsLookedAt(
    look,
    deck.map((card) => card.id),
  );
  const top = known.length > 0 ? deck[0] : undefined;
  return (
    <>
      <button type="button" data-card="encounter" onClick={() => setOpen(true)}>
        {top ? <FaceUpTop card={top} /> : <EncounterBack />}
        {top && <span data-part="looked">{t('encounter.looked', { count: known.length })}</span>}
        <Token
          kind="cards"
          count={deckCount}
          label={t('header.encounterDeckCount', { count: deckCount })}
        />
      </button>
      <HeaderPile pile="discard" {...props} />
      {open && <EncounterDialog {...props} start="deck" onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * The deck's top card face up in the header (`EncounterPiles`), named for screen readers, its
 * picture over the card art pattern until it loads or when it has none.
 */
function FaceUpTop({ card }: { card: EncounterCardView }) {
  const picture = useCardPicture(card.image);
  return (
    <span
      role="img"
      aria-label={card.name}
      data-part="top"
      data-picture={picture?.shown ? 'shown' : undefined}
    >
      {picture && (
        <img src={picture.url} alt="" onLoad={picture.onLoad} onError={picture.onError} />
      )}
    </span>
  );
}

/**
 * A scenario's second encounter deck (`SecondEncounterPilesView`, The Wages of Sin's Spectral
 * deck) beside the standard one, drawn the same way: an upright card back of its own with the cards
 * left on its token and its own discard pile fanned at its corner. The deck opens the encounter
 * dialog on its draw buttons, the pile on its cards.
 */
export function SecondEncounterPiles({
  second,
  ...props
}: PileProps & { second: SecondEncounterPilesView }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<'deck' | 'discard'>();
  const count = second.deck.length;
  const deckName = t(`encounterDecks.${second.name}.deck`);
  const discardName = t(`encounterDecks.${second.name}.discard`);
  const [top] = second.discard;
  return (
    <>
      <button
        type="button"
        data-card="encounter"
        data-encounter-deck={second.name}
        onClick={() => setOpen('deck')}
      >
        <EncounterBack deck={second.name} />
        <Token
          kind="cards"
          count={count}
          label={t('header.scenarioDeckCount', { count, deck: deckName })}
        />
      </button>
      <PileFan
        pile="secondDiscard"
        cards={second.discard}
        value={second.discard.length}
        label={
          top
            ? t('header.pileTop', {
                pile: discardName,
                count: second.discard.length,
                card: top.name,
              })
            : discardName
        }
        onOpen={() => setOpen('discard')}
      />
      {open && (
        <EncounterDialog
          {...props}
          start={open === 'deck' ? { secondDeck: second.name } : { secondDiscard: second.name }}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
}

/**
 * A deck of the scenario's own (`ScenarioDeckView`, The Midnight Masks' Cultist deck) in its own
 * header place beside the encounter deck, drawn the same way: an upright card back of its own with
 * the cards left on its token. A tap opens the encounter dialog on it, to draw, search or shuffle.
 */
export function ScenarioDeckPile({ deck, ...props }: PileProps & { deck: ScenarioDeckView }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const count = deck.cards.length;
  return (
    <>
      <button
        type="button"
        data-card="encounter"
        data-scenario-deck={deck.deck}
        onClick={() => setOpen(true)}
      >
        <EncounterBack deck={deck.deck} />
        <Token
          kind="cards"
          count={count}
          label={t('header.scenarioDeckCount', { count, deck: t(`scenarioDecks.${deck.deck}`) })}
        />
      </button>
      {open && (
        <EncounterDialog
          {...props}
          start={{ scenarioDeck: deck.deck }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/**
 * One of the header's piles fanned (`PileFan`): the encounter discard pile at the deck's corner,
 * the set-aside cards at the scenario card's, the cards beneath the act at the act's, the enemies
 * in the pursuit area (The Depths of Yoth) in their own slot, or the victory display in its own slot with the
 * victory points earned so far (`BoardView.victoryPoints`) on its disc and its vengeance so far
 * (`BoardView.vengeancePoints`) on a second one. A tap opens the encounter dialog on it.
 */
export function HeaderPile({ pile, ...props }: PileProps & { pile: HeaderPileKind }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { board } = props;
  const cards = board.encounter[pile] ?? [];
  const value = pile === 'victoryDisplay' ? board.victoryPoints : cards.length;
  const vengeance = pile === 'victoryDisplay' ? board.vengeancePoints : 0;
  const label = pileLabel(pile, cards, value, vengeance, t, pursuitAreaOf(board.encounter));
  return (
    <>
      <PileFan
        pile={pile}
        cards={cards}
        value={value}
        vengeance={vengeance}
        label={label}
        onOpen={() => setOpen(true)}
      />
      {open && <EncounterDialog {...props} start={pile} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * What a screen reader hears for a header pile: its name, its count or points, the top discard,
 * and the victory display's vengeance points while it has any.
 */
function pileLabel(
  pile: HeaderPileKind,
  cards: readonly EncounterCardView[],
  value: number,
  vengeance: number,
  t: TFunction,
  area: PursuitArea,
): string {
  switch (pile) {
    case 'discard': {
      const [top] = cards;
      return top
        ? t('header.encounterDiscardTop', { count: cards.length, card: top.name })
        : t('header.encounterDiscard');
    }
    case 'victoryDisplay': {
      const victory = t('header.victoryDisplay', { count: value });
      return vengeance > 0 ? t('header.victoryVengeance', { victory, count: vengeance }) : victory;
    }
    case 'setAside':
    case 'beneathAct':
    case 'nextToAct':
    case 'nextToAgenda':
      return t(`header.${pile}`, { count: value });
    case 'pursuit':
      return t(`header.${area}`, { count: value });
  }
}
