// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  cardCode,
  encounterDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { CardTextsContext } from '../catalog/cardTexts';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { DecisionDialog } from './DecisionDialog';

const study = instanceId('study');
const fog = instanceId('fog');
const alder = investigatorId('alder');
const fogCode = cardCode('Whispering Fog');
const fogText = 'Attached location gets +2 shroud.';

/** Alder in the study has drawn Whispering Fog, a treachery the game runs no rules of. */
const fogDrawn = () => {
  const table = PlayTable.start(
    newGame()
      .withLocation(study, blankLocation('Study'), { revealed: true })
      .withInvestigator(alder, { locationId: study })
      .withCard(fog, blankTreachery('Whispering Fog', { byHand: true }), encounterDeck),
  );
  table.drawEncounterCard(alder);
  return table;
};

/** The first open decision of `table`, Whispering Fog printing `printed` (none for `null`). */
const renderFirstDecision = (table: PlayTable, printed: string | null = fogText) => {
  const [decision] = table.board.decisions;
  if (!decision) throw new Error('a decision is open');
  render(
    <CardTextsContext.Provider
      value={(code) => (code === fogCode && printed !== null ? { text: printed } : undefined)}
    >
      <PlayingOn table={table}>
        <DecisionDialog board={table.board} decision={decision} />
      </PlayingOn>
    </CardTextsContext.Provider>,
  );
};

describe('ByHandPage', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('lists the text of the drawn Whispering Fog under its title as the job to do', () => {
    renderFirstDecision(fogDrawn());

    expect(screen.getByRole('heading', { name: 'Do Whispering Fog by hand' })).toBeDefined();
    expect(screen.getByRole('checkbox', { name: `${fogText} Do it at the table` })).toBeDefined();
  });

  it('keeps the printed lines of Whispering Fog apart in its job', () => {
    renderFirstDecision(
      fogDrawn(),
      'Revelation – Attach to your location.\nAttached location gets +2 shroud.',
    );

    expect(
      screen.getByRole('checkbox', {
        name: 'Revelation – Attach to your location. Attached location gets +2 shroud. Do it at the table',
      }),
    ).toBeDefined();
  });

  it('asks to do its text at the table when the catalog has no text for Whispering Fog', () => {
    renderFirstDecision(fogDrawn(), null);

    expect(
      screen.getByRole('checkbox', {
        name: 'Do its text at the table with your cards and on the board',
      }),
    ).toBeDefined();
  });

  it('ticks off its text as a job, which answers nothing', () => {
    const table = fogDrawn();
    renderFirstDecision(table);

    const job = screen.getByRole<HTMLInputElement>('checkbox', {
      name: `${fogText} Do it at the table`,
    });
    fireEvent.click(job);

    expect(job.checked).toBe(true);
    expect(table.board.decisions).toHaveLength(1);
  });

  it('reminds of Whispering Fog on the study, picked first, as it waits', async () => {
    const table = fogDrawn();
    renderFirstDecision(table);

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Whispering Fog' }));
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Study' }).checked).toBe(true);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remind' }));
    });

    expect(table.board.remindersOn({ card: study })).toMatchObject([{ text: fogText }]);
    expect(table.board.decisions).toHaveLength(1);
  });

  it('answers the decision on Done', async () => {
    const table = fogDrawn();
    renderFirstDecision(table);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    });

    expect(table.board.decisions).toEqual([]);
  });
});
