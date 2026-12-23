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

  // Over the art an empty sheet would only hide it, so a card the catalog prints nothing for
  // keeps its art clear.
  it.each([
    { printed: 'A mock effect.', sheet: 'A mock effect.' },
    { printed: undefined, sheet: null },
  ])('lays the sheet over the art with the printed text $printed: $sheet', ({ printed, sheet }) => {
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

    expect(screen.queryByRole('region', { name: 'Card text' })?.textContent ?? null).toBe(sheet);
  });
});
