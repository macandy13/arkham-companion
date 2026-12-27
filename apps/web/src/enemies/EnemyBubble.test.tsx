// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { EMPTY_TABLE_PROFILE } from '@arkham/carddata';
import {
  blankEnemy,
  cardCode,
  blankLocation,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { CardTextsContext } from '../catalog/cardTexts';
import { TableProfileContext } from '../catalog/table_profile';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { EnemyBubble } from './EnemyBubble';

describe('EnemyBubble', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** The bubble of a fanatic in the study, with the scenario's cards placing clues on enemies or not. */
  const renderFanatic = (cluesOnEnemies: boolean) => {
    const study = instanceId('study');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(investigatorId('alder'), { locationId: study })
        .withCard(instanceId('fanatic'), blankEnemy('fanatic'), {
          kind: 'atLocation',
          locationId: study,
        }),
    );
    const [fanatic] = table.board.enemiesAt(study);
    if (!fanatic) throw new Error('no fanatic on the map');
    render(
      <PlayingOn table={table}>
        <TableProfileContext
          value={{
            ...EMPTY_TABLE_PROFILE,
            tokens: { enemy: new Set(cluesOnEnemies ? ['clue'] : []), location: new Set() },
          }}
        >
          <EnemyBubble
            enemy={fanatic}
            code={cardCode('fanatic')}
            tokens={{}}
            anchor={document.body}
            onClose={() => {}}
          />
        </TableProfileContext>
      </PlayingOn>,
    );
  };

  it('counts clues from none where the scenario’s cards place clues on enemies', () => {
    renderFanatic(true);

    expect(screen.getByRole('region', { name: 'Clues' })).toBeDefined();
  });

  it('leaves clues to the place row where no card places them on enemies', () => {
    renderFanatic(false);

    expect(screen.queryByRole('region', { name: 'Clues' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add a clue' })).toBeDefined();
  });

  /** The bubble of a serpent in the study whose own card text is `text`. */
  const renderSerpent = (text: string) => {
    const study = instanceId('study');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'))
        .withInvestigator(investigatorId('alder'), { locationId: study })
        .withCard(instanceId('serpent'), blankEnemy('serpent'), {
          kind: 'atLocation',
          locationId: study,
        }),
    );
    const [serpent] = table.board.enemiesAt(study);
    if (!serpent) throw new Error('no serpent on the map');
    render(
      <PlayingOn table={table}>
        <CardTextsContext value={(code) => (code === cardCode('serpent') ? { text } : undefined)}>
          <EnemyBubble
            enemy={serpent}
            code={cardCode('serpent')}
            tokens={{}}
            anchor={document.body}
            onClose={() => {}}
          />
        </CardTextsContext>
      </PlayingOn>,
    );
  };

  it('counts resources from none where the enemy’s own text places them on it', () => {
    renderSerpent('<b>Forced</b> - After serpent is evaded: Place 1 resource on it.');

    expect(screen.getByRole('region', { name: 'Resources' })).toBeDefined();
  });

  it('leaves resources to the place row where its text places none on it', () => {
    renderSerpent('<b>Forced</b> - After serpent is evaded: Place 1 doom on the current agenda.');

    expect(screen.queryByRole('region', { name: 'Resources' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add a resource' })).toBeDefined();
  });
});
