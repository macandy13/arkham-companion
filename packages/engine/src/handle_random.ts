import { unique } from '@arkham/util';
import { locationsInPlay } from './board';
import type { EngineContext } from './cards';
import type { AttachAtRandom, PickAtRandom } from './commands';
import type { Event, PickedAtRandom } from './events';
import { cardMoved, limitReached } from './placement';
import { attachedTo } from './zone';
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

/**
 * `AttachAtRandom`: one of the locations in play the card may attach to, drawn with the state's
 * RNG, then the card moves there; nothing without such a location.
 */
export function handleAttachAtRandom(
  ctx: EngineContext,
  state: GameState,
  cmd: AttachAtRandom,
): Event[] {
  const candidates = locationsInPlay(ctx, state).filter(
    (location) => !limitReached(ctx, state, cmd.cardId, attachedTo(location.id)),
  );
  if (candidates.length === 0) return [];
  const [index, rngState] = nextInt(state.meta.rngState, candidates.length);
  const location = candidates[index]!;
  const picked: PickedAtRandom = {
    type: 'PickedAtRandom',
    picked: { card: location.id },
    rngState,
  };
  // Attaching moves the card into play, never out of it, so none of `MoveCard`'s clean-up applies.
  return [picked, cardMoved(state, requireCard(state.cards, cmd.cardId), attachedTo(location.id))];
}
