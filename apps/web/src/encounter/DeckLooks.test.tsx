// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { EncounterPiles } from './EncounterPiles';
import { DeckLooksProvider } from './DeckLooks';
import { PlayingOn } from '../state/gameActions.test_support';

const study = instanceId('study');
const alder = investigatorId('alder');

describe('the encounter deck keeps its looked-at cards face up, Ancient Evils on Rotting Remains on Swarm of Rats', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  const deckTable = () =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withCard(instanceId('ancient_evils'), blankTreachery('Ancient Evils'), {
          kind: 'encounterDeck',
        })
        .withCard(instanceId('rotting_remains'), blankTreachery('Rotting Remains'), {
          kind: 'encounterDeck',
        })
        .withCard(instanceId('swarm_of_rats'), blankEnemy('Swarm of Rats'), {
          kind: 'encounterDeck',
        }),
    );

  /** The header's encounter deck under the header's looks, turned over twice and closed. */
  const lookAtTwoAndClose = (table: PlayTable) => {
    const header = () => (
      <DeckLooksProvider>
        <PlayingOn table={table}>
          <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
        </PlayingOn>
      </DeckLooksProvider>
    );
    const { rerender } = render(header());
    fireEvent.click(screen.getByRole('button', { name: '3 cards left in the encounter deck' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Encounter deck' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Turn over the next card, 3 cards left' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Turn over the next card, 2 cards left' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Close' }));
    return () => rerender(header());
  };

  it('shows Ancient Evils face up on the deck with 2 looked at once the dialog closes', () => {
    lookAtTwoAndClose(deckTable());

    const deck = screen.getByRole('button', { name: /cards left in the encounter deck/ });
    expect(within(deck).getByRole('img', { name: 'Ancient Evils' })).toBeTruthy();
    expect(within(deck).getByText('2 looked at')).toBeTruthy();
  });

  it('opens on both cards still turned over', () => {
    lookAtTwoAndClose(deckTable());

    fireEvent.click(screen.getByRole('button', { name: /cards left in the encounter deck/ }));

    const row = within(
      within(screen.getByRole('dialog', { name: 'Encounter deck' })).getByRole('list', {
        name: 'Encounter deck',
      }),
    );
    expect(row.getAllByRole('button').map((button) => button.ariaLabel)).toEqual([
      'Ancient Evils',
      'Rotting Remains',
      'Turn over the next card, 1 card left',
    ]);
  });

  it('shows Rotting Remains face up with 1 looked at once Alder draws Ancient Evils', async () => {
    const table = deckTable();
    const refresh = lookAtTwoAndClose(table);
    fireEvent.click(screen.getByRole('button', { name: /cards left in the encounter deck/ }));
    const dialog = within(screen.getByRole('dialog', { name: 'Encounter deck' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Ancient Evils' }));

    fireEvent.click(dialog.getByRole('button', { name: 'Draw for Alder' }));
    await act(async () => {});
    refresh();

    const deck = screen.getByRole('button', { name: /cards left in the encounter deck/ });
    expect(within(deck).getByRole('img', { name: 'Rotting Remains' })).toBeTruthy();
    expect(within(deck).getByText('1 looked at')).toBeTruthy();
  });

  it('turns the deck face down again with On top, which ends the look', () => {
    lookAtTwoAndClose(deckTable());
    fireEvent.click(screen.getByRole('button', { name: /cards left in the encounter deck/ }));

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Leave the 2 cards looked at on top of the deck, in this order',
      }),
    );

    const deck = screen.getByRole('button', { name: /cards left in the encounter deck/ });
    expect(within(deck).queryByText('2 looked at')).toBeNull();
  });
});
