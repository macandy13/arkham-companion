// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  atLocation,
  blankAsset,
  blankEnemy,
  blankLocation,
  cardCode,
  fixed,
  instanceId,
  newGame,
  PlayTable,
  setAside,
  trait,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { CardSideActions } from './CardSideActions';

const balcony = instanceId('balcony');
const villager = instanceId('villager');

/** The pills for the card `id` on `table`; `onDone` is a spy. */
const renderSidesOf = (table: PlayTable, id: typeof balcony, onDone = vi.fn()) => {
  render(
    <PlayingOn table={table}>
      <CardSideActions board={table.board} card={table.board.cardFace(id)} onDone={onDone} />
    </PlayingOn>,
  );
  return onDone;
};

describe('CardSideActions', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** The revealed Balcony, a villager there whose back is a story card of its own. */
  const balconyWithVillager = newGame()
    .withLocation(balcony, blankLocation('Balcony'), { revealed: true })
    .withCard(
      villager,
      blankEnemy('Frightened Villager', { back: cardCode('Calmed Villager') }),
      atLocation(balcony),
    )
    .withCardData(blankAsset('Calmed Villager'));

  it('turns the villager into the card on its back, and lets the view close', async () => {
    const table = PlayTable.start(balconyWithVillager);
    const onDone = renderSidesOf(table, villager);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Turn Frightened Villager over' }));
    });

    expect(table.board.cardFace(villager).name).toBe('Calmed Villager');
    expect(onDone).toHaveBeenCalled();
  });

  it('offers no Swap for a card without set-aside versions', () => {
    renderSidesOf(PlayTable.start(balconyWithVillager), villager);

    expect(screen.queryByRole('button', { name: /Swap/ })).toBeNull();
  });

  it('swaps the Balcony for its only set-aside version with one tap', async () => {
    const spectral = instanceId('spectral_balcony');
    const table = PlayTable.start(
      balconyWithVillager.withCard(
        spectral,
        { ...blankLocation('spectral'), name: 'Balcony', traits: [trait('Spectral')] },
        setAside,
      ),
    );
    renderSidesOf(table, balcony);

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Swap for the set-aside Balcony · Spectral' }),
      );
    });

    expect(table.board.cardFace(balcony).traits).toEqual([trait('Spectral')]);
  });

  it('gives the Balcony’s clue to its version from the menu', async () => {
    const spectral = instanceId('spectral_balcony');
    const table = PlayTable.start(
      newGame()
        .withLocation(balcony, blankLocation('Balcony', { clues: fixed(1) }), { revealed: true })
        .withCard(
          spectral,
          { ...blankLocation('spectral'), name: 'Balcony', traits: [trait('Spectral')] },
          setAside,
        ),
    );
    renderSidesOf(table, balcony);

    fireEvent.click(screen.getByRole('button', { name: 'Swap Balcony for…' }));
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Swap for the set-aside Balcony · Spectral, moving the tokens',
        }),
      );
    });

    expect(table.board.tokensOn(balcony)).toEqual({ clue: 1 });
  });
});
