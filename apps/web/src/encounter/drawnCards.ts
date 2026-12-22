import type {
  BoardView,
  CardPlaceView,
  EncounterCardView,
  Event,
  InstanceId,
  InvestigatorId,
} from '@arkham/engine';
import { unique } from '@arkham/util';

/**
 * An encounter card one step drew or placed, for the notice of where it went (a `drawnCards` notice in `OpenGame.notices`):
 * the card, the investigator it was drawn for when the step drew it, and where it is now.
 */
export interface DrawnCard {
  card: EncounterCardView;
  drawnFor?: InvestigatorId;
  /** The investigator whose explore found this location (`LocationExplored`), set aside for the players to place. */
  exploredBy?: InvestigatorId;
  place: CardPlaceView;
}

/**
 * The encounter cards `events` (one step's) drew or moved out of the `resolving` zone, or found by
 * exploring (`LocationExplored`), in the order they were drawn, each read where it is now on `board`. A card the players see in a dialog
 * is left out (MI.2b): one still resolving, which the decision dialog shows until its revelation is
 * answered, and the one the board before the step (`before`) had resolving, whose dialog the step
 * answered, so the slip never tells a card twice.
 */
export function drawnCards(
  before: BoardView,
  board: BoardView,
  events: readonly Event[],
): DrawnCard[] {
  const drawnFor = new Map<InstanceId, InvestigatorId>();
  const exploredBy = new Map<InstanceId, InvestigatorId>();
  const answered = before.resolving?.id;
  const cards = unique(
    events.flatMap((event) => {
      if (event.type === 'EncounterCardDrawn') {
        drawnFor.set(event.cardId, event.investigatorId);
        return [event.cardId];
      }
      if (event.type === 'LocationExplored') {
        exploredBy.set(event.cardId, event.investigatorId);
        return [event.cardId];
      }
      return event.type === 'CardMoved' && event.from.kind === 'resolving' ? [event.cardId] : [];
    }),
  );
  return cards.flatMap((id): DrawnCard[] => {
    const place = board.placeOf(id);
    if (place.kind === 'resolving' || id === answered) return [];
    const investigator = drawnFor.get(id);
    const explorer = exploredBy.get(id);
    return [
      {
        card: board.encounterCard(id),
        ...(investigator === undefined ? {} : { drawnFor: investigator }),
        ...(explorer === undefined ? {} : { exploredBy: explorer }),
        place,
      },
    ];
  });
}
