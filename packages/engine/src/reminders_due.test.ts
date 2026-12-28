import { describe, expect, it } from 'vitest';
import {
  addReminder,
  atEndOfTurn,
  atLocation,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankTreachery,
  direct,
  explore,
  explorationDeck,
  fixed,
  encounterDiscard,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  placeDoomOn,
  PlayTable,
  reminderId,
  scenarioDeck,
  takeHorror,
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
  it('asks alice about the curse in her threat area as her turn ends, naming the moment', () => {
    const table = curseRemindsAtTurnEnd();

    table.endTurn(alice);

    expect(table.state.pending).toMatchObject([
      {
        id: 'reminder:reminder_1',
        subject: curse,
        prompt: 'Test willpower (3)',
        decider: { kind: 'investigator', investigatorId: alice },
        moment: { on: 'turnEnds' },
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

describe('a reminder and the forced effects of the same moment', () => {
  it('asks about the burning_curse after its own "1 horror at the end of your turn", as a stand-in for the lead’s order', () => {
    const burningCurse = instanceId('burning_curse');
    const table = PlayTable.start(
      aliceAndBob().withCard(
        burningCurse,
        blankTreachery('burning_curse', { abilities: [atEndOfTurn(direct(takeHorror(1)))] }),
        threatAreaOf(alice),
      ),
    );
    table.play(
      addReminder({
        on: { card: burningCurse },
        text: 'Test willpower (3)',
        ends: 'scenario',
        trigger: turnEnds,
      }),
    );

    table.endTurn(alice);

    expect(table.board.investigator(alice).horror).toBe(1);
    expect(table.state.pending.map(({ subject }) => subject)).toEqual([burningCurse]);
  });

  it('says only Done about "Shaken" until the end of alice’s turn, as her turn ends it', () => {
    const table = PlayTable.start(aliceAndBob());
    table.play(
      addReminder({ on: { investigator: alice }, text: 'Shaken', ends: 'turn', trigger: turnEnds }),
    );

    table.endTurn(alice);

    expect(table.state.meta.reminders).toBeUndefined();
    expect(table.state.pending).toMatchObject([{ prompt: 'Shaken', options: [{ id: 'done' }] }]);
  });
});

describe('a reminder on a location or an enemy', () => {
  it('asks the lead about the hall, a card without abilities, as the investigation phase ends', () => {
    const table = PlayTable.start(aliceAndBob());
    table.play(
      addReminder({
        on: { card: hall },
        text: 'Smoke-filled',
        ends: 'scenario',
        trigger: { on: 'phaseEnds', phase: 'investigation' },
      }),
    );
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);

    table.nextPhase();

    expect(table.state.pending).toMatchObject([{ subject: hall, decider: { kind: 'lead' } }]);
  });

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

describe('a reminder on the agenda', () => {
  const agenda = instanceId('agenda');
  /** Alice and Bob's table with "Take 1 horror" on the agenda, coming back as doom is placed on it. */
  const agendaRemindsOnDoom = () => {
    const table = PlayTable.start(
      aliceAndBob()
        .withAgenda(agenda, blankAgenda('agenda', fixed(5)))
        .withCard(ghoul, blankEnemy('ghoul'), atLocation(hall)),
    );
    table.play(
      addReminder({
        on: { card: agenda },
        text: 'Take 1 horror',
        ends: 'scenario',
        trigger: { on: 'tokensPlaced', token: 'doom' },
      }),
    );
    return table;
  };

  it('asks about the agenda as doom is placed on it', () => {
    const table = agendaRemindsOnDoom();

    table.play(placeDoomOn(agenda, 1));

    expect(table.state.pending).toMatchObject([{ subject: agenda, prompt: 'Take 1 horror' }]);
  });

  it('asks nothing as doom is placed on the ghoul, which the agenda hears only for objectives', () => {
    const table = agendaRemindsOnDoom();

    table.play(placeDoomOn(ghoul, 1));

    expect(table.state.pending).toEqual([]);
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

  it('asks at the end of every investigator’s turn about the table’s reminder', () => {
    const table = PlayTable.start(aliceAndBob());
    table.play(addReminder({ on: 'table', text: 'Darkness', ends: 'scenario', trigger: turnEnds }));

    table.endTurn(alice);
    const first = table.state.pending.map(({ decider }) => decider);
    table.answerOnly('reminder again');
    table.startTurn(bob);
    table.endTurn(bob);

    expect([first, table.state.pending.map(({ decider }) => decider)]).toEqual([
      [{ kind: 'investigator', investigatorId: alice }],
      [{ kind: 'investigator', investigatorId: bob }],
    ]);
  });

  it('asks alice, not bob as the lead, about the curse in her threat area at the end of the round', () => {
    const table = PlayTable.start(aliceAndBob());
    table.play({ type: 'SetLeadInvestigator', investigatorId: bob });
    table.play(
      addReminder({
        on: { card: curse },
        text: 'Test willpower (3)',
        ends: 'scenario',
        trigger: { on: 'roundEnds' },
      }),
    );
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);

    table.nextPhase();
    table.nextPhase();

    expect(table.state.pending).toMatchObject([
      { subject: curse, decider: { kind: 'investigator', investigatorId: alice } },
    ]);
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
  it('asks alice, not bob as the lead, about the table’s reminder as she explores and moves into the cave she found', () => {
    const camp = instanceId('camp');
    const cave = instanceId('cave');
    const table = PlayTable.start(
      newGame()
        .withLocation(camp, blankLocation('camp', { symbol: 'square', connectsTo: ['circle'] }), {
          revealed: true,
        })
        .withInvestigator(alice, { locationId: camp })
        .withInvestigator(bob, { locationId: camp })
        .withTurnOf(alice)
        .withScenarioDecks([explorationDeck])
        .withCard(cave, blankLocation('cave', { symbol: 'circle' }), scenarioDeck(explorationDeck)),
    );
    table.play({ type: 'SetLeadInvestigator', investigatorId: bob });
    table.play(
      addReminder({
        on: 'table',
        text: 'Poisoned air',
        ends: 'scenario',
        trigger: { on: 'explored' },
      }),
    );

    table.play(explore(alice, explorationDeck));
    table.play({
      type: 'PutLocationIntoPlay',
      locationId: instanceId('cave'),
      mapId: mapId('main'),
    });

    expect(table.state.pending).toMatchObject([
      { prompt: 'Poisoned air', decider: { kind: 'investigator', investigatorId: alice } },
    ]);
  });
});
