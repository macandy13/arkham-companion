// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  blankEnemy,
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
import { RefusalPage } from './RefusalPage';

const study = instanceId('study');
const hall = instanceId('hall');
const entombed = instanceId('entombed');
const ghoul = instanceId('ghoul');
const leo = investigatorId('leo');
const ursula = investigatorId('ursula');

describe('RefusalPage', () => {
  // Leo and Ursula in the Study, the Hall beside it, Entombed ("You cannot move") in Leo's threat
  // area and a Ghoul in the Hall; the investigator names are their ids.
  const table = () =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study', { name: 'Study' }), { revealed: true })
        .withLocation(hall, blankLocation('hall', { name: 'Hall' }), { revealed: true })
        .withInvestigator(leo, { locationId: study })
        .withInvestigator(ursula, { locationId: study })
        .withCard(entombed, blankTreachery('entombed', { name: 'Entombed' }), threatAreaOf(leo))
        .withCard(ghoul, blankEnemy('ghoul', { name: 'Ghoul' }), {
          kind: 'atLocation',
          locationId: hall,
        }),
    );

  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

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
      says: 'Entombed: leo cannot move.',
    },
    {
      refused: 'a draw action an effect lasting this round forbids',
      rejection: { code: 'restrictedFor', cannot: 'draw', what: 'actions', investigatorId: leo },
      says: 'leo cannot take draw actions.',
    },
    {
      refused: 'an investigation Entombed forbids him where he stands',
      rejection: {
        code: 'restrictedFor',
        cannot: 'investigate',
        what: 'self',
        investigatorId: leo,
        cardId: entombed,
      },
      says: 'Entombed: leo cannot investigate this location.',
    },
    {
      refused: 'a card action Entombed forbids him',
      rejection: {
        code: 'restrictedFor',
        cannot: 'trigger',
        what: 'actions',
        investigatorId: leo,
        cardId: entombed,
      },
      says: 'Entombed: leo cannot take the actions on scenario cards.',
    },
    {
      refused: 'a move into the Hall, which forbids it itself',
      rejection: { code: 'restricted', cannot: 'moveInto', locationId: hall, cardId: hall },
      says: 'Nobody can move into Hall.',
    },
    {
      refused: 'a move to a location that is not connected',
      rejection: { code: 'notConnected', from: study, to: hall },
      says: 'Hall is not connected to Study.',
    },
    {
      refused: 'a step in the wrong phase',
      rejection: { code: 'wrongPhase', expected: 'investigation', actual: 'enemy' },
      says: 'That is only possible in the Investigation phase, and it is the Enemy phase.',
    },
    {
      refused: 'a payment with too few resources',
      rejection: {
        code: 'tooFewTokens',
        investigatorId: ursula,
        token: 'resource',
        held: 1,
        delta: -3,
      },
      says: 'ursula has only 1 resource.',
    },
    {
      refused: 'the end of a round before every investigator took a turn',
      rejection: { code: 'turnsNotTaken', investigatorIds: [leo, ursula] },
      says: 'First leo and ursula must take a turn.',
    },
    {
      refused: 'a step a card action passed on from its effect',
      rejection: {
        code: 'triggeredCommandRejected',
        command: 'EngageEnemy',
        reason: { code: 'massiveNotEngageable', cardId: ghoul },
      },
      says: 'Ghoul is massive and cannot be engaged.',
    },
    {
      refused: 'a step the screen should never offer',
      rejection: { code: 'notAnEnemy', cardId: hall },
      says: 'The app can’t do that here. If it should, please report this reason: Hall is not an enemy',
    },
  ])('says why $refused was refused', ({ rejection, says }) => {
    const { board } = table();

    render(<RefusalPage rejection={rejection} board={board} onDismiss={() => {}} />);

    expect(screen.getByRole('dialog', { name: 'Not possible' }).textContent).toContain(says);
  });

  it('closes on OK after refusing a draw action', () => {
    const onDismiss = vi.fn();
    render(
      <RefusalPage
        rejection={{ code: 'restrictedFor', cannot: 'draw', what: 'actions', investigatorId: leo }}
        board={table().board}
        onDismiss={onDismiss}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'OK' }));

    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('leaves the board free with its box ticked, and unticking it blocks the board again', () => {
    const show = vi.spyOn(HTMLDialogElement.prototype, 'show');
    const freeBoard = { free: true, onFree: vi.fn() };
    render(
      <RefusalPage
        rejection={{ code: 'restrictedFor', cannot: 'draw', what: 'actions', investigatorId: leo }}
        board={table().board}
        onDismiss={() => {}}
        freeBoard={freeBoard}
      />,
    );

    fireEvent.click(screen.getByRole('checkbox', { name: 'Show as notification' }));

    expect(show).toHaveBeenCalledOnce();
    expect(freeBoard.onFree).toHaveBeenCalledWith(false);
  });
});
