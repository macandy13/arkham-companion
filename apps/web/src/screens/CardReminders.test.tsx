// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  addReminder,
  blankLocation,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { CardReminders } from './CardReminders';

const alice = investigatorId('alice');
const cellar = instanceId('cellar');

/** The reminders on the cellar on `table`. */
const renderRemindersOf = (table: PlayTable) =>
  render(
    <PlayingOn table={table}>
      <CardReminders board={table.board} cardId={cellar} />
    </PlayingOn>,
  );

describe('CardReminders', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** Alice in the revealed cellar on her turn. */
  const aliceInCellar = () =>
    PlayTable.start(
      newGame()
        .withLocation(cellar, blankLocation('Cellar'), { revealed: true })
        .withInvestigator(alice, { locationId: cellar })
        .withTurnOf(alice),
    );

  it('lists the cellar’s reminders with how long each lasts, a trait drawn as the card draws it', () => {
    const table = aliceInCellar();
    table.play(addReminder({ on: { card: cellar }, text: 'Smoke-filled', ends: 'scenario' }));
    table.play(addReminder({ on: { card: cellar }, text: 'No [[Ghoul]] enters', ends: 'round' }));

    renderRemindersOf(table);

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Smoke-filledUntil we remove it',
      'No Ghoul entersUntil the end of the round',
    ]);
  });

  it('shows a card effect’s reminder in the app’s language, from its i18n key', () => {
    const table = aliceInCellar();
    table.play({
      type: 'AddReminder',
      on: { card: cellar },
      text: 'scenario.theDepthsOfYoth.strangeLiquid.remembered',
      textIsKey: true,
      ends: 'scenario',
    });

    renderRemindersOf(table);

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Remember that you have “collected a strange liquid”.Until we remove it',
    ]);
  });

  it('says when a reminder comes back instead of how long it lasts', () => {
    const table = aliceInCellar();
    table.play(
      addReminder({
        on: { card: cellar },
        text: 'Take 1 damage',
        ends: 'scenario',
        trigger: { on: 'entered' },
      }),
    );

    renderRemindersOf(table);

    expect(within(screen.getByRole('listitem')).getByText('Comes back: Entered')).toBeDefined();
  });

  it('removes "Smoke-filled" with a tap on its button', async () => {
    const table = aliceInCellar();
    table.play(addReminder({ on: { card: cellar }, text: 'Smoke-filled', ends: 'scenario' }));
    renderRemindersOf(table);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remove the reminder “Smoke-filled”' }));
    });

    expect(table.board.remindersOn({ card: cellar })).toEqual([]);
  });

  it('shows nothing while the cellar has no reminder', () => {
    const { container } = renderRemindersOf(aliceInCellar());

    expect(container.childElementCount).toBe(0);
  });
});
