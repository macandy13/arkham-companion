// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { blankLocation, instanceId, mapId, newGame, PlayTable } from '@arkham/engine';
import { initI18n } from '../i18n';
import { CardTextsContext } from '../catalog/cardTexts';
import { LocationTile } from './LocationTile';
import { TileLevelContext } from './tile_level';
import { PlayingOn } from '../state/gameActions.test_support';

const hallway = instanceId('hallway');

describe('LocationTile at the near level', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** The revealed Hallway, alone on its map. */
  const table = PlayTable.start(
    newGame()
      .withMap(mapId('main'), { name: 'House' })
      .withLocation(hallway, blankLocation('hallway'), { revealed: true }),
  );

  // The tile keeps its 150 height on the map and lays itself out like the card: the art window
  // (from 10, under the name plate) ends at 96, where the page with the text begins, so a card
  // without text shows a blank page.
  it.each([
    { printed: 'A mock effect.', page: 'A mock effect.' },
    { printed: undefined, page: '' },
  ])(
    'ends the art at 96 and prints $printed on the page below it: "$page"',
    ({ printed, page }) => {
      render(
        <PlayingOn table={table}>
          <CardTextsContext value={() => (printed ? { text: printed } : undefined)}>
            <svg>
              <TileLevelContext value="near">
                <LocationTile
                  location={table.board.location(hallway)}
                  attached={[]}
                  remindersOn={() => []}
                  sheet={table.board.cardFace(hallway)}
                  enemies={[]}
                  investigators={[]}
                  turnOrder={table.board}
                  dragOf={() => undefined}
                  x={0}
                  y={0}
                />
              </TileLevelContext>
            </svg>
          </CardTextsContext>
        </PlayingOn>,
      );

      const tile = screen.getByRole('group', { name: 'hallway' });
      expect(tile.querySelectorAll(':scope > rect')[1]?.getAttribute('height')).toBe(`${96 - 10}`);
      expect(screen.getByRole('region', { name: 'Card text' }).textContent).toBe(page);
    },
  );
});
