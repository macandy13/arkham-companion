// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  campaign,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { ChaosBag } from './ChaosBag';

const study = instanceId('study');
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');

describe('ChaosBag', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  /** Roland and Daisy in the study, with two −1s, a skull and an elder sign in the bag. */
  const game = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
    .withInvestigator(daisy, { name: 'Daisy Walker', locationId: study })
    .withChaosBag(['-1', 'skull', '-1', 'elderSign']);

  it('lays every token in the bag out one by one, in token order, then the add token', () => {
    const table = PlayTable.start(game);

    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('tab', { name: /^In the bag/ }));

    const contents = screen.getByRole('list', { name: 'Tokens in the bag' });
    expect(
      within(contents)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['−1', '−1', 'Skull', 'Elder Sign', '']);
    expect(within(contents).getAllByRole('button').at(-1)?.getAttribute('aria-label')).toBe(
      'Add a token',
    );
  });

  it('seals the token tapped on the investigator picked', async () => {
    const table = PlayTable.start(game);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('tab', { name: /^In the bag/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Elder Sign' }));
    fireEvent.click(screen.getByRole('button', { name: 'Seal Elder Sign on Daisy Walker' }));

    await waitFor(() =>
      expect(table.board.sealedTokens).toEqual([{ token: 'elderSign', investigatorId: daisy }]),
    );
  });

  it('releases a sealed token back into the bag', async () => {
    const table = PlayTable.start(game);
    table.play({ type: 'SealChaosToken', token: 'skull', investigatorId: roland });
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Sealed · 1' }));
    const sealed = screen.getByRole('list', { name: 'Sealed' });
    expect(within(sealed).getByRole('listitem').textContent).toBe('Skull on Roland Banks Release');
    fireEvent.click(
      within(sealed).getByRole('button', { name: 'Release Skull from Roland Banks' }),
    );

    await waitFor(() => expect(table.board.sealedTokens).toEqual([]));
    expect(table.board.chaosBag).toEqual(['-1', '-1', 'elderSign', 'skull']);
  });

  it('names the enemy a token is sealed on and releases it from there', async () => {
    const chosen = instanceId('chosen');
    const table = PlayTable.start(
      game.withCard(
        chosen,
        blankEnemy('chosen', { name: 'Chosen of Zburamoarte', keywords: [{ name: 'aloof' }] }),
        atLocation(study),
      ),
    );
    table.play({ type: 'SealChaosToken', token: 'skull', cardId: chosen });
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Sealed · 1' }));
    const sealed = screen.getByRole('list', { name: 'Sealed' });
    expect(within(sealed).getByRole('listitem').textContent).toBe(
      'Skull on Chosen of Zburamoarte Release',
    );
    fireEvent.click(
      within(sealed).getByRole('button', { name: 'Release Skull from Chosen of Zburamoarte' }),
    );

    await waitFor(() => expect(table.board.sealedTokens).toEqual([]));
  });

  it('moves to the next view with the right arrow key and back to the first with Home', () => {
    const table = PlayTable.start(game);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Draw' }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('In the bag · 4');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'In the bag · 4' }), { key: 'Home' });

    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Draw');
  });

  it('says so when no token is sealed', () => {
    const table = PlayTable.start(game);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Sealed · 0' }));

    expect(screen.getByRole('tabpanel').textContent).toBe('No token is sealed.');
  });

  it('returns a tapped bless token to the pool and adds a curse token from it', async () => {
    const table = PlayTable.start(game.withChaosBag(['bless', '-1']));
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('tab', { name: /^In the bag/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Bless' }));
    fireEvent.click(screen.getByRole('button', { name: 'Return a Bless token to the pool' }));
    await waitFor(() => expect(table.board.chaosBag).toEqual(['-1']));
    fireEvent.click(screen.getByRole('button', { name: 'Add a token' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a Curse token' }));

    await waitFor(() => expect(table.board.chaosBag).toEqual(['-1', 'curse']));
  });

  it('offers no bless token to add while all ten are in the bag', () => {
    const table = PlayTable.start(
      game.withChaosBag(Array.from({ length: 10 }, () => 'bless' as const)),
    );
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('tab', { name: /^In the bag/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Add a token' }));

    expect(screen.getByRole('button', { name: 'Add a Bless token' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.getByRole('button', { name: 'Add a Curse token' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it("closes a token's menu on Escape", () => {
    const table = PlayTable.start(game);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('tab', { name: /^In the bag/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Skull' }));
    fireEvent.keyDown(screen.getByRole('button', { name: 'Remove a Skull token' }), {
      key: 'Escape',
    });

    expect(screen.queryByRole('list', { name: 'Seal or remove the Skull' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Skull' }).getAttribute('aria-expanded')).toBe(
      'false',
    );
  });

  it('closes the add menu when a token is tapped', () => {
    const table = PlayTable.start(game);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('tab', { name: /^In the bag/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Add a token' }));
    fireEvent.click(screen.getByRole('button', { name: 'Skull' }));

    expect(screen.queryByRole('list', { name: 'Tokens to add' })).toBeNull();
    expect(screen.getByRole('list', { name: 'Seal or remove the Skull' })).toBeTruthy();
  });

  it('removes the tapped skull for the scenario, offering no campaign in a standalone game', async () => {
    const table = PlayTable.start(game);
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('tab', { name: /^In the bag/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Skull' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove a Skull token' }));

    await waitFor(() => expect(table.board.chaosBag).toEqual(['-1', '-1', 'elderSign']));
    expect(table.state.chaosBagChanges).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Remove for the campaign' })).toBeNull();
  });

  it('adds a cultist token for the rest of the campaign in a campaign game', async () => {
    const table = PlayTable.start(game.withCampaign(campaign.createEmptyLog()));
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('tab', { name: /^In the bag/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Add a token' }));
    fireEvent.click(screen.getByRole('button', { name: 'For the campaign' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a Cultist token' }));

    await waitFor(() =>
      expect(table.board.chaosBag).toEqual(['-1', 'skull', '-1', 'elderSign', 'cultist']),
    );
    expect(table.state.chaosBagChanges).toEqual([{ token: 'cultist', change: 'add' }]);
  });

  it('removes the tapped skull for the rest of the campaign in a campaign game', async () => {
    const table = PlayTable.start(game.withCampaign(campaign.createEmptyLog()));
    render(
      <PlayingOn table={table}>
        <ChaosBag board={table.board} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('tab', { name: /^In the bag/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Skull' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove for the campaign' }));

    await waitFor(() => expect(table.board.chaosBag).toEqual(['-1', '-1', 'elderSign']));
    expect(table.state.chaosBagChanges).toEqual([{ token: 'skull', change: 'remove' }]);
  });
});
