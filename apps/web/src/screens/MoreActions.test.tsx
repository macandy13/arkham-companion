// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { initI18n } from '../i18n';
import { ActionButton } from './ActionRow';
import { MoreActions } from './MoreActions';
import { SplitAction } from './SplitAction';

const tray = () => screen.queryByRole('complementary', { name: 'More ways to adjust ghoul' });

describe('MoreActions', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /**
   * A More pill holding Defeat and a Move to… pill whose ⋮ offers the victory display, in an open
   * dialog as on a card's details, which the tray is drawn into.
   */
  const renderGhoulTray = () => {
    const done = vi.fn<(what: string) => void>();
    render(
      <dialog open aria-label="ghoul">
        <MoreActions title="More ways to adjust ghoul" disabled={false}>
          <ActionButton
            icon="defeat"
            caption="Defeat"
            name="Defeat"
            disabled={false}
            onClick={() => done('defeat')}
          />
          <SplitAction
            icon="discard"
            caption="Discard"
            waysName="Move ghoul to…"
            ways={[{ key: 'victory', name: 'Victory display', onPick: () => done('victory') }]}
            disabled={false}
          />
        </MoreActions>
      </dialog>,
    );
    return done;
  };

  it('shows only the More pill until it is tapped, then its pills on a tray', () => {
    renderGhoulTray();

    expect(screen.queryByRole('button', { name: 'Defeat' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'More ways to adjust ghoul' }));

    expect(tray()).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Defeat' })).toBeDefined();
  });

  it('closes the tray once a pill there is used', () => {
    const done = renderGhoulTray();
    fireEvent.click(screen.getByRole('button', { name: 'More ways to adjust ghoul' }));

    fireEvent.click(screen.getByRole('button', { name: 'Defeat' }));

    expect(done).toHaveBeenCalledWith('defeat');
    expect(tray()).toBeNull();
  });

  it('keeps the tray open under a pill’s own menu, and closes both once a way is picked', () => {
    const done = renderGhoulTray();
    fireEvent.click(screen.getByRole('button', { name: 'More ways to adjust ghoul' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move ghoul to…' }));

    const victory = screen.getByRole('button', { name: 'Victory display' });
    fireEvent.pointerDown(victory);
    expect(tray()).not.toBeNull();
    fireEvent.click(victory);

    expect(done).toHaveBeenCalledWith('victory');
    expect(tray()).toBeNull();
  });

  it('offers no More pill when there is nothing rare', () => {
    render(
      <MoreActions title="More ways to adjust ghoul" disabled={false}>
        {false}
      </MoreActions>,
    );

    expect(screen.queryByRole('button', { name: 'More ways to adjust ghoul' })).toBeNull();
  });
});
