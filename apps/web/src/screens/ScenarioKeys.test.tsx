// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankLocation,
  instanceId,
  investigatorId,
  moveKey,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { ScenarioKeys } from './ScenarioKeys';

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
  table.play(moveKey('cultist', { kind: 'card', cardId: lobby }));
  table.play(moveKey('tablet', { kind: 'investigator', investigatorId: roland }));

  it('lists each key with where it is: set aside, on the Lobby or controlled by Roland', () => {
    render(
      <PlayingOn table={table}>
        <ScenarioKeys board={table.board} />
      </PlayingOn>,
    );

    const rows = within(screen.getByRole('region', { name: 'Keys' }))
      .getAllByRole('listitem')
      .map((row) => [...row.querySelectorAll('p')].map((line) => line.textContent));
    expect(rows).toEqual([
      ['Skull key', 'set aside'],
      ['Cultist key', 'on Lobby'],
      ['Tablet key', 'controlled by Roland Banks'],
    ]);
  });

  it('puts a Move pill on each key’s own row', () => {
    render(
      <PlayingOn table={table}>
        <ScenarioKeys board={table.board} />
      </PlayingOn>,
    );

    const cultistRow = within(screen.getByRole('region', { name: 'Keys' }))
      .getAllByRole('listitem')
      .find((row) => row.textContent?.startsWith('Cultist key'));
    expect(
      within(cultistRow!).getByRole('button', { name: 'Move the Cultist key to' }).textContent,
    ).toBe('Move');
  });

  it('names the blue key by its colour and the face-down keys without theirs', () => {
    const innsmouth = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('Lobby'), { revealed: true })
        .withInvestigator(roland, { name: 'Roland Banks', locationId: lobby })
        .withSetAsideKeysFaceDown({ faceDown: ['red', 'yellow'], faceUp: ['blue'] }),
    );
    innsmouth.play(moveKey('red', { kind: 'card', cardId: lobby }));

    render(
      <PlayingOn table={innsmouth}>
        <ScenarioKeys board={innsmouth.board} />
      </PlayingOn>,
    );

    const rows = within(screen.getByRole('region', { name: 'Keys' }))
      .getAllByRole('listitem')
      .map((row) => [...row.querySelectorAll('p')].map((line) => line.textContent));
    expect(rows).toEqual([
      ['Blue key', 'set aside'],
      ['Face-down key', 'on Lobby'],
      ['Face-down key', 'set aside'],
    ]);
  });

  it('shows no keys section in a scenario without keys', () => {
    const keyless = PlayTable.start(newGame().withLocation(lobby, blankLocation('Lobby')));

    render(
      <PlayingOn table={keyless}>
        <ScenarioKeys board={keyless.board} />
      </PlayingOn>,
    );

    expect(screen.queryByRole('region', { name: 'Keys' })).toBeNull();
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
    table.play(moveKey('skull', { kind: 'card', cardId: lobby }));
    return table;
  };

  it('lists every place but the Lobby, where the skull key is', () => {
    const table = skullOnTheLobby();
    render(
      <PlayingOn table={table}>
        <ScenarioKeys board={table.board} />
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
        <ScenarioKeys board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Move the Skull key to' }));
    fireEvent.click(screen.getByRole('button', { name: 'To Roland Banks' }));
    await act(async () => {});

    expect(table.board.investigator(roland).keys).toEqual(['skull']);
  });

  it('spends the red key Roland Banks controls onto the scenario reference card', async () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(lobby, blankLocation('Lobby'), { revealed: true })
        .withInvestigator(roland, { name: 'Roland Banks', locationId: lobby })
        .withSetAsideKeys(['red']),
    );
    table.play(moveKey('red', { kind: 'investigator', investigatorId: roland }));
    render(
      <PlayingOn table={table}>
        <ScenarioKeys board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Move the Red key to' }));
    fireEvent.click(screen.getByRole('button', { name: 'Spent, on the scenario reference card' }));
    await act(async () => {});

    expect(table.board.keys).toEqual([{ key: 'red', place: { kind: 'spent' } }]);
  });
});
