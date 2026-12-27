// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  trait,
} from '@arkham/engine';
import { EMPTY_TABLE_PROFILE, type SearchFilter } from '@arkham/carddata';
import { initI18n } from '../i18n';
import { TableProfileContext } from '../catalog/table_profile';
import { EncounterPiles } from './EncounterPiles';
import { PlayingOn } from '../state/gameActions.test_support';

const study = instanceId('study');
const alder = investigatorId('alder');

describe('searching the encounter deck by name, trait or quick filter', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /**
   * The deck, top first: Ancient Evils (a treachery), Ravenous Ghoul (a Ghoul enemy), Ghoul
   * Priest (an Elite Ghoul enemy); the discard pile holds Ghoul Minion (a Ghoul enemy).
   */
  const ghoulTable = () =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withCard(instanceId('ancient_evils'), blankTreachery('Ancient Evils'), {
          kind: 'encounterDeck',
        })
        .withCard(
          instanceId('ravenous_ghoul'),
          blankEnemy('Ravenous Ghoul', { traits: [trait('Ghoul')] }),
          { kind: 'encounterDeck' },
        )
        .withCard(
          instanceId('ghoul_priest'),
          blankEnemy('Ghoul Priest', { traits: [trait('Ghoul'), trait('Elite')] }),
          { kind: 'encounterDeck' },
        )
        .withCard(
          instanceId('ghoul_minion'),
          blankEnemy('Ghoul Minion', { traits: [trait('Ghoul')] }),
          { kind: 'encounterDiscard' },
        ),
    );

  /** Opens the deck's Search tab, with the scenario's own searches `scenario` when given. */
  const searchDeck = (table: PlayTable, scenario: readonly SearchFilter[] = []) => {
    render(
      <TableProfileContext value={{ ...EMPTY_TABLE_PROFILE, searches: scenario }}>
        <PlayingOn table={table}>
          <EncounterPiles board={table.board} onPutIntoPlay={() => {}} />
        </PlayingOn>
      </TableProfileContext>,
    );
    fireEvent.click(screen.getByRole('button', { name: '3 cards left in the encounter deck' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Search · 3' }));
    return within(screen.getByRole('dialog', { name: 'Encounter deck' }));
  };

  const found = (dialog: ReturnType<typeof within>) =>
    dialog.queryAllByRole('list', { name: 'Encounter deck' }).flatMap((row: HTMLElement) =>
      within(row)
        .getAllByRole('button')
        .map((card) => card.ariaLabel),
    );

  const typeIn = (dialog: ReturnType<typeof within>, text: string) =>
    fireEvent.change(dialog.getByRole('searchbox', { name: 'Name or trait' }), {
      target: { value: text },
    });

  it('shows no card until the players ask, so the deck’s order stays hidden', () => {
    const dialog = searchDeck(ghoulTable());

    expect(found(dialog)).toEqual([]);
    expect(
      dialog.getByText('Type a name or trait, or pick a filter. The deck’s order stays hidden.'),
    ).toBeTruthy();
  });

  it.each([
    ['Enemies', ['Ghoul Priest', 'Ravenous Ghoul']],
    ['Treacheries', ['Ancient Evils']],
    ['Non-Elite enemies', ['Ravenous Ghoul']],
    ['Top 9', ['Ancient Evils', 'Ghoul Priest', 'Ravenous Ghoul']],
  ])('finds the cards of the quick filter %s, sorted by name', (filter, cards) => {
    const dialog = searchDeck(ghoulTable());

    fireEvent.click(dialog.getByRole('radio', { name: filter }));

    expect(found(dialog)).toEqual(cards);
  });

  it.each([
    ['part of a name, any case', 'PRIEST', ['Ghoul Priest']],
    ['a trait', 'ghoul', ['Ghoul Priest', 'Ravenous Ghoul']],
  ])('finds the cards by %s', (_, text, cards) => {
    const dialog = searchDeck(ghoulTable());

    typeIn(dialog, text);

    expect(found(dialog)).toEqual(cards);
  });

  it('narrows a typed trait by the quick filter picked', () => {
    const dialog = searchDeck(ghoulTable());
    typeIn(dialog, 'ghoul');

    fireEvent.click(dialog.getByRole('radio', { name: 'Non-Elite enemies' }));

    expect(found(dialog)).toEqual(['Ravenous Ghoul']);
  });

  it('says so when no card matches', () => {
    const dialog = searchDeck(ghoulTable());

    typeIn(dialog, 'Umôrdhoth');

    expect(dialog.getByText('No card matches.')).toBeTruthy();
  });

  it('shows the whole deck top first with Show all cards in deck order', () => {
    const dialog = searchDeck(ghoulTable());

    fireEvent.click(dialog.getByRole('checkbox', { name: 'Show all cards in deck order' }));

    expect(found(dialog)).toEqual(['Ancient Evils', 'Ravenous Ghoul', 'Ghoul Priest']);
  });

  it('adds Ghoul Minion from the discard pile with Also search the discard pile, marked as such', () => {
    const dialog = searchDeck(ghoulTable());
    typeIn(dialog, 'ghoul');

    fireEvent.click(dialog.getByRole('checkbox', { name: 'Also search the discard pile' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Ghoul Minion' }));

    expect(found(dialog)).toEqual(['Ghoul Minion', 'Ghoul Priest', 'Ravenous Ghoul']);
    expect(dialog.getByText('In the discard pile.')).toBeTruthy();
  });

  it('draws Ghoul Minion for Alder from the discard pile, leaving the deck’s three cards', async () => {
    const table = ghoulTable();
    const dialog = searchDeck(table);
    typeIn(dialog, 'minion');
    fireEvent.click(dialog.getByRole('checkbox', { name: 'Also search the discard pile' }));

    fireEvent.click(dialog.getByRole('button', { name: 'Draw for Alder' }));
    await act(async () => {});

    expect(table.board.encounter.discard).toEqual([]);
    expect(table.board.encounter.deckCount).toBe(3);
  });

  it('puts the scenario’s Ghoul enemies first, under This scenario, and finds them', () => {
    const dialog = searchDeck(ghoulTable(), [{ kind: 'trait', trait: 'Ghoul', type: 'enemy' }]);

    fireEvent.click(
      within(dialog.getByRole('group', { name: 'This scenario' })).getByRole('radio', {
        name: 'Ghoul enemies',
      }),
    );

    expect(found(dialog)).toEqual(['Ghoul Priest', 'Ravenous Ghoul']);
  });

  it('leaves out of the quick filters the Enemies filter the scenario already offers', () => {
    const dialog = searchDeck(ghoulTable(), [{ kind: 'type', type: 'enemy' }]);

    const quick = within(dialog.getByRole('group', { name: 'Quick filters' }));
    expect(quick.getAllByRole('radio').map((radio) => radio.parentElement?.textContent)).toEqual([
      'Any card',
      'Treacheries',
      'Non-Elite enemies',
      'Top 9',
    ]);
  });
});
