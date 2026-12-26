// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  attachedTo,
  blankLocation,
  blankTreachery,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { hidingSpot } from '@arkham/scenarios';
import { initI18n } from '../i18n';
import { CardTextsContext } from '../catalog/cardTexts';
import { LocationFocus } from './LocationFocus';
import { PlayingOn } from '../state/gameActions.test_support';
import { locationWhere } from '../state/boardWhere.test_support';

const hallway = instanceId('hallway');
const study = instanceId('study');
const attic = instanceId('attic');
const cellar = instanceId('cellar');
const parlor = instanceId('parlor');
const alder = investigatorId('alder');

describe('LocationFocus', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /**
   * The Hallway in the middle of the house, one card step from each neighbour: the Study above
   * (with Alder in it), the Attic left, the Parlor right (barred: the board forbids moving in) and the Cellar
   * below, which a one-way connection leads to.
   */
  const table = PlayTable.start(
    newGame()
      .withMap(mapId('main'), { name: 'House' })
      .withLocation(hallway, blankLocation('hallway'), {
        revealed: true,
        at: { column: 3, row: 3 },
      })
      .withLocation(study, blankLocation('study'), { at: { column: 3, row: 0 } })
      .withLocation(attic, blankLocation('attic'), { at: { column: 0, row: 3 } })
      .withLocation(parlor, blankLocation('parlor'), { at: { column: 6, row: 3 } })
      .withLocation(cellar, blankLocation('cellar'), { at: { column: 3, row: 6 } })
      .withConnection(hallway, study)
      .withConnection(attic, hallway)
      .withConnection(hallway, parlor)
      .withConnection(hallway, cellar, { oneWay: true })
      .withInvestigator(alder, { locationId: study }),
  );
  const barredParlor = locationWhere(table.board, parlor, { forbidden: ['moveInto'] });
  const renderHallway = (onGo = vi.fn()) =>
    render(
      <PlayingOn table={table}>
        <LocationFocus
          board={barredParlor}
          location={table.board.location(hallway)}
          onGo={onGo}
          onMap={() => {}}
        />
      </PlayingOn>,
    );

  it('puts the Hallway’s name, values and actions on the sheet under its card', () => {
    renderHallway();

    const sheet = screen.getByRole('article');
    expect(within(sheet).getByRole('heading', { name: 'hallway' })).toBeDefined();
    expect(within(sheet).getByText('Shroud 0 · Clues 0')).toBeDefined();
    expect(
      within(sheet).getByRole('button', { name: 'Remove hallway, moving what is there to…' }),
    ).toBeDefined();
    expect(within(sheet).queryByRole('group', { name: 'The card of hallway' })).toBeNull();
  });

  it.each([
    { side: 'Above', neighbour: 'Go to study, alder' },
    { side: 'To the left', neighbour: 'Go to attic' },
    { side: 'To the right', neighbour: 'Go to parlor, barricaded' },
    { side: 'Below', neighbour: 'Go to cellar, one way from here' },
  ])('lists "$neighbour" under "$side" around the Hallway', ({ side, neighbour }) => {
    renderHallway();

    const list = screen.getByRole('list', { name: side });
    expect(
      within(list)
        .getAllByRole('button')
        .map((button) => button.ariaLabel),
    ).toEqual([neighbour]);
  });

  it('shows a neighbour in its place from a tap on it', () => {
    const onGo = vi.fn();
    renderHallway(onGo);

    fireEvent.click(screen.getByRole('button', { name: 'Go to attic' }));

    expect(onGo).toHaveBeenCalledWith(attic);
  });

  describe('the cards attached to the Hallway, as strips under its card', () => {
    /** The Hallway with Obscuring Fog attached and Hiding Spot's card data, which attaches to a location. */
    const foggyHallway = PlayTable.start(
      newGame()
        .withLocation(hallway, blankLocation('hallway'), { revealed: true })
        .withCard(instanceId('fog'), blankTreachery('Obscuring Fog'), attachedTo(hallway))
        .withCardData(hidingSpot),
    );
    const renderFoggyHallway = (busy: boolean) =>
      render(
        <PlayingOn table={foggyHallway} busy={busy}>
          <LocationFocus
            board={foggyHallway.board}
            location={foggyHallway.board.location(hallway)}
            onGo={() => {}}
            onMap={() => {}}
          />
        </PlayingOn>,
      );

    it.each([
      { strip: 'Read Obscuring Fog', opens: 'Obscuring Fog' },
      { strip: 'Attach a card', opens: 'Attach a card to hallway' },
    ])('opens the "$opens" dialog from a tap on "$strip"', ({ strip, opens }) => {
      renderFoggyHallway(false);
      const card = screen.getByRole('group', { name: 'The card of hallway' });

      fireEvent.click(within(card).getByRole('button', { name: strip }));

      expect(screen.getByRole('dialog', { hidden: true, name: opens })).toBeTruthy();
    });

    it('keeps the strips off while a step is queued', () => {
      renderFoggyHallway(true);
      const card = screen.getByRole('group', { name: 'The card of hallway' });

      expect(
        within(card).getByRole('button', { name: 'Read Obscuring Fog' }).hasAttribute('disabled'),
      ).toBe(true);
      expect(
        within(card).getByRole('button', { name: 'Attach a card' }).hasAttribute('disabled'),
      ).toBe(true);
    });
  });

  it('opens the Hallway full screen to read from a single tap on its card', async () => {
    renderHallway();
    const card = within(screen.getByRole('group', { name: 'The card of hallway' })).getByRole(
      'group',
      { name: 'hallway' },
    );

    fireEvent.click(card);

    expect((await screen.findByRole('dialog', { name: 'hallway' })).dataset.dialog).toBe(
      'card-zoom',
    );
  });

  it('places a clue on the location from the bubble a double tap on its card opens', async () => {
    const lonelyHall = PlayTable.start(
      newGame()
        .withLocation(hallway, blankLocation('hallway'), { revealed: true })
        .withInvestigator(alder, { locationId: hallway }),
    );
    render(
      <PlayingOn table={lonelyHall}>
        <LocationFocus
          board={lonelyHall.board}
          location={lonelyHall.board.location(hallway)}
          onGo={() => {}}
          onMap={() => {}}
        />
      </PlayingOn>,
    );
    const tile = within(screen.getByRole('group', { name: 'The card of hallway' })).getByRole(
      'group',
      {
        name: 'hallway',
      },
    );

    fireEvent.click(tile);
    fireEvent.click(tile);
    fireEvent.click(
      within(screen.getByRole('complementary', { name: 'hallway' })).getByRole('button', {
        name: 'Add a clue',
      }),
    );

    await expect.poll(() => lonelyHall.board.location(hallway).clues).toBe(1);
  });
  // The catalog prints a front and a back text for every card here: a revealed location shows the
  // front's, an unrevealed one the back's, as the side the players see prints it.
  it.each([
    { name: 'hallway', location: hallway, side: 'revealed', text: 'Front text.' },
    { name: 'study', location: study, side: 'unrevealed', text: 'Back text.' },
  ])(
    'prints the $side $name’s card text as plain text in the sheet, not on its small card: $text',
    ({ name, location, text }) => {
      render(
        <PlayingOn table={table}>
          <CardTextsContext value={() => ({ text: 'Front text.', backText: 'Back text.' })}>
            <LocationFocus
              board={table.board}
              location={table.board.location(location)}
              onGo={() => {}}
              onMap={() => {}}
            />
          </CardTextsContext>
        </PlayingOn>,
      );

      const card = screen.getByRole('group', { name: `The card of ${name}` });
      expect(screen.getByRole('region', { name: 'Card text' }).textContent).toBe(text);
      expect(within(card).queryByRole('region', { name: 'Card text' })).toBeNull();
    },
  );
});
