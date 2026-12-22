import {
  createContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import type { CardFaceView, CardType, InvestigatorView } from '@arkham/engine';
import type { ShownCard } from '../catalog/cardFace';
import { useCardPicture } from '../catalog/cardImages';
import { InvestigatorArt } from '../investigators/InvestigatorArt';
import { CardZoom } from './CardZoom';
import { PageTurnContext, type PageTurner, type TurnedPageHeading } from './TurnedPage';
import './card_dialog.css';

/**
 * Where a part of the page can put cards tucked under the page's edge, half outside it
 * (`data-part='tucked'`, after the `<article>`): the attached-card fan (`AttachedCards`, ME.31b).
 * Inside the article they would be cut off by its scrolling, so they go to this sibling through
 * a portal; null outside a card dialog (the phone's location mode), where they stay in place.
 */
export const TuckedCardsContext = createContext<HTMLElement | null>(null);

/** The cards printed sideways, which stand over the page rather than beside it. */
const LANDSCAPE: ReadonlySet<CardType> = new Set<CardType>(['agenda', 'act', 'investigator']);

/**
 * The shell of every dialog about a card, in the game and the investigator picker (MD.2a, the
 * design language's "card beside the page"): a modal `<dialog>` holding the card it is about and a
 * page of the guide with the title, its kicker and the dialog's own content (`children`). On a
 * tablet the card stands beside the page, a sideways card (agenda, act, investigator) over it;
 * without a card, the investigator who acts (`actor`) stands large over the page instead, and with
 * one they sit small in the kicker. On a phone held upright the
 * page is a sheet along the bottom with the card peeking out beside its title (card_dialog.css).
 * The card is a button that opens it whole (`CardZoom`), since on a phone only its top shows.
 * The cards of the decisions that wait after this one (`waiting`, the next enemies to attack) fan
 * out behind it, and a card just drawn (`justDrawn`) deals in.
 * Opening and closing stay the caller's: the shell opens as a modal when it mounts and passes on
 * `cancel` (Escape), so a dialog that must be answered can refuse it; one the players may leave
 * gets an × (`onClose`), and one that must be answered can be lowered out of the board's way
 * (`lowered`, `onLower`), so the players can correct the board on the game screen or pick a
 * location on the map first. The caller keeps whether it is lowered, since picking on the map
 * lowers it too.
 * A control on the page that needs a page of its own (Remind, MI.6c) turns the page to it
 * (`TurnedPage`) instead of opening a dialog over this one: its title takes the heading's place,
 * the rest of the page hides, the card stays beside it, and Escape turns back.
 */
export function CardDialog({
  name,
  card,
  drawn,
  justDrawn = false,
  waiting = [],
  actor,
  kicker,
  title,
  subtitle,
  onCancel,
  onClose,
  lowered = false,
  onLower,
  children,
}: {
  /** The dialog's `data-dialog`, which its own stylesheet styles its content by. */
  name: string;
  card?: ShownCard;
  /**
   * The card drawn in place of its picture, when the dialog has a drawing of it that lays the
   * picture over itself once loaded (an enemy's `EnemyCard`, a location's `LocationCard`), so it reads offline too.
   */
  drawn?: ReactNode;
  /** Whether `card` was just drawn, so it deals in (card_dialog.css) rather than standing there. */
  justDrawn?: boolean;
  /** The cards behind `card`, next first (`DecisionView.waiting`). */
  waiting?: readonly CardFaceView[];
  actor?: InvestigatorView;
  kicker?: ReactNode;
  title: ReactNode;
  /** A line under the title that belongs to it, as a card's subtitle does (an investigator's). */
  subtitle?: ReactNode;
  onCancel: (event: SyntheticEvent<HTMLDialogElement>) => void;
  /** For a dialog the players may leave: the × in the page's corner. */
  onClose?: () => void;
  /** Whether the dialog is lowered to a strip along the bottom, where the board takes taps. */
  lowered?: boolean;
  /**
   * For a dialog that must be answered but leaves the board in reach (a decision): its grab handle
   * asks to lower it, or to raise it again when it is `lowered`.
   */
  onLower?: (lowered: boolean) => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    // A modal makes the board inert, so a lowered dialog is shown as a plain one instead.
    if (element.open) element.close();
    if (lowered) element.show();
    else element.showModal();
  }, [lowered]);
  const [zoomed, setZoomed] = useState(false);
  const [tucked, setTucked] = useState<HTMLElement | null>(null);
  const layout =
    card === undefined ? (actor ? 'portrait' : 'page') : orientationOf(card, drawn !== undefined);
  const [page, setPage] = useState<TurnedPageHeading>();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const turner = useMemo<PageTurner>(() => ({ slot, turn: setPage }), [slot]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={
        page
          ? (event) => {
              event.preventDefault();
              page.onBack();
            }
          : onCancel
      }
      data-dialog={name}
      data-shell={layout}
      data-lowered={lowered || undefined}
      data-turned={page ? '' : undefined}
    >
      {card && (
        <figure data-part="cards" data-just-drawn={justDrawn || undefined}>
          {waiting.length > 0 && (
            <ul aria-label={t('cardDialog.waiting')}>
              {waiting.map((each) => (
                <WaitingCard key={each.id} card={each} />
              ))}
            </ul>
          )}
          <SubjectCard card={card} drawn={drawn} onOpen={() => setZoomed(true)} />
        </figure>
      )}
      {card === undefined && actor && <InvestigatorArt image={actor.image} />}
      {/* Lowered, the strip is small, so a tap anywhere on it raises it, not only on the handle. */}
      <article onClick={lowered && onLower ? () => onLower(false) : undefined}>
        {onLower && (
          <button
            type="button"
            data-part="grab"
            aria-label={t(lowered ? 'cardDialog.raise' : 'cardDialog.lower')}
            onClick={(event) => {
              // Lowered, the strip around it raises the dialog too; one request is enough.
              event.stopPropagation();
              onLower(!lowered);
            }}
          />
        )}
        {onClose && (
          <button
            type="button"
            data-icon="close"
            aria-label={t('cardZoom.close')}
            title={t('cardZoom.close')}
            onClick={onClose}
          />
        )}
        <hgroup>
          {kicker !== undefined && (
            <p>
              {card && actor && <InvestigatorArt image={actor.image} />}
              {kicker}
            </p>
          )}
          <h2 id={titleId}>{page ? page.title : title}</h2>
          {subtitle !== undefined && !page && <p>{subtitle}</p>}
        </hgroup>
        <PageTurnContext.Provider value={turner}>
          <TuckedCardsContext.Provider value={tucked}>{children}</TuckedCardsContext.Provider>
        </PageTurnContext.Provider>
        <div data-part="page" ref={setSlot} />
      </article>
      <div data-part="tucked" ref={setTucked} />
      {zoomed && card && <CardZoom card={card} onClose={() => setZoomed(false)} />}
    </dialog>
  );
}

