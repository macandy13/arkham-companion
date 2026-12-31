import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BASE_ACTIONS_PER_TURN,
  cannotGainResources,
  correctActions,
  type ActView,
  type BoardView,
  type InvestigatorView,
} from '@arkham/engine';
import { range } from '@arkham/util';
import { cardActionLabel } from '../screens/ActionRow';
import { useCluePayment } from '../screens/CluePaymentDialog';
import { AdvanceBeforeRoundEnds, actToAdvanceBeforeRoundEnds } from './AdvanceBeforeRoundEnds';
import { PlayCardDialog } from './PlayCardDialog';
import { usePlay } from '../screens/PlayContext';
import { CounterBubble } from '../screens/CounterBubble';
import { useDoubleTap } from '../screens/useDoubleTap';

/**
 * The basic actions the turn row offers, in its order, each a `GameActions` verb; play opens its
 * sheet first, which pays the card's cost (`PlayCardDialog`).
 */
const BASIC_ACTIONS = ['investigate', 'takeResource', 'drawCard', 'playCard'] as const;

/**
 * The turn controls on an investigator's panel. While it is their turn: a pip per action, filled
 * for each one left (`InvestigatorView.actions`), whose double tap opens a − / + bubble like the
 * other counters', for a card that grants or takes an action (`correctActions`); then the basic
 * actions as icon buttons with a one-word caption under the icon, as in the details windows'
 * action row (the full name for screen readers):
 * investigate (its test goes to the decision dialog), take a resource, and draw and play, whose cards
 * the players handle at the table (`BASIC_ACTIONS`; play asks first which resources pay for the card,
 * `PlayCardDialog`), investigate off where a card forbids it
 * (`LocationView.forbidden`, Locked Door) or forbids them to investigate where they stand
 * (`InvestigatorView.forbidden`, Yithian Presence), and take a resource, play or draw while a card
 * forbids them that (`InvestigatorView.forbidden`, Xochimilco, Dissonant Voices, the Guest Hall); then a menu of the card actions the cards offer them (`BoardView.cardActions`, named by its
 * designator and card: "Resign · Parlor"; one with a group clue cost asks who pays, `useCluePayment`) and End, as in the prototype's turn row.
 * End on the round's last turn first asks whether to advance the act when the group holds its
 * clues (`AdvanceBeforeRoundEnds`), as the clues can't be spent once no turn runs. Before it,
 * when the players may pick them next (`canStart`: the investigation phase, no turn in progress,
 * not taken this round), "Start turn", since the players choose the order. "Start turn" and End
 * are the turn's own steps, its primary buttons (`data-primary`, base.css); the rest are icons in
 * rings and words in a pen outline.
 * Nothing otherwise. The buttons wait while a step is queued (`usePlay().busy`).
 */
