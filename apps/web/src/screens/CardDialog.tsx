import {
  createContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import type { CardSide } from '@arkham/carddata';
import type { BoardView, CardFaceView, CardType, InvestigatorView } from '@arkham/engine';
import { printedSideOf, type ShownCard } from '../catalog/cardFace';
import { useCardPicture } from '../catalog/cardImages';
import { ActorCounters } from '../investigators/ActorCounters';
import { InvestigatorArt } from '../investigators/InvestigatorArt';
import { CardZoom } from './CardZoom';
import { useDoubleTap } from './useDoubleTap';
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
 * one they sit small in the kicker. With `board`, for a dialog that can't be lowered, the actor's
 * counters stand under the title (`ActorCounters`), so a cost a card asks for in the middle of the
 * dialog is paid there. On a phone held upright the
 * page is a sheet along the bottom with the card peeking out beside its title (card_dialog.css).
 * The card is a button that opens it whole (`CardZoom`), since on a phone only its top shows;
 * a dialog that shows its card whole already (`whole`: the details of a location, an agenda or an
 * act, which open only on a tablet or desktop, as a phone shows those in its location mode and
 * detail view) opens no second view: its card shows the card's picture over the drawing once
 * loaded, in every theme, and a tap turns a card with a back over in place.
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
  side = 'front',
  drawn,
  whole = false,
  justDrawn = false,
  waiting = [],
  caption,
  actor,
  board,
  above,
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
   * The side of `card` it shows, and the card zoom opens on: the back for an advancing agenda's or
   * act's reverse side (`ReverseSidePage`), whose picture and text the players read.
   */
  side?: CardSide;
  /**
   * The card drawn in place of its picture, when the dialog has a drawing of it that lays the
   * picture over itself once loaded (an enemy's `EnemyCard`, a location's `LocationCard`), so it reads offline too.
   */
  drawn?: ReactNode;
  /**
   * Whether the dialog shows `card` whole, as its picture over `drawn`, so a tap on it turns it
   * over in place rather than opening the card zoom.
   */
  whole?: boolean;
  /** Whether `card` was just drawn, so it deals in (card_dialog.css) rather than standing there. */
  justDrawn?: boolean;
  /** The cards behind `card`, next first (`DecisionView.waiting`). */
  waiting?: readonly CardFaceView[];
  /**
   * What the players noted on the card's photograph (`photoCaption`): a tablet shows it written on
   * the paper under the card, a phone, whose card is a thumbnail, leaves it out.
   */
  caption?: string | undefined;
  actor?: InvestigatorView;
  /**
   * The game's board, in a dialog of the play screen: the actor's counters then stand on the page,
   * since the modal leaves their panel out of reach.
   */
  board?: BoardView;
  /** A part of the page over its kicker: where the page stands among the step's pages (`StepPages`). */
  above?: ReactNode;
  kicker?: ReactNode;
  title: ReactNode;
  /** A line under the title that belongs to it, as a card's subtitle does (an investigator's). */
  subtitle?: ReactNode;
  onCancel: (event: SyntheticEvent<HTMLDialogElement>) => void;
  /** For a dialog the players may leave: the × in the page's corner. */
  onClose?: () => void;
  /** Whether the dialog is lowered to a strip at the foot of the map, where the board takes taps. */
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
  const layout = card === undefined ? (actor ? 'portrait' : 'page') : orientationOf(card, side);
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
        <figure
          data-part="cards"
          data-just-drawn={justDrawn || undefined}
          data-whole={whole || undefined}
        >
          {waiting.length > 0 && (
            <ul aria-label={t('cardDialog.waiting')}>
              {waiting.map((each) => (
                <WaitingCard key={each.id} card={each} />
              ))}
            </ul>
          )}
          {whole ? (
            <WholeCard card={card} side={side} drawn={drawn} />
          ) : (
            <SubjectCard card={card} side={side} drawn={drawn} onOpen={() => setZoomed(true)} />
          )}
          {caption !== undefined && <figcaption>{caption}</figcaption>}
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
        {above}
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
        {board && actor && <ActorCounters board={board} investigator={actor} />}
        <PageTurnContext.Provider value={turner}>
          <TuckedCardsContext.Provider value={tucked}>{children}</TuckedCardsContext.Provider>
        </PageTurnContext.Provider>
        <div data-part="page" ref={setSlot} />
      </article>
      <div data-part="tucked" ref={setTucked} />
      {zoomed && card && <CardZoom card={card} side={side} onClose={() => setZoomed(false)} />}
    </dialog>
  );
}

