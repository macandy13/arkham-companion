// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { instanceId, investigatorId, type NoticePlace } from '@arkham/engine';
import { pinTarget, placeSelectors } from './pinned_places';

describe('placeSelectors', () => {
  it.each<[string, NoticePlace, readonly string[]]>([
    [
      'a card, by its token, enemy or location hook',
      { kind: 'card', cardId: instanceId('ghoul') },
      ['[data-token-card="ghoul"], [data-enemy="ghoul"], [data-location="ghoul"]'],
    ],
    [
      'an investigator, by the panel or portrait',
      { kind: 'investigator', investigatorId: investigatorId('roland') },
      ['[data-investigator="roland"]'],
    ],
    ['the chaos bag, by its button', { kind: 'chaosBag' }, ['[data-part="chaos-bag-button"]']],
    ['the scenario, by its card', { kind: 'scenario' }, ['[data-slot="scenario"]']],
    [
      'the encounter discard pile, else the scenario card',
      { kind: 'zone', zone: { kind: 'encounterDiscard' } },
      ['[data-pile="discard"]', '[data-slot="scenario"]'],
    ],
    [
      'the victory display, else the scenario card',
      { kind: 'zone', zone: { kind: 'victoryDisplay' } },
      ['[data-pile="victoryDisplay"]', '[data-slot="scenario"]'],
    ],
    [
      'the pursuit pile, else beside the agenda',
      { kind: 'zone', zone: { kind: 'pursuit' } },
      ['[data-pile="pursuit"]', '[data-slot="agenda"]'],
    ],
    [
      'out of the game, on the scenario card',
      { kind: 'zone', zone: { kind: 'outOfGame' } },
      ['[data-slot="scenario"]'],
    ],
    [
      'nothing for the way between two locations',
      { kind: 'between', ids: [instanceId('hall'), instanceId('cellar')] },
      [],
    ],
  ])('points at %s', (_, place, selectors) => {
    expect(placeSelectors(place)).toEqual(selectors);
  });
});

describe('pinTarget', () => {
  /** Laid out nowhere by jsdom, each element gets the box named for it by its `data-box`. */
  const boxes: Record<string, DOMRect> = {
    onScreen: new DOMRect(100, 100, 50, 50),
    hidden: new DOMRect(0, 0, 0, 0),
    belowWindow: new DOMRect(100, 5000, 50, 50),
    map: new DOMRect(0, 0, 400, 300),
    outsideMap: new DOMRect(500, 100, 50, 50),
  };
  const table = (markup: string) => {
    const root = document.createElement('div');
    root.innerHTML = markup;
    document.body.append(root);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return boxes[(this as HTMLElement).dataset.box ?? 'hidden'] ?? boxes.hidden!;
    });
    return root;
  };
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('skips a hook that shows nowhere, as in a closed details page, for the one on the table', () => {
    const root = table(`
      <p data-enemy="ghoul" data-box="hidden" id="in_details"></p>
      <p data-enemy="ghoul" data-box="onScreen" id="on_table"></p>`);

    expect(pinTarget(['[data-enemy="ghoul"]'], root)?.id).toBe('on_table');
  });

  it('falls back to the next selector while the first shows below the window', () => {
    const root = table(`
      <p data-pile="discard" data-box="belowWindow"></p>
      <p data-slot="scenario" data-box="onScreen" id="scenario_card"></p>`);

    expect(pinTarget(['[data-pile="discard"]', '[data-slot="scenario"]'], root)?.id).toBe(
      'scenario_card',
    );
  });

  it('finds nothing for a location the map has panned out of its frame', () => {
    const root = table(`
      <section id="map" data-box="map">
        <p data-location="cellar" data-box="outsideMap"></p>
      </section>`);

    expect(pinTarget(['[data-location="cellar"]'], root)).toBeUndefined();
  });
});
