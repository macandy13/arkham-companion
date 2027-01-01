// @vitest-environment jsdom
import { cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { glides, piecePlaces, useGlides, type PiecePlace } from './glides';
import { MapBoard } from './MapBoard';
import { piecesOnTile, tileCells, tileOrigin, type Point } from './mapLayout';

/** `offset` from the tile's top left corner, in the drawing's coordinates. */
const at = (origin: Point, offset: Point): Point => ({
  x: origin.x + offset.x,
  y: origin.y + offset.y,
});

const study = instanceId('study');
const hallway = instanceId('hallway');
const alder = investigatorId('alder');
const ghoul = instanceId('ghoul');

describe('glides', () => {
  const alderIn = (location: typeof study, x: number, y: number): PiecePlace => ({
    piece: { investigator: alder },
    location,
    centre: { x, y },
  });
  const ghoulIn = (location: typeof study, x: number, y: number): PiecePlace => ({
    piece: { enemy: ghoul },
    location,
    centre: { x, y },
  });

  it.each([
    {
      what: 'a pawn gone to the Hallway glides from its place in the Study',
      before: [alderIn(study, 10, 90)],
      after: [alderIn(hallway, 110, 90)],
      offsets: [{ x: -100, y: 0 }],
    },
    {
      what: 'an enemy gone to the Study glides from its place in the Hallway',
      before: [ghoulIn(hallway, 110, 90)],
      after: [ghoulIn(study, 30, 90)],
      offsets: [{ x: 80, y: 0 }],
    },
    {
      what: 'a pawn that only shifts on its own tile stays',
      before: [alderIn(study, 10, 90)],
      after: [alderIn(study, 30, 90)],
      offsets: [],
    },
    {
      what: 'an enemy new on the map stays',
      before: [],
      after: [ghoulIn(study, 30, 90)],
      offsets: [],
    },
  ])('$what', ({ before, after, offsets }) => {
    expect(glides(before, after).map(({ offset }) => offset)).toEqual(offsets);
  });

  it.each([
    {
      what: 'from where they dropped it on the Hallway',
      dropped: { piece: { investigator: alder }, at: { x: 100, y: 60 }, to: hallway },
      offset: { x: -10, y: -30 },
    },
    {
      what: 'from the Study when they had dropped it on another tile, a move the game refused',
      dropped: { piece: { investigator: alder }, at: { x: 100, y: 260 }, to: instanceId('cellar') },
      offset: { x: -100, y: 0 },
    },
  ])('lets a pawn the players dropped glide $what', ({ dropped, offset }) => {
    expect(glides([alderIn(study, 10, 90)], [alderIn(hallway, 110, 90)], dropped)).toEqual([
      { piece: { investigator: alder }, offset },
    ]);
  });
});

describe('piecePlaces', () => {
  it('places Alder and the Ghoul engaged with no one on the Study tile, in the drawing', () => {
    const board = PlayTable.start(
      newGame()
        .withMap(mapId('main'), { name: 'House' })
        .withLocation(study, blankLocation('study'), { revealed: true, at: { column: 0, row: 0 } })
        .withLocation(hallway, blankLocation('hallway'), { at: { column: 3, row: 0 } })
        .withInvestigator(alder, { name: 'Alder', locationId: study })
        .withCard(ghoul, blankEnemy('Ghoul'), atLocation(study)),
    ).board;
    const [map] = board.maps;

    const places = piecePlaces(map!, tileCells(map!, { direction: 'rows' }), board, 'middle');

    const onStudy = piecesOnTile(board.investigatorsAt(study), map!.enemies[study] ?? []);
    const origin = tileOrigin({ column: 0, row: 0 });
    expect(places).toEqual([
      { piece: { investigator: alder }, location: study, centre: at(origin, onStudy[0]!.centre) },
      { piece: { enemy: ghoul }, location: study, centre: at(origin, onStudy[1]!.centre) },
    ]);
  });
});

describe('useGlides in the map', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(Element.prototype, 'animate');
  });

  /** Alder in the `at` location of a house of the Study left of the Hallway. */
  const alderAt = (at: typeof study) =>
    PlayTable.start(
      newGame()
        .withMap(mapId('main'), { name: 'House' })
        .withLocation(study, blankLocation('study'), { revealed: true, at: { column: 0, row: 0 } })
        .withLocation(hallway, blankLocation('hallway'), {
          revealed: true,
          at: { column: 3, row: 0 },
        })
        .withConnection(study, hallway)
        .withInvestigator(alder, { name: 'Alder', locationId: at }),
    );
  const mapOf = (table: ReturnType<typeof alderAt>) => (
    <PlayingOn table={table}>
      <MapBoard board={table.board} />
    </PlayingOn>
  );
  // Every query answers `reduce`, the phone's too (`usePhone`), which only listens for changes.
  const motion = (reduce: boolean) =>
    vi.stubGlobal(
      'matchMedia',
      () =>
        ({
          matches: reduce,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );

  it('lets Alder glide from the Study when the board shows them in the Hallway', () => {
    motion(false);
    const animate = vi.fn();
    Object.assign(Element.prototype, { animate });
    const { rerender } = render(mapOf(alderAt(study)));

    rerender(mapOf(alderAt(hallway)));

    expect(animate).toHaveBeenCalledTimes(1);
    const [element] = animate.mock.contexts as Element[];
    expect(element?.getAttribute('data-pawn')).toBe(alder);
  });

  it('starts a glide from where zooming in put the pawn since the last board', () => {
    motion(false);
    const animate = vi.fn();
    Object.assign(Element.prototype, { animate });
    const alderIn = (location: typeof study, x: number, y: number): PiecePlace => ({
      piece: { investigator: alder },
      location,
      centre: { x, y },
    });
    const before = alderAt(study).board;
    const after = alderAt(hallway).board;
    const drawing = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    drawing.innerHTML = `<g data-pawn="${alder}" />`;
    const { rerender } = renderHook(
      ({ board, places }) => useGlides({ current: drawing }, board, places),
      { initialProps: { board: before, places: [alderIn(study, 8, 94)] } },
    );

    rerender({ board: before, places: [alderIn(study, 8, 126)] });
    rerender({ board: after, places: [alderIn(hallway, 284, 48)] });

    expect(animate.mock.calls[0]?.[0]).toEqual([
      { translate: '-276px 78px' },
      { translate: '0px 0px' },
    ]);
  });

  it('reads no style from the stylesheet when the board changed but no piece moved', () => {
    motion(false);
    const styles = vi.spyOn(window, 'getComputedStyle');
    const { rerender } = render(mapOf(alderAt(study)));
    styles.mockClear();

    rerender(mapOf(alderAt(study)));

    expect(styles).not.toHaveBeenCalled();
  });

  it('moves Alder to the Hallway without a glide where the browser has no animations', () => {
    motion(false);
    Reflect.deleteProperty(Element.prototype, 'animate');
    const { rerender } = render(mapOf(alderAt(study)));

    rerender(mapOf(alderAt(hallway)));

    expect(document.querySelector(`[data-pawn="${alder}"]`)).not.toBeNull();
  });

  it('moves nothing when the players prefer reduced motion', () => {
    motion(true);
    const animate = vi.fn();
    Object.assign(Element.prototype, { animate });
    const { rerender } = render(mapOf(alderAt(study)));

    rerender(mapOf(alderAt(hallway)));

    expect(animate).not.toHaveBeenCalled();
  });
});
