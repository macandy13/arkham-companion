// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  type CardPlaceView,
  cardName,
  encounterDeckName,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  scenarioDeckName,
  setAside,
  trait,
  type Zone,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { DrawnCardPage } from './DrawnCardPage';

const study = instanceId('study');
const alder = investigatorId('alder');
const spectral = encounterDeckName('spectral');

describe('DrawnCardPage', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it.each<{ place: CardPlaceView; row: string }>([
    { place: { kind: 'encounterDiscard' }, row: 'Crypt Chill: discard pile' },
    { place: { kind: 'atLocation', location: cardName('Study') }, row: 'Crypt Chill: at Study' },
    { place: { kind: 'threatArea', investigator: alder }, row: "Crypt Chill: Alder's threat area" },
    {
      place: { kind: 'scenarioDeck', deck: scenarioDeckName('cultist') },
      row: 'Crypt Chill: in the Cultist deck',
    },
    {
      place: { kind: 'encounterDeck', deck: spectral },
      row: 'Crypt Chill: back in the Spectral encounter deck',
    },
    {
      place: { kind: 'encounterDiscard', deck: spectral },
      row: 'Crypt Chill: Spectral discard pile',
    },
  ])('ticks where the card went as done by the app: $row', ({ place, row }) => {
    const crypt = instanceId('crypt_chill');
    const table = PlayTable.start(
      newGame()
        .withSecondEncounterDeck({ name: spectral, trait: trait('Spectral') })
        .withLocation(study, blankLocation('Study'))
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withCard(crypt, blankTreachery('Crypt Chill'), { kind: 'encounterDiscard' }),
    );

    render(
      <PlayingOn table={table}>
        <DrawnCardPage
          board={table.board}
          drawn={{ card: table.board.encounterCard(crypt), drawnFor: alder, place }}
          onPutIntoPlay={() => {}}
        />
      </PlayingOn>,
    );

    expect(screen.getByRole('checkbox', { name: new RegExp(row) })).toHaveProperty('checked', true);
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
        <DrawnCardPage
          board={board}
          drawn={{ card: board.encounterCard(ghoul), place: board.placeOf(ghoul) }}
          onPutIntoPlay={() => {}}
        />
      </PlayingOn>,
    );

    expect(screen.queryByRole('button', { name: 'Spawn' }) !== null).toBe(spawn);
  });

  it('hands the River Canyon to the map to be put into play', () => {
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
        <DrawnCardPage
          board={board}
          drawn={{ card: board.encounterCard(riverCanyon), place: { kind: 'setAside' } }}
          onPutIntoPlay={(card) => handed.push(card.name)}
        />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Put into play' }));

    expect(handed).toEqual(['River Canyon']);
  });

  it('spawns the Ghoul Minion Alder drew engaged with Bea in the attic on her Hand over', async () => {
    const ghoul = instanceId('ghoul');
    const attic = instanceId('attic');
    const bea = investigatorId('bea');
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('Study'))
        .withLocation(attic, blankLocation('Attic'))
        .withInvestigator(alder, { locationId: study, name: 'Alder' })
        .withInvestigator(bea, { locationId: attic, name: 'Bea' })
        .withCard(ghoul, blankEnemy('Ghoul Minion'), engagedWith(alder)),
    );
    const { board } = table;
    render(
      <PlayingOn table={table}>
        <DrawnCardPage
          board={board}
          drawn={{ card: board.encounterCard(ghoul), drawnFor: alder, place: board.placeOf(ghoul) }}
          onPutIntoPlay={() => {}}
        />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Hand over to Bea' }));

    await waitFor(() =>
      expect(table.board.placeOf(ghoul)).toEqual({ kind: 'engaged', investigator: bea }),
    );
  });
});
