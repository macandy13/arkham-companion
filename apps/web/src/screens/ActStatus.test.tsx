// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankAct,
  blankLocation,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { ActStatus } from './ActStatus';

const study = instanceId('study');
const ritual = instanceId('ritual');
const alder = investigatorId('alder');

describe('ActStatus', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('places a clue on an act that takes clues on it from the bubble a double tap opens', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withAct(
          ritual,
          blankAct('ritual_act', { advance: { kind: 'cluesOnSelf', clues: fixed(3) } }),
        )
        .withInvestigator(alder, { locationId: study }),
    );
    render(
      <PlayingOn table={table}>
        <ActStatus
          board={table.board}
          full={false}
          piles={{ board: table.board, onPutIntoPlay: () => {} }}
          onOpen={undefined}
        />
      </PlayingOn>,
    );
    const card = within(screen.getByRole('region', { name: 'Act' })).getByRole('img', {
      name: 'Clues 0 / 3',
    });

    fireEvent.click(card);
    fireEvent.click(card);
    fireEvent.click(
      within(screen.getByRole('complementary', { name: 'ritual_act' })).getByRole('button', {
        name: 'Add a clue',
      }),
    );

    await expect.poll(() => table.board.act?.clues).toBe(1);
  });
});
