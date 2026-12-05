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

  it('reminds of the line the cellar prints until the end of the round, the choices it starts on', async () => {
    const table = aliceInCellar({ onHerTurn: true });
    renderRemindOn(
      table,
      '<b>Forced</b> – After you enter the Cellar: take 1 damage.\nSmoke-filled.',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remind' }));
    });

    expect(table.board.remindersOn({ card: cellar })).toMatchObject([
      { text: '<b>Forced</b> – After you enter the Cellar: take 1 damage.', ends: 'round' },
    ]);
  });

  it('reminds of a few typed words until the players remove them', async () => {
    const table = aliceInCellar({ onHerTurn: true });
    renderRemindOn(table, 'Smoke-filled.');

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Your words' }), {
      target: { value: 'Darkened' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Until we remove it' }));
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

    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'In our own words' }).checked).toBe(
      true,
    );
    expect(screen.queryByRole('radio', { name: 'Until the end of the turn' })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Until the end of the phase' })).toBeDefined();
  });

  it('puts nothing on the cellar when the dialog is cancelled', () => {
    const table = aliceInCellar({ onHerTurn: true });
    renderRemindOn(table, 'Smoke-filled.');

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(table.board.remindersOn({ card: cellar })).toEqual([]);
  });
});
