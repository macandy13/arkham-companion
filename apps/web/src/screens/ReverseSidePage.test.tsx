// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankAgenda,
  blankEnemy,
  blankLocation,
  cardCode,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  onlyCopy,
  PlayTable,
  revealLocation,
  whenAdvanced,
} from '@arkham/engine';
import { CardTextsContext } from '../catalog/cardTexts';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import type { LogLine } from '../log/gameLog';
import { DecisionDialog } from './DecisionDialog';
import { DoneByAppContext } from './ReverseSidePage';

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
      .atTable()
      .withLocation(study, blankLocation('Study'), { revealed: true })
      .withInvestigator(investigatorId('alder'), { locationId: study })
      .withAgenda(lockedDoors, blankAgenda('Locked Doors', fixed(3)))
      .withAgenda(theyAreComing, blankAgenda('They Are Coming', fixed(5))),
  );
  table.play({ type: 'Advance', deck: 'agenda' });
  return table;
};

/**
 * The first open decision of `table`, Locked Doors printing its back in the catalog, the app having
 * done `doneByApp` of it.
 */
const renderFirstDecision = (table: PlayTable, doneByApp: readonly LogLine[] = []) => {
  const [decision] = table.board.decisions;
  if (!decision) throw new Error('a decision is open');
  render(
    <CardTextsContext.Provider
      value={(code) => (code === lockedDoorsCode ? lockedDoorsBack : undefined)}
    >
      <DoneByAppContext value={doneByApp}>
        <PlayingOn table={table}>
          <DecisionDialog board={table.board} decision={decision} />
        </PlayingOn>
      </DoneByAppContext>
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

  it('lists what the app did of the back as rows ticked for good, without the instructions as a job', () => {
    renderFirstDecision(lockedDoorsAdvanced(), [
      { event: 'CardFlipped', text: 'Cellar is revealed', cause: 'Locked Doors' },
    ]);
    const done = within(screen.getByRole('group', { name: 'Done by the app' }));

    const revealed = done.getByRole('checkbox', { name: 'Cellar is revealed' });
    expect(revealed).toHaveProperty('checked', true);
    expect(revealed).toHaveProperty('disabled', true);
    expect(screen.queryByRole('group', { name: 'At the table' })).toBeNull();
    expect(screen.queryByText(lockedDoorsBack.backText)).toBeNull();
    expect(
      screen.getByText(
        'Check the card: adjust by hand anything of it the app didn’t do, then Done.',
      ),
    ).toBeDefined();
  });

  it('names what else made a change in the same step, but not the back itself', () => {
    renderFirstDecision(lockedDoorsAdvanced(), [
      { event: 'CardFlipped', text: 'Cellar is revealed', cause: 'Locked Doors' },
      { event: 'TokensChanged', text: '1 doom on They Are Coming', cause: 'mythos phase' },
    ]);
    const done = within(screen.getByRole('group', { name: 'Done by the app' }));

    expect(done.getByRole('checkbox', { name: 'Cellar is revealed' })).toBeDefined();
    expect(
      done.getByRole('checkbox', { name: '1 doom on They Are Coming mythos phase' }),
    ).toBeDefined();
  });

  it('leaves the instructions to the table when only the mythos phase changed the board', () => {
    renderFirstDecision(lockedDoorsAdvanced(), [
      { event: 'TokensChanged', text: '1 doom on They Are Coming', cause: 'mythos phase' },
    ]);
    const atTheTable = within(screen.getByRole('group', { name: 'At the table' }));

    expect(
      screen.getByRole('checkbox', { name: '1 doom on They Are Coming mythos phase' }),
    ).toBeDefined();
    expect(atTheTable.getByText(lockedDoorsBack.backText)).toBeDefined();
  });

  it('says the app did none of the back when it did nothing, and leaves the instructions to the table', () => {
    renderFirstDecision(lockedDoorsAdvanced(), []);
    const atTheTable = within(screen.getByRole('group', { name: 'At the table' }));

    expect(
      screen.getByText(
        'The app did none of this card’s instructions: do all of them at the table.',
      ),
    ).toBeDefined();
    expect(screen.queryByRole('group', { name: 'Done by the app' })).toBeNull();
    expect(atTheTable.getByText(lockedDoorsBack.backText)).toBeDefined();
    expect(atTheTable.getByText('Do it at the table')).toBeDefined();
  });

  it('answers the page with Done', async () => {
    const table = lockedDoorsAdvanced();
    renderFirstDecision(table);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    });

    expect(table.board.decisions).toEqual([]);
    expect(table.events.some((event) => event.type === 'StageCardFlippedBack')).toBe(false);
  });

  it('answers the page with Keep this card, which flips Locked Doors back over', async () => {
    const table = lockedDoorsAdvanced();
    renderFirstDecision(table);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Keep this card' }));
    });

    expect(table.board.decisions).toEqual([]);
    expect(table.events).toContainEqual({ type: 'StageCardFlippedBack', cardId: lockedDoors });
  });
});

