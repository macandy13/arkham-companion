// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { initI18n } from '../i18n';
import { ChoiceRows } from './ChoiceRows';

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
