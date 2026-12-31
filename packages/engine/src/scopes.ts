import { assertNever } from '@arkham/util';
import { cardStats, type EngineContext } from './cards';
import { enemiesAt, isEnemyCardOnTable } from './enemies';
import { neighbours } from './board';
import type { InstanceId, InvestigatorId } from './ids';
import { activeInvestigators } from './investigators';
import { currentCardIds, locationOfCard } from './lookup';
import type { CardInstance, GameState } from './state';

/**
 * The cards a constant ability is about, relative to the card that has it, shared by modifiers
 * (`Modifier.of`) and "cannot" restrictions (`LocationCardRestriction.of`):
 * - `self`: the card itself ("You cannot move into the Parlor").
 * - `host`: the card it is attached to ("Attached location gets +2 shroud").
 * - `enemiesHere`: for a location, each enemy at it, engaged ones included ("Each enemy at
 *   Dining Hall gets +1 fight"; Rules Reference, "Engaged": an engaged enemy is at its
 *   investigator's location).
 * - `enemiesAtHost`: for a card attached to a location, each enemy at that location, engaged
 *   ones included ("Each non-Elite enemy at attached location gains aloof", Hiding Spot).
 * - `otherEnemiesAtItsLocation`: for an enemy, each other enemy at its location, engaged ones
 *   included ("Each other [[Serpent]] enemy at Yig's location gains alert and retaliate").
 * - `itsLocation`: the location the card is at, an engaged enemy's being its investigator's
 *   ("While Serpent Guardian is unengaged, its location gets +2 shroud").
 * - `eachEnemy`: every enemy on the table, wherever it is ("Each enemy gets +1 fight and +1 evade",
 *   The Ritual Begins).
 * - `eachTreachery`: every treachery, also one still being drawn ("Each Arrows from the Trees
 *   treachery gains surge", The Guarded Ruins). A draw reads only surge this way so far, peril
 *   as printed: a card that gives it ("Each copy of Hunted Down gains peril and surge", Hired Gun)
 *   needs `revealDrawn` and the hand-over checks to read it through `cardHasKeyword` too.
 * - `eachLocation`: every location in play, which a modifier narrows with `matching` ("while Relic
 *   of Ages is attached to a location, that location gets +2 shroud", Find the Relic).
 * - `currentAgenda`: each current agenda ("The current agenda gets +1 doom threshold").
 */
export type CardScope =
  | 'self'
  | 'host'
  | 'enemiesHere'
  | 'enemiesAtHost'
  | 'otherEnemiesAtItsLocation'
  | 'itsLocation'
  | 'eachEnemy'
  | 'eachTreachery'
  | 'eachLocation'
  | 'currentAgenda';

/**
 * The investigators a constant ability binds, relative to the card that has it, shared by
 * modifiers and restrictions:
 * - `threatArea`: the one in whose threat area it is, an enemy engaged with them included (Rules
 *   Reference, "Threat Area"), so both "while you are engaged with The Masked Hunter" and a
 *   treachery's "you".
 * - `investigatorsHere`: each active investigator at the card's location ("Each investigator at
 *   Whippoorwill's location gets -1 to each skill"); an engaged enemy is at its investigator's
 *   location (`locationOfCard`).
 * - `investigatorsHereOrConnecting`: each active investigator at the card's location or at a
 *   location connecting to it ("each investigator at its location or a connecting location",
 *   Narôgath); connecting goes by the connections open now out of its location (`neighbours`).
 * - `controller`: the one in whose play area it is, for an asset's "you" ("Your maximum hand size
 *   is increased by 2", Laboratory Assistant).
 * - `eachInvestigator`: every active investigator, wherever they are ("Each investigator's maximum
 *   hand size is reduced by 2", Lost Memories).
 */
export type InvestigatorScope =
  | 'threatArea'
  | 'investigatorsHere'
  | 'investigatorsHereOrConnecting'
  | 'controller'
  | 'eachInvestigator';

const INVESTIGATOR_SCOPES = {
  threatArea: true,
  investigatorsHere: true,
  investigatorsHereOrConnecting: true,
  controller: true,
  eachInvestigator: true,
} as const satisfies Record<InvestigatorScope, true>;

/** Whether `scope` names investigators rather than cards. */
export function isInvestigatorScope(
  scope: CardScope | InvestigatorScope,
): scope is InvestigatorScope {
  return scope in INVESTIGATOR_SCOPES;
}

/** Whether `scope`, read from `source`, names `card`. */
export function namesCard(
  ctx: EngineContext,
  state: GameState,
  source: CardInstance,
  scope: CardScope,
  card: CardInstance,
): boolean {
  switch (scope) {
    case 'self':
      return source.id === card.id;
    case 'host':
      return source.zone.kind === 'attachedTo' && source.zone.hostId === card.id;
    case 'enemiesHere':
      return enemiesAt(ctx, state, source.id).some((enemy) => enemy.id === card.id);
    case 'enemiesAtHost':
      return (
        source.zone.kind === 'attachedTo' &&
        enemiesAt(ctx, state, source.zone.hostId).some((enemy) => enemy.id === card.id)
      );
    case 'otherEnemiesAtItsLocation': {
      const here = locationOfCard(state, source);
      return (
        here !== undefined &&
        source.id !== card.id &&
        enemiesAt(ctx, state, here).some((enemy) => enemy.id === card.id)
      );
    }
    case 'itsLocation':
      return locationOfCard(state, source) === card.id;
    case 'eachEnemy':
      return isEnemyCardOnTable(ctx, card);
    case 'eachTreachery':
      return cardStats(ctx.cards, card.code).typeCode === 'treachery';
    case 'eachLocation':
      return card.zone.kind === 'location';
    case 'currentAgenda':
      return currentCardIds(state, 'agenda').includes(card.id);
    default:
      return assertNever(scope);
  }
}

/** Whether `scope`, read from `source`, binds `investigator`. */
export function binds(
  ctx: EngineContext,
  state: GameState,
  source: CardInstance,
  scope: InvestigatorScope,
  investigator: InvestigatorId,
): boolean {
  switch (scope) {
    case 'threatArea':
      return (
        (source.zone.kind === 'threatArea' || source.zone.kind === 'engaged') &&
        source.zone.investigatorId === investigator
      );
    case 'investigatorsHere': {
      const here = locationOfCard(state, source);
      return here !== undefined && isActiveInvestigatorAt(state, investigator, [here]);
    }
    case 'investigatorsHereOrConnecting': {
      const here = locationOfCard(state, source);
      return (
        here !== undefined &&
        isActiveInvestigatorAt(state, investigator, [here, ...neighbours(ctx, state, here)])
      );
    }
    case 'controller':
      return source.zone.kind === 'playArea' && source.zone.investigatorId === investigator;
    case 'eachInvestigator':
      return activeInvestigators(state).some(({ id }) => id === investigator);
    default:
      return assertNever(scope);
  }
}

function isActiveInvestigatorAt(
  state: GameState,
  investigator: InvestigatorId,
  locations: readonly InstanceId[],
): boolean {
  return activeInvestigators(state).some(
    ({ id, locationId }) =>
      id === investigator && locationId !== undefined && locations.includes(locationId),
  );
}
