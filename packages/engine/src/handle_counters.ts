import type { ChangeScenarioCounter, RemoveScenarioCounter } from './commands';
import type { ScenarioCounterChanged } from './events';
import { counterName } from './ids';
import { CommandRejected } from './rejection';
import type { GameState } from './state';

/** `ChangeScenarioCounter`: the counter moves `by`, added at 0 first when the game keeps none. */
export function handleChangeScenarioCounter(
  state: GameState,
  cmd: ChangeScenarioCounter,
): ScenarioCounterChanged[] {
  const name = counterName(cmd.name);
  if (name === '') throw new CommandRejected({ code: 'blankCounterName' });
  const from = state.counters?.[name];
  if (from !== undefined && cmd.by === 0) {
    throw new CommandRejected({ code: 'changesNothing', command: cmd.type });
  }
  const to = (from ?? 0) + cmd.by;
  if (to < 0) throw new CommandRejected({ code: 'counterBelowZero', name });
  return [{ type: 'ScenarioCounterChanged', name, ...(from === undefined ? {} : { from }), to }];
}

/** `RemoveScenarioCounter`: the counter leaves the scenario card. */
export function handleRemoveScenarioCounter(
  state: GameState,
  cmd: RemoveScenarioCounter,
): ScenarioCounterChanged[] {
  const from = state.counters?.[cmd.name];
  if (from === undefined) throw new CommandRejected({ code: 'unknownCounter', name: cmd.name });
  return [{ type: 'ScenarioCounterChanged', name: cmd.name, from }];
}
