import { groupBy } from '@arkham/util';
import { requireLocationInPlay } from './board';
import type { EngineContext } from './cards';
import type { ChangeFloodLevel, RaiseBottommostFloods } from './commands';
import { cardOptionLabels, requestDecision } from './decisions';
import type { DecisionRequested, FloodLevelChanged } from './events';
import { canFloodHigher, floodLevelAfter, floodLevelOf } from './flood';
import { decisionId, type InstanceId, type MapId, targetOption } from './ids';
import { requireCard } from './lookup';
import { type GameMap, mapLocations } from './map';
import type { GameState } from './state';

/**
 * `ChangeFloodLevel`: the location's level moves as the change says, capped at fully flooded and
 * unflooded (Rules Reference, "Flood Tokens": "A fully flooded location cannot have its flood
 * level increased"), and at the location's own highest level (`CardStats.floodsAtMost`: "cannot be
 * fully flooded" sets "becomes fully flooded" to the nearest level it can have, partially flooded,
 * as the FAQ on Underground River rules; "cannot be flooded" keeps it unflooded), so a change that
 * leaves it where it is produces nothing.
 */
export function handleChangeFloodLevel(
  ctx: EngineContext,
  state: GameState,
  cmd: ChangeFloodLevel,
): FloodLevelChanged[] {
  const location = requireLocationInPlay(state, cmd.locationId);
  const from = floodLevelOf(location);
  const to = floodLevelAfter(ctx, location, cmd.change);
  return from === to ? [] : [{ type: 'FloodLevelChanged', locationId: location.id, from, to }];
}

/**
 * `RaiseBottommostFloods`: the rows of locations whose flood level can rise, from the bottom, each
 * raised whole while it fits in what is left of `count`; the first row that doesn't fit asks the
 * lead which of its locations goes next.
 */
export function handleRaiseBottommostFloods(
  ctx: EngineContext,
  state: GameState,
  cmd: RaiseBottommostFloods,
): (FloodLevelChanged | DecisionRequested)[] {
  const raised = cmd.raised ?? [];
  const rows = groupBy(
    floodableOnRows(ctx, state).filter(({ id }) => !raised.includes(id)),
    ({ row }) => row,
  ).sort((above, below) => below.key - above.key);
  const events: (FloodLevelChanged | DecisionRequested)[] = [];
  let left = cmd.count;
  const done = [...raised];
  for (const { items } of rows) {
    if (left <= 0) break;
    const ids = items.map(({ id }) => id);
    if (ids.length > left)
      return [
        ...events,
        ...whichFloodsNext(ctx, state, { ...cmd, count: left, raised: done }, ids),
      ];
    events.push(
      ...ids.flatMap((id) =>
        handleChangeFloodLevel(ctx, state, {
          type: 'ChangeFloodLevel',
          locationId: id,
          change: 'increase',
        }),
      ),
    );
    done.push(...ids);
    left -= ids.length;
  }
  return events;
}

/** Each location on a map's layout whose flood level an increase would change, with its row. */
function floodableOnRows(ctx: EngineContext, state: GameState): { id: InstanceId; row: number }[] {
  return (Object.entries(state.board.maps) as [MapId, GameMap][]).flatMap(([mapId, map]) =>
    mapLocations(state, mapId).flatMap((id) => {
      const at = map.layout[id];
      return at && canFloodHigher(ctx, requireCard(state.cards, id)) ? [{ id, row: at.row }] : [];
    }),
  );
}

/**
 * Asks the lead which of the `tied` locations, one row, has its flood level raised next; each
 * option raises it and goes on with one fewer to raise.
 */
function whichFloodsNext(
  ctx: EngineContext,
  state: GameState,
  cmd: RaiseBottommostFloods & { raised: readonly InstanceId[] },
  tied: readonly InstanceId[],
): DecisionRequested[] {
  const labels = cardOptionLabels(ctx, state, tied);
  return requestDecision(state, {
    id: decisionId(`raiseFlood:${cmd.raised.length}`),
    kind: 'chooseLocation',
    decider: { kind: 'lead' },
    prompt: 'decision.chooseLocationToFlood',
    options: tied.map((id, i) => ({
      id: targetOption(id),
      label: labels[i] ?? id,
      target: id,
      commands: [
        { type: 'ChangeFloodLevel', locationId: id, change: 'increase' },
        { ...cmd, count: cmd.count - 1, raised: [...cmd.raised, id] },
      ],
    })),
  });
}
