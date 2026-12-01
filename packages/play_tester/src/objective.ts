import { sum } from '@arkham/util';
import {
  currentCard,
  matchesStats,
  type CardFilter,
  type CardInstance,
  type Event,
  type InstanceId,
  type PlayTable,
} from '@arkham/engine';
import { nearestWhere } from './goal_bot';

/**
 * What the current act's objective asks of the investigators, read from the act's abilities that
 * advance it: the locations to reach ("when an investigator enters the Ritual Site", "each
 * investigator is at the Miskatonic Quad") and the enemies to defeat, by card or trait ("when the
 * Ghoul Priest is defeated", "6 Cultist enemies in the victory display"). The lookahead bot plays
 * towards it (`objectivePoints`), as the clues alone advance no such act.
 */
export interface ActObjective {
  readonly locations: readonly CardFilter[];
  readonly enemies: readonly CardFilter[];
}

/**
 * The objective of the act current on `table`; `undefined` when it names neither a location nor an
 * enemy (an act its clues advance, or none in play).
 */
export function actObjective(table: PlayTable): ActObjective | undefined {
  const act = currentCard(table.state, 'act');
  const abilities = act ? (table.ctx.cards.get(act.code)?.abilities ?? []) : [];
  const advancing = abilities.filter(({ effects }) =>
    effects.some((effect) => effect.type === 'Advance' && effect.deck === 'act'),
  );
  const locations: CardFilter[] = [];
  const enemies: CardFilter[] = [];
  for (const { window, condition } of advancing) {
    if (window.on === 'entered' && window.filter) locations.push(window.filter);
    if (window.on === 'defeated' && window.filter) enemies.push(window.filter);
    if (window.on === 'addedToVictoryDisplay' && condition?.kind === 'countOf') {
      const trait = 'trait' in condition.of ? condition.of.trait : undefined;
      if (trait) enemies.push({ trait });
    }
  }
  return locations.length + enemies.length > 0 ? { locations, enemies } : undefined;
}

/**
 * How many hits a defeated objective enemy counts on top of the damage it had: defeating it is the
 * step the damage worked towards, so it must outweigh the damage that leaves play with it.
 */
const DEFEAT_HITS = 5;

/**
 * What a look ahead scores towards the act's objective (`objectivePoints`): a hit on an objective
 * enemy above the 4 any enemy's damage scores, a move closer above the 2 one closer to clues does.
 * On 240 realistic games of seed 5 they took Easy and Standard wins from 25 to 45 of 200; double
 * (20, -12) won 38 and half (5, -3) 30.
 */
const OBJECTIVE_POINTS = { hit: 10, move: -6 } as const;

/**
 * The points for the way `after` moved towards the objective of `before`'s act, with the `events`
 * logged in between: each damage dealt to an objective enemy and each defeat of one
 * (`DEFEAT_HITS`), and each move the investigators together came closer to the nearest objective
 * location or enemy. None when the act has no objective the bots can play towards.
 */
export function objectivePoints(
  before: PlayTable,
  after: PlayTable,
  events: readonly Event[],
): number {
  const objective = actObjective(before);
  if (!objective) return 0;
  const targetsBefore = objectiveEnemies(before, objective);
  const defeated = events.flatMap((event) =>
    event.type === 'EnemyDefeated' ? [event.enemyId] : [],
  );
  const hits =
    damageOn(objectiveEnemies(after, objective)) -
    damageOn(targetsBefore.filter(({ id }) => !defeated.includes(id))) +
    DEFEAT_HITS * targetsBefore.filter(({ id }) => defeated.includes(id)).length;
  return (
    OBJECTIVE_POINTS.hit * hits +
    OBJECTIVE_POINTS.move *
      (movesToObjective(after, objective) - movesToObjective(before, objective))
  );
}

/** The enemies in play on `table` that the objective asks to defeat. */
function objectiveEnemies(table: PlayTable, objective: ActObjective): CardInstance[] {
  return Object.values(table.state.cards).filter((card) => {
    const stats = table.ctx.cards.get(card.code);
    return (
      stats?.typeCode === 'enemy' &&
      (card.zone.kind === 'atLocation' || card.zone.kind === 'engaged') &&
      objective.enemies.some((filter) => matchesStats(stats, filter))
    );
  });
}

function damageOn(enemies: readonly CardInstance[]): number {
  return sum(enemies.map(({ tokens }) => tokens.damage ?? 0));
}

/**
 * How many moves the active investigators have to make, together, to reach the nearest objective
 * location or objective enemy each; one with no way to any counts none.
 */
function movesToObjective(table: PlayTable, objective: ActObjective): number {
  const { board, state } = table;
  const targets = new Set<InstanceId>(
    Object.values(state.cards)
      .filter((card) => card.zone.kind === 'location')
      .filter((card) => {
        const stats = table.ctx.cards.get(card.code);
        return stats && objective.locations.some((filter) => matchesStats(stats, filter));
      })
      .map(({ id }) => id),
  );
  for (const enemy of objectiveEnemies(table, objective)) {
    const at =
      enemy.zone.kind === 'atLocation'
        ? enemy.zone.locationId
        : enemy.zone.kind === 'engaged'
          ? board.locationOf(enemy.zone.investigatorId)
          : undefined;
    if (at) targets.add(at);
  }
  if (targets.size === 0) return 0;
  return sum(
    board.investigatorsInPlay.map(({ id }) => {
      const at = board.locationOf(id);
      return at === undefined
        ? 0
        : (nearestWhere(board, at, (location) => targets.has(location))?.moves ?? 0);
    }),
  );
}
