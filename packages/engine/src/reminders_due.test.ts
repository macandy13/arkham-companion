import { describe, expect, it } from 'vitest';
import {
  addReminder,
  atLocation,
  blankEnemy,
  blankLocation,
  blankTreachery,
  encounterDiscard,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  reminderId,
  threatAreaOf,
  type ReminderTrigger,
} from './index';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');
const study = instanceId('study');
const curse = instanceId('curse');
const ghoul = instanceId('ghoul');

/**
 * Alice in the hall with the curse in her threat area, Bob in the study next door, on Alice's turn
 * in the investigation phase.
 */
const aliceAndBob = () =>
  newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withConnection(hall, study)
    .withInvestigator(alice, { locationId: hall })
    .withInvestigator(bob, { locationId: study })
    .withCard(curse, blankTreachery('curse'), threatAreaOf(alice))
    .withTurnOf(alice);

const turnEnds: ReminderTrigger = { on: 'turnEnds' };

/** The table with "Test willpower (3)" on the curse, coming back at the end of Alice's turn. */
const curseRemindsAtTurnEnd = () => {
  const table = PlayTable.start(aliceAndBob());
  table.play(
    addReminder({
      on: { card: curse },
      text: 'Test willpower (3)',
      ends: 'scenario',
      trigger: turnEnds,
    }),
  );
  return table;
};

describe('a reminder that comes back at the end of a turn', () => {
  it('asks alice about the curse in her threat area as her turn ends', () => {
    const table = curseRemindsAtTurnEnd();

    table.endTurn(alice);

    expect(table.state.pending).toMatchObject([
      {
        id: 'reminder:reminder_1',
        subject: curse,
        prompt: 'Test willpower (3)',
        decider: { kind: 'investigator', investigatorId: alice },
        options: [{ id: 'again' }, { id: 'remove' }, { id: 'discard', target: curse }],
      },
    ]);
  });

  it('asks nothing as bob’s turn ends, as the curse lies in alice’s threat area', () => {
    const table = curseRemindsAtTurnEnd();
    table.endTurn(alice);
    table.answerOnly('reminder again');

    table.startTurn(bob);
    table.endTurn(bob);

    expect(table.state.pending).toEqual([]);
  });

  it('keeps the reminder for the next turn when alice asks again', () => {
    const table = curseRemindsAtTurnEnd();
    table.endTurn(alice);

    table.answerOnly('reminder again');

    expect(table.state.meta.reminders?.map(({ id }) => id)).toEqual([reminderId('reminder_1')]);
    expect(table.state.pending).toEqual([]);
  });

  it('takes the reminder away and leaves the curse in her threat area when alice removes it', () => {
    const table = curseRemindsAtTurnEnd();
    table.endTurn(alice);

    table.answerOnly('reminder remove');

    expect(table.state.meta.reminders).toBeUndefined();
    expect(table.state.cards[curse]?.zone).toEqual(threatAreaOf(alice));
  });

  it('discards the curse, and its reminder with it, when alice discards it', () => {
    const table = curseRemindsAtTurnEnd();
    table.endTurn(alice);

    table.answerOnly('reminder discard');

    expect(table.state.cards[curse]?.zone).toEqual(encounterDiscard);
    expect(table.state.meta.reminders).toBeUndefined();
  });
});

describe('a reminder on a location or an enemy', () => {
  it('asks bob about the hall as he enters it, with no discard for a location', () => {
    const table = PlayTable.start(aliceAndBob());
    table.play(
      addReminder({
        on: { card: hall },
        text: 'Take 1 horror',
        ends: 'scenario',
        trigger: { on: 'entered' },
      }),
    );
    table.endTurn(alice);
    table.startTurn(bob);

    table.moveTo(bob, hall);

    expect(table.state.pending).toMatchObject([
      {
        subject: hall,
        decider: { kind: 'investigator', investigatorId: bob },
        options: [{ id: 'again' }, { id: 'remove' }],
      },
    ]);
  });

  it('asks about the hall as alice ends her turn there, and nobody as bob ends his in the study', () => {
    const table = PlayTable.start(aliceAndBob());
    table.play(
      addReminder({
        on: { card: hall },
        text: 'Smoke-filled',
        ends: 'scenario',
        trigger: turnEnds,
      }),
    );

    table.endTurn(alice);
    const asked = table.state.pending.map(({ subject }) => subject);
    table.answerOnly('reminder again');
    table.startTurn(bob);
    table.endTurn(bob);

    expect(asked).toEqual([hall]);
    expect(table.state.pending).toEqual([]);
  });

  it('says only Done about the ghoul alice defeats, as its reminder leaves play with it', () => {
    const table = PlayTable.start(
      aliceAndBob().withCard(ghoul, blankEnemy('ghoul'), atLocation(hall)),
    );
    table.play(
      addReminder({
        on: { card: ghoul },
        text: 'Heal 2',
        ends: 'scenario',
        trigger: { on: 'defeated' },
      }),
    );

    table.play({ type: 'DefeatEnemy', enemyId: ghoul });

    expect(table.state.pending).toMatchObject([
      { subject: ghoul, prompt: 'Heal 2', options: [{ id: 'done' }] },
    ]);
  });
});

describe('a reminder on an investigator or the table', () => {
  it('asks alice about her own reminder as her turn ends, and nobody as bob’s does', () => {
    const table = PlayTable.start(aliceAndBob());
    table.play(
      addReminder({
        on: { investigator: alice },
        text: 'Poisoned',
        ends: 'scenario',
        trigger: turnEnds,
      }),
    );

    table.endTurn(alice);
    const asked = table.state.pending.map(({ decider }) => decider);
    table.answerOnly('reminder again');
    table.startTurn(bob);
    table.endTurn(bob);

    expect(asked).toEqual([{ kind: 'investigator', investigatorId: alice }]);
    expect(table.state.pending).toEqual([]);
  });

  it('asks the lead about the table’s reminder at the end of the round, with no card to discard', () => {
    const table = PlayTable.start(aliceAndBob());
    table.play(
      addReminder({ on: 'table', text: 'Time 3', ends: 'scenario', trigger: { on: 'roundEnds' } }),
    );
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);

    table.nextPhase();
    table.nextPhase();

    expect(table.state.pending).toMatchObject([
      { prompt: 'Time 3', decider: { kind: 'lead' }, options: [{ id: 'again' }, { id: 'remove' }] },
    ]);
  });
});
