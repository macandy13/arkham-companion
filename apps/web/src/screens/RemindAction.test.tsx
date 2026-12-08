// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankLocation,
  cardCode,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { CardTextsContext } from '../catalog/cardTexts';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { RemindAction } from './RemindAction';

const alice = investigatorId('alice');
const cellar = instanceId('cellar');
const cellarCode = cardCode('Cellar');

/** The Remind pill of the cellar on `table`, whose card prints `text` on its revealed side. */
const renderRemindOn = (table: PlayTable, text?: string) =>
  render(
    <CardTextsContext.Provider
      value={(code) => (code === cellarCode && text !== undefined ? { backText: text } : undefined)}
    >
      <PlayingOn table={table}>
        <RemindAction board={table.board} card={table.board.cardFace(cellar)} />
      </PlayingOn>
    </CardTextsContext.Provider>,
  );

/** Alice in the revealed cellar, on her turn or between turns as `onHerTurn` says. */
const aliceInCellar = ({ onHerTurn }: { onHerTurn: boolean }) => {
  const game = newGame()
    .withLocation(cellar, blankLocation('Cellar'), { revealed: true })
    .withInvestigator(alice, { locationId: cellar });
  return PlayTable.start(onHerTurn ? game.withTurnOf(alice) : game);
};

describe('RemindAction', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('reminds of the cellar’s whole text until the players remove it, the choices it starts on', async () => {
    const table = aliceInCellar({ onHerTurn: true });
    renderRemindOn(table, 'Attached location gets +2 shroud.\nSmoke-filled.');

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remind' }));
    });

    expect(table.board.remindersOn({ card: cellar })).toMatchObject([
      { text: 'Attached location gets +2 shroud. Smoke-filled.', ends: 'scenario' },
    ]);
  });

  it.each([
    { onHerTurn: true, ends: 'turn' },
    { onHerTurn: false, ends: 'round' },
  ])(
    'reminds of one line until the end of the turn its words name (on her turn: $onHerTurn)',
    async ({ onHerTurn, ends }) => {
      const table = aliceInCellar({ onHerTurn });
      renderRemindOn(table, 'Smoke-filled.\nYou cannot move until the end of your turn.');

      fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));
      fireEvent.click(
        screen.getByRole('radio', { name: 'Line 2 You cannot move until the end of your turn.' }),
      );
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Remind' }));
      });

      expect(table.board.remindersOn({ card: cellar })).toMatchObject([
        { text: 'You cannot move until the end of your turn.', ends },
      ]);
    },
  );

  it('reminds of a few typed words until the players remove them', async () => {
    const table = aliceInCellar({ onHerTurn: true });
    renderRemindOn(table, 'Smoke-filled.');

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Your words' }), {
      target: { value: 'Darkened' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Until removed' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remind' }));
    });

    expect(table.board.remindersOn({ card: cellar })).toMatchObject([
      { text: 'Darkened', ends: 'scenario' },
    ]);
  });

  it('starts on own words for a card without text, and offers no end of the turn between turns', () => {
    renderRemindOn(aliceInCellar({ onHerTurn: false }));

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));

    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Your own words' }).checked).toBe(
      true,
    );
    expect(screen.queryByRole('radio', { name: 'Turn' })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Phase' })).toBeDefined();
  });

  it('puts nothing on the cellar when the dialog is cancelled', () => {
    const table = aliceInCellar({ onHerTurn: true });
    renderRemindOn(table, 'Smoke-filled.');

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(table.board.remindersOn({ card: cellar })).toEqual([]);
  });
});
