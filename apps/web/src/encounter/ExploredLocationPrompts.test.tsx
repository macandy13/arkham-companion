// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankLocation,
  explore,
  explorationDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  scenarioDeck,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { ExploredLocationPrompts } from './ExploredLocationPrompts';
import { PlayingOn } from '../state/gameActions.test_support';

const camp = instanceId('expedition_camp');
const alder = investigatorId('alder');

describe('ExploredLocationPrompts', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** Alder at the Expedition Camp, whose circle connection River Canyon on top of the exploration deck prints. */
  const alderAtCamp = () =>
    PlayTable.start(
      newGame()
        .withLocation(
          camp,
          blankLocation('Expedition Camp', { symbol: 'square', connectsTo: ['circle'] }),
          { revealed: true },
        )
        .withInvestigator(alder, { locationId: camp, name: 'Alder' })
        .withScenarioDecks([explorationDeck])
        .withCard(
          instanceId('river_canyon'),
          blankLocation('River Canyon', { symbol: 'circle' }),
          scenarioDeck(explorationDeck),
        ),
    );

  it('asks to put River Canyon into play once Alder found it, and hands it to the map pick', () => {
    const table = alderAtCamp();
    table.play(explore(alder, explorationDeck));
    const handed: string[] = [];
    render(
      <PlayingOn table={table}>
        <ExploredLocationPrompts
          board={table.board}
          onPutIntoPlay={(card) => handed.push(card.name)}
        />
      </PlayingOn>,
    );

    expect(screen.getByRole('status', { name: 'Location found' }).textContent).toContain(
      'Alder found River Canyon: put it into play on the map, then Alder moves there',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Put into play' }));
    expect(handed).toEqual(['River Canyon']);
  });

  it('asks for nothing before Alder explores', () => {
    const table = alderAtCamp();
    render(
      <PlayingOn table={table}>
        <ExploredLocationPrompts board={table.board} onPutIntoPlay={() => {}} />
      </PlayingOn>,
    );

    expect(screen.queryByRole('status')).toBeNull();
  });
});
