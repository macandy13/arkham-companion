import { assertNever } from '@arkham/util';
import type { NoticePlace, Zone } from '@arkham/engine';

/**
 * The elements a change at `place` is pinned to (MT.1), as CSS selectors in order of preference:
 * the screen's own hooks, which the tokens dragged from the pool already use to find their target
 * (`data-token-card`, `data-enemy`, `data-location`, `data-investigator`, `tokenDrop.ts`), the
 * header's slots (`data-slot`) and piles (`data-pile`) and the chaos bag. Empty for a place the
 * screen can't point at yet, the line between two locations or a map as a whole, whose step is
 * then told on its page (`StepPages`).
 */
export function placeSelectors(place: NoticePlace): readonly string[] {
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
export function pinTarget(selectors: readonly string[], root: ParentNode): Element | undefined {
  for (const selector of selectors) {
    const found = [...root.querySelectorAll(selector)].find(inSight);
    if (found) return found;
  }
  return undefined;
}

/**
 * Whether `element` shows on the screen: it has a size, lies in the window, and on the map inside
 * the map's frame, as the map pans its tiles out of view (the map's edge and tab are MT.2).
 */
function inSight(element: Element): boolean {
  const box = element.getBoundingClientRect();
  if (box.width === 0 && box.height === 0) return false;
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
