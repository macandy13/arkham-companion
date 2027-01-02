// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { instanceId, investigatorId, mapId, type MapId } from '@arkham/engine';
import { anchorOf } from './pinned_places';

describe('anchorOf', () => {
  /**
   * Laid out nowhere by jsdom, each element gets the box named by its `data-box`, in a window of
   * 1024 × 768 (jsdom's).
   */
  const boxes: Record<string, DOMRect> = {
    onScreen: new DOMRect(100, 100, 50, 50),
    secondOnScreen: new DOMRect(300, 100, 50, 50),
    hidden: new DOMRect(0, 0, 0, 0),
    belowWindow: new DOMRect(100, 5000, 50, 50),
    map: new DOMRect(0, 0, 400, 300),
    rightOfMap: new DOMRect(500, 100, 50, 50),
    tileWithItsArt: new DOMRect(100, 100, 200, 250),
    tile: new DOMRect(100, 100, 200, 120),
  };
  const table = (markup: string) => {
    const root = document.createElement('div');
    root.innerHTML = markup;
    document.body.append(root);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const name = this instanceof HTMLElement ? this.dataset.box : undefined;
      return (name && boxes[name]) || new DOMRect(0, 0, 0, 0);
    });
    return root;
  };
  /** A table with every card on no map, where no tab can be the anchor. */
  const onNoMap = (): MapId | undefined => undefined;
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('rings an enemy on the table, skipping its hook in a closed details page', () => {
    const root = table(`
      <p data-enemy="ghoul" data-box="hidden" id="in_details"></p>
      <p data-enemy="ghoul" data-box="onScreen" id="on_table"></p>`);

    const anchor = anchorOf({ kind: 'card', cardId: instanceId('ghoul') }, root, onNoMap);

    expect(anchor?.key).toBe(root.querySelector('#on_table'));
    expect(anchor?.mark).toEqual({ kind: 'ring' });
  });

  it.each([
    [
      'Roland Banks, by his panel',
      { kind: 'investigator', investigatorId: investigatorId('roland') },
      'data-investigator="roland"',
    ],
    ['the chaos bag, by its button', { kind: 'chaosBag' }, 'data-part="chaos-bag-button"'],
    [
      'the victory display, by its pile',
      { kind: 'zone', zone: { kind: 'victoryDisplay' } },
      'data-pile="victoryDisplay"',
    ],
    [
      'the pursuit area, beside the agenda without a pile of its own',
      { kind: 'zone', zone: { kind: 'pursuit' } },
      'data-slot="agenda"',
    ],
    [
      'a card out of the game, on the scenario card',
      { kind: 'zone', zone: { kind: 'outOfGame' } },
      'data-slot="scenario"',
    ],
  ] as const)('rings %s', (_, place, hook) => {
    const root = table(`<p ${hook} data-box="onScreen" id="place"></p>`);

    expect(anchorOf(place, root, onNoMap)?.key).toBe(root.querySelector('#place'));
  });

  it('falls back to the scenario card while the discard pile shows below the window', () => {
    const root = table(`
      <p data-pile="discard" data-box="belowWindow"></p>
      <p data-slot="scenario" data-box="onScreen" id="scenario_card"></p>`);

    const anchor = anchorOf({ kind: 'zone', zone: { kind: 'encounterDiscard' } }, root, onNoMap);

    expect(anchor?.key).toBe(root.querySelector('#scenario_card'));
  });

  it('rings the Hallway’s tile, not its art reaching past the tile below it', () => {
    const root = table(`
      <div data-location="hallway" data-box="tileWithItsArt"><rect data-box="tile"></rect></div>`);

    const anchor = anchorOf({ kind: 'card', cardId: instanceId('hallway') }, root, onNoMap);

    expect(anchor?.box()).toEqual(new DOMRect(100, 100, 200, 120));
  });

  it('points from the map’s right edge at the Cellar the map has panned out of view', () => {
    const root = table(`
      <section id="map" data-box="map">
        <p data-location="cellar" data-box="rightOfMap"></p>
      </section>`);

    const anchor = anchorOf({ kind: 'card', cardId: instanceId('cellar') }, root, onNoMap);

    expect(anchor?.mark).toEqual({ kind: 'edge', side: 'right' });
    expect(anchor?.box()).toEqual(new DOMRect(400, 125, 0, 0));
  });

  it('rings the Upstairs tab for the Attic, which lies on the map not shown', () => {
    const root = table(`<button data-map-tab="upstairs" data-box="onScreen" id="tab"></button>`);
    const upstairs = mapId('upstairs');

    const anchor = anchorOf({ kind: 'card', cardId: instanceId('attic') }, root, () => upstairs);

    expect(anchor?.key).toBe(root.querySelector('#tab'));
  });

  it('rings the tab of a map that changed as a whole', () => {
    const root = table(`<button data-map-tab="upstairs" data-box="onScreen" id="tab"></button>`);

    const anchor = anchorOf({ kind: 'map', mapId: mapId('upstairs') }, root, onNoMap);

    expect(anchor?.key).toBe(root.querySelector('#tab'));
  });

  it('pins a barrier to the middle of the line between the Hall and the Cellar, unmarked', () => {
    const root = table(`
      <p data-location="hall" data-box="onScreen"></p>
      <p data-location="cellar" data-box="secondOnScreen"></p>`);

    const anchor = anchorOf(
      { kind: 'between', ids: [instanceId('hall'), instanceId('cellar')] },
      root,
      onNoMap,
    );

    expect(anchor?.mark).toEqual({ kind: 'none' });
    expect(anchor?.box()).toEqual(new DOMRect(225, 125, 0, 0));
  });

  it('finds no place for a card on no map that shows nowhere', () => {
    const root = table(`<p data-enemy="ghoul" data-box="hidden"></p>`);

    expect(anchorOf({ kind: 'card', cardId: instanceId('ghoul') }, root, onNoMap)).toBeUndefined();
  });
});
