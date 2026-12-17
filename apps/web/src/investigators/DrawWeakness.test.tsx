// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { toCardCode, type WeaknessDef } from '@arkham/carddata';
import {
  blankEnemy,
  blankLocation,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { InvestigatorBar } from './InvestigatorBar';

const alice = investigatorId('alice');
const study = instanceId('study');

/** The catalog's entry for the stalker, a basic weakness enemy the game knows as `stalker`. */
const stalker: WeaknessDef = {
  code: toCardCode('stalker'),
  name: 'Stalker',
  typeCode: 'enemy',
  basic: true,
  traits: [],
  keywords: [],
  entersThreatArea: false,
};
/** Another basic weakness, so the search has something to leave out. */
const dread: WeaknessDef = { ...stalker, code: toCardCode('dread'), name: 'Dread' };

/** Alice in the study, with the stalker in the game's card data, as a game adds the catalog's. */
const aliceInStudy = () =>
  PlayTable.start(
    newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withCardData(blankEnemy('stalker')),
  );

/** Alice's panel on the bar, with the catalog's `weaknesses`; `whole` as on the phone's expanded bar. */
const renderBar = (
  table: PlayTable,
  weaknesses: readonly WeaknessDef[] | undefined,
  whole = false,
) =>
  render(
    <PlayingOn table={table}>
      <InvestigatorBar board={table.board} weaknesses={weaknesses} whole={whole} />
    </PlayingOn>,
  );

/** Opens alice's whole card and turns it to the weaknesses. */
function drawFromTheCard() {
  fireEvent.click(screen.getByRole('button', { name: "Show alice's card" }));
  fireEvent.click(screen.getByRole('button', { name: 'Draw a weakness' }));
}

describe('Draw a weakness', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it("turns alice's whole card to the weaknesses, under her name, instead of opening a dialog over it", () => {
    renderBar(aliceInStudy(), [stalker, dread]);

    drawFromTheCard();

    const page = screen.getByRole('dialog', { name: 'Draw a weakness' });
    expect(screen.getAllByRole('dialog')).toEqual([page]);
    expect(within(page).getByText('alice')).toBeTruthy();
  });

  it('narrows the weaknesses by the search', () => {
    renderBar(aliceInStudy(), [stalker, dread]);

    drawFromTheCard();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search weaknesses' }), {
      target: { value: 'sta' },
    });

    const page = screen.getByRole('dialog', { name: 'Draw a weakness' });
    expect(
      within(page)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Stalker']);
  });

  it('turns back to the card', () => {
    renderBar(aliceInStudy(), [stalker]);

    drawFromTheCard();
    fireEvent.click(screen.getByRole('button', { name: 'Back to the card' }));

    expect(screen.getByRole('dialog', { name: 'alice' })).toBeTruthy();
  });

  it('draws the picked weakness, which spawns engaged with alice, and closes the card', async () => {
    const table = aliceInStudy();
    renderBar(table, [stalker]);

    drawFromTheCard();
    fireEvent.click(screen.getByRole('button', { name: 'Stalker' }));
    await act(async () => {});

    expect(table.board.enemiesEngagedWith(alice).map((enemy) => enemy.name)).toEqual(['stalker']);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it("opens the weaknesses in a dialog of their own on the phone's expanded bar", () => {
    renderBar(aliceInStudy(), [stalker], true);

    fireEvent.click(screen.getByRole('button', { name: 'Draw a weakness' }));

    expect(screen.getByRole('dialog', { name: 'alice draws a weakness' })).toBeTruthy();
  });

  it('offers nothing before the catalog has weaknesses', () => {
    renderBar(aliceInStudy(), undefined, true);

    expect(screen.queryByRole('button', { name: 'Draw a weakness' })).toBeNull();
  });
});