export function TurnControls({
  board,
  investigator,
  onTurn,
  canStart,
  docked = false,
}: {
  board: BoardView;
  investigator: InvestigatorView;
  onTurn: boolean;
  canStart: boolean;
  /** In the turn dock (`TurnDock`), which has the room to say "End turn" in full. */
  docked?: boolean;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const { dialog, pay } = useCluePayment(board);
  const [playing, setPlaying] = useState(false);
  const [askingToAdvance, setAskingToAdvance] = useState<ActView>();
  const [bubbleAt, setBubbleAt] = useState<Element>();
  const tapPips = useDoubleTap<HTMLUListElement>((pips) => {
    if (!busy) setBubbleAt(pips);
  });
  if (canStart)
    return (
      <StartTurnButton investigator={investigator}>{t('investigators.startTurn')}</StartTurnButton>
    );
  if (!onTurn) return null;
  const left = investigator.actions;
  const offers = board.cardActions(investigator.id);
  // Cards can grant more actions than the usual three, so the row grows to show every one.
  const slots = range(Math.max(BASE_ACTIONS_PER_TURN, left));
  const at = board.locationOf(investigator.id);
  const cannotInvestigate =
    (at !== undefined && board.location(at).forbidden?.includes('investigate') === true) ||
    investigator.forbidden?.self?.includes('investigate') === true;
  const isOff = (action: (typeof BASIC_ACTIONS)[number]) =>
    (action === 'investigate' && cannotInvestigate) ||
    (action === 'playCard' && investigator.forbidden?.cards?.includes('play') === true) ||
    (action === 'takeResource' &&
      (cannotGainResources(investigator) ||
        investigator.forbidden?.actions?.includes('resource') === true)) ||
    (action === 'drawCard' && investigator.forbidden?.actions?.includes('draw') === true);
  return (
    <div role="group" aria-label={t('investigators.turn')}>
      <ul aria-label={t('investigators.actionsLeft', { count: left })} onClick={tapPips}>
        {slots.map((slot) => (
          <li key={slot} data-left={slot < left || undefined} />
        ))}
      </ul>
      {BASIC_ACTIONS.map((action) => (
        <button
          key={action}
          type="button"
          aria-label={t(`investigators.${action}`)}
          data-icon={action}
          disabled={busy || isOff(action)}
          onClick={() => (action === 'playCard' ? setPlaying(true) : void actions[action]())}
        >
          {t(`investigators.basicCaption.${action}`)}
        </button>
      ))}
      {offers.length > 0 && (
        <menu>
          {offers.map((offer) => {
            const { cardId, action, groupClues } = offer;
            const { caption, name } = cardActionLabel(t, offer);
            return (
              <li key={`${cardId}:${action}`}>
                <button
                  type="button"
                  aria-label={name}
                  disabled={busy}
                  onClick={() =>
                    pay(
                      groupClues,
                      cardId,
                      (spend) => void actions.useCardAction(cardId, action, spend),
                    )
                  }
                >
                  {caption}
                </button>
              </li>
            );
          })}
        </menu>
      )}
      <button
        type="button"
        aria-label={t('investigators.endTurn')}
        data-primary
        disabled={busy}
        onClick={() => {
          const act = actToAdvanceBeforeRoundEnds(board, investigator);
          if (act === undefined) void actions.endTurn();
          else setAskingToAdvance(act);
        }}
      >
        {t(docked ? 'investigators.endTurn' : 'investigators.end')}
      </button>
      {dialog}
      {askingToAdvance && (
        <AdvanceBeforeRoundEnds
          board={board}
          act={askingToAdvance}
          onClose={() => setAskingToAdvance(undefined)}
        />
      )}
      {bubbleAt && (
        <CounterBubble
          anchor={bubbleAt}
          title={t('investigators.counterBubble', {
            investigator: investigator.name,
            counter: t('investigators.actions'),
          })}
          counts={[
            {
              label: t('investigators.actions'),
              value: String(left),
              lower: { label: t('investigators.loseAction'), disabled: busy || left === 0 },
              raise: { label: t('investigators.gainAction'), disabled: busy },
              onStep: (delta) => void actions.correct(correctActions(investigator.id, delta)),
            },
          ]}
          onClose={() => setBubbleAt(undefined)}
        />
      )}
      {playing && (
        <PlayCardDialog
          investigator={investigator}
          onPlay={(cost) => {
            setPlaying(false);
            void actions.playCard(cost);
          }}
          onClose={() => setPlaying(false)}
        />
      )}
    </div>
  );
}

/**
 * The Start turn gem of one investigator, which starts their turn (`GameActions.startTurn`)
 * unless a step is queued: in their panel on a phone (`TurnControls`) and in the turn dock
 * (`TurnDock`), which names whose turn it starts (`label`) beside their portrait.
 */
export function StartTurnButton({
  investigator,
  label,
  children,
}: {
  investigator: InvestigatorView;
  /** The button's full name where its content doesn't say it all. */
  label?: string;
  children: ReactNode;
}) {
  const { actions, busy } = usePlay();
  return (
    <button
      type="button"
      data-primary
      aria-label={label}
      disabled={busy}
      onClick={() => void actions.startTurn(investigator.id)}
    >
      {children}
    </button>
  );
}
