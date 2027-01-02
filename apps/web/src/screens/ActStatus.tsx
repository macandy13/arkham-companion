import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type ActAdvance, type ActView, type BoardView } from '@arkham/engine';
import { HeaderPile, type PileProps } from '../encounter/EncounterPiles';
import { CardActions, cardActionsOn } from './ActionRow';
import { useAdvanceByHand } from './AdvanceByHand';
import { useCluePayment } from './CluePaymentDialog';
import { Token } from './Token';
import type { HeaderCardKind } from './useDetailView';
import { usePlay } from './PlayContext';
import { CardZoom } from './CardZoom';
import { HeaderSlot, HeaderCard, BookDetails } from './HeaderSlot';
import { AttachedPile } from './AttachedCards';

/**
 * The current act as a landscape card: its name, a big clue token with the clues that count towards
 * advancing it against the clues it needs (`ActAdvance`), and a plate at its foot. For an act the
 * investigators advance by spending clues, the token counts the clues they hold and the plate has
 * its advance, the act's own action, which the investigator whose turn it is takes once they hold
 * enough, after the players choose who pays when they can (`useCluePayment`). Between turns it
 * stays enabled, so a tap says to start a turn first (`noTurnInProgress`) instead of doing nothing. For an act
 * that advances itself once clues lie on it, the token counts those. A double tap opens the bubble
 * of the tokens on the act (`TokenBubble`): those clues, placed as card effects do, and any other
 * token a card puts there. The cards attached to it (Hunted by Corsairs) are fanned at its corner
 * and open its details (`AttachedPile`). Once cards lie beneath it, they are fanned at its corner
 * like the discard pile at the deck's (`HeaderPile`), and a tap opens them in the encounter dialog. Its full card also offers Advance in its Adjust group
 * (`useAdvanceByHand`): to the next act, another one or back, for an objective the engine leaves
 * to the players. Shown `full` (the phone's expanded header), a tap on the card opens it full
 * screen to read (`CardZoom`, MF.5d); otherwise it opens its details. `act` is the current act of one act deck; a further deck (Threads of Fate) names
 * its number in the label, and the cards beneath and next to the act lie by the first deck's act.
 */
export function ActStatus({
  board,
  act,
  full,
  piles,
  onOpen,
}: {
  board: BoardView;
  act: ActView;
  full: boolean;
  piles: PileProps;
  onOpen: ((card: HeaderCardKind) => void) | undefined;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const [zoomed, setZoomed] = useState(false);
  // The details open from the attached cards' fan in the phone's full header too, which zooms its card.
  const [details, setDetails] = useState(false);
  const { dialog, pay } = useCluePayment(board);
  const byHand = useAdvanceByHand(board, 'act', act);
  // Advancing can raise a decision (act 3's question), and that dialog must be the only one open.
  const close = () => {
    setZoomed(false);
    setDetails(false);
  };
  const offered = cardActionsOn(board, act.id);
  const actionRow = offered.length > 0 && (
    <CardActions board={board} offered={offered} onUse={close} />
  );
  const { advance } = act;
  const clues = advance && actClues(act, advance);
  const clueToken = advance && clues !== undefined && (
    <Token
      kind="clue"
      count={clues}
      threshold={advance.threshold}
      label={t('header.cluesOf', { clues, threshold: advance.threshold })}
    />
  );
  /** The act's advance, for an act the investigators advance by spending clues (`primary` in its full card). */
  const advanceButton = (onAdvance?: () => void, primary = false) =>
    advance?.kind === 'spendClues' && (
      <button
        type="button"
        data-primary={primary || undefined}
        disabled={busy || advance.unmet || advance.held < advance.threshold}
        onClick={() =>
          pay(advance.threshold, act.id, (spend) => {
            onAdvance?.();
            void actions.advanceAct(spend, act.id);
          })
        }
      >
        {t('header.advanceAct')}
      </button>
    );
  const tokenAndPlate = advance && (
    <>
      {clueToken}
      <footer>{advanceButton()}</footer>
    </>
  );

  const label =
    act.number === undefined ? t('header.act') : t('header.actDeck', { number: act.number });
  return (
    <HeaderSlot label={label} card="act" holder={act.id} onOpen={onOpen}>
      <HeaderCard
        kind="act"
        label={label}
        name={act.name}
        image={act.image}
        set={act.encounterSet}
        threshold={advance?.threshold}
        whole={full}
        onOpen={() => setZoomed(true)}
        tokens={{
          card: act.id,
          held: board.tokensOn(act.id),
          usual: advance?.kind === 'cluesOnAct' ? ['clue'] : [],
          // In the Clutches of Chaos moves breaches to the current act and removes them from it.
          scenarioTokens: board.scenarioTokens,
        }}
      >
        {tokenAndPlate}
      </HeaderCard>
      <AttachedPile board={board} host={act.id} onOpen={() => setDetails(true)} />
      {act.number === undefined && (
        <>
          {board.encounter.beneathAct.length > 0 && <HeaderPile pile="beneathAct" {...piles} />}
          {board.encounter.nextToAct.length > 0 && <HeaderPile pile="nextToAct" {...piles} />}
        </>
      )}
      {full && (
        <footer>
          {actionRow}
          {byHand.group()}
        </footer>
      )}
      {zoomed && full && <CardZoom card={board.cardFace(act.id)} onClose={close} />}
      {((zoomed && !full) || details) && (
        <BookDetails
          kind="act"
          board={board}
          card={board.cardFace(act.id)}
          threshold={advance?.threshold}
          token={clueToken}
          {...(advance && clues !== undefined
            ? {
                value: {
                  name: t(advance.kind === 'cluesOnAct' ? 'header.cluesOnAct' : 'header.cluesHeld'),
                  count: clues,
                  threshold: advance.threshold,
                },
              }
            : {})}
          advances={
            <>
              {advanceButton(close, true)}
              {byHand.group(close)}
            </>
          }
          onClose={close}
        />
      )}
      {byHand.dialog}
      {dialog}
    </HeaderSlot>
  );
}

/**
 * The clues that count towards advancing the act (`advance`, its `ActAdvance`): those the
 * investigators hold for an act they advance by spending clues, else those lying on it.
 */
export function actClues(act: ActView, advance: ActAdvance): number {
  return advance.kind === 'cluesOnAct' ? act.clues : advance.held;
}
