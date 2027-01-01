import { describe, expect, it } from 'vitest';
import {
  blankAct,
  blankAgenda,
  blankLocation,
  byName,
  cardCode,
  type Command,
  decisionId,
  endScenario,
  fixed,
  flipBackOver,
  instanceId,
  investigatorId,
  leadDecides,
  newGame,
  onlyCopy,
  PlayTable,
  resolutionId,
  revealLocation,
  whenAdvanced,
  whenRevealed,
} from './index';
import { answer, pendingIds, rejectionFrom, stateAfter } from '../test/utils';

const lockedDoors = instanceId('locked_doors');
const theyAreComing = instanceId('they_are_coming');
const trapped = instanceId('trapped');
const hall = instanceId('hall');
const cellar = instanceId('cellar');
const attic = instanceId('attic');
const parlor = instanceId('parlor');
const alder = investigatorId('alder');

describe("an advancing agenda's reverse side, read by the players", () => {
  /**
   * Two agendas, the first's back revealing the Cellar, at a table that reads each back; Alder in
   * the Hall, the Attic not revealed yet.
   */
  const game = newGame()
    .atTable()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withLocation(cellar, blankLocation('cellar'))
    .withLocation(attic, blankLocation('attic'))
    .withInvestigator(alder, { locationId: hall })
    .withAgenda(
      lockedDoors,
      blankAgenda('locked_doors', fixed(3), {
        abilities: [whenAdvanced(revealLocation(onlyCopy(cardCode('cellar'))))],
      }),
    )
    .withAgenda(theyAreComing, blankAgenda('they_are_coming', fixed(5)))
    .withAct(trapped, blankAct('trapped'));
  const page = 'reverseSide:locked_doors';
  /** Locked Doors advances and the players continue from reading its back, which then resolves. */
  const advancedAndRead: Command[] = [
    { type: 'Advance', deck: 'agenda' },
    answer('readReverseSide:locked_doors', 'continue'),
  ];

  it("makes They Are Coming current once the players read Locked Doors' back through both pages", () => {
    const table = PlayTable.start(game);
    table.play({ type: 'Advance', deck: 'agenda' });

    table.readReverseSide(byName('locked_doors'));

    expect(table.state.pending).toEqual([]);
    expect(table.board.agenda?.id).toBe(theyAreComing);
  });

  it('keeps Locked Doors current and face down once its reverse side has resolved', () => {
    const { context, state } = game.start();

    const after = stateAfter(context, state, ...advancedAndRead);

    expect(pendingIds(after)).toEqual([page]);
    expect(after.agenda.current).toBe(lockedDoors);
    expect(after.cards[lockedDoors]?.faceUp).toBe(false);
    expect(after.cards[cellar]?.faceUp).toBe(true);
  });

  it('offers Done and Keep this card on the page', () => {
    const { context, state } = game.start();

    const after = stateAfter(context, state, ...advancedAndRead);

    expect(after.pending[0]?.kind).toBe('reverseSide');
    expect(after.pending[0]?.options.map((option) => option.id)).toEqual(['done', 'keep']);
  });

  it('makes They Are Coming current once the players are done', () => {
    const { context, state } = game.start();

    const after = stateAfter(context, state, ...advancedAndRead, answer(page, 'done'));

    expect(after.pending).toEqual([]);
    expect(after.agenda.current).toBe(theyAreComing);
    expect(after.cards[lockedDoors]?.zone).toEqual({ kind: 'outOfGame' });
  });

  it('keeps Locked Doors current, face up, when the players keep the card', () => {
    const { context, state } = game.start();

    const after = stateAfter(context, state, ...advancedAndRead, answer(page, 'keep'));

    expect(after.agenda.current).toBe(lockedDoors);
    expect(after.cards[lockedDoors]?.faceUp).toBe(true);
    expect(after.cards[theyAreComing]?.zone).toEqual({ kind: 'agendaDeck' });
  });

  it('takes a by-hand step on the board while the page waits', () => {
    const { context, state } = game.start();

    const after = stateAfter(context, state, ...advancedAndRead, {
      type: 'MoveTokens',
      token: 'clue',
      amount: 2,
      from: 'pool',
      to: { card: hall },
    });

    expect(after.cards[hall]?.tokens.clue).toBe(2);
    expect(pendingIds(after)).toEqual([page]);
  });

  it.each<{
    step: string;
    command: Command;
    done: (after: ReturnType<typeof stateAfter>) => unknown;
    expected: unknown;
  }>([
    {
      step: 'reveals the Attic',
      command: { type: 'RevealLocation', locationId: attic },
      done: (after) => after.cards[attic]?.faceUp,
      expected: true,
    },
    {
      step: 'adds a cultist token to the chaos bag',
      command: { type: 'ChangeChaosBag', token: 'cultist', change: 'add', lasts: 'scenario' },
      done: (after) => after.chaosBag.includes('cultist'),
      expected: true,
    },
    {
      step: 'moves Alder to the Attic by hand',
      command: {
        type: 'MoveInvestigator',
        investigatorId: alder,
        to: attic,
        ignoreConnections: true,
      },
      done: (after) => after.investigators.find(({ id }) => id === alder)?.locationId,
      expected: attic,
    },
  ])('$step while the page waits', ({ command, done, expected }) => {
    const { context, state } = game.start();

    const after = stateAfter(context, state, ...advancedAndRead, command);

    expect(done(after)).toEqual(expected);
    expect(pendingIds(after)).toEqual([page]);
  });

  it.each<{ step: string; command: Command }>([
    {
      step: 'Alder moving as an action',
      command: { type: 'MoveInvestigator', investigatorId: alder, to: cellar, asAction: true },
    },
    {
      step: 'Alder moving as an action a card makes free',
      command: { type: 'MoveInvestigator', investigatorId: alder, to: cellar, asAction: 'free' },
    },
    { step: 'advancing the act', command: { type: 'Advance', deck: 'act' } },
  ])('refuses $step while the page waits', ({ command }) => {
    const { context, state } = game.start();
    const waiting = stateAfter(context, state, ...advancedAndRead);

    const rejection = rejectionFrom(context, waiting, command);

    expect(rejection).toEqual({ code: 'decisionPending', decisionId: page });
  });

  it('asks the question of the Parlor revealed by hand after Done, and only then turns to They Are Coming', () => {
    const { context, state } = game
      .withLocation(
        parlor,
        blankLocation('parlor', {
          abilities: [
            whenRevealed(
              leadDecides(decisionId('parlorQuestion'), 'parlorQuestion', [
                { id: 'yes', label: 'yes', effects: [] },
                { id: 'no', label: 'no', effects: [] },
              ]),
            ),
          ],
        }),
      )
      .start();
    const revealed = stateAfter(
      context,
      state,
      ...advancedAndRead,
      { type: 'RevealLocation', locationId: parlor },
      answer(page, 'done'),
    );

    const after = stateAfter(context, revealed, answer('parlorQuestion', 'yes'));

    expect(pendingIds(revealed)).toEqual(['parlorQuestion']);
    expect(revealed.agenda.current).toBe(lockedDoors);
    expect(after.agenda.current).toBe(theyAreComing);
  });

  it('runs through without a page at a table that does not read the backs', () => {
    const { context, state } = newGame()
      .withAgenda(lockedDoors, blankAgenda('locked_doors', fixed(3)))
      .withAgenda(theyAreComing, blankAgenda('they_are_coming', fixed(5)))
      .start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(after.pending).toEqual([]);
    expect(after.agenda.current).toBe(theyAreComing);
  });
});

