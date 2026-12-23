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

  // The tile lays itself out like the card, its text on the page under the art, so a card the
  // catalog prints nothing for shows a blank page.
  it.each([
    { printed: 'A mock effect.', page: 'A mock effect.' },
    { printed: undefined, page: '' },
  ])('prints $printed on the page under the art: "$page"', ({ printed, page }) => {
    render(
      <PlayingOn table={table}>
        <CardTextsContext value={() => (printed ? { text: printed } : undefined)}>
          <svg>
            <TileLevelContext value="near">
              <LocationTile
                location={table.board.location(hallway)}
                attached={[]}
                remindersOn={() => []}
                page={table.board.cardFace(hallway)}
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

    expect(screen.getByRole('region', { name: 'Card text' }).textContent).toBe(page);
  });
});
