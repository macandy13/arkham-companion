// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addReminder,
  setFloodLevel,
  afterEntering,
  afterTest,
  atLocation,
  correctActions,
  attachedTo,
  blankAgenda,
  blankAsset,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardImagePath,
  dealDamageTo,
  discardSelf,
  engagedWith,
  fixed,
  instanceId,
  investigatorCode,
  investigatorId,
  mapId,
  moveKey,
  newGame,
  parleyAction,
  perInvestigator,
  placeLocationInFrontOf,
  placeTokens,
  PlayTable,
  resignAction,
  setAside,
  takeDamage,
  type Key,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import type { InvestigatorClass } from '@arkham/carddata';
import { MapBoard } from './MapBoard';
import { InvestigatorClassContext } from '../investigators/investigator_class';
import { DOUBLE_TAP_MS } from '../screens/useDoubleTap';
import { tapOnce } from '../screens/useDoubleTap.test_support';
import type { Point } from './mapLayout';
import { PlayingOn } from '../state/gameActions.test_support';
import type { MapPick } from '../state/app_state';
import { boardWhere, investigatorWhere, locationWhere } from '../state/boardWhere.test_support';

const study = instanceId('study');
const hallway = instanceId('hallway');
const attic = instanceId('attic');
const alder = investigatorId('alder');

/**
 * A house map: the Study revealed with 2 clues and 1 doom, laid out left of the Hallway, which is
 * unrevealed without clues or doom, like the Attic, which has no cell.
 */
const house = newGame()
  .withMap(mapId('main'), { name: 'House' })
  .withLocation(study, blankLocation('study', { shroud: 2 }), {
    revealed: true,
    clues: 2,
    doom: 1,
    at: { column: 0, row: 0 },
  })
  .withLocation(hallway, blankLocation('hallway'), { at: { column: 3, row: 0 } })
  .withLocation(attic, blankLocation('attic'))
  .withConnection(study, hallway)
  .withConnection(hallway, attic, { oneWay: true });

const tile = (name: string) => screen.getByRole('group', { name });

