import type { CardImagePath, InstanceId } from '@arkham/engine';
import { useCardPicture } from '../catalog/cardImages';
import type { HeaderPileKind } from './EncounterDialog';

/** How many of a pile's top cards the header fans out; more would crowd the corner it sits in. */
const FANNED_CARDS = 3;

/**
 * A pile in the header as a small fan of its top cards, slightly turned against each other like a
 * pile on the table, with `value` on a disc: the encounter discard pile at the deck's lower right
 * corner and the set-aside cards at the scenario card's (their card counts), or the victory display
 * in its own slot (the victory points earned, which cleared locations add to even while it is
 * empty). Without cards or a value, it is only the dashed outline of a card, and opens nothing,
 * as a dialog would only say it is empty; the victory display with points from cleared locations
 * alone still opens, on the list of those locations. The victory display carries its vengeance
 * points (The Forgotten Age) on a second disc at its other corner while it has any (`vengeance`).
 * A tap opens the encounter dialog on the pile (`onOpen`).
 */
export function PileFan({
  pile,
  cards,
  value,
  vengeance = 0,
  label,
  onOpen,
}: {
  /**
   * Names the pile for the styles; `secondDiscard` is the second encounter deck's discard pile,
   * `attached` the cards attached to the agenda or act (`AttachedPile`).
   */
  pile: HeaderPileKind | 'secondDiscard' | 'attached';
  cards: readonly FannedCardView[];
  value: number;
  /** The victory display's vengeance points so far (`BoardView.vengeancePoints`); 0 shows none. */
  vengeance?: number;
  label: string;
  onOpen: () => void;
}) {
  const fanned = cards.slice(0, FANNED_CARDS).reverse();
  return (
    <button
      type="button"
      aria-label={label}
      data-pile={pile}
      disabled={cards.length === 0 && value === 0 && vengeance === 0}
      onClick={onOpen}
    >
      {fanned.length > 0 && (
        <ul>
          {fanned.map((card) => (
            <FannedCard key={card.id} card={card} />
          ))}
        </ul>
      )}
      {(fanned.length > 0 || value > 0) && <data value={value}>{value}</data>}
      {vengeance > 0 && (
        <data data-part="vengeance" value={vengeance}>
          {vengeance}
        </data>
      )}
    </button>
  );
}

/** What a fanned card needs of an encounter card or a card in play: its id and its picture. */
interface FannedCardView {
  id: InstanceId;
  image?: CardImagePath;
}

/** One fanned card: its picture, over the card art pattern until it loads or when it has none. */
function FannedCard({ card }: { card: FannedCardView }) {
  const picture = useCardPicture(card.image);
  return (
    <li data-picture={picture?.shown ? 'shown' : undefined}>
      {picture && (
        <img src={picture.url} alt="" onLoad={picture.onLoad} onError={picture.onError} />
      )}
    </li>
  );
}
