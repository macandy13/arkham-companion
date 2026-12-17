// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SplitAction } from './SplitAction';

const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const menuLines = () =>
  screen
    .getAllByRole('button')
    .filter((button) => button.closest('ul') !== null)
    .map((button) => button.textContent);

describe('SplitAction', () => {
  afterEach(cleanup);

  /** A fight as an action, with a free fight and one by card effect for daisy as its ways. */
  const renderFight = ({ withAction }: { withAction: boolean }) => {
    const picked = vi.fn<(way: string) => void>();
    render(
      <SplitAction
        icon="fight"
        caption="Fight"
        waysName="Ways to fight"
        {...(withAction
          ? {
              primary: {
                key: 'action',
                actions: 1,
                name: 'Fight · 1 action',
                onPick: () => picked('action'),
              },
            }
          : {})}
        ways={[
          { key: 'free', actions: 0, name: 'Fight, no action', onPick: () => picked('free') },
          { key: 'daisy', name: 'Fight by card effect · daisy', onPick: () => picked('daisy') },
        ]}
        disabled={false}
      />,
    );
    return picked;
  };

  it('fights as an action on a tap of the pill, without opening its ways', () => {
    const picked = renderFight({ withAction: true });

    tap('Fight · 1 action');

    expect(picked).toHaveBeenCalledWith('action');
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('lists the action first, then the other ways, and closes once one is picked', () => {
    const picked = renderFight({ withAction: true });

    tap('Ways to fight');
    const lines = menuLines();
    fireEvent.click(screen.getByText('Fight by card effect · daisy'));

    expect(lines).toEqual(['Fight · 1 action', 'Fight, no action', 'Fight by card effect · daisy']);
    expect(picked).toHaveBeenCalledWith('daisy');
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('opens the ways from the pill itself when there is no action to take', () => {
    renderFight({ withAction: false });

    tap('Ways to fight');

    expect(menuLines()).toEqual(['Fight, no action', 'Fight by card effect · daisy']);
  });

  it.each([
    { close: 'Escape', act: () => fireEvent.keyDown(screen.getByRole('list'), { key: 'Escape' }) },
    { close: 'a press elsewhere', act: () => fireEvent.pointerDown(document.body) },
  ])('closes its ways on $close without picking one', ({ act }) => {
    const picked = renderFight({ withAction: true });

    tap('Ways to fight');
    act();

    expect(screen.queryByRole('list')).toBeNull();
    expect(picked).not.toHaveBeenCalled();
  });

  describe("in a window's action row", () => {
    /** The fight's split pill in a group of an action row (`footer`), with no free way. */
    const renderRow = () => {
      const picked = vi.fn<(way: string) => void>();
      render(
        <footer aria-label="Action row">
          <section aria-label="Actions">
            <SplitAction
              icon="fight"
              caption="Fight"
              waysName="Ways to fight"
              ways={[
                {
                  key: 'daisy',
                  name: 'Fight by card effect · daisy',
                  onPick: () => picked('daisy'),
                },
              ]}
              disabled={false}
            />
          </section>
        </footer>,
      );
      return picked;
    };

    it("unfolds the ways as a tray at the row's foot, outside the pill's group", () => {
      renderRow();

      tap('Ways to fight');

      const tray = screen.getByRole('list', { name: 'Ways to fight' });
      expect(tray.parentElement?.getAttribute('aria-label')).toBe('Action row');
      expect(tray.parentElement?.lastElementChild).toBe(tray);
    });

    it('stays open on a press in the tray, and takes the way picked there', () => {
      const picked = renderRow();
      tap('Ways to fight');

      fireEvent.pointerDown(screen.getByRole('button', { name: 'Fight by card effect · daisy' }));
      const stillOpen = screen.queryByRole('list', { name: 'Ways to fight' });
      tap('Fight by card effect · daisy');

      expect(stillOpen).not.toBeNull();

      expect(picked).toHaveBeenCalledWith('daisy');
      expect(screen.queryByRole('list', { name: 'Ways to fight' })).toBeNull();
    });
  });
});
