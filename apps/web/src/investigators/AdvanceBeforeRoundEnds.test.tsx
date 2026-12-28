// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankAct,
  blankLocation,
  cardCode,
  decisionId,
  instanceId,
  investigatorId,
  newGame,
  onlyCopy,
  PlayTable,
  perInvestigator,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { TurnDock } from './TurnDock';

const study = instanceId('study');
const alder = investigatorId('alder');
const brook = investigatorId('brook');

describe('End on the last turn of the round while the group holds the clues for the act', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /**
   * Alder alone in the study on their turn, holding `clues`, with first_act (2 clues per
   * investigator, so 2 for alder alone) current and second_act after it.
   */
  const alderAloneHolding = (clues: number) =>
    newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withAct(
        instanceId('first_act'),
        blankAct('first_act', { advance: { kind: 'spendClues', clues: perInvestigator(2) } }),
      )
      .withAct(instanceId('second_act'), blankAct('second_act'))
      .withInvestigator(alder, { locationId: study, tokens: { clue: clues } })
      .withTurnOf(alder);

  const renderDock = (table: PlayTable) =>
    render(
      <PlayingOn table={table}>
        <TurnDock board={table.board} />
      </PlayingOn>,
    );
  const question = () => screen.getByRole('dialog', { name: 'Advance first_act first?' });

  it('asks whether to advance first_act before alder’s turn ends, and keeps the turn running', () => {
    const table = PlayTable.start(alderAloneHolding(2));
    renderDock(table);

    fireEvent.click(screen.getByRole('button', { name: 'End turn' }));

    expect(within(question()).getByText(/The group holds the 2 clues it needs/)).toBeTruthy();
    expect(table.board.turn).toBe(alder);
  });

  it('advances to second_act with alder’s 2 clues, alder’s turn still running', async () => {
    const table = PlayTable.start(alderAloneHolding(2));
    renderDock(table);

    fireEvent.click(screen.getByRole('button', { name: 'End turn' }));
    fireEvent.click(within(question()).getByRole('button', { name: 'Advance' }));

    await expect.poll(() => table.board.act?.name).toBe('second_act');
    expect(table.board.investigator(alder).clues).toBe(0);
    expect(table.board.turn).toBe(alder);
  });

  it('ends alder’s turn without advancing when the players keep their clues', async () => {
    const table = PlayTable.start(alderAloneHolding(2));
    renderDock(table);

    fireEvent.click(screen.getByRole('button', { name: 'End turn' }));
    fireEvent.click(within(question()).getByRole('button', { name: 'End turn' }));

    await expect.poll(() => table.board.investigator(alder)).toMatchObject({ turnTaken: true });
    expect(table.board.act?.name).toBe('first_act');
    expect(table.board.investigator(alder).clues).toBe(2);
  });

  it('ends alder’s turn at once while alder holds only 1 of the 2 clues', async () => {
    const table = PlayTable.start(alderAloneHolding(1));
    renderDock(table);

    fireEvent.click(screen.getByRole('button', { name: 'End turn' }));

    await expect.poll(() => table.board.investigator(alder)).toMatchObject({ turnTaken: true });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('ends alder’s turn at once while brook still has a turn to take this round', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withAct(
          instanceId('first_act'),
          blankAct('first_act', { advance: { kind: 'spendClues', clues: perInvestigator(2) } }),
        )
        .withAct(instanceId('second_act'), blankAct('second_act'))
        .withInvestigator(alder, { locationId: study, tokens: { clue: 4 } })
        .withInvestigator(brook, { locationId: study })
        .withTurnOf(alder),
    );
    renderDock(table);

    fireEvent.click(screen.getByRole('button', { name: 'End turn' }));

    await expect.poll(() => table.board.investigator(alder)).toMatchObject({ turnTaken: true });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('ends alder’s turn at once for an act whose objective also asks that no clue is left on the study, with 1 there', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true, clues: 1 })
        .withAct(
          instanceId('cave_act'),
          blankAct('cave_act', {
            advance: {
              kind: 'spendClues',
              clues: perInvestigator(2),
              onlyIf: {
                kind: 'valueOf',
                value: { kind: 'tokens', token: 'clue', on: onlyCopy(cardCode('study')) },
                max: 0,
              },
            },
          }),
        )
        .withAct(instanceId('second_act'), blankAct('second_act'))
        .withInvestigator(alder, { locationId: study, tokens: { clue: 2 } })
        .withTurnOf(alder),
    );
    renderDock(table);

    fireEvent.click(screen.getByRole('button', { name: 'End turn' }));

    await expect.poll(() => table.board.investigator(alder)).toMatchObject({ turnTaken: true });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('ends alder’s turn at once for an act whose clues are spent as the round ends, which asks then', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withAct(
          instanceId('barrier_act'),
          blankAct('barrier_act', {
            advance: {
              kind: 'spendCluesAtRoundEnd',
              clues: perInvestigator(2),
              decision: decisionId('barrier_at_round_end'),
            },
          }),
        )
        .withAct(instanceId('second_act'), blankAct('second_act'))
        .withInvestigator(alder, { locationId: study, tokens: { clue: 2 } })
        .withTurnOf(alder),
    );
    renderDock(table);

    fireEvent.click(screen.getByRole('button', { name: 'End turn' }));

    await expect.poll(() => table.board.investigator(alder)).toMatchObject({ turnTaken: true });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
