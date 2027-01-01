import { useId, useState, type MouseEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type BoardView,
  type CardFaceView,
  type CardImagePath,
  type CardName,
  type CardTokens,
  type EncounterSetCode,
  type InstanceId,
  type ScenarioTokenKind,
  type TokenKind,
} from '@arkham/engine';
import { sideTextOf } from '@arkham/carddata';
import { useCardPicture } from '../catalog/cardImages';
import { printedLength, printedText } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import { CardActions, cardActionsOn } from './ActionRow';
import { HeldTokens } from '../tokens/HeldTokens';
import { TokenBubble } from '../tokens/TokenBubble';
import { BookFace } from './BookFace';
import { PaperFace } from './PaperFace';
import { DetailsDialog, useDecisionHost } from './DetailsDialog';
import type { HeaderCardKind } from './useDetailView';
import { useDoubleTap } from './useDoubleTap';
import { CardStats } from './CardStats';
import { AttachedCards } from './AttachedCards';

/**
 * How many characters of story and game text fit an agenda's or act's page at the text's size; a
 * longer one is set smaller, as a location card does (`LocationCard`).
 */
const LONG_BOOK_TEXT = 320;

/**
 * One place of the header: the playmat's `label` over the card or cards (`children`) that lie
 * there. The label names the place for screen readers too. With `onOpen` (the phone's compact
 * view), a tap anywhere in the place, its buttons included, opens the detail view on its `card`
 * instead: the tap is caught before it reaches them. With `holder`, the id of the agenda or act
 * there, the place is a token target (`data-token-card`, `tokenTargetAt`): a token dropped anywhere
 * on it lands on that card.
 */
export function HeaderSlot({
  label,
  card,
  holder,
  onOpen,
  children,
}: {
  label: string;
  card?: HeaderCardKind;
  holder?: InstanceId | undefined;
  onOpen?: ((card: HeaderCardKind) => void) | undefined;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      data-slot={card}
      data-token-card={holder}
      onClickCapture={
        card &&
        onOpen &&
        ((event) => {
          event.stopPropagation();
          onOpen(card);
        })
      }
    >
      <p id={id}>{label}</p>
      {children}
    </section>
  );
}

/**
 * The landscape card of the agenda or act (`kind`) in the header: its face printing `threshold`,
 * its name and, as `children`, its token and plate. A tap on the card calls `onOpen`, and so does its name, which is a button
 * for the keyboard; a tap on the plate's buttons only does what the button says. Shown
 * `whole` (the phone's expanded header) the card shows its picture over the drawing once loaded,
 * in every theme (MF.5c), and `onOpen` opens it full screen to read (`CardZoom`). With `tokens` the
 * card shows the tokens on it besides its own counts (`HeldTokens`, leaving out `usual`), and a
 * double tap on it opens their bubble (`TokenBubble`, M6.10, MH.1b), so a single tap opens the
 * card only once no second one came (`useDoubleTap`); each of them can be dragged off it (MH.1d).
 */
export function HeaderCard({
  kind,
  label,
  name,
  image,
  set,
  threshold,
  whole = false,
  onOpen,
  tokens,
  children,
}: {
  kind: 'agenda' | 'act';
  /** What the card is ("Agenda", "Act · deck 2"), which its paper's head prints. */
  label: string;
  name: CardName;
  image: CardImagePath | undefined;
  set: EncounterSetCode | undefined;
  threshold: number | undefined;
  /** Whether the card is shown whole, the phone's expanded header card. */
  whole?: boolean;
  onOpen: (() => void) | undefined;
  tokens?:
    | {
        card: InstanceId;
        held: CardTokens;
        usual: readonly TokenKind[];
        /** The scenario's own kinds the bubble offers to place (an act's breaches). */
        scenarioTokens?: readonly ScenarioTokenKind[];
      }
    | undefined;
  children: ReactNode;
}) {
  const [anchor, setAnchor] = useState<Element>();
  const tap = useDoubleTap<HTMLDivElement>(setAnchor, onOpen);
  const onCard = tokens ? tap : onOpen;
  // Beside the face, not in it: React passes the bubble's clicks up through the portal.
  return (
    <>
      <CardFace
        kind={kind}
        image={image}
        set={set}
        threshold={threshold}
        whole={whole}
        paper={whole ? undefined : label}
        onClick={
          onCard &&
          ((event) => {
            if (!(
              event.target instanceof Element && event.target.closest('button:not(h2 > button)')
            ))
              onCard(event);
          })
        }
      >
        <h2>
          {onOpen ? (
            <button
              type="button"
              onClick={(event) => {
                // A key press has no second tap to wait for; a tap is the card's (`onCard`).
                if (event.detail > 0) return;
                event.stopPropagation();
                onOpen();
              }}
            >
              {name}
            </button>
          ) : (
            name
          )}
        </h2>
        {children}
        {tokens && <HeldTokens tokens={tokens.held} except={tokens.usual} holder={tokens.card} />}
      </CardFace>
      {anchor && tokens && (
        <TokenBubble
          card={tokens.card}
          title={name}
          tokens={tokens.held}
          usual={tokens.usual}
          scenarioTokens={tokens.scenarioTokens}
          anchor={anchor}
          onClose={() => setAnchor(undefined)}
        />
      )}
    </>
  );
}