describe('MapBoard', () => {
  // jsdom lays nothing out and has no pointer capture: the drawing's screen matrix is stubbed to
  // the identity, so a pointer at screen (x, y) is at (x, y) in the drawing, and a captured
  // pointer stays with the piece it went down on.
  const identity = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  beforeAll(async () => {
    await initI18n('en');
    Object.assign(SVGSVGElement.prototype, {
      getScreenCTM: () => ({ inverse: () => identity }),
    });
    Object.assign(Element.prototype, {
      setPointerCapture: () => {},
      hasPointerCapture: () => true,
    });
  });
  afterAll(() => {
    const svg: object = SVGSVGElement.prototype;
    const element: object = Element.prototype;
    Reflect.deleteProperty(svg, 'getScreenCTM');
    Reflect.deleteProperty(element, 'setPointerCapture');
    Reflect.deleteProperty(element, 'hasPointerCapture');
  });
  afterEach(cleanup);

  it("draws a tile per location with the board's shroud and its clues once revealed, its doom and attachments", () => {
    const table = PlayTable.start(
      house.withCard(
        instanceId('obscuring_fog'),
        blankTreachery('obscuring_fog'),
        attachedTo(study),
      ),
    );
    const board = locationWhere(table.board, study, { shroud: 4 });

    render(
      <PlayingOn table={table}>
        <MapBoard board={board} />
      </PlayingOn>,
    );

    expect(screen.getByRole('figure', { name: 'House' })).toBeTruthy();
    const tokensOf = (name: string) =>
      within(tile(name))
        .queryAllByRole('img')
        .map((token) => [token.getAttribute('aria-label'), token.textContent]);
    expect(tokensOf('study')).toEqual([
      // The printed 2 struck beside the 4 that counts now.
      ['Shroud 4, printed 2', '24'],
      ['Clues 2', '2'],
      ['Doom 1', '1'],
    ]);
    expect(within(tile('study')).getByRole('listitem').textContent).toBe('obscuring_fog');
    expect(tokensOf('hallway')).toEqual([['Unrevealed', '?']]);
    expect(tokensOf('attic')).toEqual([['Unrevealed', '?']]);
  });

  it('sizes the drawing of a lone location so its tile is 360 px wide, the near level’s first width and the largest its fit grows', () => {
    const table = PlayTable.start(
      newGame()
        .withMap(mapId('main'), { name: 'Study alone' })
        .withLocation(study, blankLocation('study'), { at: { column: 0, row: 0 } }),
    );

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    const drawing = screen.getByRole('figure', { name: 'Study alone' }).querySelector('svg');
    const [, , width, height] = (drawing?.getAttribute('viewBox') ?? '').split(' ').map(Number);
    // A tile is 240 user units wide, so 1.5 CSS px per unit draws it 360 px wide.
    expect(Number(drawing?.getAttribute('width'))).toBe(1.5 * (width ?? 0));
    expect(Number(drawing?.getAttribute('height'))).toBe(1.5 * (height ?? 0));
  });

  // The Study prints a shroud of 2.
  it.each([
    { shroud: 2, label: 'Shroud 2', struck: undefined, change: undefined },
    { shroud: 4, label: 'Shroud 4, printed 2', struck: '2', change: 'hurts' },
    { shroud: 1, label: 'Shroud 1, printed 2', struck: '2', change: 'helps' },
  ])(
    "marks the Study's shroud of $shroud with its printed one struck: $struck, the change $change",
    ({ shroud, label, struck, change }) => {
      const table = PlayTable.start(house);
      const board = locationWhere(table.board, study, { shroud });

      render(
        <PlayingOn table={table}>
          <MapBoard board={board} />
        </PlayingOn>,
      );

      const disc = within(tile('study')).getByRole('img', { name: label });
      expect(disc.querySelector('[data-part="printed"]')?.textContent).toBe(struck);
      expect(disc.querySelector('[data-change]')?.getAttribute('data-change')).toBe(change);
    },
  );

  it.each([
    { side: 'revealed', revealed: true },
    { side: 'unrevealed', revealed: false },
  ])('names the connection symbol on the $side side of a tile', ({ revealed }) => {
    const parlor = instanceId('parlor');
    const table = PlayTable.start(
      newGame().withLocation(parlor, blankLocation('parlor', { symbol: 'diamond' }), { revealed }),
    );

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    expect(
      within(tile('parlor')).getByRole('img', { name: 'Connection symbol: diamond' }),
    ).toBeTruthy();
  });

  it('shows the blank disc on the unrevealed side of an Exhibit Hall, not its revealed symbol', () => {
    const exhibitHall = instanceId('exhibit_hall');
    const table = PlayTable.start(
      newGame().withLocation(
        exhibitHall,
        blankLocation('exhibit_hall', { symbol: 'moon', unrevealedSymbol: 'blank' }),
        { revealed: false },
      ),
    );

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    expect(
      within(tile('exhibit_hall')).getByRole('img', { name: 'Connection symbol: blank disc' }),
    ).toBeTruthy();
  });

  it("hangs the parlor's Resign and free action as pills on its tile, though alder is not there", () => {
    const parlor = instanceId('parlor');
    const table = PlayTable.start(
      newGame()
        .withLocation(
          parlor,
          blankLocation('parlor', { actions: [resignAction(), { free: true, effects: [] }] }),
          { revealed: true },
        )
        .withInvestigator(alder),
    );

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    const pills = within(tile('parlor'))
      .getByRole('list', { name: 'Abilities and reminders' })
      .querySelectorAll('li');
    expect(
      [...pills].map((pill) => [
        within(pill).getByRole('img').getAttribute('aria-label'),
        pill.textContent,
      ]),
    ).toEqual([
      ['Action', ' Resign.'],
      ['Free', ' Action.'],
    ]);
  });

  it("shows the attic's victory point as a pill under its Resign", () => {
    const attic = instanceId('attic');
    const table = PlayTable.start(
      newGame()
        .withLocation(attic, blankLocation('attic', { actions: [resignAction()], victory: 1 }), {
          revealed: true,
          clues: 2,
        })
        .withInvestigator(alder),
    );

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    const [resign, victory] = within(tile('attic'))
      .getByRole('list', { name: 'Abilities and reminders' })
      .querySelectorAll('li');
    expect(resign?.textContent).toBe(' Resign.');
    expect(within(victory!).getByRole('img').getAttribute('aria-label')).toBe('Victory 1');
  });

  it("marks the attic's victory pill cleared once no clues are left on it", () => {
    const attic = instanceId('attic');
    const table = PlayTable.start(
      newGame()
        .withLocation(attic, blankLocation('attic', { victory: 1 }), { revealed: true, clues: 0 })
        .withInvestigator(alder),
    );

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    const victory = within(tile('attic'))
      .getByRole('list', { name: 'Abilities and reminders' })
      .querySelector('li');
    expect(within(victory!).getByRole('img').getAttribute('aria-label')).toBe('Victory 1, cleared');
    expect(victory!.dataset.cleared).toBe('true');
  });

  it("prints one action symbol for each of the library's two actions its ability costs", () => {
    const library = instanceId('library');
    const table = PlayTable.start(
      newGame()
        .withLocation(
          library,
          blankLocation('library', { actions: [{ actions: 2, effects: [] }] }),
          {
            revealed: true,
          },
        )
        .withInvestigator(alder),
    );

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    const pill = within(tile('library')).getByRole('listitem');
    expect(
      within(pill)
        .getAllByRole('img')
        .map((symbol) => symbol.getAttribute('aria-label')),
    ).toEqual(['Action', 'Action']);
  });

  it("hangs the cellar's forced damage on entering as a pill, read out in words", () => {
    const cellar = instanceId('cellar');
    const table = PlayTable.start(
      newGame()
        .withLocation(
          cellar,
          blankLocation('cellar', { abilities: [afterEntering(takeDamage(1))] }),
          { revealed: true },
        )
        .withInvestigator(alder),
    );

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    const pill = within(tile('cellar')).getByRole('listitem');
    expect(pill.dataset.type).toBe('trigger');
    expect(within(pill).getByRole('img').getAttribute('aria-label')).toBe(
      'Forced: after you enter it, take 1 damage',
    );
  });

  it('hangs a brass label per reminder on the study, in plain words', () => {
    const table = PlayTable.start(house);
    table.play(addReminder({ on: { card: study }, text: 'Smoke-filled', ends: 'scenario' }));
    table.play(addReminder({ on: { card: study }, text: 'No [[Ghoul]] enters', ends: 'round' }));
    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    const pills = within(tile('study'))
      .getByRole('list', { name: 'Abilities and reminders' })
      .querySelectorAll('li');
    expect([...pills].map((pill) => [pill.textContent, pill.dataset.type])).toEqual([
      ['Smoke-filled', 'reminder'],
      ['No Ghoul enters', 'reminder'],
    ]);
  });

  describe('a location with a picture of its side', () => {
    // jsdom loads no images, so each test fires the picture's load or error itself.
    const withCellar = house.withLocation(
      instanceId('cellar'),
      blankLocation('cellar', {
        shroud: 3,
        backImageSrc: cardImagePath('/bundles/cards/cellar_back.png'),
      }),
    );
    // The pin and the tokens on a tile are images too, one face per token set.
    const pictureOf = (name: string) =>
      tile(name).querySelector('image:not([data-token-face], [data-part="pin"])');
    const requiredPictureOf = (name: string) => {
      const picture = pictureOf(name);
      if (!picture) throw new Error(`${name} has no picture`);
      return picture;
    };

    it('fetches the picture from ArkhamDB and keeps the pattern face until it has loaded', () => {
      const table = PlayTable.start(withCellar);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      expect(pictureOf('cellar')?.getAttribute('href')).toBe(
        'https://arkhamdb.com/bundles/cards/cellar_back.png',
      );
      expect(tile('cellar').hasAttribute('data-picture')).toBe(false);
      expect(pictureOf('study')).toBeNull();
    });

    it('shows the picture once it has loaded', () => {
      const table = PlayTable.start(withCellar);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      fireEvent.load(requiredPictureOf('cellar'));

      expect(tile('cellar').getAttribute('data-picture')).toBe('shown');
    });

    it('cuts the art out of the picture into the art window of the tile', () => {
      const table = PlayTable.start(withCellar);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      // The art window is the tile's nested svg: the band of the scan under its name plate, its
      // whole width from 34 to 209 of its 419 height.
      const artWindow = tile('cellar').querySelector('svg');
      expect(artWindow?.getAttribute('viewBox')).toBe('0 34 300 175');
      expect(artWindow?.querySelector('image')?.getAttribute('href')).toBe(
        'https://arkhamdb.com/bundles/cards/cellar_back.png',
      );
    });

    it('keeps the pattern face when the picture fails to load', () => {
      const table = PlayTable.start(withCellar);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      fireEvent.error(requiredPictureOf('cellar'));

      expect(tile('cellar').hasAttribute('data-picture')).toBe(false);
    });
  });

  describe('cards attached to a location', () => {
    it('names each on a strip in its card type, the first attached on top', () => {
      const table = PlayTable.start(
        house
          .withCard(instanceId('obscuring_fog'), blankTreachery('obscuring_fog'), attachedTo(study))
          .withCard(instanceId('barricade'), blankAsset('barricade'), attachedTo(study)),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      const strips = within(tile('study'))
        .getByRole('list', { name: 'Attached' })
        .querySelectorAll('li');
      expect([...strips].map((strip) => [strip.textContent, strip.dataset.type])).toEqual([
        ['obscuring_fog', 'treachery'],
        ['barricade', 'asset'],
      ]);
    });

    it('shows what each changes on the location as chips on its strip', () => {
      const table = PlayTable.start(
        house
          .withCard(
            instanceId('obscuring_fog'),
            blankTreachery('obscuring_fog', {
              modifiers: [{ value: 'shroud', of: 'host', by: 2 }],
              abilities: [afterTest('investigate', 'pass', discardSelf())],
            }),
            attachedTo(study),
          )
          .withCard(
            instanceId('arcane_lock'),
            blankTreachery('arcane_lock', {
              modifiers: [{ value: 'actionCost', of: 'host', actions: ['enter', 'leave'], by: 1 }],
            }),
            attachedTo(study),
          ),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      const strips = within(within(tile('study')).getByRole('list', { name: 'Attached' }))
        .getAllByRole('listitem')
        .map((strip) =>
          within(strip)
            .queryAllByRole('img')
            .map((chip) => chip.ariaLabel),
        );
      expect(strips).toEqual([
        ['Shroud +2', 'Forced: after a successful investigation, discard this card'],
        ['Enter and Leave: 1 more action'],
      ]);
    });

    it("crosses out investigating on the locked door's strip", () => {
      const table = PlayTable.start(
        house.withCard(
          instanceId('locked_door'),
          blankTreachery('locked_door', {
            restrictions: [{ cannot: 'investigate', of: 'host' }],
          }),
          attachedTo(study),
        ),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      const strip = within(tile('study')).getByRole('listitem');
      expect(within(strip).getByRole('img').ariaLabel).toBe('Can’t be investigated');
    });

    it('folds the cards past the first of three into a strip that counts them', () => {
      const table = PlayTable.start(
        house
          .withCard(instanceId('obscuring_fog'), blankTreachery('obscuring_fog'), attachedTo(study))
          .withCard(instanceId('barricade'), blankAsset('barricade'), attachedTo(study))
          .withCard(instanceId('locked_door'), blankTreachery('locked_door'), attachedTo(study)),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      const strips = within(tile('study'))
        .getByRole('list', { name: 'Attached' })
        .querySelectorAll('li');
      expect([...strips].map((strip) => [strip.textContent, strip.ariaLabel])).toEqual([
        ['obscuring_fog', null],
        ['+2', '2 more attached cards'],
      ]);
    });
  });

  it('names each connection after its locations and marks one-way ones', () => {
    const table = PlayTable.start(house);
    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    const lines = screen
      .getAllByRole('img')
      .filter((image) => image.hasAttribute('data-string'))
      .map((line) => line.getAttribute('aria-label'));
    expect(lines).toEqual(['study – hallway', 'hallway to attic, one way']);
  });

  it('leaves out hidden maps and maps without locations', () => {
    const table = PlayTable.start(
      house
        .withMap(mapId('cellar'), { name: 'Cellar', visible: false })
        .withLocation(instanceId('cellar'), blankLocation('cellar'), { map: mapId('cellar') })
        .withMap(mapId('empty_study'), { name: 'Empty study' }),
    );

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    expect(screen.getByRole('figure', { name: 'House' })).toBeTruthy();
    expect(screen.queryByRole('figure', { name: 'Cellar' })).toBeNull();
    expect(screen.queryByRole('figure', { name: 'Empty study' })).toBeNull();
  });

  it('offers zoom icons named for screen readers', () => {
    const table = PlayTable.start(house);
    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    const zoom = within(screen.getByRole('toolbar', { name: 'Zoom' }));
    expect(zoom.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'Zoom in',
      'Zoom out',
      'Fit map',
    ]);
  });

  it('shows one map without tabs', () => {
    const table = PlayTable.start(house);
    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('gives several visible maps a tab each and shows the chosen one, the first at the start', () => {
    const table = PlayTable.start(
      house
        .withMap(mapId('cellar'), { name: 'Cellar' })
        .withLocation(instanceId('cellar'), blankLocation('cellar'), { map: mapId('cellar') }),
    );
    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );
    const tab = (name: string) => screen.getByRole('tab', { name });

    expect(tab('House').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'House' })).toBeTruthy();
    expect(screen.queryByRole('figure', { name: 'Cellar' })).toBeNull();

    fireEvent.click(tab('Cellar'));

    expect(tab('Cellar').getAttribute('aria-selected')).toBe('true');
    expect(tab('House').getAttribute('aria-selected')).toBe('false');
    expect(screen.getByRole('figure', { name: 'Cellar' })).toBeTruthy();
    expect(screen.queryByRole('figure', { name: 'House' })).toBeNull();
  });

  it.each([
    { key: 'ArrowRight', from: 'House', to: 'Cellar' },
    { key: 'ArrowRight', from: 'Garden', to: 'House' },
    { key: 'ArrowLeft', from: 'House', to: 'Garden' },
    { key: 'Home', from: 'Garden', to: 'House' },
    { key: 'End', from: 'House', to: 'Garden' },
  ])(
    'chooses the $to tab with $key from the $from tab and moves the focus there',
    ({ key, from, to }) => {
      const table = PlayTable.start(
        house
          .withMap(mapId('cellar'), { name: 'Cellar' })
          .withLocation(instanceId('cellar'), blankLocation('cellar'), { map: mapId('cellar') })
          .withMap(mapId('garden'), { name: 'Garden' })
          .withLocation(instanceId('garden'), blankLocation('garden'), { map: mapId('garden') }),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      const tab = (name: string) => screen.getByRole('tab', { name });
      fireEvent.click(tab(from));

      fireEvent.keyDown(tab(from), { key });

      expect(tab(to).getAttribute('aria-selected')).toBe('true');
      expect(document.activeElement).toBe(tab(to));
      expect(tab(from).tabIndex).toBe(-1);
    },
  );

  it('shows the first map again once the chosen one has no locations left', () => {
    const cellar = mapId('cellar');
    const withCellar = PlayTable.start(
      house
        .withMap(cellar, { name: 'Cellar' })
        .withLocation(instanceId('cellar'), blankLocation('cellar'), { map: cellar }),
    );
    const { rerender } = render(
      <PlayingOn table={withCellar}>
        <MapBoard board={withCellar.board} />
      </PlayingOn>,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Cellar' }));

    const cellarEmptied = PlayTable.start(house.withMap(cellar, { name: 'Cellar' }));
    rerender(
      <PlayingOn table={cellarEmptied}>
        <MapBoard board={cellarEmptied.board} />
      </PlayingOn>,
    );

    expect(screen.getByRole('figure', { name: 'House' })).toBeTruthy();
  });

  it('stands a pawn for each investigator and a token for each enemy on their location', () => {
    const ghoul = instanceId('ghoul');
    const table = PlayTable.start(
      house
        .withInvestigator(alder, { locationId: study })
        .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), engagedWith(alder), {
          tokens: { damage: 2 },
        })
        .withCard(instanceId('rats'), blankEnemy('rats'), atLocation(hallway)),
    );
    table.play({ type: 'ExhaustCard', cardId: ghoul });

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    expect(
      within(tile('study')).getByRole('img', { name: 'alder, lead investigator' }),
    ).toBeTruthy();
    expect(
      within(tile('study')).getByRole('img', {
        name: 'ghoul, engaged with alder, 2 damage, exhausted',
      }),
    ).toBeTruthy();
    expect(within(tile('hallway')).getByRole('img', { name: 'rats' })).toBeTruthy();
  });

  it('draws the skull key on the Study and the tablet key beside the rats in the Hallway', () => {
    const rats = instanceId('rats');
    const table = PlayTable.start(
      house
        .withCard(rats, blankEnemy('rats'), atLocation(hallway))
        .withSetAsideKeys(['skull', 'tablet']),
    );
    table.play({ type: 'MoveKey', key: 'skull', to: { kind: 'card', cardId: study } });
    table.play({ type: 'MoveKey', key: 'tablet', to: { kind: 'card', cardId: rats } });

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    expect(within(tile('study')).getByRole('img', { name: 'Skull key' })).toBeTruthy();
    expect(within(tile('hallway')).getByRole('img', { name: 'rats, Tablet key' })).toBeTruthy();
  });

  it('names the face-down key on the Study and the red key beside the rats by colour', () => {
    const rats = instanceId('rats');
    const table = PlayTable.start(
      house
        .withCard(rats, blankEnemy('rats'), atLocation(hallway))
        .withSetAsideKeysFaceDown({ faceDown: ['purple'], faceUp: ['red'] }),
    );
    table.play({ type: 'MoveKey', key: 'purple', to: { kind: 'card', cardId: study } });
    table.play({ type: 'MoveKey', key: 'red', to: { kind: 'card', cardId: rats } });

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    expect(within(tile('study')).getByRole('img', { name: 'Face-down key' })).toBeTruthy();
    expect(within(tile('hallway')).getByRole('img', { name: 'rats, Red key' })).toBeTruthy();
  });

  describe('barriers between locations', () => {
    const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

    it('shows the 2 barriers between the study and the hallway on their connection', () => {
      const table = PlayTable.start(house.withBarriers([study, hallway], 2));

      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      expect(
        screen.getByRole('img', { name: '2 barriers between study and hallway' }),
      ).toBeTruthy();
    });

    it('lets the players place a barrier toward the hallway by hand in a scenario with barriers', async () => {
      const table = PlayTable.start(house.withBarrierRules());
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      tapOnce(tile('study'));

      tap('Barriers around study');
      tap('Place one toward hallway');
      await act(async () => {});

      expect(table.board.barriersBetween(study, hallway)).toBe(1);
    });

    it('offers to remove one of the 2 barriers toward the hallway', async () => {
      const table = PlayTable.start(house.withBarriers([study, hallway], 2));
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      tapOnce(tile('study'));

      tap('Barriers around study');
      tap('Remove one toward hallway (2 there)');
      await act(async () => {});

      expect(table.board.barriersBetween(study, hallway)).toBe(1);
    });

    it('offers no barriers on the study in a scenario without them', () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      tapOnce(tile('study'));

      expect(screen.queryByRole('button', { name: 'Barriers around study' })).toBeNull();
    });
  });

  describe('a location’s flood level', () => {
    const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

    it('shows the water of the partially flooded study on its tile', () => {
      const table = PlayTable.start(house.withFloods());
      table.play(setFloodLevel(study, 'partial'));

      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      expect(within(tile('study')).getByRole('img', { name: 'Partially flooded' })).toBeTruthy();
    });

    it('lets the players flood the study fully by hand in a scenario that floods', async () => {
      const table = PlayTable.start(house.withFloods());
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      tapOnce(tile('study'));

      tap('Flood level of study');
      tap('Fully flooded');
      await act(async () => {});

      expect(table.board.location(study).flood).toBe('full');
    });

    it('offers the two other levels for the partially flooded study', () => {
      const table = PlayTable.start(house.withFloods());
      table.play(setFloodLevel(study, 'partial'));
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      tapOnce(tile('study'));

      tap('Flood level of study');

      expect(
        within(screen.getByRole('list', { name: 'Flood level of study' }))
          .getAllByRole('button')
          .map((item) => item.textContent),
      ).toEqual(['Unflooded', 'Fully flooded']);
    });

    it('offers no flood level on the study in a scenario without flood tokens', () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      tapOnce(tile('study'));

      expect(screen.queryByRole('button', { name: 'Flood level of study' })).toBeNull();
    });
  });

  it('lets the clue taken from a location rise from its count, and marks no count first shown', () => {
    const table = PlayTable.start(house.withInvestigator(alder, { locationId: study }));
    const board = () => (
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>
    );
    const { rerender } = render(board());
    expect(tile('study').querySelector('[data-changed]')).toBeNull();

    table.play({ type: 'DiscoverClues', investigatorId: alder, locationId: study, amount: 1 });
    rerender(board());

    const clues = within(tile('study')).getByRole('img', { name: 'Clues 1' });
    expect(clues.dataset.changed).toBe('');
    expect(clues.querySelector('[data-rising]')?.textContent).toBe('−1');
    expect(within(tile('study')).getByRole('img', { name: 'Doom 1' }).dataset.changed).toBe(
      undefined,
    );
  });

  it("lets the damage dealt to an enemy rise from its token's damage badge", () => {
    const ghoul = instanceId('ghoul');
    const table = PlayTable.start(
      house
        .withInvestigator(alder, { locationId: study })
        .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), atLocation(study)),
    );
    const board = () => (
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>
    );
    const { rerender } = render(board());

    table.play(dealDamageTo(ghoul, 2));
    rerender(board());

    const badge = tile('study').querySelector<SVGElement>('[data-marker="damage"]');
    expect(badge?.dataset.changed).toBe('');
    expect(badge?.querySelector('[data-rising]')?.textContent).toBe('+2');
  });

  it('fades an engaged enemy token, and shows its damage as a badge and its exhaustion on its initial', () => {
    const ghoul = instanceId('ghoul');
    const table = PlayTable.start(
      house
        .withInvestigator(alder, { locationId: study })
        .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), engagedWith(alder), {
          tokens: { damage: 2 },
        })
        .withCard(instanceId('rats'), blankEnemy('rats'), atLocation(hallway)),
    );
    table.play({ type: 'ExhaustCard', cardId: ghoul });

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    const ghoulToken = within(tile('study')).getByRole('img', { name: /^ghoul,/ });
    expect(ghoulToken.dataset.engaged).toBe('true');
    expect(ghoulToken.dataset.exhausted).toBe('true');
    // The badge lies beside the token, so a drag off it leaves the enemy in place.
    const damageBadge = tile('study').querySelector<SVGElement>('[data-marker="damage"]');
    expect(damageBadge?.textContent).toBe('2');
    expect(damageBadge?.dataset['engaged']).toBe('true');
    const ratsToken = within(tile('hallway')).getByRole('img', { name: 'rats' });
    expect(ratsToken.dataset.engaged).toBeUndefined();
    expect(ratsToken.dataset.exhausted).toBeUndefined();
    expect(tile('hallway').querySelector('[data-marker]')).toBeNull();
  });

  it('puts a bookmark on the ghoul’s token while a reminder lies on it, and names it, as the rats have none', () => {
    const ghoul = instanceId('ghoul');
    const table = PlayTable.start(
      house
        .withCard(ghoul, blankEnemy('ghoul'), atLocation(study))
        .withCard(instanceId('rats'), blankEnemy('rats'), atLocation(hallway)),
    );
    table.play(addReminder({ on: { card: ghoul }, text: 'Gains Retaliate', ends: 'round' }));

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    expect(within(tile('study')).getByRole('img', { name: 'ghoul, 1 reminder' })).toBeDefined();
    expect(tile('study').querySelector('[data-marker="reminders"]')).not.toBeNull();
    expect(within(tile('hallway')).getByRole('img', { name: 'rats' })).toBeDefined();
    expect(tile('hallway').querySelector('[data-marker="reminders"]')).toBeNull();
  });

  it('marks the lead investigator’s pawn and the pawn of the investigator whose turn it is', () => {
    const bea = investigatorId('bea');
    // The first investigator seated leads, as the first seat does at setup.
    const table = PlayTable.start(
      house
        .withInvestigator(bea, { locationId: study })
        .withInvestigator(alder, { locationId: study })
        .withTurnOf(alder),
    );

    render(
      <PlayingOn table={table}>
        <MapBoard board={table.board} />
      </PlayingOn>,
    );

    expect(within(tile('study')).getByRole('img', { name: 'bea, lead investigator' })).toBeTruthy();
    expect(within(tile('study')).getByRole('img', { name: 'alder, their turn' })).toBeTruthy();
  });

  it.each([
    { code: 'guardian_card', investigatorClass: 'guardian' },
    { code: 'seeker_card', investigatorClass: 'seeker' },
    { code: 'card_not_in_the_catalog', investigatorClass: null },
  ] as const)(
    "names the class the catalog gives alder's card $code on alder's pawn: $investigatorClass",
    ({ code, investigatorClass }) => {
      const table = PlayTable.start(
        house.withInvestigator(alder, { locationId: study, code: investigatorCode(code) }),
      );
      const catalogClasses: Record<string, InvestigatorClass> = {
        guardian_card: 'guardian',
        seeker_card: 'seeker',
      };

      render(
        <PlayingOn table={table}>
          <InvestigatorClassContext value={(card) => catalogClasses[card]}>
            <MapBoard board={table.board} />
          </InvestigatorClassContext>
        </PlayingOn>,
      );

      expect(
        within(tile('study'))
          .getByRole('img', { name: /^alder/ })
          .getAttribute('data-class'),
      ).toBe(investigatorClass);
    },
  );

  // The Study's tile spans 0–240 across and 0–150 down. Investigators stand down its left edge,
  // the first centred on (0, 36), an enemy engaged with them beside it on (34, 36); the first enemy
  // engaged with no one stands on its right edge, on (240, 36). The Study's clue count sits on its
  // clue value, centred on (215, 125). The Hallway's tile starts at x 276.
  describe('dragging pieces', () => {
    const firstPawn = { x: 0, y: 36 };
    const clueCount = { x: 215, y: 125 };
    const enemyAlone = { x: 240, y: 36 };
    const enemyEngagedWithAlder = { x: 34, y: 36 };
    const bea = investigatorId('bea');
    const rats = instanceId('rats');

    /**
     * Drags the piece named `name` on the tile of `location`, pressed at screen point `from`, to
     * screen point (`x`, `y`) and lets go there.
     */
    async function drag(location: string, name: string, from: Point, x: number, y: number) {
      const piece = within(tile(location)).getByRole('img', { name });
      fireEvent.pointerDown(piece, { pointerId: 1, clientX: from.x, clientY: from.y });
      fireEvent.pointerMove(piece, { pointerId: 1, clientX: x, clientY: y });
      fireEvent.pointerUp(piece, { pointerId: 1, clientX: x, clientY: y });
      await act(async () => {});
    }

    it('moves the investigator whose turn it is to the location they are dropped on', async () => {
      const table = PlayTable.start(
        house.withInvestigator(alder, { locationId: study }).withTurnOf(alder),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await drag('study', 'alder, lead investigator, their turn', firstPawn, 300, 75);

      expect(table.board.investigator(alder).at).toBe('hallway');
    });

    it('counts the move off as one of their three actions', async () => {
      const table = PlayTable.start(
        house.withInvestigator(alder, { locationId: study }).withTurnOf(alder),
      );
      expect(table.board.investigator(alder).actions).toBe(3);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await drag('study', 'alder, lead investigator, their turn', firstPawn, 300, 75);

      expect(table.board.investigator(alder).actions).toBe(2);
    });

    describe('onto a hallway that costs 1 clue per investigator to enter, as a group', () => {
      /** Alder and bea in the study, 2 clues each, on alder's turn; the hallway unrevealed. */
      const beforeTheGuardedHallway = newGame()
        .withMap(mapId('main'), { name: 'House' })
        .withLocation(study, blankLocation('study'), { revealed: true, at: { column: 0, row: 0 } })
        .withLocation(
          hallway,
          blankLocation('hallway', {
            enterCost: { spend: 'groupClues', amount: perInvestigator(1) },
          }),
          { at: { column: 3, row: 0 } },
        )
        .withConnection(study, hallway)
        .withInvestigator(alder, { locationId: study, tokens: { clue: 2 } })
        .withInvestigator(bea, { locationId: study, tokens: { clue: 2 } })
        .withTurnOf(alder);

      it('asks who pays before alder moves', async () => {
        const table = PlayTable.start(beforeTheGuardedHallway);
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );

        await drag('study', 'alder, lead investigator, their turn', firstPawn, 300, 75);

        expect(screen.getByRole('dialog', { name: 'Who pays the clues?' })).toBeTruthy();
        expect(table.board.investigator(alder).at).toBe('study');
      });

      it('moves alder once the players pay, as his move action', async () => {
        const table = PlayTable.start(beforeTheGuardedHallway);
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );
        await drag('study', 'alder, lead investigator, their turn', firstPawn, 300, 75);

        fireEvent.click(screen.getByRole('button', { name: 'Pay' }));
        await act(async () => {});

        expect(table.board.investigator(alder).at).toBe('hallway');
        expect(table.board.investigator(alder).actions).toBe(2);
      });

      it('tells the screen who paid, so a move made free again pays the same way', async () => {
        const table = PlayTable.start(beforeTheGuardedHallway);
        const onDragMove = vi.fn();
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} onDragMove={onDragMove} />
          </PlayingOn>,
        );
        await drag('study', 'alder, lead investigator, their turn', firstPawn, 300, 75);

        fireEvent.click(screen.getByRole('button', { name: 'Split evenly' }));
        fireEvent.click(screen.getByRole('button', { name: 'Pay' }));
        await act(async () => {});

        expect(onDragMove).toHaveBeenCalledWith({
          investigator: alder,
          to: hallway,
          actions: 1,
          spend: [
            { investigator: alder, clues: 1 },
            { investigator: bea, clues: 1 },
          ],
        });
      });
    });

    it('tells the screen what the drag counted off', async () => {
      const table = PlayTable.start(
        house.withInvestigator(alder, { locationId: study }).withTurnOf(alder),
      );
      const onDragMove = vi.fn();
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} onDragMove={onDragMove} />
        </PlayingOn>,
      );

      await drag('study', 'alder, lead investigator, their turn', firstPawn, 300, 75);

      expect(onDragMove).toHaveBeenCalledWith({ investigator: alder, to: hallway, actions: 1 });
    });

    it.each([
      {
        reason: 'the cellar is not connected to the study',
        to: 'cellar',
        x: 300,
        actionsTakenAway: 0,
        refusal: 'cellar is not connected to study, so the move action can’t go there.',
        card: 'Only a card effect takes alder there anyway: one that moves them to any revealed location (Astral Travel), or one that moves them as part of what it does, such as a successful Explore.',
      },
      {
        reason: 'alder has no action left for the hallway',
        to: 'hallway',
        x: 640,
        actionsTakenAway: 3,
        refusal: 'alder has too few actions left for the move action.',
        card: 'Only a card effect takes alder there anyway: one that moves them without an action (Shortcut), or one that moves them as part of what it does, such as a successful Explore.',
      },
    ])(
      'says why the pawn stays when $reason, and which card moves alder anyway',
      async ({ to, x, actionsTakenAway, refusal, card }) => {
        const cellar = instanceId('cellar');
        // Left to right: the study (x 0–240), the cellar (x 276–516), unconnected, and the hallway
        // (x 552–792), which the study connects to; the drop at `x` lands on `to`.
        const table = PlayTable.start(
          newGame()
            .withMap(mapId('main'), { name: 'House' })
            .withLocation(study, blankLocation('study'), {
              revealed: true,
              at: { column: 0, row: 0 },
            })
            .withLocation(cellar, blankLocation('cellar'), {
              revealed: true,
              at: { column: 3, row: 0 },
            })
            .withLocation(hallway, blankLocation('hallway'), {
              revealed: true,
              at: { column: 6, row: 0 },
            })
            .withConnection(study, hallway)
            .withInvestigator(alder, { locationId: study })
            .withTurnOf(alder),
        );
        if (actionsTakenAway > 0)
          table.play({
            type: 'ManualAdjust',
            adjustment: correctActions(alder, -actionsTakenAway),
          });
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );

        await drag('study', 'alder, lead investigator, their turn', firstPawn, x, 75);

        const dialog = screen.getByRole('alertdialog', { name: `Move alder to ${to} anyway?` });
        expect(within(dialog).getByText(refusal)).toBeTruthy();
        expect(within(dialog).getByText(card)).toBeTruthy();
        expect(
          within(dialog).getByText(
            'The move itself then costs no action and provokes no attack of opportunity. Whatever the card asked for first (playing it, its test) is a step of its own.',
          ),
        ).toBeTruthy();
        expect(table.board.investigator(alder).at).toBe('study');
      },
    );

    describe('onto a cellar that is not connected to the study', () => {
      const cellar = instanceId('cellar');
      /** Alder in the study on his turn; the cellar beside it on the map, with no connection. */
      const beforeTheCellar = newGame()
        .withMap(mapId('main'), { name: 'House' })
        .withLocation(study, blankLocation('study'), { revealed: true, at: { column: 0, row: 0 } })
        .withLocation(cellar, blankLocation('cellar'), {
          revealed: true,
          at: { column: 3, row: 0 },
        })
        .withInvestigator(alder, { locationId: study })
        .withTurnOf(alder);

      it('moves alder as a card does once the players confirm, leaving his three actions', async () => {
        const table = PlayTable.start(beforeTheCellar);
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );
        await drag('study', 'alder, lead investigator, their turn', firstPawn, 300, 75);

        fireEvent.click(screen.getByRole('button', { name: 'Move by a card effect' }));
        await act(async () => {});

        expect(table.board.investigator(alder)).toMatchObject({ at: 'cellar', actions: 3 });
      });
    });

    it.each([
      { where: 'on their own location', x: 120, y: 75 },
      { where: 'between two tiles', x: 258, y: 75 },
    ])('leaves the investigator in place when dropped $where', async ({ x, y }) => {
      const table = PlayTable.start(
        house.withInvestigator(alder, { locationId: study }).withTurnOf(alder),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await drag('study', 'alder, lead investigator, their turn', firstPawn, x, y);

      expect(table.board.investigator(alder).at).toBe('study');
    });

    it('leaves the pawn in place while a step is still queued', async () => {
      const table = PlayTable.start(
        house.withInvestigator(alder, { locationId: study }).withTurnOf(alder),
      );
      render(
        <PlayingOn table={table} busy>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await drag('study', 'alder, lead investigator, their turn', firstPawn, 300, 75);

      expect(table.board.investigator(alder).at).toBe('study');
    });

    it('leaves the pawns of the other investigators in place', async () => {
      const table = PlayTable.start(
        house
          .withInvestigator(bea, { locationId: study })
          .withInvestigator(alder, { locationId: study })
          .withTurnOf(alder),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await drag('study', 'bea, lead investigator', firstPawn, 300, 75);

      expect(table.board.investigator(bea).at).toBe('study');
    });

    // jsdom lays nothing out, so the hit test for an investigator's panel under the pointer finds
    // what a test puts under it, nothing unless it says so.
    describe('a clue', () => {
      let underPointer: Element | null = null;
      beforeEach(() => {
        underPointer = null;
        document.elementFromPoint = () => underPointer;
      });
      afterEach(() => {
        Reflect.deleteProperty(document, 'elementFromPoint');
      });

      it("gives a clue dragged off the study to the investigator whose pawn it is dropped on, whoever's turn it is", async () => {
        const table = PlayTable.start(
          house
            .withInvestigator(bea, { locationId: study })
            .withInvestigator(alder, { locationId: study })
            .withTurnOf(alder),
        );
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );

        // bea came first, so the first pawn is bea's, not that of alder, whose turn it is.
        await drag('study', 'Clues 2', clueCount, firstPawn.x, firstPawn.y);

        expect(table.board.investigator(bea).clues).toBe(1);
        expect(table.board.location(study).clues).toBe(1);
      });

      it("opens the study's details on a tap on its clue count", async () => {
        const table = PlayTable.start(
          house.withInvestigator(alder, { locationId: study }).withTurnOf(alder),
        );
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );

        await drag('study', 'Clues 2', clueCount, clueCount.x, clueCount.y);
        tapOnce(within(tile('study')).getByRole('img', { name: 'Clues 2' }), {
          clientX: clueCount.x,
          clientY: clueCount.y,
        });

        expect(screen.getByRole('dialog', { name: 'study' })).toBeTruthy();
        expect(table.board.location(study).clues).toBe(2);
      });

      it.each([
        { where: 'on another location', x: 300, y: 75 },
        { where: 'on the study, off any pawn', x: 120, y: 75 },
      ])('leaves the clue on the study when dropped $where', async ({ x, y }) => {
        const table = PlayTable.start(
          house.withInvestigator(alder, { locationId: study }).withTurnOf(alder),
        );
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );

        await drag('study', 'Clues 2', clueCount, x, y);

        expect(table.board.location(study).clues).toBe(2);
        expect(table.board.investigator(alder).clues).toBe(0);
      });

      it("gives a clue dropped on bea's panel beside the map to bea", async () => {
        const table = PlayTable.start(
          house
            .withInvestigator(bea, { locationId: study })
            .withInvestigator(alder, { locationId: study })
            .withTurnOf(alder),
        );
        render(
          <>
            <PlayingOn table={table}>
              <MapBoard board={table.board} />
            </PlayingOn>
            <section data-investigator="bea">
              <h3>bea</h3>
            </section>
          </>,
        );
        underPointer = screen.getByRole('heading', { name: 'bea' });

        await drag('study', 'Clues 2', clueCount, 600, 400);

        expect(table.board.investigator(bea).clues).toBe(1);
      });

      it("gives the clue to alder when alder's panel lies over bea's pawn, panned out of sight", async () => {
        const table = PlayTable.start(
          house
            .withInvestigator(bea, { locationId: study })
            .withInvestigator(alder, { locationId: study })
            .withTurnOf(alder),
        );
        render(
          <>
            <PlayingOn table={table}>
              <MapBoard board={table.board} />
            </PlayingOn>
            <section data-investigator="alder">
              <h3>alder</h3>
            </section>
          </>,
        );
        underPointer = screen.getByRole('heading', { name: 'alder' });

        await drag('study', 'Clues 2', clueCount, firstPawn.x, firstPawn.y);

        expect(table.board.investigator(alder).clues).toBe(1);
        expect(table.board.investigator(bea).clues).toBe(0);
      });

      it('shows a clue token over the page while it is dragged, and none once it is dropped', () => {
        const table = PlayTable.start(
          house.withInvestigator(alder, { locationId: study }).withTurnOf(alder),
        );
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );
        const clues = within(tile('study')).getByRole('img', { name: 'Clues 2' });

        fireEvent.pointerDown(clues, { pointerId: 1, clientX: clueCount.x, clientY: clueCount.y });
        fireEvent.pointerMove(clues, { pointerId: 1, clientX: 600, clientY: 400 });
        const dragged = document.body.querySelector<HTMLElement>('[data-token-ghost="clue"]');
        fireEvent.pointerUp(clues, { pointerId: 1, clientX: 600, clientY: 400 });

        expect(dragged?.style.getPropertyValue('--ghost-x')).toBe('600px');
        expect(dragged?.style.getPropertyValue('--ghost-y')).toBe('400px');
        expect(document.body.querySelector('[data-token-ghost]')).toBeNull();
      });
    });

    // The Study's doom sits left of the medallion on its foot, centred on (72, 137). jsdom lays nothing out,
    // so the hit test for the agenda or the token pool under the pointer finds what a test puts
    // under it.
    describe('doom and the token pool', () => {
      const doomToken = { x: 72, y: 137 };
      let underPointer: Element | null = null;
      beforeEach(() => {
        underPointer = null;
        document.elementFromPoint = () => underPointer;
      });
      afterEach(() => {
        Reflect.deleteProperty(document, 'elementFromPoint');
      });

      it('moves a doom dragged off the study to the hallway it is dropped on', async () => {
        const table = PlayTable.start(house.withInvestigator(alder, { locationId: study }));
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );

        await drag('study', 'Doom 1', doomToken, 300, 75);

        expect(table.board.location(study).doom).toBeUndefined();
        expect(table.board.location(hallway).doom).toBe(1);
        expect(table.board.doomInPlay).toBe(1);
      });

      it('moves a doom dropped on the agenda in the header off the study onto the agenda', async () => {
        const agenda = instanceId('agenda');
        const table = PlayTable.start(
          house
            .withAgenda(agenda, blankAgenda('agenda', fixed(3)))
            .withInvestigator(alder, { locationId: study }),
        );
        render(
          <>
            <PlayingOn table={table}>
              <MapBoard board={table.board} />
            </PlayingOn>
            <section data-token-card="agenda">
              <h3>agenda</h3>
            </section>
          </>,
        );
        underPointer = screen.getByRole('heading', { name: 'agenda' });

        await drag('study', 'Doom 1', doomToken, 600, 40);

        expect(table.board.location(study).doom).toBeUndefined();
        expect(table.board.agenda?.doom).toBe(1);
      });

      it.each([
        { token: 'doom', name: 'Doom 1', from: doomToken, clues: 2, doom: 0 },
        { token: 'clue', name: 'Clues 2', from: { x: 215, y: 125 }, clues: 1, doom: 1 },
      ])(
        'gives a $token dropped on the token pool in the header back to it: the study keeps $clues clues and $doom doom',
        async ({ name, from, clues, doom }) => {
          const table = PlayTable.start(house.withInvestigator(alder, { locationId: study }));
          render(
            <>
              <PlayingOn table={table}>
                <MapBoard board={table.board} />
              </PlayingOn>
              <section data-pool>
                <h3>pool</h3>
              </section>
            </>,
          );
          underPointer = screen.getByRole('heading', { name: 'pool' });

          await drag('study', name, from, 600, 40);

          expect(table.board.location(study).clues).toBe(clues);
          expect(table.board.location(study).doom ?? 0).toBe(doom);
        },
      );

      it('leaves the doom on the study when dropped on the study itself', async () => {
        const table = PlayTable.start(house.withInvestigator(alder, { locationId: study }));
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );

        await drag('study', 'Doom 1', doomToken, 120, 75);

        expect(table.board.location(study).doom).toBe(1);
      });

      describe('on a cultist', () => {
        const ghoul = instanceId('ghoul');
        /**
         * The house with a ghoul in the study that carries one doom, as a cultist gains it, beside
         * the study's own doom. Alder
         * waits in the hallway, so the ghoul engages no one.
         */
        const cultistInStudy = house
          .withInvestigator(alder, { locationId: hallway })
          .withCard(ghoul, blankEnemy('ghoul'), atLocation(study), { tokens: { doom: 1 } });
        const ghoulToken = () => within(tile('study')).getByRole('img', { name: 'ghoul, Doom 1' });

        /** Where the ghoul's doom badge is pressed; jsdom lays nothing out, so any point does. */
        const ghoulDoomBadge = { x: 100, y: 160 };

        /** Drags the doom badge off the ghoul in the study and lets go at (`x`, `y`). */
        async function dragGhoulDoom(x: number, y: number) {
          const badge = tile('study').querySelector<SVGElement>('[data-marker="doom"]');
          if (!badge) throw new Error('The ghoul shows no doom badge');
          fireEvent.pointerDown(badge, {
            pointerId: 1,
            clientX: ghoulDoomBadge.x,
            clientY: ghoulDoomBadge.y,
          });
          fireEvent.pointerMove(badge, { pointerId: 1, clientX: x, clientY: y });
          fireEvent.pointerUp(badge, { pointerId: 1, clientX: x, clientY: y });
          await act(async () => {});
        }

        it('shows the doom as a badge on the ghoul that can be dragged off', () => {
          const table = PlayTable.start(cultistInStudy);
          render(
            <PlayingOn table={table}>
              <MapBoard board={table.board} />
            </PlayingOn>,
          );

          const badge = tile('study').querySelector<SVGElement>('[data-marker="doom"]');
          expect(badge?.textContent).toBe('1');
          expect(badge?.dataset['drag']).toBe('doom');
          expect(badge?.querySelector('[data-svg-game-token="doom"]')).not.toBeNull();
        });

        it("opens the ghoul's details, not the study's, on a tap on its doom badge", async () => {
          const table = PlayTable.start(cultistInStudy);
          render(
            <PlayingOn table={table}>
              <MapBoard board={table.board} />
            </PlayingOn>,
          );
          const badge = tile('study').querySelector<SVGElement>('[data-marker="doom"]');
          if (!badge) throw new Error('The ghoul shows no doom badge');

          // The details open once no second tap came, so the wait runs on fake timers.
          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          fireEvent.pointerDown(badge, {
            pointerId: 1,
            clientX: ghoulDoomBadge.x,
            clientY: ghoulDoomBadge.y,
          });
          fireEvent.pointerUp(badge, {
            pointerId: 1,
            clientX: ghoulDoomBadge.x,
            clientY: ghoulDoomBadge.y,
          });
          fireEvent.click(badge, { clientX: ghoulDoomBadge.x, clientY: ghoulDoomBadge.y });
          act(() => vi.advanceTimersByTime(DOUBLE_TAP_MS));
          vi.useRealTimers();
          await act(async () => {});

          expect(screen.getByRole('dialog', { name: 'ghoul' })).toBeTruthy();
          expect(screen.queryByRole('dialog', { name: 'study' })).toBeNull();
        });

        it('moves the doom dragged off the ghoul to the hallway it is dropped on', async () => {
          const table = PlayTable.start(cultistInStudy);
          render(
            <PlayingOn table={table}>
              <MapBoard board={table.board} />
            </PlayingOn>,
          );

          await dragGhoulDoom(300, 75);

          expect(table.board.enemy(ghoul).doom).toBeUndefined();
          expect(table.board.location(hallway).doom).toBe(1);
        });

        it('moves a doom dragged off the study onto the ghoul under the pointer', async () => {
          const table = PlayTable.start(cultistInStudy);
          render(
            <PlayingOn table={table}>
              <MapBoard board={table.board} />
            </PlayingOn>,
          );
          underPointer = ghoulToken();

          await drag('study', 'Doom 1', doomToken, ghoulDoomBadge.x, ghoulDoomBadge.y);

          expect(table.board.location(study).doom).toBeUndefined();
          expect(table.board.enemy(ghoul).doom).toBe(2);
        });

        it("gives the ghoul's doom dropped on the token pool back to it", async () => {
          const table = PlayTable.start(cultistInStudy);
          render(
            <>
              <PlayingOn table={table}>
                <MapBoard board={table.board} />
              </PlayingOn>
              <section data-pool>
                <h3>pool</h3>
              </section>
            </>,
          );
          underPointer = screen.getByRole('heading', { name: 'pool' });

          await dragGhoulDoom(600, 40);

          expect(table.board.enemy(ghoul).doom).toBeUndefined();
          expect(table.board.location(study).doom).toBe(1);
          expect(table.board.doomInPlay).toBe(1);
        });
      });

      describe('other tokens a card placed', () => {
        const ghoul = instanceId('ghoul');
        /** Where the study's resource is pressed; jsdom lays nothing out, so any point does. */
        const resourceToken = { x: 100, y: 141 };

        it('moves a resource dragged off the study to the hallway it is dropped on', async () => {
          const table = PlayTable.start(house.withInvestigator(alder, { locationId: hallway }));
          table.play(placeTokens(study, 'resource', 1));
          render(
            <PlayingOn table={table}>
              <MapBoard board={table.board} />
            </PlayingOn>,
          );

          await drag('study', '1 resource', resourceToken, 300, 75);

          expect(table.board.tokensOn(study).resource).toBeUndefined();
          expect(table.board.tokensOn(hallway).resource).toBe(1);
        });

        it("gives a clue dragged off the ghoul's clue badge back to the token pool", async () => {
          const table = PlayTable.start(
            house
              .withInvestigator(alder, { locationId: hallway })
              .withCard(ghoul, blankEnemy('ghoul'), atLocation(study), { tokens: { clue: 1 } }),
          );
          render(
            <>
              <PlayingOn table={table}>
                <MapBoard board={table.board} />
              </PlayingOn>
              <section data-pool>
                <h3>pool</h3>
              </section>
            </>,
          );
          underPointer = screen.getByRole('heading', { name: 'pool' });
          const badge = tile('study').querySelector<SVGElement>('[data-marker="clue"]');
          if (!badge) throw new Error('The ghoul shows no clue badge');
          expect(badge.dataset['drag']).toBe('clue');

          fireEvent.pointerDown(badge, { pointerId: 1, clientX: 100, clientY: 160 });
          fireEvent.pointerMove(badge, { pointerId: 1, clientX: 600, clientY: 40 });
          fireEvent.pointerUp(badge, { pointerId: 1, clientX: 600, clientY: 40 });
          await act(async () => {});

          expect(table.board.tokensOn(ghoul).clue).toBeUndefined();
        });
      });

      it("heals the ghoul's damage dragged off its damage badge onto the token pool", async () => {
        const ghoul = instanceId('ghoul');
        const table = PlayTable.start(
          house
            .withInvestigator(alder, { locationId: hallway })
            .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), atLocation(study), {
              tokens: { damage: 2 },
            }),
        );
        render(
          <>
            <PlayingOn table={table}>
              <MapBoard board={table.board} />
            </PlayingOn>
            <section data-pool>
              <h3>pool</h3>
            </section>
          </>,
        );
        underPointer = screen.getByRole('heading', { name: 'pool' });
        const badge = tile('study').querySelector<SVGElement>('[data-marker="damage"]');
        if (!badge) throw new Error('The ghoul shows no damage badge');

        fireEvent.pointerDown(badge, { pointerId: 1, clientX: 100, clientY: 160 });
        fireEvent.pointerMove(badge, { pointerId: 1, clientX: 600, clientY: 40 });
        fireEvent.pointerUp(badge, { pointerId: 1, clientX: 600, clientY: 40 });
        await act(async () => {});

        expect(table.board.enemy(ghoul).damage).toBe(1);
      });

      it('shows a doom token over the page while it is dragged', () => {
        const table = PlayTable.start(house.withInvestigator(alder, { locationId: study }));
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );
        const doom = within(tile('study')).getByRole('img', { name: 'Doom 1' });

        fireEvent.pointerDown(doom, { pointerId: 1, clientX: doomToken.x, clientY: doomToken.y });
        fireEvent.pointerMove(doom, { pointerId: 1, clientX: 600, clientY: 40 });

        expect(document.body.querySelector('[data-token-ghost="doom"]')).not.toBeNull();
      });
    });

    it('moves an enemy to the location it is dropped on, connected or not', async () => {
      const table = PlayTable.start(
        house.withCard(rats, blankEnemy('rats', { health: fixed(1) }), atLocation(study)),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await drag('study', 'rats', enemyAlone, 300, 75);

      expect(table.board.enemy(rats)).toEqual({ name: 'rats', at: 'hallway', health: 1 });
    });

    it('disengages an engaged enemy and moves it to the location it is dropped on', async () => {
      const table = PlayTable.start(
        house
          .withInvestigator(alder, { locationId: study })
          .withCard(rats, blankEnemy('rats', { health: fixed(1) }), engagedWith(alder)),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await drag('study', 'rats, engaged with alder', enemyEngagedWithAlder, 300, 75);

      expect(table.board.enemy(rats)).toEqual({ name: 'rats', at: 'hallway', health: 1 });
    });

    it('engages an aloof enemy with the investigator whose turn it is when dropped on their pawn', async () => {
      const aloofRats = blankEnemy('aloof_rats', {
        health: fixed(1),
        keywords: [{ name: 'aloof' }],
      });
      const table = PlayTable.start(
        house
          .withInvestigator(alder, { locationId: study })
          .withCard(rats, aloofRats, atLocation(study))
          .withTurnOf(alder),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await drag('study', 'aloof_rats', enemyAlone, firstPawn.x, firstPawn.y);

      expect(table.board.enemy(rats)).toEqual({
        name: 'aloof_rats',
        at: 'study',
        engagedWith: alder,
        health: 1,
      });
    });

    it.each([
      { where: 'on its own location', x: 120, y: 75 },
      { where: 'between two tiles', x: 258, y: 75 },
    ])('leaves an enemy in place when dropped $where', async ({ x, y }) => {
      const table = PlayTable.start(
        house.withCard(rats, blankEnemy('rats', { health: fixed(1) }), atLocation(study)),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await drag('study', 'rats', enemyAlone, x, y);

      expect(table.board.enemy(rats)).toEqual({ name: 'rats', at: 'study', health: 1 });
    });

    it('leaves an enemy in place while a step is still queued', async () => {
      const table = PlayTable.start(
        house.withCard(rats, blankEnemy('rats', { health: fixed(1) }), atLocation(study)),
      );
      render(
        <PlayingOn table={table} busy>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await drag('study', 'rats', enemyAlone, 300, 75);

      expect(table.board.enemy(rats)).toEqual({ name: 'rats', at: 'study', health: 1 });
    });
  });

  describe('tapping an enemy', () => {
    const rats = instanceId('rats');
    const enemyDetails = () => screen.getByRole('dialog', { name: 'rats' });
    const offered = () =>
      within(enemyDetails())
        .queryAllByRole('button')
        .map((button) => button.getAttribute('aria-label') ?? button.textContent);

    /**
     * Presses the piece named `name` on the tile of `location` and lets go where it went down,
     * `times` times in quick succession, then waits out a second tap (`DOUBLE_TAP_MS`, on fake
     * timers).
     */
    async function tapPiece(location: string, name: string, times = 1) {
      const piece = within(tile(location)).getByRole('img', { name });
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      for (let tap = 0; tap < times; tap++) {
        fireEvent.pointerDown(piece, { pointerId: 1, clientX: 50, clientY: 50 });
        fireEvent.pointerUp(piece, { pointerId: 1, clientX: 50, clientY: 50 });
        fireEvent.click(piece, { clientX: 50, clientY: 50 });
      }
      act(() => vi.advanceTimersByTime(DOUBLE_TAP_MS));
      vi.useRealTimers();
      await act(async () => {});
    }

    /**
     * Alder's turn in the Study, with aloof rats (health 2) there, which stay unengaged until
     * someone engages them.
     */
    const aldersTurnWithRats = () =>
      PlayTable.start(
        house
          .withInvestigator(alder, { locationId: study })
          .withCard(
            rats,
            blankEnemy('rats', { health: fixed(2), keywords: [{ name: 'aloof' }] }),
            atLocation(study),
          )
          .withTurnOf(alder),
      );

    it.each([
      { button: 'Deal 1 damage', damage: 1, doom: 0 },
      { button: 'Add doom', damage: 0, doom: 1 },
    ])(
      'opens the damage and doom bubble of the rats on a double tap, where "$button" leaves $damage damage and $doom doom',
      async ({ button, damage, doom }) => {
        const table = aldersTurnWithRats();
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );

        await tapPiece('study', 'rats', 2);
        fireEvent.click(
          within(screen.getByRole('complementary', { name: 'rats' })).getByRole('button', {
            name: button,
          }),
        );

        expect(screen.queryByRole('dialog')).toBeNull();
        await expect.poll(() => table.board.enemy(rats).damage ?? 0).toBe(damage);
        expect(table.board.enemy(rats).doom ?? 0).toBe(doom);
      },
    );

    it('places a clue on the rats from the tokens to place, which their bubble then counts', async () => {
      const table = aldersTurnWithRats();
      const { rerender } = render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      await tapPiece('study', 'rats', 2);

      fireEvent.click(
        within(screen.getByRole('complementary', { name: 'rats' })).getByRole('button', {
          name: 'Add a clue',
        }),
      );
      await expect.poll(() => table.board.tokensOn(rats)).toEqual({ clue: 1 });
      rerender(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      expect(
        within(screen.getByRole('complementary', { name: 'rats' }))
          .getAllByRole('heading', { level: 3 })
          .map((name) => name.textContent),
      ).toEqual(['Damage', 'Doom', 'Clues']);
      expect(within(tile('study')).getByRole('img', { name: /^rats, 1 clue/ })).toBeTruthy();
    });

    it("opens the enemy's details, not the tile's, with engage for an aloof enemy at the investigator's location", async () => {
      const table = aldersTurnWithRats();
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await tapPiece('study', 'rats');

      expect(screen.getAllByRole('dialog')).toHaveLength(1);
      expect(offered()).toEqual([
        'Read rats',
        'Close',
        'Ways to fight',
        'Ways to evade',
        'Engage · 1 action',
        'Deal 1 damage',
        'Defeat',
        'Mark evaded by alder',
        'Engages alder',
        'Discard rats',
        'Move rats to…',
        'Put a reminder on rats',
        'Exhaust',
        'Attach a card',
      ]);
    });

    it('engages the enemy as an action and keeps its details open', async () => {
      const table = aldersTurnWithRats();
      const { rerender } = render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      await tapPiece('study', 'rats');

      fireEvent.click(screen.getByRole('button', { name: 'Engage · 1 action' }));
      await act(async () => {});
      rerender(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      expect(table.board.enemy(rats)).toMatchObject({ engagedWith: alder });
      expect(table.board.investigator(alder).actions).toBe(2);
      expect(screen.getByText('Engaged with alder')).toBeTruthy();
      expect(offered()).not.toContain('Engage · 1 action');
    });

    it("fights an enemy engaged with another investigator at the investigator's location", async () => {
      const bea = investigatorId('bea');
      const table = PlayTable.start(
        house
          .withInvestigator(alder, { locationId: study })
          .withInvestigator(bea, { locationId: study })
          .withCard(rats, blankEnemy('rats', { health: fixed(2) }), engagedWith(bea))
          .withTurnOf(alder),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      await tapPiece('study', 'rats, engaged with bea');

      fireEvent.click(screen.getByRole('button', { name: 'Fight · 1 action' }));
      await act(async () => {});

      expect(table.board.decisions).toMatchObject([{ prompt: 'decision.fight', about: 'rats' }]);
    });

    it('offers only the card effects for an enemy at another location', async () => {
      const table = PlayTable.start(
        house
          .withInvestigator(alder, { locationId: hallway })
          .withCard(rats, blankEnemy('rats', { health: fixed(2) }), atLocation(study))
          .withTurnOf(alder),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await tapPiece('study', 'rats');

      expect(offered()).toEqual([
        'Read rats',
        'Close',
        'Ways to fight',
        'Ways to evade',
        'Deal 1 damage',
        'Defeat',
        'Ways to swap places',
        'Discard rats',
        'Move rats to…',
        'Put a reminder on rats',
        'Exhaust',
        'Attach a card',
      ]);
    });
  });

  describe('choosing a free place for a location put into play', () => {
    /** The study alone on the main map, at its origin, so it has free places right of and below it. */
    const studyAlone = () =>
      PlayTable.start(
        newGame()
          .withMap(mapId('main'), { name: 'House' })
          .withLocation(study, blankLocation('study'), { at: { column: 0, row: 0 } }),
      );

    it('hands the tapped free place and its map to onPickPlace, and opens no tile', () => {
      const table = studyAlone();
      const picked: unknown[] = [];
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} onPickPlace={(map, place) => picked.push({ map, place })} />
        </PlayingOn>,
      );

      tapOnce(tile('study'));
      fireEvent.click(screen.getByRole('button', { name: 'Free place below study' }));

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(picked).toEqual([{ map: 'main', place: { kind: 'cell', at: { column: 0, row: 3 } } }]);
    });

    it('shows no free places while the players pick nothing', () => {
      const table = studyAlone();
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      expect(screen.queryByRole('button', { name: /^Free place/ })).toBeNull();
    });
  });

  describe('choosing a new place for a location on the map', () => {
    it("shows free places only on the moved location's own map", () => {
      const cellar = instanceId('cellar');
      const table = PlayTable.start(
        newGame()
          .withMap(mapId('main'), { name: 'House' })
          .withMap(mapId('annex'), { name: 'Annex' })
          .withLocation(study, blankLocation('study'), { at: { column: 0, row: 0 } })
          .withLocation(cellar, blankLocation('cellar'), {
            map: mapId('annex'),
            at: { column: 0, row: 0 },
          }),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} onPickPlace={() => {}} moving={cellar} />
        </PlayingOn>,
      );

      expect(screen.queryByRole('button', { name: /^Free place/ })).toBeNull();
      fireEvent.click(screen.getByRole('tab', { name: 'Annex' }));
      expect(screen.getByRole('button', { name: 'Free place below cellar' })).toBeTruthy();
    });

    it.each([
      { case: 'two card steps right', to: { x: 652, y: 50 }, picked: [{ column: 6, row: 0 }] },
      { case: 'nowhere, as a tap', to: { x: 100, y: 50 }, picked: [] },
    ])('moves the study dragged $case', ({ to, picked }) => {
      const table = PlayTable.start(
        newGame()
          .withMap(mapId('main'), { name: 'House' })
          .withLocation(study, blankLocation('study'), { at: { column: 0, row: 0 } }),
      );
      const places: unknown[] = [];
      render(
        <PlayingOn table={table}>
          <MapBoard
            board={table.board}
            onPickPlace={(_map, place) => place.kind === 'cell' && places.push(place.at)}
            moving={study}
          />
        </PlayingOn>,
      );

      fireEvent.pointerDown(tile('study'), { pointerId: 1, clientX: 100, clientY: 50 });
      fireEvent.pointerMove(tile('study'), { pointerId: 1, clientX: to.x, clientY: to.y });
      fireEvent.pointerUp(tile('study'), { pointerId: 1, clientX: to.x, clientY: to.y });

      expect(places).toEqual(picked);
    });

    it('drags the moved study as a whole, not the clues on it', () => {
      const table = PlayTable.start(
        newGame()
          .withMap(mapId('main'), { name: 'House' })
          .withLocation(study, blankLocation('study'), {
            at: { column: 0, row: 0 },
            revealed: true,
            clues: 2,
          })
          .withInvestigator(alder, { locationId: study })
          .withTurnOf(alder),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} onPickPlace={() => {}} moving={study} />
        </PlayingOn>,
      );

      const clues = within(tile('study')).getByRole('img', { name: 'Clues 2' });
      expect(clues.closest('[data-drag]')?.getAttribute('data-drag')).toBe('tile');
    });

    it('offers no free place on empty space beside the moved study', () => {
      const table = PlayTable.start(
        newGame()
          .withMap(mapId('main'), { name: 'Cosmos', emptySpace: [{ column: 3, row: 0 }] })
          .withLocation(study, blankLocation('study'), { at: { column: 0, row: 0 } }),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} onPickPlace={() => {}} moving={study} />
        </PlayingOn>,
      );

      expect(
        screen
          .getAllByRole('button', { name: /^Free place/ })
          .map((place) => place.getAttribute('aria-label')),
      ).toEqual(['Free place below study']);
    });
  });

  describe('empty space in the Cosmos', () => {
    it('draws a facedown card in each cell of empty space beside the study', () => {
      const table = PlayTable.start(
        newGame()
          .withMap(mapId('main'), {
            name: 'Cosmos',
            emptySpace: [
              { column: 3, row: 0 },
              { column: 0, row: 3 },
            ],
          })
          .withLocation(study, blankLocation('study'), { at: { column: 0, row: 0 } }),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      expect(screen.getAllByRole('img', { name: 'Empty space' })).toHaveLength(2);
      expect(tile('study')).toBeTruthy();
    });
  });

  describe('lit cells a decision puts a card in (the Cosmos)', () => {
    /** The study alone at the origin: right of it is free, left of it lies off the map. */
    const studyAlone = () =>
      PlayTable.start(
        newGame()
          .withMap(mapId('main'), { name: 'Cosmos' })
          .withLocation(study, blankLocation('study'), { at: { column: 0, row: 0 } }),
      );

    it('lights the right of the study in brass and its left as priced, and answers the tapped one', () => {
      const table = studyAlone();
      const answered: string[] = [];
      render(
        <PlayingOn table={table}>
          <MapBoard
            board={table.board}
            answerPlaces={{
              places: [
                {
                  option: 'right',
                  label: 'To the right',
                  mapId: mapId('main'),
                  at: { column: 3, row: 0 },
                  priced: false,
                },
                {
                  option: 'left at cost',
                  label: 'To the left, paying the card’s cost',
                  mapId: mapId('main'),
                  at: { column: -3, row: 0 },
                  priced: true,
                },
              ],
              onPick: (option) => answered.push(option),
            }}
          />
        </PlayingOn>,
      );

      const right = screen.getByRole('button', { name: 'To the right' });
      const left = screen.getByRole('button', { name: 'To the left, paying the card’s cost' });
      expect(right.hasAttribute('data-priced')).toBe(false);
      expect(left.hasAttribute('data-priced')).toBe(true);
      fireEvent.click(left);
      expect(answered).toEqual(['left at cost']);
    });
  });

  describe('the lanes of locations in front of each investigator (The Witching Hour)', () => {
    const circle = instanceId('witches_circle');
    const mine = instanceId('abandoned_mine');
    const house = instanceId('hermits_house');
    const bob = investigatorId('bob');

    /**
     * Alder and Bob at the Witches' Circle, in front of no one, on Alder's turn; the mine is put
     * in front of Alder and the house in front of Bob.
     */
    const woods = () => {
      const table = newGame()
        .withMap(mapId('main'), { name: 'Woods' })
        .withLocation(circle, blankLocation('witches_circle'), { revealed: true })
        .withCard(mine, blankLocation('abandoned_mine'), setAside)
        .withCard(house, blankLocation('hermits_house'), setAside)
        .withInvestigator(alder, { locationId: circle })
        .withInvestigator(bob, { locationId: circle })
        .withTurnOf(alder);
      const started = PlayTable.start(table);
      started.play(placeLocationInFrontOf(mine, mapId('main'), alder));
      started.play(placeLocationInFrontOf(house, mapId('main'), bob));
      return started;
    };

    it('draws a lane in front of each investigator something lies in front of', () => {
      const table = woods();
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      expect(tile('In front of alder')).toBeTruthy();
      expect(tile('In front of bob').dataset.blocked).toBeUndefined();
    });

    it('greys the lane alder can’t enter on their turn, and says so', () => {
      const table = woods();
      render(
        <PlayingOn table={table}>
          <MapBoard board={locationWhere(table.board, house, { forbidden: ['moveInto'] })} />
        </PlayingOn>,
      );

      expect(tile('In front of bob').dataset.blocked).toBe('true');
      expect(tile('In front of bob').textContent).toContain('alder can’t enter');
      expect(tile('In front of alder').dataset.blocked).toBeUndefined();
    });

    it('offers the end of each lane while a location is put into play, and hands it on', () => {
      const table = woods();
      const picked: unknown[] = [];
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} onPickPlace={(map, place) => picked.push({ map, place })} />
        </PlayingOn>,
      );

      fireEvent.click(
        within(tile('In front of bob')).getByRole('button', { name: 'In front of bob' }),
      );

      expect(picked).toEqual([{ map: 'main', place: { kind: 'lane', inFrontOf: bob } }]);
    });

    it('keeps the house in the lane of Bob, who resigned, with no free place at its end', () => {
      const table = woods();
      table.play({ type: 'Resign', investigatorId: bob, immediately: true });
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} onPickPlace={() => undefined} />
        </PlayingOn>,
      );

      expect(tile('hermits_house')).toBeTruthy();
      expect(
        within(tile('In front of bob')).queryByRole('button', { name: 'In front of bob' }),
      ).toBeNull();
      expect(
        within(tile('In front of alder')).getByRole('button', { name: 'In front of alder' }),
      ).toBeTruthy();
    });
  });

  describe('the location details', () => {
    const details = (name: string) => screen.getByRole('dialog', { name });
    const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
    /** The details' buttons, leaving out the card beside the page, which every location has. */
    const offered = (name: string) =>
      within(details(name))
        .queryAllByRole('button')
        .filter((button) => button.dataset['part'] !== 'subject')
        .map((button) => button.getAttribute('aria-label') ?? button.textContent);
    /**
     * Alder's turn in the study, with a ghoul engaged with Alder there. The house connects the
     * study with the hallway, and the hallway with the attic one way only.
     */
    const aldersTurn = () =>
      PlayTable.start(
        house
          .withInvestigator(alder, { locationId: study })
          .withCard(instanceId('ghoul'), blankEnemy('ghoul'), engagedWith(alder))
          .withTurnOf(alder),
      );

    it('opens from a tap on the tile and closes again', () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      tapOnce(tile('hallway'));
      expect(details('hallway')).toBeTruthy();

      tap('Close');
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('hands the tapped location to onPick instead of opening its details', () => {
      const table = PlayTable.start(house);
      const picked: string[] = [];
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} onPick={(location) => picked.push(location)} />
        </PlayingOn>,
      );

      tapOnce(tile('hallway'));

      expect(picked).toEqual(['hallway']);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it.each([
      { pickable: undefined, lit: ['study', 'hallway'] },
      { pickable: [hallway], lit: ['hallway'] },
    ])('lights $lit while picking among $pickable', ({ pickable, lit }) => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} onPick={() => {}} pickable={pickable} />
        </PlayingOn>,
      );

      expect(
        ['study', 'hallway'].filter((name) => tile(name).hasAttribute('data-pickable')),
      ).toEqual(lit);
    });

    it('opens nothing when the press moves on, as a pan of the map does', () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      fireEvent.pointerDown(tile('hallway'), { clientX: 200, clientY: 100 });
      fireEvent.click(tile('hallway'), { clientX: 240, clientY: 100 });

      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it.each(['Enter', ' '])('opens from the details button by the %j key', (key) => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      fireEvent.keyDown(
        within(tile('hallway')).getByRole('button', { name: 'Details of hallway' }),
        { key },
      );

      expect(details('hallway')).toBeTruthy();
    });

    it('shows the shroud and the clues', () => {
      const table = aldersTurn();
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      tapOnce(tile('study'));

      const texts = (role: 'term' | 'definition') =>
        within(details('study'))
          .getAllByRole(role)
          .map((value) => value.textContent);
      expect(texts('term')).toEqual(['Shroud', 'Clues']);
      // The blank study prints no clue value; its 2 clues were put on it by hand.
      expect(texts('definition')).toEqual(['2', '2 / 0']);
    });

    it('draws the card and names the cards attached to the study', () => {
      const table = PlayTable.start(
        house.withCard(
          instanceId('obscuring_fog'),
          blankTreachery('obscuring_fog'),
          attachedTo(study),
        ),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      tapOnce(tile('study'));

      expect(within(details('study')).getByRole('img', { name: 'The card of study' })).toBeTruthy();
      const attached = within(details('study')).getByRole('region', { name: 'Attached' });
      expect(
        within(attached)
          .getAllByRole('button')
          .map((button) => button.getAttribute('aria-label')),
      ).toEqual(['Read obscuring_fog', 'Attach a card']);
    });

    it('opens an attached card to read, and Escape there leaves the study open', () => {
      const table = PlayTable.start(
        house.withCard(
          instanceId('obscuring_fog'),
          blankTreachery('obscuring_fog'),
          attachedTo(study),
        ),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      tapOnce(tile('study'));

      fireEvent.click(within(details('study')).getByRole('button', { name: 'Read obscuring_fog' }));
      fireEvent(screen.getByRole('dialog', { name: 'obscuring_fog' }), new Event('cancel'));

      expect(screen.queryByRole('dialog', { name: 'obscuring_fog' })).toBeNull();
      expect(details('study')).toBeTruthy();
    });

    it.each([
      {
        location: 'study',
        buttons: [
          'Close',
          'hallway',
          'Investigate · 1 action',
          'Ways to investigate',
          'Take a clue, no test',
          'Move study to another place on the map',
          'Remove study, moving what is there to…',
          'Put a reminder on study',
          'Attach a card',
        ],
      },
      {
        location: 'hallway',
        buttons: [
          'Close',
          'study · attic',
          'Move here · 1 action',
          'Ways to move here',
          'Reveal',
          'Move hallway to another place on the map',
          'Remove hallway, moving what is there to…',
          'Put a reminder on hallway',
          'Attach a card',
        ],
      },
      {
        location: 'attic',
        buttons: [
          'Close',
          'No location',
          'Ways to move here',
          'Reveal',
          'Move attic to another place on the map',
          'Remove attic, moving what is there to…',
          'Put a reminder on attic',
          'Attach a card',
        ],
      },
    ])('offers alder in the study at the $location: $buttons', ({ location, buttons }) => {
      const table = aldersTurn();
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      tapOnce(tile(location));

      expect(offered(location)).toEqual(buttons);
    });

    /** Opens the menu of `location`'s connections from the line that names them. */
    const changeConnections = (location: string) =>
      fireEvent.click(
        within(within(details(location)).getByRole('region', { name: 'Connected to' })).getByRole(
          'button',
          { expanded: false },
        ),
      );
    /** Ticks or unticks `other` in the open menu of connections. */
    const toggleConnection = (other: string) =>
      fireEvent.click(
        within(screen.getByRole('list', { name: 'Change connections' })).getByRole('button', {
          name: other,
        }),
      );

    it('names where a move from the study goes under who is there', () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      tapOnce(tile('study'));

      expect(
        within(within(details('study')).getByRole('region', { name: 'Connected to' })).getByRole(
          'button',
        ).textContent,
      ).toBe('hallway');
    });

    it('ticks the other locations a move from the study goes to in the menu of its connections', () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      tapOnce(tile('study'));
      changeConnections('study');

      const connections = within(details('study')).getByRole('list', {
        name: 'Change connections',
      });
      expect(
        within(connections)
          .getAllByRole('button')
          .map((button) => [button.textContent, button.getAttribute('aria-pressed')]),
      ).toEqual([
        ['hallway', 'true'],
        ['attic', 'false'],
      ]);
    });

    it('connects the study to the attic, as a card that connects them does', async () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      tapOnce(tile('study'));
      changeConnections('study');
      toggleConnection('attic');

      await expect.poll(() => table.board.connectedTo(study)).toEqual([hallway, attic]);
    });

    it('disconnects the study from the hallway', async () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      tapOnce(tile('study'));
      changeConnections('study');
      toggleConnection('hallway');

      await expect.poll(() => table.board.connectedTo(study)).toEqual([]);
    });

    it('disconnects the hallway from the attic, which leads only one way', async () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      tapOnce(tile('hallway'));
      changeConnections('hallway');
      toggleConnection('attic');

      await expect.poll(() => table.board.connectedTo(hallway)).toEqual([study]);
    });

    it('reveals the unrevealed hallway from its details', async () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      tapOnce(tile('hallway'));
      tap('Reveal');

      await expect.poll(() => table.board.location(hallway).revealed).toBe(true);
    });

    it("offers the hallway's move as an action, and lists it first in its ways, then the free move", () => {
      const table = aldersTurn();
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      tapOnce(tile('hallway'));
      const moves = within(details('hallway')).getByRole('region', { name: 'Actions' });
      const move = within(moves).getByRole('button', { name: 'Move here · 1 action' });
      fireEvent.click(within(moves).getByRole('button', { name: 'Ways to move here' }));
      const ways = within(details('hallway')).getByRole('list', { name: 'Ways to move here' });

      expect(move.dataset['cost']).toBe('action');
      expect(
        within(ways)
          .getAllByRole('button')
          .map((button) => button.textContent),
      ).toEqual(['Move here · 1 action', 'Move here, no action']);
    });

    it('offers alder the attic, which the study does not connect to, only as a move a card allows, after saying why', () => {
      const table = aldersTurn();
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      tapOnce(tile('attic'));
      const moves = within(details('attic')).getByRole('region', { name: 'Actions' });
      fireEvent.click(within(moves).getByRole('button', { name: 'Ways to move here' }));

      fireEvent.click(
        within(details('attic')).getByRole('button', {
          name: 'Move here anyway, as a card effect allows…',
        }),
      );

      const dialog = screen.getByRole('alertdialog', { name: 'Move alder to attic anyway?' });
      expect(
        within(dialog).getByText(
          'attic is not connected to study, so the move action can’t go there.',
        ),
      ).toBeTruthy();
    });

    it("marks the hallway's move with two arrows while a move costs alder two, and its ways name the extra action of the free move", () => {
      const table = aldersTurn();
      const board = boardWhere(table.board, {
        actionCost: (_investigator, _action, cost) => (cost?.free ? 1 : 2),
      });
      render(
        <PlayingOn table={table}>
          <MapBoard board={board} />
        </PlayingOn>,
      );

      tapOnce(tile('hallway'));

      const moves = within(details('hallway')).getByRole('region', { name: 'Actions' });
      const move = within(moves).getByRole('button', { name: 'Move here · 2 actions' });
      fireEvent.click(within(moves).getByRole('button', { name: 'Ways to move here' }));
      const ways = within(details('hallway')).getByRole('list', { name: 'Ways to move here' });

      expect(move.dataset['actions']).toBe('2');
      expect(
        within(ways)
          .getAllByRole('button')
          .map((button) => button.textContent),
      ).toEqual(['Move here · 2 actions', 'Move here without an action · 1 extra action']);
    });

    it('prices the move by its destination, so a card that taxes entering the hallway marks it', () => {
      const table = aldersTurn();
      const board = boardWhere(table.board, {
        actionCost: (_investigator, _action, cost) => (cost?.to === hallway ? 2 : 1),
      });
      render(
        <PlayingOn table={table}>
          <MapBoard board={board} />
        </PlayingOn>,
      );

      tapOnce(tile('hallway'));

      const moves = within(details('hallway')).getByRole('region', { name: 'Actions' });
      expect(within(moves).getByRole('button', { name: 'Move here · 2 actions' })).toBeTruthy();
    });

    describe('alder and bea in the study, entering the unrevealed hallway costs 4 clues as a group', () => {
      const bea = investigatorId('bea');
      const guarded = blankLocation('hallway', {
        enterCost: { spend: 'groupClues', amount: fixed(4) },
      });
      const beforeTheGuardedHallway = (clues: number) =>
        PlayTable.start(
          newGame()
            .withMap(mapId('main'), { name: 'House' })
            .withLocation(study, blankLocation('study'), {
              revealed: true,
              at: { column: 0, row: 0 },
            })
            .withLocation(hallway, guarded, { at: { column: 3, row: 0 } })
            .withConnection(study, hallway)
            .withInvestigator(alder, { locationId: study, tokens: { clue: clues } })
            .withInvestigator(bea, { locationId: study, tokens: { clue: clues } })
            .withTurnOf(alder),
        );

      it('asks who pays the 4 clues as alder moves there, and moves him once they pay', async () => {
        const table = beforeTheGuardedHallway(3);
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );
        tapOnce(tile('hallway'));

        fireEvent.click(screen.getByRole('button', { name: 'Move here · 1 action' }));
        const dialog = screen.getByRole('dialog', { name: 'Who pays the clues?' });
        fireEvent.click(within(dialog).getByRole('button', { name: 'Split evenly' }));
        fireEvent.click(within(dialog).getByRole('button', { name: 'Pay' }));

        await expect.poll(() => table.board.investigator(alder).at).toBe('hallway');
        expect(table.board.investigator(alder)).toMatchObject({ clues: 1, actions: 2 });
        expect(table.board.investigator(bea).clues).toBe(1);
      });

      it('turns the move off while alder and bea hold only 2 clues between them', () => {
        const table = beforeTheGuardedHallway(1);
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );

        tapOnce(tile('hallway'));

        const moves = within(details('hallway')).getByRole('region', { name: 'Actions' });
        expect(
          within(moves).getByRole<HTMLButtonElement>('button', { name: 'Move here · 1 action' })
            .disabled,
        ).toBe(true);
      });
    });

    it.each([
      {
        button: 'Take a clue, no test',
        state: 'alder may not discover clues',
        board: (table: PlayTable) =>
          investigatorWhere(table.board, alder, { forbidden: { clues: ['discover'] } }),
      },
      {
        button: 'Take a clue, no test',
        state: 'no clue may be discovered in the study',
        board: (table: PlayTable) =>
          locationWhere(table.board, study, { forbidden: ['discoverClues'] }),
      },
      {
        button: 'Investigate · 1 action',
        state: 'the study forbids investigating it',
        board: (table: PlayTable) =>
          locationWhere(table.board, study, { forbidden: ['investigate'] }),
      },
      {
        button: 'Investigate · 1 action',
        state: 'alder may not investigate the location he stands in',
        board: (table: PlayTable) =>
          investigatorWhere(table.board, alder, { forbidden: { self: ['investigate'] } }),
      },
    ])('turns "$button" in the study off while $state', ({ button, board }) => {
      const table = aldersTurn();
      render(
        <PlayingOn table={table}>
          <MapBoard board={board(table)} />
        </PlayingOn>,
      );

      tapOnce(tile('study'));

      expect(within(details('study')).getByRole('button', { name: button })).toHaveProperty(
        'disabled',
        true,
      );
    });

    it.each([
      {
        barred: 'the hallway bars moving in',
        board: (table: PlayTable) =>
          locationWhere(table.board, hallway, { forbidden: ['moveInto'] }),
      },
      {
        barred: 'nobody can leave the study',
        board: (table: PlayTable) => locationWhere(table.board, study, { forbidden: ['leave'] }),
      },
    ])('offers no move into the hallway while $barred', ({ board }) => {
      const table = aldersTurn();
      render(
        <PlayingOn table={table}>
          <MapBoard board={board(table)} />
        </PlayingOn>,
      );

      tapOnce(tile('hallway'));

      expect(offered('hallway')).toEqual([
        'Close',
        'study · attic',
        'Reveal',
        'Move hallway to another place on the map',
        'Remove hallway, moving what is there to…',
        'Put a reminder on hallway',
        'Attach a card',
      ]);
    });

    it('lists the hallway, connected to the study, before the attic as places for what stands in a removed study', () => {
      render(
        <PlayingOn table={aldersTurn()}>
          <MapBoard board={aldersTurn().board} />
        </PlayingOn>,
      );
      tapOnce(tile('study'));

      tap('Remove study, moving what is there to…');

      expect(
        within(screen.getByRole('list', { name: 'Remove study, moving what is there to…' }))
          .getAllByRole('button')
          .map((item) => item.textContent),
      ).toEqual(['Move everything to hallway', 'Move everything to attic']);
    });

    it('closes and asks for a free place on the map to move the study to', () => {
      const table = aldersTurn();
      const picks: MapPick[] = [];
      render(
        <PlayingOn table={table} pickOnMap={(pick) => picks.push(pick)}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      tapOnce(tile('study'));

      tap('Move study to another place on the map');

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(picks).toEqual([{ kind: 'moveLocation', location: { id: study, name: 'study' } }]);
    });

    it('removes the study, moving alder to the hallway', async () => {
      const table = aldersTurn();
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      tapOnce(tile('study'));

      tap('Remove study, moving what is there to…');
      tap('Move everything to hallway');

      await act(async () => {});

      expect(table.board.locations.map(({ name }) => name)).toEqual(['hallway', 'attic']);
      expect(table.board.investigator(alder).at).toBe('hallway');
    });

    describe("the parlor's Resign", () => {
      const parlor = instanceId('parlor');
      const aldersTurnInTheParlor = () =>
        PlayTable.start(
          newGame()
            .withLocation(parlor, blankLocation('parlor', { actions: [resignAction()] }), {
              revealed: true,
            })
            .withInvestigator(alder, { locationId: parlor })
            .withTurnOf(alder),
        );

      it('offers it among the card actions, resigns alder and closes', async () => {
        const table = aldersTurnInTheParlor();
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );
        tapOnce(tile('parlor'));
        const cardActions = within(details('parlor')).getByRole('region', { name: 'Card actions' });

        fireEvent.click(within(cardActions).getByRole('button', { name: 'Resign · parlor' }));
        await act(async () => {});

        expect(table.board.investigator(alder).status).toBe('resigned');
        expect(screen.queryByRole('dialog')).toBeNull();
      });
    });

    it('moves alder to the hallway as an action and closes', async () => {
      const table = PlayTable.start(
        house.withInvestigator(alder, { locationId: study }).withTurnOf(alder),
      );
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      tapOnce(tile('hallway'));

      tap('Move here · 1 action');
      await act(async () => {});

      expect(table.board.investigator(alder)).toMatchObject({ at: 'hallway', actions: 2 });
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('gives alder a clue from the study and stays open for the next', async () => {
      const table = aldersTurn();
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      tapOnce(tile('study'));

      tap('Take a clue, no test');
      await act(async () => {});

      expect(table.board.investigator(alder)).toMatchObject({ clues: 1, actions: 3 });
      expect(details('study')).toBeTruthy();
    });

    describe('the keys on a location and in alder’s hands', () => {
      const bea = investigatorId('bea');
      /** Alder's turn at the hallway, which has no clues, with bea there too and `keys` set aside. */
      const aldersTurnWithKeys = (keys: readonly Key[]) =>
        PlayTable.start(
          house
            .withInvestigator(alder, { locationId: hallway })
            .withInvestigator(bea, { locationId: hallway })
            .withSetAsideKeys(keys)
            .withTurnOf(alder),
        );

      it('gives alder the skull key on the hallway, without an action', async () => {
        const table = aldersTurnWithKeys(['skull']);
        table.play(moveKey('skull', { kind: 'card', cardId: hallway }));
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );
        tapOnce(tile('hallway'));

        tap('Take the keys here, no action');
        await act(async () => {});

        expect(table.board.investigator(alder)).toMatchObject({ keys: ['skull'], actions: 3 });
      });

      it('offers the skull key on the study, which still has 2 clues, but turns it off', () => {
        const table = PlayTable.start(
          house
            .withInvestigator(alder, { locationId: study })
            .withSetAsideKeys(['skull'])
            .withTurnOf(alder),
        );
        table.play(moveKey('skull', { kind: 'card', cardId: study }));
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );
        tapOnce(tile('study'));

        expect(
          screen.getByRole('button', { name: 'Take the keys here, no action' }),
        ).toHaveProperty('disabled', true);
      });

      it('offers alder no way to take the black key on the cleared temple, whose keys only its own ability claims', () => {
        const temple = instanceId('temple');
        const table = PlayTable.start(
          newGame()
            .withMap(mapId('main'), { name: 'Reef' })
            .withLocation(
              temple,
              { ...blankLocation('temple'), keysOnlyByItsAbilities: true },
              { revealed: true, clues: 0, at: { column: 0, row: 0 } },
            )
            .withInvestigator(alder, { locationId: temple })
            .withSetAsideKeys(['black'])
            .withTurnOf(alder),
        );
        table.play(moveKey('black', { kind: 'card', cardId: temple }));
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );
        tapOnce(tile('temple'));

        expect(screen.queryByRole('button', { name: 'Take the keys here, no action' })).toBeNull();
      });

      it('lets alder give the skull key to bea for an action', async () => {
        const table = aldersTurnWithKeys(['skull']);
        table.play(moveKey('skull', { kind: 'investigator', investigatorId: alder }));
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );
        tapOnce(tile('hallway'));

        tap('Give your keys to bea · 1 action');
        await act(async () => {});

        expect(table.board.investigator(bea).keys).toEqual(['skull']);
        expect(table.board.investigator(alder).actions).toBe(2);
      });

      it('lets alder give bea the skull and tablet keys of the three he holds, for one action', async () => {
        const table = aldersTurnWithKeys(['skull', 'cultist', 'tablet']);
        for (const key of ['skull', 'cultist', 'tablet'] as const)
          table.play(moveKey(key, { kind: 'investigator', investigatorId: alder }));
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );
        tapOnce(tile('hallway'));

        tap('Ways to give keys');
        tap('Give the Skull key and Tablet key to bea · 1 action');
        await act(async () => {});

        expect(table.board.investigator(bea).keys).toEqual(['skull', 'tablet']);
        expect(table.board.investigator(alder)).toMatchObject({ keys: ['cultist'], actions: 2 });
      });

      it('offers bea no giving of her skull key on alder’s turn', () => {
        const table = aldersTurnWithKeys(['skull']);
        table.play(moveKey('skull', { kind: 'investigator', investigatorId: bea }));
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );
        tapOnce(tile('hallway'));

        expect(screen.queryByRole('button', { name: /^Give/ })).toBeNull();
      });
    });
  });

  describe('the − / + bubble a double tap on a tile opens', () => {
    const doubleTap = (element: Element) => {
      fireEvent.click(element);
      fireEvent.click(element);
    };
    const bubble = (name: string) => screen.getByRole('complementary', { name });

    it.each([
      { button: 'Add a clue', clues: 3, doom: 1 },
      { button: 'Remove a clue', clues: 1, doom: 1 },
      { button: 'Add doom', clues: 2, doom: 2 },
      { button: 'Remove doom', clues: 2, doom: 0 },
    ])(
      'on the study with 2 clues and 1 doom, "$button" leaves $clues clues and $doom doom',
      async ({ button, clues, doom }) => {
        const table = PlayTable.start(house);
        render(
          <PlayingOn table={table}>
            <MapBoard board={table.board} />
          </PlayingOn>,
        );

        doubleTap(tile('study'));
        fireEvent.click(within(bubble('study')).getByRole('button', { name: button }));

        await expect.poll(() => table.board.location(study).clues).toBe(clues);
        expect(table.board.location(study).doom ?? 0).toBe(doom);
      },
    );

    it('names the counts it steps, clues and doom, and opens no details', () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      doubleTap(tile('study'));
      act(() => vi.advanceTimersByTime(DOUBLE_TAP_MS));
      vi.useRealTimers();

      expect(
        within(bubble('study'))
          .getAllByRole('heading', { level: 3 })
          .map((name) => name.textContent),
      ).toEqual(['Clues', 'Doom']);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('counts only doom on the unrevealed hallway, which holds no clues yet, then the tokens to place', () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      doubleTap(tile('hallway'));

      expect(
        within(bubble('hallway'))
          .getAllByRole('button')
          .map((button) => button.getAttribute('aria-label')),
      ).toEqual([
        'Remove doom',
        'Add doom',
        'Add a clue',
        'Add damage',
        'Add horror',
        'Add a resource',
      ]);
    });

    it('places horror on the study, as card text places it, and counts it from then on', async () => {
      const table = PlayTable.start(house);
      const { rerender } = render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      doubleTap(tile('study'));

      fireEvent.click(within(bubble('study')).getByRole('button', { name: 'Add horror' }));
      await expect.poll(() => table.board.tokensOn(study).horror).toBe(1);
      rerender(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      expect(within(bubble('study')).getByRole('region', { name: 'Horror' }).textContent).toContain(
        '1',
      );
      expect(
        within(within(bubble('study')).getByRole('group', { name: 'Tokens to place' }))
          .getAllByRole('button')
          .map((button) => button.getAttribute('aria-label')),
      ).not.toContain('Add horror');
      expect(within(tile('study')).getByRole('img', { name: '1 horror' })).toBeTruthy();
    });

    it('offers a breach to place on the hallway when the scenario uses breaches, and counts it on the tile', async () => {
      const table = PlayTable.start(house.withScenarioTokens(['breach']));
      const { rerender } = render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      doubleTap(tile('hallway'));

      fireEvent.click(within(bubble('hallway')).getByRole('button', { name: 'Add a breach' }));
      await expect.poll(() => table.board.tokensOn(hallway).breach).toBe(1);
      rerender(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      expect(within(tile('hallway')).getByRole('img', { name: '1 breach' })).toBeTruthy();
    });

    it('turns off removing doom at the hallway, which has none', () => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      doubleTap(tile('hallway'));

      const off = within(bubble('hallway'))
        .getAllByRole('button')
        .filter((button) => button.hasAttribute('disabled'))
        .map((button) => button.getAttribute('aria-label'));
      expect(off).toEqual(['Remove doom']);
    });

    it.each([
      { why: 'a step is queued', busy: true, onPick: undefined },
      { why: 'the players pick a location', busy: false, onPick: () => {} },
    ])('stays shut while $why', ({ busy, onPick }) => {
      const table = PlayTable.start(house);
      render(
        <PlayingOn table={table} busy={busy}>
          <MapBoard board={table.board} onPick={onPick} />
        </PlayingOn>,
      );

      doubleTap(tile('study'));

      expect(screen.queryByRole('complementary')).toBeNull();
    });
  });

  describe('story assets lying at a location', () => {
    const maria = instanceId('maria');
    /** Alder's turn in the study, where Maria DeSilva, a story asset with a Parley, lies. */
    const mariaInStudy = () =>
      PlayTable.start(
        house
          .withInvestigator(alder, { locationId: study })
          .withCard(
            maria,
            blankAsset('Maria DeSilva', { actions: [parleyAction({ effects: [] })] }),
            atLocation(study),
          )
          .withTurnOf(alder),
      );

    /** Taps Maria's token `times` times in quick succession, then waits out a second tap. */
    async function tapMaria(times: number) {
      const token = within(tile('study')).getByRole('button', { name: /^Maria DeSilva/ });
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      for (let tap = 0; tap < times; tap++) fireEvent.click(token);
      act(() => vi.advanceTimersByTime(DOUBLE_TAP_MS));
      vi.useRealTimers();
      await act(async () => {});
    }

    it('opens Maria DeSilva’s card, which offers her Parley on alder’s turn, on a tap of her token', async () => {
      const table = mariaInStudy();
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      await tapMaria(1);

      const zoom = screen.getByRole('dialog', { hidden: true, name: 'Maria DeSilva' });
      expect(
        within(zoom).getByRole('button', { hidden: true, name: 'Parley · Maria DeSilva' }),
      ).toBeDefined();
    });

    it('places a clue on Maria DeSilva from the bubble a double tap opens, which her token then counts', async () => {
      const table = mariaInStudy();
      const { rerender } = render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );
      await tapMaria(2);

      fireEvent.click(
        within(screen.getByRole('complementary', { name: 'Maria DeSilva' })).getByRole('button', {
          name: 'Add a clue',
        }),
      );
      await expect.poll(() => table.board.tokensOn(maria)).toEqual({ clue: 1 });
      rerender(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      expect(
        within(tile('study')).getByRole('button', { name: 'Maria DeSilva, 1 clue' }),
      ).toBeTruthy();
    });
  });

  describe('vehicles', () => {
    const boat = instanceId('boat');
    const bea = investigatorId('bea');
    /** The house with a boat in the study, and Alder and Bea there. */
    const boatInStudy = house
      .withInvestigator(alder, { locationId: study })
      .withInvestigator(bea, { locationId: study })
      .withCard(boat, blankAsset('boat', { vehicle: {} }), atLocation(study));

    it('names the boat in the study with Alder in it', () => {
      const table = PlayTable.start(boatInStudy);
      table.enterVehicle(alder, boat);

      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      expect(
        within(tile('study')).getByRole('button', { name: 'boat with alder in it' }),
      ).toBeTruthy();
    });

    it('lets Alder get out of the boat and Bea get in from its details, by its fast ability', async () => {
      const table = PlayTable.start(boatInStudy);
      table.play({ type: 'EnterVehicle', investigatorId: alder, vehicleId: boat });
      render(
        <PlayingOn table={table}>
          <MapBoard board={table.board} />
        </PlayingOn>,
      );

      fireEvent.click(within(tile('study')).getByRole('button', { name: 'boat with alder in it' }));
      fireEvent.click(screen.getByRole('button', { name: 'alder gets out of boat' }));
      await act(async () => {});
      fireEvent.click(screen.getByRole('button', { name: 'bea gets into boat' }));
      await act(async () => {});

      expect(table.board.vehiclesAt(study).map(({ passengers }) => passengers)).toEqual([[bea]]);
    });
  });
});
