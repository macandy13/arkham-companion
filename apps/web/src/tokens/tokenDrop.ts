import { assertNever } from '@arkham/util';
import {
  adjustStat,
  dealDamageTo,
  gainClues,
  instanceId,
  investigatorId,
  moveTokens,
  placeTokens,
  removeTokens,
  type InstanceId,
  type InvestigatorId,
  type TokenKind,
} from '@arkham/engine';
import type { Point } from '../map/mapLayout';
import type { PlayerEffect } from '../state/gameActions';

/**
 * What a token dragged across the page lands on (`tokenTargetAt`): an enemy, on the map or in a
 * threat area, kept apart from other cards since damage is dealt to it; any other card in play
 * that holds tokens (a location, the agenda, the act, a treachery or a controlled card); or an
 * investigator's panel.
 */
export type TokenTarget =
  { enemy: InstanceId } | { card: InstanceId } | { investigator: InvestigatorId };

/**
 * The marks of what can hold a token, innermost first wins: an enemy's map token or doom badge
 * (`EnemyToken`'s `data-enemy`, `data-badge-of`) or its card in a threat area (`ThreatArea`), an
 * investigator's pawn on the map (`Pawn`'s `data-pawn`), a location's tile (`LocationTile`'s `data-location`), the agenda, the act and the small cards
 * (`data-token-card`), and an investigator's panel (`InvestigatorPanel`'s `data-investigator`),
 * which holds the small cards and enemies of their areas.
 */
const TARGETS =
  '[data-enemy], [data-badge-of], [data-pawn], [data-location], [data-token-card], [data-investigator]';

/**
 * The token target under the screen point `client` (MH.1c). One hit test for every drop, rather
 * than a drop handler on each card, since the drag belongs to the element it started on, which
 * keeps the pointer captured; `closest` finds the innermost mark, so an enemy in a threat area
 * wins over the panel it lies on.
 */
export function tokenTargetAt(client: Point): TokenTarget | undefined {
  const element = document
    .elementFromPoint(client.x, client.y)
    ?.closest<HTMLElement | SVGElement>(TARGETS);
  if (!element) return undefined;
  const { enemy, badgeOf, pawn, location, tokenCard, investigator } = element.dataset;
  const enemyId = enemy ?? badgeOf;
  if (enemyId !== undefined) return { enemy: instanceId(enemyId) };
  const card = location ?? tokenCard;
  if (card !== undefined) return { card: instanceId(card) };
  const who = pawn ?? investigator;
  return who === undefined ? undefined : { investigator: investigatorId(who) };
}

/**
 * A token of `kind` from the token pool dropped on `target`, as a card effect places it: on a card
 * placed there (`placeTokens`), so doom counts towards the agenda and a resource on a story asset
 * is its own; damage on an enemy dealt to it (`dealDamageTo`), so it can defeat it; damage or
 * horror on an investigator taken by rule and a resource or clue on them gained (`adjustStat`,
 * `gainClues`); doom on them lands on their player cards (`doomOnPlayerCards`, which the game
 * does not model card by card), where it counts towards the agenda.
 */
export function dropFromPool(kind: TokenKind, target: TokenTarget): PlayerEffect {
  if ('investigator' in target) {
    switch (kind) {
      case 'damage':
      case 'horror':
        return adjustStat(kind, 1, target.investigator);
      case 'resource':
        return adjustStat('resources', 1, target.investigator);
      case 'clue':
        return gainClues(1, target.investigator);
      case 'doom':
        return adjustStat('doomOnPlayerCards', 1, target.investigator);
      default:
        return assertNever(kind);
    }
  }
  if ('enemy' in target) {
    return kind === 'damage' ? dealDamageTo(target.enemy, 1) : placeTokens(target.enemy, kind, 1);
  }
  return placeTokens(target.card, kind, 1);
}

/**
 * A token of `kind` dragged off the card `from` and dropped on `target` (MH.1c), as a card effect
 * moves it ("move 1 doom from that enemy to the current agenda"): onto another card it moves there
 * (`moveTokens`), onto the token pool it goes back (`removeTokens`). A drop on the card it came
 * from, or on an investigator, does nothing here; a clue taken by an investigator is a discovery,
 * which the map handles itself.
 */
export function dropFromCard(
  kind: TokenKind,
  from: InstanceId,
  target: TokenTarget | 'pool',
): PlayerEffect | undefined {
  if (target === 'pool') return removeTokens(from, kind, 1);
  if ('investigator' in target) return undefined;
  const to = 'enemy' in target ? target.enemy : target.card;
  return to === from ? undefined : moveTokens(kind, 1, from, to);
}