/**
 * Whether `card` stands beside the page or lies over it: a sideways card lies over it, and so does
 * a location the dialog draws as its map tile (`drawn`), which is landscape (ML.1), while its
 * picture is the portrait card.
 */
function orientationOf(card: ShownCard, drawn: boolean): 'beside' | 'above' {
  return LANDSCAPE.has(card.type) || (drawn && card.type === 'location') ? 'above' : 'beside';
}

/** A card waiting behind the subject: its picture once it has loaded, else its name. */
function WaitingCard({ card }: { card: CardFaceView }) {
  const picture = useCardPicture(card.image);
  return (
    <li data-picture={picture?.shown ? 'shown' : undefined}>
      {picture && (
        <img src={picture.url} alt="" onLoad={picture.onLoad} onError={picture.onError} />
      )}
      <span>{card.name}</span>
    </li>
  );
}

/**
 * The card a dialog is about: its drawing (`drawn`), or its picture once it has loaded; until
 * then, and for good without one, its name on the card's pattern says what it is.
 */
function SubjectCard({
  card,
  drawn,
  onOpen,
}: {
  card: ShownCard;
  drawn: ReactNode;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const label = t('cardZoom.open', { name: card.name });
  if (drawn !== undefined)
    return (
      <button type="button" data-part="subject" aria-label={label} onClick={onOpen}>
        {drawn}
      </button>
    );
  return <PictureCard card={card} label={label} onOpen={onOpen} />;
}

/** The subject card as its picture, or its name on the card's pattern until that has loaded. */
function PictureCard({
  card,
  label,
  onOpen,
}: {
  card: ShownCard;
  label: string;
  onOpen: () => void;
}) {
  const picture = useCardPicture(card.image);
  return (
    <button
      type="button"
      data-part="subject"
      data-picture={picture?.shown ? 'shown' : undefined}
      aria-label={label}
      onClick={onOpen}
    >
      {picture && (
        <img src={picture.url} alt="" onLoad={picture.onLoad} onError={picture.onError} />
      )}
      <span>{card.name}</span>
    </button>
  );
}
