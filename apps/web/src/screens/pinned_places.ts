import { assertNever } from '@arkham/util';
import type { InstanceId, MapId, NoticePlace, Zone } from '@arkham/engine';

/** The side of the map's frame a place panned out of view lies beyond. */
type FrameSide = 'left' | 'right' | 'top' | 'bottom';

/**
 * Where on the screen a note is pinned (MT.2): the element that shows the place, lit by a ring;
 * the map's edge where the place lies beyond it, marked by an arrow pointing that way (`side`);
 * or a spot with no mark of its own, the middle of the line between two locations.
 */
export interface Anchor {
  /** What the note is pinned to, so the lines at one place share a note. */
  readonly key: Element | string;
  /** The place's box on the screen now, measured again as the screen scrolls or resizes. */
  readonly box: () => DOMRect;
  readonly mark:
    | { readonly kind: 'ring' }
    | { readonly kind: 'edge'; readonly side: FrameSide }
    | { readonly kind: 'none' };
}

/**
 * The anchor of a change at `place` (MT.2), or `undefined` where the screen shows it nowhere, and
 * the step is told on its page. A place in sight is pinned to itself; a location or enemy the map
 * has panned out of its frame to the frame's edge, an arrow pointing to it; one on another map (as
 * `mapOf` says, the screen drawing only the map shown) to that map's tab, as is a change to a map
 * as a whole; the line between two locations to its middle, both ends in sight.
 */
export function anchorOf(
  place: NoticePlace,
  root: ParentNode,
  mapOf: (card: InstanceId) => MapId | undefined,
): Anchor | undefined {
  switch (place.kind) {
    case 'between':
      return betweenAnchor(place.ids, root);
    case 'map':
      return tabAnchor(place.mapId, root);
    default: {
      const selectors = placeSelectors(place);
      const found = pinTarget(selectors, root);
      if (found) return ringAnchor(found);
      if (place.kind !== 'card') return undefined;
      const beyond = beyondFrame(selectors, root);
      if (beyond) return beyond;
      const map = mapOf(place.cardId);
      return map === undefined ? undefined : tabAnchor(map, root);
    }
  }
}

function ringAnchor(element: Element): Anchor {
  const shown = tileOf(element);
  return { key: element, box: () => shown.getBoundingClientRect(), mark: { kind: 'ring' } };
}

/**
 * What a ring goes around: a location's tile itself, its first rectangle, as the tile's group also
 * holds its art, which reaches past the tile where the tile clips it, and would stretch the ring
 * over the tile below; any other place itself.
 */
function tileOf(element: Element): Element {
  return (element.matches('[data-location]') && element.querySelector(':scope > rect')) || element;
}

function tabAnchor(map: MapId, root: ParentNode): Anchor | undefined {
  const tab = pinTarget([`[data-map-tab="${CSS.escape(map)}"]`], root);
  return tab && ringAnchor(tab);
}

function betweenAnchor(
  ids: readonly [InstanceId, InstanceId],
  root: ParentNode,
): Anchor | undefined {
  const [from, to] = ids.map((id) => pinTarget([`[data-location="${CSS.escape(id)}"]`], root));
  if (!from || !to) return undefined;
  return {
    key: `between ${[...ids].sort().join(' ')}`,
    box: () => {
      const a = centreOf(tileOf(from).getBoundingClientRect());
      const b = centreOf(tileOf(to).getBoundingClientRect());
      return new DOMRect((a.x + b.x) / 2, (a.y + b.y) / 2, 0, 0);
    },
    mark: { kind: 'none' },
  };
}

/**
 * The map's edge towards a place it has panned out of view: the place's centre moved onto the
 * frame, on the side it lies furthest beyond.
 */
function beyondFrame(selectors: readonly string[], root: ParentNode): Anchor | undefined {
  const element = selectors
    .flatMap((selector) => [...root.querySelectorAll(selector)])
    .find((each) => {
      const frame = each.closest('#map');
      const box = tileOf(each).getBoundingClientRect();
      // A place still inside the frame but out of the window (a map taller than the screen) has
      // no edge to point from; its step is told on its page.
      return frame !== null && hasSize(box) && !centreInside(box, frame.getBoundingClientRect());
    });
  const frame = element?.closest('#map');
  if (!element || !frame) return undefined;
  const sideOf = (): FrameSide => {
    const { x, y } = centreOf(tileOf(element).getBoundingClientRect());
    const box = frame.getBoundingClientRect();
    const beyond: [FrameSide, number][] = [
      ['left', box.left - x],
      ['right', x - box.right],
      ['top', box.top - y],
      ['bottom', y - box.bottom],
    ];
    return beyond.reduce((most, each) => (each[1] > most[1] ? each : most))[0];
  };
  return {
    key: element,
    box: () => {
      const { x, y } = centreOf(tileOf(element).getBoundingClientRect());
      const box = frame.getBoundingClientRect();
      return new DOMRect(
        Math.min(box.right, Math.max(box.left, x)),
        Math.min(box.bottom, Math.max(box.top, y)),
        0,
        0,
      );
    },
    mark: { kind: 'edge', side: sideOf() },
  };
}

