// @vitest-environment jsdom
import { act, cleanup, within, fireEvent, render, screen } from '@testing-library/react';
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
import { CardDialog } from './CardDialog';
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

describe('RemindAction, the moment a reminder comes back at', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  const enterTheCellar = '<b>Forced</b> – After you enter the Cellar: Take 1 damage.';

  /** The pills of the Comes back row, in order. */
  const momentPills = () =>
    within(screen.getByRole('group', { name: 'Comes back' }))
      .getAllByRole('radio')
      .map((radio) => radio.closest('label')?.textContent);

  it('starts on Entered for the cellar’s "After you enter the Cellar", and the reminder waits for it', async () => {
    const table = aliceInCellar({ onHerTurn: true });
    renderRemindOn(table, enterTheCellar);

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));
    const entered = screen.getByRole<HTMLInputElement>('radio', { name: 'Entered' });
    const untilRow = screen.queryByRole('group', { name: 'Until' });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remind' }));
    });

    expect(entered.checked).toBe(true);
    expect(untilRow).toBeNull();
    expect(table.board.remindersOn({ card: cellar })).toMatchObject([
      { trigger: { on: 'entered' }, ends: 'scenario' },
    ]);
  });

  it('keeps the reminder quiet until its end when the players pick No', async () => {
    const table = aliceInCellar({ onHerTurn: true });
    renderRemindOn(table, enterTheCellar);

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));
    fireEvent.click(screen.getByRole('radio', { name: 'No' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Round' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remind' }));
    });

    const [reminder] = table.board.remindersOn({ card: cellar });
    expect(reminder).toMatchObject({ ends: 'round' });
    expect(reminder?.trigger).toBeUndefined();
  });

  it('offers only the moment the cellar’s words name, with no ⋯ menu', () => {
    renderRemindOn(aliceInCellar({ onHerTurn: true }), enterTheCellar);

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));

    expect(momentPills()).toEqual(['No', 'Entered']);
    expect(screen.queryByRole('combobox', { name: 'More moments' })).toBeNull();
  });

  it('offers the three moments a location hears most when the cellar’s words name none', () => {
    renderRemindOn(aliceInCellar({ onHerTurn: true }), 'Smoke-filled.');

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));

    expect(momentPills()).toEqual(['No', 'Entered', 'Investigation failed', 'Turn end']);
  });

  it('picks a passed investigation of the cellar from the ⋯ menu, and shows it as a pill', async () => {
    const table = aliceInCellar({ onHerTurn: true });
    renderRemindOn(table, 'Smoke-filled.');

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'More moments' }), {
      target: { value: 'tested.investigate.pass' },
    });
    const investigated = screen.getByRole<HTMLInputElement>('radio', { name: 'Investigated' });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remind' }));
    });

    expect(investigated.checked).toBe(true);
    expect(table.board.remindersOn({ card: cellar })).toMatchObject([
      { trigger: { on: 'tested', action: 'investigate', outcome: 'pass' } },
    ]);
  });

  it('offers the cellar’s own moments in the ⋯ menu, not an enemy’s attack', () => {
    renderRemindOn(aliceInCellar({ onHerTurn: true }), 'Smoke-filled.');

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));
    const menu = screen.getByRole('combobox', { name: 'More moments' });

    expect(within(menu).queryByRole('option', { name: 'Attacks' })).toBeNull();
    expect(within(menu).getByRole('option', { name: 'Investigated' })).toBeDefined();
  });
});

describe('RemindAction in a card dialog', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** The cellar's Remind pill on the page of a dialog titled "Cellar", whose Escape is ignored. */
  const renderInCellarDialog = (table: PlayTable) =>
    render(
      <PlayingOn table={table}>
        <CardDialog name="location" title="Cellar" onCancel={() => {}}>
          <RemindAction board={table.board} card={table.board.cardFace(cellar)} />
        </CardDialog>
      </PlayingOn>,
    );

  it('turns the dialog’s page to the reminder instead of opening a second dialog', () => {
    renderInCellarDialog(aliceInCellar({ onHerTurn: true }));

    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog').getAttribute('data-turned')).toBe('');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Remind of Cellar');
  });

  it.each([
    {
      how: 'Cancel',
      turnBack: () => fireEvent.click(screen.getByRole('button', { name: 'Cancel' })),
    },
    { how: 'Escape', turnBack: () => fireEvent(screen.getByRole('dialog'), new Event('cancel')) },
  ])('turns back to the card on $how, with no reminder', ({ turnBack }) => {
    const table = aliceInCellar({ onHerTurn: true });
    renderInCellarDialog(table);
    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));

    turnBack();

    expect(screen.getByRole('dialog').getAttribute('data-turned')).toBeNull();
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Cellar');
    expect(table.board.remindersOn({ card: cellar })).toEqual([]);
  });

  it('puts the reminder on the cellar and turns back to the card', async () => {
    const table = aliceInCellar({ onHerTurn: true });
    renderInCellarDialog(table);
    fireEvent.click(screen.getByRole('button', { name: 'Put a reminder on Cellar' }));

    fireEvent.change(screen.getByRole('textbox', { name: 'Your words' }), {
      target: { value: 'Smoke-filled' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remind' }));
    });

    expect(table.board.remindersOn({ card: cellar })).toMatchObject([{ text: 'Smoke-filled' }]);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Cellar');
  });
});
