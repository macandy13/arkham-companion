import type { ChangeScenarioCounter, RemoveScenarioCounter } from './commands';
import type { ScenarioCounterChanged } from './events';
import { counterName } from './ids';
import { CommandRejected } from './rejection';
import { counterValue, type GameState } from './state';

/** `ChangeScenarioCounter`: the counter moves `by`, added at 0 first when the game keeps none. */
export function handleChangeScenarioCounter(
  state: GameState,
  cmd: ChangeScenarioCounter,
): ScenarioCounterChanged[] {
  const name = counterName(cmd.name);
  if (name === '') throw new CommandRejected({ code: 'blankCounterName' });
  const from = counterValue(state, name);
  if (from === undefined) {
    if (cmd.by < 0) throw new CommandRejected({ code: 'counterBelowZero', name });
    return [{ type: 'ScenarioCounterChanged', name, to: cmd.by }];
  }
  if (cmd.by === 0) throw new CommandRejected({ code: 'changesNothing', command: cmd.type });
  const to = from + cmd.by;
  if (to < 0) throw new CommandRejected({ code: 'counterBelowZero', name });
  return [{ type: 'ScenarioCounterChanged', name, from, to }];
}

/** `RemoveScenarioCounter`: the counter leaves the scenario card. */
export function handleRemoveScenarioCounter(
  state: GameState,
  cmd: RemoveScenarioCounter,
): ScenarioCounterChanged[] {
  const name = counterName(cmd.name);
  const from = counterValue(state, name);
  if (from === undefined) throw new CommandRejected({ code: 'unknownCounter', name });
  return [{ type: 'ScenarioCounterChanged', name, from }];
}
