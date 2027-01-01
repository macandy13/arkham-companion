import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type AgendaView, type BoardView } from '@arkham/engine';
import { HeaderPile, type PileProps } from '../encounter/EncounterPiles';
import { CardActions, cardActionsOn } from './ActionRow';
import { Token } from './Token';
import type { HeaderCardKind } from './useDetailView';
import { CardZoom } from './CardZoom';
import { HeaderSlot, HeaderCard, BookDetails } from './HeaderSlot';
import { AttachedPile } from './AttachedCards';
import { useAdvanceByHand } from './AdvanceByHand';

/**
 * The current `agenda` of one agenda deck as a landscape card (`data-card`, styled like the map's
 * card faces): its name and a big doom token with the doom its threshold counts
 * (`AgendaView.doomCounted`: all doom in play, but that on another deck's agenda); a
 * double tap opens the bubble of the tokens on the agenda itself (`TokenBubble`): its doom, which
 * card effects place, and any other token a card puts there, which the card also shows.
 * It takes doom dropped on it: from the token pool (`TokenPool`), or moved off a location. The
 * cards attached to it (Conspiracy of Blood) are fanned at its corner and open its details
 * (`AttachedPile`), and the cards in play next to the agenda deck (Tough Crowd) beside it (`HeaderPile`). Its
 * full card offers Advance in its Adjust group (`useAdvanceByHand`): to the next agenda, another
 * one or back, as a card says. Shown `full` (the phone's expanded header), a tap on the card opens
 * it full screen to read (`CardZoom`, MF.5d); otherwise it opens its details. A further agenda deck (Black Stars Rise) names its number in the
 * label; the cards next to the agenda deck lie beside the first deck's agenda.
 */
export function AgendaStatus({
  board,
  agenda,
  full,
  piles,
  onOpen,
}: {
  board: BoardView;
  agenda: AgendaView;
  full: boolean;
  piles: PileProps;
  onOpen: ((card: HeaderCardKind) => void) | undefined;
}) {
  const { t } = useTranslation();
  const [zoomed, setZoomed] = useState(false);
  // The details open from the attached cards' fan in the phone's full header too, which zooms its card.
  const [details, setDetails] = useState(false);
  const byHand = useAdvanceByHand(board, 'agenda', agenda);
  const doom = agenda.doomCounted;
  const close = () => {
    setZoomed(false);
    setDetails(false);
  };
  const offered = cardActionsOn(board, agenda.id);
  const actionRow = offered.length > 0 && (
    <CardActions board={board} offered={offered} onUse={close} />
  );
  const doomToken = (
    <Token
      kind="doom"
      count={doom}
      threshold={agenda.threshold}
      label={
        agenda.threshold === undefined
          ? t('header.doom', { doom })
          : t('header.doomOf', { doom, threshold: agenda.threshold })
      }
    />
  );
  const label =
    agenda.number === undefined
      ? t('header.agenda')
      : t('header.agendaDeck', { number: agenda.number });
  return (
    <HeaderSlot label={label} card="agenda" holder={agenda.id} onOpen={onOpen}>
      <HeaderCard
        kind="agenda"
        label={label}
        name={agenda.name}
        image={agenda.image}
        set={agenda.encounterSet}
        threshold={agenda.threshold}
        whole={full}
        onOpen={() => setZoomed(true)}
        tokens={{ card: agenda.id, held: board.tokensOn(agenda.id), usual: ['doom'] }}
      >
        {doomToken}
      </HeaderCard>
      <AttachedPile board={board} host={agenda.id} onOpen={() => setDetails(true)} />
      {agenda.number === undefined && board.encounter.nextToAgenda.length > 0 && (
        <HeaderPile pile="nextToAgenda" {...piles} />
      )}
      {full && (
        <footer>
          {actionRow}
          {byHand.group()}
        </footer>
      )}
      {zoomed && full && <CardZoom card={board.cardFace(agenda.id)} onClose={close} />}
      {((zoomed && !full) || details) && (
        <BookDetails
          kind="agenda"
          board={board}
          card={board.cardFace(agenda.id)}
          threshold={agenda.threshold}
          token={doomToken}
          value={{
            name: t('header.doomName'),
            count: doom,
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
