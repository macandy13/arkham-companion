import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type BoardView } from '@arkham/engine';
import { HeaderPile, type PileProps } from '../encounter/EncounterPiles';
import { CardActions, cardActionsOn } from './ActionRow';
import { Token } from './Token';
import type { HeaderCardKind } from './useDetailView';
import { HeaderSlot, HeaderCard, BookDetails } from './HeaderSlot';
import { useAdvanceByHand } from './AdvanceByHand';

/**
 * The current agenda as a landscape card (`data-card`, styled like the map's card faces): its
 * name and a big doom token with the doom its threshold counts (all doom in play, `doomInPlay`); a
 * double tap opens the bubble of the tokens on the agenda itself (`TokenBubble`): its doom, which
 * card effects place, and any other token a card puts there, which the card also shows.
 * It takes doom dropped on it: from the token pool (`TokenPool`), or moved off a location. The
 * cards in play next to the agenda deck (Tough Crowd) are fanned beside it (`HeaderPile`). Its
 * full card offers Advance in its Adjust group (`useAdvanceByHand`): to the next agenda, another
 * one or back, as a card says.
 */
export function AgendaStatus({
  board,
  full,
  piles,
  onOpen,
}: {
  board: BoardView;
  full: boolean;
  piles: PileProps;
  onOpen: ((card: HeaderCardKind) => void) | undefined;
}) {
  const { t } = useTranslation();
  const [zoomed, setZoomed] = useState(false);
  const byHand = useAdvanceByHand(board, 'agenda');
  const { agenda } = board;
  if (!agenda) return null;
  const close = () => setZoomed(false);
  const offered = cardActionsOn(board, agenda.id);
  const actionRow = offered.length > 0 && (
    <CardActions board={board} offered={offered} onUse={close} />
  );
  const doomToken = (
    <Token
      kind="doom"
      count={board.doomInPlay}
      threshold={agenda.threshold}
      label={
        agenda.threshold === undefined
          ? t('header.doom', { doom: board.doomInPlay })
          : t('header.doomOf', { doom: board.doomInPlay, threshold: agenda.threshold })
      }
    />
  );
  return (
    <HeaderSlot label={t('header.agenda')} card="agenda" holder={agenda.id} onOpen={onOpen}>
      <HeaderCard
        kind="agenda"
        name={agenda.name}
        image={agenda.image}
        set={agenda.encounterSet}
        threshold={agenda.threshold}
        onOpen={full ? undefined : () => setZoomed(true)}
        tokens={{ card: agenda.id, held: board.tokensOn(agenda.id), usual: ['doom'] }}
      >
        {doomToken}
      </HeaderCard>
      {board.encounter.nextToAgenda.length > 0 && <HeaderPile pile="nextToAgenda" {...piles} />}
      {full && (
        <footer>
          {actionRow}
          {byHand.group()}
        </footer>
      )}
      {zoomed && !full && (
        <BookDetails
          kind="agenda"
          board={board}
          card={board.cardFace(agenda.id)}
          threshold={agenda.threshold}
          token={doomToken}
          value={{
            name: t('header.doomName'),
            count: board.doomInPlay,
            ...(agenda.threshold === undefined ? {} : { threshold: agenda.threshold }),
          }}
          advances={byHand.group(close)}
          onClose={close}
        />
      )}
      {byHand.dialog}
    </HeaderSlot>
  );
}
