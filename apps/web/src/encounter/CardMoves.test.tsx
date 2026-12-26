// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankAct,
  blankLocation,
  blankTreachery,
  instanceId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { EMPTY_TABLE_PROFILE } from '@arkham/carddata';
import { TableProfileContext } from '../catalog/table_profile';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { CardMoves } from './CardMoves';

describe('CardMoves', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** A drawn crypt chill in the discard pile, with an act in play to put it beneath. */
  const table = () =>
    PlayTable.start(
      newGame()
        .withLocation(instanceId('study'), blankLocation('study'))
        .withAct(instanceId('plain_act'), blankAct('plain_act'))
        .withCard(instanceId('crypt_chill'), blankTreachery('crypt_chill'), {
          kind: 'encounterDiscard',
        }),
    );

  /** The places listed for the crypt chill, with the act's underside used by the scenario's cards or not. */
  const renderMoves = (usesBeneathTheAct: boolean) => {
    const played = table();
    render(
      <PlayingOn table={played}>
        <TableProfileContext
          value={{
            ...EMPTY_TABLE_PROFILE,
            moves: new Set(usesBeneathTheAct ? ['beneathAct'] : []),
          }}
        >
          <CardMoves
            board={played.board}
            card={played.board.encounterCard(instanceId('crypt_chill'))}
            onPutIntoPlay={() => {}}
          />
        </TableProfileContext>
      </PlayingOn>,
    );
    return within(screen.getByRole('list'));
  };

  it('keeps Beneath the act behind More places until that is tapped', () => {
    const moves = renderMoves(false);

    expect(moves.queryByRole('button', { name: 'Beneath the act' })).toBeNull();
    fireEvent.click(moves.getByRole('button', { name: 'More places…' }));

    expect(moves.getByRole('button', { name: 'Beneath the act' })).toBeDefined();
    expect(moves.queryByRole('button', { name: 'More places…' })).toBeNull();
  });

  it('lists Beneath the act at once where the scenario’s cards put cards there', () => {
    const moves = renderMoves(true);

    expect(moves.getByRole('button', { name: 'Beneath the act' })).toBeDefined();
    expect(moves.queryByRole('button', { name: 'Next to the act deck' })).toBeNull();
  });
});
