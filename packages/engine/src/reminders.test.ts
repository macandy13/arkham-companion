import { describe, expect, it } from 'vitest';
import {
  addReminder,
  atLocation,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankTreachery,
  blankUntilTurnEnds,
  encounterDeck,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  rememberThat,
  reminderId,
  removeReminder,
  threatAreaOf,
  whenAdvanced,
  type ReminderEnd,
} from './index';
import { rejectionFrom, rejectionOf } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');
const curse = instanceId('curse');

/** Alice in the hall with the curse in her threat area, on her turn in the investigation phase. */
const aliceInHall = () =>
  newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alice, { locationId: hall })
    .withCard(curse, blankTreachery('curse'), threatAreaOf(alice))
    .withTurnOf(alice);

describe('AddReminder', () => {
  it('puts "Smoke-filled" on the hall until the scenario ends, as reminder_1', () => {
    const table = PlayTable.start(aliceInHall());

    table.play(addReminder({ on: { card: hall }, text: '  Smoke-filled ', ends: 'scenario' }));

    expect(table.state.meta.reminders).toEqual([
      { id: reminderId('reminder_1'), on: { card: hall }, text: 'Smoke-filled', ends: 'scenario' },
    ]);
  });

  it('keeps a card effect’s words as the i18n key they are, for the app to translate', () => {
    const table = PlayTable.start(aliceInHall());

    table.play({
      type: 'AddReminder',
      on: 'table',
      text: 'scenario.test.sawTheSign',
      textIsKey: true,
      ends: 'scenario',
    });

    expect(table.state.meta.reminders).toEqual([
      {
        id: reminderId('reminder_1'),
        on: 'table',
        text: 'scenario.test.sawTheSign',
        textIsKey: true,
        ends: 'scenario',
      },
    ]);
  });

  it('remembers that they saw the sign, on the table until the scenario ends, as the doomed_agenda advances with rememberThat', () => {
    const doomedAgenda = instanceId('doomed_agenda');
    const table = PlayTable.start(
      aliceInHall()
        .withAgenda(
          doomedAgenda,
          blankAgenda('doomed_agenda', fixed(3), {
            abilities: [whenAdvanced(rememberThat('scenario.test.sawTheSign'))],
          }),
        )
        .withAgenda(instanceId('last_agenda'), blankAgenda('last_agenda', fixed(3))),
    );

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.state.meta.reminders).toMatchObject([
      { on: 'table', text: 'scenario.test.sawTheSign', textIsKey: true, ends: 'scenario' },
    ]);
  });

  it('adds a card effect’s reminder once: the same key on the table a second time changes nothing', () => {
    const sawTheSign = {
      type: 'AddReminder',
      on: 'table',
      text: 'scenario.test.sawTheSign',
      textIsKey: true,
      ends: 'scenario',
    } as const;
    const table = PlayTable.start(aliceInHall());
    table.play(sawTheSign);

    table.play(sawTheSign);

    expect(table.state.meta.reminders).toHaveLength(1);
  });

  it('adds typed words a second time, as the players may want the same note twice', () => {
    const table = PlayTable.start(aliceInHall());
    table.play(addReminder({ on: 'table', text: 'Smoke-filled', ends: 'scenario' }));

    table.play(addReminder({ on: 'table', text: 'Smoke-filled', ends: 'scenario' }));

    expect(table.state.meta.reminders).toHaveLength(2);
  });

  it('keeps the curse as the cause of a reminder on alice', () => {
    const table = PlayTable.start(aliceInHall());

    table.play(
      addReminder({ on: { investigator: alice }, cause: curse, text: 'No clues', ends: 'round' }),
    );

    expect(table.state.meta.reminders).toMatchObject([
      {
        on: { investigator: alice },
        cause: curse,
        text: 'No clues',
        ends: 'round',
      },
    ]);
  });

  it('numbers a reminder on the table reminder_2 once reminder_1 is removed, so no ID comes back', () => {
    const table = PlayTable.start(aliceInHall());
    table.play(addReminder({ on: { card: hall }, text: 'Smoke-filled', ends: 'scenario' }));
    table.play(removeReminder(reminderId('reminder_1')));

    table.play(addReminder({ on: 'table', text: 'Time 3', ends: 'scenario' }));

    expect(table.state.meta.reminders).toEqual([
      { id: reminderId('reminder_2'), on: 'table', text: 'Time 3', ends: 'scenario' },
    ]);
  });

  it('rejects a reminder on the buried_curse, still in the encounter deck', () => {
    const buried = instanceId('buried_curse');
    const { context, state } = aliceInHall()
      .withCard(buried, blankTreachery('buried_curse'), encounterDeck)
      .start();

    expect(
      rejectionFrom(context, state, addReminder({ on: { card: buried }, text: 'x', ends: 'turn' })),
    ).toEqual({ code: 'cardNotInPlay', cardId: buried });
  });

  it('rejects a reminder on bob, who has resigned', () => {
    const table = PlayTable.start(aliceInHall().withInvestigator(bob, { locationId: hall }));
    table.play({ type: 'Resign', investigatorId: bob, immediately: true });

    expect(
      rejectionOf(() =>
        table.play(addReminder({ on: { investigator: bob }, text: 'x', ends: 'turn' })),
      ),
    ).toEqual({ code: 'investigatorNotActive', investigatorId: bob });
  });

  it('rejects a reminder until the end of the turn while nobody takes a turn', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .start();

    expect(
      rejectionFrom(context, state, addReminder({ on: 'table', text: 'x', ends: 'turn' })),
    ).toEqual({ code: 'noTurnToRemindOf' });
  });

  it('rejects a reminder of only spaces', () => {
    const { context, state } = aliceInHall().start();

    expect(
      rejectionFrom(context, state, addReminder({ on: 'table', text: '   ', ends: 'turn' })),
    ).toEqual({ code: 'emptyReminder' });
  });
});

