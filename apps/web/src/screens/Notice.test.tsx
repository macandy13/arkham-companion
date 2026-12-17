// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Notice } from './Notice';

describe('Notice', () => {
  afterEach(cleanup);

  it('is named by its kicker and offers its actions', () => {
    const onCancel = vi.fn();
    render(
      <Notice kicker="Choose a spawn location" actions={[{ label: 'Cancel', onClick: onCancel }]}>
        <p>Tap the location where the Ghoul Priest spawns</p>
      </Notice>,
    );

    const notice = screen.getByRole('status', { name: 'Choose a spawn location' });
    fireEvent.click(within(notice).getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('speaks a refusal at once', () => {
    render(
      <Notice role="alert" kicker="Not possible">
        <p>Roland Banks has no actions left.</p>
      </Notice>,
    );

    expect(screen.getByRole('alert', { name: 'Not possible' }).textContent).toContain(
      'no actions left',
    );
  });
});
