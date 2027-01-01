// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { blankAgenda, blankLocation, fixed, instanceId, newGame, PlayTable } from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { AgendaStatus } from './AgendaStatus';
import { tapOnce } from './useDoubleTap.test_support';

const rising_dread = instanceId('rising_dread');

describe('the name of a card in the header', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** Draws the agenda "rising_dread" in the header of a tablet and returns its name's button. */
  function agendaName() {
    const table = PlayTable.start(
      newGame()
        .withLocation(instanceId('study'), blankLocation('study'))
        .withAgenda(rising_dread, blankAgenda('rising_dread', fixed(3))),
    );
    render(
      <PlayingOn table={table}>
        <AgendaStatus
          board={table.board}
          agenda={table.board.agenda!}
          full={false}
          piles={{ board: table.board, onPutIntoPlay: () => {} }}
          onOpen={undefined}
        />
      </PlayingOn>,
    );
    return screen.getByRole('button', { name: 'rising_dread' });
  }

  // A browser reports a click's count of taps as `detail`, 0 for a key press.
  const tap = { detail: 1 };
  const keyPress = { detail: 0 };

  it('opens the card at once on a key press', () => {
    const name = agendaName();

    fireEvent.click(name, keyPress);

    expect(screen.getByRole('dialog', { name: 'rising_dread' })).toBeTruthy();
  });

  it('opens the card on a single tap once no second one came', () => {
    const name = agendaName();

    tapOnce(name, tap);

    expect(screen.getByRole('dialog', { name: 'rising_dread' })).toBeTruthy();
  });

  it('opens the bubble of its tokens on a double tap, not the card', () => {
    const name = agendaName();

    fireEvent.click(name, tap);
    fireEvent.click(name, tap);

    expect(screen.getByRole('complementary', { name: 'rising_dread' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
