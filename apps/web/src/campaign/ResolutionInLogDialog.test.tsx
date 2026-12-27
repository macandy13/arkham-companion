// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { scenarioId } from '@arkham/engine';
import { initI18n } from '../i18n';
import { ResolutionInLogDialog } from './ResolutionInLogDialog';

describe('ResolutionInLogDialog', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** The dialog over The Gathering, whose resolution the log holds already. */
  function renderOverTheGathering() {
    const onOpenLog = vi.fn();
    const onLater = vi.fn();
    render(
      <ResolutionInLogDialog
        scenarioId={scenarioId('the-gathering')}
        busy={false}
        onOpenLog={onOpenLog}
        onLater={onLater}
      />,
    );
    return {
      dialog: screen.getByRole('dialog', { name: 'The scenario is over' }),
      onOpenLog,
      onLater,
    };
  }

  it('says the resolution is in the log already and names the scenario', () => {
    const { dialog } = renderOverTheGathering();

    expect(dialog.textContent).toContain('The Gathering');
    expect(dialog.textContent).toContain('resolution is already in the campaign log');
  });

  it('opens the campaign log, its one primary', () => {
    const { dialog, onOpenLog, onLater } = renderOverTheGathering();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Open the campaign log' }));

    expect(onOpenLog).toHaveBeenCalledOnce();
    expect(onLater).not.toHaveBeenCalled();
  });

  it('keeps the players at the board with Not yet', () => {
    const { dialog, onOpenLog, onLater } = renderOverTheGathering();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Not yet' }));

    expect(onLater).toHaveBeenCalledOnce();
    expect(onOpenLog).not.toHaveBeenCalled();
  });
});
