// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  attachedTo,
  blankAgenda,
  blankLocation,
  blankTreachery,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { AgendaStatus } from './AgendaStatus';

const study = instanceId('study');
const rising = instanceId('rising');
const alder = investigatorId('alder');

describe('AgendaStatus', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('fans Conspiracy of Blood attached to the agenda and tucks it under the details it opens', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withAgenda(rising, blankAgenda('rising_agenda', fixed(6)))
        .withCard(
          instanceId('conspiracy_of_blood'),
          blankTreachery('Conspiracy of Blood'),
          attachedTo(rising),
        )
        .withInvestigator(alder, { locationId: study }),
    );
    render(
      <PlayingOn table={table}>
        <AgendaStatus
          board={table.board}
          agenda={table.board.agendas[0]!}
          full={false}
          piles={{ board: table.board, onPutIntoPlay: () => {} }}
          onOpen={undefined}
        />
      </PlayingOn>,
    );

    fireEvent.click(
      within(screen.getByRole('region', { name: 'Agenda' })).getByRole('button', {
        name: '1 card attached to rising_agenda',
      }),
    );

    const details = screen.getByRole('dialog', { hidden: true, name: 'rising_agenda' });
    expect(
      within(details).getByRole('button', { hidden: true, name: 'Read Conspiracy of Blood' }),
    ).toBeDefined();
  });

  it('fans nothing while no card is attached to the agenda', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withAgenda(rising, blankAgenda('rising_agenda', fixed(6)))
        .withInvestigator(alder, { locationId: study }),
    );
    render(
      <PlayingOn table={table}>
        <AgendaStatus
          board={table.board}
          agenda={table.board.agendas[0]!}
          full={false}
          piles={{ board: table.board, onPutIntoPlay: () => {} }}
          onOpen={undefined}
        />
      </PlayingOn>,
    );

    expect(screen.queryByRole('button', { name: /attached to rising_agenda/ })).toBeNull();
  });
});
