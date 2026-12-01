// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardName,
  engagedWith,
  type Zone,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { DrawnCardsNotice } from './DrawnCardsNotice';
import { PlayingOn } from '../state/gameActions.test_support';

const study = instanceId('study');
const alder = investigatorId('alder');

describe('DrawnCardsNotice', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('says for whom each card was drawn and where it went', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('Study'))
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withCard(instanceId('crypt_chill'), blankTreachery('Crypt Chill'), {
          kind: 'encounterDiscard',
        })
        .withCard(instanceId('ghoul'), blankEnemy('Ghoul Minion'), {
          kind: 'atLocation',
          locationId: study,
        }),
    );
    const { board } = table;

    render(
      <PlayingOn table={table}>
        <DrawnCardsNotice
          board={board}
          drawn={[
            {
              card: board.encounterCard(instanceId('crypt_chill')),
              drawnFor: alder,
              place: { kind: 'encounterDiscard' },
            },
            {
              card: board.encounterCard(instanceId('ghoul')),
              place: { kind: 'atLocation', location: cardName('Study') },
            },
          ]}
          onPutIntoPlay={() => {}}
          onDismiss={() => {}}
        />
      </PlayingOn>,
    );

    expect(
      within(screen.getByRole('status', { name: 'Encounter cards drawn' }))
        .getAllByRole('listitem')
        .map((line) => line.textContent),
    ).toEqual(['Crypt Chill for Alder: discard pile', 'Ghoul Minion: at Study']);
  });

  it.each<{ where: string; zone: Zone; spawn: boolean }>([
    { where: 'in the encounter deck', zone: { kind: 'encounterDeck' }, spawn: true },
    { where: 'at the study', zone: { kind: 'atLocation', locationId: study }, spawn: false },
    { where: 'engaged with alder', zone: engagedWith(alder), spawn: false },
  ])('offers Spawn for a ghoul $where: $spawn', ({ zone, spawn }) => {
    const ghoul = instanceId('ghoul');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('Study'))
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withCard(ghoul, blankEnemy('Ghoul Minion'), zone),
    );
    const { board } = table;
    render(
      <PlayingOn table={table}>
        <DrawnCardsNotice
          board={board}
          drawn={[{ card: board.encounterCard(ghoul), place: board.placeOf(ghoul) }]}
          onPutIntoPlay={() => {}}
          onDismiss={() => {}}
        />
      </PlayingOn>,
    );

    // jsdom does not open a details element on a click on its summary, so the line opens as the
    // browser would open it.
    const line = screen.getByRole('group');
    if (!(line instanceof HTMLDetailsElement)) throw new Error('The line is no details element');
    line.open = true;
    fireEvent(line, new Event('toggle'));

    expect(screen.queryByRole('button', { name: 'Spawn' }) !== null).toBe(spawn);
  });
});
