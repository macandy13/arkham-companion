// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  blankLocation,
  type ChaosToken,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { ChaosBag } from './ChaosBag';
import { stillInBag } from './ChaosBagDraw';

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

  it('opens on Draw, with the bag to tap and Pull a token', () => {
    const table = PlayTable.start(game);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Draw');
    expect(screen.getByRole('button', { name: 'The bag, 3 tokens: pull one' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pull a token' })).toBeTruthy();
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

    fireEvent.click(screen.getByRole('button', { name: 'The bag, 3 tokens: pull one' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pull another' }));

    const pulled = screen.getByRole('list', { name: 'Pulled tokens' });
    expect(
      within(pulled)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['−11st', 'Skull2nd']);
    expect(table.board.chaosBag).toEqual(['-1', 'skull', 'elderSign']);
  });

  it('offers no further pull once every token is out', () => {
    const table = PlayTable.start(game.withChaosBag(['skull']));
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pull a token' }));

    expect(screen.getByRole('button', { name: 'Pull another' })).toHaveProperty('disabled', true);
  });

  it('seals a tapped pulled token on Roland and takes it off the paper', async () => {
    const table = PlayTable.start(game);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pull a token' }));
    fireEvent.click(screen.getByRole('button', { name: '−11st' }));
    fireEvent.click(screen.getByRole('button', { name: 'Seal −1 on Roland Banks' }));

    await waitFor(() =>
      expect(table.board.sealedTokens).toEqual([{ token: '-1', investigatorId: roland }]),
    );
    expect(screen.queryByRole('list', { name: 'Pulled tokens' })).toBeNull();
  });

  it('puts a tapped pulled token back alone, keeping the others', () => {
    const table = PlayTable.start(game);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pull a token' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pull another' }));
    fireEvent.click(screen.getByRole('button', { name: '−11st' }));
    fireEvent.click(screen.getByRole('button', { name: 'Put the −1 back' }));

    const pulled = screen.getByRole('list', { name: 'Pulled tokens' });
    expect(
      within(pulled)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Skull1st']);
  });

  it('puts every pulled token back, showing the bag again', () => {
    const table = PlayTable.start(game);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pull a token' }));
    fireEvent.click(screen.getByRole('button', { name: 'Put them back' }));

    expect(screen.queryByRole('list', { name: 'Pulled tokens' })).toBeNull();
    expect(screen.getByRole('button', { name: 'The bag, 3 tokens: pull one' })).toBeTruthy();
  });
});

describe('stillInBag', () => {
  it.each<[string, ChaosToken[], ChaosToken[], ChaosToken[]]>([
    [
      'keeps pulls the bag holds, in order',
      ['-1', 'skull', '-1'],
      ['skull', '-1'],
      ['skull', '-1'],
    ],
    ['drops a pull whose token left the bag', ['-1'], ['skull', '-1'], ['-1']],
    ['keeps no more copies than the bag holds', ['-1', 'skull'], ['-1', '-1'], ['-1']],
  ])('%s', (_case, bag, pulled, kept) => {
    expect(stillInBag(bag, pulled)).toEqual(kept);
  });
});
