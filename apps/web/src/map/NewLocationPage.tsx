import type { BoardView, LocationView } from '@arkham/engine';
import { LocationValues } from './LocationDetails';
import { LocationCardText } from './LocationCardText';

/**
 * The page of the step's dialog (`StepPages`, MO.7) for a location the step put into play or
 * revealed: its shroud and clues (`LocationValues`) and what its card prints (`LocationCardText`),
 * since a tile on the map has no room for its forced abilities, actions or Victory, and the
 * players would miss them. The card stands beside the page, the side that shows.
 */
export function NewLocationPage({ board, location }: { board: BoardView; location: LocationView }) {
  return (
    <>
      <LocationValues location={location} />
      <LocationCardText card={board.cardFace(location.id)} location={location} />
    </>
  );
}
