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

  it('floats its ways on a sheet titled with them, under the pressed ⋮', () => {
    renderFight({ withAction: true });

    tap('Ways to fight');

    const sheet = screen.getByRole('complementary', { name: 'Ways to fight' });
    expect(sheet.dataset['bubble']).toBe('menu');
    expect(sheet.hasAttribute('data-below')).toBe(true);
    expect(sheet.contains(screen.getByRole('list', { name: 'Ways to fight' }))).toBe(true);
  });

  it("stays open while its list scrolls, and a press on the ⋮ isn't one outside: its tap closes it", () => {
    renderFight({ withAction: true });

    tap('Ways to fight');
    fireEvent.scroll(screen.getByRole('list', { name: 'Ways to fight' }));
    const afterScroll = screen.queryByRole('list');
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Ways to fight' }));
    tap('Ways to fight');

    expect(afterScroll).not.toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('keeps the rarer ways behind its last line until that is tapped', () => {
    const picked = vi.fn<(way: string) => void>();
    render(
      <SplitAction
        icon="move"
        caption="Move"
        waysName="Move voices to…"
        ways={[{ key: 'discard', name: 'Discard voices', onPick: () => picked('discard') }]}
        more={{
          name: 'More places…',
          ways: [{ key: 'beneath', name: 'Beneath the act', onPick: () => picked('beneath') }],
        }}
        disabled={false}
      />,
    );

    tap('Move voices to…');
    const before = menuLines();
    tap('More places…');
    const after = menuLines();
    tap('Beneath the act');

    expect(before).toEqual(['Discard voices', 'More places…']);
    expect(after).toEqual(['Discard voices', 'Beneath the act']);
    expect(picked).toHaveBeenCalledWith('beneath');
  });
});
