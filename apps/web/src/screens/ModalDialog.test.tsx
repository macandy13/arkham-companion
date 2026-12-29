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

  it('opens again as a plain dialog when it leaves the board free, Escape still calling its cancel', () => {
    const show = vi.spyOn(HTMLDialogElement.prototype, 'show');
    const onCancel = vi.fn();
    const page = (modal: boolean) => (
      <ModalDialog aria-label="Not possible" modal={modal} onCancel={onCancel}>
        Finish the turn first.
      </ModalDialog>
    );
    const { rerender } = render(page(true));

    rerender(page(false));
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Not possible' }), { key: 'Escape' });

    expect(show).toHaveBeenCalledOnce();
    expect(onCancel).toHaveBeenCalledOnce();
    show.mockRestore();
  });
});
