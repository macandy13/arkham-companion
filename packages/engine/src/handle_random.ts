import type { PickAtRandom } from './commands';
import type { PickedAtRandom } from './events';
import { requireInvestigator } from './investigators';
import { requireCard } from './lookup';
import { CommandRejected } from './rejection';
import { nextInt } from './rng';
import type { GameState, RandomPick } from './state';

/** `PickAtRandom`: one of the set, drawn with the state's RNG. */
export function handlePickAtRandom(state: GameState, cmd: PickAtRandom): PickedAtRandom[] {
  const { among } = cmd;
  const candidates: RandomPick[] =
    'cards' in among
      ? among.cards.map((card) => ({ card: requireCard(state.cards, card).id }))
      : among.investigators.map((id) => ({ investigator: requireInvestigator(state, id).id }));
  if (candidates.length === 0) throw new CommandRejected({ code: 'nothingToPick' });
  const [index, rngState] = nextInt(state.meta.rngState, candidates.length);
  return [{ type: 'PickedAtRandom', picked: candidates[index]!, rngState }];
}
