// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankLocation,
  codexEntry,
  flashbackNumber,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  trait,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { TableTaskGroups } from './TableTaskGroups';

describe('TableTaskGroups', () => {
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
        <TableTaskGroups
          board={boardWith({ rolandHandSize })}
          effects={[
            { kind: 'upkeep', investigatorId: roland, investigator: 'Roland Banks', draw: 1 },
          ]}
        />,
      );

      expect(rowsOf('Roland Banks')).toEqual([
        'Ready your exhausted cards',
        'Draw 1 card',
        discard,
      ]);
    },
  );

  it('asks each investigator once for their opening hand and mulligan as the game starts', () => {
    render(
      <TableTaskGroups
        board={boardWith()}
        effects={[
          { kind: 'openingHand', investigatorId: roland, investigator: 'Roland Banks' },
          { kind: 'openingHand', investigatorId: daisy, investigator: 'Daisy Walker' },
        ]}
      />,
    );

    expect(rowsOf('Each investigator')).toEqual([
      'Draw your opening hand of 5 cards set aside each weakness you draw, draw another, and shuffle the weaknesses back once your hand is set',
      'Take a mulligan if you like set aside any of them, draw as many again, then shuffle them back',
    ]);
    expect(screen.queryByRole('group', { name: 'Roland Banks' })).toBeNull();
  });

  it('lists the upkeep alike for both once, then only Roland Banks’ own hand size of 10 in his block', () => {
    render(
      <TableTaskGroups
        board={boardWith({ rolandHandSize: 10 })}
        effects={[
          { kind: 'upkeep', investigatorId: daisy, investigator: 'Daisy Walker', draw: 1 },
          { kind: 'upkeep', investigatorId: roland, investigator: 'Roland Banks', draw: 1 },
        ]}
      />,
    );

    expect(
      screen.getAllByRole('group').map((group) => group.querySelector('legend')?.textContent),
    ).toEqual(['Each investigator', 'Daisy Walker', 'Roland Banks']);
    expect(rowsOf('Each investigator')).toEqual(['Ready your exhausted cards', 'Draw 1 card']);
    expect(rowsOf('Daisy Walker')).toEqual(['Discard down to your hand size of 8 cards']);
    expect(rowsOf('Roland Banks')).toEqual(['Discard down to your hand size of 10 cards']);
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
      command: {
        type: 'SearchDeck',
        investigatorId: roland,
        traits: [trait('Item')],
        top: 9,
        upToAssets: 2,
      },
      text: 'Search the top 9 cards of your deck for up to 2 assets with the trait Item, draw them and shuffle your deck',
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
      command: { type: 'DiscardHandDownTo', investigatorId: roland, keep: 3 },
      text: 'If you have more than 3 cards in your hand, choose and discard cards until you have 3',
    },
    {
      command: { type: 'DiscardHandDownTo', investigatorId: roland, keep: 'testedSkillValue' },
      text: 'Choose and discard all but X cards from your hand. X is your modified skill value for this test',
    },
    {
      command: { type: 'DiscardHandWorth', investigatorId: roland, atLeast: 5, of: 'cost' },
      text: 'Discard cards with a total cost of at least 5 from your hand',
    },
    {
      command: { type: 'DiscardHandWorth', investigatorId: roland, atLeast: 4, of: 'skillIcons' },
      text: 'Discard cards with a total of at least 4 skill icons from your hand',
    },
    {
      command: { type: 'DiscardEachCardOfType', investigatorId: roland, types: ['asset', 'event'] },
      text: 'Discard each of the assets and events in your hand',
    },
    {
      command: { type: 'DiscardFromDeck', investigatorId: roland, amount: 3 },
      text: 'Discard the top 3 cards of your deck',
    },
    {
      command: { type: 'DiscardAsset', investigatorId: roland },
      text: 'Choose and discard 1 asset you control',
    },
    {
      command: {
        type: 'DiscardFromDeck',
        investigatorId: roland,
        amount: 2,
        removedFromGame: true,
      },
      text: 'Remove the top 2 cards of your deck from the game',
    },
    {
      command: { type: 'DiscardEachNonWeakness', investigatorId: roland },
      text: 'Discard each non-weakness card in your hand',
    },
    {
      command: { type: 'DiscardAndRedraw', investigatorId: roland, extra: 1 },
      text: 'Discard any number of cards from your hand. Shuffle your discard pile into your deck, then draw 1 more than you discarded',
    },
    {
      command: { type: 'DrawHandUpTo', investigatorId: roland, cards: 5 },
      text: 'If you have fewer than 5 cards in your hand, draw cards until you have exactly 5',
    },
    {
      command: { type: 'DigForWeakness', investigatorId: roland },
      text: 'Shuffle your discard pile into your deck, discard from the top until a weakness turns up, then draw it',
    },
    {
      command: { type: 'ShuffleWeaknessIntoDeck', investigatorId: roland },
      text: 'Shuffle a weakness from your discard pile into your deck',
    },
    {
      command: { type: 'ShuffleAssetIntoDeck', investigatorId: roland },
      text: 'Choose and shuffle a non-story asset you control into your deck',
    },
    {
      command: { type: 'ShuffleAssetIntoDeck', investigatorId: roland, movingTokens: true },
      text: 'Shuffle a non-story asset you control into your deck and move its damage and horror to your investigator',
    },
    {
      command: { type: 'ShuffleAssetIntoDeck', investigatorId: roland, damagedNow: true },
      text: 'Shuffle each asset that took part of this damage and was not defeated into its owner’s deck',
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
      command: {
        type: 'DamageAsset',
        investigatorId: roland,
        stat: 'damage',
        amount: 5,
        trait: trait('Ally'),
      },
      text: 'Deal 5 damage to an asset with the trait Ally you control',
    },
    {
      command: {
        type: 'DamageAsset',
        investigatorId: roland,
        stat: 'damage',
        amount: 1,
        trait: trait('Ally'),
        each: true,
      },
      text: 'Deal 1 damage to each asset with the trait Ally you control',
    },
    {
      command: { type: 'ReadCodexEntry', investigatorId: roland, entry: codexEntry(6) },
      text: 'Read codex entry 6 in the campaign guide',
    },
    {
      command: { type: 'ReadFlashback', investigatorId: roland, flashback: flashbackNumber(2) },
      text: 'Read Flashback II in the campaign guide',
    },
    {
      command: { type: 'TakeRandomBasicWeakness', investigatorId: roland, trait: trait('Madness') },
      text: 'Search the collection for a random basic weakness with the trait Madness and add it to your hand',
    },
    {
      command: {
        type: 'TakeRandomBasicWeakness',
        investigatorId: roland,
        trait: trait('Madness'),
        orTrait: trait('Injury'),
        into: 'deck',
      },
      text: 'Search the collection for a random basic weakness with the trait Madness or Injury and shuffle it into your deck',
    },
  ] as const)('lists a card effect on Roland Banks’ own cards: $text', ({ command, text }) => {
    render(
      <TableTaskGroups
        board={boardWith()}
        effects={[{ kind: 'deferred', card: 'Crypt Chill', investigator: 'Roland Banks', command }]}
      />,
    );

    expect(rowsOf('Roland Banks')).toEqual([`${text} Crypt Chill`]);
  });

  it('lists an effect skipped for a missing card first, for nobody in particular', () => {
    render(
      <TableTaskGroups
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
      <TableTaskGroups
        board={boardWith()}
        effects={[
          { kind: 'missingCard', card: 'The Barrier', effect: 'MoveTokens', missing: ['Parlor'] },
        ]}
      />,
    );

    expect(rowsOf('Do this by hand')[0]).toContain('The Barrier: an effect was skipped');
  });
});