describe('ReadReverseSidePage', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /**
   * Alder in the study, at a table that reads each back, as Locked Doors has just advanced: its
   * back, which the game runs, reveals the set-aside Cellar.
   */
  const lockedDoorsTurned = () => {
    const table = PlayTable.start(
      newGame()
        .atTable()
        .withLocation(study, blankLocation('Study'), { revealed: true })
        .withLocation(instanceId('cellar'), blankLocation('Cellar'))
        .withInvestigator(investigatorId('alder'), { locationId: study })
        .withAgenda(
          lockedDoors,
          blankAgenda('Locked Doors', fixed(3), {
            abilities: [whenAdvanced(revealLocation(onlyCopy(cardCode('Cellar'))))],
          }),
        )
        .withAgenda(theyAreComing, blankAgenda('They Are Coming', fixed(5))),
    );
    table.play({ type: 'Advance', deck: 'agenda' });
    return table;
  };

  it('prints the back of Locked Doors to read before the game runs it, the Cellar still hidden', () => {
    const table = lockedDoorsTurned();
    renderFirstDecision(table);

    expect(screen.getByRole('heading', { name: 'The agenda Locked Doors advances' })).toBeDefined();
    expect(screen.getByText(lockedDoorsBack.backFlavor)).toBeDefined();
    expect(screen.getByText(lockedDoorsBack.backText)).toBeDefined();
    expect(table.state.cards[instanceId('cellar')]?.faceUp).toBe(false);
  });

  it('lets the game run the back on Continue, which reveals the Cellar and opens its second page', async () => {
    const table = lockedDoorsTurned();
    renderFirstDecision(table);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    });

    expect(table.state.cards[instanceId('cellar')]?.faceUp).toBe(true);
    expect(table.board.decisions.map(({ kind }) => kind)).toEqual(['reverseSide']);
  });
});

describe('the back of an agenda printed as a card of its own', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  const predatorOrPrey = instanceId('predator_or_prey');
  const maskedHunterCode = cardCode('The Masked Hunter');
  const maskedHunterText = { text: 'Hunter. The Masked Hunter gets +1 health per investigator.' };

  /** Alder in the study as Predator or Prey? advances, its back printed as The Masked Hunter. */
  const predatorOrPreyAdvanced = () => {
    const table = PlayTable.start(
      newGame()
        .atTable()
        .withLocation(study, blankLocation('Study'), { revealed: true })
        .withInvestigator(investigatorId('alder'), { locationId: study })
        .withCardData(blankEnemy('The Masked Hunter'))
        .withAgenda(
          predatorOrPrey,
          blankAgenda('Predator or Prey?', fixed(3), { reverseCard: maskedHunterCode }),
        )
        .withAgenda(theyAreComing, blankAgenda('They Are Coming', fixed(5))),
    );
    table.play({ type: 'Advance', deck: 'agenda' });
    return table;
  };

  /** The page of that back, the catalog printing The Masked Hunter's text. */
  const renderAdvanced = () => {
    const table = predatorOrPreyAdvanced();
    const [decision] = table.board.decisions;
    if (!decision) throw new Error('a decision is open');
    render(
      <CardTextsContext.Provider
        value={(code) => (code === maskedHunterCode ? maskedHunterText : undefined)}
      >
        <PlayingOn table={table}>
          <DecisionDialog board={table.board} decision={decision} />
        </PlayingOn>
      </CardTextsContext.Provider>,
    );
  };

  it('prints the text of The Masked Hunter as the instructions to do at the table', () => {
    renderAdvanced();
    const atTheTable = within(screen.getByRole('group', { name: 'At the table' }));

    expect(atTheTable.getByText(maskedHunterText.text)).toBeDefined();
  });

  it('stands The Masked Hunter upright beside the page, not sideways over it like an agenda', () => {
    renderAdvanced();

    expect(screen.getByRole('dialog').dataset.shell).toBe('beside');
  });
});
