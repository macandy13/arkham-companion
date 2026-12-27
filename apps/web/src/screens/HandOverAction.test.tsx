// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  direct,
  encounterDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  takeDamage,
  whenRevealed,
  type CardStats,
  type InvestigatorId,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { DecisionDialog } from './DecisionDialog';

const study = instanceId('study');
const drawnCard = instanceId('drawn_card');
const alder = investigatorId('alder');
const bea = investigatorId('bea');
const cal = investigatorId('cal');

/** Whispering Fog, a treachery the game runs no rules of: its page is done by hand. */
const fogByHand = blankTreachery('Whispering Fog', { byHand: true });
/** Crypt Chill, whose revelation the app resolves (1 direct damage): it asks its question first. */
const cryptChill = blankTreachery('Crypt Chill', {
  abilities: [whenRevealed(direct(takeDamage(1)))],
});
/** Crypt Chill with peril, which nobody may take over from its drawer. */
const perilChill = blankTreachery('Crypt Chill', {
  keywords: [{ name: 'peril' }],
  abilities: [whenRevealed(direct(takeDamage(1)))],
});

/**
 * Alder has drawn `card` in the study, where the investigators `others` (named after their ids)
 * stand with him.
 */
const drawnByAlder = (card: CardStats, others: readonly InvestigatorId[]) => {
  const game = others.reduce(
    (built, other) => built.withInvestigator(other, { name: other, locationId: study }),
    newGame()
      .withLocation(study, blankLocation('Study'), { revealed: true })
      .withInvestigator(alder, { name: 'alder', locationId: study }),
  );
  const table = PlayTable.start(game.withCard(drawnCard, card, encounterDeck));
  table.drawEncounterCard(alder);
  return table;
};

/** The first open decision of `table` in its dialog. */
const renderFirstDecision = (table: PlayTable) => {
  const [decision] = table.board.decisions;
  if (!decision) throw new Error('a decision is open');
  render(
    <PlayingOn table={table}>
      <DecisionDialog board={table.board} decision={decision} />
    </PlayingOn>,
  );
};

describe('HandOverAction', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it.each([
    { page: 'the by-hand page of Whispering Fog', card: fogByHand },
    { page: 'the question of Crypt Chill', card: cryptChill },
  ])('hands $page over to bea on one tap, the only other investigator', async ({ card }) => {
    const table = drawnByAlder(card, [bea]);
    renderFirstDecision(table);

    const adjust = screen.getByRole('region', { name: 'Adjust' });
    fireEvent.click(within(adjust).getByRole('button', { name: 'Hand over to bea' }));

    await waitFor(() => expect(table.board.decisions[0]?.for).toBe(bea));
  });

  it('lists bea and cal to take over Crypt Chill from alder', () => {
    renderFirstDecision(drawnByAlder(cryptChill, [bea, cal]));

    fireEvent.click(screen.getByRole('button', { name: 'Who resolves Crypt Chill instead' }));
    const menu = screen.getByRole('list', { name: 'Who resolves Crypt Chill instead' });

    expect(
      within(menu)
        .getAllByRole('button')
        .map((line) => line.textContent),
    ).toEqual(['Hand over to bea', 'Hand over to cal']);
  });

  it.each([
    { refused: 'Crypt Chill with peril', card: perilChill, others: [bea] },
    { refused: 'Crypt Chill when alder plays alone', card: cryptChill, others: [] },
  ])('offers no hand over for $refused', ({ card, others }) => {
    renderFirstDecision(drawnByAlder(card, others));

    expect(screen.queryByRole('button', { name: /Hand over/ })).toBeNull();
  });
});