describe("an advancing agenda's reverse side, read before the game runs it", () => {
  /**
   * At a table that reads each back, Locked Doors' back asks the lead a question, They Are Coming
   * waits behind it; Alder in the Hall.
   */
  const game = newGame()
    .atTable()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withInvestigator(alder, { locationId: hall })
    .withAgenda(
      lockedDoors,
      blankAgenda('locked_doors', fixed(3), {
        abilities: [
          whenAdvanced(
            leadDecides(decisionId('doorsQuestion'), 'doorsQuestion', [
              { id: 'yes', label: 'yes', effects: [] },
              { id: 'no', label: 'no', effects: [] },
            ]),
          ),
        ],
      }),
    )
    .withAgenda(theyAreComing, blankAgenda('they_are_coming', fixed(5)));

  it("opens Locked Doors' back to read before its question, the card turned over", () => {
    const { context, state } = game.start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(pendingIds(after)).toEqual(['readReverseSide:locked_doors']);
    expect(after.pending[0]?.options.map((option) => option.id)).toEqual(['continue']);
    expect(after.agenda.current).toBe(lockedDoors);
    expect(after.cards[lockedDoors]?.faceUp).toBe(false);
  });

  it('asks the question of the back once the players continue, then shows its page', () => {
    const { context, state } = game.start();
    const read = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'agenda' },
      answer('readReverseSide:locked_doors', 'continue'),
    );

    const after = stateAfter(context, read, answer('doorsQuestion', 'yes'));

    expect(pendingIds(read)).toEqual(['doorsQuestion']);
    expect(pendingIds(after)).toEqual(['reverseSide:locked_doors']);
    expect(after.agenda.current).toBe(lockedDoors);
  });

  it('refuses a by-hand step while the players read the back', () => {
    const { context, state } = game.start();
    const reading = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    const rejection = rejectionFrom(context, reading, {
      type: 'MoveTokens',
      token: 'clue',
      amount: 2,
      from: 'pool',
      to: { card: hall },
    });

    expect(rejection).toEqual({
      code: 'decisionPending',
      decisionId: 'readReverseSide:locked_doors',
    });
  });

  it('opens only the page of a back the game runs nothing of', () => {
    const { context, state } = newGame()
      .atTable()
      .withAgenda(lockedDoors, blankAgenda('locked_doors', fixed(3)))
      .withAgenda(theyAreComing, blankAgenda('they_are_coming', fixed(5)))
      .start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(pendingIds(after)).toEqual(['reverseSide:locked_doors']);
  });

  it('runs the back of the last agenda at once, as its abilities decide how the scenario ends', () => {
    const { context, state } = newGame()
      .atTable()
      .withAgenda(
        theyAreComing,
        blankAgenda('they_are_coming', fixed(5), {
          abilities: [whenAdvanced(endScenario(resolutionId('R1')))],
        }),
      )
      .start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(after.pending).toEqual([]);
    expect(after.meta.resolution).toBe('R1');
  });
});