function centreOf(box: DOMRect): { x: number; y: number } {
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}

function hasSize(box: DOMRect): boolean {
  return box.width > 0 || box.height > 0;
}

/**
 * The elements a change at `place` is pinned to (MT.1), as CSS selectors in order of preference:
 * the screen's own hooks, which the tokens dragged from the pool already use to find their target
 * (`data-token-card`, `data-enemy`, `data-location`, `data-investigator`, `tokenDrop.ts`), the
 * header's slots (`data-slot`) and piles (`data-pile`) and the chaos bag. Empty for the line
 * between two locations and a map as a whole, which `anchorOf` finds another way.
 */
function placeSelectors(place: NoticePlace): readonly string[] {
  switch (place.kind) {
    case 'card': {
      const id = CSS.escape(place.cardId);
      return [`[data-token-card="${id}"], [data-enemy="${id}"], [data-location="${id}"]`];
    }
    case 'investigator':
      return [`[data-investigator="${CSS.escape(place.investigatorId)}"]`];
    case 'zone':
      return zoneSelectors(place.zone);
    case 'chaosBag':
      return ['[data-part="chaos-bag-button"]'];
    case 'scenario':
      return [SCENARIO];
    case 'between':
    case 'map':
      return [];
    default:
      return assertNever(place);
  }
}

const SCENARIO = '[data-slot="scenario"]';

/**
 * A pile or deck a card went to out of sight: its pile in the header where it has one, else the
 * scenario card, which holds what has no place of its own on the table (out of the game, a deck of
 * the scenario's own).
 */
function zoneSelectors(zone: Zone): readonly string[] {
  switch (zone.kind) {
    case 'encounterDeck':
      return zone.deck === undefined ? ['[data-slot="encounter"]', SCENARIO] : [SCENARIO];
    case 'encounterDiscard':
      return [
        zone.deck === undefined ? '[data-pile="discard"]' : '[data-pile="secondDiscard"]',
        SCENARIO,
      ];
    case 'victoryDisplay':
      return ['[data-pile="victoryDisplay"]', SCENARIO];
    case 'setAside':
      return ['[data-pile="setAside"]', SCENARIO];
    case 'pursuit':
      return ['[data-pile="pursuit"]', '[data-slot="agenda"]'];
    case 'agendaDeck':
      return ['[data-slot="agenda"]'];
    case 'actDeck':
      return ['[data-slot="act"]'];
    case 'scenarioDeck':
    case 'outOfGame':
    case 'resolving':
    case 'drawn':
    case 'location':
    case 'atLocation':
    case 'engaged':
    case 'threatArea':
    case 'playArea':
    case 'attachedTo':
    case 'beneath':
    case 'nextToDeck':
      return [SCENARIO];
    default:
      return assertNever(zone);
  }
}

/**
 * The first element `selectors` find that shows on the screen (`inSight`), trying each selector in
 * turn and, for each, every element it matches: a card can have a hook in a closed details page as
 * well as on the table.
 */
function pinTarget(selectors: readonly string[], root: ParentNode): Element | undefined {
  for (const selector of selectors) {
    const found = [...root.querySelectorAll(selector)].find(inSight);
    if (found) return found;
  }
  return undefined;
}

/**
 * Whether `element` shows on the screen: it has a size, lies in the window, and on the map inside
 * the map's frame, as the map pans its tiles out of view (`anchorOf` pins a place beyond it to the frame's edge).
 */
function inSight(element: Element): boolean {
  const box = tileOf(element).getBoundingClientRect();
  if (!hasSize(box)) return false;
  if (!centreInside(box, new DOMRect(0, 0, window.innerWidth, window.innerHeight))) return false;
  const frame = element.closest('#map');
  return frame === null || centreInside(box, frame.getBoundingClientRect());
}

/** Whether the centre of `a` lies in `b`: a place half out of view still shows what it is. */
function centreInside(a: DOMRect, b: DOMRect): boolean {
  const x = (a.left + a.right) / 2;
  const y = (a.top + a.bottom) / 2;
  return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
}