describe('a reminder on the hall ending on its own', () => {
  /** The table with one reminder on the hall that ends with `ends`. */
  const remindedUntil = (ends: ReminderEnd) => {
    const table = PlayTable.start(aliceInHall());
    table.play(addReminder({ on: { card: hall }, text: 'Darkened', ends }));
    return table;
  };
  const remaining = (table: PlayTable) => table.state.meta.reminders?.length ?? 0;

  it.each<{ ends: ReminderEnd; left: number }>([
    { ends: 'turn', left: 0 },
    { ends: 'phase', left: 1 },
    { ends: 'round', left: 1 },
    { ends: 'scenario', left: 1 },
  ])('leaves $left reminder until the $ends ends as alice’s turn ends', ({ ends, left }) => {
    const table = remindedUntil(ends);

    table.endTurn(alice);

    expect(remaining(table)).toBe(left);
  });

  it.each<{ ends: ReminderEnd; left: number }>([
    { ends: 'phase', left: 0 },
    { ends: 'round', left: 1 },
    { ends: 'scenario', left: 1 },
  ])(
    'leaves $left reminder until the $ends ends as the investigation phase ends',
    ({ ends, left }) => {
      const table = remindedUntil(ends);
      table.endTurn(alice);

      table.nextPhase();

      expect(table.board.phase).toBe('enemy');
      expect(remaining(table)).toBe(left);
    },
  );

  it.each<{ ends: ReminderEnd; left: number }>([
    { ends: 'round', left: 0 },
    { ends: 'scenario', left: 1 },
  ])('leaves $left reminder until the $ends ends as round 1 ends', ({ ends, left }) => {
    const table = remindedUntil(ends);
    table.endTurn(alice);

    table.nextPhase();
    table.nextPhase();
    table.nextPhase();

    expect(table.board).toMatchObject({ round: 2, phase: 'mythos' });
    expect(remaining(table)).toBe(left);
  });

  it('ends the reminder on the curse as the curse goes back into the encounter deck, but not the one on the hall', () => {
    const table = PlayTable.start(aliceInHall());
    table.play(addReminder({ on: { card: curse }, text: 'Blank', ends: 'scenario' }));
    table.play(addReminder({ on: { card: hall }, text: 'Darkened', ends: 'scenario' }));

    table.play({ type: 'MoveCard', cardId: curse, to: encounterDeck });

    expect(table.state.meta.reminders?.map(({ text }) => text)).toEqual(['Darkened']);
  });
});

