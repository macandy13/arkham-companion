// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { blankLocation, instanceId, investigatorId, newGame, PlayTable } from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { ChaosBag } from './ChaosBag';

const study = instanceId('study');
const roland = investigatorId('roland');

describe('ChaosBag Draw view', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  /** Roland in the study, with a −1, a skull and an elder sign in the bag. */
  const game = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
    .withChaosBag(['-1', 'skull', 'elderSign']);

  it('opens on Draw, with a ? token to pull one and no other button', () => {
    const table = PlayTable.start(game);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Draw');
    const panel = screen.getByRole('tabpanel');
    expect(
      within(panel)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Pull a token, 3 left in the bag']);
  });

  it('pulls one more token with each tap, in order, and leaves them in the bag', () => {
    const table = PlayTable.start(game);
    // Each pull takes the first token not pulled yet: the −1, then the skull.
    vi.spyOn(Math, 'random').mockReturnValue(0);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pull a token, 3 left in the bag' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pull a token, 2 left in the bag' }));

    const pulled = screen.getByRole('list', { name: 'Pulled tokens' });
    expect(
      within(pulled)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['1st: −1', '2nd: Skull']);
    expect(table.board.chaosBag).toEqual(['-1', 'skull', 'elderSign']);
  });

  it('ends the row of pulled tokens on the ? token', () => {
    const table = PlayTable.start(game);
    // The pull takes the first token in the bag: the −1.
    vi.spyOn(Math, 'random').mockReturnValue(0);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pull a token, 3 left in the bag' }));

    const row = screen
      .getByRole('list', { name: 'Pulled tokens' })
      .closest<HTMLElement>('[data-part="draw-row"]');
    expect(
      within(row!)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['1st: −1', 'Pull a token, 2 left in the bag']);
  });

  it('offers no further pull once every token is out', () => {
    const table = PlayTable.start(game.withChaosBag(['skull']));
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pull a token, 1 left in the bag' }));

    expect(screen.getByRole('button', { name: 'Pull a token, 0 left in the bag' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('seals a tapped pulled token on Roland and takes it off the paper', async () => {
    const table = PlayTable.start(game);
    // The pull takes the first token in the bag, the −1.
    vi.spyOn(Math, 'random').mockReturnValue(0);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pull a token, 3 left in the bag' }));
    fireEvent.click(screen.getByRole('button', { name: '1st: −1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Seal −1 on Roland Banks' }));

    await waitFor(() =>
      expect(table.board.sealedTokens).toEqual([{ token: '-1', investigatorId: roland }]),
    );
    expect(screen.queryByRole('list', { name: 'Pulled tokens' })).toBeNull();
  });

  it('puts a tapped pulled token back alone, keeping the others', () => {
    const table = PlayTable.start(game);
    // Each pull takes the first token not pulled yet: the −1, then the skull.
    vi.spyOn(Math, 'random').mockReturnValue(0);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pull a token, 3 left in the bag' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pull a token, 2 left in the bag' }));
    fireEvent.click(screen.getByRole('button', { name: '1st: −1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Put the −1 back' }));

    const pulled = screen.getByRole('list', { name: 'Pulled tokens' });
    expect(
      within(pulled)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(['1st: Skull']);
  });

  it('puts every pulled token back, leaving only the ? token', () => {
    const table = PlayTable.start(game);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pull a token, 3 left in the bag' }));
    fireEvent.click(screen.getByRole('button', { name: 'Put them back' }));

    expect(screen.queryByRole('list', { name: 'Pulled tokens' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Pull a token, 3 left in the bag' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Put them back' })).toBeNull();
  });
});
