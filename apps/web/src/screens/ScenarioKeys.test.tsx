// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { blankLocation, instanceId, investigatorId, newGame, PlayTable } from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { KeyMoves, ScenarioKeys } from './ScenarioKeys';

const lobby = instanceId('lobby');
const roland = investigatorId('roland');

describe('the scenario page’s keys', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  const table = PlayTable.start(
    newGame()
      .withLocation(lobby, blankLocation('Lobby'), { revealed: true })
      .withInvestigator(roland, { name: 'Roland Banks', locationId: lobby })
      .withSetAsideKeys(['skull', 'cultist', 'tablet']),
  );
  table.play({ type: 'MoveKey', key: 'cultist', to: { kind: 'card', cardId: lobby } });
  table.play({
    type: 'MoveKey',
    key: 'tablet',
    to: { kind: 'investigator', investigatorId: roland },
  });

  it('lists each key with where it is: set aside, on the Lobby or controlled by Roland', () => {
    render(
      <PlayingOn table={table}>
        <ScenarioKeys board={table.board} />
      </PlayingOn>,
    );

    const rows = within(screen.getByRole('list', { name: 'Keys' }))
      .getAllByRole('listitem')
      .map((row) => row.textContent);
    expect(rows).toEqual([
      'Skull key: set aside',
      'Cultist key: on Lobby',
      'Tablet key: controlled by Roland Banks',
    ]);
  });

  it('shows no list in a scenario without keys', () => {
    const keyless = PlayTable.start(newGame().withLocation(lobby, blankLocation('Lobby')));

    render(
      <PlayingOn table={keyless}>
        <ScenarioKeys board={keyless.board} />
      </PlayingOn>,
    );

    expect(screen.queryByRole('list', { name: 'Keys' })).toBeNull();
  });
});

describe('moving a key by hand from the scenario page', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** The skull key on the Lobby, where Roland Banks stands. */
  const skullOnTheLobby = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('Lobby'), { revealed: true })
        .withInvestigator(roland, { name: 'Roland Banks', locationId: lobby })
        .withSetAsideKeys(['skull']),
    );
    table.play({ type: 'MoveKey', key: 'skull', to: { kind: 'card', cardId: lobby } });
    return table;
  };

  it('lists every place but the Lobby, where the skull key is', () => {
    const table = skullOnTheLobby();
    render(
      <PlayingOn table={table}>
        <KeyMoves board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Move the Skull key to' }));

    expect(
      within(screen.getByRole('list', { name: 'Move the Skull key to' }))
        .getAllByRole('button')
        .map((way) => way.textContent),
    ).toEqual(['Set aside', 'To Roland Banks']);
  });

  it('gives the skull key to Roland Banks', async () => {
    const table = skullOnTheLobby();
    render(
      <PlayingOn table={table}>
        <KeyMoves board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Move the Skull key to' }));
    fireEvent.click(screen.getByRole('button', { name: 'To Roland Banks' }));
    await act(async () => {});

    expect(table.board.investigator(roland).keys).toEqual(['skull']);
  });
});
