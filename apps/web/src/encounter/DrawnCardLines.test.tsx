// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardName,
  encounterDeckName,
  engagedWith,
  type Zone,
  instanceId,
  investigatorId,
  namedEncounterDeck,
  namedEncounterDiscard,
  newGame,
  PlayTable,
  scenarioDeck,
  scenarioDeckName,
  setAside,
  trait,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { DrawnCardLines } from './DrawnCardLines';
import { PlayingOn } from '../state/gameActions.test_support';

const study = instanceId('study');
const alder = investigatorId('alder');

describe('DrawnCardLines', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('says for whom each card was drawn and where it went, or who found it exploring', () => {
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
        })
        .withCard(
          instanceId('wolf_man_drew'),
          blankEnemy('"Wolf-Man" Drew'),
          scenarioDeck(scenarioDeckName('cultist')),
        )
        .withCard(instanceId('river_canyon'), blankLocation('River Canyon'), setAside),
    );
    const { board } = table;

    render(
      <PlayingOn table={table}>
        <DrawnCardLines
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
            {
              card: board.encounterCard(instanceId('wolf_man_drew')),
              place: { kind: 'scenarioDeck', deck: scenarioDeckName('cultist') },
            },
            {
              card: board.encounterCard(instanceId('river_canyon')),
              exploredBy: alder,
              place: { kind: 'setAside' },
            },
          ]}
          onPutIntoPlay={() => {}}
        />
      </PlayingOn>,
    );

    expect(
      within(screen.getByRole('list'))
        .getAllByRole('listitem')
        .map((line) => line.textContent),
    ).toEqual([
      'Crypt Chill for Alder: discard pile',
      'Ghoul Minion: at Study',
      '"Wolf-Man" Drew: in the Cultist deck',
      'Alder found River Canyon, to put into play',
    ]);
  });

  it('names the Spectral deck and discard pile a card went to', () => {
    const spectral = encounterDeckName('spectral');
    const table = PlayTable.start(
      newGame()
        .withSecondEncounterDeck({ name: spectral, trait: trait('Spectral') })
        .withLocation(study, blankLocation('Study'))
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withCard(
          instanceId('spectral_mist'),
          blankTreachery('Spectral Mist'),
          namedEncounterDeck(spectral),
        )
        .withCard(
          instanceId('grave_light'),
          blankTreachery('Grave Light'),
          namedEncounterDiscard(spectral),
        ),
    );
    const { board } = table;

    render(
      <PlayingOn table={table}>
        <DrawnCardLines
          board={board}
          drawn={[
            {
              card: board.encounterCard(instanceId('spectral_mist')),
              drawnFor: alder,
              place: { kind: 'encounterDeck', deck: spectral },
            },
            {
              card: board.encounterCard(instanceId('grave_light')),
              drawnFor: alder,
              place: { kind: 'encounterDiscard', deck: spectral },
            },
          ]}
          onPutIntoPlay={() => {}}
        />
      </PlayingOn>,
    );

    expect(
      within(screen.getByRole('list'))
        .getAllByRole('listitem')
        .map((line) => line.textContent),
    ).toEqual([
      'Spectral Mist for Alder: back in the Spectral encounter deck',
      'Grave Light for Alder: Spectral discard pile',
    ]);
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
        <DrawnCardLines
          board={board}
          drawn={[{ card: board.encounterCard(ghoul), place: board.placeOf(ghoul) }]}
          onPutIntoPlay={() => {}}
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

  it('closes the River Canyon’s line as Put into play hands it to the map, which the line would cover', () => {
    const riverCanyon = instanceId('river_canyon');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('Study'))
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withCard(riverCanyon, blankLocation('River Canyon'), setAside),
    );
    const { board } = table;
    const handed: string[] = [];
    render(
      <PlayingOn table={table}>
        <DrawnCardLines
          board={board}
          drawn={[
            {
              card: board.encounterCard(riverCanyon),
              exploredBy: alder,
              place: { kind: 'setAside' },
            },
          ]}
          onPutIntoPlay={(card) => handed.push(card.name)}
        />
      </PlayingOn>,
    );
    // jsdom does not open a details element on a click on its summary.
    const line = screen.getByRole('group');
    if (!(line instanceof HTMLDetailsElement)) throw new Error('The line is no details element');
    line.open = true;
    fireEvent(line, new Event('toggle'));

    fireEvent.click(screen.getByRole('button', { name: 'Put into play' }));

    expect(handed).toEqual(['River Canyon']);
    expect(line.open).toBe(false);
  });
});