describe('a reverse side that decides the outcome itself', () => {
  it('shows no page when the reverse side ended the scenario', () => {
    const { context, state } = newGame()
      .atTable()
      .withAgenda(lockedDoors, blankAgenda('locked_doors', fixed(3)))
      .withAct(
        trapped,
        blankAct('trapped', { abilities: [whenAdvanced(endScenario(resolutionId('R1')))] }),
      )
      .start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    expect(after.pending).toEqual([]);
    expect(after.meta.resolution).toBe('R1');
  });

  it('offers only Done when the reverse side flipped the act back over, which stays current', () => {
    const { context, state } = newGame()
      .atTable()
      .withAgenda(lockedDoors, blankAgenda('locked_doors', fixed(3)))
      .withAct(trapped, blankAct('trapped', { abilities: [whenAdvanced(flipBackOver())] }))
      .start();
    const waiting = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    const after = stateAfter(context, waiting, answer('reverseSide:trapped', 'done'));

    expect(waiting.pending[0]?.options.map((option) => option.id)).toEqual(['done']);
    expect(after.act.current).toBe(trapped);
    expect(after.cards[trapped]?.faceUp).toBe(true);
    expect(after.meta.ended).toBeUndefined();
  });

  it('refuses advancing the last act without a resolution before any page opens', () => {
    const { context, state } = newGame()
      .atTable()
      .withAgenda(lockedDoors, blankAgenda('locked_doors', fixed(3)))
      .withAct(trapped, blankAct('trapped'))
      .start();

    const rejection = rejectionFrom(context, state, { type: 'Advance', deck: 'act' });

    expect(rejection).toEqual({ code: 'resolutionRequired', deck: 'act' });
  });

  it('ends the scenario with the fallback resolution once the players are done with the last act', () => {
    const { context, state } = newGame()
      .atTable()
      .withAgenda(lockedDoors, blankAgenda('locked_doors', fixed(3)))
      .withAct(trapped, blankAct('trapped'))
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'act', resolution: resolutionId('R2') },
      answer('reverseSide:trapped', 'done'),
    );

    expect(after.meta.resolution).toBe('R2');
  });
});
