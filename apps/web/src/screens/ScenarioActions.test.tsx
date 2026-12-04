// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { blankLocation, instanceId, investigatorId, newGame, PlayTable } from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { ScenarioActions } from './ScenarioCounters';

const study = instanceId('study');

describe('ScenarioActions, its random investigator', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('picks Alder or Brook at random and names who it picked', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(investigatorId('alder'), { name: 'Alder', locationId: study })
        .withInvestigator(investigatorId('brook'), { name: 'Brook', locationId: study }),
    );
    const pill = () => (
      <PlayingOn table={table}>
        <ScenarioActions board={table.board} />
      </PlayingOn>
    );
    const { rerender } = render(pill());

    fireEvent.click(screen.getByRole('button', { name: 'Pick an investigator at random' }));
    await act(async () => {});
    rerender(pill());

    expect(screen.getByText(/^Picked at random: (Alder|Brook)$/)).toBeTruthy();
  });

  it('offers no pick while only Alder plays', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(investigatorId('alder'), { name: 'Alder', locationId: study }),
    );

    render(
      <PlayingOn table={table}>
        <ScenarioActions board={table.board} />
      </PlayingOn>,
    );

    expect(screen.queryByRole('button', { name: 'Pick an investigator at random' })).toBeNull();
  });
});