/**
 * Whether `side` of `card` stands beside the page or, sideways, lies over it: an act's back printed
 * as a Bystander of its own stands upright (`printedSideOf`).
 */
function orientationOf(card: ShownCard, side: CardSide): 'beside' | 'above' {
  return LANDSCAPE.has(printedSideOf(card, side).type) ? 'above' : 'beside';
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
 * then, and for good without one, its name on the card's pattern says what it is. A tap on the
 * drawing opens the card zoom once no second tap came, as a double tap belongs to the drawing.
 */
function SubjectCard({
  card,
  side,
  drawn,
  onOpen,
}: {
  card: ShownCard;
  side: CardSide;
  drawn: ReactNode;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const label = t('cardZoom.open', { name: card.name });
  const open = useDoubleTap<HTMLButtonElement>(ignoreDoubleTap, onOpen);
  if (drawn !== undefined)
    return (
      <button type="button" data-part="subject" aria-label={label} onClick={withinCard(open)}>
        {drawn}
      </button>
    );
  return <PictureCard card={card} side={side} label={label} onOpen={onOpen} />;
}

/**
 * The card a dialog shows whole (`whole`): its drawing (`drawn`), which lays the picture over
 * itself once loaded, else its picture, or its name on its pattern until that has loaded. A card
 * with a back is a button that turns it over in place, its back as its picture, once no second tap
 * came; one without is no button, as there is nothing more to see.
 */
function WholeCard({
  card,
  side: firstSide,
  drawn,
}: {
  card: ShownCard;
  side: CardSide;
  drawn: ReactNode;
}) {
  const { t } = useTranslation();
  const [side, setSide] = useState<CardSide>(firstSide);
  const back = card.backImage;
  const turned = side === 'back' && back !== undefined;
  const showsDrawing = drawn !== undefined && !turned;
  const picture = useCardPicture(showsDrawing ? undefined : turned ? back : card.image);
  // A double tap on a drawing opens the bubble of its tokens (a location's), so a tap turns the
  // card only once no second tap came.
  const turn = useDoubleTap<HTMLButtonElement>(ignoreDoubleTap, () =>
    setSide((current) => (current === 'front' ? 'back' : 'front')),
  );
  const content = showsDrawing ? (
    drawn
  ) : (
    <>
      {picture && (
        <img src={picture.url} alt="" onLoad={picture.onLoad} onError={picture.onError} />
      )}
      <span>{card.name}</span>
    </>
  );
  const shown = picture?.shown ? 'shown' : undefined;
  if (back === undefined)
    return (
      <div data-part="subject" data-picture={shown}>
        {content}
      </div>
    );
  const label = t(side === 'front' ? 'cardZoom.showBack' : 'cardZoom.showFront');
  return (
    <button
      type="button"
      data-part="subject"
      data-picture={shown}
      aria-label={label}
      title={label}
      onClick={withinCard(turn)}
    >
      {content}
    </button>
  );
}

/**
 * A double tap on a dialog's card belongs to its drawing (`WholeCard`, `SubjectCard`), so the card
 * ignores it.
 */
function ignoreDoubleTap(): void {}

/**
 * `onClick` for taps on the card's own elements only: the bubble a double tap on its drawing opens
 * is a portal elsewhere in the page, but React still passes its clicks up through the card, where a
 * tap on its + would count as a tap on the card.
 */
function withinCard(
  onClick: (event: MouseEvent<HTMLButtonElement>) => void,
): (event: MouseEvent<HTMLButtonElement>) => void {
  return (event) => {
    if (event.currentTarget.contains(event.target as Node)) onClick(event);
  };
}

/** The subject card as its picture, or its name on the card's pattern until that has loaded. */
function PictureCard({
  card,
  side,
  label,
  onOpen,
}: {
  card: ShownCard;
  side: CardSide;
  label: string;
  onOpen: () => void;
}) {
  const picture = useCardPicture(side === 'back' ? (card.backImage ?? card.image) : card.image);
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
