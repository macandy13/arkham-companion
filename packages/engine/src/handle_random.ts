import { shallowEqual, unique } from '@arkham/util';
import type { Command, PickAtRandom, ResolveAtRandom } from './commands';
import type { Event, PickedAtRandom } from './events';
import { requireInvestigator } from './investigators';
import { requireCard } from './lookup';
import { CommandRejected } from './rejection';
import { nextInt, pickDistinct } from './rng';
import type { GameState, RandomPick } from './state';

/**
 * `PickAtRandom`: one of the set, drawn with the state's RNG; an id named twice counts once, so
 * each card or investigator is as likely as the others.
 */
export function handlePickAtRandom(state: GameState, cmd: PickAtRandom): PickedAtRandom[] {
  const { among } = cmd;
  const candidates: RandomPick[] =
    'cards' in among
      ? unique(among.cards).map((card) => ({ card: requireCard(state.cards, card).id }))
      : unique(among.investigators).map((id) => ({
          investigator: requireInvestigator(state, id).id,
        }));
  if (candidates.length === 0) throw new CommandRejected({ code: 'nothingToPick' });
  const [index, rngState] = nextInt(state.meta.rngState, candidates.length);
  return [{ type: 'PickedAtRandom', picked: candidates[index]!, rngState }];
}

/**
 * `ResolveAtRandom`: `count` different options (one by default), drawn with the state's RNG;
 * `pickedOutcome` follows them.
 */
export function handleResolveAtRandom(cmd: ResolveAtRandom, state: GameState): PickedAtRandom[] {
  if (cmd.options.length === 0) throw new CommandRejected({ code: 'nothingToPick' });
  return pickDistinct(cmd.options, cmd.count ?? 1, state.meta.rngState).map(
    ([option, rngState]) => ({ type: 'PickedAtRandom', picked: option.pick, rngState }),
  );
}

/**
 * The commands of the options `handleResolveAtRandom` picked, read off its `PickedAtRandom`s, in
 * the order they were picked.
 */
export function pickedOutcome(cmd: ResolveAtRandom, own: readonly Event[]): readonly Command[] {
  return own.flatMap((event) =>
    event.type === 'PickedAtRandom'
      ? (cmd.options.find((option) => shallowEqual(option.pick, event.picked))?.commands ?? [])
      : [],
  );
}
