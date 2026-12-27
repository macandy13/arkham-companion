// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { toCardCode, type SoakAssetDef } from '@arkham/carddata';
import {
  blankLocation,
  blankPlayerAsset,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  placeTokens,
  PlayTable,
  putAssetIntoPlay,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { InvestigatorBar } from './InvestigatorBar';

const alice = investigatorId('alice');
const study = instanceId('study');

/** The catalog's entry for the fake hound, an ally with 3 health and 1 sanity. */
const fakeHound: SoakAssetDef = {
  code: toCardCode('fake_hound'),
  name: 'Fake Hound',
  traits: ['Ally', 'Creature'],
  health: 3,
  sanity: 1,
  xp: 0,
};
/** The catalog's entry for the fake vest, an armor with 4 health and no sanity. */
const fakeVest: SoakAssetDef = {
  code: toCardCode('fake_vest'),
  name: 'Fake Vest',
  traits: ['Item', 'Armor'],
  health: 4,
  xp: 0,
};

/** Alice in the study, with both assets in the game's card data, as a game adds the catalog's. */
const aliceInStudy = () =>
  PlayTable.start(
    newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withCardData(blankPlayerAsset('fake_hound', { health: fixed(3), sanity: 1 }))
      .withCardData(blankPlayerAsset('fake_vest', { health: fixed(4) })),
  );

/** Alice's panel on the bar, with the catalog's `assets`. */
const renderBar = (table: PlayTable, assets: readonly SoakAssetDef[]) =>
  render(
    <PlayingOn table={table}>
      <InvestigatorBar board={table.board} assets={assets} />
    </PlayingOn>,
  );

/** The ally rows under alice's card, each as its name and what it has left, as read aloud; the + has neither. */
function allyRows(): string[] {
  const list = screen.getByRole('list', { name: 'Allies and assets' });
  return within(list)
    .getAllByRole('listitem')
    .filter((row) => within(row).queryAllByRole('img').length > 0)
    .map((row) =>
      [
        within(row).getByRole('button').textContent,
        ...within(row)
          .getAllByRole('img')
          .map((value) => value.getAttribute('aria-label')),
      ].join(' · '),
    );
}

describe('AllyRows', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('shows the Fake Hound alice controls as a row with its health and sanity left', () => {
    const table = aliceInStudy();
    table.play(putAssetIntoPlay(alice, toCardCode('fake_hound')));

    renderBar(table, [fakeHound]);

    expect(allyRows()).toEqual(['fake_hound · 3 of 3 health left · 1 of 1 sanity left']);
  });

  it('counts the damage on the Fake Vest off its health and gives it no sanity', () => {
    const table = aliceInStudy();
    table.play(putAssetIntoPlay(alice, toCardCode('fake_vest')));
    const [vest] = table.board.cardsIn({ kind: 'playArea', investigatorId: alice });
    table.play(placeTokens(vest!.id, 'damage', 1));

    renderBar(table, [fakeVest]);

    expect(allyRows()).toEqual(['fake_vest · 3 of 4 health left']);
  });

  it.each<{ damage: number; left: string; nearDefeat: boolean }>([
    { damage: 2, left: '2 of 4 health left', nearDefeat: false },
    { damage: 3, left: '1 of 4 health left', nearDefeat: true },
  ])(
    'marks the Fake Vest with $damage damage as one wound from defeat: $nearDefeat',
    ({ damage, left, nearDefeat }) => {
      const table = aliceInStudy();
      table.play(putAssetIntoPlay(alice, toCardCode('fake_vest')));
      const [vest] = table.board.cardsIn({ kind: 'playArea', investigatorId: alice });
      table.play(placeTokens(vest!.id, 'damage', damage));

      renderBar(table, [fakeVest]);

      const row = screen.getByRole('img', { name: left }).closest('li');
      expect(row?.hasAttribute('data-near-defeat')).toBe(nearDefeat);
    },
  );

  it('leaves the Fake Hound unmarked at its printed sanity of 1 while no horror lies on it', () => {
    const table = aliceInStudy();
    table.play(putAssetIntoPlay(alice, toCardCode('fake_hound')));

    renderBar(table, [fakeHound]);

    const row = screen.getByRole('img', { name: '1 of 1 sanity left' }).closest('li');
    expect(row?.hasAttribute('data-near-defeat')).toBe(false);
  });

  it('puts the picked asset into alice’s play area from the + at the end of her rows', async () => {
    const table = aliceInStudy();
    table.play(putAssetIntoPlay(alice, toCardCode('fake_hound')));
    renderBar(table, [fakeHound, fakeVest]);

    fireEvent.click(screen.getByRole('button', { name: 'Put an ally or asset into play' }));
    const dialog = screen.getByRole('dialog', { name: 'Into play for alice' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fake Vest' }));
    await act(async () => {});

    expect(
      table.board.cardsIn({ kind: 'playArea', investigatorId: alice }).map((card) => card.code),
    ).toEqual(['fake_hound', 'fake_vest']);
  });

  it.each([
    {
      tapped: 'its name',
      target: 'Read fake_hound',
      role: 'button',
      button: 'Add damage',
      kind: 'damage',
    },
    {
      tapped: 'its health left',
      target: '3 of 3 health left',
      role: 'img',
      button: 'Add damage',
      kind: 'damage',
    },
    {
      tapped: 'its sanity left',
      target: '1 of 1 sanity left',
      role: 'img',
      button: 'Add horror',
      kind: 'horror',
    },
  ] as const)(
    'a double tap on $tapped opens the Fake Hound’s bubble, where Add damage places one damage on it',
    async ({ target, role }) => {
      const table = aliceInStudy();
      table.play(putAssetIntoPlay(alice, toCardCode('fake_hound')));
      const [hound] = table.board.cardsIn({ kind: 'playArea', investigatorId: alice });
      renderBar(table, [fakeHound]);

      const tapped = screen.getByRole(role, { name: target });
      fireEvent.click(tapped);
      fireEvent.click(tapped);
      const bubble = screen.getByRole('complementary', { name: 'fake_hound' });
      fireEvent.click(within(bubble).getByRole('button', { name: 'Add damage' }));

      await expect.poll(() => table.board.tokensOn(hound!.id).damage).toBe(1);
    },
  );

  it('shows no rows while alice controls no ally, and offers putting one into play on her whole card', () => {
    renderBar(aliceInStudy(), [fakeHound]);

    expect(screen.queryByRole('list', { name: 'Allies and assets' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: "Show alice's card" }));
    fireEvent.click(screen.getByRole('button', { name: 'Put an ally or asset into play' }));
    expect(screen.getByRole('dialog', { name: 'Into play for alice' })).toBeTruthy();
  });
});
