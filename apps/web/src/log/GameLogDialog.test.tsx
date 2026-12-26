// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  blankLocation,
  byName,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  writeNote,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { GameLogDialog } from './GameLogDialog';

describe('GameLogDialog', () => {
  const study = instanceId('study');
  const roland = investigatorId('roland');
  beforeAll(() => initI18n('en'));
  afterEach(cleanup);

  /** Roland Banks in the Study, his turn begun. */
  const rolandsTurn = newGame()
    .withLocation(study, blankLocation('Study'), { revealed: true })
    .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
    .withTurnOf(roland);

  it('heads the steps by round and phase in the order played, each with whose turn it was', () => {
    const table = PlayTable.start(rolandsTurn);
    table.takeDamage(byName('Roland Banks'), 2);
    table.endTurn(byName('Roland Banks'));

    render(
      <GameLogDialog
        log={{ ctx: table.ctx, state: table.state, entries: table.entries, stepTimes: new Map() }}
        onClose={() => {}}
      />,
    );

    const log = screen.getByRole('dialog', { name: 'Game log' });
    expect(
      within(log)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['Setup', 'Round 1 · Investigation']);
    const investigation = within(log).getByRole('listitem', { name: 'Round 1 · Investigation' });
    const steps = [...investigation.querySelectorAll('ol > li')];
    expect(steps.map((step) => step.querySelector('p')?.textContent)).toEqual([
      undefined,
      'Roland Banks',
      'Roland Banks',
      'Roland Banks',
    ]);
    expect(steps.map((step) => step.querySelector('ul')?.textContent)).toEqual([
      'Investigation phase begins',
      "Roland Banks's turn begins",
      'Roland Banks takes 2 damage',
      "Roland Banks's turn ends",
    ]);
  });

  it('lets the players change how much they rely on the helpers, showing the level they chose', () => {
    const table = PlayTable.start(rolandsTurn);
    const onRelianceChange = vi.fn();
    render(
      <GameLogDialog
        log={{ ctx: table.ctx, state: table.state, entries: table.entries, stepTimes: new Map() }}
        reliance="assist"
        onRelianceChange={onRelianceChange}
        onClose={() => {}}
      />,
    );
    const choice = screen.getByRole('combobox', { name: 'What the app tells you' });

    fireEvent.change(choice, { target: { value: 'auto' } });

    expect(choice).toHaveProperty('value', 'assist');
    expect(onRelianceChange).toHaveBeenCalledWith('auto');
  });

  it("names the scenario over the title, as the page's kicker", () => {
    const table = PlayTable.start(rolandsTurn);
    render(
      <GameLogDialog
        log={{ ctx: table.ctx, state: table.state, entries: table.entries, stepTimes: new Map() }}
        scenario="The Gathering"
        onClose={() => {}}
      />,
    );

    const log = screen.getByRole('dialog', { name: 'Game log' });
    expect(within(log).getByText('The Gathering')).toBeTruthy();
  });

  it('closes from its × button', () => {
    const table = PlayTable.start(rolandsTurn);
    const onClose = vi.fn();
    render(
      <GameLogDialog
        log={{ ctx: table.ctx, state: table.state, entries: table.entries, stepTimes: new Map() }}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalled();
  });

  it('goes back to a step after a confirm that counts the steps taken back, then closes', () => {
    const table = PlayTable.start(rolandsTurn);
    table.takeDamage(byName('Roland Banks'), 2);
    const damageStep = table.entries.at(-1)?.commandId;
    table.takeHorror(byName('Roland Banks'), 1);
    table.endTurn(byName('Roland Banks'));
    const onGoBack = vi.fn();
    const onClose = vi.fn();
    render(
      <GameLogDialog
        log={{ ctx: table.ctx, state: table.state, entries: table.entries, stepTimes: new Map() }}
        onGoBack={onGoBack}
        onClose={onClose}
      />,
    );
    const damage = screen.getByText('Roland Banks takes 2 damage').closest('ol > li');
    fireEvent.click(within(damage as HTMLElement).getByRole('button', { name: 'Go back here' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Go back to this step?' });
    expect(confirm.textContent).toContain('The 2 steps after it are taken back.');

    fireEvent.click(within(confirm).getByRole('button', { name: 'Go back here' }));

    expect(onGoBack).toHaveBeenCalledWith(damageStep);
    expect(onClose).toHaveBeenCalled();
  });

  it("puts a section's first step's way back on its heading's line, counting the steps after that step", () => {
    const table = PlayTable.start(rolandsTurn);
    table.takeDamage(byName('Roland Banks'), 2);
    render(
      <GameLogDialog
        log={{ ctx: table.ctx, state: table.state, entries: table.entries, stepTimes: new Map() }}
        onGoBack={() => {}}
        onClose={() => {}}
      />,
    );
    const investigation = screen.getByRole('listitem', { name: 'Round 1 · Investigation' });
    const phaseBegins = screen.getByText('Investigation phase begins').closest('ol > li');
    expect(within(phaseBegins as HTMLElement).queryByRole('button')).toBeNull();

    const heading = investigation.querySelector('header');
    fireEvent.click(within(heading as HTMLElement).getByRole('button', { name: 'Go back here' }));

    const confirm = screen.getByRole('alertdialog', { name: 'Go back to this step?' });
    expect(confirm.textContent).toContain('The 2 steps after it are taken back.');
  });

  it('offers no way back from the newest step, nor while the screen cannot go back', () => {
    const table = PlayTable.start(rolandsTurn);
    table.takeDamage(byName('Roland Banks'), 2);
    const { rerender } = render(
      <GameLogDialog
        log={{ ctx: table.ctx, state: table.state, entries: table.entries, stepTimes: new Map() }}
        onGoBack={() => {}}
        onClose={() => {}}
      />,
    );
    const newest = screen.getByText('Roland Banks takes 2 damage').closest('ol > li');
    expect(within(newest as HTMLElement).queryByRole('button')).toBeNull();

    rerender(
      <GameLogDialog
        log={{ ctx: table.ctx, state: table.state, entries: table.entries, stepTimes: new Map() }}
        onClose={() => {}}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Go back here' })).toBeNull();
  });

  describe('the players’ own entry', () => {
    const logOf = (table: PlayTable) => ({
      ctx: table.ctx,
      state: table.state,
      entries: table.entries,
      stepTimes: new Map(),
    });
    const leoFoundTheRelic = writeNote('Leo found the relic');

    it('performs the entry of the typed words and clears the line', () => {
      const onWrite = vi.fn();
      render(
        <GameLogDialog
          log={logOf(PlayTable.start(rolandsTurn))}
          writing={{
            busy: false,
            entry: (words) => (words === 'Leo found the relic' ? leoFoundTheRelic : undefined),
            note: () => undefined,
            onWrite,
          }}
          onClose={() => {}}
        />,
      );
      const line = screen.getByRole<HTMLInputElement>('textbox', {
        name: 'Write a note in the game log',
      });

      fireEvent.change(line, { target: { value: 'Leo found the relic' } });
      fireEvent.click(screen.getByRole('button', { name: 'Write' }));

      expect(onWrite).toHaveBeenCalledWith(leoFoundTheRelic);
      expect(line.value).toBe('');
    });

    it('waits while the words would write nothing', () => {
      render(
        <GameLogDialog
          log={logOf(PlayTable.start(rolandsTurn))}
          writing={{
            busy: false,
            entry: () => undefined,
            note: () => undefined,
            onWrite: () => {},
          }}
          onClose={() => {}}
        />,
      );

      fireEvent.change(screen.getByRole('textbox', { name: 'Write a note in the game log' }), {
        target: { value: 'Leo found the relic' },
      });

      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Write' }).disabled).toBe(true);
    });

    it('asks a campaign game which part of the campaign log the words go into', () => {
      const entry = vi.fn(() => undefined);
      render(
        <GameLogDialog
          log={logOf(PlayTable.start(rolandsTurn))}
          writing={{
            sections: {
              sheets: [{ kind: 'tally', record: 'hereticsUnleashed' }],
              storyKey: 'story.circleUndone',
            },
            busy: false,
            entry,
            note: () => undefined,
            onWrite: () => {},
          }}
          onClose={() => {}}
        />,
      );

      fireEvent.change(screen.getByRole('combobox', { name: 'Write in' }), {
        target: { value: 'hereticsUnleashed' },
      });

      expect(
        screen.getByRole('textbox', { name: 'Write a line in the campaign log' }),
      ).toBeTruthy();
      expect(entry).toHaveBeenLastCalledWith('', { kind: 'tally', record: 'hereticsUnleashed' });
    });

    it('writes a note for the game log only in a campaign game, past the campaign log', () => {
      const onWrite = vi.fn();
      render(
        <GameLogDialog
          log={logOf(PlayTable.start(rolandsTurn))}
          writing={{
            sections: { sheets: [], storyKey: 'story.circleUndone' },
            busy: false,
            entry: () => undefined,
            note: (words) => (words === 'Leo found the relic' ? leoFoundTheRelic : undefined),
            onWrite,
          }}
          onClose={() => {}}
        />,
      );

      fireEvent.change(screen.getByRole('textbox', { name: 'Write a line in the campaign log' }), {
        target: { value: 'Leo found the relic' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Game log only' }));

      expect(onWrite).toHaveBeenCalledWith(leoFoundTheRelic);
    });

    it('offers no line to write on without a way to write', () => {
      render(<GameLogDialog log={logOf(PlayTable.start(rolandsTurn))} onClose={() => {}} />);

      expect(screen.queryByRole('textbox')).toBeNull();
    });
  });
});
