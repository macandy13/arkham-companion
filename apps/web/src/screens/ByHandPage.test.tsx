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

/** The first open decision of `table`, Whispering Fog printing `fogText`. */
const renderFirstDecision = (table: PlayTable) => {
  const [decision] = table.board.decisions;
  if (!decision) throw new Error('a decision is open');
  render(
    <CardTextsContext.Provider value={(code) => (code === fogCode ? { text: fogText } : undefined)}>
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

  it('shows the text of the drawn Whispering Fog under its title', () => {
    renderFirstDecision(fogDrawn());

    expect(screen.getByRole('heading', { name: 'Do Whispering Fog by hand' })).toBeDefined();
    expect(screen.getByRole('region', { name: 'Card text' }).textContent).toBe(fogText);
  });

  it('lists doing its text at the table as a job to tick off, which answers nothing', () => {
    const table = fogDrawn();
    renderFirstDecision(table);

    const job = screen.getByRole<HTMLInputElement>('checkbox', {
      name: 'Do its text at the table with your cards and on the board',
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
