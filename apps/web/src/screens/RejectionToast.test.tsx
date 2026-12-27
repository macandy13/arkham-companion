// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  threatAreaOf,
  type Rejection,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { RejectionToast } from './RejectionToast';

const study = instanceId('study');
const entombed = instanceId('entombed');
const leo = investigatorId('leo');

describe('RejectionToast', () => {
  // Leo in the study, with Entombed ("You cannot move") in his threat area.
  const leoEntombed = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withInvestigator(leo, { locationId: study })
    .withCard(entombed, blankTreachery('entombed', { name: 'Entombed' }), threatAreaOf(leo));

  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it.each<{ refused: string; rejection: Rejection; says: string }>([
    {
      refused: 'a move Entombed forbids',
      rejection: {
        code: 'restrictedFor',
        cannot: 'move',
        what: 'self',
        investigatorId: leo,
        cardId: entombed,
      },
      says: 'Entombed doesn’t allow that.',
    },
    {
      refused: 'a move into the study Entombed forbids',
      rejection: { code: 'restricted', cannot: 'moveInto', locationId: study, cardId: entombed },
      says: 'Entombed doesn’t allow that.',
    },
    {
      refused: 'a draw action an effect lasting this round forbids',
      rejection: { code: 'restrictedFor', cannot: 'draw', what: 'actions', investigatorId: leo },
      says: 'A card’s effect doesn’t allow that.',
    },
    {
      refused: 'a step with a text of its own',
      rejection: { code: 'wrongPhase', expected: 'investigation', actual: 'enemy' },
      says: 'That is not possible in this phase.',
    },
  ])('says why $refused was refused', ({ rejection, says }) => {
    const table = PlayTable.start(leoEntombed);

    render(<RejectionToast rejection={rejection} board={table.board} onDismiss={() => {}} />);

    expect(screen.getByRole('alert').textContent).toContain(says);
  });
});
