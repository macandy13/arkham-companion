import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { BoardView, CardFaceView, DecisionId, DecisionView } from '@arkham/engine';
import { CardDialog } from './CardDialog';
import { DecisionPage, decisionHeading } from './DecisionDialog';
import { photoCaption } from './photo_caption';

/** The open decision with the id of its pending entry, which keys its page so each starts afresh. */
export interface OpenDecision {
  view: DecisionView;
  id: DecisionId;
}

/**
 * What the game screen (`GameScreen`) shares with the details dialogs below it: the first open
 * decision and the switch that tells the screen a details dialog shows the decisions
 * in its place (`useDecisionHost`), so its own decision dialog stays shut meanwhile.
 */
export interface DecisionHost {
  decision: OpenDecision | undefined;
  setHosted: (hosted: boolean) => void;
  /**
   * Whether the players pick the decision's answer on the map, and the switch to start or stop
   * it (`DecisionDialog`'s `picking` and `onPicking`): a hosting dialog lowers for it as the
   * screen's own would, since the act's action that draws from the Cosmos asks where the drawn
   * card connects from inside the act's dialog.
   */
  picking?: boolean;
  onPicking?: (picking: boolean) => void;
}

/** The game screen's `DecisionHost`; without it (a details dialog alone) a dialog hosts nothing. */
export const DecisionHostContext = createContext<DecisionHost | undefined>(undefined);

/** A details dialog's part in hosting decisions (`useDecisionHost`). */
export interface HostedDecision {
  /** The decision the dialog shows in place of its page, once it hosts and while one is open. */
  decision: OpenDecision | undefined;
  /**
   * Makes the dialog show the decisions from now until it closes, called right before the step
   * that raises one (a fight, an evasion, an investigation, an engagement that provokes).
   */
  host: () => void;
  /** The screen's picking on the map (`DecisionHost.picking`), while the dialog hosts. */
  picking: boolean;
  onPicking?: ((picking: boolean) => void) | undefined;
}

/**
 * Lets a details dialog show the decision its own action raised, in place of its page, instead of
 * closing for the game screen's decision dialog (MD.6a4): the card the players tapped stays put
 * and the test follows on the same paper. It hosts only after `host`, so a decision that was
 * already open when the players opened the details (lowered to look at the board) stays the
 * screen's. The screen hears of it at once, so its own dialog never opens for a moment first, and
 * again when the details close, so a decision still open then goes back to it.
 */
export function useDecisionHost(): HostedDecision {
  const shared = useContext(DecisionHostContext);
  const [hosting, setHosting] = useState(false);
  const setHosted = shared?.setHosted;
  useEffect(() => {
    if (!hosting || !setHosted) return;
    return () => setHosted(false);
  }, [hosting, setHosted]);
  return {
    decision: hosting ? shared?.decision : undefined,
    host: () => {
      setHosting(true);
      setHosted?.(true);
    },
    picking: hosting && shared?.picking === true,
    onPicking: hosting ? shared?.onPicking : undefined,
  };
}

/**
 * The card shell of an enemy's, a location's or a held card's details (`EnemyDetails`,
 * `LocationDetails`, `CardDetails`): its page (`children`) with the × and Escape to close it, or, while it hosts a decision
 * (`hosted.decision`), that decision's page in the same `<dialog>` (`DecisionPage`), titled and
 * answered like the decision dialog: Escape refused, the grab handle to lower it, its draw fresh
 * for each decision. The details' card stays beside it, unless the decision is about another card
 * (another enemy's attack of opportunity), which then stands there. Once the decisions are
 * answered the details' page comes back, read fresh from the board.
 *
 * It lies on the board itself, wherever the card stands that opened it: a small photograph in the
 * threat area is turned and cuts off what sticks out, which a lowered dialog inside it would be.
 * The agenda's and the act's stay in the header, whose styles draw their cards.
 */
export function DetailsDialog(props: ComponentProps<typeof DetailsOnShell>) {
  // Outside the play screen (a component test) there is no board, so it stays where it is.
  const board = props.name === 'book' ? null : document.getElementById('board');
  const dialog = <DetailsOnShell {...props} />;
  return board ? createPortal(dialog, board) : dialog;
}

/** The dialog of `DetailsDialog`, without its place in the page. */
function DetailsOnShell({
  board,
  hosted,
  name,
  card,
  side,
  drawn,
  whole,
  actor,
  showsActorCounters = false,
  kicker,
  title,
  onClose,
  children,
}: {
  board: BoardView;
  hosted: HostedDecision;
  /**
   * Whether the details' own page shows the actor's counters (`CardDialog`'s `board`): a held
   * card, whose abilities spend its owner's resources. An enemy's engaged investigator stays a
   * name only. A hosted decision shows none, as lowering it frees the panel's.
   */
  showsActorCounters?: boolean;
  /** The card in play the details are about, whose decisions keep it beside the page. */
  card?: CardFaceView;
  onClose: () => void;
  children: ReactNode;
} & Pick<
  ComponentProps<typeof CardDialog>,
  'name' | 'side' | 'drawn' | 'whole' | 'actor' | 'kicker' | 'title'
>) {
  const { t } = useTranslation();
  // Lowered belongs to one decision, so the next opens raised, as the screen's dialog does.
  const [loweredFor, setLoweredFor] = useState<DecisionId>();
  const { decision, picking, onPicking } = hosted;
  // One `CardDialog` in both cases, so the same `<dialog>` stays open while its page changes.
  if (!decision)
    return (
      <CardDialog
        name={name}
        {...(card ? { card } : {})}
        {...(side ? { side } : {})}
        // A card shown whole has its values on the page, so the note would only repeat them.
        caption={card && !whole ? photoCaption(t, board, card) : undefined}
        drawn={drawn}
        whole={whole}
        {...(actor ? { actor } : {})}
        {...(showsActorCounters ? { board } : {})}
        kicker={kicker}
        title={title}
        onCancel={onClose}
        onClose={onClose}
      >
        {children}
      </CardDialog>
    );
  const { view, id } = decision;
  const own = view.card === undefined || view.card.id === card?.id;
  const shown = own ? card : view.card;
  return (
    <CardDialog
      name="decision"
      {...(shown ? { card: shown, caption: photoCaption(t, board, shown) } : {})}
      {...(own && side ? { side } : {})}
      drawn={own ? drawn : undefined}
      whole={own && whole}
      {...decisionHeading(t, board, view)}
      onCancel={(event) => event.preventDefault()}
      lowered={loweredFor === id || picking}
      onLower={(to) => {
        setLoweredFor(to ? id : undefined);
        if (!to) onPicking?.(false);
      }}
    >
      <DecisionPage key={id} board={board} decision={view} {...(onPicking ? { onPicking } : {})} />
    </CardDialog>
  );
}
