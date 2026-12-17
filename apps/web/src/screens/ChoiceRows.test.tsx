// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { initI18n } from '../i18n';
import { ChoiceRows, TickRows } from './ChoiceRows';

describe('ChoiceRows', () => {
  beforeAll(() => initI18n('en'));
  afterEach(cleanup);

  const resolutions = [
    { key: 'R1', label: 'Resolution 1', mark: 'R1' },
    { key: 'none', label: 'No resolution', mark: '—', fromTheGame: true },
  ];

  it('names each row by what it picks, tagging the game’s pick, without its key', () => {
    render(
      <ChoiceRows
        legend="Which resolution?"
        name="outcome"
        rows={resolutions}
        picked="none"
        onPick={() => {}}
      />,
    );

    expect(screen.getByRole('radio', { name: 'Resolution 1' })).toHaveProperty('checked', false);
    expect(screen.getByRole('radio', { name: 'No resolution from the game' })).toHaveProperty(
      'checked',
      true,
    );
  });

  it('picks the row the players tap', () => {
    const onPick = vi.fn();
    render(
      <ChoiceRows
        legend="Which resolution?"
        name="outcome"
        rows={resolutions}
        picked="none"
        onPick={onPick}
      />,
    );

    fireEvent.click(screen.getByText('Resolution 1'));

    expect(onPick).toHaveBeenCalledWith('R1');
  });
});

describe('TickRows', () => {
  afterEach(cleanup);

  const packs = [
    { key: 'core', label: 'Core Set' },
    { key: 'dunwich', label: 'The Dunwich Legacy' },
  ];

  it('ticks the rows picked and toggles the one tapped', () => {
    const onToggle = vi.fn();
    render(
      <TickRows
        legend="Night of the Zealot"
        rows={packs}
        picked={new Set(['core'])}
        onToggle={onToggle}
      />,
    );

    fireEvent.click(screen.getByRole('checkbox', { name: 'The Dunwich Legacy' }));

    expect(screen.getByRole('checkbox', { name: 'Core Set' })).toHaveProperty('checked', true);
    expect(onToggle).toHaveBeenCalledWith('dunwich', true);
  });
});
