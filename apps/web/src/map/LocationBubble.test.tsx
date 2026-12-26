// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { EMPTY_TABLE_PROFILE, type PlacedToken } from '@arkham/carddata';
import { blankLocation, instanceId, newGame, PlayTable } from '@arkham/engine';
import { TableProfileContext } from '../catalog/table_profile';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { LocationBubble } from './LocationBubble';

describe('LocationBubble', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** The counted rows of the cellar's bubble, revealed or not, with the kinds the cards place on locations. */
  const countedRows = (revealed: boolean, placedOnLocations: readonly PlacedToken[]) => {
    const cellar = instanceId('cellar');
    const table = PlayTable.start(
      newGame().withLocation(cellar, blankLocation('cellar'), { revealed }),
    );
    const [location] = table.board.locations;
    if (!location) throw new Error('no cellar on the map');
    render(
      <PlayingOn table={table}>
        <TableProfileContext
          value={{
            ...EMPTY_TABLE_PROFILE,
            tokens: { enemy: new Set(), location: new Set(placedOnLocations) },
          }}
        >
          <LocationBubble
            location={location}
            tokens={{}}
            scenarioTokens={[]}
            anchor={document.body}
            onClose={() => {}}
          />
        </TableProfileContext>
      </PlayingOn>,
    );
    return screen.getAllByRole('region').map((region) => region.getAttribute('aria-label'));
  };

  it.each<{
    case: string;
    revealed: boolean;
    placed: readonly PlacedToken[];
    rows: string[];
  }>([
    { case: 'a revealed location', revealed: true, placed: [], rows: ['Clues', 'Doom'] },
    { case: 'an unrevealed location', revealed: false, placed: [], rows: ['Doom'] },
    {
      case: 'damage the cards place on locations',
      revealed: true,
      placed: ['damage'],
      rows: ['Clues', 'Doom', 'Damage'],
    },
    {
      case: 'clues the cards place, on an unrevealed location',
      revealed: false,
      placed: ['clue'],
      rows: ['Doom'],
    },
  ])('counts $rows for $case', ({ revealed, placed, rows }) => {
    expect(countedRows(revealed, placed)).toEqual(rows);
  });
});
