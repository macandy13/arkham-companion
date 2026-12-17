// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  encounterDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  skillTest,
  whenRevealed,
} from '@arkham/engine';
import { CardTextsContext } from '../catalog/cardTexts';
import { initI18n } from '../i18n';
import { ResolvingCard } from './ResolvingCard';

const study = instanceId('study');
const alder = investigatorId('alder');
const brook = investigatorId('brook');

describe('ResolvingCard', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** Alder draws Crypt Chill, a peril and surge treachery whose revelation tests willpower. */
  function cryptChillDrawnForAlder() {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withInvestigator(brook, { locationId: study, name: 'Brook' })
        .withCard(
          instanceId('crypt_chill'),
          blankTreachery('crypt_chill', {
            keywords: [{ name: 'peril' }, { name: 'surge' }],
            abilities: [whenRevealed(skillTest('willpower', 4))],
          }),
          { kind: 'encounterDeck' },
        )
        .withCard(instanceId('next_card'), blankTreachery('rotting_remains'), {
          kind: 'encounterDeck',
        }),
    );
    table.play({ type: 'DrawCard', investigatorId: alder, from: encounterDeck });
    const resolving = table.board.resolving;
    if (!resolving) throw new Error('Crypt Chill is resolving');
    return { board: table.board, resolving };
  }

  it('prints the card text, so the players read what it asks and what failing costs', () => {
    const { board, resolving } = cryptChillDrawnForAlder();
    const cryptChillText = { text: 'Test willpower (4).\nIf you fail, take 2 damage.' };

    render(
      <CardTextsContext.Provider
        value={(code) => (code === resolving.code ? cryptChillText : undefined)}
      >
        <ResolvingCard board={board} card={resolving} decider={alder} />
      </CardTextsContext.Provider>,
    );

    expect(
      within(screen.getByRole('region', { name: 'Card text' }))
        .getAllByRole('paragraph')
        .map((line) => line.textContent),
    ).toEqual(['Test willpower (4).', 'If you fail, take 2 damage.']);
  });

  it('shows its keywords as badges', () => {
    const { board, resolving } = cryptChillDrawnForAlder();

    render(<ResolvingCard board={board} card={resolving} decider={alder} />);

    expect(
      within(screen.getByRole('list', { name: 'Keywords' }))
        .getAllByRole('listitem')
        .map((badge) => badge.textContent),
    ).toEqual(['Peril', 'Surge']);
  });

  it.each([
    { decider: alder, deciderName: 'Alder', drawnForLine: null },
    { decider: brook, deciderName: 'Brook', drawnForLine: 'Drawn for Alder' },
  ])(
    'says whom it was drawn for only when someone else decides ($deciderName)',
    ({ decider, drawnForLine }) => {
      const { board, resolving } = cryptChillDrawnForAlder();

      render(<ResolvingCard board={board} card={resolving} decider={decider} />);

      expect(screen.queryByText(/Drawn for/)?.textContent ?? null).toBe(drawnForLine);
      expect(screen.queryByText(/crypt_chill/)).toBeNull();
    },
  );
});
