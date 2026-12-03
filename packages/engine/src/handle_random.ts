import { unique } from '@arkham/util';
import type { PickAtRandom } from './commands';
import type { PickedAtRandom } from './events';
import { requireInvestigator } from './investigators';
import { requireCard } from './lookup';
import { CommandRejected } from './rejection';
import { nextInt } from './rng';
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