describe('a reminder on what leaves the scenario', () => {
  it('ends the reminder on the ghoul as alice defeats it', () => {
    const ghoul = instanceId('ghoul');
    const table = PlayTable.start(
      aliceInHall().withCard(ghoul, blankEnemy('ghoul'), atLocation(hall)),
    );
    table.play(addReminder({ on: { card: ghoul }, text: 'Retaliate', ends: 'scenario' }));

    table.play({ type: 'DefeatEnemy', enemyId: ghoul });

    expect(table.state.meta.reminders).toBeUndefined();
  });

  it('ends the reminders on bob as he resigns, keeping the one on alice', () => {
    const table = PlayTable.start(aliceInHall().withInvestigator(bob, { locationId: hall }));
    table.play(addReminder({ on: { investigator: bob }, text: 'Poisoned', ends: 'scenario' }));
    table.play(addReminder({ on: { investigator: alice }, text: 'Cursed', ends: 'scenario' }));

    table.play({ type: 'Resign', investigatorId: bob, immediately: true });

    expect(table.state.meta.reminders?.map(({ text }) => text)).toEqual(['Cursed']);
  });
});

describe('BoardView.remindersOn', () => {
  it('lists the reminders with words on the hall, oldest first, leaving out alice’s and the blank on the curse', () => {
    const table = PlayTable.start(aliceInHall());
    table.play(addReminder({ on: { card: hall }, text: 'Smoke-filled', ends: 'scenario' }));
    table.play(addReminder({ on: { investigator: alice }, text: 'Cursed', ends: 'round' }));
    table.play(blankUntilTurnEnds(curse));
    table.play(addReminder({ on: { card: hall }, text: 'Darkened', ends: 'round' }));

    expect(table.board.remindersOn({ card: hall }).map(({ text }) => text)).toEqual([
      'Smoke-filled',
      'Darkened',
    ]);
    expect(table.board.remindersOn({ card: curse })).toEqual([]);
    expect(table.board.remindersOn('table')).toEqual([]);
  });
});

describe('BoardView.reminders', () => {
  it('lists every reminder with words for the header, wherever it sits, without the blank on the curse', () => {
    const table = PlayTable.start(aliceInHall());
    table.play(addReminder({ on: 'table', text: 'Time 3', ends: 'scenario' }));
    table.play(blankUntilTurnEnds(curse));
    table.play(addReminder({ on: { investigator: alice }, text: 'Cursed', ends: 'round' }));

    expect(table.board.reminders.map(({ text }) => text)).toEqual(['Time 3', 'Cursed']);
  });
});

describe('RemoveReminder', () => {
  it('takes "Smoke-filled" off the hall', () => {
    const table = PlayTable.start(aliceInHall());
    table.play(addReminder({ on: { card: hall }, text: 'Smoke-filled', ends: 'scenario' }));
    const [smoky] = table.state.meta.reminders ?? [];

    table.play(removeReminder(smoky!.id));

    expect(table.state.meta.reminders).toBeUndefined();
  });

  it('names a removed card effect’s reminder by its i18n key', () => {
    const table = PlayTable.start(aliceInHall());
    table.play({
      type: 'AddReminder',
      on: 'table',
      text: 'scenario.test.sawTheSign',
      textIsKey: true,
      ends: 'scenario',
    });

    table.play(removeReminder(reminderId('reminder_1')));

    expect(table.events.at(-1)).toEqual({
      type: 'ReminderRemoved',
      reminderId: reminderId('reminder_1'),
      text: 'scenario.test.sawTheSign',
      textIsKey: true,
    });
  });

  it('rejects a reminder that was never added', () => {
    const { context, state } = aliceInHall().start();

    expect(rejectionFrom(context, state, removeReminder(reminderId('reminder_7')))).toEqual({
      code: 'unknownReminder',
      reminderId: reminderId('reminder_7'),
    });
  });
});
