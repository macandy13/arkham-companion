// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  blankLocation,
  codexEntry,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  trait,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { TableTasksDialog } from './TableTasksDialog';

describe('TableTasksDialog', () => {
  const roland = investigatorId('roland');
  const daisy = investigatorId('daisy');
  const study = instanceId('study');
  beforeAll(() => initI18n('en'));
  afterEach(cleanup);

  /** Roland Banks with a hand size of `handSize` and Daisy Walker, both in the Study. */
  const boardWith = ({ rolandHandSize = 8 } = {}) =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('Study'), { revealed: true })
        .withInvestigator(roland, {
          name: 'Roland Banks',
          locationId: study,
          handSizeChange: rolandHandSize - 8,
        })
        .withInvestigator(daisy, { name: 'Daisy Walker', locationId: study }),
    ).board;

  const rowsOf = (name: string) =>
    within(screen.getByRole('group', { name }))
      .getAllByRole('checkbox', { name: /./ })
      .map((row) => row.closest('label')?.textContent);

  it.each([
    { rolandHandSize: 8, discard: 'Discard down to your hand size of 8 cards' },
    { rolandHandSize: 10, discard: 'Discard down to your hand size of 10 cards' },
  ])(
    'lists the upkeep for Roland Banks with a hand size of $rolandHandSize: ready, draw, then $discard',
    ({ rolandHandSize, discard }) => {
      render(
        <TableTasksDialog
          board={boardWith({ rolandHandSize })}
          effects={[
            { kind: 'upkeep', investigatorId: roland, investigator: 'Roland Banks', draw: 1 },
          ]}
          onDone={() => {}}
        />,
      );

      const dialog = screen.getByRole('dialog', { name: 'At the table' });
      expect(dialog.textContent).toContain('Upkeep phase');
      expect(rowsOf('Roland Banks')).toEqual([
        'Ready your exhausted cards',
        'Draw 1 card',
        discard,
      ]);
    },
  );

  it('asks Roland Banks and Daisy Walker for their opening hands and mulligans as the game starts', () => {
    render(
      <TableTasksDialog
        board={boardWith()}
        effects={[
          { kind: 'openingHand', investigatorId: roland, investigator: 'Roland Banks' },
          { kind: 'openingHand', investigatorId: daisy, investigator: 'Daisy Walker' },
        ]}
        onDone={() => {}}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'At the table' }).textContent).toContain('Setup');
    const openingHand = [
      'Draw your opening hand of 5 cards set aside each weakness you draw, draw another, and shuffle the weaknesses back once your hand is set',
      'Take a mulligan if you like set aside any of them, draw as many again, then shuffle them back',
    ];
    expect([rowsOf('Roland Banks'), rowsOf('Daisy Walker')]).toEqual([openingHand, openingHand]);
  });

  it('gives each investigator their own block, in the order the step asked them', () => {
    render(
      <TableTasksDialog
        board={boardWith()}
        effects={[
          { kind: 'upkeep', investigatorId: daisy, investigator: 'Daisy Walker', draw: 1 },
          { kind: 'upkeep', investigatorId: roland, investigator: 'Roland Banks', draw: 1 },
        ]}
        onDone={() => {}}
      />,
    );

    expect(
      screen.getAllByRole('group').map((group) => group.querySelector('legend')?.textContent),
    ).toEqual(['Daisy Walker', 'Roland Banks']);
  });

  it.each([
    {
      command: { type: 'DrawCards', investigatorId: roland, amount: 3 },
      text: 'Draw 3 cards',
    },
    {
      command: {
        type: 'SearchDeck',
        investigatorId: roland,
        traits: [trait('Tome'), trait('Spell')],
        top: 6,
      },
      text: 'Search the top 6 cards of your deck for a card with the trait Tome or Spell, add it to your hand and shuffle your deck',
    },
    {
      command: { type: 'SearchDeck', investigatorId: roland, traits: [trait('Ally')], play: true },
      text: 'Search your deck for a card with the trait Ally, play it (paying its cost) and shuffle your deck',
    },
    {
      command: { type: 'DiscardFromHand', investigatorId: roland, amount: 4 },
      text: 'Choose and discard 4 cards from your hand',
    },
    {
      command: { type: 'DiscardFromHand', investigatorId: roland, amount: 1, atRandom: true },
      text: 'Discard 1 card at random from your hand',
    },
    {
      command: { type: 'DiscardAsset', investigatorId: roland },
      text: 'Choose and discard 1 asset you control',
    },
    {
      command: {
        type: 'HealAsset',
        investigatorId: roland,
        stat: 'horror',
        amount: 1,
        trait: trait('Ally'),
      },
      text: 'Heal 1 horror from an asset with the trait Ally at your location',
    },
    {
      command: { type: 'ReadCodexEntry', investigatorId: roland, entry: codexEntry(6) },
      text: 'Read codex entry 6 in the campaign guide',
    },
    {
      command: { type: 'TakeRandomBasicWeakness', investigatorId: roland, trait: trait('Madness') },
      text: 'Search the collection for a random basic weakness with the trait Madness and add it to your hand',
    },
  ] as const)('lists a card effect on Roland Banks’ own cards: $text', ({ command, text }) => {
    render(
      <TableTasksDialog
        board={boardWith()}
        effects={[{ kind: 'deferred', card: 'Crypt Chill', investigator: 'Roland Banks', command }]}
        onDone={() => {}}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'At the table' }).textContent).toContain(
      'Do this by hand',
    );
    expect(rowsOf('Roland Banks')).toEqual([`${text} Crypt Chill`]);
  });

  it('lists an effect skipped for a missing card first, for nobody in particular', () => {
    render(
      <TableTasksDialog
        board={boardWith()}
        effects={[
          {
            kind: 'deferred',
            card: 'Your House',
            investigator: 'Roland Banks',
            command: { type: 'DrawCards', investigatorId: roland, amount: 1 },
          },
          {
            kind: 'missingCard',
            card: 'The Barrier',
            effect: 'SpawnEnemy',
            missing: ['Ghoul Priest'],
          },
        ]}
        onDone={() => {}}
      />,
    );

    const [first] = screen.getAllByRole('group');
    expect(first).toBe(screen.getByRole('group', { name: 'Do this by hand' }));
    expect(rowsOf('Do this by hand')).toEqual([
      'The Barrier: spawning the enemy was skipped, as the game does not hold exactly one copy of Ghoul Priest. Please do it by hand.',
    ]);
  });

  it('falls back to a general text for a skipped effect without its own', () => {
    render(
      <TableTasksDialog
        board={boardWith()}
        effects={[
          { kind: 'missingCard', card: 'The Barrier', effect: 'MoveTokens', missing: ['Parlor'] },
        ]}
        onDone={() => {}}
      />,
    );

    expect(rowsOf('Do this by hand')[0]).toContain('The Barrier: an effect was skipped');
  });

  it('closes on Done whatever is ticked off', () => {
    const onDone = vi.fn();
    render(
      <TableTasksDialog
        board={boardWith()}
        effects={[
          { kind: 'upkeep', investigatorId: roland, investigator: 'Roland Banks', draw: 1 },
        ]}
        onDone={onDone}
      />,
    );

    fireEvent.click(screen.getByRole('checkbox', { name: 'Draw 1 card' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    expect(onDone).toHaveBeenCalledOnce();
  });
});
