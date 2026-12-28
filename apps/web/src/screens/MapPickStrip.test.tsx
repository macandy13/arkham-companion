// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { initI18n } from '../i18n';
import { MapPickStrip } from './MapPickStrip';

describe('MapPickStrip', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  const strip = (onCancel = vi.fn()) =>
    render(
      <MapPickStrip
        label="Choose a spawn location"
        prompt="Tap the location where Ghoul Minion spawns"
        onCancel={onCancel}
      />,
    );

  it('names the job as a lowered strip, the kind of pick over it', () => {
    strip();

    const dialog = screen.getByRole('dialog', {
      name: 'Tap the location where Ghoul Minion spawns',
    });

    expect([dialog.dataset.lowered, dialog.textContent]).toEqual([
      'true',
      'Choose a spawn locationTap the location where Ghoul Minion spawns',
    ]);
  });

  it('calls the pick off when the strip is raised', () => {
    const onCancel = vi.fn();
    strip(onCancel);

    fireEvent.click(screen.getByRole('button', { name: 'Raise the dialog' }));

    expect(onCancel).toHaveBeenCalledOnce();
  });
});