/**
 * The agenda or act (`kind`) opened from the header, on the card shell (`DetailsDialog`, MD.6b2):
 * - the landscape card over the page, the same face as in the header with its `token`, and on
 *   its page under the name what its front prints from the card catalog (`useCardTexts`): the
 *   story first, as an agenda or act prints it, then its game text; tapped to read it whole
 *   (`CardZoom`);
 * - what it is as the kicker, its name as the title;
 * - its count on the page (`value`: the doom in play, the clues that count towards advancing);
 * - the card actions it offers the investigator whose turn it is;
 * - the cards attached to it tucked under the page (`AttachedCards`: Conspiracy of Blood);
 * - the advances (`advances`): the act's Advance as the dialog's one primary, and the Adjust
 *   group's Advance pill (`useAdvanceByHand`) on both.
 * A card action keeps it open and shows the decision it raises in place of its page
 * (`useDecisionHost`); Advance closes it first, since the act it was about is gone.
 */
export function BookDetails({
  kind,
  board,
  card,
  threshold,
  token,
  value,
  advances,
  onClose,
}: {
  kind: 'agenda' | 'act';
  board: BoardView;
  card: CardFaceView;
  threshold: number | undefined;
  token: ReactNode;
  value?: { name: string; count: number; threshold?: number };
  advances?: ReactNode;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const hosted = useDecisionHost();
  const offered = cardActionsOn(board, card.id);
  const text = sideTextOf(useCardTexts(card.code), 'front');
  return (
    <DetailsDialog
      board={board}
      hosted={hosted}
      name="book"
      card={card}
      whole
      drawn={
        <CardFace kind={kind} image={card.image} set={card.encounterSet} threshold={threshold}>
          {/* Inside the card's button, so its name is no second heading; the page's title is. */}
          <span data-part="name">{card.name}</span>
          {printedLength(text) > 0 && (
            <div
              data-part="text"
              data-length={printedLength(text) > LONG_BOOK_TEXT ? 'long' : undefined}
            >
              {printedText(text, { flavorFirst: true })}
            </div>
          )}
          {token}
        </CardFace>
      }
      kicker={t(`header.${kind}`)}
      title={card.name}
      onClose={onClose}
    >
      {value && (
        <CardStats
          stats={[
            {
              symbol: kind === 'agenda' ? 'doom' : 'clues',
              label: value.name,
              value:
                value.threshold === undefined
                  ? value.count
                  : t('header.countOf', { count: value.count, threshold: value.threshold }),
            },
          ]}
        />
      )}
      {(offered.length > 0 || advances) && (
        <footer>
          {offered.length > 0 && (
            <CardActions board={board} offered={offered} onUse={hosted.host} />
          )}
          {advances}
        </footer>
      )}
      <AttachedCards board={board} host={card.id} />
    </DetailsDialog>
  );
}

/**
 * The face of the agenda or act (`kind`), holding its name, token and plate (`children`): in the
 * Exact card theme our drawing of the printed card (`BookFace`) with its `threshold` on the disc,
 * the art cut from its picture (`image`) once it has loaded (`data-picture`), the name on the
 * page and the token as the count on the disc. In the card pictures theme the whole picture lies
 * over the drawing once loaded, and the stylesheet hides the name the picture prints; the token
 * and plate stay, since their count and buttons are live. The header's small card, too small for the
 * printed page, is a paper from the case file instead (`paper`, `PaperFace`) unless the card
 * pictures theme shows it whole.
 */
function CardFace({
  kind,
  image,
  set,
  threshold,
  whole = false,
  paper,
  onClick,
  children,
}: {
  kind: 'agenda' | 'act';
  image: CardImagePath | undefined;
  set: EncounterSetCode | undefined;
  threshold: number | undefined;
  /** Whether the card is shown whole (the phone's expanded header), its picture in every theme. */
  whole?: boolean;
  /** Set for the header's small card, which shows as a paper headed with this (`PaperFace`). */
  paper?: string | undefined;
  onClick?: (event: MouseEvent<HTMLDivElement>) => void;
  children: ReactNode;
}) {
  const picture = useCardPicture(image, 'landscape');
  return (
    <div
      data-card={kind}
      data-picture={picture?.shown ? 'shown' : undefined}
      data-whole={whole || undefined}
      data-paper={paper === undefined ? undefined : ''}
      onClick={onClick}
    >
      <BookFace kind={kind} picture={picture} threshold={threshold} set={set} />
      {paper !== undefined && <PaperFace kind={kind} picture={picture} label={paper} />}
      {picture && (
        <img src={picture.url} alt="" onLoad={picture.onLoad} onError={picture.onError} />
      )}
      {children}
    </div>
  );
}
