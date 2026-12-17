// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Menu } from './Menu';

/** A cover's menu with one entry, Rename, beside a heading to press outside it. */
function renderCoverMenu() {
  render(
    <>
      <h1>Shelf</h1>
      <Menu icon="more" label="More for The Gathering">
        {(close) => (
          <ul>
            <li>
              <button type="button" onClick={close}>
                Rename
              </button>
            </li>
          </ul>
        )}
      </Menu>
    </>,
  );
}

const toggle = () => screen.getByRole('button', { name: 'More for The Gathering' });

describe('Menu', () => {
  afterEach(cleanup);

  it('opens its entries under its button and says so', () => {
    renderCoverMenu();

    fireEvent.click(toggle());

    expect(screen.getByRole('button', { name: 'Rename' })).toBeTruthy();
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
  });

  it.each([
    { way: 'its button again', dismiss: () => fireEvent.click(toggle()) },
    {
      way: 'a press outside it',
      dismiss: () => fireEvent.pointerDown(screen.getByRole('heading', { name: 'Shelf' })),
    },
    { way: 'Escape', dismiss: () => fireEvent.keyDown(toggle(), { key: 'Escape' }) },
    {
      way: 'an entry that acts',
      dismiss: () => fireEvent.click(screen.getByRole('button', { name: 'Rename' })),
    },
  ])('closes on $way', ({ dismiss }) => {
    renderCoverMenu();
    fireEvent.click(toggle());

    dismiss();

    expect(screen.queryByRole('button', { name: 'Rename' })).toBeNull();
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
  });

  it('stays open on a press inside it', () => {
    renderCoverMenu();
    fireEvent.click(toggle());

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Rename' }));

    expect(screen.getByRole('button', { name: 'Rename' })).toBeTruthy();
  });

  it('keeps Escape from the dialog around it', () => {
    let dialogHeardEscape = false;
    render(
      <div
        role="dialog"
        onKeyDown={(event) => {
          if (event.key === 'Escape') dialogHeardEscape = true;
        }}
      >
        <Menu icon="menu" label="Menu" navLabel="Places">
          {() => <a href="/">Games</a>}
        </Menu>
      </div>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.keyDown(screen.getByRole('link', { name: 'Games' }), { key: 'Escape' });

    expect(dialogHeardEscape).toBe(false);
    expect(screen.queryByRole('link', { name: 'Games' })).toBeNull();
  });
});
