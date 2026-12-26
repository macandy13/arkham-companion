// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankAgenda,
  blankLocation,
  cardCode,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { CardTextsContext } from '../catalog/cardTexts';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { DecisionDialog } from './DecisionDialog';

const study = instanceId('study');
const lockedDoors = instanceId('locked_doors');
const theyAreComing = instanceId('they_are_coming');
const lockedDoorsCode = cardCode('Locked Doors');
const lockedDoorsBack = {
  backFlavor: 'The doors slam shut behind you.',
  backText: 'Put the set-aside Cellar into play.',
};

/** Alder in the study, at a table that reads each back, as Locked Doors has just advanced. */
const lockedDoorsAdvanced = () => {
  const table = PlayTable.start(
    newGame()
      .withReverseSidesRead()
      .withLocation(study, blankLocation('Study'), { revealed: true })
      .withInvestigator(investigatorId('alder'), { locationId: study })
      .withAgenda(lockedDoors, blankAgenda('Locked Doors', fixed(3)))
      .withAgenda(theyAreComing, blankAgenda('They Are Coming', fixed(5))),
  );
  table.play({ type: 'Advance', deck: 'agenda' });
  return table;
};

/** The first open decision of `table`, Locked Doors printing its back in the catalog. */
const renderFirstDecision = (table: PlayTable) => {
  const [decision] = table.board.decisions;
  if (!decision) throw new Error('a decision is open');
  render(
    <CardTextsContext.Provider
      value={(code) => (code === lockedDoorsCode ? lockedDoorsBack : undefined)}
    >
      <PlayingOn table={table}>
        <DecisionDialog board={table.board} decision={decision} />
      </PlayingOn>
    </CardTextsContext.Provider>,
  );
};

describe('ReverseSidePage', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('prints the story and instructions on the back of Locked Doors under its title', () => {
    renderFirstDecision(lockedDoorsAdvanced());

    expect(screen.getByRole('heading', { name: 'The agenda Locked Doors advances' })).toBeDefined();
    expect(screen.getByText(lockedDoorsBack.backFlavor)).toBeDefined();
    expect(screen.getByText(lockedDoorsBack.backText)).toBeDefined();
  });

  it('makes They Are Coming the agenda on Done', async () => {
    const table = lockedDoorsAdvanced();
    renderFirstDecision(table);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    });

    expect(table.board.decisions).toEqual([]);
    expect(table.state.agenda.current).toBe(theyAreComing);
  });

  it('keeps Locked Doors the agenda on Keep this card', async () => {
    const table = lockedDoorsAdvanced();
    renderFirstDecision(table);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Keep this card' }));
    });

    expect(table.state.agenda.current).toBe(lockedDoors);
    expect(table.state.cards[lockedDoors]?.faceUp).toBe(true);
  });
});
