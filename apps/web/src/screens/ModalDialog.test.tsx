// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ModalDialog } from './ModalDialog';

describe('ModalDialog', () => {
  afterEach(cleanup);

  it('opens modal as it mounts', () => {
    render(
      <ModalDialog aria-label="Delete the game" onCancel={() => {}}>
        Sure?
      </ModalDialog>,
    );

    expect(screen.getByRole('dialog', { name: 'Delete the game' })).toHaveProperty('open', true);
  });

  it('leaves closing on Escape to the caller and keeps it from the dialog it opened from', () => {
    const onOuterCancel = vi.fn();
    const onInnerCancel = vi.fn();
    render(
      <ModalDialog aria-label="Card details" onCancel={onOuterCancel}>
        <ModalDialog aria-label="Attach a card" onCancel={onInnerCancel}>
          Pick one
        </ModalDialog>
      </ModalDialog>,
    );
    const inner = screen.getByRole('dialog', { name: 'Attach a card' });
    const escape = new Event('cancel', { cancelable: true });

    fireEvent(inner, escape);

    expect(onInnerCancel).toHaveBeenCalledOnce();
    expect(onOuterCancel).not.toHaveBeenCalled();
    expect(escape.defaultPrevented).toBe(true);
  });
});
