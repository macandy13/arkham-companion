import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardView, CardPlaceView, EncounterCardView, InvestigatorId } from '@arkham/engine';
import { ActionButton, ActionGroup } from '../screens/ActionRow';
import { SplitAction, type ActionWay } from '../screens/SplitAction';
import { usePlay } from '../screens/PlayContext';
import { MoveToAction } from '../screens/MoveToAction';

/** A pile's pick of one of its cards at random, as the chosen card's Random pill offers it. */
export interface RandomPick {
  /** The pill's full name ("Pick one of the 3 locations at random"). */
  name: string;
  onPick: () => void;
}

/** Who can draw the chosen card of a pile, and what a draw for one of them does. */
export interface PileDraw {
  drawers: readonly { id: InvestigatorId; name: string }[];
  onDraw: (investigatorId: InvestigatorId) => void;
}

/**
 * The chosen card of an encounter pile's actions, as the details windows' action row shows a
 * card's (`ActionGroup`, icon pills with one-word captions, the rarer ways behind a ⋮): Draw, a
 * pill per active investigator folded into one split pill (`draw`, the deck search and the
 * discard pile only); then Adjust: Spawn or Put into play for an enemy or location off the map,
 * Move (`MoveToAction`: a tap discards it, its menu lists every other place), and Random when
 * the pile holds more cards of its type (`onPickAtRandom`, MH.7b). Spawn, Put into play and Attach
 * to a location hand the card to `onPutIntoPlay`, for the players to tap the location on the map;
 * any other move keeps the pile open, as the players may look on. `children` are more groups
 * of the same row, the deck search's Shuffle. Nothing is pressed while a step is queued
 * (`usePlay().busy`).
 */
export function PileCardActions({
  board,
  card,
  draw,
  onPickAtRandom,
  onPutIntoPlay,
  children,
}: {
  board: BoardView;
  card: EncounterCardView;
  draw?: PileDraw | undefined;
  onPickAtRandom?: RandomPick | undefined;
  onPutIntoPlay: (card: EncounterCardView) => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const { busy } = usePlay();
  const face = board.cardFace(card.id);
  const putting = putsIntoPlay(board, card);
  const drawWays: ActionWay[] = (draw?.drawers ?? []).map((investigator) => ({
    key: investigator.id,
    name: t('encounter.drawFor', { name: investigator.name }),
    onPick: () => draw?.onDraw(investigator.id),
  }));
  const [firstDraw, ...otherDraws] = drawWays;
  return (
    <footer>
      {firstDraw && (
        <ActionGroup title={t('encounter.actions.draw')}>
          <SplitAction
            icon="cardAction"
            caption={t('encounter.actions.draw')}
            waysName={t('encounter.draw', { card: card.name })}
            primary={firstDraw}
            ways={otherDraws}
            disabled={busy}
          />
        </ActionGroup>
      )}
      <ActionGroup title={t('cardActions.adjust')}>
        {putting && (
          <ActionButton
            icon="move"
            caption={t(`encounter.actions.${putting}`)}
            name={t(`encounter.move.${putting}`)}
            disabled={busy}
            onClick={() => onPutIntoPlay(card)}
          />
        )}
        <MoveToAction board={board} card={face} onAttach={() => onPutIntoPlay(card)} />
        {onPickAtRandom && (
          <ActionButton
            icon="shuffle"
            caption={t('encounter.actions.random')}
            name={onPickAtRandom.name}
            disabled={busy}
            onClick={onPickAtRandom.onPick}
          />
        )}
      </ActionGroup>
      {children}
    </footer>
  );
}

/** Where an enemy already is on the map, so it spawns no more. */
const ON_MAP: ReadonlySet<CardPlaceView['kind']> = new Set(['atLocation', 'engaged']);

/**
 * How `card` comes onto the map, if it is off it: an enemy spawns, a location is put into play;
 * undefined for a card on the map or of another type, which moves like any card.
 */
function putsIntoPlay(
  board: BoardView,
  card: EncounterCardView,
): 'spawn' | 'putIntoPlay' | undefined {
  if (card.type === 'enemy' && !ON_MAP.has(board.placeOf(card.id).kind)) return 'spawn';
  if (card.type === 'location' && !board.locations.some(({ id }) => id === card.id))
    return 'putIntoPlay';
  return undefined;
}
